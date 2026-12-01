# RESUME — session pause 2026-12-01 ~18:35 (session aa7fe769, "bpp-q4")

Read this first in a new session. Never re-ask the decisions in section 4.

## 0. First steps after reboot

```bash
cd /home/alex/Entwicklung/bpp
cat handovers/2026-12-01-session-pause/RESUME.md
# only partially edited thing: the bpp-migrate-dev skill (tests red, see 2.)
bash ~/.claude/skills/bpp-migrate-dev/tests/run.sh | tail -3     # at stop: 3 test files failed (TDD tests ahead of code)
bash ~/.claude/skills/bpp-migrate-dev/migrate-dev.sh status      # last-reviewed-sha 529866a4, release-pending none, lock free
```
Then tell Claude: "read handovers/2026-12-01-session-pause/RESUME.md and resume".
Tonight's three workflows wait for the user's "go" (section 3.2).

## 1. State per track (all git work is pushed; local HEAD == remote HEAD, checked 18:30)

| Track | Repo / branch | HEAD | MR / state |
|---|---|---|---|
| BRO-1345 shared | merged (!291) | — | done |
| BRO-1345 backend / cockpit | merged (!576 / !1380) + cockpit dev 1461099f7 (status panel removed) | — | done |
| BRO-1345 vera | bpp-vera-connector `feature/BRO-1345-vera-autodiscovery` (worktree bpp-vera-connector.worktrees/BRO-1345) | f786f31 | !189 open, green; status endpoint moved to dev dashboard; StoppedAtWindowEnd flag; shared 1989 |
| CCC | bpp-shared `feature/BRO-1326-ccc-commission-bookings` (worktree bpp-shared.worktrees/BRO-1326-ccc) | ae2c1922 | !286 open; migration re-created as 20261201131609 on top of !291 — must be re-created AGAIN before merge (dev now also has 20261201161727 from !290) |
| CCC connector | bpp-ccc-connector !1 | — | standby (user); dev bumped via API 166d5028 |
| BRO-1319 (chaslauer) | backend !575, stella !234 | df2b98a3 / b3ee54be (my shared bump commits) | user asked me to bump them to 1997 so they go green; stella green, backend unit green (Qodana was running) |
| Dev DB | dev bpp | 144 migrations | bpp-migrate-dev first run done; release-done 2026.12.1.1997+529866a4 |
| Fleet | 17 consumers on 2026.12.1.1997+529866a4, deploys green; backend dev reverted to 1989 (0d890f3f), stella dev to 1955 (fdd8f01b) — they get 1997 via !575/!234 | | done |
| Commission go_user (BRO-1341) | reverted by Christoph (!294 + backend/vera reverts) | | done; note for Christoph about dev DB: handovers/2026-12-01-commission-gouser/note-to-christoph-dev-db.md (user sends) |
| Christmas mod | ~/.claude/mods/christmas-lights (not in git) | canonical 7d2d0c1, mirror 8f12e30 | v5 + follow-up done and synced |
| Skills | bpp-bump-shared-version synced (d5afbe7 / 0eb7871): API fallback for off-branch, rollout-note check | | done |
| **bpp-migrate-dev skill** | ~/.claude/skills/bpp-migrate-dev (not in git, never synced yet) | | **partially edited, tests red — see 2.** |

Backup branch (handover + partial skill): see section 1b at the end (ai-dev-workflows).
Not backed up on purpose: the main bpp-vera-connector checkout's 3 local files (appsettings.local.json,
VeraDebugTestConsts.cs = the user's prod creds, VeraConnectorWebApplicationFactory.cs guard commented out) — the
user's own local prod setup, not session work.

## 2. What was stopped and where

