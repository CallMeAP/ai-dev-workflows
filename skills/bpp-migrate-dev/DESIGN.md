# bpp-migrate-dev — design (2026-12-01)

Applies the EF migrations that are on bpp-shared `origin/development` but not yet in the dev bpp DB:
review gate → safety pre-checks → local test → dev apply → force shared release (container restart, fresh EF cache).

Precedence: USER-DECISIONS.md > DECISIONS.md > this file.
Key user decisions: auto-apply to dev when everything is green (no per-run go), ping only on ABORT;
local test runs on the real local `bpp` DB with a Down/Up round trip; release-staging lib is called, never edited.

Status: built and tested offline (`tests/run.sh`); read-only dry runs against real dev, see DECISIONS.md 27, 28
and the round-2 entries. Facts marked (verified) come from read-only probes on 2026-12-01.

## 1. Paths and names

| Name | Value |
|---|---|
| Skill dir | `~/.claude/skills/bpp-migrate-dev` |
| RS lib | `~/.claude/skills/bpp-release-staging/lib` (called, not copied) |
| State dir | `~/.claude/state/bpp-migrate-dev`: `last-reviewed-sha`, `acked-commits`, `release-pending`, `runs.log`, `lock.d/`, `lock.guard`, `run/<id>/`, `wt-<sha8>/` |
| Repo | `~/Entwicklung/bpp/bpp-shared` (only `git fetch` + `git worktree add/remove`; working tree never touched) |
| Worktree | `<state dir>/wt-<sha8>` detached at S |
| S | `origin/development` sha after fetch; the run migrates exactly S |
| Migration ids | files `Migrations/[0-9]{14}_*.cs` minus `.Designer.cs`; `WishesAndNeedsSeedSqlUtil.cs` and the snapshot are excluded by the regex (verified) |
| History query | `COPY (SELECT migration_id FROM "__EFMigrationsHistory" ORDER BY 1) TO STDOUT` (verified on dev; never `"MigrationId"`) |

## 2. Steps in order (as built)

Every step is a function in `lib/`; each prints `OK|INFO|WARN|ABORT-*|NEXT` lines (section 4).
Steps 2-4 collect their ABORT lines and the run stops once after them (`abort_gate`), so the user sees every
ABORT in one pass. The exit code is the first collected one's. Other ABORTs stop at once (`die`); an ABORT
collected before keeps its exit code.

0. **preflight** (`step_preflight`, steps-pre.sh)
   - Own lock `<state>/lock.d` (mkdir + owner file with run id and heartbeat). Taking and stale takeover run
     under `flock` on `<state>/lock.guard`, so two runs cannot both take over a stale lock. Fresh lock → ABORT-BUSY.
   - bpp-release-staging lock `~/.claude/state/bpp-release/lock` younger than 3 h → ABORT-BUSY (read only).
   - Tools `git glab psql jq dotnet timeout flock`, `glab auth status`, RS lib files, repo, dev reachable (`run-stage-sql.sh --readonly development --check`) → else ABORT-ENV.
1. **fetch** (`step_fetch`): `git fetch origin development`; S; `git worktree add --detach <state>/wt-<sha8> S`.
2. **pending** (`step_pending`): repo ids at S, dev history; dev minus repo → ABORT-DEV-AHEAD (collected, exit 13);
   pending = repo minus dev.
3. **review gate** (`step_review`)
   - Base B = `--since` or `last-reviewed-sha`; none → ABORT-NO-BASELINE with a suggested sha (stops; the user gives `--since`).
     B must be an ancestor of S.
   - Commits checked: `B..S`, every commit of each pending `.cs`/`.Designer.cs`, snapshot commits since the commit
     that added dev's newest applied migration.
   - A commit passes when author AND committer email are the user's; else through its merged MR into development
     (sha→MR map from `merge_commit_sha`, `squash_commit_sha`, `/merge_requests/:iid/commits`; per-commit lookup as
     second try). The MR passes when its author is `apittrich` (also when a colleague merged or squashed it),
     or it was merged by `apittrich`, or approved by `apittrich` (`approved_by[]`, never `.approved`; when
     `reset_approvals_on_push` is false the approval must be newer than the newest MR version).
   - Else `--ack <sha>` / `--ack !<iid>`, or a persisted ack in `acked-commits` (`OK review <sha8> acked earlier`).
   - Else ABORT-REVIEW (collected, exit 10).
