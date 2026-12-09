// String literals of a source file, the way the fix planner and the fix applier both see them.
export function unescapeLiteral(s) {
  return s.replace(/\\(u\{[0-9a-fA-F]+\}|u[0-9a-fA-F]{4}|.)/g, (m, c) => {
    if (c === 'n') return '\n'
    if (c === 't') return '\t'
    if (c === 'r') return '\r'
    if (c[0] === 'u' && c.length > 1) return String.fromCodePoint(parseInt(c.replace(/[u{}]/g, ''), 16))
    return c
  })
}
export function encodeLiteral(value, quote) {
  return quote + value.replace(/\\/g, '\\\\').split(quote).join(`\\${quote}`).replace(/\n/g, '\\n').replace(/\r/g, '\\r').replace(/\t/g, '\\t') + quote
}
// [{value, index, end, quote}] in file order. C# and Java know only "…"; TypeScript and JavaScript also '…' and `…`
// (a template literal with ${…} is still returned, it never equals a store text).
export function scanLiterals(path, text) {
  const cs = /\.(cs|java)$/.test(path)
  const re = cs ? /"((?:[^"\\\n]|\\.)*)"/g : /(['"`])((?:\\.|(?!\1)[^\\\n])*)\1/g
  const out = []
  for (const m of text.matchAll(re)) {
    const raw = cs ? m[1] : m[2]
    out.push({ value: unescapeLiteral(raw), index: m.index, end: m.index + m[0].length, quote: cs ? '"' : m[1] })
  }
  return out
}
