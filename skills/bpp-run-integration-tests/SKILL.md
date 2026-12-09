---
name: bpp-run-integration-tests
description: Use when user wants to run end-to-end / integration tests in a BPP .NET repo and auto-heal failures — phrases like "run integration tests", "run e2e tests", "are integration tests green", "fix failing integration tests", "check integration tests". Discovers test projects, starts the local stack via bpp-start-local-stack, runs `dotnet test --filter "Category=Integration|Category=LocalIntegration"`, and on failure investigates recent commits in cwd + bpp-shared before stopping for user input. Always skips bpp-document-analysis (aka bpp-doci) entirely (no unit, no e2e). Never runs bpp-vera-connector e2e locally; hands off to bpp-vera-prod-read-e2e.
---

# bpp-run-integration-tests

## Overview

Auto-discovers integration tests in a BPP .NET repo (NUnit + WebApplicationFactory pattern), ensures the local stack is up, runs them, and on failure surfaces likely culprit commits before stopping. **Never auto-commits.** **Stops at hard limits to prevent runaway loops.**

## When to Use

- "run integration tests", "run e2e tests", "run integration suite"
- "are integration tests green", "check integration tests"
- "integration tests are failing — fix them"

## Excluded repos (standing user directive, non-negotiable)

**ALWAYS skip `bpp-document-analysis` (aka "bpp-doci") — no unit tests, no integration/e2e tests**, whether cwd is that repo or a fleet-wide sweep includes it. `bpp-agent` is a normal repo since 2026-11-20 (its merge train is merged; user lifted the exclusion): unit and integration tests run like everywhere else, its IntegrationTests use the local `bpp` DB. Resolve repo names/paths via the `bpp-project-index` skill. If cwd IS that repo, report the standing exclusion and stop instead of running anything. In fleet summaries, list it as `SKIPPED (excluded by user directive)` — never as green or missing.

**`bpp-vera-connector`: never run its e2e suites here.** There is no non-prod VERA, so its e2e suites only run
against VERA **prod**, read-only, and only through `bpp-vera-prod-read-e2e` (main checkout, write-access preflight, a
go per run). The full VERA e2e run is started by hand on dev after the merge (today by apittrich). A worktree run would also overwrite the
local VERA creds rows (`GlobalTestSetup` seeds them). If cwd IS that repo, say so, name `bpp-vera-prod-read-e2e`, and
stop; an MR there is ready with green build, unit tests (0 failed, 0 skipped) and pipeline. In fleet sweeps list it
as `SKIPPED (VERA e2e: prod read-only, bpp-vera-prod-read-e2e)`. Category filters do not keep its prod tests out, so
do not try to run "only the safe ones" here either.

## Conventions Discovered

Both `bpp-backend` and `bpp-vera-connector` follow the same pattern (VERA is not run here, see above):
- NUnit 4.x + `Microsoft.AspNetCore.Mvc.Testing`
- Base class marked `[Category("Integration")]` → all subclasses inherit
- `[SetUpFixture] GlobalTestSetup` performs health-probe + JWT login + DB guard
- `bpp-backend` e2e suites are stage-aware — same `[Category("Integration")]`, env-driven via `ASPNETCORE_ENVIRONMENT` (`local-integration` locally, `{branch}-integration` in CI)
- `[Explicit]` is opt-in, but **a category filter counts as opting in**. An `[Explicit]` fixture that also carries `Integration`/`LocalIntegration` RUNS under the Step 4 filter (verified 2026-11-09). An `[Explicit]` fixture with no category (e.g. the ARAG live probes) stays out.

Other BPP .NET repos likely follow the same pattern. Run discovery to confirm.

## Steps

### 1. Discover integration test projects

```bash
# Find candidate test csproj files under cwd
find . -name "*.csproj" \( -path "*Tests*" -o -path "*IntegrationTests*" \) -not -path "*/bin/*" -not -path "*/obj/*"

# Confirm which contain integration tests
grep -rlnE 'Category\("(Local)?Integration"|Category\((E2eTestCategories|IntegrationTestCategories)\.' --include="*.cs" <test-project-dir>
```

Build the working set: csproj files whose source contains an integration category. CAUTION: most suites tag via a CONSTANT, not a literal, and **there are TWO constant classes** — a grep for only one of them silently classifies whole repos as "no e2e tests".

