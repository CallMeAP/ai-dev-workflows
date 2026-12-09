#!/usr/bin/env node
// bpp-check-translation-keys: deterministic collector. Reads every repo at a ref (default origin/development),
// never a working tree, and writes stores, usage, findings and the review batches to --out.
import { createHash } from 'node:crypto'
import { existsSync, mkdirSync, readFileSync, writeFileSync, mkdtempSync, rmSync } from 'node:fs'
import { homedir, tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { git, isRepo, readTree, resolveRef } from './gitread.mjs'
import { parseStore, placeholders } from './stores.mjs'
import { scanNg, scanCs, scanPdf, isTestPath } from './sites.mjs'
import { storeDefects } from './defects.mjs'
import { scanNoKey, scanMail, scanEnumDelta } from './nokey.mjs'

const HERE = dirname(fileURLToPath(import.meta.url))
const RENDERED_ROOT = '/home/alex/Entwicklung/bpp'

export const STORES = {
  A: {
    id: 'A', title: 'bpp-backend i18n JSON', repo: 'bpp-backend', kind: 'json', sorted: false,
    files: { de: 'BPP.Backend.NET/BPP.Backend.NET.App/wwwroot/i18n/de.json', en: 'BPP.Backend.NET/BPP.Backend.NET.App/wwwroot/i18n/en.json' },
  },
  S: {
    id: 'S', title: 'bpp-stella-ui bundle', repo: 'bpp-stella-ui', kind: 'json', sorted: true,
    files: { de: 'projects/bpp-stella-common/src/lib/i18n/de.json', en: 'projects/bpp-stella-common/src/lib/i18n/en.json' },
  },
  P: {
    id: 'P', title: 'bpp-push resx', repo: 'bpp-push', kind: 'resx', sorted: false,
    files: { de: 'BPP.Push.NET/BPP.Push.NET.API/Resources/Messages.de.resx', en: 'BPP.Push.NET/BPP.Push.NET.API/Resources/Messages.en.resx' },
  },
}

// kind: ng = Angular frontend, cs = .NET service, pdf = jsreport templates, mail = Thymeleaf templates, tests = e2e suite.
// stores: which store(s) this repo's references are checked against. required: without it "unused" is not decided.
// audit: its hard-coded text is audited (the frontends the check is about).
export const REPOS = [
  { name: 'brokernet-cockpit-ui', kind: 'ng', stores: ['A'], required: true, audit: true },
  { name: 'brokernet-onboarding-ui', kind: 'ng', stores: ['A'], required: true },
  { name: 'callidus-bvs-ui', kind: 'ng', stores: ['A'], required: true },
  { name: 'bpp-stella-ui', kind: 'ng', stores: ['S'], required: true, audit: true },
  { name: 'brokernet-document-cms', kind: 'pdf', stores: ['A'], required: true },
  { name: 'bpp-backend', kind: 'cs', stores: ['A'], required: true },
  { name: 'bpp-shared', kind: 'cs', stores: ['A', 'S'], required: true },
  { name: 'bpp-auth', kind: 'cs', stores: ['A'], required: true },
  { name: 'bpp-file', kind: 'cs', stores: ['A'], required: true },
  { name: 'bpp-stella', kind: 'cs', stores: ['A', 'S'], required: true },
  { name: 'bpp-push', kind: 'cs', stores: ['P'], required: true },
  ...['bpp-chat', 'bpp-agent', 'bpp-document-analysis', 'bpp-cca-connector', 'bpp-ccc-connector', 'bpp-vera-connector',
    'bpp-cheggnet-connector', 'bpp-id-austria-connector', 'bpp-arag-connector', 'bpp-fiab-connector', 'bpp-gisa-connector',
    'bpp-external-mail-connector'].map((name) => ({ name, kind: 'cs', stores: ['A'], required: false })),
  { name: 'bpp-mail', kind: 'mail', stores: [], required: false },
  { name: 'bpp-cypress', kind: 'tests', stores: [], required: false },
]

const KEEP = {
  ng: (p) => /\.(ts|html)$/.test(p) && !/\.d\.ts$/.test(p) && !/(^|\/)(node_modules|dist|\.angular|coverage)\//.test(p),
  cs: (p) => /\.cs$/.test(p) && !/(^|\/)(Migrations|bin|obj)\//.test(p) && !/\.(g|Designer)\.cs$/.test(p),
  pdf: (p) => /^data\//.test(p) && /\.(handlebars|js)$/.test(p),
  mail: (p) => /^src\/main\/resources\/templates\/.*\.html$/.test(p) || /^src\/main\/java\/.*\.java$/.test(p),
  tests: (p) => /\.(ts|js)$/.test(p) && !/(^|\/)node_modules\//.test(p),
}

const sha = (s, n) => createHash('sha1').update(s).digest('hex').slice(0, n)
export const findingId = (f) => sha([f.class, f.store || '', f.key || '', f.lang || '', f.anchor || ''].join('|'), 12)
export const pairId = (store, key, de, en) => 'p:' + sha([store, key, de, en].join('\u0000'), 16)

function parseArgs(argv) {
  const a = { repos: {}, ref: 'origin/development', batchSize: 80, review: true }
  for (let i = 0; i < argv.length; i++) {
    const t = argv[i]; const next = () => { if (i + 1 >= argv.length) fail(2, `${t} needs a value`); return argv[++i] }
    if (t === '--root') a.root = next()
    else if (t === '--repo') { const [n, ...p] = next().split('='); a.repos[n] = p.join('=') }
    else if (t === '--manifest') a.manifest = next()
    else if (t === '--ref') a.ref = next()
    else if (t === '--out') a.out = next()
    else if (t === '--ledger') a.ledger = next()
    else if (t === '--exceptions') a.exceptions = next()
    else if (t === '--known') a.known = next()
    else if (t === '--batch-size') a.batchSize = Number(next())
    else if (t === '--no-review') a.review = false
    else if (t === '--fetch') a.fetch = true
    else if (t === '--quiet') a.quiet = true
    else if (t === '--help' || t === '-h') { process.stdout.write(USAGE); process.exit(0) } else fail(2, `unknown argument ${t}`)
  }
  return a
}
const USAGE = `collect.mjs [--root <dir with the clones>] [--repo name=path]... [--manifest <manifest.tsv>] [--ref origin/development]
            [--out <dir>] [--ledger <ledger.tsv>] [--known <ids.txt>] [--exceptions <exceptions.tsv>] [--batch-size 80]
            [--fetch] [--no-review] [--quiet]
  --fetch   git fetch the ref's branch in every repo first (the working trees are never touched)
  --ledger  text pairs (and mail pairs) that were read before: they are left out of the review batches
  --known   finding ids reported by an earlier run: marked known, and left out of the triage lists
Exit codes: 0 ran · 1 environment error · 2 bad arguments · 3 ran with reduced coverage (a required repo is missing)
`
function fail(code, msg) { process.stderr.write(`FAIL — ${msg}\n`); process.exit(code) }

export function locateRepos(args) {
  const root = args.root || process.env.BPP_ROOT || (RENDERED_ROOT.startsWith('{{') ? null : RENDERED_ROOT)
  const manifestPath = args.manifest || join(homedir(), '.claude', 'bpp-fleet', 'manifest.tsv')
  const manifest = new Map()
  if (existsSync(manifestPath)) {
    for (const line of readFileSync(manifestPath, 'utf8').split('\n')) {
      if (!line || line.startsWith('#')) continue
      const c = line.split('\t')
      if (c[6] && c[6] !== '-') manifest.set(c[0], c[6])
    }
  }
  const out = new Map()
  for (const r of REPOS) {
    const cands = [args.repos[r.name], args.root ? join(args.root, r.name) : null, manifest.get(r.name), root ? join(root, r.name) : null].filter(Boolean)
    const dir = cands.find((d) => isRepo(d))
    out.set(r.name, dir || null)
  }
  return out
}

// exceptions.tsv: scope <TAB> pattern <TAB> rule(s) <TAB> reason <TAB> added
function loadExceptions(file) {
  const rows = []
  if (!file || !existsSync(file)) return rows
  for (const line of readFileSync(file, 'utf8').split(/\r?\n/)) {
    if (!line.trim() || line.startsWith('#')) continue
    const [scope, pattern, rules, reason] = line.split('\t')
    if (!scope || !pattern || !rules) continue
    const glob = pattern.replace(/[.+^${}()|[\]\\]/g, '\\$&').replace(/\*\*/g, '\u0001').replace(/\*/g, scope === 'path' ? '[^/]*' : '.*').replace(/\u0001/g, '.*')
    rows.push({ scope, re: new RegExp(`^${glob}$`), rules: rules.split(',').map((s) => s.trim()), reason: reason || '', pattern })
  }
  return rows
}
function exemption(rows, cls, { store, key, path }) {
  for (const r of rows) {
    if (!(r.rules.includes('*') || r.rules.includes(cls))) continue
    if (r.scope === 'key' && key != null && r.re.test(`${store}:${key}`)) return r
    if (r.scope === 'path' && path != null && r.re.test(path)) return r
  }
  return null
}

function stellaConsumer(path) {
  if (path.startsWith('projects/bpp-stella-web/')) return 'kundenportal'
  if (path.startsWith('projects/bpp-stella-app/')) return 'app'
  return 'stella-common'
}
const CONSUMER_LABEL = { 'brokernet-cockpit-ui': 'cockpit', 'brokernet-onboarding-ui': 'onboarding', 'callidus-bvs-ui': 'callidus' }

function main() {
  const args = parseArgs(process.argv.slice(2))
  const log = (s) => { if (!args.quiet) process.stderr.write(`${s}\n`) }
  const out = args.out || mkdtempSync(join(tmpdir(), 'bpp-translation-check-'))
  mkdirSync(out, { recursive: true })
  const exceptions = loadExceptions(args.exceptions || join(HERE, '..', 'references', 'exceptions.tsv'))
  const dirs = locateRepos(args)

  // ---- read ------------------------------------------------------------------------------------------------
  const tree = new Map(); const missingRepos = []; const refs = {}
  for (const r of REPOS) {
    const dir = dirs.get(r.name)
    if (dir && args.fetch && args.ref.startsWith('origin/')) {
      const f = git(dir, ['fetch', '--quiet', 'origin', args.ref.slice('origin/'.length)], { allowFail: true })
      if (f.status !== 0) log(`warning: could not fetch ${r.name}: ${String(f.stderr).trim().split('\n').pop()}`)
    }
    const ref = dir ? resolveRef(dir, args.ref) : null
    if (!dir || !ref) { missingRepos.push({ name: r.name, required: r.required, why: dir ? `no ${args.ref}` : 'no local clone' }); continue }
    refs[r.name] = ref
    const storeFiles = Object.values(STORES).filter((s) => s.repo === r.name).flatMap((s) => Object.values(s.files))
    const keep = (p) => KEEP[r.kind](p) || storeFiles.includes(p) || (r.name === 'bpp-push' && /\.resx$/.test(p))
    const t0 = Date.now()
    tree.set(r.name, readTree(dir, args.ref, keep))
    log(`read ${r.name}@${ref.slice(0, 8)}: ${tree.get(r.name).size} files, ${Date.now() - t0} ms`)
  }
  for (const s of Object.values(STORES)) {
    if (!tree.has(s.repo)) fail(1, `the repo that holds store ${s.id} is missing: ${s.repo} (${missingRepos.find((m) => m.name === s.repo)?.why})`)
  }

  // ---- stores ----------------------------------------------------------------------------------------------
  const stores = {}
  for (const s of Object.values(STORES)) {
    const langs = {}
    for (const lang of ['de', 'en']) {
      const text = tree.get(s.repo).get(s.files[lang])
      if (text == null) fail(1, `store ${s.id}: ${s.repo}:${s.files[lang]} not found at ${args.ref}`)
      try { langs[lang] = parseStore(s.kind, text) } catch (e) { fail(1, `store ${s.id} ${lang}: ${e.message}`) }
    }
    const d = storeDefects({ id: s.id, sorted: s.sorted, langs })
    const keys = new Set([...d.eff.de.keys(), ...d.eff.en.keys()])
    // has(key, lang): the store can answer this key: a text, a container, or a subtree of nested texts
    const has = (key, lang) => d.eff[lang].has(key) || d.containers.has(key) || [...d.eff[lang].keys()].some((k) => k.startsWith(`${key}.`) && d.eff[lang].get(k).locked)
    stores[s.id] = { ...s, langs, eff: d.eff, defects: d.findings, flags: d.flags, keys, containers: d.containers, has }
  }
  const allKeys = new Set(Object.values(stores).flatMap((s) => [...s.keys]))

  // ---- scan ------------------------------------------------------------------------------------------------
  const scans = []; const csFiles = new Map()
  for (const r of REPOS) {
    const files = tree.get(r.name)
    if (!files) continue
    if (r.kind === 'ng') {
      const consumerOf = r.name === 'bpp-stella-ui' ? stellaConsumer : () => CONSUMER_LABEL[r.name] || r.name
      const src = new Map([...files].filter(([p]) => /\.(ts|html)$/.test(p)))
      scans.push({ ...scanNg(r.name, src, allKeys, consumerOf), cfg: r })
    } else if (r.kind === 'pdf') scans.push({ ...scanPdf(r.name, files, allKeys), cfg: r })
    else if (r.kind === 'cs') csFiles.set(r.name, new Map([...files].filter(([p]) => p.endsWith('.cs'))))
  }
  const cs = scanCs(csFiles, allKeys)
  const cfgOf = new Map(REPOS.map((r) => [r.name, r]))
  const deadConstLines = new Set(cs.consts.filter((c) => c.keyFile && !c.referenced).map((c) => `${c.repo}:${c.file}:${c.line}`))

  // ---- route references to stores ----------------------------------------------------------------------------
  const storeOfSite = (repo, key) => {
    const cfg = cfgOf.get(repo)
    // bpp-stella serves the Stella frontends: stella.* keys and keys store S already has belong in S, the rest in A
    if (repo === 'bpp-stella') return key.startsWith('stella.') || stores.S.keys.has(key) ? 'S' : 'A'
    if (repo === 'bpp-shared') return 'A'
    return cfg.stores[0]
  }
  const usage = {}   // store -> Map key -> {sites:[], src:[], test:[], gen:[], enumRef, enumUnref}
  for (const id of Object.keys(stores)) usage[id] = new Map()
  const slot = (id, key) => { const u = usage[id]; if (!u.has(key)) u.set(key, { sites: [], src: [], test: [], gen: [], enumRef: null, enumUnref: null }); return u.get(key) }
  const sites = []      // every site with its target store
  const families = []
  const maps = []
  for (const sc of scans) {
    const repo = sc.repo
    for (const l of sc.lits) for (const id of sc.cfg.stores) if (stores[id].keys.has(l.key)) slot(id, l.key)[l.cls].push({ ...l, repo })
    for (const s of sc.sites) sites.push({ ...s, repo, store: storeOfSite(repo, s.key) })
    for (const f of sc.families) for (const id of sc.cfg.stores) families.push({ ...f, repo, store: id })
    for (const m of sc.maps || []) maps.push({ ...m, repo, store: sc.cfg.stores[0] })
  }
  for (const l of cs.lits) {
    if (deadConstLines.has(`${l.repo}:${l.file}:${l.line}`)) continue
    for (const id of cfgOf.get(l.repo).stores) if (stores[id].keys.has(l.key)) slot(id, l.key)[l.cls].push(l)
  }
  for (const s of cs.sites) sites.push({ ...s, store: storeOfSite(s.repo, s.key) })
  for (const f of cs.families) for (const id of cfgOf.get(f.repo).stores) families.push({ ...f, store: id })
  for (const c of cs.consts) {
    if (!c.keyFile || !c.referenced) continue
    sites.push({ key: c.value, kind: 'cs-key-const', file: c.file, line: c.line, repo: c.repo, consumer: c.repo, name: `${c.cls}.${c.name}`, store: storeOfSite(c.repo, c.value), backend: true })
  }
  for (const m of maps) {
    for (const k of m.keys) {
      if (!stores[m.store].keys.has(k.key) && !m.referenced) continue
      const u = slot(m.store, k.key)
      if (m.referenced) { u.enumRef = m; sites.push({ key: k.key, kind: 'enum-map', file: m.file, line: k.line, repo: m.repo, consumer: m.consumer, name: m.enumName + m.mapKind, store: m.store }) } else u.enumUnref = u.enumUnref || m
    }
  }
  for (const s of sites) if (stores[s.store].keys.has(s.key)) slot(s.store, s.key).sites.push(s)

  // families: keep a prefix only when a key of that store starts with it
  const famByStore = {}
  for (const id of Object.keys(stores)) {
    const seen = new Map()
    for (const f of families.filter((x) => x.store === id)) {
      const sig = `${f.prefix}|${f.suffix}`
      if (seen.has(sig)) { seen.get(sig).count++; continue }
      const covered = [...stores[id].keys].filter((k) => k.startsWith(f.prefix) && k.length > f.prefix.length && (f.suffix === '' || k.endsWith(f.suffix)))
      seen.set(sig, { ...f, count: 1, covered })
    }
    famByStore[id] = [...seen.values()]
  }

  // ---- usage verdict per key --------------------------------------------------------------------------------
  const coverage = {}
  for (const id of Object.keys(stores)) {
    coverage[id] = missingRepos.filter((m) => m.required && cfgOf.get(m.name).stores.includes(id)).map((m) => m.name)
  }
  const verdict = {}
  for (const [id, st] of Object.entries(stores)) {
    const v = new Map(); const fams = famByStore[id].filter((f) => f.covered.length > 0)
    for (const key of st.keys) {
      const u = usage[id].get(key)
      const fam = fams.find((f) => key.startsWith(f.prefix) && (f.suffix === '' || key.endsWith(f.suffix)))
      let status
      if (u && (u.sites.some((s) => s.kind !== 'enum-map') || u.src.length > 0)) status = 'used'
      else if (u && u.enumRef) status = 'enum'
      else if (fam) status = 'family'
      else if (id === 'P') status = 'unused-dead'
      else if (!key.includes('.')) status = 'unverifiable'
      else if (coverage[id].length > 0) status = 'unverifiable'
      else if (u && u.enumUnref) status = 'unused-enum'
      else if (u && u.test.length > 0) status = 'unused-tests'
      else status = 'unused-dead'
      v.set(key, { status, family: fam ? fam.prefix + (fam.suffix ? `*${fam.suffix}` : '*') : null })
    }
    verdict[id] = v
  }

  // ---- findings -----------------------------------------------------------------------------------------------
  const known = new Set(args.known && existsSync(args.known) ? readFileSync(args.known, 'utf8').split(/\s+/).filter(Boolean) : [])
  const findings = []; const byId = new Map()
  const push = (f) => {
    const where = { store: f.store, key: f.key, path: f.repo && f.file ? `${f.repo}/${f.file}` : null }
    const ex = exemption(exceptions, f.class, where) || (NO_KEY.has(f.class) ? exemption(exceptions, 'no-key', where) : null)
    if (ex) { f.exempt = ex.reason || ex.pattern; f.severity = 'info'; f.fixable = 'no' }
    f.id = findingId(f)
    if (known.has(f.id)) f.known = true
    const same = byId.get(f.id)
    if (same) { same.occurrences = (same.occurrences || 1) + 1; return }   // the same text twice in one file
    byId.set(f.id, f)
    findings.push(f)
  }
  const NO_KEY = new Set(['hardcoded-text', 'prose-exception', 'dataannotation-message'])
  const SEVERITY = {
    missing: 'high', 'missing-backend': 'medium', 'raw-key-as-text': 'high', 'key-only-in-de': 'high', 'key-only-in-en': 'high',
    'empty-value': 'high', 'en-german': 'medium', 'en-mixed': 'medium', 'placeholder-mismatch': 'high', 'duplicate-key': 'medium',
    'sort-order': 'low', 'case-twin': 'low', 'edge-whitespace': 'low', 'value-is-key-segment': 'medium', 'enum-pending': 'medium',
    'family-empty': 'low', 'const-unreferenced': 'low', 'hardcoded-text': 'medium', 'prose-exception': 'medium',
    'dataannotation-message': 'low', 'mail-no-en': 'medium', 'mail-de-only': 'info', 'mail-no-de': 'medium', 'mail-subject-one-language': 'medium',
  }
  for (const st of Object.values(stores)) {
    for (const f of st.defects) push({ ...f, severity: SEVERITY[f.class] || 'low', repo: st.repo, file: st.files[f.lang || 'de'] })
  }

  // missing: a key at a translation site that the consumer's store does not have
  const nsCount = {}
  for (const [id, st] of Object.entries(stores)) {
    const m = new Map(); for (const k of st.keys) { const ns = k.split('.')[0]; m.set(ns, (m.get(ns) || 0) + 1) }
    nsCount[id] = m
  }
  const missing = new Map()
  for (const s of sites) {
    const st = stores[s.store]
    const inDe = st.has(s.key, 'de'); const inEn = st.has(s.key, 'en')
    if (inDe && inEn) continue
    const needsNs = s.weak || s.kind === 'call'
    if (needsNs && (!s.key.includes('.') || (nsCount[s.store].get(s.key.split('.')[0]) || 0) < 3)) continue
    if (s.backend && !s.key.includes('.')) continue
    const id = `${s.store}|${s.key}`
    if (!missing.has(id)) missing.set(id, { key: s.key, store: s.store, langs: [!inDe && 'de', !inEn && 'en'].filter(Boolean), sites: [] })
    missing.get(id).sites.push(s)
  }
  for (const m of missing.values()) {
    const first = m.sites.find((s) => !s.backend) || m.sites[0]
    const backendOnly = m.sites.every((s) => s.backend || cfgOf.get(s.repo).kind === 'cs')
    // the other store may already have a text for this key: a basis for the fix
    const other = Object.values(stores).filter((o) => o.id !== m.store && o.eff.de.has(m.key)).map((o) => o.id)
    push({
      class: backendOnly ? 'missing-backend' : 'missing', severity: backendOnly ? 'medium' : 'high', store: m.store, key: m.key, lang: m.langs.join('+'),
      repo: first.repo, file: first.file, line: first.line,
      detail: `${first.kind}${first.name ? ` ${first.name}` : ''} in ${first.consumer}; ${m.sites.length} site(s)${other.length ? `; store ${other.join(', ')} has this key` : ''}`,
      fixable: 'llm', sites: m.sites.slice(0, 5).map((s) => ({ repo: s.repo, file: s.file, line: s.line, kind: s.kind, consumer: s.consumer })), otherStores: other,
    })
  }
  for (const [id, fams] of Object.entries(famByStore)) {
    // only families written at a translation site are worth a note when nothing matches them
    for (const f of fams) if (f.covered.length === 0 && /^(const-template|subtree)$/.test(f.form)) push({ class: 'family-empty', severity: 'low', store: id, key: `${f.prefix}*${f.suffix}`, lang: '', repo: f.repo, file: f.file, line: f.line, detail: 'a key family built at run time matches no key of the store', fixable: 'no' })
  }
  for (const c of cs.consts) {
    if (c.keyFile && !c.referenced) push({ class: 'const-unreferenced', severity: 'low', store: storeOfSite(c.repo, c.value), key: c.value, lang: '', repo: c.repo, file: c.file, line: c.line, detail: `key const ${c.cls}.${c.name} is never referenced${c.referencedInTests ? ' outside tests' : ''}`, fixable: 'no' })
  }

  // text without a key, raw keys shown as text, mails, enum members the client does not know yet
  const ctx = { tree, stores, REPOS, cfgOf, sites, maps, usage, allKeys, scans, consumerOf: (repo, path) => (repo === 'bpp-stella-ui' ? stellaConsumer(path) : CONSUMER_LABEL[repo] || repo) }
  const noKey = scanNoKey(ctx)
  const mail = scanMail(ctx)
  const enumDelta = scanEnumDelta(ctx)
  for (const f of [...noKey.findings, ...mail.findings, ...enumDelta.findings]) push({ severity: SEVERITY[f.class] || 'medium', ...f })

  findings.sort((a, b) => a.class.localeCompare(b.class) || String(a.store).localeCompare(String(b.store)) || String(a.key).localeCompare(String(b.key)))

  // ---- review batches -----------------------------------------------------------------------------------------
  const ledger = new Map()
  if (args.ledger && existsSync(args.ledger)) {
    for (const line of readFileSync(args.ledger, 'utf8').split('\n')) { const c = line.split('\t'); if (c[0] && !c[0].startsWith('#')) ledger.set(c[0], c[1]) }
  }
  const lineOfFile = (repo, file, line) => {
    const text = tree.get(repo)?.get(file); if (!text) return ''
    let start = 0; for (let i = 1; i < line; i++) { start = text.indexOf('\n', start) + 1; if (start === 0) return '' }
    const end = text.indexOf('\n', start)
    return text.slice(start, end < 0 ? undefined : end).trim().slice(0, 160)
  }
  const pairs = []; let skippedByLedger = 0; let skippedUnused = 0
  for (const [id, st] of Object.entries(stores)) {
    for (const [key, d] of st.eff.de) {
      const e = st.eff.en.get(key); if (!e) continue
      const v = verdict[id].get(key)
      if (v.status.startsWith('unused')) { skippedUnused++; continue }
      const pid = pairId(id, key, d.value, e.value)
      if (ledger.has(pid)) { skippedByLedger++; continue }
      const u = usage[id].get(key)
      const where = u ? [...u.sites.filter((s) => s.kind !== 'enum-map'), ...u.src, ...u.sites].slice(0, 2) : []
      const flags = [...(st.flags.get(key) || [])]
      const ex = exemption(exceptions, 'en-german', { store: id, key })
      if (ex) flags.push('german-ok')
      pairs.push({
        id: pid, store: id, key, de: d.value, en: e.value, flags, locked: !!d.locked || undefined, status: v.status,
        placeholders: placeholders(d.value),
        usage: where.map((w) => ({ consumer: w.consumer || w.repo, file: `${w.repo}/${w.file}`, line: w.line, kind: w.kind || w.how, snippet: lineOfFile(w.repo, w.file, w.line) })),
      })
    }
  }
  const batches = []
  if (args.review) {
    rmSync(join(out, 'review'), { recursive: true, force: true }); mkdirSync(join(out, 'review'), { recursive: true })
    const HARD = new Set(['en-german', 'en-mixed', 'placeholder', 'empty'])
    const order = { S: 0, P: 1, A: 2 }
    const groups = []
    for (const id of Object.keys(stores)) {
      const mine = pairs.filter((p) => p.store === id)
      const flagged = mine.filter((p) => p.flags.some((f) => HARD.has(f)) && !p.flags.includes('german-ok'))
      const rest = mine.filter((p) => !flagged.includes(p))
      if (flagged.length) groups.push({ store: id, priority: 0, pairs: flagged })
      const byNs = new Map()
      for (const p of rest) { const ns = p.key.split('.')[0]; if (!byNs.has(ns)) byNs.set(ns, []); byNs.get(ns).push(p) }
      const nsSorted = [...byNs].sort((a, b) => b[1].length - a[1].length || a[0].localeCompare(b[0]))
      groups.push({ store: id, priority: 1 + order[id], pairs: nsSorted.flatMap(([, ps]) => ps.sort((a, b) => a.key.localeCompare(b.key))) })
    }
    groups.sort((a, b) => a.priority - b.priority || order[a.store] - order[b.store])
    let n = 0
    for (const g of groups) {
      for (let i = 0; i < g.pairs.length; i += args.batchSize) {
        n++
        const id = String(n).padStart(3, '0')
        const file = join(out, 'review', `batch-${id}.json`)
        const chunk = g.pairs.slice(i, i + args.batchSize)
        writeFileSync(file, JSON.stringify({ batch: id, store: g.store, storeTitle: STORES[g.store].title, flagged: g.priority === 0, pairs: chunk }, null, 1))
        batches.push({ id, file, store: g.store, count: chunk.length, priority: g.priority, flagged: g.priority === 0 })
      }
    }
  }

  // ---- write --------------------------------------------------------------------------------------------------
  const storesOut = {}
  for (const [id, st] of Object.entries(stores)) {
    storesOut[id] = {
      id, title: st.title, repo: st.repo, kind: st.kind, sorted: st.sorted, files: st.files, ref: refs[st.repo],
      langs: Object.fromEntries(['de', 'en'].map((l) => [l, {
        bom: st.langs[l].bom, eol: st.langs[l].eol, finalNewline: st.langs[l].finalNewline, duplicates: st.langs[l].duplicates,
        members: st.langs[l].members.map((m) => ({ key: m.key, type: m.type, value: m.value, line: m.line, dupIndex: m.dupIndex, dupCount: m.dupCount })),
      }])),
    }
  }
  writeFileSync(join(out, 'stores.json'), JSON.stringify(storesOut))
  const usageRows = ['store\tkey\tstatus\tkind\tconsumer\tfile\tline']
  const counts = {}
  for (const [id, v] of Object.entries(verdict)) {
    counts[id] = {}
    for (const [key, r] of [...v].sort((a, b) => a[0].localeCompare(b[0]))) {
      counts[id][r.status] = (counts[id][r.status] || 0) + 1
      const u = usage[id].get(key)
      const w = u ? (u.sites.find((s) => s.kind !== 'enum-map') || u.src[0] || u.sites[0] || u.test[0] || u.gen[0]) : null
      usageRows.push([id, key, r.status, r.status === 'family' ? `family ${r.family}` : w ? (w.kind || w.how) : '', w ? (w.consumer || w.repo) : '', w ? `${w.repo}/${w.file}` : '', w ? w.line : ''].join('\t'))
    }
  }
  writeFileSync(join(out, 'usage.tsv'), usageRows.join('\n') + '\n')
  writeFileSync(join(out, 'findings.json'), JSON.stringify(findings, null, 1))
  writeFileSync(join(out, 'families.json'), JSON.stringify(Object.fromEntries(Object.entries(famByStore).map(([id, fs]) => [id, fs.filter((f) => f.covered.length).map((f) => ({ prefix: f.prefix, suffix: f.suffix, form: f.form, file: `${f.repo}/${f.file}`, line: f.line, covered: f.covered.length }))])), null, 1))
  rmSync(join(out, 'candidates'), { recursive: true, force: true }); mkdirSync(join(out, 'candidates'), { recursive: true })
  const fresh = (f) => !f.exempt && !f.known
  const missingList = findings.filter((f) => fresh(f) && (f.class === 'missing' || f.class === 'missing-backend' || (f.class === 'enum-pending' && f.fixable === 'llm')))
  writeFileSync(join(out, 'candidates', 'missing.json'), JSON.stringify(missingList, null, 1))
  const groupOf = (f) => (f.class === 'hardcoded-text' ? f.consumer || f.repo : 'backend')
  const hard = findings.filter((f) => fresh(f) && NO_KEY.has(f.class))
  const hardGroups = []
  for (const name of [...new Set(hard.map(groupOf))].sort()) {
    const items = hard.filter((f) => groupOf(f) === name).map((f) => ({ id: f.id, class: f.class, repo: f.repo, file: f.file, line: f.line, text: f.text, consumer: f.consumer }))
    for (let i = 0; i < items.length; i += 60) {      // one triage agent reads at most 60 candidates
      const part = items.length > 60 ? `${name}-${i / 60 + 1}` : name
      const file = join(out, 'candidates', `hardcoded-${part}.json`)
      writeFileSync(file, JSON.stringify(items.slice(i, i + 60), null, 1))
      hardGroups.push({ name: part, file, count: Math.min(60, items.length - i) })
    }
  }
  const mailPairs = mail.candidates.pairs.map((p) => {
    const text = (rel) => (mail.exports.find(([r]) => r === rel) || [])[1] || ''
    return { ...p, id: 'm:' + sha([p.base, text(p.de), text(p.en)].join('\u0000'), 16) }
  }).filter((p) => !ledger.has(p.id))
  writeFileSync(join(out, 'candidates', 'mail.json'), JSON.stringify({ pairs: mailPairs, deOnly: mail.candidates.deOnly }, null, 1))
  writeFileSync(join(out, 'candidates', 'odd.json'), JSON.stringify(mail.odd, null, 1))
  for (const [rel, text] of mail.exports) { mkdirSync(dirname(join(out, rel)), { recursive: true }); writeFileSync(join(out, rel), text) }
  // everything the review workflow needs from this run; the caller adds run_id, work_dir, glossary, max_batches, effort
  const exemptMail = new Set(findings.filter((f) => f.exempt && /^mail-/.test(f.class)).map((f) => f.key))
  writeFileSync(join(out, 'workflow-args.json'), JSON.stringify({
    collect_dir: out, bpp_root: dirname(dirs.get('bpp-backend')), batches,
    mail_pairs: mailPairs, mail_de_only: mail.candidates.deOnly.filter((m) => !exemptMail.has(m.base)),
    missing_file: join(out, 'candidates', 'missing.json'), missing_count: missingList.length,
    hardcoded_groups: hardGroups, odd_file: join(out, 'candidates', 'odd.json'), odd_count: mail.odd.length,
  }, null, 1))

  const byClass = {}
  for (const f of findings) { const k = f.exempt ? `${f.class} (exempt)` : f.class; byClass[k] = (byClass[k] || 0) + 1 }
  const meta = {
    ref: args.ref, refs, out, generated: new Date().toISOString(),
    missingRepos, coverage, counts, findings: byClass,
    stores: Object.fromEntries(Object.entries(stores).map(([id, st]) => [id, { keys: st.eff.de.size, de: st.langs.de.members.length, en: st.langs.en.members.length }])),
    review: { pairs: pairs.length, batches: batches.length, skippedByLedger, skippedUnused },
    batches, keyInputs: scans.flatMap((s) => (s.keyInputs || []).map((k) => ({ repo: s.repo, ...k }))), wrappers: scans.flatMap((s) => (s.wrappers || []).map((w) => ({ repo: s.repo, ...w }))),
    sites: sites.length,
  }
  writeFileSync(join(out, 'meta.json'), JSON.stringify(meta, null, 1))
  writeFileSync(join(out, 'summary.md'), summary(meta, findings, famByStore, verdict))

  const reduced = missingRepos.some((m) => m.required)
  const u = (id) => (counts[id]['unused-dead'] || 0) + (counts[id]['unused-enum'] || 0) + (counts[id]['unused-tests'] || 0)
  process.stdout.write(readFileSync(join(out, 'summary.md'), 'utf8'))
  process.stdout.write(`\nSummary: keys A=${meta.stores.A.keys} S=${meta.stores.S.keys} P=${meta.stores.P.keys}` +
    ` · sites=${sites.length} · missing=${findings.filter((f) => f.class === 'missing').length}` +
    ` · missing-backend=${findings.filter((f) => f.class === 'missing-backend').length}` +
    ` · unused A=${u('A')} S=${u('S')} P=${u('P')} · value-defects=${findings.filter((f) => ['empty-value', 'en-german', 'en-mixed', 'placeholder-mismatch', 'duplicate-key'].includes(f.class) && !f.exempt).length}` +
    ` · no-key=${findings.filter((f) => ['hardcoded-text', 'prose-exception', 'raw-key-as-text'].includes(f.class) && !f.exempt).length}` +
    ` · review-pairs=${pairs.length} in ${batches.length} batch(es)${reduced ? ' · REDUCED COVERAGE' : ''}\nOutput: ${out}\n`)
  process.exit(reduced ? 3 : 0)
}

function summary(meta, findings, famByStore, verdict) {
  const L = []
  const n = (cls, store) => findings.filter((f) => f.class === cls && !f.exempt && (!store || f.store === store)).length
  L.push(`# Translation check (${meta.ref})`, '')
  if (meta.missingRepos.length) {
    L.push(`**Repos not read:** ${meta.missingRepos.map((m) => `${m.name} (${m.why}${m.required ? ', required' : ''})`).join(', ')}`)
    for (const [id, miss] of Object.entries(meta.coverage)) if (miss.length) L.push(`Store ${id}: "unused" is not decided, because ${miss.join(', ')} could not be read.`)
    L.push('')
  }
  L.push('| | Store A (bpp-backend JSON) | Store S (stella bundle) | Store P (push resx) |', '|---|---|---|---|')
  const row = (label, fn) => L.push(`| ${label} | ${fn('A')} | ${fn('S')} | ${fn('P')} |`)
  row('Keys', (s) => meta.stores[s].keys)
  row('Used (site or literal / enum map / family)', (s) => `${meta.counts[s].used || 0} / ${meta.counts[s].enum || 0} / ${meta.counts[s].family || 0}`)
  row('Unused (no reference / enum map never used / only in tests)', (s) => `${meta.counts[s]['unused-dead'] || 0} / ${meta.counts[s]['unused-enum'] || 0} / ${meta.counts[s]['unused-tests'] || 0}`)
  row('Unverifiable', (s) => meta.counts[s].unverifiable || 0)
  row('Missing at a translation site', (s) => n('missing', s))
  row('Backend key const without a text', (s) => n('missing-backend', s))
  row('Key in one language only', (s) => n('key-only-in-de', s) + n('key-only-in-en', s))
  row('Empty value', (s) => n('empty-value', s))
  row('English text is German / contains German', (s) => `${n('en-german', s)} / ${n('en-mixed', s)}`)
  row('Placeholder mismatch', (s) => n('placeholder-mismatch', s))
  row('Duplicate keys (per file) / case-only twins', (s) => `${n('duplicate-key', s)} / ${n('case-twin', s)}`)
  row('Out of sort order', (s) => n('sort-order', s))
  L.push('')
  const list = (title, cls, max = 40) => {
    const fs = findings.filter((f) => f.class === cls && !f.exempt)
    if (!fs.length) return
    L.push(`## ${title} (${fs.length})`, '')
    for (const f of fs.slice(0, max)) L.push(`- \`${f.key ?? ''}\`${f.lang ? ` [${f.lang}]` : ''}${f.store ? ` (store ${f.store})` : ''}: ${f.detail}${f.file ? ` — ${f.repo}/${f.file}${f.line ? `:${f.line}` : ''}` : ''}`)
    if (fs.length > max) L.push(`- … ${fs.length - max} more in findings.json`)
    L.push('')
  }
  list('Missing keys', 'missing')
  list('Raw key shown as text', 'raw-key-as-text')
  list('Backend key consts without a text', 'missing-backend')
  list('Enum members the generated client does not know yet', 'enum-pending')
  list('Empty values', 'empty-value')
  list('Placeholder mismatch', 'placeholder-mismatch')
  list('Duplicate keys', 'duplicate-key')
  list('English text is the German text', 'en-german', 25)
  list('English text contains German', 'en-mixed', 25)
  list('Mails that can be sent in another language but exist only in German', 'mail-no-en')
  list('Mail sent with a variable locale but one fixed subject', 'mail-subject-one-language')
  list('Text without a key', 'hardcoded-text', 30)
  list('Prose in exceptions that reach the user', 'prose-exception', 30)
  list('Key families that match nothing', 'family-empty')
  L.push('## Key families (prefix built at run time)', '')
  for (const [id, fs] of Object.entries(famByStore)) {
    const real = fs.filter((f) => f.covered.length).sort((a, b) => b.covered.length - a.covered.length)
    L.push(`Store ${id}: ${real.map((f) => `\`${f.prefix}*${f.suffix}\` (${f.covered.length})`).join(', ') || 'none'}`, '')
  }
  const exempt = findings.filter((f) => f.exempt).length
  L.push(`Findings by class: ${Object.entries(meta.findings).map(([k, v]) => `${k} ${v}`).join(' · ')}`, '')
  if (exempt) L.push(`${exempt} finding(s) are covered by references/exceptions.tsv and listed as info.`, '')
  L.push(`Review: ${meta.review.pairs} text pair(s) in ${meta.review.batches} batch(es); ${meta.review.skippedByLedger} already reviewed, ${meta.review.skippedUnused} unused keys not read.`, '')
  L.push('Files: `findings.json`, `usage.tsv`, `families.json`, `stores.json`, `candidates/`, `review/`.', '')
  return L.join('\n')
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  try { main() } catch (e) { fail(1, e.stack || e.message) }
}
