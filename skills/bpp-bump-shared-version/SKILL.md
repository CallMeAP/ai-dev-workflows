---
name: bpp-bump-shared-version
description: Use when bumping the BPP.Shared.NET package version across all BPP .NET repos — phrases like "bump bpp-shared", "update shared version", "sync bpp-shared across repos", "release shared package", "pull latest bpp-shared everywhere". Fetches the newest package by `created_at` from the GitLab registry via `glab` (scheme-agnostic — never filters on a `-development` suffix), discovers ALL consumer repos GitLab-side (`bpp-*` repos whose `BPP.*/Directory.Build.props` contains `<BppSharedVersion>`), bumps locally cloned repos via pull→rewrite→commit→push and uncloned repos via a direct GitLab API commit. Unrelated local changes don't block a bump (that repo is bumped via the API commit instead); off-branch local clones are bumped via the API too (user 2026-12-01); skips repos whose props file itself is dirty, repos a shared MR's rollout notes keep for their own MR, and already-current repos.
---

# BPP: Bump bpp-shared version across all .NET repos

## Overview

Single-command bulk update of the `<BppSharedVersion>` property in every BPP .NET consumer repo's `Directory.Build.props`, sourced from the **newest package by `created_at`** in the GitLab registry of `lipso/clients/brokernet/bpp-shared`.

**The repo list comes from `bpp-project-index`, never from a machine-local `find`** — a `find` over `~/Entwicklung/bpp/` misses consumers that aren't cloned on this machine (real precedent: `bpp-agent` existed only in GitLab and was silently missed by local-only discovery). The index publishes the GitLab-side fleet, the `bpp/repos.md` cross-check and the local-checkout map as `~/.claude/bpp-fleet/manifest.tsv`; this skill filters that to `^bpp-` and then decides consumership itself (the `<BppSharedVersion>` probe below — that part is this skill's own and stays here). Then:

- **Cloned repos** → local flow: pull, rewrite, commit, push (keeps local checkouts current).
- **Not-cloned repos** → GitLab API commit directly on `development` (no repo is ever missed).

Conservative on edge cases: skip + report rather than auto-fix.

## Prerequisites

- `glab` authenticated against gitlab.com — verify with `glab auth status`
- `jq` available
- Local BPP repos (if any) cloned under `~/Entwicklung/bpp/` (sibling layout, folder = repo name). Repos without a local clone are handled via API — no clone required.

## Defaults (non-negotiable)

| Field | Value |
|-------|-------|
| Branch | `development` |
| Commit message | `chore: bump bpp-shared to {version}` (identical for local and API commits) |
| Push remote | `origin` |
| Channel | newest package by `created_at` — **no suffix filter** (see step 1) |
| Repo list | `bpp-project-index` manifest: `state=active`, name matches `^bpp-`, tags ∌ `shared-source` (`bpp-shared`) |
| Consumer test | repo has a root-level `BPP.*/Directory.Build.props` on `development` containing `<BppSharedVersion>` (folder name varies — e.g. `BPP.DocumentAnalysis`, `BPP.Agent.NET`) |
| Local clone path | the manifest's `local_path` column (keyed on the `origin` URL, so a renamed folder is still found), `-` = no clone |

## Skip rules

A repo is **skipped + reported** (never auto-fixed) when:

