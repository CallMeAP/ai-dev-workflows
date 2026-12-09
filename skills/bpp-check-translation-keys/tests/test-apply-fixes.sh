#!/usr/bin/env bash
# The fix planner and the fix applier against fixture repos.
# shellcheck disable=SC1091
here=$(cd "$(dirname "$0")" && pwd)
. "$here/assert.sh"
. "$here/fixtures.sh"
LIB="$here/../lib"
T=$(mktemp -d); trap 'rm -rf "$T"' EXIT
R="$T/repos"; mkdir -p "$R"
build_fixtures "$R"
node "$LIB/collect.mjs" --root "$R" --manifest /nonexistent --exceptions "$here/../references/exceptions.tsv" --quiet --out "$T/out" >/dev/null 2>&1

A=BPP.Backend.NET/BPP.Backend.NET.App/wwwroot/i18n
S=projects/bpp-stella-common/src/lib/i18n
P=BPP.Push.NET/BPP.Push.NET.API/Resources
apply() { # <repo> <fixes json> [extra args]  -> exit code; result in $T/res.json
  printf '%s' "$2" > "$T/fixes.json"
  node "$LIB/apply-fixes.mjs" --clone "$R/$1" --fixes "$T/fixes.json" --result "$T/res.json" "${@:3}" 2>"$T/apply.err"
}
res() { node -e 'const r = JSON.parse(require("fs").readFileSync(process.argv[1], "utf8")); console.log(String(eval(process.argv[2])))' "$T/res.json" "$1"; }
js() { node -e 'const fs = require("fs"); const read = (f) => fs.readFileSync(f, "utf8"); const json = (f) => JSON.parse(read(f).replace(/^﻿/, "")); console.log(String(eval(process.argv[1])))' "$1"; }
reset() { git -C "$R/$1" checkout -q -- . && git -C "$R/$1" clean -qfd; }

# ---- set a value: only the value token changes --------------------------------------------------------------------
cp "$R/bpp-backend/$A/en.json" "$T/before.json"
apply bpp-backend '[{"id":"f:1","type":"set-value","file":"'$A'/en.json","key":"claim.german","expect":{"value":"Schaden wurde gemeldet"},"value":"The claim was \"reported\" {{x}}"}]'
assert_eq 1 "$?" "a new placeholder that German does not have is refused"
assert_eq true "$(cmp -s "$T/before.json" "$R/bpp-backend/$A/en.json" && echo true)" "a refused run writes nothing"
apply bpp-backend '[{"id":"f:1","type":"set-value","file":"'$A'/en.json","key":"claim.german","expect":{"value":"Schaden wurde gemeldet"},"value":"The \"claim\" was reported"}]'
assert_eq 0 "$?" "set-value applies"
assert_eq 1 "$(diff "$T/before.json" "$R/bpp-backend/$A/en.json" | grep -c '^>')" "exactly one line changed"
assert_eq true "$(js "read('$R/bpp-backend/$A/en.json').charCodeAt(0) === 0xfeff")" "the BOM is kept"
assert_eq 'The "claim" was reported' "$(js "json('$R/bpp-backend/$A/en.json')['claim.german']")" "the new text, with quotes, reads back"
apply bpp-backend '[{"id":"f:1","type":"set-value","file":"'$A'/en.json","key":"claim.german","expect":{"value":"Schaden wurde gemeldet"},"value":"Something else"}]'
assert_eq "stale" "$(res 'r.skipped[0].reason.slice(0, 5)')" "a fix whose expected text is gone is skipped as stale"
apply bpp-backend '[{"id":"f:2","type":"set-value","file":"'$A'/en.json","key":"claim.amount","expect":{"value":"Amount"},"value":"Amount {{amount}}"}]'
assert_eq 0 "$?" "a fix that repairs a placeholder mismatch is accepted"
apply bpp-backend '[{"id":"f:3","type":"set-value","file":"'$A'/en.json","key":"primeng","value":"x"}]'
assert_eq "key not found" "$(res 'r.skipped[0].reason')" "a nested object is never edited"
reset bpp-backend

