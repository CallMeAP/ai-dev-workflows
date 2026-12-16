---
name: codex-offload
description: Use when work should run on OpenAI Codex CLI instead of Claude to save Claude usage — phrases like "use codex", "offload to codex", "low on claude usage", "codex for side jobs", "let codex map / analyse / grep this", "/codex-offload". Covers the safe setup (guarded sandbox, codex-safe wrapper), a dry run first, limit checks, the exact command, strict output schemas, and the "Codex proposes, Claude applies" split. Project-agnostic.
---

# codex-offload

Codex CLI runs on the owner's OpenAI plan, so work done there does not count against the Claude weekly limit. Use it for **reading-heavy jobs that need no network and no repo writes**: mapping documents against a board, analysis, reports, duplicate hunts, sizing proposals, small unrelated checks. Claude keeps: code that must merge, verify, git, anything that needs the network or secrets.

## Preconditions (check once per machine)

```bash
codex --version                       # installed (the owner's install, not yours)
ls ~/.local/bin/codex-safe            # wrapper exists
grep -n 'default_permissions' ~/.codex/config.toml   # "guarded" profile is the default
```
- The **guarded profile** (`[permissions.guarded]` in `~/.codex/config.toml`): filesystem `:root` read, `/tmp` write, `:workspace_roots` `.` write, every secret path (`.ssh`, `.gnupg`, CLI logins, `.codex/auth.json`, `.claude/.credentials.json`, `.git-credentials`, `.npmrc`, keyrings, cloud configs, runner config) `none`; network off.
- **`codex-safe`** refuses `-s/--sandbox`, `--yolo`, `--full-auto`, `--dangerously-bypass-…`, `-p/--profile`, `--ignore-user-config` and `-c` overrides of `default_permissions`, `sandbox_mode` or `permissions.*` (any `-s` mode bypasses the guarded profile), then runs `codex "$@" </dev/null`.
- On Linux the bwrap sandbox needs user namespaces (Ubuntu 24.04: an AppArmor profile for `/usr/bin/bwrap`); a run that fails with "uid map" errors means that is missing — tell the owner, never fall back to no sandbox.
- Optional hard lock (owner, sudo): `/etc/codex/requirements.toml` with `allowed_sandbox_modes` and `deny_read`.
- Setup files in this skill folder: `codex-safe` (copy to `~/.local/bin/`, `chmod +x`, adjust the codex path inside) and `guarded-profile.toml` (merge into `~/.codex/config.toml`, adjust the home path). Installing them is the user's call.
- Missing pieces → stop and tell the user; never install or change sandbox settings without their go.

## Steps

1. **Model tier.** Judgement jobs: the strongest model at medium effort; mechanical jobs: a lighter coding model at low effort (`-m <slug>`, slugs in `~/.codex/models_cache.json`). At 50 %+ of a window go one tier down.
2. **Limits first.** Newest `~/.codex/sessions/**/rollout-*.jsonl`, last line with `payload.rate_limits`: `primary.used_percent` (5 h window), `secondary.used_percent` (week). These figures are only written during a Codex run, so they can be old: if a window's `resets_at` (Unix seconds) is already past, treat that window as 0 %. Effort: `medium` while both are under 50 %, `low` above; at 85 % of the 5 h window do not run Codex — fall back to a cheap Claude model.
3. **Dry run** for every new kind of job: one small input, same command, schema and sandbox. Read the result before the real run (it caught a missing flag on first use).
4. **Prompt file.** Codex reads `AGENTS.md`, not `CLAUDE.md`: put every rule in the prompt — the task, input paths, content rules, "write only in your working folder", "no network", "do not read ~/.ssh, ~/.codex/auth.json or token files", and "set status ok/partial/failed".
5. **Strict output schema** (`--output-schema`): `additionalProperties: false` and every property in `required` at every level; include a `status` enum.
6. **Run** (one working folder per job, outside any repo you care about):
   ```bash
   W=<working dir>; cd "$W"
   timeout 1500 ~/.local/bin/codex-safe -a never exec --skip-git-repo-check -C "$W" \
     -c model_reasoning_effort=<medium|low> --output-schema <schema.json> -o "$W/last.json" \
     --json "$(cat "$W/prompt.txt")" > "$W/events.jsonl" 2> "$W/stderr.log"
   ```
   `-a` goes before `exec`. `--skip-git-repo-check` is needed outside a git repo. **The exit code proves nothing**: read `last.json`, it must parse and have `status` ok/partial; else read `stderr.log` and retry once.
7. **Record** seconds, tokens (`turn.completed` events in events.jsonl) and limits after, for the user's report.
8. **Codex proposes, Claude applies.** Codex has no network and no git: a Claude step (cheap model) applies the JSON (issues, labels, files); an expensive-model checker only where mistakes are costly.
9. **Parallel runs:** Codex runs on OpenAI servers and barely loads the machine; still keep them few (≤ 4) and re-check limits between runs.

## Never

- Print or copy `~/.codex/auth.json`; pass tokens to Codex; let Codex push, merge or call APIs.
- Use `-s` of any kind, `--yolo`, `--full-auto` or the bypass flag, or call the real `codex` binary directly from an agent.
- Point `-C` at a folder with secrets or at the user's home.

## Common mistakes

| Mistake | Reality |
|---|---|
| Trusting exit code 0 | Codex exits 0 on failure; check the schema status. |
| Loose schema | Codex rejects schemas without `additionalProperties: false` and full `required`. |
| Rules only in CLAUDE.md | Codex never sees them. |
| Skipping the dry run | The first real run then fails on a flag, after the cost of starting it. |
| Feeding reference-only chapters | They produce noise items; give Codex the parts that describe buildable work. |
