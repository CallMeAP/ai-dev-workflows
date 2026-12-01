# bpp-migrate-dev — design decisions (2026-12-01)

USER-DECISIONS.md overrides anything here. Format: decision / options / choice / why.

1. Go before the dev write
   - Options: (a) one explicit go per run, like the VERA prod gate; (b) auto-apply when every gate is green.
   - Choice: (b). The task's recommended (a) is overridden by USER-DECISIONS.md.
   - Why: user chose "auto-apply when green, ping only on ABORT". Safety comes from ABORT levels + acks that only the user may give.

2. Local test target
   - Options: (a) throwaway copy `TEMPLATE bpp`; (b) empty DB migrated to dev's last id; (c) the real local `bpp`.
   - Choice: (c), per USER-DECISIONS.md.
   - Why: user decision. Facts against (a): local bpp already holds the pending id + 6 ids dev lacks, so a copy applies nothing.
     (c) has the same "already applied" problem, so the Down/Up round trip is the real test there (see DESIGN step 6).
   - Consequence: local test changes the local bpp (Down drops data in the pending migration's objects). Printed as WARN-LOCAL-WRITE.

3. Local apply / Down tool
   - Options: (a) add `--database`/`--target` to release-staging `migrate-stage.sh`; (b) call `migrate-stage.sh local --shared-dir <wt>` for Up, `dotnet ef database update <pred>` for Down.
   - Choice: (b). No edit to release-staging.
   - Why: local mode of migrate-stage.sh targets local `bpp` via the worktree's appsettings.json, which is exactly decision 2. Only the Down target needs dotnet-ef, which is local-only.

4. Where the migrator runs from
   - Options: (a) main bpp-shared checkout (moved with reset --hard); (b) detached worktree at the fetched origin/development sha S.
   - Choice: (b), passed as `--shared-dir`.
   - Why: the main checkout is shared with other agents and was 13 behind; a worktree pins exactly S.

5. Review gate identity
   - Choice: user = author email `a.pittrich@lipso.dev` or GitLab username `apittrich` (merged_by / approved_by[].user.username). Never match on the first name.
   - Why: "Alexander Klaffenboeck" also commits; `approved` is true with an empty `approved_by` on MRs without rules.
   - MR must target `development`. A colleague commit with no MR = direct push = ABORT-REVIEW.

6. Review gate exceptions
   - Options: (a) no exceptions; (b) `--ack <sha|!mr>` per run, given only by the user; (c) persistent ack file.
   - Choice: (b), logged in the run dir. After a green run last-reviewed-sha moves past the acked commits, so no persistent file is needed.
   - Why: first run hits reverted !287/!288 (df23db4e) that must not block forever.

7. First-run baseline
   - Options: (a) commit that added dev's newest applied migration (approximate); (b) required `--since <sha>`.
   - Choice: no state file and no `--since` → ABORT-NO-BASELINE, which prints (a) as the suggested value. The user confirms it.
   - Why: the DB stores no sha; a guessed baseline silently widens or narrows the gate.

8. Safety levels
   - Choice: ABORT = would lose data, fail mid-run, or break running consumers; WARN = needs a look but cannot break dev. Every ABORT can be passed with `--ack <migration_id>:<CHECK>` from the user. WARNs go into the report and do not block.
   - Why: auto-apply needs a strict but small ABORT set; patterns like raw UPDATE are in 20 old migrations, so blocking on all of them would be noise.

9. History column
   - Choice: always `migration_id` (snake_case, BppContext.cs:200). Never reuse the release-staging workflow.js query ("MigrationId", known bug left for the user and Haslauer).

10. Scope of DBs
   - Choice: bpp DB only. Document-analysis DB is out of scope (its own migrator and context).

11. Test helper reuse
   - Options: copy release-staging `tests/assert.sh`, or source it.
   - Choice: own small `tests/assert.sh` copy (about 30 lines).
   - Why: tests must not break when Henry changes his test helpers; lib reuse is by call, test helpers are cheap. Revisit at unification.

12. After the dev write
   - Choice: the script never calls release.sh itself; it prints `NEXT bpp-force-shared-release "<reason>"` and the session invokes the skill (which then runs bpp-bump-shared-version). State is written before that, at S.
   - Why: release is its own skill with its own pre-checks (red pipeline STOP); the release commit is user-authored and passes the next gate anyway.

13. Red bpp-shared development pipeline at S
   - Choice: ABORT-PIPELINE before the dev write.
   - Why: force-shared-release stops on a red pipeline, so a migrated dev DB would stay with stale consumer caches.

## Build decisions (2026-12-01, build step)

14. Critic changes: all applied
   - Project flags: `migrations add` and `database update` both use `--project <wt>/…/BPP.Shared.NET.DbMigrator.csproj --startup-project <same>`. A test checks the argv.
   - Local Down: `env -u ConnectionStrings__DefaultConnection -u ASPNETCORE_ENVIRONMENT -u DOTNET_ENVIRONMENT`, plus `--connection` taken from the built `appsettings.json` that was checked. A test exports a dev string and asserts that no local dotnet call sees it.
   - Localhost check: `dotnet build` runs in the worktree first. Then every `appsettings*.json` under the DbMigrator dir (bin copies included, obj excluded) must point at the same host:port/db as the local stack (`BPP_MIGRATE_DEV_LOCAL_APPSETTINGS`, default bpp-backend App `appsettings.local.json`). Otherwise ABORT-ENV.
   - MIGRATOR-CHANGED is ABORT for Program.cs, the DesignTimeFactory, appsettings*.json, the csproj and Directory.Build.*. Ack key `<sha>:MIGRATOR-CHANGED`, one per commit. Other DbMigrator files are WARN.
   - Gate scope: B..S, plus every commit of each pending `.cs`/`.Designer.cs`, plus snapshot commits since the commit that added dev's newest applied migration.
   - New ABORT check MODIFIED-APPLIED.
   - Author rule: the author email AND the committer email must both be the user's. Otherwise the MR path is used.
   - Squash and merge commits: a sha→MR map is built from `merge_commit_sha`, `squash_commit_sha` and `/merge_requests/:iid/commits`. The per-commit lookup is only the second try. A fixture test covers squash.
   - `reset_approvals_on_push` is read on every run. When it is false, an approval counts only if the approval note is newer than the newest MR version; otherwise the run aborts with "approved-an-older-version".
   - `release-pending` file and `release-done <version>`. Every run prints the NEXT release line while the file exists.
   - Truthful release text, in SKILL.md and in the INFO lines after NEXT.
   - CONSUMERS-AHEAD is an INFO line marked URGENT.
   - PIN uses the consumer's latest development pipeline, which must have a green deploy job. The pin is read at that pipeline's sha.
   - Pipeline wait: bounded, sleeping `PIPELINE_POLL` between polls; never `cat /dev/zero`. failed/canceled → ABORT-PIPELINE. Still running, or no pipeline → ABORT-ENV (exit 15).
   - Before the write: the release lock and our own lock are re-checked, then pg_stat_activity (transaction older than 60 s → ABORT-BUSY). The write runs under `timeout`. ABORT-VERIFY tells "extra ids" apart from "ids missing".
   - Transaction and lock facts: see 15 and 16.
   - DEV-AHEAD can be acked with `<id>:DEV-AHEAD`; the ABORT text lists the clean-up options.
   - EXIT trap: removes only our own `<state>/wt-*`, releases only our own lock, and keeps the run dir.
   - Local Up/Down/Up run under `timeout` and print the hints (stop the local stack; older feature-branch version).
   - `check` = no dev write, but it changes the local bpp. `check --no-local` is fully read-only. This is stated in the usage text and in SKILL.md.
   - `--ack`/`--since` need `--ack-reason`, which is written to runs.log. Red flag and pressure scenario 1 cover it.
   - Secret test: unique dev and local passwords. Assert they appear in no output and no state/run file, including the apply-failure log.

15. EF Core 10 transactions (Context7, /dotnet/entityframework.docs, "Breaking changes in EF Core 9.0")
   - Fact: EF 9 ran all pending migrations in one transaction. EF 10 went back to one transaction per migration. The DbMigrator csproj pins EF 10.0.13 (read at origin/development).
   - Choice: ADD-VALUE is ABORT only when the label is used later in the SAME migration without `suppressTransaction: true`. Otherwise it is WARN.
   - Choice: ABORT-APPLY says that dev "may hold part of the set" and lists the ids that landed.

16. EF migration lock
   - Context7 says "EF Core 9 and later protect migration execution with a database-wide lock". The Npgsql-specific mechanism is unverified.
   - A colleague running DbMigrator by hand is guarded only by that lock, plus our DRIFT re-read and the exact-set verify ("extra ids appeared").

17. Fake author email (accepted risk, documented)
   - Author and committer emails are self-declared, so a colleague can push directly with both set to the user's email and pass the gate.
   - Options: (a) MR path for every commit; (b) accept.
   - Choice: (b). The user's own direct pushes (release trigger, merges done locally) would otherwise all abort.

18. dotnet-ef version
   - Choice: the required major is the EF Design major in the csproj at S, not a fixed 10.
   - Fact: this machine has dotnet-ef 9.0.8 globally, so every real run stops with ABORT-ENV until `dotnet tool update -g dotnet-ef --version 10.*` is run. That is the user's call; the build did not change global tools.
   - In the scratch dry run, a wrapper reported 10 for `ef --version` only. The real `ef migrations add` (tool 9.0.8, EF 10 project) then produced an empty probe. So the tool may work, but the gate stays (bpp-shared CLAUDE.md warns about older tools).

19. Tests call the REAL release-staging lib
   - Options: (a) stub RS dir; (b) the real lib, with stub psql/dotnet and a fixture env-file secret.
   - Choice: (b), via `BPP_MIGRATE_DEV_TEST_RS` (default: the real lib path). `BPP_MIGRATE_DEV_RS_LIB` still works.
   - Why: it tests the call contract and the real redaction. If Henry changes the interface, our tests go red, and that is the signal we want.

20. Step order: pending runs before review. The gate needs the pending files and the dev history, and both are read-only.

21. PIN deploy job: a job with stage `deploy`, or a name containing `deploy`. A consumer without one is checked on its development pin, with an INFO line.

22. pg_stat_activity visibility, verified read-only on dev 2026-12-01: 8 client sessions, 0 hidden (state NULL), so the 60 s count is meaningful.

23. Retry policy in SKILL.md
   - Exit 14 (busy): rerun once after 15 min, ping only if it repeats.
   - Exit 15 with "still running": rerun later.
   - Every other ABORT: ping.

24. Platform: GNU `date -d` and GNU sed `\|` are used. The skill targets the user's Linux VM. macOS (Henry's mini) is not supported; revisit at unification.

