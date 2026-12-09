// Where translation keys are referenced in source code.
//   sites    = a literal at a place that is known to be translated  -> drives MISSING
//   literals = any string literal equal to a store key              -> drives UNUSED
// Three scanners: Angular frontends (ts + html), C# services, jsreport PDF templates.
import { posix } from 'node:path'
import { KEY_SRC, lineOf } from './stores.mjs'

// A key at a translation site starts with a letter (store keys may start with a digit, sites never do).
const K = '[\\p{L}_][\\p{L}\\p{N}_.\\-]*'
const KRE = new RegExp(`^${K}$`, 'u')
const PREFIX = '[A-Za-z_][\\w\\-]*(?:\\.[\\w\\-]+)*\\.'

export function isTestPath(p) {
  return /\.(spec|test|cy|mock|stub|fixture)\.[cm]?[jt]s$|(^|\/)(cypress|e2e|testing|__tests__|__mocks__|mocks?|fixtures?|test|tests)\/|\.(Tests?|TESTS|IntegrationTests|UnitTests)\/|Tests?\.cs$|(^|\/)[\w.]*Tests?[\w.]*\//.test(p)
}
export function isGeneratedPath(p) {
  return /(^|\/)src\/(app\/)?api\//.test(p) || /\.g\.cs$/.test(p)
}

function lineIndex(text) {
  let starts = null
  return (offset) => {
    if (!starts) { starts = [0]; for (let i = 0; i < text.length; i++) if (text.charCodeAt(i) === 10) starts.push(i + 1) }
    return lineOf(starts, offset)
  }
}

const KEY_NAME_DENY = /(storage|cache|data|track|form|lock|api|sort|query|state|session|route|primary|salt|hash|json|scope|config|idempotency|dedupe|registry|feature|secret|public|private|encryption|map|object|group|row|column|option)_?keys?$/i
const TS_KEYWORDS = new Set(['if', 'for', 'while', 'switch', 'catch', 'function', 'return', 'constructor', 'super', 'typeof', 'new', 'await', 'else', 'do', 'try', 'with'])
const TRANSLATE_FNS = ['translate', 'selectTranslate', 'translateObject', 'selectTranslateObject', 'translateKey', 'translateIfNotNull']
const SEED_WRAPPERS = [['presentToastAsync', 0], ['presentButtonToastAsync', 0], ['translateIfNotNull', 0], ['translateKey', 0]]

function matchingClose(text, open, max = 20000) {
  const o = text[open]; const c = o === '{' ? '}' : o === '[' ? ']' : ')'
  let depth = 0
  const end = Math.min(text.length, open + max)
  for (let i = open; i < end; i++) {
    const ch = text[i]
    if (ch === '"' || ch === "'" || ch === '`') { // skip strings
      const q = ch; i++
      while (i < end && text[i] !== q) { if (text[i] === '\\') i++; i++ }
      continue
    }
    if (ch === o) depth++
    else if (ch === c) { depth--; if (depth === 0) return i }
  }
  return -1
}