1. Local clone working tree is dirty **on the props file itself** (`git status --porcelain` lists the repo's `Directory.Build.props`). Dirt on UNRELATED files (e.g. `appsettings.local.json` cred edits) does NOT block — that repo is bumped via the API commit (see below).
2. A shared MR merged since the repo's pinned version says in its description ("Rollout" / "Reihenfolge") that this repo bumps in its own MR (e.g. BRO-1319 / shared !290: backend and stella "bumpen … deren MRs bauen bis dahin gegen dieses Package nicht") → `skipped (bump-in-own-MR: !<iid>)`. See step 1b. (2026-12-01: a plain fleet bump turned backend and stella development red; reverted.)
3. `git pull --ff-only origin development` fails (e.g. diverged history).
4. Local (or remote, for API-path repos) `<BppSharedVersion>` already equals fetched `LATEST` → reported as `up-to-date`.
5. **Downgrade guard**: current version is *newer* than `LATEST` (semver-style compare on the bare `YYYY.M.D` portion — build metadata and any pre-release suffix stripped, see `ver_date` in step 1). Reported as `skipped (newer-local)` / `skipped (newer-remote)`.
6. **A clean local clone on `development` always takes the local flow**, never the API. The API commit is used for a local clone only when its tree is dirty on unrelated files, or for a targeted bump the user asked for by name; the checkout is left untouched and ends up 1 commit behind `origin/development` (a later `git pull --ff-only` catches it up, because the props file itself is clean).
7. Discovery could not inspect a repo (tree/props fetch failed, e.g. missing `development` branch) → reported under **Unverified** — these are potential missed consumers; the run continues but the summary must call them out.

Skipped repos do NOT abort the run. Continue to the next repo.

## API commit for a dirty or off-branch local clone

The bump commit only ever touches `Directory.Build.props`, so an unrelated local change must not block it.
When a local clone on `development` is dirty on unrelated files, it joins `API_LOCAL` and is bumped by the
step 5 API loop — never stash, never switch, never touch the working tree. **Off-branch local clones join
`API_LOCAL` automatically too** (user 2026-12-01: "use api as fallback automatically"): the bump goes to
`development` through the API and the checkout on its feature branch is not touched. Report such repos as
`(checkout not updated — API commit)` so the user knows their local `development` is now 1 behind.

## Workflow

### 1. Fetch the newest BPP.Shared.NET version

```bash
# Newest package by created_at. NEVER filter on a version-naming suffix.
LATEST=$(glab api "projects/lipso%2Fclients%2Fbrokernet%2Fbpp-shared/packages?per_page=20&order_by=created_at&sort=desc" \
  | jq -r '[.[] | select(.name == "BPP.Shared.NET")] | sort_by(.created_at) | reverse | .[0].version')

[ -z "$LATEST" ] || [ "$LATEST" = "null" ] && { echo "FAIL — no BPP.Shared.NET package found" >&2; exit 1; }

# Build metadata after '+' is the bpp-shared commit the package was built from.
SHA=${LATEST##*+}

# Bare YYYY.M.D for the downgrade guard: strip build metadata, then any pre-release suffix.
# Works for both 2026.9.11-development+6ed0331a and 2026.9.11+f8c42280.
ver_date() { local v=${1%%+*}; echo "${v%%-*}"; }

echo "Latest bpp-shared: $LATEST (commit $SHA, date $(ver_date "$LATEST"))"
```

**Version scheme since 2026-11-02: `<yyyy.MM.dd>.<pipeline-iid>+<sha>`** (4 numeric parts). NuGet ignores the
`+<sha>` build metadata, so the old `<date>+<sha>` made two publishes on the same day the same version, and CI
restored the older one (2026.11.2+5001c85c resolved to 2026.11.2+44b51d1a). The downgrade guard therefore sorts on
all four parts (`-k4,4n`). If a red consumer pipeline reports a missing shared type right after a bump, check
first whether the registry holds two packages that differ only after `+`.

**Do not filter on `-development` (or any other suffix).** Current packages carry no suffix
(`2026.9.28+b09c735b`). A suffix filter does not fail on that — it silently returns an older package
and the whole fleet gets bumped to a stale version while the run reports success. The only safe
selector is recency plus the package name.

### 1b. Read the rollout notes of the shared MRs being rolled out

Some shared changes break consumers on purpose and say so in the MR: the consumer bumps in its own MR together
with the code fix. A fleet bump must not get ahead of that.

```bash
# Shared MRs merged to development after the oldest commit any consumer pins (OLDEST_SHA from the pins in step 2),
# up to SHA. Print every description section about rollout / bump order and the repos it names.
git -C ~/Entwicklung/bpp/bpp-shared fetch -q origin development
for c in $(git -C ~/Entwicklung/bpp/bpp-shared rev-list --merges "${OLDEST_SHA}..${SHA}"); do
  glab api "/projects/lipso%2Fclients%2Fbrokernet%2Fbpp-shared/repository/commits/$c/merge_requests" \
    | jq -r '.[] | select(.target_branch=="development") | "!\(.iid)\t\(.description)"'
done | awk 'BEGIN{RS="\n!"} /[Rr]ollout|[Rr]eihenfolge|bumpen|bump/ {printf "!"; print; print "-----"}'
```

Read the printed sections. Every repo named there as "bump in its own MR" / "baut bis dahin nicht gegen dieses
Package" goes into `OWN_MR[repo]="!<iid>"` and is skipped in steps 4 and 5 with `bump-in-own-MR: !<iid>`. Say so
in the summary, and offer to bump the consumer's open MR branch for that ticket instead (that is what makes its
MR green). When unsure whether a note names a repo, skip it and ask.

