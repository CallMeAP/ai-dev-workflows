// Read a repository at a ref without touching its working tree.
// `git ls-tree` lists the paths, one `git cat-file --batch` returns the blobs. Not `git archive`: it applies
// the repo's eol attributes (cockpit and stella-ui set `eol=crlf` on the generated API models) and would unpack
// whole trees where a few megabytes of source are needed.
import { spawnSync } from 'node:child_process'
import { existsSync } from 'node:fs'
import { join } from 'node:path'

const MAX = 1024 * 1024 * 1024

export function git(repo, args, { input, env, allowFail = false } = {}) {
  const r = spawnSync('git', ['-C', repo, ...args], {
    input, maxBuffer: MAX, env: { ...process.env, ...(env || {}) },
  })
  if (r.error) throw new Error(`git ${args[0]} in ${repo}: ${r.error.message}`)
  if (r.status !== 0 && !allowFail) {
    throw new Error(`git ${args.join(' ')} in ${repo} failed: ${String(r.stderr).trim().slice(0, 400)}`)
  }
  return r
}

export function isRepo(dir) {
  return !!dir && (existsSync(join(dir, '.git')) || existsSync(join(dir, 'HEAD')))
}

export function resolveRef(repo, ref) {
  const r = git(repo, ['rev-parse', '--verify', '--quiet', `${ref}^{commit}`], { allowFail: true })
  return r.status === 0 ? String(r.stdout).trim() : null
}

// [{mode, oid, path}] for every blob at <ref>.
export function listTree(repo, ref) {
  const out = git(repo, ['ls-tree', '-r', '-z', ref]).stdout
  const entries = []
  for (const rec of out.toString('utf8').split('\0')) {
    if (!rec) continue
    const tab = rec.indexOf('\t')
    const [mode, type, oid] = rec.slice(0, tab).split(' ')
    if (type === 'blob') entries.push({ mode, oid, path: rec.slice(tab + 1) })
  }
  return entries
}

function parseBatch(buf, wanted) {
  const found = new Map(); const missing = []
  let pos = 0; let i = 0
  while (pos < buf.length && i < wanted.length) {
    const nl = buf.indexOf(10, pos)
    if (nl < 0) break
    const head = buf.toString('utf8', pos, nl).split(' ')
    pos = nl + 1
    if (head[1] === 'missing') { missing.push(wanted[i]); i++; continue }
    const size = Number(head[2])
    found.set(wanted[i].path, buf.subarray(pos, pos + size))
    pos += size + 1
    i++
  }
  return { found, missing }
}

// Map path -> Buffer for the given entries. Blobs a partial (blobless) clone does not have yet are fetched
// in a second pass; the first pass only asks git what is there.
export function readBlobs(repo, entries) {
  if (entries.length === 0) return new Map()
  const input = entries.map((e) => e.oid).join('\n') + '\n'
  let r = git(repo, ['cat-file', '--batch'], { input, env: { GIT_NO_LAZY_FETCH: '1' }, allowFail: true })
  let { found, missing } = parseBatch(r.stdout, entries)
  if (missing.length > 0) {
    r = git(repo, ['cat-file', '--batch'], { input: missing.map((e) => e.oid).join('\n') + '\n' })
    const second = parseBatch(r.stdout, missing)
    for (const [p, b] of second.found) found.set(p, b)
    if (second.missing.length > 0) {
      throw new Error(`${repo}: ${second.missing.length} blob(s) unavailable, e.g. ${second.missing[0].path}`)
    }
  }
  return found
}

// Read every blob at <ref> whose path passes <keep>. Returns Map path -> string (UTF-8, BOM kept).
export function readTree(repo, ref, keep) {
  const entries = listTree(repo, ref).filter((e) => keep(e.path))
  const blobs = readBlobs(repo, entries)
  const out = new Map()
  for (const [p, b] of blobs) out.set(p, b.toString('utf8'))
  return out
}

export function readFileAt(repo, ref, path) {
  const r = git(repo, ['cat-file', 'blob', `${ref}:${path}`], { allowFail: true })
  return r.status === 0 ? r.stdout.toString('utf8') : null
}
