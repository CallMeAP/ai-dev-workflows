# RESUME — session pause 2026-11-30 ~18:35 (session aa7fe769)

Read this first in a new session. Never re-ask the decisions in section 4.

## 0. First steps after reboot

```bash
cd /home/alex/Entwicklung/bpp
cat handovers/2026-11-30-session-pause/RESUME.md
# christmas mod: current (half-polished) state is live in ~/.claude/mods/christmas-lights
cd ~/.claude/mods/christmas-lights && claude plugin test . && claude plugin validate .   # was: 175 pass, 1 fail
```
Then tell Claude: "read handovers/2026-11-30-session-pause/RESUME.md and resume the christmas track".

## 1. State per track (everything in git is pushed; local HEAD == remote HEAD, checked 18:30)

| Track | Repo / branch | HEAD | MR |
|---|---|---|---|
| BRO-1345 VERA autodiscovery | shared/backend/vera/cockpit `feature/BRO-1345-vera-autodiscovery` | 38f85606 / e29063a17 / d303751 / 326ea5b2f | bpp-shared!291, bpp-backend!576, bpp-vera-connector!189, brokernet-cockpit-ui!1380 (label `BRO-1345`) |
| Comment audit | 19 repos pushed straight to development; open MRs | — | bpp-shared!292, bpp-agent!153, bpp-agent-ui!27 |
| Audit medium fixes | 7 repos `fix/audit-mediums-2026-11-30` | backend 6ac367901 | bpp-backend!577, cheggnet!129, auth!156, agent!154, docana!352, stella!235, shared!293 |
| Cheggnet callback (cockpit) | `fix/cheggnet-callback-contract-id` | 72f66f9a7 | brokernet-cockpit-ui!1382; guide `bpp-cheggnet-connector/__13` pushed (98b2a79) |
| BVS country block (cockpit) | `fix/bvs-boat-country-block` | 349c1df70 | brokernet-cockpit-ui!1383 |
| Release skill halt rule | ai-dev-workflows canonical 0f1a1e2, mirror da2a627 | — | synced |
| **Christmas mod (NOT in git)** | `~/.claude/mods/christmas-lights` | — | none; snapshot here in `christmas/mod-now`, original in `christmas/mod-before-run` |

No backup branches were needed: no repo had unpushed or uncommitted work (only local `Directory.Build.props` redirects in the BRO-1345 backend/vera worktrees, which never get committed).

## 2. What was stopped and where