### 2. Discover consumer repos in GitLab (authoritative)

Take the `bpp-*` repo list from the `bpp-project-index` manifest, then probe each repo's root tree on `development` for a `BPP.*/Directory.Build.props` containing `<BppSharedVersion>`. Record the props path and current remote version per consumer.

```bash
declare -A PROPSPATH REMOTEVER ENC LOCALPATH
declare -a CONSUMERS NONCONSUMERS UNVERIFIED

# Repo list + encoded paths + local checkouts: all from the bpp-project-index manifest.
MANIFEST=~/.claude/bpp-fleet/manifest.tsv
while IFS=$'\t' read -r repo enc lp; do
  ENC[$repo]="$enc"; LOCALPATH[$repo]="$lp"; ALLREPOS+=("$repo")
done < <(awk -F'\t' '!/^#/ && $6=="active" && $1 ~ /^bpp-/ && $5!~/shared-source/ \
  {print $1 "\t" $3 "\t" $7}' "$MANIFEST" | LC_ALL=C sort)
[ ${#ALLREPOS[@]} -gt 15 ] || { echo "FAIL — only ${#ALLREPOS[@]} repos; manifest stale or truncated" >&2; exit 1; }

for repo in "${ALLREPOS[@]}"; do
  enc="${ENC[$repo]}"
  tree=$(glab api "/projects/${enc}/repository/tree?ref=development&per_page=100" 2>/dev/null)
  if ! echo "$tree" | jq -e 'type=="array"' >/dev/null 2>&1; then
    UNVERIFIED+=("$repo"); continue
  fi
  found=""
  for dir in $(echo "$tree" | jq -r '.[] | select(.type=="tree" and (.name|test("^BPP\\."))) | .name'); do
    version=$(glab api "/projects/${enc}/repository/files/${dir}%2FDirectory.Build.props/raw?ref=development" 2>/dev/null \
      | sed -n 's/.*<BppSharedVersion>\([^<]*\)<\/BppSharedVersion>.*/\1/p' | head -1)
    if [ -n "$version" ]; then
      PROPSPATH[$repo]="${dir}/Directory.Build.props"
      REMOTEVER[$repo]="$version"
      found=1; break
    fi
  done
  if [ -n "$found" ]; then CONSUMERS+=("$repo"); else NONCONSUMERS+=("$repo"); fi
done

echo "Consumers (${#CONSUMERS[@]}): ${CONSUMERS[*]}"
echo "Non-consumers (${#NONCONSUMERS[@]}): ${NONCONSUMERS[*]}"
[ ${#UNVERIFIED[@]} -gt 0 ] && echo "UNVERIFIED — could not inspect: ${UNVERIFIED[*]}" >&2
```

Non-consumers (no props / no `<BppSharedVersion>`) are expected: Java services (`bpp-mail`, `bpp-js-report-connector`) and UIs/dashboards (`bpp-agent-ui`, `bpp-document-analysis-dashboard`). They are reported informationally, never touched.

