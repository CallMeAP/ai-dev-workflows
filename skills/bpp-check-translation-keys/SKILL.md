---
name: bpp-check-translation-keys
description: Use when checking whether the BPP frontends and backends are translated correctly — phrases like "check translation keys", "find missing i18n keys", "which transloco keys are missing in de.json/en.json", "are cockpit-ui keys nachgezogen", "untranslated keys render as raw strings", "is the Kundenportal / the app / the push text translated right", "German text in en.json", "unused translation keys", "hard-coded text without a key", "which mails have no English template". Covers cockpit, Kundenportal, Stella app, push notifications, PDF templates, backend error keys and mails.
---

# BPP: check the translations (keys, texts, text without keys)

## Overview

Three stores hold the texts, and each frontend reads exactly one of them:

| Store | Files | Read by |
|---|---|---|
| **A** | `bpp-backend` `BPP.Backend.NET/BPP.Backend.NET.App/wwwroot/i18n/{de,en}.json` | cockpit, onboarding-ui, callidus-bvs-ui (fetched at run time; they have no local JSON), jsreport PDF templates, error keys of the .NET services |
| **S** | `bpp-stella-ui` `projects/bpp-stella-common/src/lib/i18n/{de,en}.json` | Kundenportal (`bpp-stella-web`), app (`bpp-stella-app`), `stella.*` error keys of bpp-stella |
| **P** | `bpp-push` `BPP.Push.NET/BPP.Push.NET.API/Resources/Messages.{de,en}.resx` | push and browser notifications |

Mails have no keys: `bpp-mail` holds one Thymeleaf file per language, and a missing `_en` falls back to `_de`.

The skill has two parts. A **deterministic scan** (no model, a few seconds) reads every repo at
`origin/development` and reports what can be decided mechanically. A **review workflow** has agents read every
German/English pair and triage what the scan could only list. Fixes are applied by a script, never by an agent
editing a 600 KB JSON by hand.

**Core rule: a finding names its evidence.** Every row carries `repo/file:line` or the store line. A verdict
without one is not reported.

## Modes

| Mode | What runs | Writes |
|---|---|---|
| `scan` (default for "check the keys") | `check-i18n-keys.sh` | nothing; output in a temp dir |
| `full` | scan, review workflow, fix plan, merge requests | branches and draft MRs, after the user's go |

`full` needs the Workflow tool: run it when the user asks for the full check, the texts to be read, or fixes.
Show the fix plan (step 4) and wait for an explicit go before the first push; a scheduled run has its go from the
schedule.

## 1. Scan

```bash
~/.claude/skills/bpp-check-translation-keys/check-i18n-keys.sh --out <dir>      # fetches development first
~/.claude/skills/bpp-check-translation-keys/check-i18n-keys.sh --no-fetch --out <dir>
```

Clones are found through the fleet manifest (`bpp-project-index`), then below `/home/alex/Entwicklung/bpp`; `--repo name=path`
overrides one. Exit 3 means a required repo is missing: "unused" is then not decided for the affected store.

Output: `summary.md` (printed), `findings.json`, `usage.tsv` (one row per key with its status and first use),
`families.json`, `stores.json`, `candidates/`, `review/batch-NNN.json`, `workflow-args.json`.

| Finding class | Meaning | Fixed by |
|---|---|---|
| `missing` | a key at a translation site that the consumer's store does not have: the user sees the raw key | insert, after triage |
| `missing-backend` | a referenced backend key const or `[TranslocoKey]` without a text; a frontend may map it instead of showing it | triage |
| `raw-key-as-text` | a key handed to a notification call that shows its argument as it is | report (code change) |
| `enum-pending` | a backend enum member the generated client does not know yet | insert when the store has no text |
| `key-only-in-de` / `-en`, `empty-value` | one language lacks the text | reader proposes |
| `en-german`, `en-mixed` | the English text is the German one, or contains German | reader proposes |
| `placeholder-mismatch` | `{{x}}` / `{0}` differ between the languages | reader proposes |
| `duplicate-key` | the key is twice in one file; parsers keep the last | mechanical: the earlier line is removed |
| `sort-order` | store S is kept in code-point order | mechanical: the line is moved |
| `case-twin`, `edge-whitespace`, `value-is-key-segment`, `const-unreferenced`, `family-empty` | hints | report |
| `hardcoded-text`, `prose-exception`, `dataannotation-message` | user-visible text that goes through no key | report (code change), after triage |
| `mail-no-en` | a German-only mail that a caller sends with a variable locale | new `_en` template |
| `mail-de-only` | German-only mail, always sent in German, or the caller could not be resolved | report |

