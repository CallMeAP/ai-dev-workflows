export const meta = {
  name: 'bpp-migrate-dev-polish-2',
  description: 'bpp-migrate-dev: 4 review fixes + NEXT line picks bump vs force-release (TDD), then review — no dev write; main loop syncs',
  phases: [ { title: 'Fix' }, { title: 'Review' } ],
}
const SK = '/home/alex/.claude/skills/bpp-migrate-dev'
const P = `PROVENANCE — user: "pls do the 4 polish fixes and sync bpp-migrate-dev". The skill ${SK} ran green for real today (dev now 144 migrations, state last-reviewed-sha 529866a4, release-done recorded) — do NOT run \`run\` mode and never write the dev DB; \`check --no-local\` against real dev is fine at the end (it should report nothing pending).
The 4 fixes (from the last independent review, see ${SK}/DECISIONS.md):
1. lib/prechecks.sh ~:57 counts a migrator change as the user's own when only the author EMAIL matches (self-declared). Tighten: own only if the author email matches AND the commit is either authored by apittrich in a GitLab MR (MR author apittrich) or approved/merged by apittrich (same evidence the review gate uses); otherwise MIGRATOR-CHANGED aborts as for colleagues.
2. check_pipeline (lib/prechecks.sh ~:23-38) waits up to PIPELINE_WAIT (1500 s) even when ABORTs are already collected: skip the wait (report INFO pipeline not awaited) when the collected list is non-empty.
3. DESIGN.md section 3 rows out of sync with the code: SNAPSHOT (code compares HasColumnName/ToTable names), SQL-DESTROY (code limits to TABLE/COLUMN/SCHEMA/TYPE/VIEW/MATERIALIZED/FUNCTION/SEQUENCE/DATABASE), BIG-TABLE — make them describe the code exactly.
4. cmd_cleanup (migrate-dev.sh ~:63) runs \`rm -rf lock.d\` without the flock guard and without an owner check → take the guard, and only remove the lock when its owner pid is dead (or print that a live run holds it and refuse).
Plus 5. (user rule 2026-12-01 in ${SK}/USER-DECISIONS.md): after a green apply the NEXT line must say which follow-up: if the newest published BPP.Shared.NET package (glab api packages, newest by created_at) contains S (its +<sha> is S or a descendant of S on origin/development) and is newer than at least one consumer pin → "NEXT bpp-bump-shared-version <version> (reason)"; else "NEXT bpp-force-shared-release (reason)". Update SKILL.md's result table/text accordingly (bump skill reads shared MR rollout notes and may skip repos — the migration counts as done when every bumped consumer's deploy is green; repos kept for their own MR are listed).
Rules: TDD (failing tests first in ${SK}/tests), \`bash ${SK}/tests/run.sh\` all green, shellcheck clean with the suite's command, no dollar-digit sequences in SKILL.md, do not edit bpp-release-staging, append decisions to ${SK}/DECISIONS.md. Return changes, test result, and the real check --no-local output.`
const R = { type: 'object', properties: { changes: { type: 'array', items: { type: 'string' } }, tests: { type: 'string' }, real_check: { type: 'string' }, notes: { type: 'string' } }, required: ['changes', 'tests', 'real_check', 'notes'] }
phase('Fix')
const r = await agent(P, { label: 'fix', phase: 'Fix', schema: R })
phase('Review')
const v = await agent(`${P}\nIndependent reviewer: read every changed file in ${SK}, re-run the tests, verify fixes 1-5, no path to a non-dev DB write, no secrets printed. If you find problems, fix them yourself (TDD, tests green) and report what you changed.\nFIX: ${JSON.stringify(r)}`, { label: 'review', phase: 'Review', schema: { type: 'object', properties: { ok: { type: 'boolean' }, fixed: { type: 'array', items: { type: 'string' } }, problems_left: { type: 'array', items: { type: 'string' } }, tests: { type: 'string' } }, required: ['ok', 'fixed', 'problems_left', 'tests'] } })
return { r, v }
