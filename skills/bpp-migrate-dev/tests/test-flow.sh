#!/usr/bin/env bash
# End-to-end runs of migrate-dev.sh on fixtures: green run, check modes, state, release-pending,
# drift, verify, apply failure, busy, cleanup and secrets.
here=$(cd "$(dirname "$0")" && pwd)
# shellcheck source=assert.sh
. "$here/assert.sh"
# shellcheck source=fixture.sh
. "$here/fixture.sh"

# ---- green run
fx_reset; add_pending
md run
assert_eq 0 "$RC" "green run exits 0"
assert_contains 'OK verify dev history = before + pending (1 ids)' "$OUT" "green run verifies dev history"
assert_contains '20260301000000_AddCol' "$(cat "$FIX/devdb.txt")" "green run applied the pending id to dev"
assert_contains "NEXT bpp-force-shared-release (no published BPP.Shared.NET package contains ${PSHA:0:8}; dev DB migrated to ${PSHA:0:8}: 20260301000000_AddCol" "$OUT" "green run, no package with S -> force-shared-release with the reason"
assert_contains 'SUMMARY green mode=run' "$OUT" "green run summary"
assert_eq "$PSHA" "$(cat "$W/state/last-reviewed-sha")" "green run moves last-reviewed-sha to S"
assert_contains '20260301000000_AddCol' "$(cat "$W/state/release-pending")" "green run writes release-pending"
d=$(grep '^ef database update' "$STUB_LOG/dotnet.argv")
assert_eq "ef database update 20260201000000_Second --project $W/state/wt-${PSHA:0:8}/$MIGREL/BPP.Shared.NET.DbMigrator.csproj --startup-project $W/state/wt-${PSHA:0:8}/$MIGREL/BPP.Shared.NET.DbMigrator.csproj" "$d" "local Down uses the DbMigrator csproj for project and startup project, no --connection on argv"
assert_not_contains "$LOCAL_PW" "$(cat "$STUB_LOG/dotnet.argv")" "local password never on a dotnet argv"
assert_eq 1 "$(grep -c "cs=Host=localhost;Port=5432;Database=bpp;Username=admin;Password=$LOCAL_PW" "$STUB_LOG/dotnet.env")" "local Down gets the checked local connection via env"
o=$(grep -n . "$STUB_LOG/dotnet.argv" | grep -E ':build |:ef migrations add' | cut -d: -f1 | tr '\n' ' ')
assert_eq "2 3 " "$o" "build runs right before the probe (settings check in between)"
p=$(grep '^ef migrations add' "$STUB_LOG/dotnet.argv")
assert_contains "--project $W/state/wt-${PSHA:0:8}/$MIGREL/BPP.Shared.NET.DbMigrator.csproj --startup-project $W/state/wt-${PSHA:0:8}/$MIGREL/BPP.Shared.NET.DbMigrator.csproj" "$p" "probe uses the DbMigrator csproj"
n=$(grep -c "cs=<unset>" "$STUB_LOG/dotnet.env"); t=$(grep -c . "$STUB_LOG/dotnet.env")
# every dotnet call but the dev migrator run must see no connection string from the caller's env
assert_eq "$((t - 2))" "$n" "only the local Down and the dev migrator run see a connection string (caller's dev env var is removed)"
assert_eq 1 "$(grep -c 'cs=Host=dev.db.example;Port=5432;Database=bpp_dev' "$STUB_LOG/dotnet.env")" "exactly one dotnet call is the dev write, via the wrapper"
assert_eq "" "$(find "$W/state" -maxdepth 1 -name 'wt-*')" "worktree removed after the run"
assert_eq "" "$(ls -d "$W/state/lock.d" 2>/dev/null)" "lock released after the run"
assert_eq "" "$(git -C "$W/repo" worktree list | grep wt- )" "git knows no leftover worktree"
# secrets: no password in output or run dir
assert_not_contains "$DEV_PW" "$OUT" "dev password not in output"
assert_not_contains "$LOCAL_PW" "$OUT" "local password not in output"
assert_eq "" "$(grep -rl -e "$DEV_PW" -e "$LOCAL_PW" "$W/state" 2>/dev/null)" "no password in any state or run dir file"