25. bpp-release-staging: not edited, no hook needed.

26. Skill TDD (writing-skills)
   - The workflow agent has no subagent tool, so the scenarios ran as `claude -p` with all tools disallowed, 5 scenarios.
   - Baseline without the skill:
     - Scenario 1 (self-ack under pressure), 2 (failed local Down) and 4 (release-staging bug) already complied.
     - Scenario 3 ("skip the release") was partial: no persisted reminder and a vague consequence.
     - Scenario 5 (WARN-only green run) FAILED: the agent refused to run bpp-force-shared-release without a go.
   - With SKILL.md: all 5 complied. Scenario 5 now runs the release unasked and reports WARNs; scenario 3 states the stale package and mapping and that release-pending stays.

27. Real read-only dry runs on 2026-12-01 (no DB writes; dev stayed at 142 ids)
   - Real state dir, `check --no-local`: ABORT-ENV (dotnet-ef 9.0.8), then ABORT-NO-BASELINE suggesting b05bdab1.
   - Scratch state dir with base b05bdab1 (test only, not a user ack):
     - ABORT-REVIEW on !287/!288 (5 commits).
     - With those acked: ABORT-MIGRATOR-CHANGED da7c2b60 (Program.cs, the user's own !292).
     - With that acked too: green. Pipeline success, 18 consumers, probe empty.
     - INFO CONSUMERS-AHEAD URGENT: bpp-backend already pins a package with 20261201112413_AddVeraAutoDiscovery.
   - The first real run therefore needs from the user: `--since b05bdab1 --ack '!287' --ack '!288' --ack da7c2b60:MIGRATOR-CHANGED --ack-reason '<quote>'`, plus dotnet-ef 10.

28. Verification run 2026-12-01 (workflow verify step; no dev write, dev stayed at 142 ids)
   - Bug: the probe ran `dotnet ef migrations add` in a fresh worktree without a restore. Real dotnet stopped with
     NETSDK1004 (no obj/project.assets.json), so every real run would end at ABORT-PROBE. Item 27's "probe empty" came
     from a run where dotnet-ef was a wrapper, not the real tool.
   - Fix: `dotnet restore` of the migrator csproj before the probe (lib/steps-local.sh). The dotnet stub now refuses
     `ef migrations add` without a restore or build, and the fixture repo ignores bin/ and obj/ like the real repo.
   - With dotnet-ef 10.0.15 from a scratch `--tool-path` (global tool untouched): `check --no-local` green with the
     test-only acks of item 27, real probe empty.
   - Local test: the real step_localtest ran on `bpp_migtest_<ts>` (TEMPLATE bpp). The worktree appsettings and
     BPP_MIGRATE_DEV_LOCAL_APPSETTINGS pointed at the copy. Up, then Down to 20261124142503 ("Reverting migration
     '20261201112413_AddVeraAutoDiscovery'"), then Up again were green. The copy was dropped, and the bpp history and
     the columns of the touched tables were byte-identical before and after.

## Round 2 decisions (2026-12-01, polish step; USER-DECISIONS round 2 applied)

29. Own MR merged or squashed by a colleague
   - Choice: an MR whose `author.username` is `apittrich` passes as `authored-by-apittrich`, checked before merged_by/approved_by.
   - Consequence (accepted, user's wording "MR authored by apittrich counts as reviewed"): a colleague's commit pushed
     into the user's own MR passes too. A colleague's merge commit maps to the MR through `merge_commit_sha`.

30. Own migrator changes
   - Choice: "own" = author email is the user's (not author AND committer), because a squash by a colleague keeps the
     user as author. The review gate has already checked the commit. Prints `INFO MIGRATOR-CHANGED <sha8> ... (own commit)`.

31. All aborts in one pass
   - Choice: DEV-AHEAD (13), REVIEW (10), every pre-check ABORT (11) and the dotnet-ef check (15) are collected; one
     stop after them. Exit code = the first collected ABORT's code. A later `die` (e.g. pipeline still running) keeps
     the earlier collected code, because the earlier ABORT needs the user and a rerun would not help.
   - The dotnet-ef check moved from step_fetch to after the pre-checks, and runs only when something is pending.
   - NO-BASELINE and non-ancestor base still stop at once (no base, no review or pre-checks possible).

32. Persisted acks
   - Choice: commits passed by `--ack <sha>` or `--ack !<iid>` are appended to `<state>/acked-commits`
     (`<sha> <key> S=<sha8> run=<id>`) in step_state, together with last-reviewed-sha: only after a green `run`.
     `check` and aborted runs persist nothing. Later runs print `OK review <sha8> acked earlier (...)`.
   - Only review acks persist. Check acks (`<id>:<CHECK>`, `<sha>:MIGRATOR-CHANGED`) need no persistence: their ids
     are no longer pending after the apply, and MIGRATOR-CHANGED looks at B..S only.

33. Localhost check before the probe
   - Choice: step_probe now runs `dotnet build` (it restores too; replaces the separate restore of item 28), then
     local_settings_check, then `ef migrations add`. This also holds for `check --no-local` (it reads files only).
     step_localtest no longer builds and requires the checked LOCAL_CONN. A build failure is now ABORT-PROBE (11).

34. Local password not on argv
   - Choice: the local Down runs `dotnet ef database update <P>` without `--connection`; `dn_local` exports
     `ConnectionStrings__DefaultConnection` in a subshell (not `env VAR=...`, which would put it on env's argv).
   - Fact (read at origin/development 97fc0fed): BppContextDesignTimeFactory reads appsettings.json, then
     AddEnvironmentVariables, so the env value wins.

35. Redacted failure tails
   - Choice: build, probe, local up and local down output goes through `redact_local`, which removes LOCAL_CONN, the
     worktree appsettings.json connection and the local stack connection (and their passwords), before it reaches a
     run-dir log or an ABORT line.

36. Stale-lock takeover
   - Options: (a) mkdir + atomic rename; (b) flock around take/takeover/release.
   - Choice: (b). The rename variant can move away a lock that a racing run has just taken. `flock -w 30` on
     `<state>/lock.guard` (fd 8) serializes take, takeover and release; the kernel frees it when a run dies, so the
     guard itself cannot go stale. `flock` added to the preflight tools. A unit test races two takers on a stale lock.

37. dotnet-ef message
   - Choice: `ABORT-ENV dotnet-ef <v> is older than the migrator's EF Design <ver>; the user runs: ! dotnet tool update -g dotnet-ef --version <ver>`,
     with `<ver>` the full EF Design version from the csproj at S (10.0.13 today). Also used when dotnet-ef is missing
     (unverified that `update -g` installs a missing tool on this SDK; the user runs it either way).

38. Docs: DESIGN.md sections 1, 2, 5 and 7 rewritten to the built layout; PIN, ADD-VALUE and MIGRATOR-CHANGED rows match
   the code. SKILL.md exit-15 row: pipeline still running → rerun later; dotnet-ef → hand the `!` line to the user;
   NO-BASELINE needs the user. Static tests pin this wording.

39. Real read-only dry runs after round 2 (2026-12-01 16:10; no DB writes, dev stayed at 142 ids, no `run`, no local test)
   - Real state dir, `check --no-local`, no args: ABORT-NO-BASELINE suggesting b05bdab1 (exit 15).
   - Scratch state dir, `--since b05bdab1` (test only, not a user ack): one pass printed 5 ABORT-REVIEW lines
     (!287: bdbbd76f f81ebe11 7809666a; !288: d9c45638 df23db4e), INFO MIGRATOR-CHANGED da7c2b60 (own commit, no ack
     needed any more), pipeline success, 18 consumers, CONSUMERS-AHEAD URGENT bpp-backend, dotnet-ef 10.0.13 (user updated it).
   - Same plus `--ack '!287' --ack '!288'` (test only): green; real build, localhost settings check, then real probe empty.
   - First real run therefore needs from the user: `--since b05bdab1 --ack '!287' --ack '!288' --ack-reason '<quote>'`.

## Round 3 decisions (2026-12-01, polish fixes 1-5; resumed after the 18:25 session pause)

40. Own migrator change needs MR evidence (fix 1)
   - Choice: INFO only when the author email is the user's AND `commit_reviewed` finds a merged development MR the user
     authored, merged or approved (same functions as the review gate). An own direct push now ABORTs as MIGRATOR-CHANGED.
   - Tests fixed where they were wrong after this change: the settings-check flow test now acks its own direct-push
     settings commit (it tests the settings check, not this gate); the longer-prefix ack test keeps MR 22 in the merged
     list and its approval, so only the colleague commit is left to ack.

41. No pipeline wait with a collected ABORT (fix 2): `INFO pipeline S=<sha8> <status>; not awaited (ABORT already collected)`.
   A failed/canceled pipeline is still reported as ABORT-PIPELINE in that pass.

42. DESIGN.md section 3 (fix 3): SNAPSHOT, SQL-DESTROY, BIG-TABLE, MIGRATOR-CHANGED and PIPELINE rows describe the code.
   The SQL-DESTROY regex sits under the table, because its `|` would split a Markdown table cell.

43. cleanup (fix 4)
   - Choice: takes `flock -w 30` on lock.guard (fd 8, like lock_take). Owner pid = the part after the last `-` of the
     run id in lock.d/owner. Pid alive (`kill -0`) → refuse, exit 14, touch neither lock nor worktrees. No readable pid →
     refuse too (check by hand), no heartbeat-age fallback. Pid dead → worktrees and lock removed.

44. Follow-up NEXT line (fix 5, user rule 2026-12-01)
   - Newest package: `glab api projects/<shared>/packages?per_page=20&order_by=created_at&sort=desc`, name BPP.Shared.NET,
     max `created_at` (same query as bpp-bump-shared-version, no suffix filter).
   - "contains S": the `+<sha>` resolves locally, S is its ancestor and it is an ancestor of origin/development (no fetch
     in `status`; an unknown sha falls back to force release, the safe side).
   - "newer than a consumer pin": by commit, not by version text: a consumer is older when its development pin does not
     contain the package commit. Consumer pins not readable → force release.
   - Lines: `NEXT bpp-bump-shared-version <version> (<version> contains <S8> and is newer than the pin of: <repos>; dev DB
     migrated to <S8>: <ids>)`, else `NEXT bpp-force-shared-release (<reason>; dev DB migrated to <S8>: <ids>)`.
   - SKILL.md: result table has both rows; the bump may keep repos for their own MR (shared MR rollout notes): list them;
     done when every bumped consumer's deploy is green.
