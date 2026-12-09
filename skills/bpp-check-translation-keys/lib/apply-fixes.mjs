#!/usr/bin/env node
// Apply approved fixes to the working tree of a clone and validate the result.
//   apply-fixes.mjs --clone <dir> --fixes <fixes.json> [--result <file>] [--dry-run]
// A fix changes exactly one thing: a value, a missing key, an earlier duplicate line, the position of a key in a
// sorted file, a new mail template, or a string literal in a test that pins a changed text. Everything else in a
// file stays byte for byte as it was (BOM, line ends, indentation, order).
// Exit: 0 applied (skipped fixes are listed in the result) · 1 validation failed, do not commit · 2 bad arguments
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { scanFlatJson, parseResx, xmlEncode, placeholders } from './stores.mjs'
import { scanLiterals, encodeLiteral } from './literals.mjs'

const cmp = (a, b) => (a < b ? -1 : a > b ? 1 : 0)   // code-point order for BMP keys, the order store S is kept in

function inversions(keys) { let n = 0; for (let i = 1; i < keys.length; i++) if (keys[i] < keys[i - 1]) n++; return n }

function sharedSegments(a, b) {
  const x = a.split('.'); const y = b.split('.'); let n = 0
  while (n < x.length - 1 && n < y.length && x[n] === y[n]) n++
  return n
}

// ---- JSON store edits (each returns the new text) -----------------------------------------------------------
function jsonSetValue(text, key, expect, value) {
  const scan = scanFlatJson(text)
  const occ = scan.members.filter((m) => m.key === key && m.type === 'string')
  if (occ.length === 0) return { skip: 'key not found' }
  const m = occ[occ.length - 1]
  if (expect !== undefined && m.value !== expect) return { skip: `stale: the text is now ${JSON.stringify(m.value).slice(0, 80)}` }
  if (m.value === value) return { skip: 'already has this text' }
  return { text: text.slice(0, m.valueStart) + JSON.stringify(value) + text.slice(m.valueEnd) }
}

function insertLine(text, scan, key, value, before, after) {
  // before / after: a top-level member to insert in front of / behind; neither: append as the last member.
  // Returns null when the file is not laid out one member per line around the insertion point.
  const line = (comma) => `${scan.indent}${JSON.stringify(key)}: ${JSON.stringify(value)}${comma ? ',' : ''}${scan.eol}`
  if (before) return text.slice(0, before.lineStart) + line(true) + text.slice(before.lineStart)
  const anchor = after || scan.members[scan.members.length - 1]
  if (!anchor || text[anchor.lineEnd - 1] !== '\n') return null
  if (anchor.hasComma) return text.slice(0, anchor.lineEnd) + line(true) + text.slice(anchor.lineEnd)
  // the anchor is the last member: it gets the comma, the new line has none
  return text.slice(0, anchor.valueEnd) + ',' + text.slice(anchor.valueEnd, anchor.lineEnd) + line(false) + text.slice(anchor.lineEnd)
}

function jsonInsertKey(text, key, value, placement) {
  const scan = scanFlatJson(text)
  if (scan.members.some((m) => m.key === key)) return { skip: 'key exists already' }
  if (placement === 'sorted') {
    const before = scan.members.find((m) => cmp(m.key, key) > 0)
    const t = insertLine(text, scan, key, value, before || null, null)
    return t == null ? { skip: 'the file is not laid out one key per line here' } : { text: t }
  }
  // next to its relatives: behind the last member that shares the longest dotted prefix
  let best = 0; let anchor = null
  for (const m of scan.members) { const n = sharedSegments(key, m.key); if (n > 0 && n >= best) { best = n; anchor = m } }
  const t = insertLine(text, scan, key, value, null, anchor)
  return t == null ? { skip: 'the file is not laid out one key per line here' } : { text: t }
}

