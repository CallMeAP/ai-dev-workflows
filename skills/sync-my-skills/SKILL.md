---
name: sync-my-skills
description: Use when publishing or syncing personal skills from the runtime skills directory into the canonical skills repo and its published mirror — phrases like "sync my skills", "publish this skill", "push my skills to the repo", "sync-my-skills", "did my new skill make it into the repo", "mirror my skills". Project-agnostic; works from any cwd.
---

# Sync personal skills into the canonical repo (+ mirror)

## Overview

Copies personal skills from the live runtime skills directory (`/home/alex/.claude/skills/`) into the canonical skills repo, mirrors them to the published copy, and pushes **both** remotes. It is **additive/update-only** — it never deletes and never overwrites newer repo content.

**`SYNC.md` in the canonical repo is the source of truth.** Read it at runtime and obey it — it defines the canonical→mirror rule, the tracked-file scope, and the standing push approval. Do not hardcode assumptions this file might contradict; SYNC.md wins.

Canonical repo: `/home/alex/Entwicklung/ai-dev-workflows` (remote `main`). SYNC.md names the published mirror and both remotes.

## The two remotes have different contracts

They are **not** two copies of the same thing. Sending the wrong shape to either one breaks it.

| | **Canonical — GitHub, private** | **Mirror — GitLab, team-shared** |
|---|---|---|
| Repo | `github.com/CallMeAP/ai-dev-workflows` | `gitlab.com/lipso/internal/agentic-coding-knowledge` |
| Content | **1:1 literal copy** of the live skill — absolute paths, this machine's username, ready to run | **developer-agnostic**: `{{BPP_ROOT}}`, `{{BROKERNET_ROOT}}`, `{{DEV_USER}}`, `{{WORKFLOWS_DIR}}`, `{{KNOWLEDGE_DIR}}` |
| Where bpp-* skills go | `skills/<name>/` | `bpp/skills/<name>/` (shared) — **deliberately a different path, do not "fix"** |
| Where personal skills go (`gs-*`, `lipsum-stundenliste`, `sync-my-skills`, `audit-my-memories`, `bpp-kanban-loop` [obsolete]) | `skills/<name>/` | `personal-workflows/apittrich/skills/<name>/` — **never** the shared `bpp/skills/` |
| Someone else's skill (`stella-bump-version-staging-mr` — nangert) | `skills/<name>/` | `personal-workflows/<owner>/skills/<name>/` — keep the owner's path and README; name the owner as reviewer on the MR |
| Per-skill `README.md` | not used | **required** — see below |
| How it ships | direct `git push` to `main` (standing approval) | **direct push to `main`** (standing approval, user decision 2026-10-27) — except someone else's skill, which still goes as `docs/*` branch + MR to its owner |

**The two shared-skill paths differ on purpose.** Canonical keeps a top-level `skills/`; the mirror
nests them under `bpp/skills/` (moved 2026-09-14), because the mirror also carries `angular/`,
`.net/` and `personal-workflows/` and the shared skills are BPP-specific. **Do not "align" the two.**
A sync that writes a `bpp-*` skill to the mirror's top-level `skills/` puts it where `install.sh`
does not look, and every other developer's `install.sh … skills all` silently stops seeing it.
The mirror's `install.sh` is the authority for this path — read it, do not assume (step 2).

**Henry overlay — two copies, neither overwrites the other** (user decision 2026-12-09). `bpp/skills/<name>/` is the
shared copy, maintained by apittrich. Henry (the job hub on chaslauer's Mac mini) keeps Henry-only changes (Mac,
Homebrew, Keychain, hub infra) in `henry/skills/<name>/`, only for skills he changes; `install.sh` with
`SKILLS_OVERLAY=henry/skills` renders the overlay's files on top of the shared copy. Rules for this skill:
- **Never write into `henry/skills/`.** `henry/` is exported from `~/claude-monitor` with `rsync --delete`; a file
  added only in the repo is gone after Henry's next export. A Henry-only change of yours goes to chaslauer.
