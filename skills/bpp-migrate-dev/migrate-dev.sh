#!/usr/bin/env bash
# bpp-migrate-dev: applies the EF migrations of bpp-shared origin/development to the dev bpp DB,
# after a review gate, safety pre-checks, an empty probe and a local up/down/up test.
#
# Usage:
#   migrate-dev.sh run   [--since SHA] [--ack KEY]... [--ack-reason 'verbatim user quote']
#   migrate-dev.sh check [--no-local] [--since SHA] [--ack KEY]... [--ack-reason '...']
#       check = every step up to the dev write; no dev write, no state change.
#       It still CHANGES THE LOCAL bpp DB (local up/down/up) unless --no-local is given.
#   migrate-dev.sh status
#   migrate-dev.sh cleanup                   remove leftover worktrees and a dead run's lock
#   migrate-dev.sh release-done <version>    after bpp-force-shared-release + bump are done
# --ack and --since are given by the user only, and need --ack-reason with the user's words.
# Exit: 0 green, 2 usage, 10 review, 11 pre-check/probe/pipeline, 12 local test, 13 drift/dev-ahead,
#       14 busy, 15 env/no baseline, 16 dev apply failed, 17 verify failed.
#       Dev-ahead, review, pre-check and dotnet-ef lines are all printed in one pass; the exit code is
#       the first one's.
set -u
here=$(cd "$(dirname "$0")" && pwd)
# shellcheck source=lib/common.sh
. "$here/lib/common.sh"
# shellcheck source=lib/steps-pre.sh
. "$here/lib/steps-pre.sh"
# shellcheck source=lib/prechecks.sh
. "$here/lib/prechecks.sh"
# shellcheck source=lib/consumers.sh
. "$here/lib/consumers.sh"
# shellcheck source=lib/steps-local.sh
. "$here/lib/steps-local.sh"
# shellcheck source=lib/steps-dev.sh
. "$here/lib/steps-dev.sh"

usage() {
  sed -n '4,13p' "$0" | sed 's/^# \{0,1\}//' >&2
  exit 2
}

# shellcheck disable=SC2317  # called by the EXIT trap
on_exit() {
  local rc=$?
  wt_remove
  lock_release
  if [ -n "$RUN_DIR" ]; then
    local res=green
    [ "$rc" -eq 0 ] || res=abort
    printf '%s run=%s mode=%s S=%s result=%s exit=%s\n' "$(date -u +%FT%TZ)" "$RUN_ID" "$MODE" "${S8:--}" "$res" "$rc" >> "$STATE/runs.log"
    printf 'SUMMARY %s mode=%s S=%s pending=%s applied=%s warn=%s exit=%s run_dir=%s\n' \
      "$res" "$MODE" "${S8:--}" "$PENDING_N" "$APPLIED_N" "$WARNS" "$rc" "$RUN_DIR"
  fi
  exit "$rc"
}

cmd_status() {
  echo "state dir: $STATE"
  echo "last-reviewed-sha: $(cat "$STATE/last-reviewed-sha" 2>/dev/null || echo none)"
  echo "release-pending: $(cat "$STATE/release-pending" 2>/dev/null || echo none)"
  if [ -f "$(lock_path)/owner" ]; then echo "lock: $(tr '\n' ' ' < "$(lock_path)/owner")"; else echo "lock: free"; fi
  find "$STATE" -maxdepth 1 -name 'wt-*' 2>/dev/null | sed 's/^/leftover worktree: /'
  echo "last runs:"; tail -5 "$STATE/runs.log" 2>/dev/null
  print_release_next
}