function removeMember(text, scan, m) {
  if (!m.oneLine) return null
  if (m.hasComma) return text.slice(0, m.lineStart) + text.slice(m.lineEnd)
  // last member: the one before it loses its comma
  const idx = scan.members.indexOf(m); const prev = scan.members[idx - 1]
  let t = text.slice(0, m.lineStart) + text.slice(m.lineEnd)
  if (prev) { const c = t.indexOf(',', prev.valueEnd); t = t.slice(0, c) + t.slice(c + 1) }
  return t
}

function jsonRemoveDuplicate(text, key) {
  let scan = scanFlatJson(text); let t = text; let removed = 0
  for (;;) {
    const occ = scan.members.filter((m) => m.key === key)
    if (occ.length < 2) break
    const next = removeMember(t, scan, occ[0])
    if (next == null) return { skip: 'a duplicate spans several lines' }
    t = next; removed++; scan = scanFlatJson(t)
  }
  return removed ? { text: t, removed } : { skip: 'no duplicate left' }
}

function jsonMoveKey(text, key) {
  const scan = scanFlatJson(text)
  const occ = scan.members.filter((m) => m.key === key)
  if (occ.length !== 1 || occ[0].type !== 'string') return { skip: 'key not found once as a text' }
  const idx = scan.members.indexOf(occ[0])
  const prevOk = idx === 0 || cmp(scan.members[idx - 1].key, key) < 0
  const nextOk = idx === scan.members.length - 1 || cmp(key, scan.members[idx + 1].key) < 0
  if (prevOk && nextOk) return { skip: 'already in order' }
  const removed = removeMember(text, scan, occ[0])
  if (removed == null) return { skip: 'member spans several lines' }
  const scan2 = scanFlatJson(removed)
  const before = scan2.members.find((m) => cmp(m.key, key) > 0)
  const t = insertLine(removed, scan2, key, occ[0].value, before || null, null)
  return t == null ? { skip: 'the file is not laid out one key per line here' } : { text: t }
}

// ---- resx edits ----------------------------------------------------------------------------------------------
function resxSetValue(text, key, expect, value) {
  const occ = parseResx(text).members.filter((m) => m.key === key && m.valueStart >= 0)
  if (occ.length === 0) return { skip: 'key not found' }
  const m = occ[occ.length - 1]
  if (expect !== undefined && m.value !== expect) return { skip: `stale: the text is now ${JSON.stringify(m.value).slice(0, 80)}` }
  if (m.value === value) return { skip: 'already has this text' }
  return { text: text.slice(0, m.valueStart) + xmlEncode(value) + text.slice(m.valueEnd) }
}
function resxInsertKey(text, key, value) {
  if (parseResx(text).members.some((m) => m.key === key)) return { skip: 'key exists already' }
  const close = text.lastIndexOf('</root>')
  if (close < 0) return { skip: 'no </root>' }
  const eol = /\r\n/.test(text) ? '\r\n' : '\n'
  const indent = (/\n([ \t]*)<data\s/.exec(text) || [, '  '])[1]
  const lineStart = text.lastIndexOf('\n', close) + 1
  const block = `${indent}<data name="${xmlEncode(key).replace(/"/g, '&quot;')}" xml:space="preserve">${eol}${indent}${indent}<value>${xmlEncode(value)}</value>${eol}${indent}</data>${eol}`
  return { text: text.slice(0, lineStart) + block + text.slice(lineStart) }
}

// ---- test literals ---------------------------------------------------------------------------------------------
// Swap a pinned text in a test file. occurrences: which of the matching literals (0-based, in file order) to
// change; without it every literal equal to the old text is changed.
function replaceLiteral(text, oldValue, newValue, file, occurrences) {
  const hits = scanLiterals(file, text).filter((l) => l.value === oldValue)
  const want = occurrences ? hits.filter((_, i) => occurrences.includes(i)) : hits
  if (want.length === 0) return { skip: 'the pinned literal is not there (any more)' }
  let t = text
  for (const l of [...want].reverse()) t = t.slice(0, l.index) + encodeLiteral(newValue, l.quote) + t.slice(l.end)
  return { text: t, replaced: want.length }
}