- **Never copy an overlay into the live skill, canonical or `bpp/skills/`.** Show it as a diff (step 4) and let the
  user pick the generic parts; those go into live → canonical → shared copy like any edit.
- **Henry commits to `bpp/skills/`** (author `Henry (…)`) are the same case: diff, user picks, then 3-way merge into
  live. Generic hunks stay shared; Henry-only hunks belong in the overlay (ask chaslauer to move them there).
- When an overlay exists, its `README.md` names the shared copy and the shared skill's `README.md` names the
  overlay (`Henry overlay: henry/skills/<name>/`).

**Machine config vs. identity — the call you will get wrong if you skim it.** A path is machine
config and becomes a placeholder: `/home/alex/Entwicklung/bpp` → `{{BPP_ROOT}}`, and a username
*inside a filesystem path* (`dev/apittrich/`) → `{{DEV_USER}}`. A username naming a **real person**
is not machine config and stays literal: MR reviewers (`apittrich` for .NET/backend repos,
`chaslauer` for Angular/frontend), "maintained by nangert" attributions, Jira/GitLab handles in
prose. Blanket-replacing those breaks the reviewer logic. Ambiguous → leave it and say so.

**Every skill carries its own `README.md` — personal ones too.** For a skill under
`personal-workflows/<user>/skills/` the README sits *beside* the skill and does **not** template it:
the skill keeps its literal paths and real usernames. Same headings as a shared one — placeholders
(usually "none"), prerequisites, repo layout it assumes, shell/OS assumptions, how to install it by
hand, and a verification step. **Write it for your own skills only.** Writing one for someone else's
means guessing their intent; ask the owner instead.

Why this is a rule: a personal skill authored on macOS, using BSD `sed -i ''` six times and paths
from before a repo became a monorepo, was installed onto a Linux machine with nothing warning anyone.
It did not error — it edited nothing, or the wrong file.

**Every shared skill carries its own `README.md`** naming the placeholders it uses, the prerequisites
it assumes (authenticated `glab`, `jq`, `psql`, a running local stack, a sibling checkout, VPN, a
`QODANA_TOKEN`, …), anything still developer-specific after install, and the `install.sh` line.
`install.sh` skips `README.md` when rendering, so this text costs no tokens at invocation time —
which is exactly why it must **not** be folded into `SKILL.md`. **A new skill is not ready for the
shared remote until its README is written.**

## When to Use

- "sync my skills", "publish this skill", "push my skills to the repo", "mirror my skills"
- After creating or editing a skill under `/home/alex/.claude/skills/` and wanting it in the repo.
- Verifying whether a local skill is already synced ("did X make it into the repo").

## Argument (optional)

- **`sync-my-skills <skill-name>`** → sync just that one skill directory.
- **No argument** → diff every skill under `/home/alex/.claude/skills/` against its repo copy and sync everything **new or changed**. Report per skill: **new / updated / unchanged**.

## Steps

### 1. Read SYNC.md first — obey it

```bash
cat /home/alex/Entwicklung/ai-dev-workflows/SYNC.md
```

If **SYNC.md is missing** → STOP and report; do not sync (you cannot know the mirror rule or push approval). Everything below follows the current SYNC.md; if it and this skill disagree, **SYNC.md wins**.

### 2. Discover where skills live in each repo (don't hardcode)

Both repos contain **several** directories named `skills` (the mirror has `bpp/skills`,
`.net/bpp-stella/skills` and one per developer under `personal-workflows/`). Take the one that
actually holds the `bpp-*` skills, never the first `find` hit.

Canonical — a top-level `skills/`:

```bash
find /home/alex/Entwicklung/ai-dev-workflows -maxdepth 2 -type d -name skills -not -path '*/.git/*'
```

Mirror — ask `install.sh`, which is the renderer and therefore cannot drift from the truth:

