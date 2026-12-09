// User-visible text that never goes through a translation key, raw keys shown as text, mail template parity,
// and enum members the generated frontend client does not know yet. Everything here is a candidate list:
// the heuristics are deliberately simple, an agent triages the result.
import { isTestPath, isGeneratedPath } from './sites.mjs'
import { lineOf } from './stores.mjs'

const TEXT_ATTRS = new Set(['placeholder', 'title', 'alt', 'label', 'aria-label', 'arialabel', 'header', 'ptooltip', 'tooltip', 'summary',
  'emptymessage', 'heading', 'hint', 'text', 'message', 'subtitle', 'description', 'headertext', 'mattooltip'])
const SKIP_TAGS = new Set(['script', 'style', 'svg', 'code', 'pre'])
const ENTITY = /&(?:[a-z]+|#\d+|#x[0-9a-f]+);/gi

function lineIndex(text) {
  let starts = null
  return (o) => { if (!starts) { starts = [0]; for (let i = 0; i < text.length; i++) if (text.charCodeAt(i) === 10) starts.push(i + 1) } return lineOf(starts, o) }
}

// A string a person would read: it has letters, is not an identifier or key, and carries an upper-case or
// non-ASCII letter (CSS classes, paths and technical values are lower-case ASCII).
export function isProse(s) {
  const t = String(s).trim()
  if (t.length < 3 || !/\p{L}{3,}/u.test(t)) return false
  if (/^[\w.\-:/#@[\]()%]+$/.test(t)) return false                       // identifier, key, path, css token
  if (/^[dMyYHhmsSaEz.\-/: ,']+$/.test(t)) return false                   // date format
  if (/^(https?:|mailto:|tel:|\/|\.\/|data:)/.test(t)) return false
  if (!/[A-ZÄÖÜ]|[^\x00-\x7f]/.test(t)) return false
  if (/[{}<>=;]|=>|\$\{/.test(t)) return false                            // code
  return true
}
const norm = (s) => String(s).replace(/\s+/g, ' ').trim()

function balanced(text, open) { // offset of the ')' that closes text[open] === '('
  let depth = 0
  for (let i = open; i < text.length; i++) {
    const c = text[i]
    if (c === '"' || c === "'" || c === '`') { const q = c; i++; while (i < text.length && text[i] !== q) { if (text[i] === '\\') i++; i++ } continue }
    if (c === '(') depth++
    else if (c === ')') { depth--; if (depth === 0) return i }
  }
  return -1
}

// Text nodes and static attributes of an Angular template.
export function templateParts(html) {
  const texts = []; const attrs = []
  let i = 0
  const n = html.length
  const textNode = (start, end) => {
    let t = html.slice(start, end)
    if (!/\p{L}{2,}/u.test(t)) return
    t = t.replace(/\{\{[\s\S]*?\}\}/g, ' ')
    // control flow: @if (…) {  } @else {  @for (…) {  @case (…) {  @let x = …;
    let out = ''; let p = 0
    const re = /@(?:else\s+if|if|for|switch|case|defer|placeholder|loading|let|else|default|empty|error)\b/g
    let m
    while ((m = re.exec(t))) {
      out += t.slice(p, m.index)
      let q = m.index + m[0].length
      if (m[0] === '@let') { const semi = t.indexOf(';', q); q = semi < 0 ? t.length : semi + 1 } else {
        while (q < t.length && /\s/.test(t[q])) q++
        if (t[q] === '(') { const c = balanced(t, q); q = c < 0 ? t.length : c + 1 }
      }
      p = q; re.lastIndex = q
    }
    out += t.slice(p)
    out = norm(out.replace(/[{}]/g, ' ').replace(ENTITY, ' '))
    if (out) texts.push({ text: out, index: start })
  }
  while (i < n) {
    const lt = html.indexOf('<', i)
    if (lt < 0) { textNode(i, n); break }
    if (lt > i) textNode(i, lt)
    if (html.startsWith('<!--', lt)) { const e = html.indexOf('-->', lt + 4); i = e < 0 ? n : e + 3; continue }
    if (html[lt + 1] === '!') { const e = html.indexOf('>', lt); i = e < 0 ? n : e + 1; continue }   // <!doctype …>
    if (!/[A-Za-z/]/.test(html[lt + 1] || '')) { i = lt + 1; continue }
    let e = lt + 1
    for (; e < n && html[e] !== '>'; e++) if (html[e] === '"' || html[e] === "'") { const q = html.indexOf(html[e], e + 1); if (q < 0) { e = n; break } e = q }
    const tag = html.slice(lt, e + 1)
    const name = (/^<\/?([\w-]+)/.exec(tag) || [])[1]
    if (name && tag[1] !== '/') {
      for (const a of tag.matchAll(/\s([^\s=<>"'/]+)\s*=\s*"([^"]*)"/g)) attrs.push({ tag: name, name: a[1], value: a[2], index: lt + a.index })
      if (SKIP_TAGS.has(name.toLowerCase()) && !/\/>$/.test(tag)) {
        const close = html.toLowerCase().indexOf(`</${name.toLowerCase()}`, e)
        i = close < 0 ? n : close; continue
      }
    }
    i = e + 1
  }
  return { texts, attrs }
}

export function scanNoKey(ctx) {
  const findings = []; const candidates = []
  const add = (cls, repo, file, line, text, detail, extra) => {
    const f = { class: cls, store: null, key: null, lang: '', repo, file, line, detail, fixable: 'no', anchor: `${repo}|${file}|${norm(text).slice(0, 120)}`, text: norm(text).slice(0, 200), ...(extra || {}) }
    findings.push(f)
    if (cls !== 'raw-key-as-text') candidates.push({ class: cls, repo, file, line, text: f.text, consumer: extra?.consumer })
  }
  const isKey = (s) => ctx.allKeys.has(s) || /^[\p{L}_][\p{L}\p{N}_\-]*(\.[\p{L}\p{N}_\-]+)+$/u.test(s)

  for (const r of ctx.REPOS) {
    const files = ctx.tree.get(r.name)
    if (!files) continue
    if (r.kind === 'ng' && r.audit) {
      const translating = new Set((ctx.scans.find((s) => s.repo === r.name)?.wrappers || []).map((w) => w.name))
      for (const [path, text] of files) {
        if (isTestPath(path) || isGeneratedPath(path) || !/(^|\/)src\/app\//.test(path)) continue   // the app itself: no mock-ups, no index.html
        const consumer = ctx.consumerOf(r.name, path)
        const ln = lineIndex(text)
        const templates = []
        if (path.endsWith('.html')) templates.push({ html: text, base: 0 })
        else if (path.endsWith('.ts')) for (const m of text.matchAll(/\btemplate:\s*`([\s\S]*?)`\s*,?\s*(?:\n|\})/g)) templates.push({ html: m[1], base: m.index + m[0].indexOf('`') + 1 })
        for (const t of templates) {
          const parts = templateParts(t.html)
          for (const x of parts.texts) if (isProse(x.text) || /\p{L}{3,}\s+\p{L}{3,}/u.test(x.text)) add('hardcoded-text', r.name, path, ln(t.base + x.index + (t.html.slice(x.index).search(/\S/) || 0)), x.text, `text in the template without a key (${consumer}): "${x.text.slice(0, 90)}"`, { consumer })
          for (const a of parts.attrs) {
            const bound = /^\[(.+)\]$/.exec(a.name)
            const name = (bound ? bound[1] : a.name).toLowerCase()
            if (!TEXT_ATTRS.has(name) || /^[(*#@]/.test(a.name)) continue
            let value = a.value
            if (bound) { const lit = /^\s*'([^']*)'\s*$/.exec(value); if (!lit) continue; value = lit[1] }
            value = norm(value.replace(/\{\{[\s\S]*?\}\}/g, ' '))
            if (!value || isKey(value) || !isProse(value)) continue
            add('hardcoded-text', r.name, path, ln(t.base + a.index), value, `attribute ${a.name} on <${a.tag}> without a key (${consumer}): "${value.slice(0, 90)}"`, { consumer })
          }
        }
        if (!path.endsWith('.ts')) continue
        // prose handed to the user from TypeScript
        const reCall = /\b(showError|showSuccess|showWarning|showInfo|presentToastAsync|presentButtonToastAsync)\(\s*(['"`])((?:\\.|(?!\2)[^\\\n])*)\2/g
        for (const m of text.matchAll(reCall)) {
          const v = m[3]
          // a key handed to a notification service that shows its argument as it is (not a local helper of the same name)
          const viaService = /\b(?!this\b)\w+\.\s*$/.test(text.slice(Math.max(0, m.index - 40), m.index))
          if (isKey(v)) { if (viaService && !translating.has(m[1]) && v.includes('.')) add('raw-key-as-text', r.name, path, ln(m.index), v, `${m[1]}() shows its argument as it is, but gets the key "${v}"${ctx.allKeys.has(v) ? '' : ' (which no store has)'}`, { key: v, consumer }) } else if (isProse(v)) add('hardcoded-text', r.name, path, ln(m.index), v, `${m[1]}() with text instead of a key (${consumer}): "${v.slice(0, 90)}"`, { consumer })
        }
        const reProp = /\b(label|title|header|summary|detail|message|placeholder|tooltip|errorText|errorMessage|description|subtitle|hint)\s*[:=]\s*(['"`])((?:\\.|(?!\2)[^\\\n])*)\2/g
        for (const m of text.matchAll(reProp)) if (isProse(m[3])) add('hardcoded-text', r.name, path, ln(m.index), m[3], `${m[1]} with text instead of a key (${consumer}): "${m[3].slice(0, 90)}"`, { consumer })
        const reFallback = /(?:\?\?|\|\|)\s*(['"`])((?:\\.|(?!\1)[^\\\n])*)\1/g
        for (const m of text.matchAll(reFallback)) if (isProse(m[2]) && /\s/.test(m[2])) add('hardcoded-text', r.name, path, ln(m.index), m[2], `fallback text instead of a key (${consumer}): "${m[2].slice(0, 90)}"`, { consumer })
      }
    } else if (r.kind === 'cs') {
      const reThrow = /new\s+(BrokerException|BrokernetForbiddenException|BrokernetUnauthorizedException|BrokernetConflictException)\(\s*(\$?@?)"((?:[^"\\\n]|\\.)*)"/g
      const reAnno = /\bErrorMessage\s*=\s*"((?:[^"\\\n]|\\.)*)"/g
      for (const [path, text] of files) {
        if (!path.endsWith('.cs') || isTestPath(path)) continue
        const ln = lineIndex(text)
        for (const m of text.matchAll(reThrow)) {
          if (!m[2] && isKey(m[3])) continue
          if (!m[2].includes('$') && !/\p{L}{2,}/u.test(m[3])) continue
          add('prose-exception', r.name, path, ln(m.index), m[3], `${m[1]} with ${m[2].includes('$') ? 'an interpolated text' : 'a text'} instead of a key: "${m[3].slice(0, 90)}"`)
        }
        for (const m of text.matchAll(reAnno)) if (isProse(m[1])) add('dataannotation-message', r.name, path, ln(m.index), m[1], `validation message is a fixed text: "${m[1].slice(0, 90)}"`)
      }
    }
  }
  return { findings, candidates }
}

// ------------------------------------------------------------------ mails ------------------------------------------
export function scanMail(ctx) {
  const findings = []; const exports = []; const odd = []
  const candidates = { pairs: [], deOnly: [] }
  const files = ctx.tree.get('bpp-mail')
  if (files) {
    const TPL = 'src/main/resources/templates/'
    const bases = new Map()   // base -> {de, en}
    for (const p of files.keys()) {
      const m = /^src\/main\/resources\/templates\/(.+)_(de|en)\.html$/.exec(p)
      if (m) { if (!bases.has(m[1])) bases.set(m[1], {}); bases.get(m[1])[m[2]] = p }
    }
    // Java: which command type renders which template
    const cmdTemplates = new Map()
    for (const [p, text] of files) {
      if (!p.endsWith('.java')) continue
      const tpls = [...text.matchAll(/"([\w\-/]+)"/g)].map((m) => m[1]).filter((t) => bases.has(t))
      if (!tpls.length) continue
      for (const c of new Set([...text.matchAll(/\b(\w+Command)\b/g)].map((m) => m[1]))) {
        if (!cmdTemplates.has(c)) cmdTemplates.set(c, new Set())
        for (const t of tpls) cmdTemplates.get(c).add(t)
      }
    }
    // C#: with which locale each command is built
    const locale = new Map()  // command -> {fixed, variable, sites:[], literalSubject:[]}
    for (const r of ctx.REPOS) {
      if (r.kind !== 'cs' || !ctx.tree.get(r.name)) continue
      for (const [p, text] of ctx.tree.get(r.name)) {
        if (!p.endsWith('.cs') || isTestPath(p)) continue
        const ln = lineIndex(text)
        for (const m of text.matchAll(/(?:\bnew\s+(\w+Command)\s*(?:\(\s*\))?|\b(\w+Command)\s+\w+\s*=\s*new\s*\(\s*\))\s*\{/g)) {
          const cmd = m[1] || m[2]
          const open = m.index + m[0].length - 1
          let depth = 0; let end = open
          for (; end < text.length && end < open + 6000; end++) { if (text[end] === '{') depth++; else if (text[end] === '}') { depth--; if (depth === 0) break } }
          const block = text.slice(open, end)
          const loc = /\bLocale\s*=\s*/.exec(block)
          if (!loc) continue
          // the expression ends at the next comma or closing brace outside parentheses
          let e = loc.index + loc[0].length; let par = 0
          for (; e < block.length; e++) {
            const c = block[e]
            if (c === '(') par++; else if (c === ')') par--
            else if (par === 0 && (c === ',' || c === '}' || c === ';')) break
          }
          const expr = block.slice(loc.index + loc[0].length, e).trim()
          const fixedDe = /^[\w.]*Locale\.De$|^"de"$/i.test(expr)
          if (!locale.has(cmd)) locale.set(cmd, { fixed: 0, variable: 0, sites: [], literalSubject: [] })
          const rec = locale.get(cmd)
          if (fixedDe) rec.fixed++; else { rec.variable++; rec.sites.push({ repo: r.name, file: p, line: ln(m.index), expr: expr.replace(/\s+/g, ' ').slice(0, 120) }) }
          const subj = /\bMailSubject\s*=\s*(\$?"(?:[^"\\\n]|\\.)*")\s*[,}]/.exec(block)
          if (!fixedDe && subj) rec.literalSubject.push({ repo: r.name, file: p, line: ln(m.index), subject: subj[1].slice(0, 120) })
        }
      }
    }
    for (const [base, f] of [...bases].sort((a, b) => a[0].localeCompare(b[0]))) {
      if (f.de && f.en) {
        candidates.pairs.push({ base, de: `mail/${base}_de.html`, en: `mail/${base}_en.html` })
        exports.push([`mail/${base}_de.html`, files.get(f.de)], [`mail/${base}_en.html`, files.get(f.en)])
        continue
      }
      if (!f.de) { findings.push({ class: 'mail-no-de', store: null, key: base, lang: 'de', repo: 'bpp-mail', file: f.en, line: 1, detail: 'mail template exists only in English', fixable: 'no', anchor: base }); continue }
      const cmds = [...cmdTemplates].filter(([, set]) => set.has(base)).map(([c]) => c)
      const recs = cmds.map((c) => locale.get(c)).filter(Boolean)
      const variable = recs.flatMap((r) => r.sites)
      const reach = variable.length ? 'yes' : recs.some((r) => r.fixed > 0) ? 'no' : 'unknown'
      const where = variable[0]
      findings.push({
        class: reach === 'yes' ? 'mail-no-en' : 'mail-de-only', store: null, key: base, lang: 'en', repo: 'bpp-mail', file: f.de, line: 1, anchor: base,
        detail: reach === 'yes' ? `German-only template, but ${cmds.join(', ')} is sent with a variable locale (${where.repo}/${where.file}:${where.line}); the mail falls back to German`
          : reach === 'no' ? 'German-only template; every caller sends it in German' : `German-only template; the caller's locale could not be resolved${cmds.length ? ` (${cmds.join(', ')})` : ''}`,
        fixable: reach === 'yes' ? 'llm' : 'no', reach, commands: cmds,
      })
      if (reach !== 'no') {
        candidates.deOnly.push({ base, de: `mail/${base}_de.html`, reach, commands: cmds, callers: variable.slice(0, 3), target: `${TPL}${base}_en.html` })
        exports.push([`mail/${base}_de.html`, files.get(f.de)])
      }
    }
    for (const [cmd, rec] of locale) {
      for (const s of rec.literalSubject) findings.push({ class: 'mail-subject-one-language', store: null, key: cmd, lang: '', repo: s.repo, file: s.file, line: s.line, anchor: `${cmd}|${s.file}`, detail: `${cmd} is sent with a variable locale but a fixed subject ${s.subject}`, fixable: 'no' })
    }
  }
  // small stores that an agent reads as a whole
  const ida = ctx.tree.get('bpp-id-austria-connector')
  if (ida) for (const [p, text] of ida) if (/IdAustriaCallbackPageRenderer\.cs$/.test(p)) { exports.push(['odd/IdAustriaCallbackPageRenderer.cs', text]); odd.push({ name: 'ID Austria callback page (in-code dictionary de/en)', file: 'odd/IdAustriaCallbackPageRenderer.cs', source: `bpp-id-austria-connector/${p}` }) }
  return { findings, candidates, odd, exports }
}

// ------------------------------------------------------------------ enum delta -------------------------------------
const lowerFirst = (s) => s.charAt(0).toLowerCase() + s.slice(1)

export function scanEnumDelta(ctx) {
  const findings = []
  const wanted = new Map()   // `${repo}|${enum}` -> {store, keys:Set, map}
  for (const m of ctx.maps) {
    if (!m.referenced) continue
    const id = `${m.repo}|${m.enumName}`
    if (!wanted.has(id)) wanted.set(id, { store: m.store, keys: new Set(), map: m })
    for (const k of m.keys) wanted.get(id).keys.add(k.key)
  }
  if (wanted.size === 0) return { findings }
  const names = new Set([...wanted.values()].map((w) => w.map.enumName))
  const defs = new Map()     // enum name -> [{repo, file, line, members}]
  for (const r of ctx.REPOS) {
    if (r.kind !== 'cs' || !ctx.tree.get(r.name)) continue
    for (const [p, text] of ctx.tree.get(r.name)) {
      if (!p.endsWith('.cs') || isTestPath(p) || !text.includes('enum ')) continue
      for (const m of text.matchAll(/\benum\s+(\w+)\s*(?::\s*\w+\s*)?\{([\s\S]*?)\n\s*\}/g)) {
        if (!names.has(m[1])) continue
        const body = m[2].replace(/\/\*[\s\S]*?\*\//g, '').split('\n').filter((l) => !/^\s*(\/\/|#)/.test(l)).join('\n')
        const members = []; let override = null
        for (const part of body.split(/,(?![^[]*\])/)) {
          const key = /\[TranslocoKey\(\s*"([^"]+)"/.exec(part); if (key) override = key[1]
          const name = /(?:^|\]|\n)\s*([A-Z_]\w*)\s*(?:=\s*[^,\n]+)?\s*$/.exec(part.replace(/\[[^\]]*\]/g, ' ').trimEnd())
          if (name) { members.push({ name: name[1], key: override }); override = null }
        }
        if (!defs.has(m[1])) defs.set(m[1], [])
        defs.get(m[1]).push({ repo: r.name, file: p, line: lineIndex(text)(m.index), members })
      }
    }
  }
  for (const w of wanted.values()) {
    if (!ctx.cfgOf.get(w.map.repo).audit) continue   // only the frontends the check is about
    const d = defs.get(w.map.enumName)
    if (!d || d.length !== 1) continue      // not a backend enum, or the name is not unique: nothing to compare
    for (const mem of d[0].members) {
      const key = mem.key || `${lowerFirst(w.map.enumName)}.${lowerFirst(mem.name)}`
      if (w.keys.has(key)) continue
      const st = ctx.stores[w.store]
      findings.push({
        class: 'enum-pending', store: w.store, key, lang: '', repo: d[0].repo, file: d[0].file, line: d[0].line,
        detail: `${w.map.enumName}.${mem.name} exists in the backend, but the generated client of ${w.map.repo} does not have it yet; the store ${st.keys.has(key) ? 'already has' : 'has no'} text for it`,
        fixable: st.keys.has(key) ? 'no' : 'llm',
      })
    }
  }
  return { findings }
}