4. **pre-checks** (`step_prechecks`, prechecks.sh, catalogue in section 3), then `check_ef_tool`
   (dotnet-ef major ≥ the migrator's EF Design major; else ABORT-ENV with `! dotnet tool update -g dotnet-ef --version <ver>`
   for the user to run; the skill never installs tools). All collected; then `abort_gate`.
5. **probe** (`step_probe`, steps-local.sh): `dotnet build` of the migrator csproj in the worktree; then the localhost
   check of every `appsettings*.json` under the migrator dir (bin copies included) against the local stack DB
   (ABORT-ENV); only then `dotnet ef migrations add Probe<ts>` (it runs migrator code). Up and Down must be empty,
   else ABORT-PROBE. Files deleted by hand, snapshot restored, never `migrations remove`. Build and probe logs and
   failure tails go through `redact_local`.
6. **local test** (`step_localtest`, skipped with `check --no-local`): on the real local `bpp`. WARN LOCAL-WRITE,
   WARN LOCAL-DRIFT. Up (`RS/migrate-stage.sh local --shared-dir <wt>`), Down to P (newest id before the oldest
   pending) with `dotnet ef database update P`, the local connection handed over in `ConnectionStrings__DefaultConnection`
   in the env (never on argv), Up again; history checked after each. Failure → ABORT-LOCALTEST, exit 12.
7. **apply** (`step_apply`, steps-dev.sh, `run` only): lock and release lock re-checked, `pg_stat_activity`
   (transaction older than 60 s → ABORT-BUSY), dev history re-read (→ ABORT-DRIFT), then the one dev write
   `RS/migrate-stage.sh development --shared-dir <wt>` under `timeout` (→ ABORT-APPLY, exit 16).
8. **verify** (`step_verify`): dev history = before ∪ pending exactly, else ABORT-VERIFY, exit 17.
9. **state + hand-off** (`step_state`, `step_handoff`): `last-reviewed-sha` = S, acked commits appended to
   `acked-commits` (sha, key, S, run), `release-pending` when applied; `NEXT bpp-bump-shared-version <version> (reason)` when the newest published BPP.Shared.NET package (newest `created_at`) has S or a descendant of S on origin/development as its `+<sha>` and some consumer pin lacks it, else `NEXT bpp-force-shared-release (reason)`.
   The EXIT trap removes the own worktree and releases the own lock.

## 3. Pre-check catalogue (step 4)

Source per pending id: `git show S:<Migrations>/<id>.cs` (Up and Down split by `protected override void Up` / `Down`). Ack key = `<id>:<CHECK>`.
Data reads go through `RS/run-stage-sql.sh --readonly development --query`.

