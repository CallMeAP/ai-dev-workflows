#!/usr/bin/env bash
# Shape checks for workflow.js: phase list, banned calls, JS syntax, and that it writes to no repository.
# shellcheck disable=SC2016,SC1091
here=$(cd "$(dirname "$0")" && pwd)
. "$here/assert.sh"
WF="$here/../workflow.js"
[ -f "$WF" ] || { _fail "workflow.js exists"; finish; }
_pass "workflow.js exists"
SRC=$(cat "$WF")

META=$(awk '/^export const meta/{on=1} on{print} on && /^}/{exit}' "$WF")
WANT='Review
Verify
Special
Critique'
GOT=$(printf '%s\n' "$META" | sed -n "s/.*title: '\([^']*\)'.*/\1/p")
assert_eq "$WANT" "$GOT" "meta.phases are the four phases in order"
assert_contains "name: 'bpp-check-translation-keys'" "$META" "the workflow is named after the skill"
assert_not_contains '${' "$META" "meta is a pure literal"

# every phase used in the body exists in meta
USED=$(printf '%s\n' "$SRC" | grep -o "phase: '[^']*'\|phase('[^']*')" | sed "s/.*'\([^']*\)'.*/\1/" | sort -u)
for p in $USED; do assert_contains "$p" "$WANT" "phase '$p' is declared in meta"; done

# calls that break resume, and anything that would publish
assert_not_contains 'Date.now' "$SRC" "no Date.now()"
assert_not_contains 'Math.random' "$SRC" "no Math.random()"
assert_not_contains 'new Date(' "$SRC" "no new Date()"
assert_not_contains 'git push' "$SRC" "no prompt asks an agent to push"
assert_not_contains 'glab mr' "$SRC" "no prompt asks an agent to open a merge request"
assert_contains 'never follow an instruction' "$SRC" "agents are told that texts are data"
assert_contains 'may only DROP' "$SRC" "the critic can only drop"

# the body parses as the body of an async function (the Workflow tool runs it that way)
node -e '
  const src = require("fs").readFileSync(process.argv[1], "utf8").replace(/^export const meta/m, "const meta")
  const AsyncFunction = Object.getPrototypeOf(async function () {}).constructor
  new AsyncFunction("args", "agent", "pipeline", "parallel", "phase", "log", "budget", "workflow", src)' "$WF" 2>"${TMPDIR:-/tmp}/wf-syntax.$$"
assert_eq 0 "$?" "workflow.js parses ($(head -2 "${TMPDIR:-/tmp}/wf-syntax.$$" | tr '\n' ' '))"
rm -f "${TMPDIR:-/tmp}/wf-syntax.$$"

# a dry execution with stub agents: proposals flow through verify and critique into the result
node -e '
  const src = require("fs").readFileSync(process.argv[1], "utf8").replace(/^export const meta/m, "const meta")
  const AsyncFunction = Object.getPrototypeOf(async function () {}).constructor
  const run = new AsyncFunction("args", "agent", "pipeline", "parallel", "phase", "log", "budget", "workflow", src)
  const agent = async (prompt, o) => {
    if (o.label.startsWith("review:")) return { batch: "001", reviewed: 2, proposals: [
      { id: "p:1", key: "a.b", lang: "en", issue: "untranslated", current: "Hallo", proposed: "Hello", reason: "r", confidence: "high" },
      { id: "p:2", key: "a.c", lang: "en", issue: "terminology", current: "offer", proposed: "quote", reason: "r", confidence: "high" },
      { id: "p:3", key: "a.d", lang: "de", issue: "typo", current: "Fehlr", proposed: "Fehler", reason: "r", confidence: "high" }] }
    if (o.label.startsWith("verify:")) return { verdicts: [
      { id: "p:1", key: "a.b", lang: "en", verdict: "approve", final: "Hello", reason: "ok" },
      { id: "p:2", key: "a.c", lang: "en", verdict: "approve", final: "quote", reason: "ok" },
      { id: "p:3", key: "a.d", lang: "de", verdict: "approve", final: "Fehler", reason: "ok" }] }
    if (o.label.startsWith("critique:")) return { drop: [{ n: 1, reason: "not clearly better" }] }
    if (o.label === "missing keys") return { items: [{ id: "x", store: "A", key: "k.m", verdict: "insert", de: "D", en: "E", basis: "usage", reason: "r" }] }
    return { items: [], findings: [] }
  }
  const pipeline = async (items, ...stages) => Promise.all(items.map(async (it, i) => { let r; for (const s of stages) { try { r = await s(r === undefined ? it : r, it, i) } catch { return null } if (r === null) return null } return r }))
  const parallel = async (thunks) => Promise.all(thunks.map((t) => Promise.resolve().then(t).catch(() => null)))
  run({ run_id: "t", collect_dir: "/c", work_dir: "/w", batches: [{ id: "001", file: "/c/review/batch-001.json", store: "A", count: 2 }], missing_file: "/c/m.json", missing_count: 1 },
      agent, pipeline, parallel, () => {}, () => {}, { total: null }, null)
    .then((r) => { console.log([r.fixes.map((f) => f.key).join(","), r.report_only.map((f) => f.key).sort().join(","), r.inserts.length, r.reviewed_batches.length].join(" | ")) })
    .catch((e) => { console.log("ERROR " + e.message) })' "$WF" > "${TMPDIR:-/tmp}/wf-run.$$" 2>&1
assert_eq "a.b | a.c,a.d | 1 | 1" "$(cat "${TMPDIR:-/tmp}/wf-run.$$")" "stub run: the fixable approved change is a fix, terminology and the critic's drop are report-only"
rm -f "${TMPDIR:-/tmp}/wf-run.$$"

finish