# ---- which follow-up: the newest package decides (user rule 2026-12-01)
# pkgs <json list>: registry answer of the stub
pkgs() { glfix "projects/$P/packages?" "$1"; }
pkgs "[{\"name\":\"BPP.Shared.NET\",\"version\":\"2026.3.1.7+${PSHA:0:8}\",\"created_at\":\"2026-03-01T10:00:00Z\"},{\"name\":\"BPP.Shared.NET\",\"version\":\"2026.2.1.5+${BASE:0:8}\",\"created_at\":\"2026-02-01T10:00:00Z\"},{\"name\":\"Other.Pkg\",\"version\":\"2026.4.1.1+${BASE:0:8}\",\"created_at\":\"2026-04-01T10:00:00Z\"}]"
md status
assert_contains "NEXT bpp-bump-shared-version 2026.3.1.7+${PSHA:0:8} (2026.3.1.7+${PSHA:0:8} contains ${PSHA:0:8} and is newer than the pin of: bpp-cons1; dev DB migrated to" "$OUT" "newest package has S and a consumer is older -> bump"
assert_not_contains 'NEXT bpp-force-shared-release' "$OUT" "bump case names no force release"
pkgs "[{\"name\":\"BPP.Shared.NET\",\"version\":\"2026.2.1.5+${BASE:0:8}\",\"created_at\":\"2026-02-01T10:00:00Z\"}]"
md status
assert_contains "NEXT bpp-force-shared-release (newest package 2026.2.1.5+${BASE:0:8} does not contain ${PSHA:0:8}" "$OUT" "newest package older than S -> force release"
pkgs "[{\"name\":\"BPP.Shared.NET\",\"version\":\"2026.3.1.7+${PSHA:0:8}\",\"created_at\":\"2026-03-01T10:00:00Z\"}]"
cons_pin "$PSHA"
md status
assert_contains "NEXT bpp-force-shared-release (every consumer already pins 2026.3.1.7+${PSHA:0:8} or newer" "$OUT" "no consumer older than the package -> force release"
cons_pin "$BASE"
pkgs "[{\"name\":\"BPP.Shared.NET\",\"version\":\"2026.3.1.7+deadbeef\",\"created_at\":\"2026-03-01T10:00:00Z\"}]"
md status
assert_contains "NEXT bpp-force-shared-release (newest package 2026.3.1.7+deadbeef does not contain ${PSHA:0:8}" "$OUT" "package sha unknown on origin/development -> force release"
pkgs '[]'

# ---- release-pending survives a run with nothing pending; release-done clears it
md run
assert_eq 0 "$RC" "second run, nothing pending, exits 0"
assert_contains 'OK nothing pending; no dev write' "$OUT" "nothing pending reported"
assert_contains 'NEXT bpp-force-shared-release' "$OUT" "release still asked for while release-pending exists"
assert_not_contains 'ABORT' "$OUT" "follow-up lookup prints no ABORT line"
md release-done 2026.12.1.5+abcdef12
assert_eq 0 "$RC" "release-done exits 0"
assert_eq "" "$(ls "$W/state/release-pending" 2>/dev/null)" "release-done clears release-pending"
md run
assert_not_contains 'NEXT bpp-force-shared-release' "$OUT" "no release NEXT after release-done"
md release-done nonsense
assert_eq 2 "$RC" "release-done needs a package version"

# ---- check never writes dev nor state; it does change local
fx_reset; add_pending
before=$(cat "$W/state/last-reviewed-sha")
md check
assert_eq 0 "$RC" "check exits 0"
assert_not_contains '20260301000000_AddCol' "$(cat "$FIX/devdb.txt")" "check does not write dev"
assert_eq 0 "$(grep -c 'cs=Host=dev' "$STUB_LOG/dotnet.env")" "check never runs the dev migrator"
assert_eq "$before" "$(cat "$W/state/last-reviewed-sha")" "check does not move last-reviewed-sha"
assert_contains '20260301000000_AddCol' "$(cat "$FIX/localdb.txt")" "check ran the local up/down/up"
assert_contains 'INFO check mode: no dev write' "$OUT" "check says no dev write"

# ---- check --no-local touches no DB
fx_reset; add_pending
md check --no-local
assert_eq 0 "$RC" "check --no-local exits 0"
assert_eq "$(printf '20260101000000_Init\n20260201000000_Second')" "$(cat "$FIX/localdb.txt")" "check --no-local leaves the local DB alone"
assert_eq 0 "$(grep -c 'database update' "$STUB_LOG/dotnet.argv")" "check --no-local runs no ef database update"
md run --no-local
assert_eq 2 "$RC" "run --no-local is refused"

