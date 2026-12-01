# shellcheck shell=bash
# Steps before any check: preflight, fetch, pending, review gate. All read-only for every DB.

step_preflight() {
  local t v
  lock_take
  if release_busy; then
    die BUSY 14 "a bpp-release-staging run holds $RELEASE_LOCK (heartbeat younger than 3 h); retry after it"
  fi
  for t in git glab psql jq dotnet timeout; do
    command -v "$t" >/dev/null 2>&1 || die ENV 15 "tool missing: $t"
  done
  glab auth status >/dev/null 2>&1 || die ENV 15 "glab is not logged in"
  for t in run-stage-sql.sh migrate-stage.sh redact.sh; do
    [ -f "$RS/$t" ] || die ENV 15 "release-staging lib file $RS/$t not found"
  done
  [ -d "$REPO/.git" ] || [ -f "$REPO/.git" ] || die ENV 15 "bpp-shared repo not found at $REPO"
  v=$(bash "$RS/run-stage-sql.sh" --readonly development --check 2>&1) \
    || die ENV 15 "dev DB not reachable (read-only check): $(printf '%s' "$v" | tail -1)"
  ok "preflight dev $v"
  if [ -f "$STATE/release-pending" ]; then
    info "release still pending from an earlier run: $(head -1 "$STATE/release-pending")"
  fi
}

step_fetch() {
  git_r fetch --quiet origin development || die ENV 15 "git fetch origin development failed in $REPO"
  S=$(git_r rev-parse --verify "origin/development^{commit}") || die ENV 15 "origin/development not found"
  S8=${S:0:8}
  printf '%s\n' "$S" > "$RUN_DIR/S"
  WT="$STATE/wt-$S8"
  if [ -e "$WT" ]; then wt_remove; WT="$STATE/wt-$S8"; fi
  git_r worktree add --quiet --detach "$WT" "$S" >/dev/null 2>&1 || die ENV 15 "git worktree add failed for $WT"
  ok "fetch S=$S8 worktree $WT"
}

# check_ef_tool: dotnet-ef must not be older than the migrator's EF Design package (bpp-shared CLAUDE.md).
# Only the user updates global tools; the line to run is printed for them.
check_ef_tool() {
  local efv need fix
  need=$(sed -n 's/.*Microsoft\.EntityFrameworkCore\.Design" Version="\([0-9][0-9.]*\)".*/\1/p' "$WT/$CSPROJ_REL" | head -1)
  fix="the user runs: ! dotnet tool update -g dotnet-ef --version ${need:-<EF Design version of the migrator csproj>}"
  efv=$(dn 120 ef --version 2>/dev/null | grep -Eo '^[0-9]+\.[0-9]+\.[0-9]+' | tail -1)
  if [ -z "$efv" ]; then
    collect ENV 15 "dotnet-ef not found; $fix"
  elif [ -n "$need" ] && [ "${efv%%.*}" -lt "${need%%.*}" ]; then
    collect ENV 15 "dotnet-ef $efv is older than the migrator's EF Design $need; $fix"
  else
    ok "tools dotnet-ef $efv"
  fi
}

step_pending() {
  local ahead id out
  repo_ids > "$RUN_DIR/repo-ids.txt"
  [ -s "$RUN_DIR/repo-ids.txt" ] || die ENV 15 "no migrations found at S in $MIG_DIR"
  out=$(dev_history) || die ENV 15 "dev history read failed"
  printf '%s\n' "$out" | sed '/^$/d' > "$RUN_DIR/dev-before.txt"
  [ -s "$RUN_DIR/dev-before.txt" ] || die ENV 15 "dev history is empty; refusing to go on"
  ahead=$(LC_ALL=C comm -23 "$RUN_DIR/dev-before.txt" "$RUN_DIR/repo-ids.txt")
  for id in $ahead; do
    if has_ack "$id:DEV-AHEAD"; then ok "dev-ahead $id acked"; continue; fi
    collect DEV-AHEAD 13 "$id is applied on dev but not in bpp-shared at $S8 (reverted or never merged). Options: restore the migration in bpp-shared, or run its Down SQL by hand and delete its history row; the skill never deletes history rows. Ack key: $id:DEV-AHEAD"
  done
  LC_ALL=C comm -13 "$RUN_DIR/dev-before.txt" "$RUN_DIR/repo-ids.txt" > "$RUN_DIR/pending.txt"
  PENDING_N=$(grep -c . "$RUN_DIR/pending.txt")
  ok "pending $PENDING_N: $(tr '\n' ' ' < "$RUN_DIR/pending.txt")"
}

# ---- review gate