# cmd_cleanup: under the lock guard; refuses while the lock owner's pid is alive
cmd_cleanup() {
  local w d holder pid
  d=$(lock_path)
  mkdir -p "$STATE"
  exec 8> "$STATE/lock.guard"
  flock -w 30 8 || { echo "lock guard $STATE/lock.guard held for 30 s by another run; cleanup refused" >&2; exit 14; }
  if [ -d "$d" ]; then
    holder=$(sed -n 1p "$d/owner" 2>/dev/null)
    pid=${holder##*-}
    if ! [[ $pid =~ ^[0-9]+$ ]]; then
      echo "lock $d has no readable owner pid (owner: ${holder:-none}); cleanup refused, check by hand" >&2; exit 14
    fi
    if kill -0 "$pid" 2>/dev/null; then
      echo "live run $holder (pid $pid) holds $d; cleanup refused" >&2; exit 14
    fi
  fi
  for w in "$STATE"/wt-*; do
    [ -e "$w" ] || continue
    WT=$w; wt_remove; echo "removed $w"
  done
  if [ -d "$d" ]; then rm -rf "$d" && echo "lock removed (run $holder, pid $pid not running)"; else echo "lock: free"; fi
  exec 8>&-
}

cmd_release_done() {
  local v=${1:-}
  [[ $v =~ ^[0-9]{4}\.[0-9]+\.[0-9]+(\.[0-9]+)?\+[0-9a-f]{7,40}$ ]] || { echo "release-done needs the package version, e.g. 2026.12.1.1990+ab12cd34" >&2; exit 2; }
  [ -f "$STATE/release-pending" ] || { echo "no release pending"; exit 0; }
  printf '%s release-done version=%s for=%s\n' "$(date -u +%FT%TZ)" "$v" "$(head -1 "$STATE/release-pending")" >> "$STATE/runs.log"
  rm -f "$STATE/release-pending"
  echo "release-pending cleared ($v)"
}

MODE=${1:-}
[ $# -gt 0 ] && shift
case "$MODE" in
  status) cmd_status; exit 0 ;;
  cleanup) cmd_cleanup; exit 0 ;;
  release-done) cmd_release_done "$@"; exit $? ;;
  run|check) ;;
  *) usage ;;
esac

while [ $# -gt 0 ]; do
  case "$1" in
    --no-local) NO_LOCAL=yes; shift ;;
    --since) [ $# -ge 2 ] || usage; SINCE=$2; shift 2 ;;
    --ack) [ $# -ge 2 ] || usage; ACKS+=("$2"); shift 2 ;;
    --ack-reason) [ $# -ge 2 ] || usage; ACK_REASON=$2; shift 2 ;;
    *) usage ;;
  esac
done
[ "$MODE" = run ] && [ "$NO_LOCAL" = yes ] && { echo "run needs the local test; --no-local is for check only" >&2; exit 2; }
if { [ ${#ACKS[@]} -gt 0 ] || [ -n "$SINCE" ]; } && [ -z "${ACK_REASON// /}" ]; then
  echo "--ack/--since need --ack-reason '<the user's own words>'" >&2
  exit 2
fi

RUN_ID="$(date +%Y%m%d-%H%M%S)-$$"
RUN_DIR="$STATE/run/$RUN_ID"
mkdir -p "$RUN_DIR" || exit 15
trap on_exit EXIT
if [ ${#ACKS[@]} -gt 0 ] || [ -n "$SINCE" ]; then
  printf '%s run=%s ACK acks=%s since=%s reason=%s\n' "$(date -u +%FT%TZ)" "$RUN_ID" "${ACKS[*]+"${ACKS[*]}"}" "${SINCE:--}" "$(printf '%s' "$ACK_REASON" | tr '\n' ' ')" >> "$STATE/runs.log"
fi

step_preflight
step_fetch
# pending, review, pre-checks and the tool check collect their ABORT lines; one stop after them
step_pending
step_review
step_prechecks
[ "$PENDING_N" -eq 0 ] || check_ef_tool
abort_gate
if [ "$PENDING_N" -gt 0 ]; then
  step_probe
  if [ "$NO_LOCAL" = yes ]; then info "local test skipped (--no-local)"; else step_localtest; fi
fi
if [ "$MODE" = check ]; then
  info "check mode: no dev write, no state change"
  exit 0
fi
if [ "$PENDING_N" -gt 0 ]; then
  step_apply
  step_verify
else
  ok "nothing pending; no dev write"
fi
step_state
step_handoff
exit 0
