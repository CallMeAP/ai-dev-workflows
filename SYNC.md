# Sync rule

These two locations mirror each other's tracked skill content — `.md` plus the support files a skill invokes (see **Scope**):

- **Canonical (source):** `/home/alex/Entwicklung/ai-dev-workflows`
- **Mirror (published):** `/home/alex/Entwicklung/lipso/agentic-coding-knowledge` — the bpp-* skills live in
  `bpp/skills/<name>/` (de-personalised), NOT under `personal-workflows/apittrich/` and NOT in a repo-level
  `skills/`, which does not exist there. `install.sh` renders from `$here/bpp/skills/$s` and is the authority —
  confirm the path from it rather than from this file. (Corrected 2026-09-22: this said "repo-level `skills/`",
  which has zero tracked files; writing there puts a skill where `install.sh` never looks.) Only personal-only skills
  (`gs-*`, `lipsum-stundenliste`, `sync-my-skills`, `audit-my-memories`, the global session skills
  `interactive-questions-mode-on`, `interactive-questions-mode-off`, `interactive-questions-once`, `pause-and-handover` and `codex-offload`, and the obsolete `bpp-kanban-loop`) remain
  under `personal-workflows/apittrich/skills/`. Another developer's skill synced from here (e.g. nangert's
  `stella-bump-version-staging-mr`) goes to `personal-workflows/<owner>/skills/`, reviewed by its owner.

**Rule:** edit in the source. When source files in scope change, mirror them to
the published copy (source → mirror). Keep both in sync.

**Scope:** top-level `*.md` + the **whole** of `skills/**` — `SKILL.md`, reference `.md`, and the
support files a skill actually invokes (`.sh`, `.py`, …). `.md`-only was the rule until 2026-09-11 and
it shipped broken skills: `lipsum-stundenliste` reached the mirror without `make_stundenliste.py`, so
its documented `python3 …/make_stundenliste.py` failed with "No such file or directory". A skill is
mirrored complete or not at all.

Personal mods under `mods/**` are in scope too: they go to the mirror's `personal-workflows/apittrich/mods/<name>/`,
kept literal (no placeholders), without generated gitignored output such as `.claude-plugin/types/`.
`global/CLAUDE.md` is mirrored to `personal-workflows/apittrich/global/CLAUDE.md`, kept literal.

Still excluded from the **skills** sync: top-level `runAgents.sh` and large binary fixtures — those are not
invoked from the skill directory.

`memory/` is **not** excluded from the mirror: it is gitignored in the canonical repo, but the mirror tracks it
under `personal-workflows/<user>/memory/` (260 files as of 2026-09-22), and SYNC.md previously claimed the
opposite. Memory files are edited in place in both locations, not copied by the skills sync.

**Support files obey the placeholder rule too.** A `.sh`/`.py` under the mirror's shared `bpp/skills/`
carries `{{...}}` exactly like the `.md` does (`start_local_stack.sh` ships `ROOT="{{BPP_ROOT}}"`), and
`install.sh` renders it and preserves the executable bit. Under `personal-workflows/` support files stay
literal, like their `SKILL.md`. **Secret-scan every support file before staging** — executables are
where a stray token would land.

**Placeholders (mirror only).** Files under the mirror's `bpp/skills/` carry `{{BPP_ROOT}}`,
`{{BROKERNET_ROOT}}`, `{{DEV_USER}}`, `{{WORKFLOWS_DIR}}`, `{{KNOWLEDGE_DIR}}` instead of absolute paths, and are
rendered per developer by `./install.sh --env personal-workflows/<user>/paths.env skills <name>`. So a sync to the
mirror must **reverse-render** the local literal paths into placeholders, then verify by rendering back with your own
`paths.env` and diffing against the live skill. Never push literal `/home/<you>/...` paths into `bpp/skills/` — it breaks
`install.sh` for every other developer. The canonical repo keeps literal paths; only the mirror is templated.

**Mirror changes go straight to `main`** (user decision 2026-10-27; until then they went as a `docs/*` branch + MR).
Commit in a temporary worktree off `origin/main`, never in the mirror checkout itself, and push with an explicit
refspec. Exception: another developer's skill under `personal-workflows/<owner>/` still goes as a `docs/*` branch +
MR reviewed by its owner. See **Scope** above for what is excluded.

**Henry overlay (user decision 2026-12-09).** The mirror's `bpp/skills/<name>/` is the shared copy, maintained here
and synced as above. Henry (the job hub on chaslauer's Mac mini) keeps Henry-only changes (Mac, Homebrew, Keychain,
hub infra) in the mirror's `henry/skills/<name>/`, only for skills he changes; `install.sh` with
`SKILLS_OVERLAY=henry/skills` renders those files on top of the shared copy. Each copy names the other in its
`README.md`. Nothing here ever writes `henry/skills/` (Henry exports `henry/` from `~/claude-monitor` with
`rsync --delete`), and nothing copies an overlay over a shared, canonical or live copy: `sync-my-skills` shows
overlays and Henry commits to `bpp/skills/` as a diff, the user picks the generic hunks, and only those are merged.
Every sync also checks mirror → local drift (mirror `origin/main` rendered back vs live, personal mirror copies vs
canonical) before copying anything.

**Manual convention:** nothing auto-syncs. Any agent or human editing one
side must mirror the change to the other before finishing.

**Auto-push allowed (standing approval):** agents may commit and push synced
changes to BOTH remotes without asking each time —
`github.com/CallMeAP/ai-dev-workflows` (`main`) and
`gitlab.com/lipso/internal/agentic-coding-knowledge` (`main`).
Plain pushes only — never `--force`.