// ---- mail templates ----------------------------------------------------------------------------------------------
export function templateSkeleton(html) {
  const tags = [...html.matchAll(/<\/?([A-Za-z][\w:-]*)/g)].map((m) => m[0].toLowerCase())
  const exprs = [...html.matchAll(/\bth:[\w-]+\s*=\s*"([^"]*)"/g)].map((m) => m[0].replace(/\s+/g, ' '))
    // th:text / th:utext hold the sentence around the variables: compare the variables, not the words
    .map((a) => (/^th:u?text\b/.test(a) ? `th:text ${[...a.matchAll(/[$*#@~]\{[^}]*\}/g)].map((x) => x[0]).sort().join(' ')}` : a))
  const inline = [...html.matchAll(/\[\[[^\]]*\]\]|\[\([^)]*\)\]/g)].map((m) => m[0])
  return { tags, exprs: exprs.sort(), inline: inline.sort() }
}

export function applyFixes(clone, fixes, { dryRun = false } = {}) {
  const applied = []; const skipped = []; const errors = []
  const original = new Map(); const current = new Map(); const created = new Map()
  const read = (rel) => {
    if (!current.has(rel)) {
      const p = join(clone, rel)
      if (!existsSync(p)) return null
      const t = readFileSync(p, 'utf8'); original.set(rel, t); current.set(rel, t)
    }
    return current.get(rel)
  }
  const touched = new Map()    // file -> {set:Set(keys), inserted:Set, removed: n, moved:Set}
  const note = (file) => { if (!touched.has(file)) touched.set(file, { set: new Set(), inserted: new Set(), removed: 0, moved: new Set() }); return touched.get(file) }

  for (const f of fixes) {
    try {
      if (f.type === 'add-file') {
        if (existsSync(join(clone, f.file)) || created.has(f.file)) { skipped.push({ id: f.id, reason: 'the file exists already' }); continue }
        const body = f.content ?? (f.from && existsSync(f.from) ? readFileSync(f.from, 'utf8') : null)
        const like = f.like ? read(f.like) : null
        if (body == null) { skipped.push({ id: f.id, reason: 'no content for the new file' }); continue }
        if (like != null) {
          const a = templateSkeleton(like); const b = templateSkeleton(body)
          if (a.tags.join(' ') !== b.tags.join(' ')) { skipped.push({ id: f.id, reason: 'the new template does not have the same tag sequence as its German twin' }); continue }
          if (a.exprs.join('\n') !== b.exprs.join('\n') || a.inline.join('\n') !== b.inline.join('\n')) { skipped.push({ id: f.id, reason: 'the new template does not use the same Thymeleaf expressions as its German twin' }); continue }
          const eol = /\r\n/.test(like) ? '\r\n' : '\n'
          created.set(f.file, body.replace(/\r?\n/g, eol))
        } else created.set(f.file, body)
        applied.push(f.id); continue
      }
      const text = read(f.file)
      if (text == null) { skipped.push({ id: f.id, reason: `file not found: ${f.file}` }); continue }
      const resx = f.file.endsWith('.resx')
      let r
      if (f.type === 'set-value') r = resx ? resxSetValue(text, f.key, f.expect?.value, f.value) : jsonSetValue(text, f.key, f.expect?.value, f.value)
      else if (f.type === 'insert-key') r = resx ? resxInsertKey(text, f.key, f.value) : jsonInsertKey(text, f.key, f.value, f.placement || 'prefix')
      else if (f.type === 'remove-duplicate') r = resx ? { skip: 'not supported for resx' } : jsonRemoveDuplicate(text, f.key)
      else if (f.type === 'move-key') r = resx ? { skip: 'not supported for resx' } : jsonMoveKey(text, f.key)
      else if (f.type === 'test-literal') r = replaceLiteral(text, f.old, f.new, f.file, f.occurrences)
      else r = { skip: `unknown fix type ${f.type}` }
      if (r.skip) { skipped.push({ id: f.id, reason: r.skip }); continue }
      current.set(f.file, r.text)
      const t = note(f.file)
      if (f.type === 'set-value') t.set.add(f.key)
      else if (f.type === 'insert-key') t.inserted.add(f.key)
      else if (f.type === 'remove-duplicate') t.removed += r.removed
      else if (f.type === 'move-key') t.moved.add(f.key)
      else if (f.type === 'test-literal') t.literal = (t.literal || 0) + r.replaced
      applied.push(f.id)
    } catch (e) { errors.push(`${f.id} ${f.file}: ${e.message}`) }
  }

  // ---- validation ----------------------------------------------------------------------------------------------
  const isStore = (file) => /\.(json|resx)$/.test(file) && !touched.get(file)?.literal
  const parse = (file, text) => (file.endsWith('.resx') ? parseResx(text) : scanFlatJson(text))
  for (const [file, t] of touched) {
    const before = original.get(file); const after = current.get(file)
    if (before === after) continue
    if (!isStore(file)) {
      // a test file: the two versions must be the same length in lines (only literals were swapped)
      if (before.split('\n').length !== after.split('\n').length && !/\\n/.test(after)) errors.push(`${file}: a literal swap changed the number of lines`)
      continue
    }
    let a; let b
    try { a = parse(file, before); b = parse(file, after) } catch (e) { errors.push(`${file}: does not parse after the edit: ${e.message}`); continue }
    if (a.bom !== b.bom) errors.push(`${file}: BOM changed`)
    if (a.eol !== b.eol) errors.push(`${file}: line ends changed`)
    if (a.finalNewline !== b.finalNewline) errors.push(`${file}: final newline changed`)
    if (b.members.length !== a.members.length + t.inserted.size - t.removed) errors.push(`${file}: ${a.members.length} members before, ${b.members.length} after, expected ${a.members.length + t.inserted.size - t.removed}`)
    if (b.duplicates.length > a.duplicates.length) errors.push(`${file}: new duplicate keys ${b.duplicates.filter((k) => !a.duplicates.includes(k)).join(', ')}`)
    // every key that was not named keeps its text, and the untouched keys keep their order
    const last = (scan) => { const m = new Map(); for (const x of scan.members) m.set(x.key, x.type === 'string' ? x.value : `<${x.type}>`); return m }
    const va = last(a); const vb = last(b)
    for (const [k, v] of va) {
      if (!vb.has(k)) { errors.push(`${file}: key ${k} disappeared`); continue }
      if (vb.get(k) !== v && !t.set.has(k)) errors.push(`${file}: text of ${k} changed without a fix for it`)
    }
    for (const k of vb.keys()) if (!va.has(k) && !t.inserted.has(k)) errors.push(`${file}: unexpected new key ${k}`)
    const skip = new Set([...t.inserted, ...t.moved])
    // order of the untouched keys, each at its last occurrence (the one a parser keeps)
    const order = (scan) => scan.members.filter((m) => !skip.has(m.key) && m.dupIndex === m.dupCount - 1).map((m) => m.key)
    const oa = order(a); const ob = order(b)
    if (oa.join('\n') !== ob.join('\n')) errors.push(`${file}: the order of untouched keys changed`)
    if (sortedFile(file, fixes) && inversions(b.members.map((m) => m.key)) > inversions(a.members.map((m) => m.key))) errors.push(`${file}: more keys out of order than before`)
    // line-level: only as many lines differ as there are edits
    const la = before.split('\n'); const lb = after.split('\n')
    const expectedDelta = t.inserted.size - t.removed
    if (!file.endsWith('.resx') && lb.length - la.length !== expectedDelta) errors.push(`${file}: ${lb.length - la.length} line(s) added, expected ${expectedDelta}`)
  }
  // de and en of one store keep the same key set, and touched keys the same placeholders
  const pairOf = (file) => (/(^|\/)de\.json$/.test(file) ? file.replace(/de\.json$/, 'en.json') : /(^|\/)en\.json$/.test(file) ? file.replace(/en\.json$/, 'de.json')
    : /\.de\.resx$/.test(file) ? file.replace(/\.de\.resx$/, '.en.resx') : /\.en\.resx$/.test(file) ? file.replace(/\.en\.resx$/, '.de.resx') : null)
  const seen = new Set()
  for (const [file, t] of touched) {
    if (!isStore(file) || seen.has(file)) continue
    const other = pairOf(file)
    if (!other) continue
    const otherText = read(other)
    if (otherText == null) continue
    seen.add(file); seen.add(other)
    let a; let b
    try { a = parse(file, current.get(file)); b = parse(other, otherText) } catch { continue }
    const ka = new Map(a.members.filter((m) => m.type === 'string').map((m) => [m.key, m.value]))
    const kb = new Map(b.members.filter((m) => m.type === 'string').map((m) => [m.key, m.value]))
    const oa = original.get(file) ? parse(file, original.get(file)) : null
    const ob = original.get(other) ? parse(other, original.get(other)) : null
    const hadSameKeys = oa && ob && new Set(oa.members.map((m) => m.key)).size === new Set(ob.members.map((m) => m.key)).size
    for (const k of ka.keys()) if (!kb.has(k) && hadSameKeys) errors.push(`${file}: key ${k} is missing in ${other}`)
    for (const k of kb.keys()) if (!ka.has(k) && hadSameKeys) errors.push(`${other}: key ${k} is missing in ${file}`)
    const tt = touched.get(other) || { set: new Set(), inserted: new Set() }
    for (const k of new Set([...t.set, ...t.inserted, ...tt.set, ...tt.inserted])) {
      if (!ka.has(k) || !kb.has(k)) continue
      const pa = placeholders(ka.get(k)).join(' '); const pb = placeholders(kb.get(k)).join(' ')
      if (pa !== pb) {
        // a mismatch that was there before and is not made worse is not this run's error
        const before = oa && ob ? [oa, ob].map((s) => placeholders((s.members.filter((m) => m.key === k).pop() || {}).value || '').join(' ')) : null
        if (!before || before[0] === before[1]) errors.push(`${k}: placeholders differ after the edit: [${pa}] in ${file}, [${pb}] in ${other}`)
      }
    }
  }

  const files = [...touched.keys()].filter((f) => original.get(f) !== current.get(f)).concat([...created.keys()])
  if (!dryRun && errors.length === 0) {
    for (const f of files) {
      const p = join(clone, f)
      mkdirSync(dirname(p), { recursive: true })
      writeFileSync(p, created.has(f) ? created.get(f) : current.get(f))
    }
  }
  return { applied, skipped, errors, files }
}

