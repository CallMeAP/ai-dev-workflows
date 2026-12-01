# shellcheck shell=bash
# Shared settings and helpers for bpp-migrate-dev. Sourced by migrate-dev.sh.
# Every path and tool can be moved by an env var, so the tests run on fixtures only.

USER_EMAIL=${BPP_MIGRATE_DEV_USER_EMAIL:-a.pittrich@lipso.dev}
USER_LOGIN=${BPP_MIGRATE_DEV_USER_LOGIN:-apittrich}
STATE=${BPP_MIGRATE_DEV_STATE:-$HOME/.claude/state/bpp-migrate-dev}
RS=${BPP_MIGRATE_DEV_RS_LIB:-$HOME/.claude/skills/bpp-release-staging/lib}
REPO=${BPP_MIGRATE_DEV_REPO:-$HOME/Entwicklung/bpp/bpp-shared}
RELEASE_LOCK=${BPP_MIGRATE_DEV_RELEASE_LOCK:-$HOME/.claude/state/bpp-release/lock}
LOCAL_REF=${BPP_MIGRATE_DEV_LOCAL_APPSETTINGS:-$HOME/Entwicklung/bpp/bpp-backend/BPP.Backend.NET/BPP.Backend.NET.App/appsettings.local.json}
MANIFEST=${BPP_MIGRATE_DEV_MANIFEST:-$HOME/.claude/bpp-fleet/manifest.tsv}
PROJ=${BPP_MIGRATE_DEV_PROJECT:-lipso%2Fclients%2Fbrokernet%2Fbpp-shared}
PIPELINE_WAIT=${BPP_MIGRATE_DEV_PIPELINE_WAIT:-1500}
PIPELINE_POLL=${BPP_MIGRATE_DEV_PIPELINE_POLL:-30}
LOCAL_TIMEOUT=${BPP_MIGRATE_DEV_LOCAL_TIMEOUT:-600}
BUILD_TIMEOUT=${BPP_MIGRATE_DEV_BUILD_TIMEOUT:-900}
DEV_TIMEOUT=${BPP_MIGRATE_DEV_DEV_TIMEOUT:-1800}
STALE_SECS=10800

MIG_REL=BPP.Shared.NET/BPP.Shared.NET.DbMigrator
MIG_DIR=$MIG_REL/Migrations
CSPROJ_REL=$MIG_REL/BPP.Shared.NET.DbMigrator.csproj
SNAPSHOT_REL=$MIG_DIR/BppContextModelSnapshot.cs
ID_RE='^[0-9]{14}_[A-Za-z0-9_]+$'
HERE_LIB=$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)

# Run-wide values, set by the dispatcher and the steps.
RUN_ID=''
RUN_DIR=''
MODE=''
NO_LOCAL=no
SINCE=''
ACK_REASON=''
ACKS=()
S=''
S8=''
B=''
WT=''
WARNS=0
PENDING_N=0
APPLIED_N=0
LOCK_HELD=no
LOCAL_CONN=''
ABORT_CODE=0

# ---- output lines
ok() { printf 'OK %s\n' "$*"; }
info() { printf 'INFO %s\n' "$*"; }
warn() { WARNS=$((WARNS + 1)); printf 'WARN %s\n' "$*"; }
next() { printf 'NEXT %s\n' "$*"; }
# abort_line KIND text: prints one ABORT line without stopping
abort_line() { local k=$1; shift; printf 'ABORT-%s %s\n' "$k" "$*"; }
# collect KIND code text: prints the ABORT line and goes on; the first one sets the exit code
collect() {
  local k=$1 code=$2
  shift 2
  abort_line "$k" "$*"
  [ "$ABORT_CODE" -ne 0 ] || ABORT_CODE=$code
}
# abort_gate: ends the run when any ABORT was collected so far
abort_gate() { [ "$ABORT_CODE" -eq 0 ] || exit "$ABORT_CODE"; }
# die KIND code text: prints the ABORT line and ends the run.
# An ABORT collected before wins the exit code: it needs the user, a rerun would not help.
die() {
  local k=$1 code=$2
  shift 2
  abort_line "$k" "$*"
  [ "$ABORT_CODE" -eq 0 ] || code=$ABORT_CODE
  exit "$code"
}