# review_base: sets B from --since or the state file
review_base() {
  local last sug newest
  if [ -n "$SINCE" ]; then
    B=$SINCE
  elif [ -f "$STATE/last-reviewed-sha" ]; then
    B=$(head -1 "$STATE/last-reviewed-sha")
  else
    newest=$(tail -1 "$RUN_DIR/dev-before.txt")
    sug=$(git_r log --diff-filter=A --format=%H -1 "$S" -- "$(mig_file "$newest")" 2>/dev/null)
    die NO-BASELINE 15 "no last-reviewed sha yet. Suggested base: ${sug:-?} (commit that added dev's newest applied migration $newest). The user confirms it: rerun with --since <sha> --ack-reason '<user quote>'"
  fi
  last=$(git_r rev-parse --verify "$B^{commit}" 2>/dev/null) || die NO-BASELINE 15 "base $B is not a commit in $REPO"
  B=$last
  git_r merge-base --is-ancestor "$B" "$S" || die NO-BASELINE 15 "base ${B:0:8} is not an ancestor of S=$S8 (history rewritten?)"
}

# review_commits: shas to check, one per line
review_commits() {
  local id f newest add
  git_r rev-list "$B..$S"
  while IFS= read -r id; do
    [ -n "$id" ] || continue
    for f in "$MIG_DIR/$id.cs" "$MIG_DIR/$id.Designer.cs"; do
      git_r log --format=%H "$S" -- "$f"
    done
  done < "$RUN_DIR/pending.txt"
  newest=$(tail -1 "$RUN_DIR/dev-before.txt")
  add=$(git_r log --diff-filter=A --format=%H -1 "$S" -- "$(mig_file "$newest")" 2>/dev/null)
  if [ -n "$add" ]; then git_r log --format=%H "$add..$S" -- "$SNAPSHOT_REL"; fi
}

# review_mr_map: writes "<sha> <iid>" lines for MRs merged into development since B's date
review_mr_map() {
  local since mrs iid
  since=$(date -u -d "@$(git_r log -1 --format=%ct "$B")" +%Y-%m-%dT%H:%M:%SZ)
  mrs=$(gl_list "projects/$PROJ/merge_requests?state=merged&target_branch=development&updated_after=$since") \
    || die ENV 15 "GitLab MR list failed"
  printf '%s' "$mrs" > "$RUN_DIR/mrs.json"
  printf '%s' "$mrs" | jq -r '.[] | (.merge_commit_sha // empty) + " " + (.iid|tostring), (.squash_commit_sha // empty) + " " + (.iid|tostring)' \
    | grep -E '^[0-9a-f]{40} ' > "$RUN_DIR/mr-map.txt"
  for iid in $(printf '%s' "$mrs" | jq -r '.[].iid'); do
    gl_list "projects/$PROJ/merge_requests/$iid/commits" | jq -r --arg i "$iid" '.[].id + " " + $i' >> "$RUN_DIR/mr-map.txt" \
      || die ENV 15 "GitLab commits of !$iid failed"
  done
}

# review_reset_on_push: prints true or false (project approval setting)
review_reset_on_push() {
  local v
  v=$(gl "projects/$PROJ/approvals" | jq -r '.reset_approvals_on_push | tostring')
  case "$v" in true|false) printf '%s' "$v" ;; *) return 1 ;; esac
}

# review_mr_ok <iid>: prints "ok <how>" or "no <why>" for one MR (cached)
review_mr_ok() {
  local iid=$1 cache="$RUN_DIR/mr-$1.verdict" mr appr note ver
  [ -f "$cache" ] && { cat "$cache"; return; }
  mr=$(gl "projects/$PROJ/merge_requests/$iid") || { echo "no mr-unreadable" | tee "$cache"; return; }
  if [ "$(printf '%s' "$mr" | jq -r '.state')" != merged ] || [ "$(printf '%s' "$mr" | jq -r '.target_branch')" != development ]; then
    echo "no not-merged-to-development" | tee "$cache"; return
  fi
  printf '%s' "$mr" | jq -r '.web_url' > "$RUN_DIR/mr-$iid.url"
  # the user's own MR counts as reviewed, also when a colleague merged or squashed it (USER-DECISIONS round 2)
  if [ "$(printf '%s' "$mr" | jq -r '.author.username // empty')" = "$USER_LOGIN" ]; then
    echo "ok authored-by-$USER_LOGIN" | tee "$cache"; return
  fi
  if [ "$(printf '%s' "$mr" | jq -r '.merged_by.username // empty')" = "$USER_LOGIN" ]; then
    echo "ok merged-by-$USER_LOGIN" | tee "$cache"; return
  fi
  appr=$(gl "projects/$PROJ/merge_requests/$iid/approvals") || { echo "no approvals-unreadable" | tee "$cache"; return; }
  # never trust .approved: it is true with an empty approved_by when no rules exist
  if ! printf '%s' "$appr" | jq -e --arg u "$USER_LOGIN" '[.approved_by[]?.user.username] | index($u)' >/dev/null; then
    echo "no not-approved-or-merged-by-$USER_LOGIN" | tee "$cache"; return
  fi
  if [ "$RESET_ON_PUSH" = true ]; then
    echo "ok approved-by-$USER_LOGIN" | tee "$cache"; return
  fi
  # approvals survive pushes here: the approval must be newer than the newest MR version
  note=$(gl_list "projects/$PROJ/merge_requests/$iid/notes?sort=desc" \
    | jq -r --arg u "$USER_LOGIN" '[.[] | select(.system and .author.username==$u and (.body|test("^approved this merge request"))) | .created_at] | max // empty')
  ver=$(gl_list "projects/$PROJ/merge_requests/$iid/versions" | jq -r '[.[].created_at] | max // empty')
  if [ -n "$note" ] && { [ -z "$ver" ] || [[ "$note" > "$ver" ]]; }; then
    echo "ok approved-by-$USER_LOGIN" | tee "$cache"
  else
    echo "no approved-an-older-version" | tee "$cache"
  fi
}