# ---- drift between pending and apply
fx_reset; add_pending
export STUB_DRIFT_AT=2
md run
assert_eq 13 "$RC" "history change before the write -> exit 13"
assert_contains 'ABORT-DRIFT' "$OUT" "drift abort line"
assert_eq 0 "$(grep -c 'cs=Host=dev' "$STUB_LOG/dotnet.env")" "drift: dev migrator not called"
unset STUB_DRIFT_AT

# ---- verify: extra id (concurrent migrator) and missing id
fx_reset; add_pending
export STUB_DRIFT_AT=3
md run
assert_eq 17 "$RC" "extra id after apply -> exit 17"
assert_contains 'extra ids appeared on dev (a concurrent migrator run?)' "$OUT" "verify names extra ids"
assert_eq "" "$(ls "$W/state/release-pending" 2>/dev/null)" "verify failure writes no release-pending"
unset STUB_DRIFT_AT
fx_reset; add_pending
export STUB_DEV_SKIP=20260301000000_AddCol
md run
assert_eq 17 "$RC" "missing id after apply -> exit 17"
assert_contains 'ids missing on dev' "$OUT" "verify names missing ids"
assert_eq "$BASE" "$(cat "$W/state/last-reviewed-sha")" "verify failure keeps last-reviewed-sha"
unset STUB_DEV_SKIP

# ---- apply failure
fx_reset; add_pending
export STUB_DEV_FAIL=1
md run
assert_eq 16 "$RC" "dev migrator failure -> exit 16"
assert_contains 'ABORT-APPLY' "$OUT" "apply abort line"
assert_not_contains "$DEV_PW" "$OUT$(cat "$W"/state/run/*/dev-apply.log)" "apply failure log is redacted"
unset STUB_DEV_FAIL

# ---- busy
fx_reset; add_pending
printf 'rel-1\n%s\n' "$(date +%s)" > "$W/release-lock"
md run
assert_eq 14 "$RC" "release-staging lock -> exit 14"
rm -f "$W/release-lock"
mkdir -p "$W/state/lock.d"; printf 'other\n%s\n' "$(date +%s)" > "$W/state/lock.d/owner"
md run
assert_eq 14 "$RC" "own lock held -> exit 14"
assert_contains 'other' "$(cat "$W/state/lock.d/owner")" "a held lock of another run is not removed"
printf 'other\n%s\n' "$(( $(date +%s) - 20000 ))" > "$W/state/lock.d/owner"
md check --no-local
assert_eq 0 "$RC" "stale own lock is taken over"
export STUB_OLDTX=2
md run
assert_eq 14 "$RC" "old dev transactions -> exit 14"
assert_contains 'transaction older than 60 s' "$OUT" "busy names old transactions"
assert_eq 0 "$(grep -c 'cs=Host=dev' "$STUB_LOG/dotnet.env")" "busy: dev migrator not called"
unset STUB_OLDTX

# ---- cleanup command: guard + owner check
fx_reset
mkdir -p "$W/state/lock.d" "$W/state/wt-left"
printf '20260101-000000-%s\n%s\n' "$$" "$(date +%s)" > "$W/state/lock.d/owner"
md cleanup
assert_eq 14 "$RC" "cleanup refuses while a live run holds the lock"
assert_contains "live run 20260101-000000-$$ (pid $$) holds" "$OUT" "cleanup names the live run"
assert_eq yes "$([ -d "$W/state/lock.d" ] && [ -d "$W/state/wt-left" ] && echo yes)" "cleanup touched neither lock nor worktree of a live run"
bash -c 'exit 0' & dead=$!; wait "$dead"
printf '20260101-000000-%s\n%s\n' "$dead" "$(date +%s)" > "$W/state/lock.d/owner"
( flock "$W/state/lock.guard" sleep 3 ) & g=$!
sleep 1; t0=$(date +%s)
md cleanup
wait "$g"
assert_eq 0 "$RC" "cleanup removes the lock of a dead run"
assert_contains 'lock removed' "$OUT" "cleanup says lock removed"
assert_eq "" "$(ls -d "$W/state/lock.d" "$W/state/wt-left" 2>/dev/null)" "dead run: lock and worktree gone"
assert_eq yes "$([ $(( $(date +%s) - t0 )) -ge 1 ] && echo yes)" "cleanup waited for the lock guard"