- Workflow `bpp-migrate-dev-polish-2` (wf_51683fa5-eca), stopped immediately (user's choice). Stage Fix was in
  flight: it had already written TDD tests and part of the code (lib/prechecks.sh, lib/steps-pre.sh,
  tests/test-flow.sh, tests/test-prechecks.sh, tests/test-static.sh, all 18:23-18:25). Review not started.
  Tests at stop: `migrate-dev-polish/tests-at-stop.txt` (3 files failed: static 6 fails incl. DESIGN.md rows,
  SKILL.md wording, shellcheck). Snapshot of the skill at stop: `migrate-dev-polish/skill-partial-1825/`.
  Script + journal: `migrate-dev-polish/workflow.js`, `journal.jsonl`.
- Nothing else running. No processes of this session left.

## 3. Exact resume procedure

1. **bpp-migrate-dev polish** — re-run `migrate-dev-polish/workflow.js` as a new Workflow (same brief). It must
   start from the current partial files (tests already written, code half-done): fixes 1-4 (own migrator change needs
   GitLab evidence, no pipeline wait when aborts collected, DESIGN.md rows, cleanup lock guard) + 5 (NEXT line picks
   bpp-bump-shared-version vs force-release). Then sync-my-skills: canonical skills/bpp-migrate-dev + mirror
   bpp/skills/bpp-migrate-dev with README (reverse-render, render-back diff, no /home/ leak). The user asked for both.
2. **Tonight's workflows — wait for the user's "go"**, then: away mode on, questions mode OFF for the night, and:
   - (a) Comment audit round 2 + 52 nits: handovers/2026-12-01-comment-audit-2/PLAN.md
   - (b) after (a): BRO-1345 advisor assignment in the VERA dev dashboard: handovers/2026-12-01-bro1345-advisor-matching/PLAN.md
   - (c) in parallel with (a): Christmas scenes + seasonal (Silvester, Drei Könige, Winter): handovers/2026-12-01-christmas-scenes/PLAN.md
3. CCC !286: re-create its migration on top of development (dev now has 20261201161727) before it merges.

## 4. Decisions already made by the user (do not re-ask)

- bpp-migrate-dev: auto-apply when green (no per-run go); local test on the real local bpp; review gate = authored or
  approved/merged by apittrich (own MR merged by a colleague = OK); call bpp-release-staging/lib unchanged; dotnet-ef
  is updated by the user (now 10.0.13 global); after a green run: if the newest published package already contains
  the migrations and is newer than the fleet pins → bpp-bump-shared-version, else bpp-force-shared-release. All in
  ~/.claude/skills/bpp-migrate-dev/USER-DECISIONS.md.
- Bump skill: API fallback for off-branch clones; respect shared MR rollout notes (repos bumped in their own MR).
- BRO-1345: VeraAdvisorsController kept (dropdown list source) — now superseded by plan 3.2(b): assignment only in
  the VERA dev dashboard, cockpit dropdown + backend veraAdvisorId removed; autodiscovery status endpoint moved to the
  dev dashboard (done); re-sync stops at 05:00 (d2c6242 kept) + StoppedAtWindowEnd flag (done).
- BRO-1341: full revert by Christoph (done). CCC connector !1: standby.
- Comment audit round 2 rules, nits, snippet mails: see its PLAN.md (all answered).
- Christmas/seasonal: all answered in its PLAN.md.
- Interactive questions mode: ON (switch OFF only for the night run on "go").

## 5. Decisions taken automatically

See handovers/2026-11-30-bro1345/review-round-1.md "Decisions taken automatically" (BRO-1345 round 1).

## 6. Open items / pending actions

- bpp-migrate-dev polish + sync (3.1). bpp-migrate-dev DESIGN.md/DECISIONS.md live only in ~/.claude/skills.
- Tonight's 3 workflows wait for "go".
- 39 low findings from handovers/2026-11-30-comment-audit/bugs.md: later (user).
- Note to Christoph about dev DB leftover from BRO-1341 step 1 (user sends; Christoph did the revert — may be done).
- Unused cockpit i18n keys (veraAutoDiscovery.discoveredThisNight etc.) possibly in backend de/en json.
- vera !189 MR description: status endpoint now developer-only.

## 7. Rules in force

- Never write dev/staging/main DBs except via release-skill wrappers / bpp-migrate-dev; read-only via
  run-stage-sql.sh --readonly. VERA PROD only read-only with a go per round.
- Git: worktrees, no amend/rebase/reset/stash/force; explicit `git add`; merges are the user's; workflow agents
  never push, the main loop pushes.
- UI MRs GitLabDuo only; misc MRs label work-ap; bpp-agent MRs label bpp-agent only.
- No bpp-shared migration merges without re-scaffolding on top of development.

## 1b. Backup branch
- github.com/CallMeAP/ai-dev-workflows `backup/session-pause-20261201-1829` (09a532ef): `skills/bpp-migrate-dev/`
  (partial state at the stop) + `handover/` (this folder + the 3 tonight PLAN.md folders). Restore the skill with
  `git -C ~/Entwicklung/ai-dev-workflows checkout origin/backup/session-pause-20261201-1829 -- skills/bpp-migrate-dev`
  (then copy to ~/.claude/skills/). Left out: nothing secret-type matched.
