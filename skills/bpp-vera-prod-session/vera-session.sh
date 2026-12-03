#!/usr/bin/env bash
# VERA PROD session on the bpp-vera-connector MAIN CHECKOUT (read-only against PROD VERA).
# Credential values are never printed. Sourced by bpp-vera-keyword-audit/vera-audit.sh for the shared functions.
#
#   vera-session.sh resolve <sel>              which creds.csv row <sel> picks (ids + tenant name only)
#   vera-session.sh status                     which row is in VeraDebugTestConsts.cs and in bin/ now + consts == backup?
#   vera-session.sh preflight                  write gates + PROD + cert + main checkout + backup (exit 1 = unsafe)
#   vera-session.sh routes                     GET allowlist and write-route denylist derived from the controllers
#   vera-session.sh poll --dry-run <paths>     validate a paths file against the GET guard (no network)
#   vera-session.sh use <sel> [paths]          preflight -> swap -> build -> Phase1 smoke [-> App + GET polls];
#                                              ALWAYS restores consts + rebuilds + leak-checks on exit/abort
#   vera-session.sh swap <sel>                 preflight + swap only (NO auto-restore: follow with restore)
#   vera-session.sh set-token2 <sel>           VeraUserToken2 in the consts from row <sel>: same tenant as the swapped
#                                              row, other non-empty token (NO auto-restore: follow with restore)
#   vera-session.sh test <sel> [--token2 <sel2>] <filter>
#                                              preflight -> swap [-> set-token2] -> build -> dotnet test --filter;
#                                              ALWAYS restores consts + rebuilds + leak-checks on exit/abort.
#                                              <filter>: '&' terms only, one is 'Category=VeraProdReadOnly' or
#                                              'FullyQualifiedName~...Phase1_Smoke...'; no 'VeraWrite' (else refused
#                                              before any swap)
#   vera-session.sh restore                    put the original consts back, verify with cmp
#   vera-session.sh install-guard              local pre-commit hook in the main checkout that refuses commits of cred files
#   vera-session.sh selftest                   swap/set-token2/restore/leak-check/filter guard in a temp sandbox with
#                                              dummy canary creds; never reads the real creds.csv, consts or backup
#
# <sel>: go_user_id (that broker) | tenant_id (oldest broker, user_idx=1) | T<tenant_idx> (same) | <idx> (row)
# <paths>: one request per line, "GET /api/debug/vera/<route>[?query]"; '#' comments and blank lines ignored.
# Effective config = appsettings.json + appsettings.local.json ONLY (ASPNETCORE_ENVIRONMENT=local is forced).
set -uo pipefail

# Fixed paths, never taken from the environment (a stray MAIN/APP/CONSTS/PORT must not redirect a swap or a poll).
MAIN=/home/alex/Entwicklung/bpp/bpp-vera-connector
SLN=$MAIN/BPP.VeraConnector.NET
APP=$SLN/BPP.VeraConnector.NET.App
CONSTS=$SLN/BPP.VeraConnector.NET.Vera/Consts/VeraDebugTestConsts.cs
TESTS=$SLN/BPP.VeraConnector.NET.Integration.Tests/BPP.VeraConnector.NET.Integration.Tests.csproj
AUDIT=$HOME/Downloads/.vera-audit
CREDS=$AUDIT/creds.csv
BACKUP=$AUDIT/VeraDebugTestConsts.cs.orig
SESSION=$AUDIT/session
PORT=5246   # applicationUrl of the App's "http" launch profile
# LOG/STATE: a sourcing script (vera-audit.sh) may set its own; standalone always uses the session dirs.
if [[ "${BASH_SOURCE[0]}" == "$0" ]]; then LOG=$SESSION/logs; STATE=$SESSION/.ratelimit; fi
: "${LOG:=$SESSION/logs}"
: "${STATE:=$SESSION/.ratelimit}"
RETRY_WAIT=${RETRY_WAIT:-30}
# Rate limiting toward VERA (all probe GETs go through get()):
MIN_INTERVAL_MS=${MIN_INTERVAL_MS:-1500}   # min gap between two probe GETs
MAX_RETRIES=${MAX_RETRIES:-3}              # per GET on 429/5xx/timeout, exponential backoff
BACKOFF_BASE=${BACKOFF_BASE:-5}            # seconds; 5, 10, 20 ... capped at BACKOFF_MAX
BACKOFF_MAX=${BACKOFF_MAX:-120}
MAX_CALLS_PER_ROW=${MAX_CALLS_PER_ROW:-200} # hard budget of probe GETs per row / session
MAX_CALLS_TOTAL=${MAX_CALLS_TOTAL:-6000}    # hard budget per invocation; abort when reached

umask 077
mkdir -p "$LOG" "$STATE"

export ASPNETCORE_ENVIRONMENT=local
unset DOTNET_ENVIRONMENT
for v in $(env | cut -d= -f1 | grep -iE '^(FeatureTogglesVeraSync|VeraIntegrationTesting)__'); do unset "$v"; done

die() { echo "ABORT: $*" >&2; exit 1; }

preflight() {
  [[ "$(pwd -P)" != *worktrees* ]] || die "running inside a worktree"
  [[ "${ASPNETCORE_ENVIRONMENT}" == "local" ]] || die "ASPNETCORE_ENVIRONMENT is not local"
  if env | grep -qiE '^(FeatureTogglesVeraSync|VeraIntegrationTesting)__'; then die "env var overrides a VERA gate"; fi
  python3 -I - "$APP" <<'PY' || exit 1
import json, sys
app = sys.argv[1]
base = json.load(open(f"{app}/appsettings.json"))
loc = json.load(open(f"{app}/appsettings.local.json"))
def eff(sec, key):
    v = loc.get(sec, {}).get(key)
    return v if v is not None else base.get(sec, {}).get(key)
ew = eff("FeatureTogglesVeraSync", "EnableWriteAccess")
wt = eff("VeraIntegrationTesting", "VeraWriteTestsEnabled")
# appsettings.local.json itself must pin both gates to false (it is the last JSON source for env=local)
lew = loc.get("FeatureTogglesVeraSync", {}).get("EnableWriteAccess")
lwt = loc.get("VeraIntegrationTesting", {}).get("VeraWriteTestsEnabled")
print(f"preflight: EnableWriteAccess={ew} VeraWriteTestsEnabled={wt} (appsettings.local.json: {lew}/{lwt}) env=local")
if ew is not False or wt is not False or lew is not False or lwt is not False:
    print("REFUSE: a VERA write gate is not explicitly false in appsettings.local.json"); sys.exit(1)
PY
}

guard_hook_body() { # local pre-commit hook (never committed): refuses commits that include files holding VERA PROD creds
  cat <<'HOOK'
#!/usr/bin/env bash
# vera-session commit guard (local only, never committed): refuse commits that include files holding VERA PROD creds.
blocked=$(git diff --cached --name-only | grep -E '(^|/)(VeraDebugTestConsts\.cs|appsettings\.local\.json|VeraConnectorWebApplicationFactory\.cs)$')
if [ -n "$blocked" ]; then
  echo "pre-commit: refused - these files may hold VERA PROD creds or local test config:" >&2
  echo "$blocked" >&2
  echo "Unstage them (git restore --staged <file>) and commit only the files you mean." >&2
  exit 1
fi
HOOK
}

install_guard() { # install-guard: writes the commit guard into MAIN's pre-commit hook (refuses to replace a foreign hook)
  local h; h=$(git -C "$MAIN" rev-parse --path-format=absolute --git-path hooks/pre-commit) || die "no git dir at $MAIN"
  if [[ -e "$h" ]] && ! grep -q 'vera-session commit guard' "$h"; then die "a foreign pre-commit hook exists at $h: merge the guard by hand"; fi
  guard_hook_body >"$h.new" && chmod 755 "$h.new" && mv "$h.new" "$h" && echo "commit guard installed: $h"
}