- **`E2eTestCategories` is the majority and the one bpp-backend uses** — measured 2026-09-18 across the fleet: 959 uses vs 219. All 8 bpp-backend module suites (Backoffice/Contract/Customer/GoUser/News/Products/Rahmenvereinbarung/Tenant) tag `[Category(E2eTestCategories.Integration)]`, as do bpp-auth, bpp-chat, bpp-push, bpp-stella, bpp-file, bpp-cheggnet-connector, bpp-arag-connector, bpp-external-mail-connector and bpp-id-austria-connector. Grepping only `IntegrationTestCategories\.` would have reported **no e2e tests in nine repos plus all of bpp-backend** (proven blind spot 2026-09-18; the earlier 2026-07-13 blind spot was the same bug against the literal).
- **`IntegrationTestCategories`** no longer appears on any local repo's `origin/development` (bpp-vera-connector included); keep it in the grep anyway — it costs nothing and still covers older branches.

Note `BPP.Backend.NET.IntegrationTesting.Shared/E2eTestCategories.cs` declares only `Integration` — its own doc says `LocalIntegration` is gone fleet-wide there. Other repos still carry `LocalIntegration`, so the OR-filter below stays required.

The `--filter "Category=Integration"` at run time works with either constant (it matches the resolved value); this is a DISCOVERY-phase trap only.

### 2. Repo-specific prereq checks

- **bpp-vera-connector**: not run by this skill (see "Excluded repos"); hand off to `bpp-vera-prod-read-e2e`.
- **bpp-backend**: confirm `appsettings.local.json` exists for the App project.

#### Migration pre-check (ALL repos, do this before any suite)

The local DB must be at `origin/development`'s bpp-shared migrations. A stale schema turns the whole
suite red for the wrong reason and reads exactly like a mass regression.

```bash
git -C ~/Entwicklung/bpp/bpp-shared fetch -q origin development
# what the code expects
git -C ~/Entwicklung/bpp/bpp-shared ls-tree --name-only -r origin/development \
  BPP.Shared.NET/BPP.Shared.NET.DbMigrator/Migrations/ \
  | grep -oE '[0-9]{14}_[A-Za-z0-9_]+(?=\.cs$)' -P | grep -v '\.Designer$' | sort -u
# what the DB has
# NOTE: the columns are snake_case (migration_id), NOT EF's default "MigrationId" — the
# quoted-PascalCase form errors here. The TABLE name stays quoted PascalCase.
PGPASSWORD=admin psql -h localhost -p 5432 -U admin -d bpp -tAc \
  'SELECT migration_id FROM "__EFMigrationsHistory" ORDER BY migration_id;'
```