```bash
grep -n 'render_tree "$here' /home/alex/Entwicklung/lipso/agentic-coding-knowledge/install.sh
```

The path it renders from **is** the mirror's shared skills root. At time of writing: canonical
`ai-dev-workflows/skills/`, mirror `agentic-coding-knowledge/bpp/skills/`, personal skills in the
mirror at `.../personal-workflows/apittrich/skills/` — **but confirm from the repo, don't trust this
line.**

### 3. Pre-flight both repos

For the canonical repo and the mirror's repo:
- Confirm branch is the one SYNC.md says to push (`main`) and note any **unrelated** dirty files — they must NOT be swept into the sync commit (stage explicitly, step 6).
- `git -C <repo> fetch -q` so the newer-than check (step 4) sees remote state.

### 4. Per-skill diff + drift guard

For each in-scope skill, compare the live copy to the repo copy:

- **No repo copy** → **new**.
- **Differs** → decide direction by mtime/content. If the **repo copy is newer** than the live one (repo→local drift — someone edited the repo copy since), **STOP and report that skill**; do not overwrite. Sync is local→repo only.
- **Identical** → **unchanged**, skip.

**Mirror → local drift check (every run, before copying anything).** Step 4 above compares live with canonical
only, so edits made straight in the mirror (Henry, colleagues) and canonical commits that never reached the mirror
stay invisible. After `git -C "$MIRROR" fetch -q origin`, for every skill in scope:

```bash
K=/home/alex/Entwicklung/lipso/agentic-coding-knowledge; T=$(mktemp -d)
git -C "$K" archive origin/main install.sh bpp/skills personal-workflows/apittrich | tar -x -C "$T"
# shared: render origin/main's copy back with your paths, then diff against live (README.md is mirror-only)
HOME="$T/h" bash "$T/install.sh" --env "$T/personal-workflows/apittrich/paths.env" skills all >/dev/null
# ~ / $HOME vs the literal home path is not drift
norm() { sed -E 's#("\$HOME"|\$\{HOME\}|\$HOME|~)/#/home/alex/#g' "$1"; }
same() { local f
  [ "$(cd "$1" && find . -type f ! -name README.md ! -path '*/__pycache__/*' | sort)" = "$(cd "$2" 2>/dev/null && find . -type f ! -name README.md ! -path '*/__pycache__/*' | sort)" ] || return 1
  for f in $(cd "$1" && find . -type f ! -name README.md); do cmp -s <(norm "$1/$f") <(norm "$2/$f") || return 1; done; }
for s in "$T"/h/.claude/skills/bpp-*/; do n=$(basename "$s")
  [ -d "$HOME/.claude/skills/$n" ] || { echo "MIRROR-ONLY $n"; continue; }
  same "$s" "$HOME/.claude/skills/$n" || echo "DIFFERS $n"
done
# personal: literal, compare with canonical
for d in "$T"/personal-workflows/apittrich/skills/*/; do n=$(basename "$d")
  same "$d" "/home/alex/Entwicklung/ai-dev-workflows/skills/$n" || echo "DIFFERS personal $n"
done
# Henry overlays
git -C "$K" ls-tree -d --name-only origin/main henry/skills/ 2>/dev/null
rm -rf "$T"
```

The mirror checkout is often on another branch, so this reads `origin/main` through `git archive`. `MIRROR-ONLY`
is a colleague's shared skill you do not run (e.g. `bpp-tag-and-release`): report it, do not install it here.
For each `DIFFERS`:
- `git -C "$K" log --format='%h %an %ad %s' --date=short origin/main -- bpp/skills/<name>` → find the last commit
  that came from this sync. Commits after it by someone else (Henry, a colleague) are **mirror → local drift**.
- Show the user that diff, hunk by hunk, with a classification: **generic** (shared copy + live + canonical) or
  **Henry-only** (overlay; ask chaslauer). Apply only what the user picks: 3-way merge into live (base = mirror at
  the last sync commit, rendered), then canonical. Never overwrite either side wholesale.