### 3. Split consumers: local clone vs remote-only

```bash
declare -a LOCAL_REPOS REMOTE_ONLY API_LOCAL
for repo in "${CONSUMERS[@]}"; do
  if [ "${LOCALPATH[$repo]}" != "-" ] && [ -e "${LOCALPATH[$repo]}/.git" ]; then
    LOCAL_REPOS+=("$repo")
  else
    REMOTE_ONLY+=("$repo")
  fi
done
```

`local_path` is the manifest's, not a guessed `~/Entwicklung/bpp/{repo}` — it is keyed on the checkout's
`origin` URL, so a repo whose folder was never renamed after a GitLab rename is still found. Guessing the
path would classify it `REMOTE_ONLY` and API-commit behind a checkout that exists, which the red flags
below forbid.

### 4. Local per-repo loop (cloned consumers)

For each repo in `LOCAL_REPOS`, in sequence:

```bash
declare -a UPDATED UPDATED_API UPTODATE SKIPPED
for repo in "${LOCAL_REPOS[@]}"; do
  repo_dir="${LOCALPATH[$repo]}"
  props="${repo_dir}/${PROPSPATH[$repo]}"

  # (1) branch + cleanliness
  cd "$repo_dir" || { SKIPPED+=("$repo: cd-failed"); continue; }
  branch=$(git rev-parse --abbrev-ref HEAD)
  if [ "$branch" != "development" ]; then
    API_LOCAL+=("$repo"); continue      # off-branch → step 5 API commit, checkout untouched
  fi
  if [ -n "$(git status --porcelain -- "${PROPSPATH[$repo]}")" ]; then
    SKIPPED+=("$repo: props-dirty"); continue
  fi
  if [ -n "$(git status --porcelain)" ]; then
    API_LOCAL+=("$repo"); continue      # unrelated dirt → step 5 API commit, checkout untouched
  fi

  # (2) pull
  if ! git pull --ff-only origin development >/dev/null 2>&1; then
    SKIPPED+=("$repo: pull-failed"); continue
  fi

  # (3) read current version (from local file, post-pull)
  current=$(sed -n 's/.*<BppSharedVersion>\([^<]*\)<\/BppSharedVersion>.*/\1/p' "$props" | head -1)
  if [ -z "$current" ]; then
    SKIPPED+=("$repo: no-BppSharedVersion-in-props"); continue
  fi
  if [ "$current" = "$LATEST" ]; then
    UPTODATE+=("$repo"); continue
  fi

  # (4) downgrade guard — compare bare YYYY.M.D (suffix-agnostic, see ver_date in step 1)
  local_date=$(ver_date "$current")
  latest_date=$(ver_date "$LATEST")
  newer=$(printf '%s\n%s\n' "$local_date" "$latest_date" \
    | sort -t. -k1,1n -k2,2n -k3,3n -k4,4n | tail -1)
  if [ "$newer" = "$local_date" ] && [ "$local_date" != "$latest_date" ]; then
    SKIPPED+=("$repo: newer-local ($current)"); continue
  fi

  # (5) rewrite + commit + push. Temp-file + mv, not `sed -i`: the GNU and BSD
  #     in-place forms are incompatible, and the wrong one eats the expression as a
  #     backup suffix. Verify the new value landed before committing anything.
  sed "s|<BppSharedVersion>[^<]*</BppSharedVersion>|<BppSharedVersion>${LATEST}</BppSharedVersion>|" \
    "$props" > "$props.tmp" && mv "$props.tmp" "$props"
  if ! grep -q "<BppSharedVersion>${LATEST}</BppSharedVersion>" "$props"; then
    SKIPPED+=("$repo: rewrite-did-not-take"); continue
  fi
  git add "$props"
  git commit -m "chore: bump bpp-shared to ${LATEST}" >/dev/null
  if git push origin development >/dev/null 2>&1; then
    UPDATED+=("$repo: $current → $LATEST")
  else
    SKIPPED+=("$repo: push-failed (committed locally)")
  fi
done
```