# ---- acks given by the user
# has_ack KEY: true when KEY was passed with --ack. A key with a sha matches any sha prefix of 7+ chars.
has_ack() {
  local want=$1 a wsha wrest asha arest
  for a in "${ACKS[@]+"${ACKS[@]}"}"; do
    [ "$a" = "$want" ] && return 0
    wsha=${want%%:*}; wrest=${want#"$wsha"}
    asha=${a%%:*}; arest=${a#"$asha"}
    if [ "$wrest" = "$arest" ] && [ ${#asha} -ge 7 ] && [[ $asha =~ ^[0-9a-f]+$ ]] && [[ $wsha =~ ^[0-9a-f]{40}$ ]]; then
      case "$wsha" in "$asha"*) return 0 ;; esac
    fi
  done
  return 1
}

# ---- Npgsql connection strings
# conn_get <conn> <key>...: prints the value of the first matching key (case and spaces ignored)
conn_get() {
  local rest=$1 part key value want
  shift
  while [ -n "$rest" ]; do
    part=${rest%%;*}
    if [ "$part" = "$rest" ]; then rest=''; else rest=${rest#*;}; fi
    case "$part" in *=*) ;; *) continue ;; esac
    key=$(printf '%s' "${part%%=*}" | tr -d ' \t' | tr '[:upper:]' '[:lower:]')
    value=${part#*=}
    case "$value" in
      \"*\") value=${value#\"}; value=${value%\"} ;;
      \'*\') value=${value#\'}; value=${value%\'} ;;
    esac
    for want in "$@"; do
      if [ "$key" = "$want" ]; then printf '%s' "$value"; return 0; fi
    done
  done
  return 1
}

is_local_host() {
  case "$1" in localhost|127.0.0.1|::1) return 0 ;; *) return 1 ;; esac
}

# conn_target <conn>: prints "host:port/db" with localhost names made equal
conn_target() {
  local h p d
  h=$(conn_get "$1" host server) || h=''
  p=$(conn_get "$1" port) || p=5432
  d=$(conn_get "$1" database db) || d=''
  is_local_host "$h" && h=localhost
  printf '%s:%s/%s' "$h" "$p" "$d"
}

# redact <conn>: removes the connection string and its password from stdin
redact() {
  # shellcheck source=/dev/null
  . "$RS/redact.sh"
  redact_stream "$1"
}

# ---- git and files at S
git_r() { git -C "$REPO" "$@"; }
# repo_ids: migration ids at S, sorted
repo_ids() {
  git_r ls-tree --name-only "$S" -- "$MIG_DIR/" | sed 's#.*/##' | grep -v '\.Designer\.cs$' \
    | sed -n 's/\.cs$//p' | grep -E "$ID_RE" | LC_ALL=C sort
}
# mig_file <id>: path of the migration .cs at S
mig_file() { printf '%s/%s.cs' "$MIG_DIR" "$1"; }

# ---- dev DB reads (always through the release-staging wrapper, read-only)
dev_query() { bash "$RS/run-stage-sql.sh" --readonly development --query "$1"; }
# dev_history: dev migration ids, one per line, sorted. The column is migration_id (snake case).
dev_history() {
  local out rc
  out=$(dev_query 'COPY (SELECT migration_id FROM "__EFMigrationsHistory" ORDER BY 1) TO STDOUT')
  rc=$?
  [ "$rc" -eq 0 ] || { printf '%s\n' "$out" | tail -3 >&2; return "$rc"; }
  printf '%s\n' "$out" | grep -E "$ID_RE" | LC_ALL=C sort
}
# dev_number <sql returning one number>: prints the number or fails
dev_number() {
  local out n
  out=$(dev_query "COPY (SELECT 'N=' || ($1)) TO STDOUT") || return 1
  n=$(printf '%s\n' "$out" | sed -n 's/^N=\([0-9.e+-]*\)$/\1/p' | head -1)
  [ -n "$n" ] || return 1
  printf '%s' "$n"
}

# ---- local DB reads (localhost only, checked in the local test step)
local_psql() {
  [ -n "$LOCAL_CONN" ] || return 1
  (
    unset PGHOSTADDR PGSERVICE PGSERVICEFILE PGOPTIONS PGSSLMODE
    PGHOST=$(conn_get "$LOCAL_CONN" host server)
    PGPORT=$(conn_get "$LOCAL_CONN" port) || PGPORT=5432
    PGDATABASE=$(conn_get "$LOCAL_CONN" database db)
    PGUSER=$(conn_get "$LOCAL_CONN" username userid user)
    PGPASSWORD=$(conn_get "$LOCAL_CONN" password pwd) || PGPASSWORD=''
    is_local_host "$PGHOST" || exit 9
    export PGHOST PGPORT PGDATABASE PGUSER PGPASSWORD PGPASSFILE=/dev/null PGAPPNAME=bpp-migrate-dev PGCONNECT_TIMEOUT=10
    psql -X -A -t -v ON_ERROR_STOP=1 -c "$1" 2>&1 | redact "$LOCAL_CONN"
    exit "${PIPESTATUS[0]}"
  )
}
local_history() {
  local out
  out=$(local_psql 'SELECT migration_id FROM "__EFMigrationsHistory" ORDER BY 1') || return 1
  printf '%s\n' "$out" | grep -E "$ID_RE" | LC_ALL=C sort
}

# dn <timeout> <dotnet args>: dotnet without any env that could point it at another DB
dn() {
  local t=$1
  shift
  env -u ConnectionStrings__DefaultConnection -u ASPNETCORE_ENVIRONMENT -u DOTNET_ENVIRONMENT \
    timeout "$t" dotnet "$@"
}
# dn_local <timeout> <dotnet args>: like dn, but hands the checked local connection to dotnet
# through the env (the design-time factory reads env vars), so the password is on no argv
dn_local() {
  local t=$1
  shift
  [ -n "$LOCAL_CONN" ] || return 1
  (
    unset ASPNETCORE_ENVIRONMENT DOTNET_ENVIRONMENT
    export ConnectionStrings__DefaultConnection="$LOCAL_CONN"
    timeout "$t" dotnet "$@"
  )
}
# redact_local: removes every local connection string we know (worktree, built copy, local stack) from stdin
redact_local() {
  local c out
  out=$(cat)
  for c in "$LOCAL_CONN" \
      "$(jq -r '.ConnectionStrings.DefaultConnection // empty' "$WT/$MIG_REL/appsettings.json" 2>/dev/null)" \
      "$(jq -r '.ConnectionStrings.DefaultConnection // empty' "$LOCAL_REF" 2>/dev/null)"; do
    [ -n "$c" ] || continue
    out=$(printf '%s\n' "$out" | redact "$c")
  done
  printf '%s\n' "$out"
}

# ---- GitLab
gl() { glab api "$1" 2>/dev/null; }
# gl_list <path with ?>: all pages of a list endpoint as one JSON array (max 20 pages)
gl_list() {
  local p=1 page all='[]' sep='?'
  case "$1" in *\?*) sep='&' ;; esac
  while [ "$p" -le 20 ]; do
    page=$(gl "$1${sep}per_page=100&page=$p") || return 1
    printf '%s' "$page" | jq -e 'type=="array"' >/dev/null 2>&1 || return 1
    [ "$(printf '%s' "$page" | jq 'length')" -eq 0 ] && break
    all=$(jq -n --argjson a "$all" --argjson b "$page" '$a + $b')
    [ "$(printf '%s' "$page" | jq 'length')" -lt 100 ] && break
    p=$((p + 1))
  done
  printf '%s\n' "$all"
}