`usage.tsv` status: `used` (site or literal), `enum` (generated map that is referenced), `family` (prefix built
at run time, listed in `families.json`), `unused-dead`, `unused-enum`, `unused-tests`, `unverifiable` (no dot in
the key, or coverage is reduced). **Unused keys are reported, never deleted**: a key looked up from a backend value
without a literal prefix cannot be traced.

## 2. Review workflow

Copy `workflow.js` to `.claude/workflows/bpp-check-translation-keys.js` of the session's project and run it with
the Workflow tool. Args = `workflow-args.json` of the scan plus:

```json
{"run_id": "<yyyy-mm-dd-hhmm>", "work_dir": "<scratch dir for mail proposals>",
 "glossary": "~/.claude/skills/bpp-check-translation-keys/references/glossary.md", "max_batches": 40, "effort": "medium"}
```

It reads at most `max_batches` batches of 80 pairs (flagged pairs first, then S and P, then A), verifies every
proposal with a second reader, lets one critic per store drop from the final list, and returns
`{fixes, inserts, mail, report_only, missing, hardcoded, mail_findings, odd_stores, reviewed_batches, failed_batches}`.
Save the returned value as `workflow-result.json`. It edits nothing.

**Ledger.** Pairs that were read are not read again. After the workflow:

```bash
L="${BPP_TRANSLATION_STATE:-$HOME/.claude/bpp-fleet/translation-check}"; mkdir -p "$L"
node ~/.claude/skills/bpp-check-translation-keys/lib/ledger.mjs --collect <dir> --workflow <dir>/workflow-result.json --ledger "$L/ledger.tsv"
```

and pass `--ledger "$L/ledger.tsv"` to the next scan. A pair with an approved fix is `pending`, one with a
report-only finding `flagged`, the rest `ok`; a pair whose text changes gets a new id and is read again. Approved
fixes that are not published yet must be kept (step 4, `--state`): their pairs are in the ledger and will not be
proposed a second time.

## 3. Report

Report from the files, in this order: missing keys and raw keys; value defects; the readers' report-only
findings; text without a key (only candidates the triage called `user-visible`); mails; unused keys as counts per
store with the top namespaces. Say what was **not** covered: batches left for a later run, failed batches, repos
that were missing.

## 4. Fix plan

```bash
node ~/.claude/skills/bpp-check-translation-keys/lib/plan-fixes.mjs --collect <dir> --workflow <dir>/workflow-result.json \
  --max-keys 40 --out <dir>/plan.json
```

The plan groups fixes per repo and searches the tests for literals that pin an old text:

| Pin | Result |
|---|---|
| none | `plain` merge request in the store's repo |
| exact literal in the same repo | same merge request, the literal is changed too |
| exact literal in another repo (bpp-cypress, a UI spec) | `paired` MR in the store's repo and a `companion` MR in the test repo; merge together |
| the old text stays the text of another key or language and the test does not say which it means; or only part of the text is asserted | held back, reported with the test's file and line |

Fixes above `--max-keys` per merge request are returned as `pending`; hand them to the next run through
`--state` (`{"pending_fixes": [...], "rejected": ["f:…"]}`).

**Fix boundary.** A fix changes translation data: a value, a missing key, an earlier duplicate line, the position
of a key in store S, a missing `_en` mail template that can really be sent, and the test literals that pin a
changed text. It never deletes an unused key, never changes product code, whitespace, case twins or terminology.

