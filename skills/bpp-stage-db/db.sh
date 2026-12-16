#!/usr/bin/env bash
# SQL on the BPP stage databases (development, staging). Read-only by default.
#
#   db.sh <development|staging> read  <file.sql | ->      read-only session (default_transaction_read_only=on)
#   db.sh <development|staging> write <file.sql>          writable session; ONLY after the user's explicit go
#   db.sh --check                                          which stages have a connection (no values)
# Optional 3rd/4th arg: database bpp (default) or document-analysis, e.g. db.sh staging read q.sql document-analysis
#
# Credentials: get_secret from bpp-release-staging/lib (env file ~/.bpp-release.env or Keychain), never printed;
# psql output is passed through redact_stream. Timeouts: statement 120s, lock 5s, idle-in-transaction 15min.
set -euo pipefail
LIB="$HOME/.claude/skills/bpp-release-staging/lib"
# shellcheck source=/dev/null
. "$LIB/secret-env.sh"; . "$LIB/redact.sh"

if [ "${1:-}" = "--check" ]; then
  for s in development staging; do
    if conn=$(get_secret "$s" bpp 2>/dev/null) && [ -n "$conn" ]; then echo "$s: ok"; else echo "$s: missing"; fi
  done
  unset conn; exit 0
fi

stage=${1:?stage: development or staging}
mode=${2:?mode: read or write}
sql=${3:?SQL file, or - for stdin (read only)}
db=${4:-bpp}
case "$stage" in development|staging) ;; *) echo "stage $stage not supported (main: not configured, ask the user)" >&2; exit 2 ;; esac
case "$mode" in read|write) ;; *) echo "mode must be read or write" >&2; exit 2 ;; esac
if [ "$mode" = write ] && [ "$sql" = - ]; then echo "write needs a SQL file (it is kept as a record)" >&2; exit 2; fi

conn=$(get_secret "$stage" "$db")
field() { local k; k=$(printf '%s' "$1" | tr '[:upper:]' '[:lower:]'); tr ';' '\n' <<<"$conn" | awk -F= -v k="$k" 'tolower($1)==k {sub(/^[^=]*=/, ""); print; exit}'; }
PGHOST=$(field Host); PGPORT=$(field Port); PGDATABASE=$(field Database); PGUSER=$(field Username)
[ -n "$PGUSER" ] || PGUSER=$(field "User Id")
PGPASSWORD=$(field Password)
export PGHOST PGDATABASE PGUSER PGPASSWORD PGPORT=${PGPORT:-5432} PGPASSFILE=/dev/null PGCONNECT_TIMEOUT=10
opts='-c statement_timeout=120s -c lock_timeout=5s -c idle_in_transaction_session_timeout=15min'
[ "$mode" = read ] && opts="-c default_transaction_read_only=on $opts"
export PGOPTIONS="$opts" PGAPPNAME="claude-bpp-stage-db-$mode"

echo "-- stage=$stage db=$PGDATABASE mode=$mode" >&2
set +e
if [ "$sql" = - ]; then psql -X -v ON_ERROR_STOP=1 -P pager=off 2>&1 | redact_stream "$conn"
else psql -X -v ON_ERROR_STOP=1 -P pager=off -f "$sql" 2>&1 | redact_stream "$conn"; fi
rc=${PIPESTATUS[0]}
unset conn PGPASSWORD
exit "$rc"