// store S is the sorted one: a fix list says so through placement / move-key
function sortedFile(file, fixes) { return fixes.some((f) => f.file === file && (f.placement === 'sorted' || f.type === 'move-key')) }

function main() {
  const a = {}; const argv = process.argv.slice(2)
  for (let i = 0; i < argv.length; i++) {
    if (argv[i] === '--clone') a.clone = argv[++i]
    else if (argv[i] === '--fixes') a.fixes = argv[++i]
    else if (argv[i] === '--result') a.result = argv[++i]
    else if (argv[i] === '--dry-run') a.dryRun = true
    else { process.stderr.write(`unknown argument ${argv[i]}\n`); process.exit(2) }
  }
  if (!a.clone || !a.fixes) { process.stderr.write('usage: apply-fixes.mjs --clone <dir> --fixes <fixes.json> [--result <file>] [--dry-run]\n'); process.exit(2) }
  const fixes = JSON.parse(readFileSync(a.fixes, 'utf8'))
  const res = applyFixes(a.clone, Array.isArray(fixes) ? fixes : fixes.fixes, { dryRun: a.dryRun })
  const out = JSON.stringify(res, null, 1)
  if (a.result) writeFileSync(a.result, out); else process.stdout.write(out + '\n')
  process.stderr.write(`applied ${res.applied.length}, skipped ${res.skipped.length}, ${res.errors.length} validation error(s), ${res.files.length} file(s)\n`)
  for (const e of res.errors) process.stderr.write(`  ERROR ${e}\n`)
  process.exit(res.errors.length ? 1 : 0)
}
if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) main()
