#!/usr/bin/env bash
# The collector against fixture repos: one known case per rule.
# shellcheck disable=SC1091
here=$(cd "$(dirname "$0")" && pwd)
. "$here/assert.sh"
. "$here/fixtures.sh"
LIB="$here/../lib"
T=$(mktemp -d); trap 'rm -rf "$T"' EXIT
R="$T/repos"; mkdir -p "$R"
build_fixtures "$R"
EXC="$here/../references/exceptions.tsv"

collect() { node "$LIB/collect.mjs" --root "$R" --manifest /nonexistent --exceptions "$EXC" --quiet "$@" >/dev/null 2>"$T/err.txt"; }
collect --out "$T/out"; code=$?
assert_eq 0 "$code" "collector exits 0 when every required repo is there ($(tail -1 "$T/err.txt"))"

# q <js expression over F (findings), U (usage rows as {store,key,status,kind}), M (meta)> -> prints the result
q() {
  node -e '
    const fs = require("fs"); const out = process.argv[1]
    const F = JSON.parse(fs.readFileSync(out + "/findings.json", "utf8"))
    const U = fs.readFileSync(out + "/usage.tsv", "utf8").split("\n").slice(1).filter(Boolean).map((l) => { const c = l.split("\t"); return { store: c[0], key: c[1], status: c[2], kind: c[3] } })
    const M = JSON.parse(fs.readFileSync(out + "/meta.json", "utf8"))
    const has = (cls, key, store) => F.some((f) => f.class === cls && f.key === key && (!store || f.store === store) && !f.exempt)
    const exempt = (cls, key) => F.some((f) => f.class === cls && f.key === key && f.exempt)
    const status = (store, key) => (U.find((u) => u.store === store && u.key === key) || {}).status
    const text = (cls, t) => F.some((f) => f.class === cls && (f.text || "").includes(t) && !f.exempt)
    console.log(String(eval(process.argv[2])))' "${OUT:-$T/out}" "$1"
}
yes() { assert_eq true "$(q "$1")" "$2"; }
st() { assert_eq "$3" "$(q "status('$1','$2')")" "store $1 key $2 is $3"; }

# ---- stores -------------------------------------------------------------------------------------------------------
assert_eq 41 "$(q 'M.stores.A.keys')" "store A: 39 texts and 2 nested leaves, the duplicate counted once"
yes "F.some(f => f.class === 'duplicate-key' && f.key === 'dup.key' && f.lang === 'de' && /different values/.test(f.detail))" "duplicate key with two values is reported with both lines"
yes "has('empty-value','claim.empty')" "empty value"
yes "has('en-german','claim.german')" "English text that is the German text"
yes "exempt('en-german','insuranceCompany.wiener')" "an insurer name is exempt from the German check"
yes "exempt('en-german','wishesAndNeeds.title')" "Wünsche und Bedürfnisse may stay German"
yes "has('placeholder-mismatch','claim.amount')" "placeholder mismatch"
yes "has('edge-whitespace','claim.space')" "trailing space"
yes "F.some(f => f.class === 'case-twin')" "keys that differ only in case"
yes "has('sort-order','app.alpha','S') || has('sort-order','app.zeta','S')" "store S: key out of code-point order"
yes "has('en-german','notification.chat.title','P')" "store P: English text is German"

# ---- missing ------------------------------------------------------------------------------------------------------
yes "has('missing','cockpit.missingPipe','A')" "missing: literal at a pipe"
yes "has('missing','person.missingOne','A')" "missing: key held in a *Key property"
yes "has('missing','boatType.neu','A')" "missing: key of a generated enum map that is referenced (CRLF file)"
yes "has('missing','pdf.absent','A')" "missing: key in a PDF template"
yes "has('missing','stella.only','S')" "missing: the stella frontend uses a key only store A has"
yes "!F.some(f => f.key === 'person.lastHint')" "STORAGE_KEY is not a translation key"
yes "has('missing-backend','stella.error.missing','S')" "backend const (declared in a struct) without a text"
yes "has('missing-backend','enum.absent','A')" "[TranslocoKey] without a text"
yes "!F.some(f => /^(bpp|db|url)\./.test(f.key || ''))" "log keys and telemetry tags are not translation keys"
yes "has('const-unreferenced','error.unreferenced')" "key const that nothing references"
yes "has('const-unreferenced','notification.x.title','P')" "push key const that nothing references"
yes "has('enum-pending','boatType.zille')" "backend enum member the generated client lacks (#region inside the enum)"

