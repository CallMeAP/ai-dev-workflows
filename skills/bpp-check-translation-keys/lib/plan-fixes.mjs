#!/usr/bin/env node
// Turn approved proposals into merge-request plans.
//   plan-fixes.mjs --collect <dir> [--workflow <result.json>] [--state <state.json>] [--root <dir>] [--repo name=path]...
//                  [--ref origin/development] [--max-keys 40] [--only <repo>] --out <plan.json>
// Sources of fixes: the mechanical findings of the collector (duplicate keys, sort order), the proposals the review
// workflow approved, and approved fixes an earlier run could not publish yet (state.pending_fixes).
// For every changed text the tests are searched for a literal that pins the old text:
//   same repo          -> the literal is changed in the same merge request
//   another repo       -> the fix moves to a "paired" merge request, the literal to a companion in that repo
//   unclear or partial -> the fix is held back and reported
import { createHash } from 'node:crypto'
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { readTree, resolveRef } from './gitread.mjs'
import { isTestPath } from './sites.mjs'
import { lineOf } from './stores.mjs'
import { scanLiterals } from './literals.mjs'
import { locateRepos, STORES } from './collect.mjs'

const sha = (s, n) => createHash('sha1').update(s).digest('hex').slice(0, n)
export const fixId = (f) => 'f:' + sha([f.type, f.repo, f.file, f.key || '', f.lang || '', f.value ?? '', f.old ?? ''].join('\u0000'), 12)

// test corpora per store: where a text of that store can be pinned
const CORPORA = {
  A: ['bpp-backend', 'brokernet-cockpit-ui', 'brokernet-onboarding-ui', 'callidus-bvs-ui', 'bpp-cypress'],
  S: ['bpp-stella-ui', 'bpp-stella', 'bpp-cypress'],
  P: ['bpp-push'],
}
const WHOLE_REPO_IS_TESTS = new Set(['bpp-cypress'])
const ORDER = ['insert-key', 'empty-value', 'placeholder', 'untranslated', 'mistranslation', 'truncated', 'typo', 'grammar', 'duplicate-key', 'sort-order']

const literalsOf = (path, text) => scanLiterals(path, text).filter((l) => l.value.length >= 3)