- Personal `DIFFERS` → canonical has commits the mirror lacks, or the reverse; report and sync forward after the
  user's go.
- Each `henry/skills/<name>`: `diff -r` against `bpp/skills/<name>` and show it the same way. Never copy it.

### 5. Copy verbatim (live → canonical → mirror)

For each new/updated skill:
- Copy the skill directory into canonical **verbatim**.
- Mirror to the published copy per **SYNC.md's scope** — top-level `*.md` plus the **whole** of
  `skills/**`, including the `.sh` / `.py` a skill actually invokes. **Mirror a skill complete or not
  at all**: a `SKILL.md` whose sibling script is missing fails at the first command with "No such file
  or directory". SYNC.md governs the exclusions (`memory/`, `runAgents.sh`, large binary fixtures).
- **Reverse-render on the way to the mirror** — a `bpp-*` skill goes to the shared `bpp/skills/` with every
  machine path turned back into a placeholder. Then **verify by rendering back** and diffing against the
  live skill:
  ```bash
  NAME=bpp-create-mr                                    # the skill being synced
  K=/home/alex/Entwicklung/lipso/agentic-coding-knowledge
  set -a; . "$K/personal-workflows/apittrich/paths.env"; set +a
  sed -e "s|{{BPP_ROOT}}|$BPP_ROOT|g" -e "s|{{BROKERNET_ROOT}}|$BROKERNET_ROOT|g" \
      -e "s|{{DEV_USER}}|$BPP_DEV_USER|g" -e "s|{{WORKFLOWS_DIR}}|$WORKFLOWS_DIR|g" \
      -e "s|{{KNOWLEDGE_DIR}}|$KNOWLEDGE_DIR|g" "$K/bpp/skills/$NAME/SKILL.md" \
    | diff - "$HOME/.claude/skills/$NAME/SKILL.md"
  ```
  Only `~`/`$HOME` vs the literal `/home/alex/...` may differ. A placeholder that renders to the wrong
  path is worse than the hardcoded value it replaced. Then confirm nothing leaked:
  `grep -rn '/home/' "$K/bpp/skills/"` must be empty.
- **New shared skill** → write its `bpp/skills/<name>/README.md` in the same change. A skill reaching the
  shared remote without one is incomplete.
- **Personal skill** (`gs-*`, `lipsum-stundenliste`, `sync-my-skills`, `audit-my-memories`, `bpp-kanban-loop` [obsolete]) → mirror copy goes to
  `personal-workflows/apittrich/skills/<name>/`, literal paths, no placeholders — but **with a
  `README.md` beside it** (see above). Never de-personalise it and never move it into the shared
  `bpp/skills/`.
- **Personal mod** (`/home/alex/.claude/mods/<name>/`) → canonical `mods/<name>/`, mirror
  `personal-workflows/apittrich/mods/<name>/`, literal, with a short `README.md`; skip `.claude-plugin/types/` (generated).
- **Support files carry the same contract as the `.md`.** Under the shared `bpp/skills/` a `.sh`/`.py`
  gets the same reverse-render (`start_local_stack.sh` ships `ROOT="{{BPP_ROOT}}"`); `install.sh`
  renders it and preserves the executable bit. Under `personal-workflows/` it stays literal.
  **Secret-scan every support file before staging** — executables are where a stray token lands, and
  a widened scope puts them in a shared repo for the first time.
- **Secret scan** every copied file before staging — grep for obvious credentials:
  ```bash
  grep -rInE '(BEGIN [A-Z ]*PRIVATE KEY|glpat-|ghp_|xox[baprs]-|AKIA[0-9A-Z]{16}|password\s*[:=]|secret\s*[:=]|api[_-]?key\s*[:=]|Bearer [A-Za-z0-9._-]{20,})' <copied-skill-dir>
  ```
  **Manually read every flagged line — the scan flags candidates, not verdicts.** STOP and sync nothing only when a match is an **actual credential value**. A *documented* pattern is not a secret: a skill that teaches credential handling (this one included — its own scan regex self-matches), a placeholder like `password: <yours>`, or example code showing `api_key=` will trip the grep. Those are expected; note them and proceed.

