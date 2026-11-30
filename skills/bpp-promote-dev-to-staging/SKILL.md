---
name: bpp-promote-dev-to-staging
description: Use when promoting a stage branch across BPP GitLab repositories — "promote dev to staging", "create staging MRs", "staging deployment MRs", and equally "promote staging to main", "main deployment MRs". Bulk-creates one merge request per repo that has content diffs, with the direction's fixed title/label and a short generated change summary as description.
---

# BPP: Promote stage branches (development → staging, staging → main)

## Overview

Bulk-create promotion MRs across all BPP repos in the `lipso/clients/brokernet/` GitLab group via `glab`. Two supported directions with fixed conventions (table below). Skips repos with no content diffs and repos that already have an open promotion MR for the direction. Always shows a preview and waits for explicit user confirmation before creating any MR.

## Direction conventions (non-negotiable)

| | dev→staging (default) | staging→main |
|---|---|---|
| Source branch | `development` | `staging` |
| Target branch | `staging` | `main` |
| Title | `Development -> Staging` | `Staging -> Main` |
| Label | `staging-deployment` | `main-deployment` |
| Bump commit msg | `raise version for staging` | `raise version for main` |

Single arrow `->` with spaces, exact casing. The staging→main label is `main-deployment` — NOT `prod-deployment` (retired fleet-wide 2026-07-02) and never the other direction's label. Set `SRC`/`TGT`/`TITLE`/`LABEL` once from this table; every snippet below uses them.

## Prerequisites

- `glab` authenticated against gitlab.com — verify with `glab auth status`
- `jq` available

## Repo discovery — delegated to `bpp-project-index`

`bpp-project-index` owns the group listing, the `bpp/repos.md` cross-check, the subgroup-encoded
paths and the always-exclude list, and publishes them as `~/.claude/bpp-fleet/manifest.tsv`. Invoke it
first (read-only refresh, ~7 s), then filter.

The promotion candidate set is:

> `state=active`, tags ∌ `generated-output,excluded-manual,guides-store`, and
> `class ∈ {backend, frontend, docs}` **or** (`class=unlisted` and name matches `^bpp-|^brokernet-.*-ui$`)

Background on the set (owned by the index, summarised here):

- **`servo-backend`** (tag `excluded-manual`) — excluded by user decision 2026-09-18. Its
  `development`→`staging` diff is 2024 legacy (`development` idle since 2024-12-11, `staging` since
  2024-05-24) and its `build` job fails on a pre-existing CI defect unrelated to the promotion content:
  `invalid tag "…/servo-backend/:4.0.0": invalid reference format` — an unset image-name variable. The
  sweep opened MR !2 from it, which was then closed. **Do not re-open it**; re-including the repo means
  fixing that CI first. `servo-ui` and `servo-hw-connector` stay in scope.
- **`bpp-audit-reports`** (tag `generated-output`) — generated output of the `bpp-daily-audit` skill
  (reports, escalations, finding ledger). Single `main` branch, no product code, never promoted.
- **`bpp-endpoint-migration-guides`** (tag `guides-store`) — the endpoint migration guides of all
  backend repos. Single `main` branch, never promoted; the migration-guide audit (step 3b) reads it.
- **`brokernet-document-cms`, `callidus-bvs-ui`, `servo-ui`** — the former "always-include extras". The
  first has no `-ui$` suffix so the name filter misses it; the other two live in **subgroups**
  (`callidus/`, `servo/`) and a group listing without `include_subgroups=true` returns neither
  (verified 2026-09-14: 57 projects, zero of them). They are ordinary manifest rows now.
- **The `bpp/repos.md` cross-check is still mandatory** — the index does it on every refresh. It is what
  keeps `brokernet-fiab-connector`, `brokernet-file-scanner`, `brokernet-varias-sign`,
  `servo-hw-connector` and `docling-sidecar` in the set (2026-08-14 precedent: six repos silently
  missed without it).
- **The `class=unlisted` clause is load-bearing** — it is what keeps `bpp-cypress` and `bpp-db-migrator`
  in the sweep while `repos.md` still omits them.
- **Encoded paths come from the manifest's `enc` column.** Never rebuild them as
  `lipso%2Fclients%2Fbrokernet%2F${repo}` — wrong for every subgroup repo.

## MR defaults (non-negotiable)

| Field | Value |
|-------|-------|
| Source branch | `$SRC` (per direction) |
| Target branch | `$TGT` (per direction) |
| Title | per direction table |
| Label | per direction table |
| Draft | no |
| Description | short generated change summary (see "MR change summary" below) |
| Assignee / Reviewer | none |

These defaults are for promotion MRs. The UI MRs opened by the migration-guide audit (steps 3b and 4b) follow `bpp-migration-guide-audit` instead (reviewer GitLabDuo only — chaslauer only on user confirm, target `development`, no deployment label).

## Version bump (extra step for the repos in the bump table)

**The repos in the table below need a version bump on the source branch BEFORE the promotion MR is created.** Rule: **raise the PATCH version when promoting** — applies to BOTH directions. One exception: the go-stella **app** in `bpp-stella-ui` gets a **MINOR** bump, development → staging only (see the `bpp-stella-ui` subsection).

Affected repos (exactly these nine):

| Repo | Version file | Version anchor |
|------|--------------|----------------|
| `bpp-stella-ui` | `projects/bpp-stella-web/package.json` **+** its workspace entry in the root `package-lock.json`; dev→staging also the go-stella app (16 files) | `.version` — see the `bpp-stella-ui` subsection; never common, never the root `0.0.0` |
| `callidus-bvs-ui` | root `package.json` **+** root `package-lock.json` | `.version`; lock `.version` + `packages[""].version` |
| `servo-ui` | root `package.json` **+** root `package-lock.json` | `.version`; lock `.version` + `packages[""].version` |
| `brokernet-cockpit-ui` | root `package.json` **+** root `package-lock.json` | `.version`; lock `.version` + `packages[""].version` |
| `brokernet-hotel-ui` | root `package.json` **+** root `package-lock.json` | `.version`; lock `.version` + `packages[""].version` |
| `brokernet-onboarding-ui` | root `package.json` **+** root `package-lock.json` | `.version`; lock `.version` + `packages[""].version` |
| `bpp-document-analysis-dashboard` | root `package.json` **+** root `package-lock.json` | `.version`; lock `.version` + `packages[""].version` |
| `brokernet-document-cms` | root `package.json` **+** root `package-lock.json` | `.version`; lock `.version` + `packages[""].version` |
| `brokernet-varias-sign` | root `pom.xml` | the project `<version>` — the first one **after** `</parent>`. The first `<version>` in the file is the spring-boot parent (`2.7.2`); never touch it. |

Why `brokernet-document-cms` and `brokernet-varias-sign` are in: their image build refuses to overwrite an existing tag — `main with tag 4.2.2-SNAPSHOT already exists!` / `main with tag 11.0.0 already exists!` — so an un-bumped promotion merges but **skips deploy**.

The `bpp-*` backends do NOT get a bump — MR only.

### `bpp-stella-ui` (formerly `brokernet-app`, go-stella) — bump the web project, and the app on dev→staging

