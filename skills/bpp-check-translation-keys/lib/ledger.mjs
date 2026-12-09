#!/usr/bin/env node
// Remember which text pairs were read, so the next scan leaves them out of the review batches.
//   ledger.mjs --collect <dir> --workflow <result.json> --ledger <ledger.tsv> --run <id>
// One line per pair of every batch the workflow reviewed:  <pair id> TAB <status> TAB <run> TAB <store> TAB <key>
//   pending  an approved fix exists for the pair (the fix itself is kept by the caller until it is published)
//   flagged  the readers reported something about it without changing it
//   ok       read, nothing to say
// Pairs the workflow asks to read again (retry_pairs) and pairs of failed batches are not written.
// A pair whose text changes gets a new id, so it is read again by itself.
import { appendFileSync, existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'

const a = {}; const argv = process.argv.slice(2)
for (let i = 0; i < argv.length; i += 2) a[argv[i].replace(/^--/, '')] = argv[i + 1]
if (!a.collect || !a.workflow || !a.ledger) { process.stderr.write('usage: ledger.mjs --collect <dir> --workflow <result.json> --ledger <ledger.tsv> [--run <id>]\n'); process.exit(2) }
const wf = JSON.parse(readFileSync(a.workflow, 'utf8'))
const have = new Set(existsSync(a.ledger) ? readFileSync(a.ledger, 'utf8').split('\n').map((l) => l.split('\t')[0]) : [])
const fixed = new Set((wf.fixes || []).map((f) => f.pair_id))
const reported = new Set((wf.report_only || []).map((f) => f.pair_id))
const again = new Set(wf.retry_pairs || [])
const run = a.run || wf.run || ''
const lines = []
for (const b of wf.reviewed_batches || []) {
  if (!/^[0-9]+$/.test(String(b.id))) continue
  const file = join(a.collect, 'review', `batch-${b.id}.json`)
  if (!existsSync(file)) continue
  const batch = JSON.parse(readFileSync(file, 'utf8'))
  for (const p of batch.pairs) {
    if (again.has(p.id) || have.has(p.id)) continue
    lines.push([p.id, fixed.has(p.id) ? 'pending' : reported.has(p.id) ? 'flagged' : 'ok', run, batch.store, p.key].join('\t'))
    have.add(p.id)
  }
}
for (const id of wf.mail_pairs_reviewed || []) if (/^m:[0-9a-f]+$/.test(id) && !have.has(id)) { lines.push([id, 'ok', run, 'mail', ''].join('\t')); have.add(id) }
if (lines.length) appendFileSync(a.ledger, lines.join('\n') + '\n')
process.stderr.write(`ledger: ${lines.length} pair(s) added\n`)