- Workflow `christmas-mod-v2` (wf_a6f26ee9-3d1), stopped immediately by the user's choice during the last stage **polish**.
  - Done: terminal-band, desktop-backdrop (new `hooks/night-scene.ts`), integrate (85/85 tests then), review-terminal, review-desktop (both "changes").
  - In flight when stopped: **polish** (fixing the reviewers' points). Mod files are in a half-polished state: tests 175 pass / 1 fail, validate passes with warnings.
  - All agent results incl. full review issue lists: `workflows/christmas-mod-v2-results.json`. Script: `workflows/christmas-mod-v2-wf_a6f26ee9-3d1.js`.
- No other background work was running. The local dotnet/rabbit processes (ports 6240-6251) are the user's own demo stack and were left alone.

## 3. Exact resume procedure — christmas track

A fresh session cannot `resumeFromRunId`. Start a new workflow (ultracode) with:
1. **Polish** (re-run from scratch): read `workflows/christmas-mod-v2-results.json` (review-terminal + review-desktop issues), fix them in `~/.claude/mods/christmas-lights`, get tests to 0 fail, re-render previews (`christmas/scratch/render.sh`, `shot.sh`, `render.mjs`; headless Chromium) and look at them.
2. **User's follow-up requests (not started):**
   - no gap row between the snow line and the ice/pond row (screenshot: an empty row and a step in the snow line above the pond);
   - more detailed Christmas tree (more tiers, trunk/stand, garland, twinkling baubles, glowing star, snow on branches) — terminal and desktop;
   - more detailed snowman (cells: three body parts, hat, carrot, scarf, stick arms, waving now and then) — terminal and desktop;
   - more detailed hut (snowy roof with icicles, brick chimney + smoke, framed warm windows with light on the snow, door with wreath, lantern, fence, firewood, path) — terminal and desktop.
3. Checks: `claude plugin validate .`, `tsc -p .`, `claude plugin test .` twice (one flaky failure was seen once before the run).
4. Then sync the mod to the canonical repo + mirror (sync-my-skills: canonical `mods/christmas-lights`, mirror `personal-workflows/apittrich/mods/christmas-lights`), standing approval.
5. User reloads with `/reload-plugins` and `/christmas`.

## 4. Decisions already made by the user (do not re-ask)

- BRO-1345: all design decisions in `handovers/2026-11-30-bro1345/design.md`; MR train opened with unique label `BRO-1345`.
- **No merge into bpp-shared development until the BRO-1341 question is settled with Christoph** (draft note: `handovers/2026-11-30-bro1345/note-to-christoph-bro1341.md`; user sends it). Applies to shared !291, !292, !293, !286.
- Release-skill `"MigrationId"` vs `migration_id` bug: leave it, user discusses with Haslauer.
- CCC: comment on ccc-connector!1 only (done); description note on shared!286 only (done).
- Comment audit: .NET + 3 UI repos pushed to development; bpp-shared as MR only; bpp-agent(-ui) as MRs with label `bpp-agent`.
- Cheggnet TEST password committed: accepted (memory written).
- Mediums: 29.02 always valid; BVS tax per country; Croatia **15 % everywhere, but !577 must not merge before a.klaffenboeck confirms** (note at top of !577); BVS without boat risk keeps throwing (only reachable via API); BVS boats outside AT/DE/HR/SI blocked in backend + cockpit; staging keeps stack traces (comment only); Cheggnet callback built per stage + cockpit sends contractId.
- Cleanup: only the 7 merged worktrees removed (done, +6 GB); stale worktrees, scratch dirs, build output and NuGet cache kept.
- Christmas: stop polish immediately (this pause).

## 5. Decisions taken automatically

- bpp-agent comment-audit changes went into their own MR !153, not into the BRO-1314 bundle !150 (another session works on it).

## 6. Open items / pending actions not yet authorized

- Christmas mod: section 3.
- !577 needs a.klaffenboeck's OK on Croatia 15 % (not pinged; his GitLab login is `aklaffenboeck`).
- Send the BRO-1341 note to Christoph (user).
- bpp-vera-connector main checkout was skipped by the dev pull (local change in `VeraConnectorWebApplicationFactory.cs` overlaps incoming) — user decides.
- 5 checkouts on other branches are behind development (ccc-connector, docana-dashboard, cockpit-ui 543, hotel-ui, ci-components).
- Low/nit audit findings stay in `handovers/2026-11-30-comment-audit/bugs.md`.
- PdfFixtures.cs (bpp-document-analysis) stale AcroForm doc not fixed: the comment-only guard mis-reads `$"""` raw strings.

## 7. Rules in force

- Interactive questions mode ON. Ultracode on for substantive tasks.
- Never write dev/staging/main DBs except via release-skill wrappers; read-only `run-stage-sql.sh --readonly` is fine. VERA prod only via bpp-vera-prod-session with a go per run.
- Git: worktrees, no amend/rebase/reset/stash/force; explicit `git add`; merges are the user's.
- UI MRs: GitLabDuo only; misc MRs label `work-ap`; bpp-agent MRs label `bpp-agent` only, no direct push to agent development.
- Workflow agents never push; the main loop pushes.

## Files here

- `christmas/mod-now/` mod as stopped · `christmas/mod-before-run/` original · `christmas/scratch/` renders, preview scripts, test logs
- `workflows/` christmas + comment-audit scripts, christmas per-agent results
- `comment-audit/` comment-only guard script, raw + chunked suspected-bug lists