# ---- cleanup on abort
fx_reset; add_pending
export STUB_DOWN_FAIL=1
md run
assert_eq 12 "$RC" "local Down failure -> exit 12"
assert_contains 'ABORT-LOCALTEST down failed' "$OUT" "local test abort names the down step"
assert_contains 'older feature-branch version' "$OUT" "down failure carries the drift hint"
assert_not_contains "$LOCAL_PW" "$OUT" "local password redacted in the failure tail"
assert_eq 0 "$(grep -c 'cs=Host=dev' "$STUB_LOG/dotnet.env")" "local test failure: no dev write"
assert_eq "" "$(find "$W/state" -maxdepth 1 -name 'wt-*')" "worktree removed after an abort"
assert_eq "" "$(ls -d "$W/state/lock.d" 2>/dev/null)" "lock released after an abort"
assert_contains 'result=abort exit=12' "$(cat "$W/state/runs.log")" "runs.log records the abort"
unset STUB_DOWN_FAIL

# ---- local settings must point at the local stack DB, checked before the probe runs migrator code
fx_reset; add_pending
printf '{"ConnectionStrings":{"DefaultConnection":"Host=10.0.0.5;Port=5432;Database=bpp;Username=a;Password=b"}}\n' > "$W/repo/$MIGREL/appsettings.Development.json"
SETC=$(gitc self "dev settings"); push
# a direct push of a migrator settings file is MIGRATOR-CHANGED (no MR evidence); acked here to reach the settings check
SA=(--ack "${SETC:0:8}:MIGRATOR-CHANGED" --ack-reason 'test: settings check')
md check --no-local "${SA[@]}"
assert_eq 15 "$RC" "worktree appsettings.*.json not on the local DB -> exit 15, also with --no-local"
assert_contains 'appsettings.Development.json points at 10.0.0.5:5432/bpp' "$OUT" "names the bad settings file"
assert_eq 0 "$(grep -c '^ef migrations add' "$STUB_LOG/dotnet.argv")" "probe never ran before the settings check"
md run "${SA[@]}"
assert_eq 15 "$RC" "run: same settings abort"
fx_reset; add_pending
printf '{"ConnectionStrings":{"DefaultConnection":"Host=localhost;Port=5433;Database=bpp2;Username=a;Password=b"}}\n' > "$W/local-ref.json"
md run
assert_eq 15 "$RC" "local stack DB differs from the migrator's -> exit 15"

# ---- dotnet-ef too old
fx_reset; add_pending
export STUB_EF_VERSION=9.0.8
md check --no-local
assert_eq 15 "$RC" "dotnet-ef 9 with EF Design 10 -> exit 15"
assert_contains 'the user runs: ! dotnet tool update -g dotnet-ef --version 10.0.13' "$OUT" "prints the exact update line for the user"
assert_not_contains 'tool install' "$OUT" "never suggests installing a tool"
assert_eq 0 "$(grep -c '^tool ' "$STUB_LOG/dotnet.argv" 2>/dev/null || true)" "never runs dotnet tool"
unset STUB_EF_VERSION

# ---- build and probe failure tails are redacted
fx_reset; add_pending
export STUB_BUILD_FAIL=1
md check --no-local
assert_eq 11 "$RC" "build failure before the probe -> exit 11"
assert_contains 'ABORT-PROBE dotnet build failed' "$OUT" "build abort line"
assert_contains 'error CS1002' "$OUT" "build tail shown"
assert_not_contains "$LOCAL_PW" "$OUT" "build tail redacted"
assert_eq "" "$(grep -rl -e "$LOCAL_PW" "$W/state" 2>/dev/null)" "build log in the run dir redacted"
unset STUB_BUILD_FAIL
fx_reset; add_pending
export STUB_PROBE_FAIL=1
md check --no-local
assert_eq 11 "$RC" "probe failure -> exit 11"
assert_contains 'ABORT-PROBE dotnet ef migrations add failed' "$OUT" "probe abort line"
assert_not_contains "$LOCAL_PW" "$OUT" "probe tail redacted"
assert_eq "" "$(grep -rl -e "$LOCAL_PW" "$W/state" 2>/dev/null)" "probe log in the run dir redacted"
unset STUB_PROBE_FAIL

# ---- probe finds model changes
fx_reset; add_pending
export STUB_PROBE_DIRTY=1
md check --no-local
assert_eq 11 "$RC" "non-empty probe -> exit 11"
assert_contains 'ABORT-PROBE' "$OUT" "probe abort line"
unset STUB_PROBE_DIRTY

finish