### 6. Commit both repos (explicit adds only)

Stage only the synced skill paths — never `git add -A` (unrelated dirty files must stay out):

```bash
CANONICAL=/home/alex/Entwicklung/ai-dev-workflows
git -C "$CANONICAL" add "skills/$NAME/"
git -C "$CANONICAL" commit -m "chore(skills): sync $NAME from personal skills"
```

The mirror goes straight to `main` (user decision 2026-10-27, no MR). The mirror checkout is often on
another branch or carries unrelated dirt, so commit in a temporary detached worktree off `origin/main`
— never in the checkout itself:

```bash
MIRROR=/home/alex/Entwicklung/lipso/agentic-coding-knowledge
WT=$MIRROR.worktrees/sync-$(date +%Y%m%d-%H%M%S)

git -C "$MIRROR" fetch -q origin
git -C "$MIRROR" worktree add --detach "$WT" origin/main
# copy / reverse-render the synced skills into "$WT" (step 5), then:
git -C "$WT" add "personal-workflows/apittrich/skills/$NAME/"   # or bpp/skills/$NAME/ for a shared one
git -C "$WT" commit -m "docs(skills): sync $NAME from personal skills"
```

**Exception — someone else's skill** (`personal-workflows/<owner>/…`, e.g. nangert's): keep the old path,
`git -C "$WT" switch -c "docs/<topic>"`, push that branch and open an MR with the owner as reviewer.

Commit trailer on both: the attribution lines Claude Code supplies for the current session. Never
hard-code a model name — it goes stale with the next model release.

### 7. Push both remotes (standing approval)

SYNC.md grants standing approval to push both remotes straight to `main`. **Plain pushes only, never
`--force`:**

```bash
git -C "$CANONICAL" push                                  # canonical: straight to main
git -C "$WT" push origin HEAD:refs/heads/main             # mirror: straight to main, explicit refspec
git -C "$MIRROR" worktree remove "$WT"                    # no --force
```

If the mirror push is rejected because `origin/main` moved: `git -C "$WT" pull --rebase origin main` is
**not** allowed (no rebase) — instead `git -C "$WT" fetch origin && git -C "$WT" merge origin/main`,
re-run the render-back check, push again. Only for someone else's skill (exception above) open an MR
via `glab api --method POST "/projects/lipso%2Finternal%2Fagentic-coding-knowledge/merge_requests"`
(`glab mr create` is unreliable here) with the owner as reviewer, and never merge it yourself.

### 8. Verify + report

Confirm each remote received the commit and report per-skill status:

```bash
git -C <canonical> log origin/main -1 --oneline
git -C <mirror-repo> log origin/main -1 --oneline
```

Report: `new: […]`, `updated: […]`, `unchanged: […]`, `skipped (repo newer): […]`, plus both pushed SHAs.

## Quick Reference