# ---- a working copy with CRLF line ends keeps them ------------------------------------------------------------------
node -e 'const fs = require("fs"); for (const f of process.argv.slice(1)) fs.writeFileSync(f, fs.readFileSync(f, "utf8").replace(/\n/g, "\r\n"))' "$R/bpp-backend/$A/de.json" "$R/bpp-backend/$A/en.json"
apply bpp-backend '[{"id":"f:1","type":"set-value","file":"'$A'/en.json","key":"shared.save","expect":{"value":"Save"},"value":"Store"},{"id":"f:2","type":"insert-key","file":"'$A'/en.json","key":"person.middle","value":"Middle name"},{"id":"f:3","type":"insert-key","file":"'$A'/de.json","key":"person.middle","value":"Zweiter Vorname"}]'
assert_eq 0 "$?" "edits apply to a CRLF file"
assert_eq 0 "$(js "read('$R/bpp-backend/$A/en.json').split('\n').filter((l, i, a) => i < a.length - 1 && !l.endsWith('\r')).length")" "every line still ends in CRLF"
reset bpp-backend

# ---- duplicates, inserts, order -------------------------------------------------------------------------------------
apply bpp-backend '[{"id":"f:1","type":"remove-duplicate","file":"'$A'/de.json","key":"dup.key"},{"id":"f:2","type":"remove-duplicate","file":"'$A'/en.json","key":"dup.key"},{"id":"f:3","type":"insert-key","file":"'$A'/de.json","key":"person.middle","value":"Zweiter Vorname"},{"id":"f:4","type":"insert-key","file":"'$A'/en.json","key":"person.middle","value":"Middle name"}]'
assert_eq 0 "$?" "duplicate removal and inserts apply"
assert_eq "Zweiter Wert" "$(js "json('$R/bpp-backend/$A/de.json')['dup.key']")" "the last occurrence of a duplicate survives"
assert_eq 1 "$(grep -c '"dup.key"' "$R/bpp-backend/$A/de.json")" "the earlier duplicate line is gone"
assert_eq '"person.last"' "$(grep -B1 '"person.middle"' "$R/bpp-backend/$A/de.json" | head -1 | sed 's/^ *//; s/:.*//')" "store A: a new key lands behind its relatives"
apply bpp-backend '[{"id":"f:1","type":"remove-duplicate","file":"'$A'/de.json","key":"dup.key"},{"id":"f:3","type":"insert-key","file":"'$A'/de.json","key":"person.middle","value":"Zweiter Vorname"}]'
assert_eq "0 2" "$(res 'r.applied.length + " " + r.skipped.length')" "a second run changes nothing"
reset bpp-backend

apply bpp-stella-ui '[{"id":"f:1","type":"move-key","file":"'$S'/de.json","key":"app.alpha"},{"id":"f:2","type":"move-key","file":"'$S'/en.json","key":"app.alpha"},{"id":"f:3","type":"insert-key","file":"'$S'/de.json","key":"zzz.last","value":"Ende","placement":"sorted"},{"id":"f:4","type":"insert-key","file":"'$S'/en.json","key":"zzz.last","value":"End","placement":"sorted"},{"id":"f:5","type":"insert-key","file":"'$S'/de.json","key":"app.beta","value":"Beta","placement":"sorted"},{"id":"f:6","type":"insert-key","file":"'$S'/en.json","key":"app.beta","value":"Beta","placement":"sorted"}]'
assert_eq 0 "$?" "store S: move and sorted inserts apply ($(head -3 "$T/apply.err" | tr '\n' ' '))"
assert_eq "app.alpha,app.beta,app.title,app.zeta,gender.male,primeng.dayNames,stella.error.known,zzz.last" "$(js "Object.keys(json('$R/bpp-stella-ui/$S/de.json')).join(',')")" "store S is in code-point order, the new last key included"
assert_eq "So,Mo" "$(js "json('$R/bpp-stella-ui/$S/de.json')['primeng.dayNames'].join(',')")" "an array leaf next to the edits is untouched"
reset bpp-stella-ui