preflight_session() { # preflight + PROD target, mTLS cert, main checkout on development, backup, nothing staged
  preflight || exit 1
  local gd cd top br staged
  gd=$(git -C "$MAIN" rev-parse --absolute-git-dir 2>/dev/null); cd=$(git -C "$MAIN" rev-parse --path-format=absolute --git-common-dir 2>/dev/null)
  top=$(git -C "$MAIN" rev-parse --show-toplevel 2>/dev/null); br=$(git -C "$MAIN" branch --show-current 2>/dev/null)
  staged=$(git -C "$MAIN" diff --cached --name-only | grep -cE 'VeraDebugTestConsts\.cs|appsettings\.local\.json|WebApplicationFactory')
  local hook; hook=$(git -C "$MAIN" rev-parse --path-format=absolute --git-path hooks/pre-commit 2>/dev/null)
  python3 -I - "$APP" "$CREDS" "$BACKUP" "$CONSTS" "$([[ "$gd" == "$cd" && "$top" == "$MAIN" ]] && echo 1)" "$br" "$staged" "$hook" <<'PY' || exit 1
import filecmp, json, os, stat, sys
app, creds, backup, consts, main_ok, branch, staged, hook = sys.argv[1:9]
base = json.load(open(f"{app}/appsettings.json")).get("Vera", {})
loc = json.load(open(f"{app}/appsettings.local.json")).get("Vera", {})
eff = lambda k: loc.get(k) if loc.get(k) is not None else base.get(k)
def prod(u): u = str(u or "").lower(); return bool(u) and "dmz211" not in u and "uniquare" not in u
cert = eff("ClientCertificateFileName") or "gobrokernet.p12"
checks = {
    "main_checkout": main_ok == "1",
    "branch_development": branch == "development",
    "vera_points_to_prod": prod(eff("ApiBaseUrl")) and prod(eff("ApiTokenBaseUrl")),
    "mtls_cert_present": os.path.isfile(f"{app}/Certificates/{cert}"),
    "cert_password_set": bool(str(eff("ClientCertificatePassword") or "").strip()),
    "creds_csv_mode_600": os.path.isfile(creds) and stat.S_IMODE(os.stat(creds).st_mode) == 0o600,
    "backup_consistent": not os.path.isfile(backup) or filecmp.cmp(backup, consts, shallow=False),
    "no_cred_file_staged": staged == "0",
    # the swap leaves creds in a tracked file; the local hook refuses any commit that includes it (install-guard)
    "commit_guard_hook": os.access(hook, os.X_OK) and "vera-session commit guard" in open(hook, errors="replace").read()
        if hook and os.path.isfile(hook) else False,
}
print("preflight-session: " + " ".join(f"{k}={v}" for k, v in checks.items()))
bad = [k for k, v in checks.items() if not v]
if bad:
    print("REFUSE: " + ", ".join(bad)
          + (" (backup differs from consts: a swap is still in place or the backup is stale - run status, resolve by hand)"
             if "backup_consistent" in bad else "")
          + (" (run: vera-session.sh install-guard)" if "commit_guard_hook" in bad else "")); sys.exit(1)
PY
}

resolve() { # resolve <sel> -> prints "idx=.. tenant_idx=.. user_idx=.. tenant_name=.. go_user_id=.."; exit 1 on no/ambiguous match
  python3 -I - "$CREDS" "$1" <<'PY'
import csv, re, sys
creds, sel = sys.argv[1], sys.argv[2].strip()
rows = list(csv.DictReader(open(creds, newline="")))
uuid = re.fullmatch(r"[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}", sel)
if uuid:
    s = sel.lower()
    by_user = [r for r in rows if r["go_user_id"].strip().lower() == s]
    by_tenant = [r for r in rows if r["tenant_id"].strip().lower() == s]
    if by_user and by_tenant: sys.exit("ABORT: selector matches a go_user_id and a tenant_id")
    if not by_user and not by_tenant:
        sys.exit(f"ABORT: no creds.csv row with that go_user_id or tenant_id ({len(rows)} rows; re-export if the broker is new)")
    if by_user:
        hits, kind = by_user, "go_user_id"
    else:
        hits, kind = [r for r in by_tenant if r["user_idx"] == "1"], "tenant_id (oldest broker)"
        if by_tenant and not hits: sys.exit("ABORT: tenant found but it has no user_idx=1 row")
elif re.fullmatch(r"[Tt]\d+", sel):
    hits, kind = [r for r in rows if r["tenant_idx"] == sel[1:] and r["user_idx"] == "1"], "tenant_idx (oldest broker)"
elif re.fullmatch(r"\d+", sel):
    hits, kind = [r for r in rows if r["idx"] == sel], "row idx"
else:
    sys.exit("ABORT: selector must be a go_user_id/tenant_id UUID, T<tenant_idx> or a row idx")  # never echo it
if not hits: sys.exit(f"ABORT: no creds.csv row for that {kind} ({len(rows)} rows; re-export if the broker is new)")
if len(hits) > 1:
    sys.exit("ABORT: ambiguous, rows " + ", ".join(r["idx"] for r in hits) + f" match that {kind}: pick one by row idx")
r = hits[0]
print(f"idx={r['idx']} tenant_idx={r['tenant_idx']} user_idx={r['user_idx']} tenant_name={r['tenant_name']} "
      f"go_user_id={r['go_user_id']} (by {kind})")
PY
}