### 5. Remote-only per-repo loop (API commit)

For consumers with no local clone — and the dirty local clones collected in `API_LOCAL` — commit the rewritten props file directly on `development` via the GitLab commits API. Re-fetch the raw file at bump time (the discovery snapshot may be stale), apply the same up-to-date + downgrade guards, and sanity-check the rewritten content before POSTing.

```bash
for repo in "${REMOTE_ONLY[@]}" "${API_LOCAL[@]}"; do
  enc="${ENC[$repo]}"                   # manifest enc — never rebuilt from the name (subgroups)
  props_rel="${PROPSPATH[$repo]}"
  props_enc="${props_rel//\//%2F}"

  # (1) re-fetch raw props + current version
  raw=$(glab api "/projects/${enc}/repository/files/${props_enc}/raw?ref=development" 2>/dev/null)
  current=$(echo "$raw" | sed -n 's/.*<BppSharedVersion>\([^<]*\)<\/BppSharedVersion>.*/\1/p' | head -1)
  if [ -z "$current" ]; then
    SKIPPED+=("$repo: raw-fetch-failed"); continue
  fi
  if [ "$current" = "$LATEST" ]; then
    UPTODATE+=("$repo (remote)"); continue
  fi

  # (2) downgrade guard — bare YYYY.M.D, suffix-agnostic (see ver_date in step 1)
  remote_date=$(ver_date "$current")
  latest_date=$(ver_date "$LATEST")
  newer=$(printf '%s\n%s\n' "$remote_date" "$latest_date" \
    | sort -t. -k1,1n -k2,2n -k3,3n -k4,4n | tail -1)
  if [ "$newer" = "$remote_date" ] && [ "$remote_date" != "$latest_date" ]; then
    SKIPPED+=("$repo: newer-remote ($current)"); continue
  fi

  # (3) rewrite + sanity check (must change, must contain LATEST)
  new_content=$(echo "$raw" | sed "s|<BppSharedVersion>[^<]*</BppSharedVersion>|<BppSharedVersion>${LATEST}</BppSharedVersion>|")
  if [ "$new_content" = "$raw" ] || ! echo "$new_content" | grep -qF "$LATEST"; then
    SKIPPED+=("$repo: rewrite-sanity-failed"); continue
  fi

  # (4) commit via API
  payload=$(jq -n \
    --arg msg "chore: bump bpp-shared to ${LATEST}" \
    --arg path "$props_rel" \
    --arg content "$new_content" \
    '{branch:"development", commit_message:$msg, actions:[{action:"update", file_path:$path, content:$content}]}')
  if echo "$payload" | glab api --method POST "/projects/${enc}/repository/commits" \
       -H 'Content-Type: application/json' --input - >/dev/null 2>&1; then
    if [ "${LOCALPATH[$repo]}" != "-" ]; then
      UPDATED_API+=("$repo: $current → $LATEST (checkout not updated — API commit)")
    else
      UPDATED_API+=("$repo: $current → $LATEST (API commit, no local clone)")
    fi
  else
    SKIPPED+=("$repo: api-commit-failed")
  fi
done
```

### 6. Final summary

Print all groups; `Unverified` and `Skipped` entries get one line each so the user can act on them:

```
Updated via local push (N):
  bpp-backend       2026.9.28+b09c735b → 2026.10.2+5536167b
  bpp-auth          ...

Updated via API commit — no local clone, or a dirty one (N):
  bpp-agent         2026.9.28+b09c735b → 2026.10.2+5536167b

Up-to-date (N):
  bpp-stella
  ...

Skipped (N):
  bpp-chat          props-dirty
  bpp-file          on-branch-feature/foo

Non-consumers (N): bpp-mail, bpp-js-report-connector, bpp-agent-ui, ...

UNVERIFIED — could not inspect, possible missed consumers (N):
  bpp-foo           (tree fetch failed — check branch/permissions)
```