| CHECK | Detection | Level |
|---|---|---|
| DROP-TABLE | `migrationBuilder.DropTable(` in Up | ABORT |
| DROP-COLUMN | `.DropColumn(` in Up | ABORT |
| RENAME | `.RenameColumn(` / `.RenameTable(` in Up | ABORT |
| PIN | for DROP/RENAME ids: commit C that added the migration; for every consumer (same discovery as bpp-bump-shared-version) the latest development pipeline must have a green deploy job, and the `+<sha>` pin in `BppSharedVersion` at that pipeline's sha must contain C; a consumer without a deploy job is checked on its development pin (INFO) | ABORT (separate ack) |
| NOT-NULL | `.AlterColumn<` with `nullable: false` and `oldNullable: true` → read-only `SELECT count(*) FROM <schema>.<table> WHERE <col> IS NULL`; >0 | ABORT (0 → OK) |
| ADD-NOT-NULL | `.AddColumn<` with `nullable: false` and no `defaultValue`/`defaultValueSql` | WARN |
| ALTER-TYPE | `.AlterColumn<` with a different `type:` than `oldType:` | WARN (+ row estimate) |
| SQL-DESTROY | per Up `.Sql(` statement, case-insensitive: the DROP pattern below or `TRUNCATE`; or `DELETE\s+FROM` with no `WHERE` anywhere in the same statement. `DROP INDEX` / `DROP CONSTRAINT` / `DROP DEFAULT` do not match | ABORT |
| SQL-CHANGE | `.Sql(` text matches `UPDATE` / `DELETE … WHERE` / `ALTER TYPE` / `ALTER TABLE` | WARN |
| ADD-VALUE | `ADD VALUE` in a `.Sql(` call without `suppressTransaction: true` → ABORT when the label is used later in the SAME migration (55P04; EF Core 10 runs one transaction per migration, DECISIONS 15), else WARN | ABORT/WARN |
| CONCURRENTLY | `CONCURRENTLY` in `.Sql(` without `suppressTransaction: true` (fails in a transaction, 25001) | ABORT |
| NO-DOWN | Down body empty or missing | WARN (round trip skips it) |
| DOWN-RAISES | `RAISE EXCEPTION` in Down | WARN |
| OUT-OF-ORDER | pending id < max(dev history) | WARN |
| SNAPSHOT | `git diff B..S` of the snapshot: names in removed `HasColumnName("x")` / `ToTable("x")` lines that are not in an added line of the same diff and not the `name: "x"` of a pending Up `DropColumn/RenameColumn/DropTable/RenameTable`. Runs also when nothing is pending | WARN |
| ROLLOUT | paragraphs starting `**Open rollout order` in `git show S:CLAUDE.md`, ids by regex `[0-9]{14}_[A-Za-z0-9]+`, intersect with pending (port of release-staging `rolloutHalt()`, workflow.js 219-236) | ABORT |
| MIGRATOR-CHANGED | Program.cs, the DesignTimeFactory, appsettings*.json, the csproj, Directory.Build.* changed in B..S: INFO only when the commit's author email is the user's AND the commit is in a merged development MR that the user authored, merged or approved (same evidence as the review gate); every other commit, also an own direct push, is ABORT (ack `<sha>:MIGRATOR-CHANGED`, any sha prefix of 7+); other DbMigrator files outside `Migrations/` | ABORT / INFO / WARN |
| BACKFILL | pending id or migration class name matches `Backfill` | WARN |
| BIG-TABLE | tables of pending DropColumn, NOT-NULL AlterColumn, AlterColumn with a type change and ADD-NOT-NULL (plain identifiers only): `SELECT coalesce((SELECT reltuples::bigint FROM pg_class WHERE oid = to_regclass('"<schema>"."<table>"')), 0)` > 1 000 000; a missing table counts as 0 | WARN |
| PIPELINE | latest bpp-shared pipeline for S on development (`glab api projects/…/pipelines?sha=S`) `failed`/`canceled`; still running: waits up to 1500 s, but not when an ABORT is already collected (INFO `not awaited`) | ABORT |

SQL-DESTROY DROP pattern (grep -E, case-insensitive; written as in the code with `\s` for `[[:space:]]`): `DROP\s+(TABLE|COLUMN|SCHEMA|TYPE|VIEW|MATERIALIZED|FUNCTION|SEQUENCE|DATABASE)`.

Pending on 2026-12-01: `20261201112413_AddVeraAutoDiscovery`; it passed every pre-check in the read-only dry runs (DECISIONS 27, 28).

## 4. Output, exit codes

Lines (one per finding, stdout, already redacted by the RS wrappers):
`OK <step> <detail>` · `INFO <detail>` · `WARN <CHECK> <id> <detail>` · `ABORT-<KIND> <detail>` · `NEXT <action>` · last line `SUMMARY <green|abort> S=<sha8> pending=<n> applied=<n> warn=<n>`.

| Exit | Meaning | Ping |
|---|---|---|
| 0 | green (applied or nothing pending) | report only |
| 10 | ABORT-REVIEW | yes |
| 11 | ABORT-<CHECK> from pre-checks, ABORT-PROBE | yes |
| 12 | ABORT-LOCALTEST | yes |
| 13 | ABORT-DRIFT / ABORT-DEV-AHEAD | yes |
| 14 | ABORT-BUSY | yes |
| 15 | ABORT-ENV / ABORT-NO-BASELINE | yes |
| 16 | ABORT-APPLY (dev may be half migrated) | yes, urgent wording |
| 17 | ABORT-VERIFY | yes, urgent wording |
| 2 | bad usage | no |