sel_idx() { # sel_idx <sel> -> row idx on stdout (resolve line on stderr)
  local line; line=$(resolve "$1") || exit 1
  echo "$line" >&2; line=${line#idx=}; echo "${line%% *}"
}

swap() { # swap <row idx>
  local idx=$1
  [[ -f "$BACKUP" ]] || { cp -p "$CONSTS" "$BACKUP"; chmod 600 "$BACKUP"; }
  python3 -I - "$CREDS" "$idx" "$CONSTS" <<'PY' || die "swap failed for row $idx"
import csv, re, sys
creds, idx, path = sys.argv[1:4]
row = next((r for r in csv.DictReader(open(creds, newline="")) if r["idx"] == idx), None)
if row is None: sys.exit(f"row {idx} not found")
mapping = {"VeraUsername": "vera_username", "VeraPassword": "vera_password", "VeraApiKey": "vera_api_key",
           "VeraClientSecret": "vera_client_secret", "VeraClientId": "vera_client_id",
           "VeraUserToken": "vera_user_token"}
src = open(path, encoding="utf-8").read()
for const, column in mapping.items():
    value = row[column].strip()
    if '"' in value or "\\" in value or "\n" in value: sys.exit(f"{const}: value needs escaping")
    pattern = re.compile(r'(const\s+string\s+' + const + r'\s*=\s*)(@?"[^"\n]*")(\s*;)')
    if len(pattern.findall(src)) != 1: sys.exit(f"{const}: expected exactly one declaration")
    src = pattern.sub(lambda m: m.group(1) + '"' + value + '"' + m.group(3), src)
open(path, "w", encoding="utf-8").write(src)
print(f"swapped row {idx} (tenant_idx={row['tenant_idx']} user_idx={row['user_idx']})")
PY
}

set_token2() { # set_token2 <row idx>: VeraUserToken2 from that row; same VERA tenant creds as the consts, other token
  python3 -I - "$CREDS" "$CONSTS" "$BACKUP" "$1" <<'PY' || die "set-token2 refused for row $1"
import csv, os, re, sys
creds, path, backup, idx2 = sys.argv[1:5]
mapping = {"VeraUsername": "vera_username", "VeraPassword": "vera_password", "VeraApiKey": "vera_api_key",
           "VeraClientSecret": "vera_client_secret", "VeraClientId": "vera_client_id", "VeraUserToken": "vera_user_token"}
def decl(const): return re.compile(r'(const\s+string\s+' + const + r'\s*=\s*)@?"([^"\n]*)"(\s*;)')
src = open(path, encoding="utf-8").read()
if len(decl("VeraUserToken2").findall(src)) != 1:
    sys.exit("REFUSE: VeraDebugTestConsts.cs has no 'const string VeraUserToken2' line: pull vera development first")
cur = {}
for const, column in mapping.items():
    found = decl(const).findall(src)
    if len(found) != 1: sys.exit(f"REFUSE: {const}: expected exactly one declaration")
    cur[column] = found[0][1].strip()
rows = list(csv.DictReader(open(creds, newline="")))
# Same VERA tenant = same 5 tenant-level values. Two BPP tenants can share one VERA account, so tenant_idx is not used.
if not any(all((r[c] or "").strip() == v for c, v in cur.items()) for r in rows):
    sys.exit("REFUSE: the consts match no creds.csv row: swap a row first")
tenant_cols = [c for c in cur if c != "vera_user_token"]
row = next((r for r in rows if r["idx"] == idx2), None)
if row is None: sys.exit(f"REFUSE: row {idx2} not found")
if any((row[c] or "").strip() != cur[c] for c in tenant_cols):
    sys.exit(f"REFUSE: row {idx2} (tenant_idx={row['tenant_idx']}) has other VERA tenant creds than the consts")
token = (row["vera_user_token"] or "").strip()
if not token: sys.exit(f"REFUSE: row {idx2} has an empty vera_user_token")
if token == cur["vera_user_token"]:
    sys.exit(f"REFUSE: row {idx2} has the same VERA user token as the consts: pick a broker with its own token")
if '"' in token or "\\" in token: sys.exit("REFUSE: VeraUserToken2: value needs escaping")
# restore only copies the backup: it clears VeraUserToken2 only if the backup has it empty
b = open(backup, encoding="utf-8").read() if os.path.isfile(backup) else None
if b is None: sys.exit("REFUSE: no backup of the original consts: swap a row first")
found = decl("VeraUserToken2").findall(b)
if len(found) != 1 or found[0][1].strip():
    sys.exit("REFUSE: the backup has no empty VeraUserToken2 line (taken before the code change, or it holds a token): "
             "restore would not clear it - run status, resolve by hand")
src = decl("VeraUserToken2").sub(lambda m: m.group(1) + '"' + token + '"' + m.group(3), src)
open(path, "w", encoding="utf-8").write(src)
print(f"set VeraUserToken2 from row {idx2} (tenant_idx={row['tenant_idx']} user_idx={row['user_idx']})")
PY
}

restore() {
  [[ -f "$BACKUP" ]] || { echo "no backup, nothing to restore"; return 0; }
  # no -p: the restored file must be newer than obj/, or MSBuild skips CoreCompile and bin/ keeps the swapped creds
  cp "$BACKUP" "$CONSTS" && echo "restored original VeraDebugTestConsts.cs"
}

verify_restored() { # prints only restored / DIFFERS
  if cmp -s "$BACKUP" "$CONSTS"; then echo "restored"; else echo "DIFFERS"; return 1; fi
}

status() { # which creds.csv row the consts and the compiled bin/ hold (idx/tenant_name/go_user_id only) + consts == backup
  python3 -I - "$CREDS" "$CONSTS" "$SLN" <<'PY'
import csv, glob, re, sys
creds, consts, sln = sys.argv[1:4]
mapping = {"VeraUsername": "vera_username", "VeraPassword": "vera_password", "VeraApiKey": "vera_api_key",
           "VeraClientSecret": "vera_client_secret", "VeraClientId": "vera_client_id", "VeraUserToken": "vera_user_token"}
src = open(consts, encoding="utf-8").read()
cur = {}
for const, column in mapping.items():
    m = re.search(r'const\s+string\s+' + const + r'\s*=\s*@?"([^"\n]*)"\s*;', src)
    cur[column] = m.group(1).strip() if m else None
rows = list(csv.DictReader(open(creds, newline="")))
hits = [r for r in rows if all((r[c] or "").strip() == v for c, v in cur.items())]
if not hits: print("consts: no creds.csv row (original/local creds or a stale export)")
for r in hits: print(f"consts: row idx={r['idx']} tenant_idx={r['tenant_idx']} user_idx={r['user_idx']} "
                     f"tenant_name={r['tenant_name']} go_user_id={r['go_user_id']}")
def tok(r): return (r["vera_user_token"] or "").strip()
m2 = re.search(r'const\s+string\s+VeraUserToken2\s*=\s*@?"([^"\n]*)"\s*;', src)
t2 = m2.group(1).strip() if m2 else None
if t2 is None: print("consts: no VeraUserToken2 line (vera development not pulled)")
elif not t2: print("consts: VeraUserToken2 empty")
else:
    rs = [r["idx"] for r in rows if tok(r) == t2]
    print("consts: VeraUserToken2 = token of row(s) idx=" + ",".join(rs) if rs else "consts: VeraUserToken2 set, no creds.csv row")
# bin/: const strings are inlined (UTF-16LE user-string heap) into every assembly that uses them
def has(blob, vals): return all(v and v.encode("utf-16le") in blob for v in vals)
current = {v for v in (cur["vera_user_token"], t2) if v}
other_tokens = {}
for r in rows:
    if tok(r) and tok(r) not in current: other_tokens.setdefault(tok(r), []).append(r["idx"])
states = {}
def add(st): states[st] = states.get(st, 0) + 1
for dll in sorted(glob.glob(f"{sln}/*/bin/Debug/*/BPP.VeraConnector*.dll")):
    blob = open(dll, "rb").read(); rs = []
    if has(blob, cur.values()): add("the current consts")
    else:
        rs = [r["idx"] for r in rows if has(blob, [(r[c] or "").strip() for c in mapping.values()])]
        if rs: add("creds.csv row(s) " + ",".join(rs) + " - NOT the current consts (stale build output: rebuild, or delete an orphan bin/)")
    if t2 and has(blob, [t2]): add("the current VeraUserToken2")
    # a token that is in neither VeraUserToken nor VeraUserToken2 now, e.g. a VeraUserToken2 from before a restore
    old = sorted({i for t, ids in other_tokens.items() if has(blob, [t]) for i in ids} - set(rs), key=int)
    if old: add("the VeraUserToken of creds.csv row(s) " + ",".join(old) + " - NOT in the current consts (stale build output: rebuild)")
if not states: print("bin: no built assembly embeds the current consts or a creds.csv row")
for st, n in states.items(): print(f"bin: {n} assembl{'y' if n == 1 else 'ies'} embed {st}")
PY
  if [[ ! -f "$BACKUP" ]]; then echo "backup: none"
  elif cmp -s "$BACKUP" "$CONSTS"; then echo "backup: consts == backup (original in place)"
  else echo "backup: consts DIFFER from backup (a swap is in place - run restore)"; fi
}

leak_check() { # leak_check <idx>[,<idx2>] <path>...: files holding a cred value of those rows (names only); exit 1 on a hit
  python3 -I - "$CREDS" "$BACKUP" "$@" <<'PY'
import csv, os, sys
creds, backup, idx, paths = sys.argv[1], sys.argv[2], sys.argv[3], sys.argv[4:]
COLS = ("vera_username", "vera_password", "vera_api_key", "vera_client_secret", "vera_client_id", "vera_user_token")
want = idx.split(",")
rows = [r for r in csv.DictReader(open(creds, newline="")) if r["idx"] in want]
if len(rows) != len(set(want)): sys.exit("leak-check: row not found")
orig = open(backup, "rb").read() if os.path.isfile(backup) else b""
# values shorter than 6 chars prove nothing; values also in the original consts are expected in bin/ after restore
needles = {v: c for row in rows for c in COLS for v in [(row[c] or "").strip()] if len(v) >= 6 and v.encode() not in orig}
files = []
for p in paths:
    if os.path.isfile(p): files.append(p)
    for d, _, fs in os.walk(p):
        files += [os.path.join(d, f) for f in fs]
hits, n = set(), 0
for f in files:
    if f.endswith(".dll") and not os.path.basename(f).startswith("BPP.VeraConnector"): continue
    if os.path.getsize(f) > 64 << 20: continue
    blob = open(f, "rb").read(); n += 1
    for v, c in needles.items():
        if v.encode() in blob or v.encode("utf-16le") in blob: hits.add((c, f))
for c, f in sorted(hits): print(f"leak-check HIT {c}: {f}  (do not open; tell the user)")
print(f"leak-check: {n} file(s), {len(needles)} value(s) of row(s) {idx}, {len(hits)} hit(s)")
sys.exit(1 if hits else 0)
PY
}

build() {
  dotnet build "$SLN/BPP.VeraConnector.sln" -c Debug -v q -nologo >"$LOG/build-$1.log" 2>&1 \
    || { echo "build failed (see $LOG/build-$1.log)"; return 1; }
}

smoke_once() {
  preflight >/dev/null || exit 1
  dotnet test "$TESTS" -c Debug --no-build --filter "FullyQualifiedName~Phase1_Smoke" \
    --logger "console;verbosity=minimal" >"$LOG/smoke-$1-$2.log" 2>&1
}

smoke() {
  local idx=$1
  if smoke_once "$idx" 1; then echo ok; return 0; fi
  sleep "$RETRY_WAIT"
  if smoke_once "$idx" 2; then echo ok-retry; return 0; fi
  echo failed; return 1
}

app_start() {
  ss -ltn "sport = :$PORT" | grep -q LISTEN && die "port $PORT already in use"
  preflight >/dev/null || exit 1
  (cd "$APP" && exec dotnet run --no-build --launch-profile http >"$LOG/app-$1.log" 2>&1) &
  APP_PID=$!
  for _ in $(seq 1 60); do
    curl -s -o /dev/null "http://localhost:$PORT/" && return 0
    sleep 2
  done
  die "App did not start (see $LOG/app-$1.log)"
}

app_stop() {
  [[ -n "${APP_PID:-}" ]] || return 0
  pkill -P "$APP_PID" 2>/dev/null; kill "$APP_PID" 2>/dev/null; wait "$APP_PID" 2>/dev/null
  for _ in $(seq 1 15); do ss -ltn "sport = :$PORT" | grep -q LISTEN || break; sleep 1; done
  APP_PID=
}

throttle() { # wait until MIN_INTERVAL_MS has passed since the last probe GET (persists across rows)
  local now last wait_ms
  now=$(date +%s%3N); last=$(cat "$STATE/last" 2>/dev/null || echo 0)
  wait_ms=$(( last + MIN_INTERVAL_MS - now ))
  (( wait_ms > 0 )) && sleep "$(awk -v m="$wait_ms" 'BEGIN{printf "%.3f", m/1000}')"
  date +%s%3N >"$STATE/last"
}

count_call() { # enforce per-row and total call budgets
  local row total
  row=$(( $(cat "$STATE/row" 2>/dev/null || echo 0) + 1 )); echo "$row" >"$STATE/row"
  total=$(( $(cat "$STATE/total" 2>/dev/null || echo 0) + 1 )); echo "$total" >"$STATE/total"
  (( total > MAX_CALLS_TOTAL )) && die "total VERA call budget ($MAX_CALLS_TOTAL) reached"
  (( row > MAX_CALLS_PER_ROW )) && { echo "row call budget ($MAX_CALLS_PER_ROW) reached" >>"$LOG/http-errors.log"; return 1; }
  return 0
}

get() { # get <url> <outfile> ; GET only, rate limited, backoff on 429/5xx (honours Retry-After)
  local code attempt=0 delay hdr ra
  hdr=$(mktemp)
  while :; do
    count_call || { rm -f "$hdr"; return 1; }
    throttle
    # -g: no URL globbing, or "[1-500]" / "{a,b}" in a URL would fan out into many requests past throttle + budget
    code=$(curl -sg -D "$hdr" -o "$2" -w '%{http_code}' --max-time 120 "$1")
    [[ "$code" == 200 ]] && { rm -f "$hdr"; return 0; }
    attempt=$((attempt + 1))
    if [[ "$code" != 429 && "$code" != 5* && "$code" != 000 ]] || (( attempt > MAX_RETRIES )); then
      echo "GET $1 -> $code (attempts $attempt)" >>"$LOG/http-errors.log"; rm -f "$hdr"; return 1
    fi
    delay=$(( BACKOFF_BASE * (1 << (attempt - 1)) )); (( delay > BACKOFF_MAX )) && delay=$BACKOFF_MAX
    ra=$(awk 'tolower($1)=="retry-after:"{gsub("\r","",$2); print $2}' "$hdr")
    [[ "$ra" =~ ^[0-9]+$ ]] && (( ra > delay )) && delay=$ra
    echo "GET $1 -> $code, backoff ${delay}s (attempt $attempt)" >>"$LOG/http-backoff.log"
    sleep "$delay"
  done
}

# --- GET guard: allowlist + denylist derived from the controllers of the main checkout ---------------------------
guard() { # guard <routes|check> [paths-file]: check prints ALLOW/REFUSE per line, exit 1 if any line is refused
  python3 -I - "$SLN/BPP.VeraConnector.NET.Vera" "$@" <<'PY'
import glob, re, sys
root, mode = sys.argv[1], sys.argv[2]
PREFIX = "api/debug/vera"            # only the unauthenticated debug read controllers are pollable
EXTRA_DENY = {"health-manual"}       # takes credentials in the query string
CRED_PARAM = re.compile(r"(pass|secret|token|apikey|api_key|username|clientid|client_id)", re.I)
# path: no %, [], {}, backslash (encoded traversal, curl globs); query: plain key=value pairs
URL_SHAPE = re.compile(r"/[A-Za-z0-9._~/-]+(\?[A-Za-z0-9._~%=&+,:-]*)?")
VERB = re.compile(r'\[Http(Get|Post|Put|Delete|Patch)(?:\("([^"]*)"\))?\]')
gets, writes = [], []
for f in sorted(glob.glob(f"{root}/**/*Controller.cs", recursive=True)):
    if "/obj/" in f or "/bin/" in f: continue
    src = open(f, encoding="utf-8").read()
    m = re.search(r'\[Route\("([^"]*)"\)\]\s*(?:\[[^\]]*\]\s*)*public\s+(?:sealed\s+)?class', src)
    prefix = m.group(1).strip("/") if m else ""
    for verb, tpl in VERB.findall(src):
        tpl = (tpl or "").strip("/")
        (gets if verb == "Get" else writes).append((prefix, tpl, verb.upper(), f.rsplit("/", 1)[-1]))
def pat(tpl): return "/".join("[^/]+" if re.fullmatch(r"\{[^}]+\}", seg) else re.escape(seg) for seg in tpl.split("/"))
def rx(tpl): return re.compile("^" + pat(tpl) + "$")
allow = [rx(t) for p, t, _, _ in gets if p == PREFIX and t not in EXTRA_DENY]
get_shapes = {(p, re.sub(r"\{[^}]+\}", "{}", t)) for p, t, _, _ in gets}
# write-only routes: a non-GET template without a GET twin of the same shape (GET twins stay pollable)
deny = sorted({(p, t, v, c) for p, t, v, c in writes if (p, re.sub(r"\{[^}]+\}", "{}", t)) not in get_shapes})
deny_rx = [(rx(t), p, t, v, c) for p, t, v, c in deny if t]
if mode == "routes":
    print(f"ALLOW (GET under /{PREFIX}/, {len(allow)} routes):")
    for p, t, _, c in gets:
        if p == PREFIX and t not in EXTRA_DENY: print(f"  GET /{p}/{t}")
    print(f"DENY (write-only routes, {len(deny)} + {sorted(EXTRA_DENY)}):")
    for p, t, v, c in deny: print(f"  {v} {('/' + p) if p else '<BaseController>'}/{t}  [{c}]")
    sys.exit(0)
bad = 0
lines = [l.strip() for l in open(sys.argv[3], encoding="utf-8")]
reqs = [l for l in lines if l and not l.startswith("#")]
if not reqs: print("REFUSE: paths file has no requests"); sys.exit(1)
for n, line in enumerate(reqs, 1):
    parts = line.split()
    why, path = None, ""
    if len(parts) != 2: why = 'expected "GET /api/debug/vera/<route>[?query]"'
    else:
        method, url = parts[0].upper(), parts[1]
        path, _, query = url.partition("?")
        path = path.strip("/")
        if method != "GET": why = f"method {method} (GET only)"
        elif not URL_SHAPE.fullmatch(url): why = "URL must be /path[?query] of plain characters (no %, [], {} or backslash in the path)"
        elif ".." in path or "//" in url: why = "path traversal / empty segment"
        elif any(CRED_PARAM.search(kv.split("=", 1)[0]) for kv in query.split("&") if kv): why = "credential-like query parameter"
        elif path.rsplit("/", 1)[-1] in EXTRA_DENY or any(path.startswith(PREFIX + "/" + x) for x in EXTRA_DENY):
            why = "denylisted route (takes credentials)"
        else:
            tail = path[len(PREFIX) + 1:] if path.startswith(PREFIX + "/") else None
            for r, p, t, v, c in deny_rx:
                cand = (tail if p == PREFIX else path) or ""
                if r.match(cand) or (p != PREFIX and re.search("(^|/)" + pat(t) + "$", path)):
                    why = f"write route {v} {t} [{c}]"; break
            if not why:
                if tail is None: why = f"not under /{PREFIX}/"
                elif not any(r.match(tail) for r in allow): why = "no matching GET route in the debug controllers"
    shown = line if len(parts) == 2 else "<malformed>"
    if why and "credential" in why: shown = f"{parts[0]} /{path}?<redacted>"   # never echo a cred-like query
    print(f"{'REFUSE' if why else 'ALLOW '} {n:3}: {shown}" + (f"  ({why})" if why else ""))
    bad += bool(why)
print(f"{len(reqs)} request(s), {bad} refused")
sys.exit(1 if bad else 0)
PY
}

poll() { # poll <paths-file> <outdir>: guarded, rate-limited GETs against the local App
  local n=0 method url slug paths=$2/paths.txt
  cp "$1" "$paths" || die "cannot copy the paths file"   # guard and loop read the same snapshot
  guard check "$paths" >"$2/guard.txt" || { cat "$2/guard.txt"; die "GET guard refused the paths file"; }
  preflight || exit 1   # second write-gate check, right before the first live GET of the batch
  echo 0 >"$STATE/row"
  while read -r method url; do
    [[ -z "$method" || "$method" == \#* ]] && continue
    n=$((n + 1)); slug=$(printf '%02d-%s' "$n" "$(echo "${url#/api/debug/vera/}" | tr -c 'A-Za-z0-9._-' '_' | cut -c1-80)")
    if get "http://localhost:$PORT$url" "$2/$slug.json"; then echo "ok   $method $url -> $2/$slug.json"
    else echo "FAIL $method $url (see $LOG/http-errors.log)"; fi
  done <"$paths"
}

session_cleanup() { # EXIT trap of use: stop App, restore, rebuild, leak-check (globals only: locals are gone here)
  app_stop; restore >/dev/null; echo "consts: $(verify_restored)"
  if [[ -n "$BUILT" ]]; then
    if build restore; then echo "rebuilt with original consts"
    else echo "WARNING: rebuild after restore failed: bin/ still holds the swapped creds"; fi
  fi
  [[ -n "${S_IDX:-}" ]] && leak_check "${S_IDX}${S_IDX2:+,$S_IDX2}" ${S_OUT:+"$S_OUT"} "$LOG" "$SLN"/*/bin/Debug
}

use_session() { # use_session <sel> [paths-file]
  local sel=$1 paths=${2:-} s
  if [[ -n "$paths" ]]; then guard check "$paths" >/dev/null || { guard check "$paths"; die "GET guard refused $paths"; }; fi
  preflight_session || exit 1
  S_IDX=$(sel_idx "$sel") || exit 1
  S_OUT=$SESSION/out/$(date +%Y%m%d-%H%M%S)-row$S_IDX; mkdir -p "$S_OUT"
  echo 0 >"$STATE/total"   # MAX_CALLS_TOTAL is per invocation
  BUILT=
  trap session_cleanup EXIT
  trap 'exit 130' INT TERM HUP
  swap "$S_IDX" || exit 1
  BUILT=1; build "$S_IDX" || exit 1
  s=$(smoke "$S_IDX") || die "Phase1 smoke $s (see $LOG/smoke-$S_IDX-*.log): network / mTLS cert / creds of row $S_IDX (VERA PROD needs no VPN)"
  echo "smoke: $s"
  [[ -n "$paths" ]] || return 0
  app_start "$S_IDX"
  poll "$paths" "$S_OUT"
  echo "output: $S_OUT"
}

test_filter_ok() { # test_filter_ok <filter>: read-only prod suites only; '&' terms only, so no term can widen the run
  python3 -I - "$1" <<'PY'
import re, sys
f = sys.argv[1].strip()
why = None
if not f: why = "empty filter"
elif re.search(r"verawrite", f, re.I): why = "filter names VeraWrite"
elif re.search(r"[|()]", f): why = "only '&' between terms: '|' or parentheses could widen the run"
else:
    terms = [t.strip() for t in f.split("&")]
    if not any(t == "Category=VeraProdReadOnly" or re.fullmatch(r"FullyQualifiedName[~=][A-Za-z0-9_.]*Phase1_Smoke[A-Za-z0-9_.]*", t)
               for t in terms):
        why = "needs a term 'Category=VeraProdReadOnly' or 'FullyQualifiedName~Phase1_Smoke'"
if why: print(f"REFUSE filter: {why}"); sys.exit(1)
print("filter: ok")
PY
}

test_report() { # test_report <idx>[,<idx2>] <log>: dotnet summary lines, cred values of those rows masked
  python3 -I - "$CREDS" "$1" "$2" <<'PY'
import csv, re, sys
creds, idx, log = sys.argv[1:4]
COLS = ("vera_username", "vera_password", "vera_api_key", "vera_client_secret", "vera_client_id", "vera_user_token")
want = idx.split(",")
rows = [r for r in csv.DictReader(open(creds, newline="")) if r["idx"] in want]
needles = {v: c for row in rows for c in COLS for v in [(row[c] or "").strip()] if len(v) >= 6}
keep = re.compile(r"^\s*(Passed!|Failed!|Skipped!|Failed |Skipped |Total tests|No test (matches|is available)|"
                  r"The active test run was aborted|Test Run Aborted)")
lines = [l.rstrip() for l in open(log, encoding="utf-8", errors="replace") if keep.match(l)]
hits = set()
for l in lines[:200]:
    for v, c in sorted(needles.items(), key=lambda x: -len(x[0])):
        if v in l: l = l.replace(v, f"<masked {c}>"); hits.add(c)
    print(l)
if len(lines) > 200: print(f"... {len(lines) - 200} more summary line(s) in the log")
for c in sorted(hits): print(f"test-report HIT {c}: {log}  (do not open; tell the user)")
PY
}

test_session() { # test_session <sel> <sel2 or empty> <filter>
  local sel=$1 sel2=$2 filter=$3 log rc
  test_filter_ok "$filter" >/dev/null || die "filter refused"
  preflight_session || exit 1
  S_IDX=$(sel_idx "$sel") || exit 1
  S_IDX2=; if [[ -n "$sel2" ]]; then S_IDX2=$(sel_idx "$sel2") || exit 1; fi
  S_OUT=; BUILT=
  trap session_cleanup EXIT
  trap 'exit 130' INT TERM HUP
  swap "$S_IDX" || exit 1
  if [[ -n "$S_IDX2" ]]; then set_token2 "$S_IDX2" || exit 1; fi
  preflight >/dev/null || exit 1   # second write-gate check, before the build
  BUILT=1; build "test-$S_IDX" || exit 1
  preflight || exit 1              # third write-gate check, right before the run
  log=$LOG/test-$S_IDX-$(date +%Y%m%d-%H%M%S).log
  dotnet test "$TESTS" -c Debug --no-build --filter "$filter" --logger "console;verbosity=minimal" >"$log" 2>&1; rc=$?
  test_report "${S_IDX}${S_IDX2:+,$S_IDX2}" "$log"
  echo "dotnet test exit=$rc (log: $log)"
  exit "$rc"
}

# --- selftest: the real script, path-rewritten into a temp sandbox with dummy canary creds -----------------------
st_run() { # st_run <name> <args...>: run the sandbox copy; output in out/<name>.txt, exit code in ST_RC
  HOME=$ST_SB/home PATH=$ST_SB/bin:$PATH bash "$ST_SB/vera-session.sh" "${@:2}" >"$ST_SB/out/$1.txt" 2>&1; ST_RC=$?
}
st_lib() { # st_lib <name> <function> <args...>: call one function of the sourced sandbox copy
  # shellcheck disable=SC2016  # $1/$@ belong to the inner bash
  HOME=$ST_SB/home PATH=$ST_SB/bin:$PATH bash -c 'source "$1"; shift; "$@"' st "$ST_SB/vera-session.sh" "${@:2}" \
    >"$ST_SB/out/$1.txt" 2>&1; ST_RC=$?
}
st_has() { grep -qF -- "$2" "$ST_SB/out/$1.txt"; }
st_check() { # st_check <label> <command...>: PASS/FAIL; on FAIL show the last output if it holds no canary
  local label=$1; shift
  if "$@"; then echo "PASS $label"; return 0; fi
  echo "FAIL $label"; ST_FAIL=1
  if [[ -n "$ST_LAST" ]] && ! grep -qF -f "$ST_SB/canaries.txt" "$ST_SB/out/$ST_LAST.txt"; then
    sed 's/^/     | /' "$ST_SB/out/$ST_LAST.txt" | head -20
  fi
}
st_refused() { [[ "$ST_RC" != 0 ]] && st_has "$ST_LAST" "$1"; }
st_ok() { [[ "$ST_RC" == 0 ]] && st_has "$ST_LAST" "$1"; }

# shellcheck disable=SC2016,SC2317  # eval strings expand later; st_paths is called through st_check
selftest() {
  local sb m sln app consts copy f
  ST_SB=$(realpath "$(mktemp -d)") || die "mktemp failed"; ST_FAIL=0; ST_LAST=
  trap 'rm -rf "$ST_SB"' EXIT
  sb=$ST_SB; m=$sb/main; sln=$m/BPP.VeraConnector.NET; app=$sln/BPP.VeraConnector.NET.App
  consts=$sln/BPP.VeraConnector.NET.Vera/Consts/VeraDebugTestConsts.cs; copy=$sb/vera-session.sh
  mkdir -p "$sb/home" "$sb/out" "$sb/bin" "$sb/audit" "$app/Certificates" "${consts%/*}" "$sb/leak/hit" "$sb/leak/clean"

  # copy of this script; every path variable points into the sandbox
  sed -E -e "s|^MAIN=.*|MAIN=$m|" -e "s|^SLN=.*|SLN=$sln|" -e "s|^APP=.*|APP=$app|" -e "s|^CONSTS=.*|CONSTS=$consts|" \
    -e "s|^TESTS=.*|TESTS=$sln/BPP.VeraConnector.NET.Integration.Tests/BPP.VeraConnector.NET.Integration.Tests.csproj|" \
    -e "s|^AUDIT=.*|AUDIT=$sb/audit|" -e "s|^CREDS=.*|CREDS=$sb/audit/creds.csv|" \
    -e "s|^BACKUP=.*|BACKUP=$sb/audit/VeraDebugTestConsts.cs.orig|" -e "s|^SESSION=.*|SESSION=$sb/audit/session|" \
    "$SELF" >"$copy"
  st_paths() { [[ $(grep -cE '^(MAIN|SLN|APP|CONSTS|TESTS|AUDIT|CREDS|BACKUP|SESSION)=' "$copy") == 9 ]] &&
    ! grep -E '^(MAIN|SLN|APP|CONSTS|TESTS|AUDIT|CREDS|BACKUP|SESSION)=' "$copy" | grep -vqF "=$sb/"; }
  st_check "sandbox copy: all 9 path variables point into the sandbox" st_paths || { echo "selftest: FAIL"; return 1; }
  # any dotnet call from the copy would leave this marker
  printf '#!/bin/sh\ntouch "%s/dotnet-called"\nexit 1\n' "$sb" >"$sb/bin/dotnet"; chmod +x "$sb/bin/dotnet"

  # dummy checkout: consts with the same const lines, write gates false, VERA on a non-dmz211 dummy host
  cat >"$consts" <<'CS'
namespace BPP.VeraConnector.NET.Vera.Consts;

public static class VeraDebugTestConsts
{
    public const string VeraUsername = "selftest-orig-username";
    public const string VeraPassword = "selftest-orig-password";
    public const string VeraApiKey = "selftest-orig-apikey";
    public const string VeraClientSecret = "selftest-orig-clientsecret";
    public const string VeraClientId = "selftest-orig-clientid";
    public const string VeraUserToken = "selftest-orig-usertoken";
    public const string VeraUserToken2 = "";
}
CS
  cp "$consts" "$sb/consts.pristine"
  for f in appsettings.json appsettings.local.json; do
    cat >"$app/$f" <<'JSON'
{
  "Vera": { "ApiBaseUrl": "https://vera-selftest.invalid/api", "ApiTokenBaseUrl": "https://vera-selftest.invalid/token",
            "ClientCertificatePassword": "selftest-dummy" },
  "FeatureTogglesVeraSync": { "EnableWriteAccess": false },
  "VeraIntegrationTesting": { "VeraWriteTestsEnabled": false }
}
JSON
  done
  echo dummy >"$app/Certificates/gobrokernet.p12"
  if ! { git -C "$m" init -q -b development &&
         git -C "$m" -c user.name=selftest -c user.email=selftest@example.invalid -c commit.gpgsign=false \
           -c core.hooksPath=/dev/null add -A &&
         git -C "$m" -c user.name=selftest -c user.email=selftest@example.invalid -c commit.gpgsign=false \
           -c core.hooksPath=/dev/null commit -q -m selftest; }; then
    echo "FAIL sandbox git repo"; echo "selftest: FAIL"; return 1
  fi
  ST_LAST=guard; st_run "$ST_LAST" install-guard;          st_check "install-guard writes the commit guard" st_ok "commit guard installed"
  echo "// staged canary" >>"$consts"; git -C "$m" add -- "$consts"
  if git -C "$m" -c user.name=selftest -c user.email=selftest@example.invalid -c commit.gpgsign=false commit -q -m leak >/dev/null 2>&1; then
    echo "FAIL commit guard let a staged VeraDebugTestConsts.cs through"; echo "selftest: FAIL"; return 1
  fi
  echo "PASS commit guard refuses a commit with VeraDebugTestConsts.cs staged"
  git -C "$m" restore --staged -- "$consts" && git -C "$m" checkout -q -- "$consts"

  # dummy creds.csv: column names of vera-tenant-creds.sql; T1 rows 1+2 own tokens, row 3 empty token; T2 rows 4+5 share one
  python3 -I - "$sb/audit/creds.csv" "$sb/canaries.txt" "$sb/ids.env" <<'PY'
import csv, os, secrets, sys, uuid
out, can, ids = sys.argv[1:4]
TENANT = ("vera_username", "vera_password", "vera_api_key", "vera_client_secret", "vera_client_id")
def c(col): return f"CANARY-{col}-{secrets.token_hex(8)}"
t = {n: {"tenant_id": str(uuid.uuid4()), "tenant_name": f"Selftest Tenant {n}", **{k: c(k) for k in TENANT}} for n in (1, 2)}
t[3] = {**t[1], "tenant_id": str(uuid.uuid4()), "tenant_name": "Selftest Tenant 3"}   # 2nd BPP tenant, same VERA account as T1
shared, tok1 = c("vera_user_token"), c("vera_user_token")
spec = [(1, 1, tok1), (1, 2, c("vera_user_token")), (1, 3, ""), (2, 1, shared), (2, 2, shared),
        (3, 1, tok1), (3, 2, c("vera_user_token"))]
hdr = ["idx", "tenant_idx", "user_idx", "tenant_id", "tenant_name", "go_user_id", *TENANT, "vera_user_token"]
rows = [{"idx": str(i), "tenant_idx": str(tn), "user_idx": str(un), "go_user_id": str(uuid.uuid4()),
         "vera_user_token": tok, **t[tn]} for i, (tn, un, tok) in enumerate(spec, 1)]
with open(out, "w", newline="") as fh:
    w = csv.DictWriter(fh, hdr); w.writeheader(); w.writerows(rows)
os.chmod(out, 0o600)
open(can, "w").write("\n".join(sorted({r[k] for r in rows for k in (*TENANT, "vera_user_token") if r[k]})) + "\n")
open(ids, "w").write(f"T2_ID={t[2]['tenant_id']}\nU5_ID={rows[4]['go_user_id']}\n")
PY
  # shellcheck disable=SC1091
  source "$sb/ids.env"

  ST_LAST=resolve-idx; st_run "$ST_LAST" resolve 2;        st_check "resolve by row idx" st_ok "idx=2 "
  ST_LAST=resolve-T1; st_run "$ST_LAST" resolve T1;        st_check "resolve by T<n>" st_ok "idx=1 "
  ST_LAST=resolve-tid; st_run "$ST_LAST" resolve "$T2_ID"; st_check "resolve by tenant_id (oldest broker)" st_ok "idx=4 "
  ST_LAST=resolve-uid; st_run "$ST_LAST" resolve "$U5_ID"; st_check "resolve by go_user_id" st_ok "idx=5 "
  ST_LAST=resolve-none; st_run "$ST_LAST" resolve T9;      st_check "resolve refuses an unknown tenant" st_refused "ABORT"

  ST_LAST=status-0; st_run "$ST_LAST" status
  st_check "status before swap: no row, token2 empty, no backup" eval \
    'st_has status-0 "consts: no creds.csv row" && st_has status-0 "VeraUserToken2 empty" && st_has status-0 "backup: none"'
  ST_LAST=t2-noswap; st_run "$ST_LAST" set-token2 1
  st_check "set-token2 refused while no row is swapped" st_refused "match no creds.csv row"

  ST_LAST=swap-2; st_run "$ST_LAST" swap 2;                st_check "swap row 2" st_ok "swapped row 2"
  ST_LAST=status-1; st_run "$ST_LAST" status;              st_check "status after swap names row 2" st_ok "consts: row idx=2 "
  ST_LAST=t2-other; st_run "$ST_LAST" set-token2 4;        st_check "set-token2 refuses another tenant" st_refused "other VERA tenant creds than the consts"
  ST_LAST=t2-empty; st_run "$ST_LAST" set-token2 3;        st_check "set-token2 refuses an empty token" st_refused "empty vera_user_token"
  ST_LAST=t2-same; st_run "$ST_LAST" set-token2 2;         st_check "set-token2 refuses the consts' own token" st_refused "same VERA user token"
  ST_LAST=t2-ok; st_run "$ST_LAST" set-token2 1;           st_check "set-token2 row 1" st_ok "set VeraUserToken2 from row 1"
  ST_LAST=status-2; st_run "$ST_LAST" status;              st_check "status names VeraUserToken2 = row 1" st_ok "VeraUserToken2 = token of row(s) idx=1"

  # fake build output while swapped (UTF-16LE): one assembly with row 2's consts, one with only row 1's token
  python3 -I - "$sb/audit/creds.csv" "$sln" <<'PY'
import csv, os, sys
rows = {r["idx"]: r for r in csv.DictReader(open(sys.argv[1], newline=""))}
cols = ("vera_username", "vera_password", "vera_api_key", "vera_client_secret", "vera_client_id", "vera_user_token")
def dll(proj, vals):
    d = f"{sys.argv[2]}/{proj}/bin/Debug/net10.0"; os.makedirs(d, exist_ok=True)
    open(f"{d}/{proj}.dll", "wb").write(b"MZ\0" + b"\0".join(v.encode("utf-16le") for v in vals))
dll("BPP.VeraConnector.NET.Vera", [rows["2"][c] for c in cols])
dll("BPP.VeraConnector.NET.Integration.Tests", [rows["1"]["vera_user_token"]])
PY
  ST_LAST=status-3; st_run "$ST_LAST" status
  st_check "status bin: current consts + current VeraUserToken2" eval \
    'st_has status-3 "embed the current consts" && st_has status-3 "embed the current VeraUserToken2"'

  ST_LAST=restore-1; st_run "$ST_LAST" restore
  st_check "restore prints restored" st_ok "restored"
  st_check "swap -> set-token2 -> restore round-trips byte for byte" cmp -s "$consts" "$sb/consts.pristine"
  ST_LAST=status-4; st_run "$ST_LAST" status
  st_check "status after restore: consts == backup, stale bin/ incl. old token2 flagged" eval \
    'st_has status-4 "consts == backup" && st_has status-4 "embed creds.csv row(s) 2 - NOT the current consts" && st_has status-4 "VeraUserToken of creds.csv row(s) 1,6 - NOT in the current consts"'

  # real case: the swapped row's creds also belong to another BPP tenant (rows 1 and 6), token2 from the same VERA account
  ST_LAST=swap-1; st_run "$ST_LAST" swap 1;                st_check "swap row 1 (VERA account shared by 2 BPP tenants)" st_ok "swapped row 1"
  ST_LAST=t2-shared-acct; st_run "$ST_LAST" set-token2 2;  st_check "set-token2 accepts a row of the same VERA account" st_ok "set VeraUserToken2 from row 2"
  ST_LAST=t2-other-bpp; st_run "$ST_LAST" set-token2 7;    st_check "set-token2 accepts the same VERA account under another BPP tenant" st_ok "set VeraUserToken2 from row 7"
  ST_LAST=restore-1b; st_run "$ST_LAST" restore;           st_check "restore after the shared-account case" cmp -s "$consts" "$sb/consts.pristine"
  ST_LAST=swap-4; st_run "$ST_LAST" swap 4;                st_check "swap row 4" st_ok "swapped row 4"
  ST_LAST=t2-shared; st_run "$ST_LAST" set-token2 5;       st_check "set-token2 refuses a row sharing the token" st_refused "same VERA user token"
  ST_LAST=restore-2; st_run "$ST_LAST" restore;            st_check "restore after swap 4" cmp -s "$consts" "$sb/consts.pristine"

  # consts without a VeraUserToken2 line (development not pulled), then an old backup without that line
  rm -f "$sb/audit/VeraDebugTestConsts.cs.orig"; sed -i '/VeraUserToken2/d' "$consts"
  ST_LAST=swap-2b; st_run "$ST_LAST" swap 2;               st_check "swap row 2 (consts without VeraUserToken2)" st_ok "swapped row 2"
  ST_LAST=t2-noline; st_run "$ST_LAST" set-token2 1;       st_check "set-token2 refuses without a VeraUserToken2 line" st_refused "pull vera development first"
  sed -i 's|^}$|    public const string VeraUserToken2 = "";\n}|' "$consts"
  ST_LAST=t2-oldbackup; st_run "$ST_LAST" set-token2 1;    st_check "set-token2 refuses a backup without VeraUserToken2" st_refused "backup has no empty VeraUserToken2"
  ST_LAST=restore-3; st_run "$ST_LAST" restore;            st_check "restore copies the backup" cmp -s "$consts" "$sb/audit/VeraDebugTestConsts.cs.orig"
  cp "$sb/consts.pristine" "$consts"; rm -f "$sb/audit/VeraDebugTestConsts.cs.orig"

  # leak-check: planted canaries are reported by column + file, never by value
  python3 -I - "$sb/audit/creds.csv" "$sb/leak" <<'PY'
import csv, sys
rows = {r["idx"]: r for r in csv.DictReader(open(sys.argv[1], newline=""))}
open(f"{sys.argv[2]}/hit/plain.txt", "w").write("x " + rows["2"]["vera_password"] + " y\n")
open(f"{sys.argv[2]}/hit/wide.bin", "wb").write(b"\0" + rows["1"]["vera_user_token"].encode("utf-16le"))
open(f"{sys.argv[2]}/clean/none.txt", "w").write("nothing here\n")
PY
  ST_LAST=leak-hit; st_lib "$ST_LAST" leak_check 2,1 "$sb/leak/hit"
  st_check "leak-check finds the planted canaries (column + file)" eval \
    '[[ $ST_RC == 1 ]] && st_has leak-hit "HIT vera_password: $ST_SB/leak/hit/plain.txt" && st_has leak-hit "HIT vera_user_token: $ST_SB/leak/hit/wide.bin"'
  ST_LAST=leak-clean; st_lib "$ST_LAST" leak_check 2,1 "$sb/leak/clean"
  st_check "leak-check passes a clean dir" st_ok "0 hit(s)"

  # test summary: cred values masked, hit reported
  python3 -I - "$sb/audit/creds.csv" "$sb/leak/test.log" <<'PY'
import csv, sys
rows = {r["idx"]: r for r in csv.DictReader(open(sys.argv[1], newline=""))}
open(sys.argv[2], "w").write("noise\n  Failed Some.Test(\"" + rows["1"]["vera_user_token"] + "\") [1 s]\n"
                             "Failed!  - Failed: 1, Passed: 3, Skipped: 0, Total: 4\n")
PY
  ST_LAST=report; st_lib "$ST_LAST" test_report 2,1 "$sb/leak/test.log"
  st_check "test summary masks cred values and reports the hit" eval \
    'st_has report "Failed!  - Failed: 1" && st_has report "<masked vera_user_token>" && st_has report "test-report HIT vera_user_token"'

  # filter guard of 'test': refused before any swap, accepted filters pass the guard
  local n=0 flt
  for flt in "Category=Integration" "Category=VeraProdReadOnly|Category=Integration" \
             "Category=VeraProdReadOnly&FullyQualifiedName~VeraWrite" "FullyQualifiedName!~Phase1_Smoke" "(Category=VeraProdReadOnly)"; do
    n=$((n + 1)); ST_LAST=test-refused-$n; st_run "$ST_LAST" test 2 --token2 1 "$flt"
    st_check "test refuses filter '$flt' before any swap" eval \
      'st_refused "REFUSE filter" && cmp -s "$ST_SB/main/BPP.VeraConnector.NET/BPP.VeraConnector.NET.Vera/Consts/VeraDebugTestConsts.cs" "$ST_SB/consts.pristine" && [[ ! -e "$ST_SB/audit/VeraDebugTestConsts.cs.orig" ]]'
  done
  for flt in "Category=VeraProdReadOnly&FullyQualifiedName~Phase12" "FullyQualifiedName~Phase1_Smoke"; do
    n=$((n + 1)); ST_LAST=test-guard-$n; st_lib "$ST_LAST" test_filter_ok "$flt"
    st_check "filter guard accepts '$flt'" st_ok "filter: ok"
  done
  ST_LAST=
  st_check "no dotnet call from the sandbox" test ! -e "$sb/dotnet-called"
  st_check "no canary value in any captured output ($(find "$sb/out" -type f | wc -l) files)" eval \
    '! grep -rqF -f "$ST_SB/canaries.txt" "$ST_SB/out"'

  if [[ "$ST_FAIL" == 0 ]]; then echo "selftest: PASS"; else echo "selftest: FAIL"; fi
  [[ "$ST_FAIL" == 0 ]]
}

[[ "${BASH_SOURCE[0]}" == "$0" ]] || return 0   # sourced: functions only

SELF=$(realpath "$0")
case "${1:-}" in # no main checkout cwd needed
  resolve) [[ -n "${2:-}" ]] || die "resolve <sel>"; resolve "$2"; exit $? ;;
  status) status; exit 0 ;;
  routes) guard routes; exit $? ;;
  poll) [[ "${2:-}" == --dry-run && -n "${3:-}" ]] || die "only 'poll --dry-run <paths>' runs standalone; live polls go through 'use <sel> <paths>'"
    guard check "$3"; exit $? ;;
  use) PATHS_FILE=; if [[ -n "${3:-}" ]]; then PATHS_FILE=$(realpath -e -- "$3") || die "paths file not found"; fi ;;
  selftest) selftest; exit $? ;;
  test) T_SEL=${2:-}; T_SEL2=; T_FILTER=${3:-}
    if [[ "${3:-}" == --token2 ]]; then T_SEL2=${4:-}; T_FILTER=${5:-}; (( $# == 5 )) || T_FILTER=
    else (( $# == 3 )) || T_FILTER=; fi
    [[ -n "$T_SEL" && -n "$T_FILTER" ]] || die "test <sel> [--token2 <sel2>] <filter>"
    [[ "${3:-}" != --token2 || -n "$T_SEL2" ]] || die "test <sel> [--token2 <sel2>] <filter>"
    test_filter_ok "$T_FILTER" || die "filter refused, nothing swapped" ;;
esac

cd "$MAIN" || die "main checkout missing"
case "${1:-}" in
  preflight) preflight_session ;;
  install-guard) install_guard ;;
  use) [[ -n "${2:-}" ]] || die "use <sel> [paths]"; use_session "$2" "$PATHS_FILE" ;;
  swap) [[ -n "${2:-}" ]] || die "swap <sel>"; preflight_session || exit 1; idx=$(sel_idx "$2") || exit 1
    swap "$idx" && echo "NOTE: creds stay swapped until 'restore' (then build once: bin/ embeds the consts)" ;;
  set-token2) [[ -n "${2:-}" ]] || die "set-token2 <sel>"; preflight || exit 1; idx=$(sel_idx "$2") || exit 1
    set_token2 "$idx" && echo "NOTE: VeraUserToken2 stays set until 'restore' (then build once: bin/ embeds the consts)" ;;
  test) test_session "$T_SEL" "$T_SEL2" "$T_FILTER" ;;
  restore) restore; verify_restored ;;
  *) sed -n 2,27p "$SELF"; exit 1 ;;
esac