# ---- resx -----------------------------------------------------------------------------------------------------------
printf '%s' "$(cat "$R/bpp-push/$P/Messages.en.resx")" > "$R/bpp-push/$P/Messages.en.resx"      # no final newline, as in the real file
apply bpp-push '[{"id":"f:1","type":"set-value","file":"'$P'/Messages.en.resx","key":"notification.chat.title","expect":{"value":"Neue Chatnachricht"},"value":"New chat message & more"},{"id":"f:2","type":"test-literal","file":"BPP.Push.NET/BPP.Push.NET.API.TESTS/Services/LocalizationServiceTest.cs","old":"Neue Chatnachricht","new":"New chat message & more","occurrences":[1]}]'
assert_eq 0 "$?" "resx value and pinned literal apply"
assert_eq 1 "$(grep -c 'New chat message &amp; more' "$R/bpp-push/$P/Messages.en.resx")" "the resx value is XML-escaped"
assert_eq false "$(js "read('$R/bpp-push/$P/Messages.en.resx').endsWith('\n')")" "a file without a final newline stays that way"
T1="$R/bpp-push/BPP.Push.NET/BPP.Push.NET.API.TESTS/Services/LocalizationServiceTest.cs"
assert_eq 1 "$(grep -c '"Neue Chatnachricht"' "$T1")" "the German test keeps its literal"
assert_eq 1 "$(grep -c '"New chat message & more"' "$T1")" "the English test gets the new literal"
reset bpp-push

# ---- a new mail template must mirror its German twin ------------------------------------------------------------------
M=src/main/resources/templates/broker
printf '<div><p th:text="${firstname}">x</p><a th:href="@{${url}}">Link</a><p>Good day</p></div>\n' > "$T/due_en.html"
apply bpp-mail '[{"id":"f:1","type":"add-file","file":"'$M'/due_en.html","from":"'$T'/due_en.html","like":"'$M'/due_de.html"}]'
assert_eq 0 "$?" "a translated mail template is added"
assert_eq true "$([ -s "$R/bpp-mail/$M/due_en.html" ] && echo true)" "the new template exists"
reset bpp-mail
printf '<div><p>x</p><a th:href="@{${url}}">Link</a><p>Good day</p></div>\n' > "$T/due_en.html"
apply bpp-mail '[{"id":"f:1","type":"add-file","file":"'$M'/due_en.html","from":"'$T'/due_en.html","like":"'$M'/due_de.html"}]'
assert_eq "1" "$(res 'r.skipped.length')" "a template that lost a Thymeleaf expression is refused"
assert_eq false "$([ -e "$R/bpp-mail/$M/due_en.html" ] && echo true || echo false)" "and not written"

# ---- dry run ----------------------------------------------------------------------------------------------------------
cp "$R/bpp-backend/$A/en.json" "$T/before.json"
apply bpp-backend '[{"id":"f:1","type":"set-value","file":"'$A'/en.json","key":"shared.save","expect":{"value":"Save"},"value":"Store"}]' --dry-run
assert_eq true "$(cmp -s "$T/before.json" "$R/bpp-backend/$A/en.json" && echo true)" "--dry-run writes nothing"

# ---- the planner: pins in the same repo, in another repo, unclear ones ---------------------------------------------------
cat > "$T/wf.json" <<'JSON'
{"fixes":[
 {"store":"P","key":"notification.chat.title","lang":"en","value":"New chat message","current":"Neue Chatnachricht","issue":"untranslated","reason":"en was German"},
 {"store":"A","key":"shared.save","lang":"de","value":"Sichern","current":"Speichern","issue":"typo","reason":"fixture"},
 {"store":"A","key":"error.contract.locked","lang":"de","value":"Vertrag ist gesperrt","current":"Vertrag gesperrt","issue":"grammar","reason":"fixture"},
 {"store":"A","key":"shared.cancel","lang":"en","value":"Abort","current":"Cancel","issue":"typo","reason":"fixture"},
 {"store":"A","key":"shared.ok","lang":"en","value":"Okay","current":"not the current text","issue":"typo","reason":"fixture"}],
 "inserts":[{"store":"A","key":"person.missingOne","de":"Fehlt","en":"Missing","basis":"usage","reason":"fixture"}]}