# ---- usage --------------------------------------------------------------------------------------------------------
st A shared.save used
st A split.key used
st A tern.yes used
st A tern.no used
st A header.title used
st A person.first used
st A person.name used
st A toast.saved used
st A call.key used
st A cst.forOne used
st A error.contract.locked used
st A enum.pinned used
st A pdf.title used
st A fam.a.x family
st A tpl.two.title family
st A cst.stand.a family
st A primeng.dayNames.0 family
st A boatType.kanu enum
st A deadType.one unused-enum
st A test.only unused-tests
st A stella.only unused-dead
st A dead.key unused-dead
st A error.unreferenced unused-dead
st A notification.title unused-dead
st A UNDOTTED unverifiable
st S app.title used
st S gender.male enum
st S primeng.dayNames.0 family
st P notification.chat.title used
st P notification.x.title unused-dead

# ---- text without a key, raw keys, exceptions, mails ---------------------------------------------------------------
yes "F.some(f => f.class === 'raw-key-as-text' && f.key === 'raw.key.shown')" "raw key handed to a notification service"
yes "text('hardcoded-text','Fest verdrahteter Text')" "text node without a key"
yes "text('hardcoded-text','Menü öffnen')" "attribute without a key"
yes "text('hardcoded-text','Kein Kunde ausgewählt')" "text handed to a notification call"
yes "!F.some(f => (f.text || '').includes('Capital Words'))" "an HTML comment is not text"
yes "F.some(f => f.class === 'hardcoded-text' && (f.text || '').includes('Fragebogen') && f.exempt)" "text below wishes-and-needs is exempt"
yes "text('prose-exception','Das ist ein Satz')" "BrokerException with a sentence"
yes "!F.some(f => (f.text || '').includes('Interner Text'))" "BrokernetServiceException is masked and not reported"
yes "text('dataannotation-message','Das Jahr muss')" "DataAnnotations message"
yes "has('mail-no-en','broker/due')" "German-only mail that is sent with a variable locale"
yes "F.some(f => f.class === 'mail-de-only' && f.key === 'broker/fixed' && f.reach === 'no')" "German-only mail that is always sent in German"
yes "F.some(f => f.key === 'root/rootMailWishesAndNeeds' && f.exempt)" "the Wünsche und Bedürfnisse mail is exempt"
assert_eq 1 "$(node -e 'console.log(JSON.parse(require("fs").readFileSync(process.argv[1], "utf8")).pairs.length)' "$T/out/candidates/mail.json")" "one mail pair for the readers"
assert_eq true "$([ -s "$T/out/mail/broker/due_de.html" ] && echo true)" "the German template of the reachable mail is exported"