| Step | Action |
|---|---|
| Rule | `cat .../ai-dev-workflows/SYNC.md` — obey it; missing → STOP |
| Skills path | canonical `skills/`, mirror `bpp/skills/` — **asymmetric on purpose**; confirm both per step 2, don't hardcode |
| Diff | live `/home/alex/.claude/skills/<name>` vs repo copy → new/updated/unchanged |
| Drift | repo copy newer → STOP, don't overwrite. Mirror → local drift check every run: render mirror back, diff vs live; Henry/colleague commits → hunk diff, user picks, 3-way merge |
| Henry overlay | `henry/skills/<name>/` is Henry's; never write it, never copy it over; show it as a diff |
| Copy | **canonical = verbatim literal**; **mirror = reverse-rendered to `{{…}}`** + per-skill `README.md` |
| Placeholder check | render mirror copy back with `paths.env`, diff vs live; `grep -rn '/home/' bpp/skills/` empty |
| Personal skills | canonical `skills/`, mirror `personal-workflows/apittrich/skills/` — never shared `bpp/skills/` |
| Scope | top-level `*.md` + all of `skills/**` incl. support scripts; mirror a skill complete or not at all |
| Secrets | grep copied files, **support scripts included**; read each hit; real credential → STOP (documented patterns are fine) |
| Commit | explicit `git add <paths>`, the session's attribution trailer |
| Push | canonical: plain `git push` to `main`. Mirror: temp worktree off `origin/main` → `push origin HEAD:refs/heads/main`. Someone else's skill: `docs/*` + MR to the owner. Never `--force` |

## Common Mistakes

- **Skipping SYNC.md** → it owns the mirror rule, scope, and push approval; read it every run. Missing → STOP.
- **Hardcoding the repo skills subpath** → discover it from an existing synced skill; layouts move.
- **`git add -A`** → sweeps unrelated dirty files into the sync commit. Stage only the synced skill paths.
- **Deleting repo skills that aren't local** → never. Sync is additive/update-only; deletions are a manual user action.
- **Overwriting a newer repo copy** → repo→local drift means someone changed the repo; STOP and report, don't clobber.
- **Committing secrets** → scan copied files first; a skill may have accreted a token/key.
- **Syncing only the canonical side** → SYNC.md requires the mirror too; both must move together.
- **Pushing literal `/home/<you>/...` paths into the mirror's shared `bpp/skills/`** → `install.sh` renders placeholders, so a hardcoded path silently installs your machine's layout on someone else's. Reverse-render, then render back and diff.
- **Blanket-replacing every username with `{{DEV_USER}}`** → reviewer names and "maintained by" attributions are real people, not machine config; replacing them breaks the reviewer logic.
- **Committing in the mirror checkout itself** → it is often on another branch or has unrelated dirt; use a temp worktree off `origin/main` and push by explicit refspec.
- **A personal skill published without a README** → the installing developer gets no shell-dialect, layout or verification information at all, and personal skills are exactly the ones authored against one machine. Write it for your own; ask the owner for theirs.
- **A new shared skill without its `README.md`** → the installing developer has no way to know its placeholders or prerequisites. Write it in the same change.
- **Putting setup text inside `SKILL.md`** → `install.sh` renders `SKILL.md` into the runtime, so it costs tokens on every invocation. It belongs in the sibling `README.md`, which `install.sh` skips.
- **`--force`** → never, on either remote.

## Red Flags — STOP

- **SYNC.md missing** → STOP; you can't know the mirror rule or push approval.
- About to `git push --force` on either remote → STOP.
- About to push someone else's skill (`personal-workflows/<owner>/`, owner ≠ apittrich) straight to the mirror's `main` → STOP; that one still goes as `docs/*` + MR to its owner.
- A `{{PLACEHOLDER}}` about to reach the **canonical** repo, or a literal `/home/...` path about to reach the mirror's shared `bpp/skills/` → STOP; you have the two contracts swapped.
- About to write a `bpp-*` skill to the mirror's **top-level** `skills/` → STOP; the mirror's shared root is `bpp/skills/`. The old path is not tracked any more and `install.sh` will not find the skill.
- About to `git add -A` / commit with unrelated dirty files staged → STOP; explicit paths only.
- Repo copy is **newer** than the local skill → STOP; report drift, do not overwrite.
- A secret-scan hit that, on reading the line, is a **real credential value** (not a documented pattern/placeholder/regex) → STOP; sync nothing until it's cleared.
- About to **delete** a repo skill because it's not local → STOP; sync never deletes.
- About to write into `henry/skills/`, or to copy an overlay or a Henry commit over a live/canonical/shared copy without the user picking the hunks → STOP.