// ------------------------------------------------------------------ Angular --------------------------------------
// files: Map path -> text (ts + html). allKeys: Set of every store key (limits what is kept as a literal).
export function scanNg(repo, files, allKeys, consumerOf) {
  const lits = []; const sites = []; const families = []; const maps = []
  const reLit = new RegExp(`(['"\`])(${KEY_SRC})\\1`, 'gu')
  const reAttr = new RegExp(`\\s([a-zA-Z][\\w\\-:.]*)\\s*=\\s*"(${KEY_SRC})"`, 'gu')
  const reSingle = new RegExp(`(['\`])(${KEY_SRC})\\1`, 'gu')
  const rePipe = new RegExp(`(['"\`])(${K})\\1\\s*\\)?\\s*\\|\\s*transloco\\b`, 'gu')
  const reTern = new RegExp(`\\?\\s*(['"\`])(${K})\\1\\s*:\\s*(['"\`])(${K})\\3\\s*\\)?\\s*\\|\\s*transloco\\b`, 'gu')
  const reParenTern = /\(([^()|]*\?[^()|]*)\)\s*\|\s*transloco\b/g
  const reOperand = new RegExp(`(?:\\?\\??|:|\\|\\|)\\s*(['"\`])(${K})\\1`, 'gu')
  const reCall = new RegExp(`(?:\\.|\\b)(${TRANSLATE_FNS.join('|')})\\s*(?:<[^<>()]*>)?\\(\\s*(['"\`])(${K})\\2`, 'gu')
  const reKeyProp = new RegExp(`\\b([A-Za-z_]\\w*Keys?)\\s*[:=]\\s*(['"\`])(${K})\\2`, 'gu')
  const reKeyBound = new RegExp(`\\[(\\w*Keys?)\\]\\s*=\\s*"\\s*'(${K})'\\s*"`, 'gu')
  const reF1 = new RegExp(`(['"\`])(${PREFIX})\\1\\s*\\+`, 'g')
  const reF2 = new RegExp(`\`(${PREFIX})\\$\\{[^\`}]*\\}((?:\\.[\\w\\-]+)*)\``, 'g')
  const reConst = new RegExp(`\\b(?:const|readonly|static)\\s+(\\w+)(?:\\s*:\\s*string)?\\s*=\\s*(['"\`])(${K}\\.?)\\2`, 'gu')
  const reMapRef = /\b(\w+?)(TranslocoMap|Options)\b/g
  const reMapDecl = /export const (\w+?)(TranslocoMap|Options)\b[^=\n]*=\s*(?:\/\*[^*]*\*\/\s*)?(?:\(\(\)\s*=>\s*\(?\s*)?([[{])/g

  const mapRefs = new Set()
  const components = []                // {file, selectors, template, tplFile, inputs:Set}
  const wrappers = new Map(SEED_WRAPPERS)
  const srcFiles = []

  for (const [path, text] of files) {
    const test = isTestPath(path); const gen = isGeneratedPath(path)
    const cls = test ? 'test' : gen ? 'gen' : 'src'
    const html = path.endsWith('.html')
    const ln = lineIndex(text)
    const consumer = consumerOf(path)

    // literals equal to a store key
    if (html) {
      for (const m of text.matchAll(reSingle)) if (allKeys.has(m[2])) lits.push({ key: m[2], file: path, line: ln(m.index), cls, how: 'html-expr', consumer })
      for (const m of text.matchAll(reAttr)) if (allKeys.has(m[2])) lits.push({ key: m[2], file: path, line: ln(m.index), cls, how: 'html-attr', consumer, attr: m[1] })
    } else {
      for (const m of text.matchAll(reLit)) if (allKeys.has(m[2])) lits.push({ key: m[2], file: path, line: ln(m.index), cls, how: 'ts', consumer })
    }

    if (gen) {
      if (/\.ts$/.test(path)) {
        for (const m of text.matchAll(reMapDecl)) {
          const open = m.index + m[0].length - 1
          const close = matchingClose(text, open)
          if (close < 0) continue
          const block = text.slice(open, close + 1)
          const keys = []
          for (const k of block.matchAll(/'([^'\n]+)'/g)) if (k[1].includes('.') && KRE.test(k[1])) keys.push({ key: k[1], line: ln(open + k.index) })
          maps.push({ enumName: m[1], mapKind: m[2], file: path, keys, consumer })
        }
      }
      continue
    }
    if (test) continue
    srcFiles.push([path, text, ln, consumer])

    for (const m of text.matchAll(reMapRef)) mapRefs.add(m[1] + m[2])

    const site = (key, kind, index, extra) => sites.push({ key, kind, file: path, line: ln(index), consumer, ...(extra || {}) })
    for (const m of text.matchAll(rePipe)) site(m[2], 'pipe', m.index)
    for (const m of text.matchAll(reTern)) site(m[2], 'pipe-ternary', m.index)
    for (const m of text.matchAll(reParenTern)) for (const o of m[1].matchAll(reOperand)) site(o[2], 'pipe-ternary', m.index)
    for (const m of text.matchAll(reCall)) site(m[3], 'call', m.index)
    for (const m of text.matchAll(reKeyProp)) if (!KEY_NAME_DENY.test(m[1])) site(m[3], 'key-prop', m.index, { name: m[1], weak: true })
    for (const m of text.matchAll(reKeyBound)) if (!KEY_NAME_DENY.test(m[1])) site(m[2], 'key-prop', m.index, { name: m[1], weak: true })

    // dynamic families
    for (const m of text.matchAll(reF1)) families.push({ prefix: m[2], suffix: '', file: path, line: ln(m.index), form: 'concat', consumer })
    for (const m of text.matchAll(reF2)) families.push({ prefix: m[1], suffix: m[2] || '', file: path, line: ln(m.index), form: 'template', consumer })
    if (/selectTranslateObject\(\s*['"]primeng['"]/.test(text)) families.push({ prefix: 'primeng.', suffix: '', file: path, line: 1, form: 'subtree', consumer })
    if (!html) {
      for (const c of text.matchAll(reConst)) {
        const name = c[1]; const value = c[3]
        // `${X}.a.b`, `${X}.a.${y}` and, for a const that already ends in a dot, `${X}a` / `${X}${y}`
        const reUse = new RegExp(`\\$\\{\\s*(?:this\\.)?${name}\\s*\\}([\\w\\-.]*)(\\$\\{)?`, 'g')
        for (const u of text.matchAll(reUse)) {
          const tail = u[1]
          if (!value.endsWith('.') && !tail.startsWith('.')) continue
          if (u[2]) families.push({ prefix: `${value}${tail}`, suffix: '', file: path, line: ln(u.index), form: 'const-template', consumer })
          else if (tail && !tail.endsWith('.')) site(`${value}${tail}`, 'const-template', u.index, { weak: true })
        }
        if (value.endsWith('.') && new RegExp(`\\b${name}\\s*\\+|\\+\\s*${name}\\b`).test(text)) {
          families.push({ prefix: value, suffix: '', file: path, line: ln(c.index), form: 'const-concat', consumer })
        }
      }
    }

    // components (for key-typed inputs) and wrapper functions
    if (!html) {
      if (text.includes('@Component')) {
        const sel = /selector:\s*['"`]([^'"`]+)['"`]/.exec(text)
        const tplUrl = /templateUrl:\s*['"`]([^'"`]+)['"`]/.exec(text)
        const inline = /template:\s*`([\s\S]*?)`\s*,?\s*(?:\n|\})/.exec(text)
        const inputs = new Set()
        for (const m of text.matchAll(/\b(\w+)\s*(?::\s*[^=;\n]+)?=\s*input(?:\.required)?\s*(?:<[^;\n]*?>)?\s*\(/g)) inputs.add(m[1])
        for (const m of text.matchAll(/@Input\([^)]*\)\s*(?:(?:public|protected|private|readonly|set)\s+)*(\w+)/g)) inputs.add(m[1])
        if (sel && inputs.size > 0) {
          components.push({
            file: path,
            selectors: sel[1].split(',').map((s) => s.trim()).filter((s) => /^[a-z][\w-]*$/.test(s)),
            tplFile: tplUrl ? posix.normalize(posix.join(posix.dirname(path), tplUrl[1])) : null,
            inline: inline ? inline[1] : null, inputs, ts: text,
          })
        }
      }
      for (const m of text.matchAll(/(?:^|\n)[ \t]*(?:(?:public|private|protected|static|async|export|function|override)\s+)*(\w+)\s*(?:<[^>\n]*>)?\(([^()]*)\)\s*(?::\s*[^={;\n]+)?\s*\{/g)) {
        const name = m[1]
        if (TS_KEYWORDS.has(name) || TRANSLATE_FNS.includes(name) || name.length < 5) continue
        const open = m.index + m[0].length - 1
        const close = matchingClose(text, open, 6000)
        const body = text.slice(open, close < 0 ? open + 1500 : close)
        const params = m[2].split(',').map((p) => (/^\s*(?:(?:public|private|protected|readonly)\s+)*(\w+)/.exec(p) || [])[1])
        params.forEach((p, i) => {
          if (!p) return
          if (new RegExp(`\\b(?:${TRANSLATE_FNS.join('|')})\\s*(?:<[^<>()]*>)?\\(\\s*${p}\\b(?!\\s*[.(\\[])`).test(body)) wrappers.set(name, i)
        })
      }
    }
  }

  // wrapper call sites
  for (const [name, idx] of wrappers) {
    const re = new RegExp(`\\b${name}\\s*\\(\\s*${'(?:[^,()]*,\\s*)'.repeat(idx)}(['"\`])(${K})\\1(\\s*,\\s*false\\b)?`, 'gu')
    for (const [path, text, ln, consumer] of srcFiles) {
      if (!text.includes(name)) continue
      for (const m of text.matchAll(re)) {
        if (m[3]) continue    // presentToastAsync(text, false): the caller says "do not translate"
        sites.push({ key: m[2], kind: 'wrapper', file: path, line: ln(m.index), consumer, name, weak: true })
      }
    }
  }

  // key-typed inputs: an input the component itself pipes through transloco
  const keyInputs = new Map()   // selector -> Set(input)
  for (const c of components) {
    const tpl = c.inline ?? (c.tplFile ? files.get(c.tplFile) : null)
    const typed = new Set()
    if (tpl) {
      const alias = new Map()
      for (const m of tpl.matchAll(/@if\s*\(\s*(\w+)\(\)\s*;\s*as\s+(\w+)\s*\)/g)) if (c.inputs.has(m[1])) alias.set(m[2], m[1])
      for (const m of tpl.matchAll(/@let\s+(\w+)\s*=\s*(\w+)\(\)\s*;/g)) if (c.inputs.has(m[2])) alias.set(m[1], m[2])
      for (const m of tpl.matchAll(/\b(\w+)(\(\))?\s*!?\s*\)?\s*\|\s*transloco\b/g)) {
        if (c.inputs.has(m[1])) typed.add(m[1])
        else if (alias.has(m[1])) typed.add(alias.get(m[1]))
      }
    }
    for (const m of c.ts.matchAll(new RegExp(`\\b(?:${TRANSLATE_FNS.join('|')})\\s*(?:<[^<>()]*>)?\\(\\s*this\\.(\\w+)\\(\\)`, 'g'))) if (c.inputs.has(m[1])) typed.add(m[1])
    if (typed.size === 0) continue
    for (const s of c.selectors) {
      if (!keyInputs.has(s)) keyInputs.set(s, new Set())
      for (const t of typed) keyInputs.get(s).add(t)
    }
  }
  if (keyInputs.size > 0) {
    const reTag = new RegExp(`<(${[...keyInputs.keys()].map((s) => s.replace(/[-]/g, '\\-')).join('|')})(?=[\\s>/])`, 'g')
    for (const [path, text, ln, consumer] of srcFiles) {
      for (const m of text.matchAll(reTag)) {
        let end = m.index + m[0].length
        for (; end < text.length && text[end] !== '>'; end++) {
          if (text[end] === '"' || text[end] === "'") { const q = text[end]; end = text.indexOf(q, end + 1); if (end < 0) { end = text.length; break } }
        }
        const tag = text.slice(m.index, end)
        for (const input of keyInputs.get(m[1])) {
          const st = new RegExp(`\\s${input}\\s*=\\s*"(${K})"`, 'u').exec(tag)
          if (st) sites.push({ key: st[1], kind: 'key-input', file: path, line: ln(m.index + st.index), consumer, name: `${m[1]}.${input}`, weak: true })
          const bd = new RegExp(`\\[${input}\\]\\s*=\\s*"([^"]*)"`).exec(tag)
          if (bd) {
            for (const o of bd[1].matchAll(new RegExp(`'(${K})'`, 'gu'))) {
              // only literals that are the value itself or a ternary / fallback operand
              const before = bd[1].slice(0, o.index).trimEnd()
              if (before === '' || /(\?\??|:|\|\|)$/.test(before)) sites.push({ key: o[1], kind: 'key-input', file: path, line: ln(m.index + bd.index), consumer, name: `${m[1]}.${input}`, weak: true })
            }
          }
        }
      }
    }
  }

  for (const mp of maps) mp.referenced = mapRefs.has(mp.enumName + mp.mapKind)
  return {
    repo, lits, sites, families, maps,
    keyInputs: [...keyInputs].map(([s, set]) => ({ selector: s, inputs: [...set] })),
    wrappers: [...wrappers].map(([name, index]) => ({ name, index })),
  }
}

// ------------------------------------------------------------------ C# -------------------------------------------
const KEY_FILE_NAME = /(ErrorKeys|ErrorKeyConsts|TranslationKey\w*|TranslationKeys|StellaConsts)\.cs$/
const CS_KEY = '[a-z][A-Za-z0-9_\\-]*(?:\\.[A-Za-z0-9_\\-]+)+'

function innermostClass(text, offset) {
  // nearest enclosing type (class, struct, record, interface) of an offset; good enough for const holders
  const stack = []; let depth = 0; let pending = null
  const re = /\b(?:class|struct|record|interface)\s+(\w+)|[{}]/g
  re.lastIndex = 0
  let m
  while ((m = re.exec(text)) && m.index < offset) {
    if (m[1]) pending = m[1]
    else if (m[0] === '{') { depth++; if (pending) { stack.push({ name: pending, depth }); pending = null } }
    else { if (stack.length && stack[stack.length - 1].depth === depth) stack.pop(); depth-- }
  }
  return stack.length ? stack[stack.length - 1].name : null
}

// filesByRepo: Map repo -> Map path -> text (only .cs). Scans all C# repos together, because key classes of one
// repo (bpp-shared) are used from the others.
export function scanCs(filesByRepo, allKeys) {
  const lits = []; const sites = []; const families = []; const consts = []
  const reLit = new RegExp(`"(${KEY_SRC})"`, 'gu')
  const reConst = /\bconst\s+string\s+(\w+)\s*=\s*"((?:[^"\\\n]|\\.)*)"/g
  const reKeyShape = new RegExp(`^${CS_KEY}$`)
  const reAttr = new RegExp(`\\[TranslocoKey\\(\\s*"(${CS_KEY})"`, 'g')
  const reErr = new RegExp(`CreateErrorResult\\(\\s*"(${CS_KEY})"`, 'g')
  const reTk = new RegExp(`\\bTranslationKey\\s*[=:]\\s*"(${CS_KEY})"`, 'g')
  const reThrow = new RegExp(`new\\s+(BrokerException|BrokernetForbiddenException|BrokernetUnauthorizedException|BrokernetConflictException)\\(\\s*"(${CS_KEY})"\\s*[,)]`, 'g')
  const reF4 = new RegExp(`\\$"(${PREFIX})\\{[^"}]*\\}((?:\\.\\w+)*)"`, 'g')

  // pass 1: const declarations
  for (const [repo, files] of filesByRepo) {
    for (const [path, text] of files) {
      const test = isTestPath(path)
      const ln = lineIndex(text)
      const cls = test ? 'test' : 'src'
      for (const m of text.matchAll(reLit)) if (allKeys.has(m[1])) lits.push({ key: m[1], file: path, line: ln(m.index), cls, how: 'cs', consumer: repo, repo })
      if (test) continue
      const here = []
      for (const m of text.matchAll(reConst)) {
        if (!reKeyShape.test(m[2])) continue
        here.push({ name: m[1], value: m[2], file: path, line: ln(m.index), repo, index: m.index })
      }
      if (here.length) {
        const hits = here.filter((c) => allKeys.has(c.value)).length
        const keyFile = KEY_FILE_NAME.test(path) || (here.length >= 3 && hits * 2 >= here.length)
        for (const c of here) {
          c.keyFile = keyFile
          c.cls = innermostClass(text, c.index)
          c.bare = (text.match(new RegExp(`\\b${c.name}\\b`, 'g')) || []).length - 1
          delete c.index
          consts.push(c)
        }
      }
      const code = (index) => !/^\s*(\/\/|\*|\/\*)/.test(text.slice(text.lastIndexOf('\n', index) + 1, index))   // not inside a comment line
      for (const m of text.matchAll(reAttr)) if (code(m.index)) sites.push({ key: m[1], kind: 'transloco-key-attr', file: path, line: ln(m.index), consumer: repo, repo })
      for (const m of text.matchAll(reErr)) if (code(m.index)) sites.push({ key: m[1], kind: 'create-error-result', file: path, line: ln(m.index), consumer: repo, repo })
      for (const m of text.matchAll(reTk)) if (code(m.index)) sites.push({ key: m[1], kind: 'translation-key-prop', file: path, line: ln(m.index), consumer: repo, repo })
      for (const m of text.matchAll(reThrow)) if (code(m.index)) sites.push({ key: m[2], kind: 'exception-key', file: path, line: ln(m.index), consumer: repo, repo })
      for (const m of text.matchAll(reF4)) families.push({ prefix: m[1], suffix: m[2] || '', file: path, line: ln(m.index), form: 'cs-interpolation', consumer: repo, repo })
    }
  }

  // pass 2: which consts are referenced as Class.NAME (also through a `using Alias = …Class;`)
  const classNames = new Set(consts.map((c) => c.cls).filter(Boolean))
  const pairs = new Set(); const testPairs = new Set()
  // lookahead, so that A.B.C yields both A.B and B.C (key classes are nested: CommonBackendErrorKeys.Contract.X)
  const rePair = /\b([A-Z]\w*)(?=\.([A-Za-z_]\w*)\b)/g
  for (const [, files] of filesByRepo) {
    for (const [path, text] of files) {
      const alias = new Map()
      for (const m of text.matchAll(/\busing\s+(\w+)\s*=\s*[\w.]*?(\w+)\s*;/g)) if (classNames.has(m[2])) alias.set(m[1], m[2])
      const target = isTestPath(path) ? testPairs : pairs
      for (const m of text.matchAll(rePair)) {
        const q = alias.get(m[1]) || m[1]
        if (classNames.has(q)) target.add(`${q}.${m[2]}`)
      }
    }
  }
  for (const c of consts) {
    const id = `${c.cls}.${c.name}`
    c.referenced = pairs.has(id) || c.bare > 0
    c.referencedInTests = testPairs.has(id)
  }
  return { lits, sites, families, consts }
}

// ------------------------------------------------------------------ PDF templates --------------------------------
export function scanPdf(repo, files, allKeys) {
  const lits = []; const sites = []
  const reLit = new RegExp(`(['"])(${KEY_SRC})\\1`, 'gu')
  const reGet = new RegExp(`\\{\\{\\{?\\s*getTranslation\\s+\\w+\\s+['"](${K})['"]`, 'gu')
  const reLabel = new RegExp(`\\blabel\\s*=\\s*['"](${K})['"]`, 'gu')
  for (const [path, text] of files) {
    const ln = lineIndex(text)
    for (const m of text.matchAll(reLit)) if (allKeys.has(m[2])) lits.push({ key: m[2], file: path, line: ln(m.index), cls: 'src', how: 'pdf', consumer: 'pdf', repo })
    for (const m of text.matchAll(reGet)) sites.push({ key: m[1], kind: 'pdf-getTranslation', file: path, line: ln(m.index), consumer: 'pdf', repo })
    if (/helper\.js\/content\.js$|helpers\.js$/.test(path)) {
      for (const m of text.matchAll(reLabel)) if (m[1].includes('.') || allKeys.has(m[1])) sites.push({ key: m[1], kind: 'pdf-helper-label', file: path, line: ln(m.index), consumer: 'pdf', repo, weak: true })
    }
  }
  return { repo, lits, sites, families: [] }
}
