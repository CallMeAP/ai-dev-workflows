// Parsers for the translation stores. They keep byte offsets, so a single value can be replaced later
// without reformatting the file, and they see what JSON.parse hides: duplicate keys and line numbers.

// A translation key: letters, digits, underscore, dot and hyphen. Keys with ß, hyphens and numeric segments exist.
export const KEY_SRC = '[\\p{L}\\p{N}_][\\p{L}\\p{N}_.\\-]*'
export const KEY_RE = new RegExp(`^${KEY_SRC}$`, 'u')

function lineStarts(text) {
  const starts = [0]
  for (let i = 0; i < text.length; i++) if (text.charCodeAt(i) === 10) starts.push(i + 1)
  return starts
}
export function lineOf(starts, offset) {
  let lo = 0; let hi = starts.length - 1
  while (lo < hi) { const mid = (lo + hi + 1) >> 1; if (starts[mid] <= offset) lo = mid; else hi = mid - 1 }
  return lo + 1
}

function skipWs(t, p) {
  while (p < t.length) { const c = t.charCodeAt(p); if (c === 32 || c === 9 || c === 10 || c === 13) p++; else break }
  return p
}
function scanString(t, p) { // t[p] === '"'; returns offset after the closing quote
  let i = p + 1
  while (i < t.length) {
    const c = t.charCodeAt(i)
    if (c === 92) i += 2
    else if (c === 34) return i + 1
    else i++
  }
  throw new Error(`unterminated string at offset ${p}`)
}
function scanValue(t, p) { // returns {type, start, end, members?|items?}
  const c = t[p]
  if (c === '"') return { type: 'string', start: p, end: scanString(t, p) }
  if (c === '{') {
    const members = []; let i = skipWs(t, p + 1)
    if (t[i] === '}') return { type: 'object', start: p, end: i + 1, members }
    for (;;) {
      if (t[i] !== '"') throw new Error(`expected a key at offset ${i}`)
      const keyStart = i; const keyEnd = scanString(t, i)
      i = skipWs(t, keyEnd)
      if (t[i] !== ':') throw new Error(`expected ':' at offset ${i}`)
      i = skipWs(t, i + 1)
      const v = scanValue(t, i)
      const m = { keyStart, keyEnd, key: JSON.parse(t.slice(keyStart, keyEnd)), ...v, valueStart: v.start, valueEnd: v.end }
      i = skipWs(t, v.end)
      m.hasComma = t[i] === ','
      members.push(m)
      if (t[i] === ',') { i = skipWs(t, i + 1); continue }
      if (t[i] === '}') return { type: 'object', start: p, end: i + 1, members }
      throw new Error(`expected ',' or '}' at offset ${i}`)
    }
  }
  if (c === '[') {
    const items = []; let i = skipWs(t, p + 1)
    if (t[i] === ']') return { type: 'array', start: p, end: i + 1, items }
    for (;;) {
      const v = scanValue(t, i); items.push(v)
      i = skipWs(t, v.end)
      if (t[i] === ',') { i = skipWs(t, i + 1); continue }
      if (t[i] === ']') return { type: 'array', start: p, end: i + 1, items }
      throw new Error(`expected ',' or ']' at offset ${i}`)
    }
  }
  let i = p
  while (i < t.length && !/[\s,\]}]/.test(t[i])) i++
  if (i === p) throw new Error(`unexpected character at offset ${p}`)
  return { type: 'literal', start: p, end: i }
}

function flatten(t, prefix, node, out) {
  if (node.type === 'string') out.push({ key: prefix, value: JSON.parse(t.slice(node.start, node.end)) })
  else if (node.type === 'object') for (const m of node.members) flatten(t, `${prefix}.${m.key}`, m, out)
  else if (node.type === 'array') node.items.forEach((it, i) => flatten(t, `${prefix}.${i}`, it, out))
}