Diff the two, **report the pending list, then apply** via the repo's DbMigrator (or `dotnet ef database
update`) and re-check that the pending list is empty.

**STOP and ask instead of applying** when: a pending migration **drops** a column/table/constraint (the
local DB holds real prod-shaped e2e data); the **DB is ahead of the code** (a `MigrationId` exists that
the branch no longer has — the DB was built from another branch); or `dotnet ef` reports designer/snapshot
drift. **Never scaffold, edit or delete a migration here — this check only applies existing ones.**

Traps: never probe with `--no-build` (stale assembly → phantom drift); a new PG enum label cannot be used
in the same migration that adds it (`55P04`); bpp-shared's DbMigrator `appsettings.json` in the main
checkout carries uncommitted user edits — the migrator may read it, but never print, diff, stage or
commit it.

### 3. Start local stack

Invoke `bpp-start-local-stack` skill (it verifies via status afterward). If any service is DOWN, **stop** — report and ask user.

### Worktree runs — copy gitignored test config first

If you are running the suite from a **git worktree** (not the main checkout), copy the repo's gitignored local test-config from the main checkout into the worktree **before** running. A worktree materializes **tracked files only**, so gitignored local config never travels — missing it fails the whole suite in `OneTimeSetUp` and looks exactly like a regression while the same suite is green in the main checkout.

| Repo | Gitignored file to copy from the main checkout | Missing-file failure signature (ENV, not regression) |
|---|---|---|
| bpp-stella | `BPP.Stella.NET/BPP.Stella.NET.API.Tests/**/CustomerPersonE2E/firebase-e2e.local.json` (Firebase e2e creds) | all firebase e2e (117) fail with `FileNotFoundException` in `OneTimeSetUp` |
| bpp-file | `BPP.File.NET/BPP.File.NET.API/appsettings.local.json` — TRACKED with empty secrets like the other BPP repos (fill the MinIO passwords locally, never commit them; checked 2026-12-09) | `OneTimeSetUp` `MinIO-Passwort fehlt` + mass file-download 500s (e.g. 10 passed / 65 failed — reads like a regression, is env) |

Other repos may have their own gitignored test-config. **Discovery hint:** if `OneTimeSetUp` fails on a missing file/credential that DOES exist in the main checkout, it's this trap.

- Copy ONLY the needed test-config file(s) — never bulk-copy gitignored files wholesale, and never copy credentials into any tracked/committed path.
- The copies stay gitignored → never staged, never committed; removing the worktree cleans them up.
- Do NOT "solve" this by abandoning the worktree to run in the main checkout — the main checkout stays put (separate rule); copy the config into the worktree instead.

### 4. Run tests

For each discovered project:

```bash
dotnet test <project>.csproj --filter "Category=Integration|Category=LocalIntegration" --logger "console;verbosity=normal" --nologo
```

**Both categories, always.** The fleet tags e2e as `[Category(E2eTestCategories.Integration)]`; `E2eTestCategories` declares no `LocalIntegration` — its own doc says the split "was never technical, only a second label for the same 'needs a running stack' tests". The OR-filter costs nothing and covers any repo or branch that still carries a `LocalIntegration` tag. **Zero-match guard:** if a discovered project reports "No test matches the given testcase filter", that is a filter problem, not "repo has no e2e" — grep `(E2eTestCategories|IntegrationTestCategories)\.` in the project and fix the filter before classifying.

Capture: pass/fail counts, names of failed tests, full stack traces.

`[Explicit]` fixtures **with** an integration category run under this filter. As of 2026-11-09 there are two, so expect them in the results:
- bpp-backend `JsReportIntegrationTestBase`, which renders real PDFs against jsreport.dev and needs the `SeedSql/04` template links in the local DB.
- bpp-shared `BppContextWishesAndNeedsAnalysisDeleteTests`, which runs raw SQL against local PG.

Classify a red one there as opt-in/env first, not as a regression. Re-check the list with:
`grep -rlE '^\s*\[Explicit' --include=*.cs | xargs grep -lE 'Category\(("(Local)?Integration"|E2eTestCategories\.(Local)?Integration\))'`. A bare `E2eTestCategories\.` would also match the `AragLive`/`AragLiveBinding` fixtures, which the Step 4 filter never selects.
Explicit fixtures **without** a category never run. Don't add `--filter Explicit` or similar to force them.

**When a repo has many e2e suites, run one project at a time and space them ≥60s apart — never run them all at once.** Each module's `[SetUpFixture] GlobalTestSetup` logs in several personas at boot; running suites concurrently (`dotnet test <sln> --filter Category=Integration`) or back-to-back bursts those logins past **bpp-auth's** rate limit. bpp-auth login has **no retry**, so a whole suite dies in `OneTimeSetUp` with `bpp-auth login fehlgeschlagen (429)` and reports e.g. `Failed: 345, Passed: 0` in ~4s — looks like a mass regression but is pure throttling. Drive it with a spaced loop, e.g.:

```bash
for proj in <projects-with-integration-tests>; do
  dotnet test "$proj" --filter "Category=Integration|Category=LocalIntegration" --nologo
  sleep 60   # let bpp-auth's login rate-limit window reset before the next suite