// Which language does the test around a literal talk about? Looks at the enclosing test method / it() block.
const EN = /["'`]en["'`]|\.En\b|\ben-(US|GB)\b|English|Englisch|\ben\.json|Locale\.EN\b|_en\b/
const DE = /["'`]de["'`]|\.De\b|\bde-(AT|DE)\b|German|Deutsch|\bde\.json|Locale\.DE\b|_de\b/
function languageContext(path, text, index) {
  const cs = /\.(cs|java)$/.test(path)
  const start = cs ? /^[ \t]*(?:\[[\w(),. "=]+\]\s*)*(?:public|private|internal|protected)\b[^;=\n]*\(/gm : /\b(?:it|test|describe)(?:\.\w+)?\s*\(/g
  let from = 0; let to = text.length
  for (const m of text.matchAll(start)) { if (m.index <= index) from = m.index; else { to = m.index; break } }
  const block = text.slice(from, to)
  const en = EN.test(block); const de = DE.test(block)
  return en && !de ? 'en' : de && !en ? 'de' : 'unclear'
}

function parseArgs(argv) {
  const a = { repos: {}, ref: 'origin/development', maxKeys: 40 }
  for (let i = 0; i < argv.length; i++) {
    const t = argv[i]; const next = () => argv[++i]
    if (t === '--collect') a.collect = next()
    else if (t === '--workflow') a.workflow = next()
    else if (t === '--state') a.state = next()
    else if (t === '--root') a.root = next()
    else if (t === '--repo') { const [n, ...p] = next().split('='); a.repos[n] = p.join('=') }
    else if (t === '--manifest') a.manifest = next()
    else if (t === '--ref') a.ref = next()
    else if (t === '--max-keys') a.maxKeys = Number(next())
    else if (t === '--only') a.only = next()
    else if (t === '--out') a.out = next()
    else { process.stderr.write(`unknown argument ${t}\n`); process.exit(2) }
  }
  if (!a.collect || !a.out) { process.stderr.write('usage: plan-fixes.mjs --collect <dir> [--workflow <result.json>] [--state <state.json>] --out <plan.json>\n'); process.exit(2) }
  return a
}

export function planFixes(args) {
  const stores = JSON.parse(readFileSync(join(args.collect, 'stores.json'), 'utf8'))
  const findings = JSON.parse(readFileSync(join(args.collect, 'findings.json'), 'utf8'))
  const wf = args.workflow && existsSync(args.workflow) ? JSON.parse(readFileSync(args.workflow, 'utf8')) : {}
  const state = args.state && existsSync(args.state) ? JSON.parse(readFileSync(args.state, 'utf8')) : {}
  const rejected = new Set(state.rejected || [])
  const dirs = locateRepos(args)

  // text of every (store, lang, key) as a parser sees it
  const value = {}
  for (const [id, st] of Object.entries(stores)) {
    value[id] = {}
    for (const lang of ['de', 'en']) { const m = new Map(); for (const x of st.langs[lang].members) if (x.type === 'string') m.set(x.key, x.value); value[id][lang] = m }
  }
  const fixes = []; const dropped = []
  const add = (f) => { f.id = fixId(f); if (rejected.has(f.id)) dropped.push({ fix: f, reason: 'a person declined this fix before' }); else if (!fixes.some((x) => x.id === f.id)) fixes.push(f) }

  for (const f of findings) {
    if (f.exempt) continue
    const st = stores[f.store]
    if (f.class === 'duplicate-key') add({ type: 'remove-duplicate', store: f.store, repo: st.repo, file: st.files[f.lang], lang: f.lang, key: f.key, class: 'duplicate-key', source: 'mechanical', reason: f.detail })
    if (f.class === 'sort-order') add({ type: 'move-key', store: f.store, repo: st.repo, file: st.files[f.lang], lang: f.lang, key: f.key, class: 'sort-order', source: 'mechanical', reason: 'the file is kept in code-point order' })
  }
  const setValue = (p, source) => {
    const st = stores[p.store]
    if (!st || !['de', 'en'].includes(p.lang)) return dropped.push({ fix: p, reason: 'unknown store or language' })
    const now = value[p.store][p.lang].get(p.key)
    if (now === undefined) return dropped.push({ fix: p, reason: 'the key is not in the store (any more)' })
    if (p.current !== undefined && p.current !== now) return dropped.push({ fix: p, reason: 'stale: the text changed since the review' })
    if (now === p.value) return
    add({ type: 'set-value', store: p.store, repo: st.repo, file: st.files[p.lang], lang: p.lang, key: p.key, expect: { value: now }, value: p.value, class: p.issue || p.class || 'typo', source, pair_id: p.pair_id, reason: p.reason || '' })
  }
  for (const p of wf.fixes || []) setValue(p, 'llm')
  for (const p of wf.inserts || []) {
    const st = stores[p.store]
    if (!st) { dropped.push({ fix: p, reason: 'unknown store' }); continue }
    for (const lang of ['de', 'en']) {
      if (value[p.store][lang].has(p.key) || !p[lang]) continue
      add({ type: 'insert-key', store: p.store, repo: st.repo, file: st.files[lang], lang, key: p.key, value: p[lang], placement: st.sorted ? 'sorted' : 'prefix', class: 'insert-key', source: 'llm', reason: `${p.reason || ''}${p.basis ? ` (basis: ${p.basis})` : ''}` })
    }
  }
  for (const p of wf.mail || []) {
    if (!p.base || !p.proposal_file) continue
    add({ type: 'add-file', store: null, repo: 'bpp-mail', file: `src/main/resources/templates/${p.base}_en.html`, from: p.proposal_file, like: `src/main/resources/templates/${p.base}_de.html`, lang: 'en', key: p.base, class: 'mail-no-en', source: 'llm', reason: p.reason || 'the mail can be sent in English but had no English template' })
  }
  for (const f of state.pending_fixes || []) {
    if (f.type === 'set-value') setValue({ store: f.store, key: f.key, lang: f.lang, value: f.value, current: f.expect?.value, issue: f.class, reason: f.reason, pair_id: f.pair_id }, f.source || 'llm')
    else if (f.type === 'insert-key' && !value[f.store]?.[f.lang]?.has(f.key)) add({ ...f })
    else if (f.type === 'add-file') add({ ...f })
  }

  // ---- pins ----------------------------------------------------------------------------------------------------
  const corpus = new Map()   // repo -> [{file, text, lits}]
  const loadCorpus = (repo) => {
    if (corpus.has(repo)) return corpus.get(repo)
    const dir = dirs.get(repo); let files = []
    if (dir && resolveRef(dir, args.ref)) {
      const tree = readTree(dir, args.ref, (p) => /\.(ts|js|cs)$/.test(p) && !/(^|\/)node_modules\//.test(p) && (WHOLE_REPO_IS_TESTS.has(repo) || isTestPath(p)))
      files = [...tree].map(([file, text]) => ({ file, text, lits: literalsOf(file, text) }))
    }
    corpus.set(repo, files); return files
  }
  // every text that stays in a store after this plan: a literal equal to one of them may pin that one instead
  const changing = new Map(fixes.filter((f) => f.type === 'set-value').map((f) => [`${f.store}|${f.lang}|${f.key}`, f.value]))
  const remaining = new Map()   // text -> [{store, lang, key}]
  for (const [id, byLang] of Object.entries(value)) for (const [lang, m] of Object.entries(byLang)) for (const [key, v] of m) {
    const after = changing.get(`${id}|${lang}|${key}`) ?? v
    if (!remaining.has(after)) remaining.set(after, [])
    remaining.get(after).push({ store: id, lang, key })
  }
  const held = []; const extra = []      // extra: test-literal fixes
  for (const f of fixes.filter((x) => x.type === 'set-value')) {
    const old = f.expect.value
    if (old.trim().length < 3) continue
    const ambiguous = (remaining.get(old) || []).length > 0     // the old text is still the text of some key
    const pins = []; let hold = null
    for (const repo of CORPORA[f.store] || []) {
      for (const cf of loadCorpus(repo)) {
        if (!cf.text.includes(old) && !(old.length >= 12)) continue
        let starts = null
        const line = (i) => { if (!starts) { starts = [0]; for (let k = 0; k < cf.text.length; k++) if (cf.text.charCodeAt(k) === 10) starts.push(k + 1) } return lineOf(starts, i) }
        for (const l of cf.lits) {
          if (l.value === old) {
            const ctx = ambiguous ? languageContext(cf.file, cf.text, l.index) : f.lang
            if (ctx === f.lang) pins.push({ repo, file: cf.file, line: line(l.index), kind: 'exact' })
            else if (ctx === 'unclear') hold = hold || { reason: 'the old text stays the text of another key or language, and a test pins it without saying which one it means', repo, file: cf.file, line: line(l.index) }
          } else if ((old.length >= 16 || /\s/.test(old.trim())) && old.length >= 8 && l.value.includes(old) && !l.value.includes(f.value)) {
            hold = hold || { reason: 'the old text is part of a longer test literal', repo, file: cf.file, line: line(l.index) }
          } else if (l.value.length >= 12 && /\s/.test(l.value) && old.includes(l.value) && !f.value.includes(l.value) && !(remaining.get(l.value) || []).length) {
            hold = hold || { reason: 'a test asserts a part of the old text', repo, file: cf.file, line: line(l.index) }
          }
        }
      }
    }
    if (hold) { held.push({ fix: f, reason: hold.reason, pins: [{ repo: hold.repo, file: hold.file, line: hold.line }] }); f.held = true; continue }
    f.pins = pins
    const byFile = new Map()
    for (const p of pins) { const k = `${p.repo}|${p.file}`; if (!byFile.has(k)) byFile.set(k, p) }
    for (const p of byFile.values()) extra.push({ type: 'test-literal', repo: p.repo, file: p.file, old, new: f.value, for: f.id, key: f.key, lang: f.lang, class: 'test-literal', source: 'mechanical', ambiguous })
  }
  // an ambiguous text is swapped only where the test talks about the fix's language: that needs a per-occurrence
  // edit, which a whole-file literal swap cannot do. Such fixes are held back unless every occurrence in the file
  // has the fix's language context.
  for (const e of [...extra]) {
    if (!e.ambiguous) continue
    const cf = loadCorpus(e.repo).find((x) => x.file === e.file)
    const all = cf.lits.filter((l) => l.value === e.old)
    if (all.every((l) => languageContext(cf.file, cf.text, l.index) === e.lang)) continue
    // mixed contexts in one file: give the edit the offsets of the occurrences to change
    e.occurrences = all.map((l, i) => ({ i, lang: languageContext(cf.file, cf.text, l.index) })).filter((o) => o.lang === e.lang).map((o) => o.i)
  }
  for (const e of extra) e.id = fixId(e)

  // ---- group into merge requests ------------------------------------------------------------------------------
  const live = fixes.filter((f) => !f.held && (!args.only || f.repo === args.only))
  const rank = (f) => { const i = ORDER.indexOf(f.class); return i < 0 ? ORDER.indexOf('typo') : i }
  const mrs = []; const pending = []
  const repos = [...new Set(live.map((f) => f.repo))]
  for (const repo of repos) {
    const mine = live.filter((f) => f.repo === repo).sort((a, b) => rank(a) - rank(b) || String(a.key).localeCompare(String(b.key)))
    const crossOf = (f) => extra.filter((e) => e.for === f.id && e.repo !== repo)
    const groups = { plain: mine.filter((f) => crossOf(f).length === 0), paired: mine.filter((f) => crossOf(f).length > 0) }
    for (const [kind, list] of Object.entries(groups)) {
      if (list.length === 0) continue
      // the cap counts keys, so de and en of one key stay together
      const keys = []; for (const f of list) if (!keys.includes(f.key)) keys.push(f.key)
      const keep = new Set(keys.slice(0, args.maxKeys))
      const take = list.filter((f) => keep.has(f.key))
      for (const f of list) if (!keep.has(f.key) && f.source !== 'mechanical') pending.push(f)
      const own = extra.filter((e) => e.repo === repo && take.some((f) => f.id === e.for))
      const sig8 = sha(take.map((f) => f.id).sort().join(','), 8)
      const mr = { repo, kind, sig8, store: take[0].store, keys: keep.size, fixes: [...take, ...own], companions: [] }
      if (kind === 'paired') {
        const others = extra.filter((e) => e.repo !== repo && take.some((f) => f.id === e.for))
        for (const r of new Set(others.map((e) => e.repo))) {
          mrs.push({ repo: r, kind: 'companion', sig8, store: take[0].store, keys: 0, fixes: others.filter((e) => e.repo === r), partner: { repo, kind } })
          mr.companions.push(r)
        }
      }
      mrs.push(mr)
    }
  }
  return { generated: new Date().toISOString(), ref: args.ref, mrs, held, pending, dropped, counts: { fixes: fixes.length, held: held.length, pending: pending.length, dropped: dropped.length, mrs: mrs.length } }
}

function main() {
  const args = parseArgs(process.argv.slice(2))
  const plan = planFixes(args)
  writeFileSync(args.out, JSON.stringify(plan, null, 1))
  process.stderr.write(`plan: ${plan.mrs.length} merge request(s), ${plan.counts.fixes} fix(es), ${plan.held.length} held back, ${plan.pending.length} pending, ${plan.dropped.length} dropped\n`)
  for (const m of plan.mrs) process.stderr.write(`  ${m.repo} [${m.kind}] ${m.fixes.length} edit(s), ${m.keys} key(s), sig ${m.sig8}\n`)
}
if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) main()