// scanFlatJson(text) -> { bom, eol, indent, finalNewline, members, leaves, duplicates }
//   members: top-level members in file order: { key, type, value (strings only), valueStart, valueEnd, line,
//            lineStart, lineEnd (offset after the line's EOL), hasComma, oneLine, dupIndex, dupCount }
//   leaves:  string leaves below nested objects and arrays, keyed "<member>.<path>"; they are compared between
//            the languages but never edited.
export function scanFlatJson(input) {
  const bom = input.charCodeAt(0) === 0xfeff
  const t = input
  const starts = lineStarts(t)
  const eol = /\r\n/.test(t) ? '\r\n' : '\n'
  const p = skipWs(t, bom ? 1 : 0)
  if (t[p] !== '{') throw new Error('a translation file must be a JSON object')
  const root = scanValue(t, p)
  if (skipWs(t, root.end) !== t.length) throw new Error('unexpected content after the closing brace')
  const members = []; const leaves = []; const count = new Map()
  let indent = '  '
  for (const m of root.members) {
    const line = lineOf(starts, m.keyStart)
    const lineStart = starts[line - 1]
    const endLine = lineOf(starts, m.valueEnd)
    const lineEnd = endLine < starts.length ? starts[endLine] : t.length
    const before = t.slice(lineStart, m.keyStart)
    const after = t.slice(m.hasComma ? t.indexOf(',', m.valueEnd) + 1 : m.valueEnd, lineEnd)
    const oneLine = line === endLine && /^[ \t]*$/.test(before) && /^[ \t\r\n]*$/.test(after)
    if (members.length === 0 && /^[ \t]+$/.test(before)) indent = before
    const rec = {
      key: m.key, type: m.type, valueStart: m.valueStart, valueEnd: m.valueEnd, keyStart: m.keyStart, keyEnd: m.keyEnd,
      line, lineStart, lineEnd, hasComma: m.hasComma, oneLine,
    }
    if (m.type === 'string') rec.value = JSON.parse(t.slice(m.valueStart, m.valueEnd))
    else flatten(t, m.key, m, leaves)
    rec.dupIndex = count.get(m.key) || 0
    count.set(m.key, rec.dupIndex + 1)
    members.push(rec)
  }
  for (const m of members) m.dupCount = count.get(m.key)
  const duplicates = [...count].filter(([, n]) => n > 1).map(([k]) => k)
  return {
    bom, eol, indent, finalNewline: /\n$/.test(t), members, leaves, duplicates,
    closeBrace: root.end - 1,
  }
}

// The value a JSON parser returns for each key: the last occurrence wins.
export function effectiveMap(scan) {
  const map = new Map()
  for (const m of scan.members) if (m.type === 'string') map.set(m.key, m)
  return map
}

const XML_ENT = { lt: '<', gt: '>', amp: '&', quot: '"', apos: "'" }
export function xmlDecode(s) {
  return s.replace(/&(lt|gt|amp|quot|apos|#\d+|#x[0-9a-fA-F]+);/g, (m, e) => {
    if (e[0] === '#') return String.fromCodePoint(e[1] === 'x' ? parseInt(e.slice(2), 16) : Number(e.slice(1)))
    return XML_ENT[e]
  })
}
export function xmlEncode(s) {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
}

// parseResx(text) -> { bom, eol, finalNewline, members: [{key, value, valueStart, valueEnd, line}] }
export function parseResx(t) {
  const starts = lineStarts(t)
  const members = []; const count = new Map()
  const re = /<data\s+name="([^"]+)"([^>]*)>\s*<value>([\s\S]*?)<\/value>/g
  let m
  while ((m = re.exec(t))) {
    const valueStart = m.index + m[0].lastIndexOf('<value>') + '<value>'.length
    const rec = {
      key: xmlDecode(m[1]), type: 'string', value: xmlDecode(m[3]), valueStart, valueEnd: valueStart + m[3].length,
      line: lineOf(starts, m.index), oneLine: true,
    }
    rec.dupIndex = count.get(rec.key) || 0
    count.set(rec.key, rec.dupIndex + 1)
    members.push(rec)
  }
  for (const r of members) r.dupCount = count.get(r.key)
  // A lone <value/> has no text to capture: report it as an empty entry.
  const empty = /<data\s+name="([^"]+)"[^>]*>\s*<value\s*\/>/g
  while ((m = empty.exec(t))) {
    members.push({ key: xmlDecode(m[1]), type: 'string', value: '', valueStart: -1, valueEnd: -1, line: lineOf(starts, m.index), oneLine: true, dupIndex: 0, dupCount: 1 })
  }
  return {
    bom: t.charCodeAt(0) === 0xfeff, eol: /\r\n/.test(t) ? '\r\n' : '\n', finalNewline: /\n$/.test(t),
    members, leaves: [], duplicates: [...count].filter(([, n]) => n > 1).map(([k]) => k),
  }
}

export function parseStore(kind, text) {
  return kind === 'resx' ? parseResx(text) : scanFlatJson(text)
}

// Placeholders of a value as a sorted list: {{ x }} is normalised to {{x}}, {x} and {0} are kept as written.
export function placeholders(value) {
  const out = []
  const rest = String(value).replace(/\{\{\s*([^{}]*?)\s*\}\}/g, (m, name) => { out.push(`{{${name}}}`); return ' ' })
  for (const m of rest.matchAll(/\{([A-Za-z0-9_]+)\}/g)) out.push(`{${m[1]}}`)
  return out.sort()
}