## Common mistakes

- **Filtering the registry on a version-naming suffix** → silently hands back an older package. Select by
  recency + package name only, and parse the commit from the `+` build metadata (`SHA=${LATEST##*+}`).
- **Local-only `find` discovery** → misses consumers that aren't cloned on this machine (`bpp-agent` precedent). The `bpp-project-index` manifest is the authoritative repo set; a local `find` is not a substitute. Equally: do not rebuild the group listing here — the index already unions it with `bpp/repos.md`.
- **API-bumping a clean local clone** → never. A clean checkout on `development` takes the local flow; the API path is for uncloned repos, unrelated-dirty clones, off-branch clones, and repos the user names explicitly.
- **Letting an unrelated dirty file block a bump** → the bump touches only `Directory.Build.props`; bump that repo through the API instead of skipping (skip only when the props file itself is dirty).
- **Silently dropping repos whose tree/props fetch failed** → report them under `UNVERIFIED` in the summary; they are exactly the "incomplete bump" risk this design exists to prevent.
- **Pushing on top of stale state** → always `git pull --ff-only` first; if it fails, skip the repo.
- **Auto-stashing dirty changes** → never. Skip + notify; the user owns their working tree.
- **Auto-checkout to `development`** → never. Skip + notify if on another branch.
- **Assuming the props folder is `BPP.*.NET`** → some repos use a different folder (e.g. `bpp-document-analysis` → `BPP.DocumentAnalysis/`). The probe is `^BPP\.` on root tree dirs; the `<BppSharedVersion>` grep decides consumership.
- **Rewriting without a sanity check on the API path** → the rewritten content must differ from the original AND contain `LATEST`, otherwise skip. Never POST a no-op or corrupted file.
- **Using `--force` on push** → never. Plain `git push origin development` only.
- **Including `bpp-shared` itself** → it's the source, not a consumer. Excluded from the repo list.
- **Running repos in parallel** → keep sequential. Per-repo output must be readable; any conflict needs a clear single-repo error.
- **Skipping the downgrade guard** → applies to BOTH paths (local and API). If the current version is newer than `LATEST`, blindly rewriting would be a regression. Skip with `newer-local` / `newer-remote`.
- **Trusting the discovery snapshot on the API path** → re-fetch the raw props at bump time; the version read during discovery may be stale by the time the commit is made.
- **`grep -oP` for the version** → dies in Git Bash with "-P supports only unibyte and UTF-8 locales", `current` ends up empty and every guard is bypassed (2026-08-17). The `sed -n` extraction above is portable; keep it.
- **`sed -i` for the rewrite** → GNU takes `sed -i "expr"`, BSD/macOS requires `sed -i '' "expr"`; each form misparses under the other, and on BSD the expression is consumed as the backup suffix. Write to a temp file and `mv`, then `grep -q` the new value to prove the rewrite took — a no-op rewrite must never reach a commit.

## Red flags — STOP

- About to `git stash` / `git checkout development` / `git reset` on a user's repo → STOP. Skip + notify only.
- About to push without a successful `pull --ff-only` → STOP. Skip the repo.
- `LATEST` is empty or `null` → STOP. Abort the whole run; do not continue with a blank version.
- `LATEST` is not the top row of the registry listing → STOP. A filter is dropping the newest package; fix the selector before bumping anything.
- About to POST an API commit for a clean local clone on `development` → STOP. That one uses the local flow; the API is only for uncloned, unrelated-dirty or off-branch clones.
- About to bump a repo that a shared MR's rollout notes keep for its own MR (step 1b) → STOP. Skip it and offer to bump that MR's branch instead.
- About to POST an API commit whose content is empty, unchanged, or missing `LATEST` → STOP. The rewrite failed; skip the repo.
- About to commit a change to a file that does not contain `<BppSharedVersion>` → STOP. The discovery filter failed; do not write.
- About to use `git push --force` → STOP. Never force-push from this skill.