done
```

### 5. On failure — investigate, do NOT auto-fix blindly

For each failed test:

1. Identify the source file containing the test + the production code under test (resolve via test class name → namespace → likely file path).
2. Recent-commits hunt:
   ```bash
   git -C <cwd-repo> log --since="48 hours ago" --oneline --name-only
   git -C ~/Entwicklung/bpp/bpp-shared log --since="48 hours ago" --oneline --name-only
   ```
3. Cross-reference touched files vs. failing tests.
4. Classify failure:
   - **Likely production regression** (recent commit in cwd or bpp-shared touches relevant files) → **STOP**, report commit SHAs + message + which test(s) they likely broke. Ask user how to proceed. Do NOT modify test logic to "make it green".
   - **Likely test drift** (no relevant recent commits; assertion mismatch looks like contract update) → propose a minimal test-side fix and ask user before applying.
   - **Environment / flake** (timeout, connection refused, port-in-use; or a whole suite failing in `OneTimeSetUp` with `bpp-auth login fehlgeschlagen (429)` — that's the login-throttle from running suites un-spaced, see Step 4; or a worktree suite failing `OneTimeSetUp` on missing gitignored config — `FileNotFoundException` / `MinIO-Passwort fehlt` — see Worktree runs) → re-run that suite in isolation, ≥60s after the previous one; for the worktree trap, copy the missing config from the main checkout first. If still failing, STOP and report.
   - **Unknown** → STOP, report full output, ask user.

### 6. Re-run loop — hard cap

- Maximum **3** total runs per session (initial + 2 retries).
- Only re-run if a fix was applied or it was a flake.
- If still red after cap → STOP, summarize all attempts, ask user.

### 7. Never auto-commit

Leave any test edits unstaged for the user to review.

## Quick Reference

| Step | Command |
|---|---|
| Discover | `grep -rlnE 'Category\("(Local)?Integration"|Category\((E2eTestCategories|IntegrationTestCategories)\.' --include="*.cs"` — BOTH constant names |
| Migrations | diff `origin/development` migrations vs `__EFMigrationsHistory`, apply pending, re-check empty |
| Start stack | invoke `bpp-start-local-stack` skill |
| Run | `dotnet test X.csproj --filter "Category=Integration|Category=LocalIntegration"` |
| Recent commits (cwd) | `git log --since="48 hours ago" --oneline --name-only` |
| Recent commits (shared) | `git -C ~/Entwicklung/bpp/bpp-shared log --since="48 hours ago" --oneline --name-only` |

## Stop Conditions (non-negotiable)

- Local stack failed to come up.
- Local DB is behind on migrations and a pending one is destructive, or the DB is ahead of the code → STOP, ask.
- A failed test maps to a recent commit in cwd or bpp-shared → STOP, do not edit tests.
- About to run a `bpp-vera-connector` integration or e2e suite (any filter, any checkout) → STOP; hand off to `bpp-vera-prod-read-e2e`.
- 3 runs exhausted.
- Failure reason unclear.

## Common Mistakes

- **Running anything in bpp-document-analysis (bpp-doci)** → standing user exclusion, unit AND e2e. Skip + report, never run.
- **Running the suite against a stale schema** → every suite goes red for the wrong reason and looks like a mass regression. Run the migration pre-check first.
- **Auto-fixing tests to make them green** when production regressed → masks the real bug. Always classify the failure first.
- **Forcing `[Explicit]` tests to run** — they are opt-in for a reason.
- **Believing `[Explicit]` keeps a test out of a category run.** It doesn't, if the fixture has the category: see Step 4. Read the fixture's attributes before calling its red a regression.
- **Looping indefinitely** — respect the 3-run cap.
- **Committing fixes silently** — never. Leave changes for user review.
- **Grepping only the literal `Category("Integration")`, or only ONE constant class** → misses suites tagged via a constant. There are two: `E2eTestCategories` (the majority, 959 uses — all 8 bpp-backend module suites plus nine connector/service repos) and `IntegrationTestCategories` (219). Matching only the latter classified nine repos and all of bpp-backend as unit-only in a 2026-09-18 sweep. Always match both names.
- **Filtering only `Category=Integration` at run time** → a repo or branch that still tags `LocalIntegration` prints "No test matches" and false-greens with zero tests executed. Always use the OR-filter and treat any zero-match as a filter bug.
- **Running every e2e suite at once / back-to-back** (`dotnet test <sln>`) → bursts bpp-auth logins → mass `OneTimeSetUp` 429s that look like a regression but aren't. Space suites ≥60s (see Step 4).
- **Treating a worktree suite's missing-gitignored-config `OneTimeSetUp` failures as a regression** → gitignored local test-config does not travel into a worktree (tracked files only); copy it from the main checkout first (see Worktree runs). Signatures: stella `FileNotFoundException` (firebase-e2e.local.json), file `MinIO-Passwort fehlt` (appsettings.local.json).
