# shellcheck shell=bash
# The one dev write, its verify, the state files and the hand-off.

step_apply() {
  local now n rc landed
  # someone may have started in the meantime
  lock_is_ours || die BUSY 14 "own lock lost before the dev write"
  lock_beat
  release_busy && die BUSY 14 "a bpp-release-staging run started; it can migrate development too. Retry after it"
  n=$(dev_number "SELECT count(*) FROM pg_stat_activity WHERE datname = current_database() AND backend_type = 'client backend' AND pid <> pg_backend_pid() AND xact_start < now() - interval '60 seconds'") \
    || die ENV 15 "dev pg_stat_activity read failed"
  [ "$n" = 0 ] || die BUSY 14 "$n dev sessions hold a transaction older than 60 s; an ALTER would wait behind them (600 s command timeout). Retry later"
  now=$(dev_history) || die ENV 15 "dev history re-read failed"
  if [ "$(printf '%s\n' "$now" | sed '/^$/d')" != "$(cat "$RUN_DIR/dev-before.txt")" ]; then
    die DRIFT 13 "dev history changed since the start (someone else migrated); nothing written. Rerun"
  fi
  info "applying $PENDING_N migrations to development (S=$S8)"
  timeout "$DEV_TIMEOUT" bash "$RS/migrate-stage.sh" development --shared-dir "$WT" > "$RUN_DIR/dev-apply.log" 2>&1
  rc=$?
  if [ "$rc" -ne 0 ]; then
    landed=$(dev_history | LC_ALL=C comm -12 - "$RUN_DIR/pending.txt" | tr '\n' ' ')
    die APPLY 16 "migrate-stage development exited $rc. EF Core 10 commits each migration on its own, so dev may hold part of the set; landed now: ${landed:-none}. Log (redacted): $RUN_DIR/dev-apply.log"
  fi
  APPLIED_N=$PENDING_N
  ok "apply development done"
}

step_verify() {
  local after expected missing extra
  after=$(dev_history) || die VERIFY 17 "dev history read failed after the apply"
  expected=$(sort -u "$RUN_DIR/dev-before.txt" "$RUN_DIR/pending.txt" | LC_ALL=C sort)
  missing=$(LC_ALL=C comm -23 <(printf '%s\n' "$expected") <(printf '%s\n' "$after" | sed '/^$/d') | tr '\n' ' ')
  extra=$(LC_ALL=C comm -13 <(printf '%s\n' "$expected") <(printf '%s\n' "$after" | sed '/^$/d') | tr '\n' ' ')
  [ -z "${extra// /}" ] || die VERIFY 17 "extra ids appeared on dev (a concurrent migrator run?): $extra"
  [ -z "${missing// /}" ] || die VERIFY 17 "ids missing on dev after a green apply: $missing"
  ok "verify dev history = before + pending ($PENDING_N ids)"
}

# step_state: only in run mode, only when green
step_state() {
  printf '%s\n' "$S" > "$STATE/last-reviewed-sha"
  # acked commits stay acked: kept with the reviewed sha, read by the review gate of later runs
  if [ -s "$RUN_DIR/acked-now.txt" ]; then
    awk -v s="$S8" -v r="$RUN_ID" '{print $1 " " $2 " S=" s " run=" r}' "$RUN_DIR/acked-now.txt" >> "$STATE/acked-commits"
  fi
  if [ "$APPLIED_N" -gt 0 ]; then
    printf '%s %s\n' "$S" "$(tr '\n' ' ' < "$RUN_DIR/pending.txt")" > "$STATE/release-pending"
  fi
  printf '%s run=%s S=%s applied=%s ids=%s\n' "$(date -u +%FT%TZ)" "$RUN_ID" "$S8" "$APPLIED_N" \
    "$(tr '\n' ',' < "$RUN_DIR/pending.txt")" >> "$STATE/runs.log"
  ok "state last-reviewed-sha=$S8"
}

# shared_follow_up <S>: prints "bump <version> <reason>" when the newest published BPP.Shared.NET
# package contains S and some consumer pins an older commit, else "force <reason>" (user rule 2026-12-01)
shared_follow_up() {
  local s=$1 s8=${1:0:8} pk psha full older='' tmp repo enc props pin
  pk=$(gl "projects/$PROJ/packages?per_page=20&order_by=created_at&sort=desc" \
    | jq -r '[.[]? | select(.name=="BPP.Shared.NET")] | max_by(.created_at) | .version // empty' 2>/dev/null)
  if [ -z "$pk" ]; then echo "force no published BPP.Shared.NET package contains $s8"; return; fi
  psha=${pk##*+}
  if [ "$psha" = "$pk" ] || ! full=$(git_r rev-parse --verify -q "$psha^{commit}") \
    || ! git_r merge-base --is-ancestor "$s" "$full" || ! git_r merge-base --is-ancestor "$full" origin/development; then
    echo "force newest package $pk does not contain $s8"; return
  fi
  tmp=${RUN_DIR:-$(mktemp -d)}
  if ! ( RUN_DIR=$tmp consumers_load ) >/dev/null 2>&1; then
    [ -n "$RUN_DIR" ] || rm -rf "$tmp"
    echo "force consumer pins not readable, cannot tell whether $pk is newer"; return
  fi
  while IFS=$'\t' read -r repo enc props pin; do
    pin_has "$pin" "$full" || older="$older $repo"
  done < "$tmp/consumers.tsv"
  [ -n "$RUN_DIR" ] || rm -rf "$tmp"
  if [ -z "$older" ]; then echo "force every consumer already pins $pk or newer"; return; fi
  echo "bump $pk $pk contains $s8 and is newer than the pin of:$older"
}

print_release_next() {
  [ -f "$STATE/release-pending" ] || return 0
  local s ids f
  read -r s ids < "$STATE/release-pending"
  ids=${ids% }
  f=$(shared_follow_up "$s")
  case "$f" in
    bump\ *) f=${f#bump }; next "bpp-bump-shared-version ${f%% *} (${f#* }; dev DB migrated to ${s:0:8}: $ids)" ;;
    *) next "bpp-force-shared-release (${f#force }; dev DB migrated to ${s:0:8}: $ids)" ;;
  esac
  info "release.sh only publishes a package; bpp-bump-shared-version then pushes a bump commit to each consumer's development, and that pipeline's deploy job restarts the service (new package = model with the new columns; restart = fresh Npgsql enum/type mapping and pools)"
  info "bpp-bump-shared-version reads the shared MR rollout notes and may keep repos for their own MR; list those repos. Done only when every bumped consumer's development deploy job is green; consumers the bump skipped for other reasons (props-dirty, ...) got no redeploy and need a manual restart. Then: migrate-dev.sh release-done <package version>"
}

step_handoff() {
  print_release_next
  if [ "$APPLIED_N" -gt 0 ]; then
    next "optional: bpp-go-health on development; bpp-grafana-telemetry for 42703/42P01 in the 30 min after the bump"
  fi
}
