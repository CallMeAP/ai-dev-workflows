#!/usr/bin/env node
// Title and description of one merge request of a plan (lib/plan-fixes.mjs).
//   mr-body.mjs --plan <plan.json> --index <n> [--result <apply-result.json>] [--partner-url <url>] [--tests "<what was run>"]
//               [--footer-file <file>] --title-out <file> --desc-out <file>
import { readFileSync, writeFileSync, existsSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

const STORE = { A: 'the bpp-backend translation files', S: 'the Stella translation bundle', P: 'the push notification texts' }
const cell = (s, n = 110) => { const t = String(s ?? '').replace(/\s+/g, ' ').replace(/\|/g, '\\|').replace(/`/g, "'"); return t.length > n ? `${t.slice(0, n)}…` : t }
const WHY = { untranslated: 'English text was German', mistranslation: 'different meaning', truncated: 'part of the text was missing', typo: 'typo', grammar: 'grammar', placeholder: 'placeholders differed', empty: 'text was empty' }

export function mrBody(plan, index, { result, partnerUrl, tests, footer } = {}) {
  const mr = plan.mrs[index]
  const applied = result ? new Set(result.applied) : null
  const fixes = mr.fixes.filter((f) => !applied || applied.has(f.id))
  const skipped = result ? result.skipped : []
  const by = (t) => fixes.filter((f) => f.type === t)
  const texts = by('set-value'); const inserts = by('insert-key'); const dups = by('remove-duplicate'); const moves = by('move-key')
  const files = by('add-file'); const lits = by('test-literal')
  const keys = new Set([...texts, ...inserts].map((f) => f.key))
  let title
  if (mr.kind === 'companion') title = `test: follow the corrected translation texts of ${mr.partner.repo}`
  else if (files.length && !texts.length && !inserts.length) title = `feat(mail): add the English template for ${files.length} mail(s) that can be sent in English`
  else if (keys.size === 0) title = `chore(i18n): remove duplicate keys and restore the key order in ${STORE[mr.store] || 'the translation files'}`
  else title = `fix(i18n): correct ${keys.size} text(s) in ${STORE[mr.store] || 'the translation files'}`

  const L = []
  L.push(`Translation check on \`${plan.ref}\`. ${mr.kind === 'companion'
    ? 'This merge request changes only string literals in tests that pin a translation text which is being corrected.'
    : `This merge request changes translation data only${lits.length ? ', and the test literals that pin a changed text' : ''}. No product code is touched.`}`, '')
  if (partnerUrl) L.push(`> **Merge together with ${partnerUrl}.** ${mr.kind === 'companion' ? 'These tests assert the old texts; they turn red as soon as the text change is merged without this one.' : 'Tests in another repo assert some of the old texts; the companion updates them.'}`, '')
  else if (mr.kind === 'paired' || mr.kind === 'companion') L.push(`> This merge request has a companion in ${mr.kind === 'companion' ? mr.partner.repo : mr.companions.join(', ')}; merge them together.`, '')
  if (texts.length) {
    L.push('| Key | Lang | Was | Now | Why |', '|---|---|---|---|---|')
    for (const f of texts.slice(0, 80)) L.push(`| \`${cell(f.key, 70)}\` | ${f.lang} | ${cell(f.expect?.value)} | ${cell(f.value)} | ${cell(WHY[f.class] || f.class, 30)}${f.reason ? `: ${cell(f.reason, 90)}` : ''} |`)
    if (texts.length > 80) L.push(`| … | | | | ${texts.length - 80} more, see the diff |`)
    L.push('')
  }
  if (inserts.length) {
    L.push('**New keys** (referenced in code, but the store had no text):', '', '| Key | Lang | Text | Basis |', '|---|---|---|---|')
    for (const f of inserts) L.push(`| \`${cell(f.key, 70)}\` | ${f.lang} | ${cell(f.value)} | ${cell(f.reason, 100)} |`)
    L.push('', 'The wording of new keys is derived, please read it.', '')
  }
  if (dups.length) L.push(`**Duplicate keys removed** (the earlier line; every parser keeps the last one, so nothing changes at run time): ${[...new Set(dups.map((f) => `\`${f.key}\``))].join(', ')}`, '')
  if (moves.length) L.push(`**Keys moved** to their place in the sorted file: ${[...new Set(moves.map((f) => `\`${f.key}\``))].join(', ')}`, '')
  if (files.length) { L.push('**New mail templates** (translated from the German template; tags and Thymeleaf expressions are identical):', ''); for (const f of files) L.push(`- \`${f.file}\`: ${cell(f.reason, 160)}`); L.push('') }
  if (lits.length) { L.push('**Test literals that pinned an old text:**', ''); for (const f of lits) L.push(`- \`${f.file}\`: ${cell(JSON.stringify(f.old), 80)} → ${cell(JSON.stringify(f.new), 80)}${f.occurrences ? ` (${f.occurrences.length} occurrence(s) in an ${f.lang === 'en' ? 'English' : 'German'} test)` : ''}`); L.push('') }
  if (skipped.length) { L.push('Not applied in this run:', ''); for (const s of skipped.slice(0, 20)) L.push(`- ${s.id}: ${s.reason}`); L.push('') }
  L.push(`Checked before pushing: the files parse, German and English have the same keys, placeholders are equal for every touched key, and only the listed lines changed.${tests ? ` ${tests}` : ''}`, '')
  L.push(`<sub>henry-tfx-${mr.sig8}</sub>`, '', '<details><summary>fix ids</summary>', '', fixes.map((f) => f.id).join(' '), '', '</details>')
  if (footer) L.push('', footer.trim())
  return { title, description: L.join('\n'), fixes: fixes.length }
}

function main() {
  const a = {}; const argv = process.argv.slice(2)
  for (let i = 0; i < argv.length; i += 2) a[argv[i].replace(/^--/, '')] = argv[i + 1]
  if (!a.plan || a.index === undefined || !a['title-out'] || !a['desc-out']) { process.stderr.write('usage: mr-body.mjs --plan <plan.json> --index <n> [--result <file>] [--partner-url <url>] [--tests <text>] [--footer-file <file>] --title-out <file> --desc-out <file>\n'); process.exit(2) }
  const plan = JSON.parse(readFileSync(a.plan, 'utf8'))
  const r = mrBody(plan, Number(a.index), {
    result: a.result && existsSync(a.result) ? JSON.parse(readFileSync(a.result, 'utf8')) : null,
    partnerUrl: a['partner-url'], tests: a.tests, footer: a['footer-file'] && existsSync(a['footer-file']) ? readFileSync(a['footer-file'], 'utf8') : '',
  })
  writeFileSync(a['title-out'], r.title + '\n'); writeFileSync(a['desc-out'], r.description + '\n')
}
if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) main()