An npm-workspaces monorepo (`projects/*`): `bpp-stella-app` (the mobile app), `bpp-stella-web` (the Kundenportal), `bpp-stella-common`. The repo root `package.json` is `0.0.0` and never changes; so are the root lock `.version` and `packages[""].version` (the root-lock rule under "Mechanics" does not apply to this repo).

**`bpp-stella-web` IS bumped** (user decision 2026-10-02) — same patch rule and idempotency guard as the other rows, read from `projects/bpp-stella-web/package.json` on both branches. Its staging/main web image is tagged with that version. Exactly two lines change, one per file: the `version` in `projects/bpp-stella-web/package.json`, and the `"projects/bpp-stella-web"` workspace entry in the root `package-lock.json` (present on development/staging/main, verified 2026-10-02). Patch the lock with an anchored `sed`, never `npm version -w` (it runs a full install and rewrites unrelated lock entries). The lock is ~1.4 MB, which is too big for a `-f content=` argument (`Argument list too long`), so commit both files in ONE commit as JSON on stdin (`$OLD`/`$NEW` from the guard and patch rule under "Mechanics", `$BUMP_MSG` = the direction table's bump commit msg):

```bash
P=${ENC[bpp-stella-ui]}
glab api "/projects/$P/repository/files/projects%2Fbpp-stella-web%2Fpackage.json/raw?ref=$SRC" > web.json
glab api "/projects/$P/repository/files/package-lock.json/raw?ref=$SRC" > lock.json
cp web.json web.orig; cp lock.json lock.orig
sed -i "s/^  \"version\": \"$OLD\",$/  \"version\": \"$NEW\",/" web.json
sed -i "/^    \"projects\/bpp-stella-web\": {$/,+2 s/^      \"version\": \"$OLD\",$/      \"version\": \"$NEW\",/" lock.json
diff web.orig web.json; diff lock.orig lock.json      # exactly one changed line each, else STOP
jq -n --arg b "$SRC" --arg m "$BUMP_MSG" --rawfile w web.json --rawfile l lock.json \
  '{branch:$b, commit_message:$m, actions:[
     {action:"update", file_path:"projects/bpp-stella-web/package.json", content:$w},
     {action:"update", file_path:"package-lock.json", content:$l}]}' \
  | glab api --method POST "/projects/$P/repository/commits" -H 'Content-Type: application/json' --input -
```

**`bpp-stella-common` is NEVER bumped here.**

#### go-stella app bump (development → staging only; user decision 2026-11-18)

**Why:** until 2026-11-18 this skill never bumped the app and relied on someone doing it by hand. The 2026-11-17 run (!512) shipped app `1.40.0` unchanged on both branches; chaslauer bumped it by hand the next day (`ebf31047`, 1.40.0 → 1.41.0). Every earlier promotion with app changes got that manual commit too (11-13: `b7f3650b` 1.39.0 → 1.40.0, ten minutes after the web bump). So this skill now does it.

**The file list and anchors are nangert's** — `stella-bump-version-staging-mr` (<https://gitlab.com/lipso/internal/agentic-coding-knowledge/-/blob/main/personal-workflows/nangert/skills/stella-bump-version-staging-mr/SKILL.md>, local copy `~/.claude/skills/stella-bump-version-staging-mr/SKILL.md`; read-only for us, never edit it). If that skill's list or seds change, follow it. The app version sits in **16 files across 4 ecosystems**:

- root `package-lock.json` — only the `"projects/bpp-stella-app"` workspace entry;
- `projects/bpp-stella-app/package.json`;
- `projects/bpp-stella-app/android/app/build.gradle` — `versionName`;
- `projects/bpp-stella-app/ios/App/App.xcodeproj/project.pbxproj` — the **6** `MARKETING_VERSION = <app>;` lines. The other **2** (`1.0.16`, bundle id `app.goplattform.at`) belong to a separate Xcode extension target with its own cadence and must stay untouched;
- the **12** files in `projects/bpp-stella-app/src/environments/` (`appVersion`, incl. `environment.emulator.ts` and `environment.appium.js`) — **except** `environment.local-network.ts`, stale at `1.5.0` on purpose.

Never the root `package.json` / lock `.version` / `packages[""]` (all `0.0.0`). Never `npm version` (full install, ~90 lines of lock noise).

**Rules:**

1. **Idempotency guard, at bump time** (not at preview time): `projects/bpp-stella-app/package.json` `.version` on `$SRC` ≠ on `$TGT` → already bumped (by hand or an earlier run) → skip.
2. **When:** only if the `$TGT`…`$SRC` compare touches a non-`*.spec.ts` file under `projects/bpp-stella-app/` or `projects/bpp-stella-common/`. If the compare payload is truncated, treat it as touched. No such change → no app bump; the preview says so, and the user can still ask for one at "go". (Inferred from history: 10-02 and 11-07 shipped without an app bump.)
3. **Increment: MINOR**, `X.Y.Z` → `X.(Y+1).0`. Patch is used only for `main` hotfixes. NEW must sort above `main`'s app version (`sort -V`), else STOP.
4. **Own commit**, message `chore: bump version to <NEW>` (matches history and nangert's skill) — separate from the web `raise version for staging` commit.
5. **staging → main: no app bump.** The app version that staging carries is promoted as is.
6. The preview row says `+ app bump <OLD> → <NEW>` (or `app: no bump (<reason>)`) so the single "go" covers it.

Run this block in its own bash call: the guard and `STOP` end it with `exit`.

```bash
STOP() { echo "STOP — do not commit; report counts" >&2; exit 1; }
P=${ENC[bpp-stella-ui]}; A=projects/bpp-stella-app; D="$WORK/app-bump"; mkdir -p "$D/orig" "$D/new"
AOLD=$(glab api "/projects/$P/repository/files/projects%2Fbpp-stella-app%2Fpackage.json/raw?ref=$SRC" | jq -r .version)
ATGT=$(glab api "/projects/$P/repository/files/projects%2Fbpp-stella-app%2Fpackage.json/raw?ref=$TGT" | jq -r .version)
AMAIN=$(glab api "/projects/$P/repository/files/projects%2Fbpp-stella-app%2Fpackage.json/raw?ref=main" | jq -r .version)
[ "$AOLD" = "$ATGT" ] || { echo "app already bumped: $ATGT -> $AOLD, skip"; exit 0; }    # guard → skip the rest
IFS=. read -r MA MI PA <<<"$AOLD"; ANEW="$MA.$((MI + 1)).0"
[ "$(printf '%s\n' "$AMAIN" "$ANEW" | sort -V | tail -1)" = "$ANEW" ] && [ "$ANEW" != "$AMAIN" ] || STOP

# the 16 files: 4 fixed + the env dir minus local-network (must be exactly 12)
FILES=(package-lock.json "$A/package.json" "$A/android/app/build.gradle" "$A/ios/App/App.xcodeproj/project.pbxproj")
ENVS=$(glab api "/projects/$P/repository/tree?path=$A/src/environments&ref=$SRC&per_page=100" \
  | jq -r '.[].name | select(startswith("environment") and . != "environment.local-network.ts")')
[ "$(echo "$ENVS" | wc -l)" -eq 12 ] || STOP                       # layout drift: new/removed env file
for f in $ENVS; do FILES+=("$A/src/environments/$f"); done
for f in "${FILES[@]}"; do                                          # content + last_commit_id in one call
  k=$(echo "$f" | tr / _)
  glab api "/projects/$P/repository/files/$(jq -rn --arg p "$f" '$p|@uri')?ref=$SRC" > "$D/$k.meta"
  jq -r .content "$D/$k.meta" | base64 -d > "$D/orig/$k"; cp "$D/orig/$k" "$D/new/$k"
done
L="$D/new/package-lock.json"; PBX="$D/new/$(echo "$A/ios/App/App.xcodeproj/project.pbxproj" | tr / _)"

# consistency precheck on $SRC — every anchor must sit at AOLD, else STOP and report the mismatch
[ "$(sed -n '/^    "projects\/bpp-stella-app": {$/,+2p' "$L" | grep -c "^      \"version\": \"$AOLD\",$")" -eq 1 ] || STOP
[ "$(grep -c "versionName = \"$AOLD\"" "$D/new/$(echo "$A/android/app/build.gradle" | tr / _)")" -eq 1 ] || STOP
[ "$(grep -c "MARKETING_VERSION = $AOLD;" "$PBX")" -eq 6 ] || STOP
grep -o 'MARKETING_VERSION = [^;]*;' "$PBX" | grep -v "= $AOLD;" | sort | uniq -c              # record (today: 2x 1.0.16)
for f in $ENVS; do [ "$(grep -c "appVersion: '$AOLD'" "$D/new/$(echo "$A/src/environments/$f" | tr / _)")" -eq 1 ] || STOP; done

# patch — nangert's anchored seds, unchanged
sed -i "/^    \"projects\/bpp-stella-app\": {$/,+2 s/^      \"version\": \"$AOLD\",$/      \"version\": \"$ANEW\",/" "$L"
sed -i "s/^  \"version\": \"$AOLD\",$/  \"version\": \"$ANEW\",/" "$D/new/$(echo "$A/package.json" | tr / _)"
sed -i "s/versionName = \"$AOLD\"/versionName = \"$ANEW\"/" "$D/new/$(echo "$A/android/app/build.gradle" | tr / _)"
sed -i "s/MARKETING_VERSION = $AOLD;/MARKETING_VERSION = $ANEW;/g" "$PBX"
for f in $ENVS; do sed -i "s/appVersion: '$AOLD'/appVersion: '$ANEW'/" "$D/new/$(echo "$A/src/environments/$f" | tr / _)"; done

# verify — 1 changed line per file (6 in the pbxproj), 21 in total; extension lines + trailing newlines intact
T=0; for f in "${FILES[@]}"; do k=$(echo "$f" | tr / _)
  n=$(diff "$D/orig/$k" "$D/new/$k" | grep -c '^>'); echo "$n $f"; T=$((T + n))
  cmp -s <(tail -c1 "$D/orig/$k") <(tail -c1 "$D/new/$k") || STOP
done; [ "$T" -eq 21 ] || STOP
grep -c 'MARKETING_VERSION = 1.0.16;' "$PBX"                                                    # MUST be 2 (same as recorded)

# one commit, 16 update actions, JSON on stdin (the lock is ~1.4 MB); last_commit_id rejects a file that moved since the read
echo '[]' > "$D/actions.json"
for f in "${FILES[@]}"; do k=$(echo "$f" | tr / _)
  jq --arg p "$f" --rawfile c "$D/new/$k" --arg lc "$(jq -r .last_commit_id "$D/$k.meta")" \
    '. + [{action:"update", file_path:$p, content:$c, last_commit_id:$lc}]' "$D/actions.json" > "$D/a.tmp" && mv "$D/a.tmp" "$D/actions.json"
done
jq -n --arg b "$SRC" --arg m "chore: bump version to $ANEW" --slurpfile a "$D/actions.json" \
  '{branch:$b, commit_message:$m, actions:$a[0]}' \
  | glab api --method POST "/projects/$P/repository/commits" -H 'Content-Type: application/json' --input -

# re-read every file on $SRC: byte-identical to what was sent, else report
for f in "${FILES[@]}"; do k=$(echo "$f" | tr / _)
  glab api "/projects/$P/repository/files/$(jq -rn --arg p "$f" '$p|@uri')/raw?ref=$SRC" | cmp -s - "$D/new/$k" || echo "MISMATCH $f"
done
```

`STOP` = do not commit; report the file and the counts. Append the session's Co-Authored-By trailer to the commit message per the attribution rule.

**Risk — double bump.** If someone bumps the app by hand AFTER this run, the app jumps twice (e.g. 1.42.0). The guard only protects the other order. Say in the report that this run bumped the app, so the team does not do it again.

Mechanics, per affected repo that will get an MR:

1. **Idempotency guard** — read the version (per the table's anchor) on BOTH branches (`/repository/files/<file>/raw?ref=<branch>`). If source-branch version ≠ target-branch version, the bump already happened (e.g. re-run, or a manual bump) → skip the bump, create the MR only.
   - `package.json`: `jq -r .version`
   - `pom.xml`: `sed -n '/<\/parent>/,$p' | grep -m1 -oP '(?<=<version>)[^<]+'`
2. Bump the patch component: `X.Y.Z[-SUFFIX]` → `X.Y.(Z+1)[-SUFFIX]` (keep any `-SNAPSHOT`-style suffix verbatim). Change **only that one line**; diff old vs new before committing — exactly one line may differ, and the trailing newline must survive.
   - **Root `package.json` rows: the root `package-lock.json` moves with it, in the SAME commit** — its top-level `"version"` (line 3) and `packages[""].version` (line 9), both set to NEW. Exactly 1 line differs in `package.json` and exactly 2 in the lock. If the lock is already behind (`LOLD` ≠ OLD — the 2026-11-18 audit found servo, hotel, onboarding, cms and cockpit all drifted, cockpit since 2026-10-09 — fixed that day; callidus-bvs-ui (lock 7.0.0-SNAPSHOT vs 7.0.10-SNAPSHOT) and bpp-document-analysis-dashboard (lock 0.0.10 vs 0.0.16) were drifted too and left for their next bump), sync it to NEW anyway and say so in the report. No lock in the repo (404) → `package.json` only, and say so.
3. Commit it on the **source branch** with the direction's bump message, via the GitLab commits API (update action on the version file; for `package.json` + lock: one commit with both actions, JSON on stdin — the locks are ~1 MB+, too big for `-f content=`) — or via a local clean checkout already on the source branch if one exists (then push plain; report so other checkouts get pulled). Never force-push, never `npm version` / `npm install`.

   Run it once per repo, in its own bash call (`STOP` ends it with `exit`).

   ```bash
   STOP() { echo "STOP — do not commit; report counts" >&2; exit 1; }
   P=${ENC[$repo]}
   glab api "/projects/$P/repository/files/package.json?ref=$SRC" > pkg.meta
   jq -r .content pkg.meta | base64 -d > pkg.json;  cp pkg.json pkg.orig
   sed -i "s/^  \"version\": \"$OLD\",$/  \"version\": \"$NEW\",/" pkg.json
   diff pkg.orig pkg.json; [ "$(diff pkg.orig pkg.json | grep -c '^>')" -eq 1 ] || STOP
   jq -n --rawfile p pkg.json --arg pc "$(jq -r .last_commit_id pkg.meta)" \
     '[{action:"update", file_path:"package.json", content:$p, last_commit_id:$pc}]' > actions.json
   if glab api "/projects/$P/repository/files/package-lock.json?ref=$SRC" > lock.meta 2>/dev/null; then
     jq -r .content lock.meta | base64 -d > lock.json; cp lock.json lock.orig
     LOLD=$(jq -r .version lock.json)
     [ "$LOLD" = "$(jq -r '.packages[""].version' lock.json)" ] || STOP        # lock disagrees with itself → report, no commit
     sed -i "1,/^  \"packages\": {$/ s/^  \"version\": \"$LOLD\",$/  \"version\": \"$NEW\",/" lock.json
     sed -i "/^    \"\": {$/,+2 s/^      \"version\": \"$LOLD\",$/      \"version\": \"$NEW\",/" lock.json
     diff lock.orig lock.json; [ "$(diff lock.orig lock.json | grep -c '^>')" -eq 2 ] || STOP   # lock lines 3 and 9
     jq --rawfile l lock.json --arg lc "$(jq -r .last_commit_id lock.meta)" \
       '. + [{action:"update", file_path:"package-lock.json", content:$l, last_commit_id:$lc}]' actions.json > a.tmp && mv a.tmp actions.json
   else
     echo "no package-lock.json on $SRC: package.json only"                    # say so in the report
   fi
   jq -n --arg b "$SRC" --arg m "$BUMP_MSG" --slurpfile a actions.json '{branch:$b, commit_message:$m, actions:$a[0]}' \
     | glab api --method POST "/projects/$P/repository/commits" -H 'Content-Type: application/json' --input -
   ```
4. **Post-bump check** (every `package.json` row, and `bpp-stella-web` / the app against their lock entries): re-read on `$SRC` — `package.json` `.version`, lock `.version` and lock `packages[""].version` must all equal NEW. Any disagreement → report it as a failure of the bump, never as done.
5. Then create the promotion MR as usual — the bump commit rides in it.

The preview (step 4) must mark which repos will receive a bump so the user confirms both actions with one "go".

### `ui_configs` SQL per stage DB — cockpit, kundenportal, stella (user directives 2026-09-28, 2026-10-02)

`ui_configs` holds one active row per `ui_type` in **each stage's DB**. `ui_type` is the native PG enum `bpp_ui_type`, so the labels are lowercase: `'cockpit'`, `'kundenportal'`, `'stella'`. Each row's `version_number` drives that UI's forced reset or update. Agents have no stage-DB access, so this skill never runs the SQL. It only hands the user the statements.

**Every run prints all three stage DBs** — `development`, `staging` and `main`, whatever the direction — with a statement for each of the three `ui_type`s in each group. The value is the **post-promotion** state of that stage's branch: read `origin/development`, `origin/staging` and `origin/main` **after** step 6 (so this run's bump commits on `$SRC` are included), then give `$TGT` the `$SRC` value the promotion brings. Mark every line:

- **`changed by this promotion`**:
  - on `$TGT`, when its pre-promotion value differs from `$SRC`'s;
  - on `$SRC`, only when this run committed the bump there.
- **`unchanged (no-op if already set)`**: everything else, including the stage that this direction does not touch.

| `ui_type` | Version source (per stage branch) | Value in the SQL | Qualifier |
|---|---|---|---|
| `cockpit` | `brokernet-cockpit-ui` root `package.json` | literal, `-SNAPSHOT` included | run once that stage runs the new build |
| `kundenportal` | `bpp-stella-ui` `projects/bpp-stella-web/package.json` | literal, `-SNAPSHOT` included | run **after** the new web image is live on that stage. **development DB: optional**, "only if a reset is wanted on dev" (dev images are sha-tagged) |
| `stella` | `bpp-stella-ui` `environment.appVersion` (see below), cross-checked against `projects/bpp-stella-app/package.json` | plain `major.minor.patch`, any `-SNAPSHOT` stripped | the store warning below; bumped by this skill on development → staging (go-stella app bump), so `$SRC` and `$TGT` are `changed by this promotion` when it ran |

Statement shape, one per `ui_type` and stage DB. The audit columns follow bpp-backend's `01-seed-ui-configs-*.sql` convention:

```sql
UPDATE ui_configs SET version_number = '<v>', updated_at = now(), updated_by_name = 'release', updated_by_type = 'system' WHERE ui_type = '<type>' AND is_soft_deleted = false;
```

**`stella` needs a prominent warning.** Print it verbatim above the statement: "run only AFTER the build is live in App Store + Play Store; a higher major/minor locks users onto the /update page; a patch-only raise does nothing".

**The `stella` value comes from `environment.appVersion`, not package.json, because the app compares `environment.appVersion`.**
- Read it from every file in `projects/bpp-stella-app/src/environments/` except `environment.local-network.ts`.
- That file is stale at `1.5.0` on purpose: it is an emulator config against `localhost:8080`, left unmaintained per `stella-bump-version-staging-mr`.
- If, on a stage branch, the env files disagree among themselves or with package.json, that stage gets BOTH values and the mismatch warning instead of a statement. Never guess.

```bash
P=${ENC[bpp-stella-ui]}
for br in development staging main; do
  pkg=$(glab api "/projects/$P/repository/files/projects%2Fbpp-stella-app%2Fpackage.json/raw?ref=$br" | jq -r .version)
  env=$(glab api "/projects/$P/repository/tree?path=projects/bpp-stella-app/src/environments&ref=$br&per_page=100" \
    | jq -r '.[].name | select(startswith("environment") and . != "environment.local-network.ts")' \
    | while read -r f; do glab api "/projects/$P/repository/files/projects%2Fbpp-stella-app%2Fsrc%2Fenvironments%2F$f/raw?ref=$br" \
        | grep -oP "appVersion:\s*'\K[^']+"; done | sort -u | paste -sd,)
  echo "$br pkg=$pkg appVersion=$env"   # one appVersion value AND == ${pkg%%-*}, else mismatch warning
done
```

- If an UPDATE reports `UPDATE 0`, the row is missing on that stage. The fix is bpp-backend's `BPP.Backend.NET.Sql/InsertSql/01-seed-ui-configs-<stage>.sql`, which creates only missing rows. Say so in the report.
- Before that stage's DbMigrator has applied the `ui_configs` migration, the table doesn't exist yet. Say so instead of printing SQL that will fail.

## Workflow

### 1. Discover repos

Invoke `bpp-project-index` first, then build the `name → encoded-project-path` map from its manifest.
Every later step keys off `${ENC[$repo]}`.

```bash
MANIFEST=~/.claude/bpp-fleet/manifest.tsv

declare -A ENC
while IFS=$'\t' read -r repo enc; do
  ENC[$repo]="$enc"
done < <(awk -F'\t' '!/^#/ && $6=="active" && $5!~/generated-output|excluded-manual|guides-store/ \
  && ($4=="backend" || $4=="frontend" || $4=="docs" || ($4=="unlisted" && $1 ~ /^bpp-|^brokernet-.*-ui$/)) \
  {print $1 "\t" $3}' "$MANIFEST")

REPOS=("${!ENC[@]}")
echo "${#REPOS[@]} repos — $(grep -m1 '^#generated' "$MANIFEST") $(grep -m1 '^#source' "$MANIFEST")"
[ ${#REPOS[@]} -gt 20 ] || { echo "FAIL — only ${#REPOS[@]} repos; the manifest is truncated or stale" >&2; exit 1; }
```

- **Sanity gate, not decoration:** the fleet is well above 20 repos. A sudden small set means a
  truncated manifest, not a shrinking fleet — abort rather than promote a subset.
- **Check the manifest header.** Older than 24 h, or `#source` says `gitlab=unreachable`? Refresh the
  index before creating MRs, or state it in the preview. A promotion wave built on a stale fleet list
  silently skips a repo that was added since.
- **If the manifest is missing and the index cannot run** (glab down), use the legacy inline discovery
  below and **say so loudly in the preview** — never promote from a silently-truncated set.

<details>
<summary>Fallback — legacy inline discovery (only when the manifest is unavailable)</summary>

Filtered repos in the `lipso/clients/brokernet/` group: `^bpp-.*` and `^brokernet-.*-ui$`; plus the
three always-include extras; then the `bpp/repos.md` cross-check; then the two always-excludes (the
cross-check re-adds them otherwise).

```bash
declare -A ENC

# Filtered repos from the lipso/clients/brokernet/ group
while read -r repo; do
  ENC[$repo]="lipso%2Fclients%2Fbrokernet%2F${repo}"
done < <(glab api "/groups/lipso%2Fclients%2Fbrokernet/projects?per_page=100&simple=true" \
  | jq -r '.[] | select((.path | test("^(bpp-|brokernet-.*-ui$)")) and (.path | IN("bpp-audit-reports") | not)) | .path')

# Always-include extras (filter misses them / subgroup)
ENC[brokernet-document-cms]="lipso%2Fclients%2Fbrokernet%2Fbrokernet-document-cms"
ENC[callidus-bvs-ui]="lipso%2Fclients%2Fbrokernet%2Fcallidus%2Fcallidus-bvs-ui"
ENC[servo-ui]="lipso%2Fclients%2Fbrokernet%2Fservo%2Fservo-ui"

REPOS=("${!ENC[@]}")
```

```bash
glab api "projects/lipso%2Finternal%2Fagentic-coding-knowledge/repository/files/bpp%2Frepos.md/raw?ref=main" > "$WORK/repos.md"
while IFS='|' read -r _ name link _; do
  name=$(echo "$name" | xargs); link=$(echo "$link" | xargs)
  [[ "$link" == https://gitlab.com/* ]] || continue
  path=${link#https://gitlab.com/}
  [ -z "${ENC[$name]:-}" ] && ENC[$name]=$(printf %s "$path" | sed 's#/#%2F#g')
done < <(grep -E '^\|[^|]+\| *https://gitlab.com/' "$WORK/repos.md")
unset 'ENC[bpp-audit-reports]' 'ENC[servo-backend]'
```

</details>

### 2. Probe branches explicitly, then compare (FAIL LOUDLY, but separate "no branch" from "no diffs")

**TRAP — `jq '.commits | length'` cannot detect a missing branch:** on an error body `.commits` is `null`, and in jq `null | length` evaluates to `0`, not null — so a repo whose stage branch doesn't exist silently reads as "no diffs". Probe both branches explicitly FIRST; only then compare.

Repos legitimately have no stage branches (e.g. `bpp-shared` ships via NuGet; `bpp-agent`, `bpp-agent-ui`, `bpp-shared-template` have no `staging`; `bpp-partner-api-guide` has neither `development` nor `staging`). "No `$TGT`/`$SRC` branch" is an expected reported outcome, NOT an abort — but an API error on a repo whose branches BOTH exist IS an abort.

```bash
declare -A AHEAD NDIFFS
declare -a NOBRANCH ERRORS
for repo in "${REPOS[@]}"; do
  enc="${ENC[$repo]}"
  skip=""
  for br in "$SRC" "$TGT"; do
    name=$(glab api "/projects/${enc}/repository/branches/${br}" 2>/dev/null | jq -r '.name // "MISSING"')
    [ "$name" = "MISSING" ] && { NOBRANCH+=("${repo}: no ${br} branch"); skip=1; break; }
  done
  [ -n "$skip" ] && continue
  resp=$(glab api "/projects/${enc}/repository/compare?from=${TGT}&to=${SRC}" 2>/dev/null)
  commits=$(echo "$resp" | jq -r '.commits | length' 2>/dev/null)
  diffs=$(echo "$resp" | jq -r '.diffs | length' 2>/dev/null)
  if [ -z "$commits" ] || [ "$commits" = "null" ]; then
    ERRORS+=("${repo}: compare failed despite both branches existing"); continue
  fi
  AHEAD[$repo]=$commits
  NDIFFS[$repo]=$diffs
done

if [ ${#ERRORS[@]} -gt 0 ]; then
  echo "FAIL — compare errors:" >&2; printf "  %s\n" "${ERRORS[@]}" >&2; exit 1
fi
```

**Gate MR creation on `NDIFFS > 0`, not commit count.** Degenerate promotions exist: commits ahead but ZERO file diffs (merge-commit-only ancestry, content identical — real precedent: callidus-bvs-ui 2 merge commits, empty `.diffs`). Those are reported as "no content diffs", no MR.

### 3. Skip repos with an existing open promotion MR

For repos with diffs, query open MRs (`source_branch=$SRC`, `target_branch=$TGT` — match on branches, NOT on title; older MRs may carry legacy titles like `Development --> Staging`). If one already exists, skip creation — do not create a duplicate. A push to the source branch updates the open MR automatically.

```bash
declare -A EXISTING_MR
for repo in "${REPOS[@]}"; do
  c=${NDIFFS[$repo]:-0}
  [ "$c" -eq 0 ] && continue
  enc="${ENC[$repo]}"
  iid=$(glab api "/projects/${enc}/merge_requests?state=opened&source_branch=${SRC}&target_branch=${TGT}" 2>/dev/null \
    | jq -r '.[0].iid // empty')
  [ -n "$iid" ] && EXISTING_MR[$repo]=$iid
done
```

### 3b. Migration-guide audit pre-check (development → staging only)

Only when `[ "$SRC" = development ]`. Never for staging → main.

Run `bpp-migration-guide-audit` in `report` mode (guides from `bpp-endpoint-migration-guides` `origin/main`, UI state from `origin/development`). Keep its rows (`repo | guide path | target UI | verdict | action`) as `AUDIT_ROWS`: they go into the step-4 preview, and the one "go" covers exactly those rows and nothing else. The `[X]` renames land on `main` of `bpp-endpoint-migration-guides`, not in a backend repo, so they never create or change a promotion MR. If the audit fails, put the error in the preview and carry on. It never blocks the promotion MRs.

### 4. Preview — STOP and wait for "go"

Print four groups: repos that WILL get an MR (diffs, no existing MR), repos SKIPPED for no content diffs (show commit count if > 0 — degenerate), repos SKIPPED because an open promotion MR already exists (show the existing `!iid`), and repos with NO stage branch (expected topology). Then stop and ask the user to confirm. Do NOT create any MR before the user replies "go" (or equivalent).

```
Will create MR for:
  bpp-backend             (3 commits, 12 files)
  bpp-auth                (1 commit, 2 files)
  brokernet-hotel-ui      (2 commits, 5 files)  + patch-version bump 4.0.1 → 4.0.2 (package.json + lock)
  bpp-stella-ui           (9 commits, 40 files) + web bump 1.3.3-SNAPSHOT → 1.3.4-SNAPSHOT
                                                + app bump 1.40.0 → 1.41.0 (16 files)
  ...

Skipping (no content diffs):
  bpp-mail
  callidus-bvs-ui         (2 commits but 0 file diffs — merge-commit-only)
  ...

Skipping (open MR already exists):
  bpp-stella              !35
  ...

No stage branch (expected):
  bpp-shared              (no staging — ships via NuGet)
  ...

Migration-guide audit (dev→staging only; UI MRs target development):
  mark [X]   bpp-backend/__112_2026-10-09_…   (cockpit applied)
  UI MR      bpp-vera-connector/__10_2026-06-10_… → bpp-stella-ui
  report     bpp-auth/__8_2026-10-22_…   (in-flight, cockpit !1268)

After creation, conflicting MRs (new and reused) are back-merged automatically
($TGT into $SRC, step 6b): version-only conflicts pushed directly, others only
when the repo checks are green.

Reply "go" to create MRs.
```

### 4b. Apply the migration-guide audit (development → staging only, after go, before step 5)

Run `bpp-migration-guide-audit` in `apply` mode with the user's go from step 4, passing `AUDIT_ROWS`: it acts only on those previewed rows (re-checked per row, changed rows are skipped and reported). Its UI MRs target the UI's `development`: they are NOT promotion MRs, get no deployment label and no bump.

If the audit fails, report it in step 7 and continue. It never blocks the promotion MRs.

### 5. MR change summary (description) — generate per repo

Every promotion MR gets a SHORT generated description summarizing what the promotion ships. Build it from the compare response already fetched in step 2:

1. **Commits** → group by conventional prefix / ticket key (`BRO-xxxx`) → one bullet per feature/fix theme, not one per commit. Drop pure merge commits and version-bump noise from the bullets. Exception: `bpp-stella-ui` always gets one line on the app version — `go-stella app <OLD> -> <NEW>` or `go-stella app unchanged (<reason>)` — so the reader knows a store release is due.
2. **Files** (`diffs[]`) → categorize: added (`new_file`), removed (`deleted_file`), renamed (`renamed_file`), modified (the rest). Report counts + call out high-signal paths explicitly: **DB migrations** (`Migrations/`), **CI** (`.gitlab-ci.yml`), **config** (`appsettings.*`), **version bumps** (`package.json` / `Directory.Build.props`).
3. **TRAP — the compare payload is TRUNCATED on big promotions**: per-file diff content can be missing hunks and the file list itself can be capped. Treat counts from a truncated payload as a lower bound ("N+ files") and NEVER claim "X was not changed/removed" from compare output — verify via `/repository/files/<path>/raw?ref=` on both branches when it matters.
4. Keep it short — Markdown, ≤ ~15 lines:

```markdown
### Changes
- Added: <feature theme(s)> (BRO-xxxx)
- Updated: <theme(s)>
- Fixed: <theme(s)>
- Removed: <theme(s), if any>

### Files
N added / M modified / K removed — incl. 1 DB migration, CI change, package.json bump
```

Omit empty categories. Pass it via `-f description="$DESC"` on the POST. If the summary was drafted in a file, inline it with `DESC="$(cat file)"` — glab cannot read description-file args from sandboxed /tmp.

### 6. Create MRs

Only for repos with `NDIFFS[$repo] > 0` AND no existing open MR. Declare `declare -A MR_IID` before the loop.

Every MR is created with `remove_source_branch=false`: the source is a stage branch (`development`, `staging`), which must never be deleted by a merge. Without it the MR inherits the project default "delete source branch" (`force_remove_source_branch: true` in the API); GitLab ignores that for a protected branch, but the flag should not be there at all.

**Repos in the bump table first get the patch-version bump** (see "Version bump" section above — guard, bump, commit on `$SRC`, post-bump check; `bpp-stella-ui` on development → staging also the go-stella app minor bump), then the MR:

```bash
for repo in "${REPOS[@]}"; do
  [ "${NDIFFS[$repo]:-0}" -eq 0 ] && continue
  [ -n "${EXISTING_MR[$repo]:-}" ] && continue
  enc="${ENC[$repo]}"
  result=$(glab api --method POST "/projects/${enc}/merge_requests" \
    -f source_branch="$SRC" \
    -f target_branch="$TGT" \
    -f title="$TITLE" \
    -f labels="$LABEL" \
    -f remove_source_branch=false \
    -f description="${DESC[$repo]}" 2>&1)
  iid=$(echo "$result" | jq -r '.iid // empty')
  url=$(echo "$result" | jq -r '.web_url // empty')
  if [ -n "$iid" ]; then
    MR_IID[$repo]=$iid                 # step 6b checks it
    echo "✓ ${repo}!${iid}  ${url}"
  else
    echo "✗ ${repo}  ERROR: ${result}" >&2
  fi
done
```

### 6b. Conflict check and auto-resolve

Runs for every promotion MR of this run: the ones created in step 6 **and** the reused open ones from step 3. Covered by the user's single "go" from step 4 (user decision 2026-11-16), which is why the preview says so. No second confirmation.

**Why conflicts happen in this fleet:** commits that landed on `$TGT` directly (hotfix / `release/*` branches, version bumps) and were never merged back into `$SRC`. Precedents: `brokernet-varias-sign` !89 (pom project version only, resolved by back-merge `cec54ce`, kept `11.0.2`); `brokernet-cockpit-ui` !1336 (staging-only `release/BRO-999-staging` Firmenbuchabfrage dialog vs newer development code).

**1. Get an authoritative status.** `has_conflicts:false` means nothing while `detailed_merge_status` is `checking` / `preparing` / `unchecked`. Poll until it leaves those states, bounded (about 2 min per MR). Wait with `timeout N tail -f /dev/null`, never a `cat /dev/zero` trick:

```bash
declare -A MERGE_STATUS
for repo in "${!EXISTING_MR[@]}"; do MR_IID[$repo]="${EXISTING_MR[$repo]}"; done
for repo in "${!MR_IID[@]}"; do        # MR_IID = created (step 6) + reused (step 3) iids
  enc="${ENC[$repo]}"; iid="${MR_IID[$repo]}"; status=checking; tries=0
  while [ "$tries" -lt 12 ]; do
    status=$(glab api "/projects/${enc}/merge_requests/${iid}" | jq -r '.detailed_merge_status')
    case "$status" in checking|preparing|unchecked|approvals_syncing) ;; *) break ;; esac
    tries=$((tries + 1)); timeout 10 tail -f /dev/null || true
  done
  MERGE_STATUS[$repo]="$status"       # still checking after the bound → report "un-computed", never "clean"
done
```

Equivalent local check (no waiting, works without the MR): `git fetch origin "$SRC" "$TGT" && git merge-tree --write-tree origin/"$TGT" origin/"$SRC"` — exit code 1 plus `CONFLICT` lines means conflicts. Use it to confirm a `conflict` status, or when GitLab stays in `checking`.

**2. Resolve by back-merge, never rebase.** For each MR with `detailed_merge_status=conflict` (or a conflicting `merge-tree`):

- Workspace: a fresh worktree off `origin/$SRC` from the manifest's `local_path` checkout (`cut -f1,7` of the manifest), never the main checkout's working tree. No local checkout → `git clone --filter=blob:none` into the scratchpad.
- `git merge --no-ff origin/"$TGT" -m "Merge branch '$TGT' into '$SRC'"`, then list the conflicts with `git diff --name-only --diff-filter=U`.
- No amend, rebase, reset, stash or force. Stage files explicitly by path (`git add <file>`). Commit trailer per the session's attribution rule.

**Class A — version-anchor-only conflict:** every conflicting hunk is only the version line of a bump-table anchor (`package.json` `.version`, the `pom.xml` project `<version>` after `</parent>`, `Directory.Build.props` `<BppSharedVersion>`). Take the **higher** version (semver compare, e.g. `printf '%s\n' "$VER_SRC" "$VER_TGT" | sort -V | tail -1`; it must stay above `$TGT`'s so the image tag is new), resolve, commit, then verify `git merge-tree --write-tree origin/"$TGT" HEAD` exits 0. Push to `$SRC` directly (user decision 2026-11-16). Precedent: varias-sign !89 → `cec54ce`.

**Class B — any other conflict:** resolve keeping both sides' intent: integrate `$TGT`'s change into `$SRC`'s code; where both changed the same thing, keep `$SRC`'s structure and add `$TGT`'s behaviour (`$SRC` wins genuine ties). Version-anchor lines inside a Class B merge follow the Class A rule. Then run the repo checks, never skipping a test:

| Repo | Checks |
|---|---|
| `brokernet-cockpit-ui` | `npm ci`, `npm run lint`, `npx tsc -p tsconfig.app.json --noEmit`, `npm run unit-test:ci` |
| `bpp-stella-ui` | the check list of `bpp-migration-guide-audit` |
| .NET repos | `dotnet build` + unit tests (`--filter "Category!=Integration&Category!=LocalIntegration"`) |
| other | the repo's lint/build/unit-test commands from its CI file |

Push to `$SRC` **only when every check is green.** Otherwise do not push: leave the worktree, and report the MR, the conflicting files and the failing check. Precedent: cockpit !1336.

**3. Re-check after the push.** Pushing to `$SRC` updates the MR by itself. Re-poll its `detailed_merge_status` (same bound) and report the result: `mergeable`, still `conflict`, or un-computed.

### 7. Report

Final summary: created MRs (with URLs), reused open MRs, skipped repos (no diffs / degenerate / no branch).

Then, **first and printed in full in the terminal**, a **"ui_configs SQL to run on the `$TGT` DB"** block: only the `$TGT` statements marked `changed by this promotion`, each with its timing qualifier (cockpit/kundenportal: after the new image is live on `$TGT`; stella: the store warning), followed by a read-only check the user runs afterwards in the same pgAdmin batch:

```sql
SELECT ui_type, version_number, updated_at FROM ui_configs WHERE is_soft_deleted = false ORDER BY ui_type;
```

Plain SQL only (pgAdmin, no psql meta-commands, no BEGIN/COMMIT — the user wraps it). If nothing changed on `$TGT`, say "no ui_configs change for `$TGT`" instead of an empty block.

**Print it, never point at it.** When the skill runs inside a workflow or subagent, the main session copies this block verbatim into its final chat message. "The SQL is in `<file>`" or a one-line version summary is not enough (2026-11-17: the SQL went only into `promotion-go-result.json` and never reached the terminal). The values are what the MRs carry at creation time; if `$SRC` gets another version commit before the merge (e.g. a hand bump), re-read the version sources at merge time and reprint the block.

Then the full reference **"ui_configs SQL"** block, built per the `ui_configs` section. It always has three groups, `development`, `staging` and `main` in that order, and each group has a line for all three `ui_type`s. Every line carries its marker and qualifier. The statements are handed to the user only, never run. Example: development → staging on 2026-10-02 (cockpit and stella-web bumped by this run):

```
ui_configs SQL (hand to the user, never run):
-- development DB
-- cockpit: changed by this promotion
UPDATE ui_configs SET version_number = '16.0.75-SNAPSHOT', updated_at = now(), updated_by_name = 'release', updated_by_type = 'system' WHERE ui_type = 'cockpit' AND is_soft_deleted = false;
-- kundenportal: changed by this promotion; after the new web image is live; optional, only if a reset is wanted on dev
UPDATE ui_configs SET version_number = '0.1.2-SNAPSHOT', updated_at = now(), updated_by_name = 'release', updated_by_type = 'system' WHERE ui_type = 'kundenportal' AND is_soft_deleted = false;
-- stella: MISMATCH, no statement. package.json 1.33.1 vs environment.appVersion 1.33.0. run only AFTER the build is live in App Store + Play Store; a higher major/minor locks users onto the /update page; a patch-only raise does nothing
-- staging DB
-- cockpit: changed by this promotion
UPDATE ui_configs SET version_number = '16.0.75-SNAPSHOT', updated_at = now(), updated_by_name = 'release', updated_by_type = 'system' WHERE ui_type = 'cockpit' AND is_soft_deleted = false;
-- kundenportal: changed by this promotion; after the new web image is live
UPDATE ui_configs SET version_number = '0.1.2-SNAPSHOT', updated_at = now(), updated_by_name = 'release', updated_by_type = 'system' WHERE ui_type = 'kundenportal' AND is_soft_deleted = false;
-- stella: MISMATCH, no statement. package.json 1.33.1 vs environment.appVersion 1.33.0. run only AFTER the build is live in App Store + Play Store; a higher major/minor locks users onto the /update page; a patch-only raise does nothing
-- main DB
-- cockpit: unchanged (no-op if already set)
UPDATE ui_configs SET version_number = '16.0.73-SNAPSHOT', updated_at = now(), updated_by_name = 'release', updated_by_type = 'system' WHERE ui_type = 'cockpit' AND is_soft_deleted = false;
-- kundenportal: unchanged (no-op if already set); after the new web image is live
UPDATE ui_configs SET version_number = '0.1.0', updated_at = now(), updated_by_name = 'release', updated_by_type = 'system' WHERE ui_type = 'kundenportal' AND is_soft_deleted = false;
-- stella: unchanged (no-op if already set). run only AFTER the build is live in App Store + Play Store; a higher major/minor locks users onto the /update page; a patch-only raise does nothing
UPDATE ui_configs SET version_number = '1.33.0', updated_at = now(), updated_by_name = 'release', updated_by_type = 'system' WHERE ui_type = 'stella' AND is_soft_deleted = false;
```

For development → staging, add a **"Migration-guide audit"** section of its own: guides marked `[X]` (with the commit on `bpp-endpoint-migration-guides` `main`), UI MRs opened (URLs, Draft or not), existing MRs reused, `in-flight` / `unclear` rows, and any audit error. Keep it separate from the promotion MR list.

Note: `detailed_merge_status` stays `checking` for a while after bulk creation and `has_conflicts:false` is NOT authoritative while checking — report mergeability as un-computed rather than clean.

Add a **"Conflicts (step 6b)"** section: per MR its final `detailed_merge_status`; for each back-merge the class (A/B), the merge commit pushed to `$SRC` and the version kept; for each unpushed Class B the MR, conflicting files, failing check and worktree path.

The report's last line is always the group-wide list of open MRs for this direction:

```bash
echo "Open $TITLE MRs: https://gitlab.com/groups/lipso/clients/brokernet/-/merge_requests/?sort=created_date&state=opened&label_name%5B%5D=${LABEL}&first_page_size=100"
```

## Common mistakes

- **Creating MRs without diff check** → GitLab returns "no commits between branches"; always compare first.
- **Gating on commit count instead of `.diffs | length`** → degenerate merge-commit-only promotions create empty MRs.
- **Trusting `jq '.commits | length'` for missing-branch detection** → `null | length` is `0` in jq; a missing branch silently reads as "no diffs". Probe branches explicitly.
- **Writing `select(.path | test(...) and .path != "x")`** → inside `select(.path | ...)` the pipe rebinds `.` to the string, so the second `.path` fails with `Cannot index string with string "path"` and the whole listing aborts. Each field access needs its own parenthesised pipe: `select((.path | test(...)) and (.path | IN("a","b") | not))`.
- **Wrong label for the direction** → `staging-deployment` vs `main-deployment`; ops dashboards filter on these. staging→main is NOT `prod-deployment` (retired).
- **Wrong title casing or arrow** → exactly `Development -> Staging` / `Staging -> Main` (space, single `->`, space).
- **Matching existing MRs by title** → legacy MRs use `-->`; match on source/target branch only.
- **Concluding "X isn't in this promotion" from compare output** → the compare diff is truncated; read the raw file on both branches.
- **Silent skip on an API error** → "no stage branch" is an expected reported outcome; a compare error with both branches present is an abort.
- **Skipping preview** → never bulk-write across 13+ repos without explicit user confirmation.
- **Omitting the change-summary description** → every created MR carries the short added/updated/fixed/removed summary; never an empty description.
- **Adding assignee / reviewer** → defaults only; only override if user explicitly asks.
- **Forgetting the patch-version bump** → the nine repos in the bump table (six UIs + stella-web + document-cms + varias-sign) need the patch bump committed on the source branch BEFORE the MR; backends don't. Missing it on document-cms / varias-sign does not fail the MR — it fails the **target** pipeline with `<stage> with tag <version> already exists!` and silently skips deploy.
- **Bumping the spring-boot parent in `brokernet-varias-sign/pom.xml`** → the first `<version>` in the file is the parent; the project version is the first one after `</parent>`.
- **Leaving the go-stella app un-bumped on development → staging** → 2026-11-17 (!512) shipped app 1.40.0 on both branches and the app bump came by hand a day later (`ebf31047`). When app/common code changed and the guard says the versions are equal, this skill does the minor bump itself (see "go-stella app bump"); the preview says which.
- **Bumping the go-stella app partially or with a global replace** → the app version lives in 16 files across Gradle / Xcode / npm / Angular envs, not one `package.json`. Use nangert's anchored seds ([stella-bump-version-staging-mr](https://gitlab.com/lipso/internal/agentic-coding-knowledge/-/blob/main/personal-workflows/nangert/skills/stella-bump-version-staging-mr/SKILL.md)): 16 files, 21/21 lines, the 2 `1.0.16` extension lines and `environment.local-network.ts` untouched. Never `bpp-stella-common`, never the root `0.0.0`.
- **Patch-bumping the app, or bumping it on staging → main** → app releases are MINOR on development → staging; patch is for `main` hotfixes only, and staging → main gets no app bump.
- **Bumping the app after a manual bump already landed, or not telling the team** → the guard (app `$SRC` ≠ `$TGT`) catches the first; a manual bump AFTER this run's bump still double-bumps, so the report says the app was bumped.
- **Bumping only the root `package.json`, not its `package-lock.json`** → the 2026-11-17 run did this for servo, hotel, onboarding, cms and cockpit; the locks drifted (cockpit lock stuck at 16.0.77 since 2026-10-09) and had to be fixed by hand on 2026-11-18. `npm ci` tolerates it, but the lock lies. Lock `.version` + `packages[""].version` go in the same commit, then the post-bump check.
- **Forgetting the `bpp-stella-web` lock entry, or bumping it with `npm version -w`** → either the lock and package.json disagree, or ~90 unrelated lock lines change. Use the anchored `sed`; exactly two lines may differ.
- **Leaving the `ui_configs` SQL in a file or a workflow result** → the user never sees it in the terminal. Print the `$TGT` block verbatim in the final chat message, every time.
- **Promoting a version change without handing over the `ui_configs` SQL** → the stage DB keeps the old version and the forced reset never fires for that release (cockpit, kundenportal). Always print all three stage DBs × all three `ui_type`s with their markers, also when this run bumped nothing.
- **Taking the `stella` value from package.json, or printing it without the store warning** → the app compares `environment.appVersion`, and a premature major/minor raise locks every user onto `/update` with nothing to install. On a package.json/appVersion mismatch, print both values and no statement.
- **Reporting an MR as clean from `has_conflicts:false` while `checking`** → poll `detailed_merge_status` (step 6b) or run `git merge-tree`; reused MRs need the check too.
- **Resolving a promotion conflict by rebasing or merging `$SRC` into `$TGT`** → always back-merge `origin/$TGT` into `$SRC` in a worktree; the MR picks it up.
- **Taking the lower version in a Class A conflict** → the image tag already exists on `$TGT` and deploy is skipped; take the higher one.
- **Double-bumping on re-run** → always apply the idempotency guard (source vs target version differ = already bumped).
- **Missing servo-ui / callidus-bvs-ui** → both live in subgroups; a group listing without `include_subgroups=true` never returns them (verified 2026-09-14: 57 projects, zero of them). They reach this skill as ordinary `bpp-project-index` manifest rows with subgroup-encoded `enc` values — never rebuild an encoded path from the repo name.
- **Rebuilding the repo set here instead of reading the manifest** → the name filter + extras drift from `bpp/repos.md` in both directions (repos in the list the filter misses, repos in the group the list omits). `bpp-project-index` does the union on every refresh — read it. If the manifest is stale or `#source` says `gitlab=unreachable`, flag it in the preview instead of silently proceeding.

## Red flags — STOP

- About to call POST `/merge_requests` before showing preview → STOP, show preview first.
- Compare API errored on a repo whose branches both exist → do NOT silently skip; abort with error.
- About to label a staging→main MR `staging-deployment` (or vice versa) → STOP, check the direction table.
- The migration-guide audit opened a second MR for a guide that already had an open UI MR → STOP; report both `!iid`s to the user and fix the dedupe before the next run.
- About to push a Class B back-merge with a red, skipped or un-run check → STOP; do not push, report MR + files + failing check.
- About to resolve a conflict in the main checkout's working tree, or with rebase / reset / force → STOP; worktree + merge only.
- The migration-guide audit is running for staging → main → STOP; it belongs to development → staging only.
- The go-stella app bump touches ≠ 16 files, ≠ 21 lines, a `1.0.16` line, `environment.local-network.ts` or the root `0.0.0` → STOP; do not commit, report the counts (layout drift means nangert's list needs re-checking).
- The app's 16 anchors disagree on `$SRC` before the bump (precheck) → STOP; report every value, never pick one.
- After a bump, `package.json` and its lock (`.version`, `packages[""].version`, or the workspace entry) disagree on `$SRC` → STOP; the bump is not done, report it.
- Considering creating an MR for a repo the manifest filter did not return → STOP, exclude it. Fix the classification in `bpp/repos.md` via `bpp-project-index`, never by special-casing a repo here.