# ---- locks
lock_path() { printf '%s/lock.d' "$STATE"; }
# lock_take: mkdir lock with an owner file. Taking and taking over run under flock on lock.guard,
# so two runs that both find a stale lock cannot both take it.
lock_take() {
  local d now beat holder age
  d=$(lock_path)
  mkdir -p "$STATE"
  command -v flock >/dev/null 2>&1 || die ENV 15 "tool missing: flock"
  exec 8> "$STATE/lock.guard"
  flock -w 30 8 || die BUSY 14 "lock guard $STATE/lock.guard held for 30 s by another run"
  if ! mkdir "$d" 2>/dev/null; then
    holder=$(sed -n 1p "$d/owner" 2>/dev/null)
    beat=$(sed -n 2p "$d/owner" 2>/dev/null)
    now=$(date +%s)
    [[ $beat =~ ^[0-9]+$ ]] || beat=0
    age=$((now - beat))
    if [ "$age" -lt "$STALE_SECS" ]; then
      exec 8>&-
      die BUSY 14 "another bpp-migrate-dev run holds $d (run ${holder:-?}, heartbeat ${age}s ago); retry later or run 'migrate-dev.sh cleanup' if no run is active"
    fi
    rm -rf "$d"
    if ! mkdir "$d" 2>/dev/null; then
      exec 8>&-
      die BUSY 14 "could not take over the stale lock $d"
    fi
    info "stale lock of run ${holder:-?} (${age}s old) taken over"
  fi
  LOCK_HELD=yes
  lock_beat
  exec 8>&-
}
lock_beat() { printf '%s\n%s\n' "$RUN_ID" "$(date +%s)" > "$(lock_path)/owner"; }
lock_is_ours() { [ "$(sed -n 1p "$(lock_path)/owner" 2>/dev/null)" = "$RUN_ID" ]; }
lock_release() {
  if [ "$LOCK_HELD" = yes ]; then
    exec 8> "$STATE/lock.guard"
    flock -w 30 8
    lock_is_ours && rm -rf "$(lock_path)"
    exec 8>&-
  fi
  LOCK_HELD=no
}
# release_busy: true when a bpp-release-staging run holds its lock (read only, never taken)
release_busy() {
  local beat now
  [ -f "$RELEASE_LOCK" ] || return 1
  beat=$(sed -n 2p "$RELEASE_LOCK")
  [[ $beat =~ ^[0-9]+$ ]] || beat=0
  now=$(date +%s)
  [ $((now - beat)) -lt "$STALE_SECS" ]
}

# ---- worktree
wt_remove() {
  case "$WT" in
    "$STATE"/wt-*) ;;
    *) return 0 ;;
  esac
  if [ -d "$WT" ]; then git_r worktree remove --force "$WT" >/dev/null 2>&1 || rm -rf "$WT"; fi
  git_r worktree prune >/dev/null 2>&1
  WT=''
}