# commit_mrs <sha>: iids of the merged development MRs that hold the commit (MR map first, then GitLab)
commit_mrs() {
  local iids
  iids=$(awk -v s="$1" '$1==s {print $2}' "$RUN_DIR/mr-map.txt" | sort -un)
  if [ -z "$iids" ]; then
    iids=$(gl "projects/$PROJ/repository/commits/$1/merge_requests" \
      | jq -r '.[]? | select(.state=="merged" and .target_branch=="development") | .iid' 2>/dev/null | sort -un)
  fi
  [ -z "$iids" ] || printf '%s\n' "$iids"
}

# commit_reviewed <iid>...: prints "!<iid> <how>" for the first MR the user authored, merged or approved
commit_reviewed() {
  local iid verdict
  for iid in "$@"; do
    verdict=$(review_mr_ok "$iid")
    case "$verdict" in ok*) echo "!$iid ${verdict#ok }"; return 0 ;; esac
  done
  return 1
}

# acked_earlier <sha>: prints the persisted ack line of a commit acked in an earlier green run
acked_earlier() { [ -f "$STATE/acked-commits" ] && awk -v s="$1" '$1==s {print; exit}' "$STATE/acked-commits" | grep .; }

step_review() {
  local sha ae ce an subj iids iid url bad=0 n=0 how prev
  review_base
  RESET_ON_PUSH=$(review_reset_on_push) || die ENV 15 "GitLab project approval settings not readable"
  review_mr_map
  review_commits | awk '!seen[$0]++' > "$RUN_DIR/review-commits.txt"
  while IFS= read -r sha; do
    [ -n "$sha" ] || continue
    n=$((n + 1))
    ae=$(git_r log -1 --format=%ae "$sha"); ce=$(git_r log -1 --format=%ce "$sha")
    # author email is self-declared; the committer must match too (cherry-pick and rebase keep the author)
    if [ "$ae" = "$USER_EMAIL" ] && [ "$ce" = "$USER_EMAIL" ]; then continue; fi
    iids=$(commit_mrs "$sha")
    # shellcheck disable=SC2086  # iids are numbers, one per word
    how=$(commit_reviewed $iids) && continue
    if has_ack "$sha"; then
      ok "review ${sha:0:8} acked"; printf '%s %s\n' "$sha" "${sha:0:8}" >> "$RUN_DIR/acked-now.txt"; continue
    fi
    for iid in $iids; do
      if has_ack "!$iid"; then how="!$iid acked"; printf '%s !%s\n' "$sha" "$iid" >> "$RUN_DIR/acked-now.txt"; break; fi
    done
    if [ -n "$how" ]; then ok "review ${sha:0:8} $how"; continue; fi
    # acks persist: a commit acked in an earlier green run stays acked (pending-file and snapshot
    # commits before the base are gated again on every run)
    if prev=$(acked_earlier "$sha"); then ok "review ${sha:0:8} acked earlier (${prev#* })"; continue; fi
    an=$(git_r log -1 --format=%an "$sha"); subj=$(git_r log -1 --format=%s "$sha")
    url=direct-push
    for iid in $iids; do
      url="$(cat "$RUN_DIR/mr-$iid.url" 2>/dev/null || echo "!$iid") ($(sed 's/^no //' "$RUN_DIR/mr-$iid.verdict"))"
      break
    done
    collect REVIEW 10 "${sha:0:8} $an \"$subj\" $url"
    bad=1
  done < "$RUN_DIR/review-commits.txt"
  [ "$bad" -eq 1 ] || ok "review $n commits since ${B:0:8} pass"
}
