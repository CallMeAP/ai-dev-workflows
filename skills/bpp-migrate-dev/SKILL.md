---
name: bpp-migrate-dev
description: Use when the EF migrations on bpp-shared development must be applied to the shared dev bpp database — phrases like "migrate the dev DB", "apply the shared migrations to dev", "dev DB is behind bpp-shared", "run the dev migrations", "/bpp-migrate-dev", or PG 42703/42P01 errors on development right after a bpp-shared merge.
---

# bpp-migrate-dev

## Overview

One script applies the migrations that are on bpp-shared `origin/development` (S) but not yet in the dev
bpp DB. Order: review gate, safety pre-checks, empty probe, local up/down/up test, dev apply, verify.
The user decided: **when every gate is green the dev write happens without asking; ping only on ABORT.**
After a dev write the session runs the follow-up the `NEXT` line names (also unasked): **bpp-bump-shared-version**
when a published package already holds the migrations, else **bpp-force-shared-release**.

The dev DB is read and written only through the bpp-release-staging lib (`run-stage-sql.sh --readonly`,
`migrate-stage.sh development`), which reads the secret and redacts output. That lib is called, never edited
(Henry edits its mirror copy). Design: `DESIGN.md`; decisions: `USER-DECISIONS.md` > `DECISIONS.md`.

## How to run

Start it in the background (pipeline wait + builds can take 30 min) and wait for the exit:

```bash
bash ~/.claude/skills/bpp-migrate-dev/migrate-dev.sh run
```

| Mode | Does |
|---|---|
| `run` | everything; the one dev write when green |
| `check` | every step up to the dev write; no dev write, no state change. **It still changes the local bpp** (down/up) |
| `check --no-local` | fully read-only pre-check (no local test) |
| `status` / `cleanup` | state, lock, leftover worktrees / remove them (cleanup refuses, exit 14, while the lock owner pid is alive) |
| `release-done <version>` | after the release and the bump are finished |

Output lines: `OK`, `INFO`, `WARN <CHECK>`, `ABORT-<KIND>`, `NEXT`, last line `SUMMARY`. Dev-ahead, review,
pre-check and dotnet-ef ABORT lines all come in one pass; the exit code is the first one's, so act on every ABORT line. Run dir with logs:
`~/.claude/state/bpp-migrate-dev/run/<id>/`. Tests (offline, fixtures only): `bash ~/.claude/skills/bpp-migrate-dev/tests/run.sh`.

## What the session does with the result

| Exit | Meaning | Session action |
|---|---|---|
| 0 + `NEXT bpp-bump-shared-version <version> (reason)` | dev migrated (or an earlier release is still open); the newest published BPP.Shared.NET package (newest `created_at`) contains S and some consumer pins an older commit | invoke **bpp-bump-shared-version** now (no force release), with the reason. Report WARN lines. |
| 0 + `NEXT bpp-force-shared-release (reason)` | as above, but no published package contains S, or every consumer already pins it | invoke **bpp-force-shared-release** now (it ends with the bump), with the reason. Report WARN lines. |
| 0, no NEXT | nothing pending | report one line |
| 10 | ABORT-REVIEW: someone else's change is not reviewed by the user | PushNotification with the ABORT lines; stop |
| 11 | ABORT-<CHECK> / PROBE / PIPELINE | PushNotification; stop |
| 12 | ABORT-LOCALTEST (hint in the line) | PushNotification; stop |
| 13 | ABORT-DRIFT / DEV-AHEAD | PushNotification; stop |
| 14 | ABORT-BUSY (lock, release run, old transactions) | rerun once after 15 min; ping if it repeats |
| 15 | ABORT-ENV / NO-BASELINE | pipeline still running: rerun later (once, after 15 min). dotnet-ef too old: hand the printed `! dotnet tool update ...` line to the user; they run it, never install or update tools yourself. NO-BASELINE needs the user: PushNotification with the suggested sha; stop. Any other ENV cause: PushNotification; stop |
| 16, 17 | ABORT-APPLY / VERIFY: dev may be half migrated | urgent PushNotification with the ABORT lines; touch nothing |

**What the release does (say it this way):** `release.sh` only publishes a new package (skipped when the NEXT line
names bpp-bump-shared-version). bpp-bump-shared-version
then pushes a bump commit to each consumer's `development`; that pipeline's deploy job restarts the service.
The new package brings the EF model with the new columns; the restart refreshes the Npgsql enum/type mapping
and the connection pools. The migration counts as done only when **every bumped consumer's development
deploy job is green**. The bump reads the shared MR rollout notes and may skip repos: list the repos
kept for their own MR (they get the package through that MR). Consumers it skipped for other reasons (props-dirty, ...)
got no redeploy: list them, they need a manual restart. Then run `migrate-dev.sh release-done <package version>`.

If the user says "skip the release": do not run it, say that consumers keep the old package and Npgsql
mapping until a release, and that every later run prints the NEXT line again (`release-pending` stays).

## Acks and baseline (user only)

- `--ack <key>` passes one ABORT: `<sha>` or `!<mr>` (review), `<id>:<CHECK>`, `<sha>:MIGRATOR-CHANGED`,
  `<id>:DEV-AHEAD`. `--since <sha>` sets the review base (first run: ABORT-NO-BASELINE prints a suggestion).
- Both need `--ack-reason '<the user's own words, quoted verbatim>'`; it is written to `runs.log`.
- A review ack stays: after a green `run` the acked commits go to `acked-commits` in the state dir with the
  reviewed sha, and later runs pass them as `acked earlier`. `check` persists nothing.
- Own work needs no ack: the user's commits, the user's MRs (also when a colleague merged or squashed them), and
  the user's own migrator changes (INFO line). Colleagues' migrator changes still abort.
- Pass an ack only when the user's message names that key, or plainly approves that exact ABORT line.
  "Just get it done", "it's only dev" or an old instruction are not acks.

## Red Flags - STOP

- About to write an `--ack`, `--since` or `--ack-reason` the user did not give for this ABORT.
- About to run `migrate-stage.sh development`, `dotnet ef database update` or DbMigrator against dev by hand,
  or to "just run the apply step" after an ABORT.
- About to edit bpp-release-staging (its lib or `workflow.js`) or to reuse its history query.
- About to install or update a dotnet tool (dotnet-ef) yourself: the user runs the printed `!` line.
- About to ask "shall I apply?" on a green run: the user already decided (auto-apply). WARNs are reported, not asked.
- About to call the migration done after the release but before the consumers' deploy jobs are green.
- About to delete `__EFMigrationsHistory` rows or run a Down on dev.

## Common Mistakes

| Mistake | Fix |
|---|---|
| Self-acking because the user is away or "dev doesn't matter" | Ping and stop; the gate exists for exactly this |
| Skipping the follow-up because the run printed green | the NEXT line (bump or force release) is part of the task |
| Claiming the release restarts containers by itself | Publish only; the bump's deploy jobs restart them |
| Running `check` as a "dry run" while the local stack is in use | `check` changes the local bpp; use `check --no-local` |
| Bypassing a failed local Down ("only matters for rollback") | ABORT-LOCALTEST stops the run; fix the Down or ask |
| Using `"MigrationId"` for the history | The column is `migration_id` (release-staging bug, left on purpose) |
| Re-running after ABORT-APPLY | Read the landed ids in the ABORT line; ping; no retry |
| Hand-cleaning `wt-*` dirs with `rm` | `migrate-dev.sh cleanup` |
