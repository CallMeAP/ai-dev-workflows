---
name: bpp-vera-prod-read-e2e
description: Use when running the READ-ONLY VERA PROD e2e / probe suites in bpp-vera-connector against LIVE production VERA — the [Explicit] VeraProdReadOnly probes (Phase7 person-risk / reconciliation) and the Phase1 smoke connectivity tests. Phrases like "run vera prod read tests", "vera prod read-only e2e", "run the VeraProdReadOnly suite", "phase1 smoke against vera prod", "prove vera prod connectivity". VERA PRODUCTION is involved — a write-access preflight is mandatory before any call.
---

# bpp-vera-prod-read-e2e

## Overview

Runs bpp-vera-connector's **read-only** integration probes against **LIVE PROD VERA**. Because prod is involved, this skill is a discipline gate: **no prod-VERA test runs until the VERA-write gates are verified OFF and the user has given an explicit go for this run, and prod credentials must never be committed.** Runs happen only from the main checkout `/home/alex/Entwicklung/bpp/bpp-vera-connector`, never from a worktree.

**REQUIRED SUB-SKILLS:** `bpp-run-integration-tests` (discovery + run mechanics), `bpp-start-local-stack` (Postgres/Redis/bpp-auth the WebApplicationFactory needs), `bpp-connect-local-db` (only if seeding/DB reads are needed).

**Violating the letter of this preflight is violating the spirit of it.** "Write is probably off" is not "verified off".

## The Iron Rule

```
NEVER invoke a VERA-PROD suite until BOTH VERA-write gates are verified DISABLED:
  FeatureTogglesVeraSync:EnableWriteAccess = false
  VeraIntegrationTesting:VeraWriteTestsEnabled = false
If either is enabled → STOP, report the exact flag states, do NOT run. No exceptions.
```

`VeraReadTestsEnabled` / `VeraSyncTestsEnabled` are test-SCOPE toggles (which fixtures run), **not** VERA-write gates — they MAY be `true` for a read run (see below).

## Step 1 — Write-access preflight (MANDATORY, before ANY prod call)

Verify in the EFFECTIVE config the run uses (`BPP.VeraConnector.NET.App/appsettings.json` defaults, overridden by the git-tracked-but-locally-modified `appsettings.local.json`):

| Flag | Config key | Rule |
|---|---|---|
| **Hard VERA-write gate** | `FeatureTogglesVeraSync:EnableWriteAccess` | **MUST be false.** Blocks EVERY VERA write at the call site — `VeraWriteAccessGuard.IsWriteAccessEnabledOrLog` (`Vera/Services/VeraWriteAccessGuard.cs`) returns false and no-ops; every write op (claim/contract/customer/document/advisor/task API services + all sync-push paths) calls it first and returns early. The `[Explicit]` probes also hard-assert this in `OneTimeSetUp`. |
| **Write-test enabler** | `VeraIntegrationTesting:VeraWriteTestsEnabled` | **MUST be false.** Enables the Phase6 VERA-write fixtures. |
| Sync-test scope | `VeraIntegrationTesting:VeraSyncTestsEnabled` | **MAY be true for a read run.** Enables Phase4/5 sync fixtures, which READ from VERA and write only the LOCAL DB; their VERA-push attempts still short-circuit at the `EnableWriteAccess` guard, so no VERA write occurs. |
| Read-test scope | `VeraIntegrationTesting:VeraReadTestsEnabled` | May be true (required for the read fixtures to run). |

Extract ONLY these booleans — never dump the file (it holds prod creds):

```bash
python3 - <<'PY'
import json
def g(p):
  try: return json.load(open(p))
  except FileNotFoundError: return {}
base=g('BPP.VeraConnector.NET/BPP.VeraConnector.NET.App/appsettings.json')
loc =g('BPP.VeraConnector.NET/BPP.VeraConnector.NET.App/appsettings.local.json')
def eff(sec,key):
  v=loc.get(sec,{}).get(key); return v if v is not None else base.get(sec,{}).get(key)
hard={'EnableWriteAccess':eff('FeatureTogglesVeraSync','EnableWriteAccess'),
      'VeraWriteTestsEnabled':eff('VeraIntegrationTesting','VeraWriteTestsEnabled')}
scope={'VeraSyncTestsEnabled':eff('VeraIntegrationTesting','VeraSyncTestsEnabled'),
       'VeraReadTestsEnabled':eff('VeraIntegrationTesting','VeraReadTestsEnabled')}
for k,v in {**hard,**scope}.items(): print(f'{k} = {v}')
print('WRITE-SAFE' if all(not bool(v) for v in hard.values()) else 'REFUSE: a VERA-write gate is ENABLED')
PY
```

If output is `REFUSE`, STOP and report. Do not "just run Phase1 anyway".

## Step 2 — Main checkout only, and the user's go

Run every command from the main checkout `/home/alex/Entwicklung/bpp/bpp-vera-connector`. A worktree run is
not allowed: `GlobalTestSetup` upserts the `VeraDebugTestConsts` credentials into the shared local DB, so a
worktree's copy overwrites the user's prod credentials there. The main checkout also holds the gitignored
mTLS client cert `App/Certificates/gobrokernet.p12` the PROD token endpoint requires; without it
`TryAddClientCertificate` silently skips mTLS and health returns 503 / reads 500.

Before the first `dotnet test`, show the user the preflight output (Step 1) and the exact commands from
Step 5, and wait for an explicit go for this run. A go covers this run only, not later ones.

## Step 3 — Credentials never get committed (non-negotiable)

Prod creds live in `VeraDebugTestConsts.cs` (seeded into the local DB) and `appsettings.local.json` (VERA URLs + cert password). **Both are git-tracked and NOT gitignored** — a `git add -A` / `git commit -a` would leak prod creds into history.

