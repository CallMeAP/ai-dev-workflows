Audience: agents (+ the user)

# Session pause 2026-12-09 16:40 — RESUME

Paused by the user ("pls run /pause-and-handover", then "Stop everything now"). Read this first; never re-ask the
decisions in section 4. Older tracks still have their own RESUME files (linked below).

## 0. First steps after reboot

```bash
cd ~/Entwicklung/bpp
cat handovers/2026-12-09-session-pause/RESUME.md
# check what happened on GitLab while paused:
glab api "projects/lipso%2Fclients%2Fbrokernet%2Fbpp-cypress/pipelines/3175766008" | jq -r .status   # !1398 dev cypress run
for x in bpp-shared:301 bpp-file:168 bpp-backend:589; do r=${x%%:*}; i=${x#*:}; glab api "projects/lipso%2Fclients%2Fbrokernet%2F$r/merge_requests/$i" | jq -r '"\(.references.full) \(.state) \(.detailed_merge_status) pipeline=\(.head_pipeline.status)"'; done
```
Qodana report path in job artifacts: `.qodana/results/gl-code-quality-report.json` (root path gives 404).

## 1. State per track

| Track | Repo / branch | Local vs remote | MR | Next |
|---|---|---|---|---|
| Docs pilot (handbook + agent rules) | bpp-shared `docs/dotnet-handbook` (worktree bpp-shared.worktrees/docs-handbook) | pushed, HEAD d3c8e4c0 | bpp-shared !301 | Duo threads replied+resolved; Qodana fix pushed — confirm 0 findings on new pipeline, then reply on thread a9099766 (posted "will confirm") |
| Docs pilot bpp-file | bpp-file `docs/readme-pilot` (bpp-file.worktrees/docs-readme-pilot) | pushed, HEAD 6c39f0e | bpp-file !168 | Duo 2/2 resolved; Qodana was running — check |
| Shared-rules pointer notes | 17 repos, branch `docs/shared-rules-note` in `<repo>.worktrees/shared-rules-note` | LOCAL ONLY (2 commits each, template 3) | none | push straight to development only after !301 merged AND user's go |
| Local parent CLAUDE.md | ~/Entwicklung/bpp/CLAUDE.md (not in git) | — | — | imports bpp-shared/docs/agents/README.md; verify with /context after !301 merged + bpp-shared pulled |
| bpp-backend !589 (chaslauer's branch) | `fix/dashboard-kpi-fixes` (bpp-backend.worktrees/mr589-dashboard-kpi) | pushed, HEAD c729f62e5 (merge of development) | !589 | all apittrich threads replied/resolved; check new pipeline + Qodana; run Duo round on new commits |
| bpp-cypress follow-up for !589 | `fix/dashboard-kpi-after-589` (bpp-cypress.worktrees/dashboard-kpi-after-589) | LOCAL, b1b8d3a (comment-only) | none | user: "pls push straight to bpp-cypress dev once MR 589 is merged" |
| Skills fixes (Henry overlay, fixes, Which-skill-when README) | mirror worktree agentic-coding-knowledge.worktrees/skills-overlay (detached, 455eb2b); canonical ai-dev-workflows main 34b9a7e | LOCAL, unpushed | — | show the user the diff, then push both (standing approval after review); live ~/.claude/skills already edited |
| Dev dashboards rebuild | bpp-shared-template `feature/dev-dashboard-template` (worktree dev-dashboard-template) | DIRTY, 7 files (template step in flight, partial) | — | re-run from the template step |
| Cypress coverage audit | bpp-cypress `test/coverage-gaps-2026-12` (worktree coverage-gaps-2026-12) | 1 local commit 0792f8b + 9 untracked specs (partial) | — | re-run Write stage (map done) |
| Document renderer | design research done, DESIGN not written | handovers/2026-12-09-document-renderer/research-*.md | — | see section 3 + user instruction |
| Seasons mod | see handovers/2026-12-08-session-pause/RESUME.md | wallpapers done; Validate fix step was in flight | — | rerun validate-fix → gnome-timer → sheet → final review; then by-season symlinks |
| BRO-1355 dev Cypress | cockpit !1398 MERGED 16:28; deploy ok; schedule played → pipeline 3175766008 (was running) | — | — | report ✔/✖ of the chat deep-link spec |

Backup branches: see section 8 (added after push).

## 2. What was stopped and where

- wf_eb0496db-51b (seasons, task wu38nxi2l): wallpapers DONE; Validate `validate-fix` IN FLIGHT; gnome-timer, sheet, final-review NOT STARTED. Results: workflows/seasons-wf_eb0496db-51b.results.json.
- wf_c9205c42-268 (dashboards rebuild, task w721fxyhi): Template step IN FLIGHT (partial, uncommitted edits in bpp-shared-template dev-dashboard-template worktree); 8 repo rebuilds + reviews NOT STARTED. Script: workflows/dashboards-rebuild.js.
- wf_86339b8b-249 (document-renderer design, task wvo98yrw1): research cms/libs/leak/templates DONE (results json + handovers/2026-12-09-document-renderer/research-*.md); Design IN FLIGHT; Critic NOT STARTED. Script: workflows/document-renderer-design.js.
- wf_7b538049-0d2 (cypress audit, task wgzo8gypo): Map (4 areas) DONE (flows in results json); Write b0/b1/b2 IN FLIGHT (specs partly written, one ran against dev); Review NOT STARTED. Script: workflows/cypress-audit.js.
- bntkj1syr (watch-1398.sh): had already played the schedule; stopped while waiting for pipeline 3175766008. Not needed again — just read the pipeline.
- Completed today (results kept): wf_31ceb066-88a (!589 prev-period, pushed), wf_953f8251-498 (skills fixes, local), wf_27c8b9da-cae (shared-rules notes, local), wf_f2946493-50c (!301 Duo/Qodana, pushed), wf_b045dd29-751 (dashboards audit), wf_d669c713-57b (skills audit), wf_75fe4eee-7cf (ideas scout).

## 3. Resume procedure

A new session cannot `resumeFromRunId`. Relaunch from the copied scripts and pass finished results via args/the files:
- **Workflow briefs MUST carry the PROVENANCE block** (memory workflow-agents-obey-latest-user-message): quote the latest typed user message verbatim and say what it was, then quote the dialog answers below verbatim. Agents never push; main loop pushes, replies, resolves.
- Dashboards: relaunch workflows/dashboards-rebuild.js (PROVENANCE already in it; update the "typed messages" list). First look at the dirty template worktree: keep or discard the partial edits (no reset: `git checkout -- <file>` only on files the agent created today, or continue from them).
- Document renderer: USER (verbatim, 2026-12-09 pause answer): "pls make sure .net document renderer is built all the way through not only design phase pls confirm". So after DESIGN (re-run design + critic from research results), continue: create repo bpp-document-renderer (new GitLab repo = outward action → confirm creation once), scaffold from bpp-shared-template, port templates (Handlebars.Net + Playwright/PuppeteerSharp), keep the 33 connector endpoints, compare harness vs jsreport, dev dashboard (last renders, failed renders, re-render; grid standard), docs per handbook, MRs. Several workflows.
- Cypress: relaunch with a continuation that skips Map (feed flows from results json) and re-runs Write for the 3 batches; check the 9 untracked specs first.
- Docs rollout: USER (verbatim, same answer): "also same for https://gitlab.com/lipso/clients/brokernet/bpp-file/-/merge_requests/168 pls continue through all affected/targeted repos" → run the bpp-file pilot pattern (README, slim CLAUDE.md, MR template, history/, delete agent-recipe copies per handovers/2026-12-09-dotnet-docs-audit/rollout-delete-list.md) for the remaining 12 targeted repos, one MR each, plus the separate stage-config parity and i18n parity test MRs. Duo + Qodana round on each MR.
- Code audit (queued, not started): .NET + Angular UIs, MR per repo, no bpp-agent, known-false-positive list per repo, dedupe vs earlier rounds, bpp-doci LAST. Scout: handovers/2026-12-09-ideas-scout/code-audit.md.

## 4. Decisions already made by the user (do not re-ask)

- Docs: handbook in bpp-shared docs/handbook/, agent recipes centrally in bpp-shared docs/agents/ (removed from other repos), Audience line on every doc, English docs/German comments, hotfix MR + back-merge, bump rule "no hard rule; normally /bpp-bump-shared-version; consumer MR may bump by hand", link skills in agentic-coding-knowledge.
- Shared-rules notes: all .NET repos except bpp-doci (bpp-agent included); "pls wait for go and then push straight to dev in each affected repo". Worktree gap: parent-folder ~/Entwicklung/bpp/CLAUDE.md (done) + handbook tip.
- Dev dashboards: copied template in bpp-shared-template (dummy dashboard with guidelines; unified login proxy; dashboard-only files in their own folder like vera); all dashboards at once; login from ~/bpp-dev-login.env (NEVER print; "key: value" format); stages keep as is; German with umlauts; cca/ccc on their MR branches; external-mail-setup in scope; auto-refresh off; JWT/BaseURL localhost-only; grids auto-load first page 25 rows created desc = standard; Quick view default, Expert keeps everything, "Was möchtest du tun?" jump-in.
- Document renderer: name bpp-document-renderer; replaces jsreport AND bpp-js-report-connector (keep 33-endpoint contract); check whether brokernet-document-cms can go too; Chromium OK, reuse handlebars templates; OSI libs preferred, source-available only if clearly better; full dev dashboard; follow docs audit; ignore jsreport licence deadline (handled elsewhere); full build, not only design.
- Cypress audit: cockpit + Stella app; gap matrix + specs; MRs after go.
- Code audit: as in section 3.
- Skills: bpp/skills = shared (apittrich), Henry overlay henry/skills/<name> only for his changes; mirror README "Which skill when" + handbook link.
- !589: previous period restricted to MTD/YTD shapes (week starting Mon 1st compares with the days before); bpp-cypress follow-up pushed to dev after merge.
- Duo + Qodana: on every MR I/workflows open, fix, reply, auto-resolve (memory workflow-mrs-handle-duo-and-qodana).

## 6. Open items / pending outward actions

- **!589 previous-period blind spot — FIRST TASK AFTER RESUME.** In a month starting on Monday, "This month" days 1-7 compares with the days before (cockpit sends identical windows for "This week" and "This month"); a custom range from the 1st inside one month still gets the calendar shift. The !589 reply did not mention this. USER (verbatim, 2026-12-09): "pls add this to handover to investiagte afetr resume with direct fix to dev in affected repos". So: investigate, then fix directly on development in the affected repos (likely brokernet-cockpit-ui sends the period kind, e.g. a `zeitraum`/period-type query param, and bpp-backend DashboardKpiPeriod.PreviousPeriod uses it instead of guessing from the window; drop the Monday tie-break; tests unit + e2e; migration guide for the new query param; cockpit spec). Check first whether !589 is merged (fix on development) or still open (then coordinate with chaslauer's branch). Direct push to development = user-authorised by that quote.
- Skills: open audit questions Q2-Q8 (tag-and-release, daily-audit, kanban-loop/local-stack, stella-bump copies, review step, teams-message) — handovers/2026-12-09-skills-audit/SUMMARY.md.
- Dashboards: login proxy origin — commit e522189 says "only developers get a JWT"; CORS reason unverified.
- jsreport scout: committed secrets in bpp-js-report-connector (encodedAuth) and brokernet-document-cms (admin pw, cookie secret, licence key) — rotate; never copy.
- User must rotate the dev login password (it was printed into the transcript on 2026-12-09).
- BRO-1350: user runs handovers/2026-12-08-bro1350/investigate-prod.sql on main.
- **Seasons: 2 new steps before the final validation** (user 2026-12-09, after the pause; run on resume, not now):
  1. Hidden fox easter egg: an original small fox with a scarf (scarf colour follows the season), hidden once in EVERY one of the 47 scenes, small (about 0.3-0.5% of the width), half covered, in a different spot per scene. NOT Waldo's look (copyrighted character): no red-and-white stripes, no bobble hat, no round glasses. Spoiler list (scene → x,y) in handovers/2026-12-01-christmas-scenes/fox-spoilers.md.
  2. Triple-WQHD panoramas: 7680x1440, 3 different finished WQHD scenes of the same season side by side (`magick a.png b.png c.png +append`), no stretching or distortion; to ~/Pictures/wallpapers/seasonal/triple-wqhd/. GNOME setting for the user: picture-options='spanned'. The GNOME timer stays UNCHANGED ("Files only").
  Then the validate step (also checks the new files: size 7680x1440, fox present once per panel, contact sheet) → GNOME timer → sheet → final review. Rejected: literal stretch (3x distortion) and native 16:3 render (the scenes use xMidYMid slice and would lose 2/3 of their height).
- Seasons: by-season wallpaper symlinks after the workflow (see 2026-12-08 RESUME "Queued").

## 7. Rules in force

Never print/commit secrets; never write dev/staging/main DBs (user runs SQL in pgAdmin); VERA prod read-only with go; no amend/rebase/reset/stash/force; explicit git add; merges are the user's; workflow agents never push; UI MRs GitLabDuo only; misc MRs label work-ap; bpp-agent MRs label bpp-agent only; questions mode ON.

## 8. Backup branches
- **REFRESHED 20261209-1718** (after the seasons fox/panorama steps were added): same 22 repos, branch names with suffix -20261209-1718; they carry this final handover. Use these, the 1637/1638 ones are older copies.

First round (pushed 16:37-16:38, each holds HEAD + uncommitted work + this handover under handover/)
- bpp-shared-template dev-dashboard-template (dirty template step): backup/feature-dev-dashboard-template-20261209-1637 ff946a3d6
- bpp-cypress coverage-gaps-2026-12 (1 commit + 9 untracked specs): backup/test-coverage-gaps-2026-12-20261209-1637 92960a88f
- bpp-cypress dashboard-kpi-after-589: backup/fix-dashboard-kpi-after-589-20261209-1637 65865aada
- agentic-coding-knowledge skills-overlay (455eb2b): backup/detached-455eb2b-20261209-1637 25c757103
- ai-dev-workflows main (34b9a7e): backup/main-20261209-1637 51c35f983
- 17 x shared-rules-note: backup/docs-shared-rules-note-20261209-1637/1638 in bpp-agent, arag, auth, backend, cca, ccc, chat, cheggnet, external-mail, fiab, hora, id-austria, mac-monitor, push, shared-template, stella, vera
- No secret-file paths were left out (none changed). No auto-created MRs found right after the push — check once more after resume (`merge_requests?state=opened` with source_branch backup/*) and close them.
- Restore: `git switch -c <name> origin/<backup-branch>` or `git checkout origin/<backup-branch> -- <path>`.