## 5. Apply and publish (after the go)

Per merge request of the plan, in a worktree off `origin/development` (never the main checkout):

```bash
git -C <repo> worktree add <repo>.worktrees/<branch> -b <branch> origin/development
jq '.mrs[<n>].fixes' plan.json > fixes.json
node ~/.claude/skills/bpp-check-translation-keys/lib/apply-fixes.mjs --clone <worktree> --fixes fixes.json --result result.json
node ~/.claude/skills/bpp-check-translation-keys/lib/mr-body.mjs --plan plan.json --index <n> --result result.json \
  --title-out title.txt --desc-out desc.md
```

`apply-fixes.mjs` exits 1 and writes nothing when its validation fails (file does not parse, key sets differ,
placeholders differ, a line changed that no fix names, BOM or line ends changed). Do not commit then. Where a
.NET test project pins texts, run it before pushing:

```bash
# bpp-push
dotnet test BPP.Push.NET/BPP.Push.NET.API.TESTS --filter "FullyQualifiedName~LocalizationServiceTest|FullyQualifiedName~TranslationKeysTest"
# bpp-backend (KiAssistent.Tests, Contract.Tests, WishesAndNeeds.Tests)
dotnet test BPP.Backend.NET/<project> --filter "FullyQualifiedName~Translation|FullyQualifiedName~TranslocoKey"
```

Commit (`fix(i18n): …` with the title of `title.txt`), then publish through `lib/publish.sh` (API create, assignee
= author; reviewer by stack per `bpp-create-mr`). For a paired merge request create both, then put each one's URL
into the other's description (`--partner-url`).

Do not publish into a repo that already has an open translation-fix merge request: say so and keep the fixes
pending.

## Exceptions

`references/exceptions.tsv` lists what is accepted as it is (`scope  pattern  rules  reason  added`). A matching
finding stays in the report as info and is never fixed. It holds the rule that **Wünsche und Bedürfnisse may stay
German** and that insurer names are proper names. A reviewer who declines a fix adds a row here; closing a merge
request alone is forgotten by the next developer's run.

`references/glossary.md` holds the terms and the tone. Terms listed there as "not settled" are reported, never
changed.

## Limits (say these, do not imply full coverage)

- The scan sees literals. A key built from a variable with no literal prefix is invisible: such keys show up as
  `unused`, and a missing one is not found.
- "Used" means a string literal equal to the key exists in a consumer of that store. A form path that happens to
  equal a key counts as use.
- onboarding-ui and callidus-bvs-ui are scanned as consumers of store A; their hard-coded text is not audited.
  hotel-ui, bpp-agent-ui, servo-ui and the document-analysis dashboard use no keys at all and are not covered.
- PDFs are always rendered in German (`JsReportDownloadService` only calls the `DE` overload); the scan checks
  that their keys exist, not that an English PDF could be produced.
- Mail subjects are C# literals in the calling services. The scan flags a variable locale with a fixed subject; it
  does not read the subjects for quality.
- The readers judge texts with two usage sites as context. They do not see the running UI.

## Red flags — STOP

- About to push or open a merge request in `scan` mode, or before the user's go.
- About to edit a store file by hand or with `sed` instead of `apply-fixes.mjs`.
- About to delete keys because the scan calls them unused.
- About to commit after `apply-fixes.mjs` exited 1.
- About to merge a `paired` merge request without its `companion`: the nightly Cypress run turns red.
- About to "fix" a term the glossary lists as not settled, or a text covered by `exceptions.tsv`.
- Reading a working tree instead of `origin/development` to decide a verdict.

## Tests

```bash
bash ~/.claude/skills/bpp-check-translation-keys/tests/run.sh
```

Fixture repos built at run time: one case per rule of the scan, the planner and the applier, and a stub run of
the workflow. Run them after any change to `lib/` or `workflow.js`.