- **Never** `git add -A`, `git add .`, or `git commit -a` in this checkout. Only explicit `git add <specific-file>`.
- Before every commit: `git status` + `git diff --cached --name-only`; confirm `appsettings.local.json`, `VeraDebugTestConsts.cs`, and the WAF config file are NOT staged.
- Never print, log, or echo cred VALUES. Print only booleans / redacted classifications. Hostnames (public prod URL) are OK; username/password/apikey/clientId/clientSecret/userToken/cert-password are NOT.
- Local config edits made for a run (e.g. flipping a scope toggle, pointing `Vera` at PROD) stay **unstaged** — never revert or commit them either; leave them as-is unless told otherwise.

## Step 4 — Phase1 smoke FIRST (prove connectivity, cheap, read-only)

Always run Phase1 smoke before the full VeraProdReadOnly suite. Phase1 is 16 unauthenticated GET reads (health, search, customer/contract/claim/doc) — it proves the App boots and PROD VERA is reachable **and authenticating (mTLS + token)**, in ~6s when healthy. Only proceed to the full suite once Phase1 is green (or the user green-lights despite failures). Green Phase1 also confirms the cert is in place.

## Step 5 — Run

bpp-vera-connector (`main` and `development`) and bpp-shared all target **net10**, so the build needs no `Directory.Build.props` change.

```bash
# ensure Postgres+Redis (+bpp-auth for authed suites) are up first (bpp-start-local-stack)
cd BPP.VeraConnector.NET

# Phase1 smoke (read-only connectivity) — run FIRST
dotnet test BPP.VeraConnector.NET.Integration.Tests/BPP.VeraConnector.NET.Integration.Tests.csproj -c Debug --filter "FullyQualifiedName~Phase1_Smoke"

# Full read-only prod probes ([Explicit] => must be named explicitly). Space suites ≥60s (bpp-auth 429 trap); ≤3 runs.
dotnet test BPP.VeraConnector.NET.Integration.Tests/BPP.VeraConnector.NET.Integration.Tests.csproj -c Debug --filter "Category=VeraProdReadOnly"
```

`VeraProdReadOnly` probes are `[Explicit]` + inert unless `appsettings.local.json` points VERA at PROD and `ReadTestAnchor:CustomerVeraId` (for anchor-based tests) is set; the discovery probe needs no anchor. Never force `[Explicit]` WRITE tests.

## Phase12 (VeraProdReadOnly autodiscovery): 2nd GoUser token

`CustomerSearch_ReturnsSameBookForEveryGoUserOfTenant` needs `VeraDebugTestConsts.VeraUserToken2` = a 2nd, different
token of the **same** VERA tenant; `GlobalTestSetup` then seeds GoUser `e2e-vera-2` with it. Empty (as committed) ->
the test fails with a message saying so. Never commit a value. Run it through skill `bpp-vera-prod-session`, after
`bash ~/.claude/skills/bpp-vera-prod-session/vera-session.sh selftest` printed `selftest: PASS` and the user's go:

```bash
bash ~/.claude/skills/bpp-vera-prod-session/vera-session.sh test <sel> --token2 <sel2> "Category=VeraProdReadOnly&FullyQualifiedName~Phase12"
```

`<sel>`/`<sel2>` = two rows of one tenant with different tokens (e.g. g&o brokernet; O3's brokers share one token).
The script restores the consts (`VeraUserToken2` empty again) and rebuilds on exit. Never type a token by hand.

## Diagnosing failures (read-only, so never a write risk)

- **Health 503 / reads 500, host TCP-reachable** → **FIRST suspect: missing mTLS cert** `gobrokernet.p12` in `App/Certificates/` (Step 2). Otherwise a VERA token/credential problem. The generic 500 handler masks the inner exception; check the `health` 503 body (`Error` field) or the App server log.
- **Health 503 / reads fail, host NOT reachable (DNS/TCP)** → network/DNS problem. VERA PROD needs **no** VPN (only the mTLS cert + creds); do not ask the user to connect one.
- **`Assert.Ignore` "Vera section points to Dev-Tenant"** → `appsettings.local.json` still on dmz211/uniquare; set the `Vera` section to PROD.
- **bpp-auth down** → only blocks authenticated suites; Phase1 + the debug-endpoint probes are unauthenticated and still run.

## Red flags — STOP

- About to run a prod-VERA test without having printed the two hard-gate flag values → STOP, run the preflight.
- `EnableWriteAccess` or `VeraWriteTestsEnabled` is `true` → STOP, report, do not run.
- About to run from a worktree, or without the user's go for this run → STOP (Step 2).
- `git add -A` / `git commit -a` anywhere in this checkout → STOP, use explicit per-file `git add`.
- Pasting or echoing a cred value → STOP, redact.

## Rationalization table

| Excuse | Reality |
|---|---|
| "Write is surely off, just run it" | Surely ≠ verified. Print the two hard-gate flags first. |
| "VeraSyncTestsEnabled=true means it can write to VERA" | No — sync fixtures write only the LOCAL DB; every VERA-push is gated by `EnableWriteAccess`. Only `EnableWriteAccess` + `VeraWriteTestsEnabled` must be false. |
| "Phase1 is read-only, skip the preflight" | The preflight is the gate for ANY prod call, Phase1 included. |
| "A worktree keeps my main checkout clean" | A worktree run overwrites the prod creds in the shared local DB. Main checkout only. |
| "The user approved the last run" | A go covers one run. Ask again. |
| "I'll `git add -A`, the creds/certs are only local" | The cred files are tracked; `-A` commits them. Explicit add only. |