JSON
node "$LIB/plan-fixes.mjs" --collect "$T/out" --workflow "$T/wf.json" --root "$R" --manifest /nonexistent --out "$T/plan.json" 2>/dev/null
plan() { node -e 'const p = JSON.parse(require("fs").readFileSync(process.argv[1], "utf8")); const mr = (repo, kind) => p.mrs.find((m) => m.repo === repo && m.kind === kind) || { fixes: [] }; console.log(String(eval(process.argv[2])))' "$T/plan.json" "$1"; }
assert_eq true "$(plan "mr('bpp-push','plain').fixes.some(f => f.type === 'test-literal' && JSON.stringify(f.occurrences) === '[1]')")" "same repo: only the literal in the English test is swapped"
assert_eq true "$(plan "mr('bpp-backend','paired').fixes.some(f => f.key === 'shared.save') && mr('bpp-cypress','companion').fixes.some(f => f.old === 'Speichern')")" "another repo: a paired merge request and a companion"
assert_eq true "$(plan "p.held.some(h => h.fix.key === 'error.contract.locked' && /longer test literal/.test(h.reason))")" "a text that is part of a longer test literal is held back"
assert_eq true "$(plan "p.dropped.some(d => d.fix.key === 'shared.ok' && /stale/.test(d.reason))")" "a proposal whose current text does not match the store is dropped"
assert_eq true "$(plan "mr('bpp-backend','plain').fixes.filter(f => f.type === 'insert-key' && f.key === 'person.missingOne').length === 2")" "an insert becomes one fix per language"
assert_eq true "$(plan "mr('bpp-backend','plain').fixes.some(f => f.type === 'remove-duplicate') && mr('bpp-stella-ui','plain').fixes.some(f => f.type === 'move-key')")" "mechanical findings become fixes without a model"
node "$LIB/plan-fixes.mjs" --collect "$T/out" --workflow "$T/wf.json" --root "$R" --manifest /nonexistent --max-keys 1 --out "$T/plan.json" 2>/dev/null
assert_eq true "$(plan "p.pending.some(f => f.key === 'shared.cancel') && mr('bpp-backend','plain').keys === 1 && mr('bpp-backend','plain').fixes.some(f => f.key === 'person.missingOne')")" "above the cap the missing key goes first and the typo waits as pending"
# a plan applies cleanly to the repo it was made for, and the description names every part
node "$LIB/plan-fixes.mjs" --collect "$T/out" --workflow "$T/wf.json" --root "$R" --manifest /nonexistent --out "$T/plan.json" 2>/dev/null
i=$(plan "p.mrs.findIndex(m => m.repo === 'bpp-backend' && m.kind === 'plain')")
node -e 'const p = JSON.parse(require("fs").readFileSync(process.argv[1], "utf8")); require("fs").writeFileSync(process.argv[3], JSON.stringify(p.mrs[Number(process.argv[2])].fixes))' "$T/plan.json" "$i" "$T/fixes.json"
node "$LIB/apply-fixes.mjs" --clone "$R/bpp-backend" --fixes "$T/fixes.json" --result "$T/res.json" 2>/dev/null
assert_eq 0 "$?" "the planned fixes for bpp-backend apply and validate"
node "$LIB/mr-body.mjs" --plan "$T/plan.json" --index "$i" --result "$T/res.json" --title-out "$T/title.txt" --desc-out "$T/desc.md"
assert_contains "henry-tfx-" "$(cat "$T/desc.md")" "the description carries the fingerprint"
assert_contains "person.missingOne" "$(cat "$T/desc.md")" "the description lists the new key"
assert_contains "dup.key" "$(cat "$T/desc.md")" "the description lists the removed duplicate"

finish