# ---- review batches and ledger -------------------------------------------------------------------------------------
pairs() { node -e '
  const fs = require("fs"); const d = process.argv[1] + "/review"; let all = []
  for (const f of fs.readdirSync(d)) all = all.concat(JSON.parse(fs.readFileSync(d + "/" + f, "utf8")).pairs)
  console.log(String(eval(process.argv[2])))' "${OUT:-$T/out}" "$1"; }
assert_eq false "$(pairs "all.some(p => p.key === 'dead.key')")" "an unused key is not handed to the readers"
assert_eq true "$(pairs "all.some(p => p.key === 'shared.save' && p.usage.length > 0 && /transloco/.test(p.usage[0].snippet))")" "a pair carries its usage site"
assert_eq true "$(pairs "all.find(p => p.key === 'wishesAndNeeds.title') === undefined || all.find(p => p.key === 'wishesAndNeeds.title').flags.includes('german-ok')")" "a W&B pair is marked german-ok"
PID=$(pairs "all.find(p => p.key === 'shared.save').id")
printf '%s\tok\tr1\tA\tshared.save\n' "$PID" > "$T/ledger.tsv"
OUT="$T/out2"; collect --out "$T/out2" --ledger "$T/ledger.tsv"
assert_eq false "$(pairs "all.some(p => p.key === 'shared.save')")" "a pair in the ledger is not read again"
assert_eq true "$(pairs "all.some(p => p.key === 'shared.ok')")" "pairs outside the ledger are still read"
OUT="$T/out"
# the ledger script: pending for a fixed pair, flagged for a reported one, nothing for a pair to read again
B=$(ls "$T/out/review" | sed 's/batch-//; s/\.json//' | awk '{printf "%s{\"id\":\"%s\"}", (NR > 1 ? "," : ""), $1}')
P2=$(pairs "all.find(p => p.key === 'shared.ok').id"); P3=$(pairs "all.find(p => p.key === 'call.key').id")
printf '{"reviewed_batches":[%s],"fixes":[{"pair_id":"%s"}],"report_only":[{"pair_id":"%s"}],"retry_pairs":["%s"],"mail_pairs_reviewed":["m:abc123"]}' "$B" "$PID" "$P2" "$P3" > "$T/wf.json"
: > "$T/l2.tsv"; node "$LIB/ledger.mjs" --collect "$T/out" --workflow "$T/wf.json" --ledger "$T/l2.tsv" --run r1 2>/dev/null
assert_eq "pending" "$(awk -F'\t' -v p="$PID" '$1==p {print $2}' "$T/l2.tsv")" "ledger: a pair with an approved fix is pending"
assert_eq "flagged" "$(awk -F'\t' -v p="$P2" '$1==p {print $2}' "$T/l2.tsv")" "ledger: a pair with a report-only finding is flagged"
assert_eq "" "$(awk -F'\t' -v p="$P3" '$1==p {print $2}' "$T/l2.tsv")" "ledger: a pair to read again is not written"
assert_eq "1" "$(grep -c '^m:abc123' "$T/l2.tsv")" "ledger: a reviewed mail pair is written"
n1=$(wc -l < "$T/l2.tsv" | tr -d ' '); node "$LIB/ledger.mjs" --collect "$T/out" --workflow "$T/wf.json" --ledger "$T/l2.tsv" --run r2 2>/dev/null
assert_eq "$n1" "$(wc -l < "$T/l2.tsv" | tr -d ' ')" "ledger: a second call adds nothing"

# ---- ids are stable when a line moves, known ids are marked ---------------------------------------------------------
ids() { node -e 'console.log(JSON.parse(require("fs").readFileSync(process.argv[1] + "/findings.json", "utf8")).map((f) => f.id).sort().join("\n"))' "$1"; }
ids "$T/out" > "$T/ids1.txt"
f="$R/brokernet-cockpit-ui/src/app/a.component.ts"; { echo '// a new first line'; echo; cat "$f"; } > "$f.new"; mv "$f.new" "$f"; _commit "$R/brokernet-cockpit-ui"
head -3 "$T/ids1.txt" > "$T/known.txt"
collect --out "$T/out3" --known "$T/known.txt"
ids "$T/out3" > "$T/ids3.txt"
assert_eq "$(cat "$T/ids1.txt")" "$(cat "$T/ids3.txt")" "finding ids do not change when lines move"
assert_eq 3 "$(node -e 'console.log(JSON.parse(require("fs").readFileSync(process.argv[1] + "/findings.json", "utf8")).filter((f) => f.known).length)' "$T/out3")" "findings named in --known are marked known"

# ---- reduced coverage ------------------------------------------------------------------------------------------------
mv "$R/brokernet-document-cms" "$T/cms.away"
collect --out "$T/out4"; code=$?
assert_eq 3 "$code" "exit 3 when a required repo is missing"
OUT="$T/out4"; st A dead.key unverifiable
mv "$T/cms.away" "$R/brokernet-document-cms"
mv "$R/bpp-push" "$T/push.away"
collect --out "$T/out5"; code=$?
assert_eq 1 "$code" "exit 1 when a repo that holds a store is missing"
mv "$T/push.away" "$R/bpp-push"
node "$LIB/collect.mjs" --nonsense >/dev/null 2>&1; assert_eq 2 "$?" "exit 2 on an unknown argument"

finish