The session sends a PushNotification for every exit 10-17 with the ABORT lines. It never passes `--ack`, `--since` or `--skip-*` on its own.

## 5. Script layout (as built)

```
bpp-migrate-dev/
  SKILL.md            when to use, exit table, acks, red flags; no dollar-digit text
  USER-DECISIONS.md  DECISIONS.md  DESIGN.md
  migrate-dev.sh      dispatcher: run | check [--no-local] | status | cleanup | release-done <version>
  lib/
    common.sh         settings, output helpers (ok/info/warn/collect/abort_gate/die), acks, conn parsing, redact,
                      dev reads via RS, local psql, dn / dn_local, GitLab helpers, locks, worktree
    steps-pre.sh      step_preflight, step_fetch, check_ef_tool, step_pending, step_review
    prechecks.sh      step_prechecks and the check catalogue
    consumers.sh      consumer discovery, PIN and CONSUMERS-AHEAD
    steps-local.sh    step_probe, local_settings_check, step_localtest
    steps-dev.sh      step_apply, step_verify, step_state, step_handoff
    cs-statements.awk C# migration statement splitter
    rollout-notes.awk port of release-staging rolloutHalt()
  tests/
    run.sh assert.sh fixture.sh   fake repo + origin, stub glab/psql/dotnet, REAL release-staging lib
    test-flow.sh test-prechecks.sh test-review.sh test-static.sh test-units.sh
```
`run` = steps 0-9; `check` = steps 0-6, no dev write, no state change (it still changes the local bpp);
`check --no-local` = steps 0-5. Steps share state through `<state>/run/<id>/` files.

## 6. Reuse from bpp-release-staging (call only)

| Need | Call |
|---|---|
| every dev read | `bash RS/run-stage-sql.sh --readonly development --query '<COPY …>'` / `--check` |
| the one dev write | `bash RS/migrate-stage.sh development --shared-dir <wt>` |
| local Up | `bash RS/migrate-stage.sh local --shared-dir <wt>` |
| release lock check | read `~/.claude/state/bpp-release/lock` (no write) |
| not reused | `workflow.js` history query (MigrationId bug), `rolloutHalt()` (JS only → ported), `state.sh` (release-specific), `get_secret` (wrappers only) |

New, not in the lib: local Down via `dotnet ef database update`, local psql reads, review gate, pre-check catalogue, probe.

## 7. Tests (`tests/run.sh`, all offline)

Fixture: temp git repo with origin, Migrations folder, CLAUDE.md, snapshot; stub `glab` (JSON by path prefix), `psql`
(dev and local history as text files), `dotnet` (logs argv and env); the REAL release-staging lib with a fixture
env-file secret. Covered: review gate (own commits, own MR merged/squashed by a colleague, merged/approved by the user,
empty approvals, other target, cherry-pick, squash/merge maps, old approvals, baseline, pending/snapshot commits
before the base, persisted acks), one-pass ABORT collection, every pre-check, PIN, probe order and redaction,
local test, apply, drift, verify, busy, lock race, secrets on argv and in files, static rules and shellcheck.

## 8. Unification later (not now; with Henry)

A shared `~/.claude/skills/bpp-db-lib/` (name open) holding `run-stage-sql.sh`, `migrate-stage.sh` (plus `--database`/`--target` for local),
`secret-env.sh`, `redact.sh`, and new `history.sh` (migration_id), `pending.sh`, `rollout-notes.sh`, `prechecks.sh`.
release-staging's workflow.js would call `pending.sh` + `rollout-notes.sh` instead of its JS copies (fixes MigrationId in one place),
and could run the same pre-check catalogue before staging. Both skills keep their own state and gates. Needs a 3-way merge with Henry's mirror copy.

## 9. Open points / risks

- EF behaviour with unknown local history rows during `database update P`: worked in the 2026-12-01 copy test
  (DECISIONS 28), not proven in general.
- Local Down/Up rewrites local data in touched objects (accepted by the user's choice of the real local bpp).
- PIN check needs the consumer list; reuse bpp-bump-shared-version's discovery (GitLab-side), about 20 API calls.
- Window between dev apply and consumer redeploy: additive migrations are safe; drops/renames are guarded by PIN.
