#!/usr/bin/env bash
# Review gate: who may have changed bpp-shared development without blocking the run.
here=$(cd "$(dirname "$0")" && pwd)
# shellcheck source=assert.sh
. "$here/assert.sh"
# shellcheck source=fixture.sh
. "$here/fixture.sh"

# mr <iid> <merged_by> <target> <approved_by json list> [merge sha] [squash sha] [commit ids json list] [author]
mr() {
  glfix "projects/$P/merge_requests/$1" "{\"iid\":$1,\"state\":\"merged\",\"target_branch\":\"$3\",\"author\":{\"username\":\"${8:-chaslauer}\"},\"merged_by\":{\"username\":\"$2\"},\"web_url\":\"https://gl/mr/$1\"}"
  glfix "projects/$P/merge_requests/$1/approvals" "{\"approved\":true,\"approved_by\":$4}"
  glfix "projects/$P/merge_requests/$1/commits" "${7:-[]}"
  glfix "projects/$P/merge_requests?state=merged" "[{\"iid\":$1,\"merge_commit_sha\":${5:-null},\"squash_commit_sha\":${6:-null}}]"
}
APPR='[{"user":{"username":"apittrich"}}]'

# ---- direct push by a colleague
fx_reset; add_pending chaslauer
md check --no-local
assert_eq 10 "$RC" "colleague direct push -> exit 10"
assert_contains "ABORT-REVIEW ${PSHA:0:8} chaslauer \"add col\" direct-push" "$OUT" "abort line names sha, author, subject, direct-push"
assert_not_contains '20260301000000_AddCol' "$(cat "$FIX/devdb.txt")" "review abort: no dev write"
md check --no-local --ack "${PSHA:0:8}"
assert_eq 2 "$RC" "--ack without --ack-reason is refused"
md check --no-local --ack "${PSHA:0:8}" --ack-reason 'Alex: "chaslauer commit is fine, go"'
assert_eq 0 "$RC" "acked sha with a reason passes"
assert_contains 'chaslauer commit is fine' "$(cat "$W/state/runs.log")" "ack reason written to runs.log"

# ---- colleague commit in an MR merged by the user
fx_reset; add_pending chaslauer
mr 5 apittrich development '[]' null null "[{\"id\":\"$PSHA\"}]"
md check --no-local
assert_eq 0 "$RC" "MR merged by apittrich passes"

# ---- approved by the user, merged by a colleague
fx_reset; add_pending chaslauer
mr 5 chaslauer development "$APPR" null null "[{\"id\":\"$PSHA\"}]"
md check --no-local
assert_eq 0 "$RC" "MR approved by apittrich passes"

# ---- approved=true with an empty list
fx_reset; add_pending chaslauer
mr 5 chaslauer development '[]' null null "[{\"id\":\"$PSHA\"}]"
md check --no-local
assert_eq 10 "$RC" "approved=true with empty approved_by -> exit 10"
assert_contains 'https://gl/mr/5 (not-approved-or-merged-by-apittrich)' "$OUT" "abort line names the MR and why"
md check --no-local --ack '!5' --ack-reason 'Alex: "!5 ok"'
assert_eq 0 "$RC" "--ack !iid passes the MR's commits"

# ---- MR targeting another branch
fx_reset; add_pending chaslauer
mr 5 apittrich main "$APPR" null null "[{\"id\":\"$PSHA\"}]"
md check --no-local
assert_eq 10 "$RC" "MR not into development -> exit 10"

# ---- cherry-pick: author is the user, committer a colleague
fx_reset; add_pending self chaslauer
md check --no-local
assert_eq 10 "$RC" "author self but committer colleague needs an MR -> exit 10"

# ---- squash commit found through squash_commit_sha
fx_reset; add_pending chaslauer
mr 6 apittrich development '[]' null "\"$PSHA\"" '[{"id":"1111111111111111111111111111111111111111"}]'
md check --no-local
assert_eq 0 "$RC" "squash commit maps to its MR"
mr 6 apittrich development '[]' "\"$PSHA\"" null '[]'
md check --no-local
assert_eq 0 "$RC" "merge commit maps to its MR"

# ---- approvals survive pushes: approval must be newer than the newest version
fx_reset; add_pending chaslauer
glfix "projects/$P/approvals" '{"reset_approvals_on_push":false}'
mr 7 chaslauer development "$APPR" null null "[{\"id\":\"$PSHA\"}]"
glfix "projects/$P/merge_requests/7/notes" '[{"system":true,"author":{"username":"apittrich"},"body":"approved this merge request","created_at":"2026-11-01T10:00:00.000Z"}]'
glfix "projects/$P/merge_requests/7/versions" '[{"created_at":"2026-11-02T10:00:00.000Z"}]'
md check --no-local
assert_eq 10 "$RC" "approval older than the last push -> exit 10"
assert_contains 'approved-an-older-version' "$OUT" "names the old approval"
glfix "projects/$P/merge_requests/7/versions" '[{"created_at":"2026-10-30T10:00:00.000Z"}]'
md check --no-local
assert_eq 0 "$RC" "approval newer than the last push passes"

# ---- no baseline
fx_reset; add_pending
rm "$W/state/last-reviewed-sha"
md check --no-local
assert_eq 15 "$RC" "no baseline -> exit 15"
assert_contains "ABORT-NO-BASELINE no last-reviewed sha yet. Suggested base: $BASE" "$OUT" "suggests the commit that added dev's newest migration"
md check --no-local --since "$BASE" --ack-reason 'Alex: "use that base"'
assert_eq 0 "$RC" "--since with a reason works"
git -C "$W/repo" checkout -q -b side "$BASE~1"; echo x > "$W/repo/side.txt"; SIDE=$(gitc self side)
git -C "$W/repo" checkout -q development
md check --no-local --since "$SIDE" --ack-reason 'Alex: "x"'
assert_eq 15 "$RC" "base not an ancestor of S -> exit 15"

# ---- a pending file added before the base is still gated
fx_reset; add_pending chaslauer
echo note > "$W/repo/note.txt"; LATER=$(gitc self later); push
md check --no-local --since "$LATER" --ack-reason 'Alex: "base is later"'
assert_eq 10 "$RC" "colleague commit of a pending file is gated even before the base"
assert_contains "ABORT-REVIEW ${PSHA:0:8} chaslauer" "$OUT" "names the pending file's commit"

# ---- snapshot changes since dev's newest migration are gated
fx_reset
echo '// colleague snapshot edit' >> "$W/repo/$MIGREL/Migrations/BppContextModelSnapshot.cs"
SN=$(gitc chaslauer "snapshot"); echo y > "$W/repo/y.txt"; L2=$(gitc self y); push
md check --no-local --since "$L2" --ack-reason 'Alex: "base"'
assert_eq 10 "$RC" "colleague snapshot change is gated even before the base"
assert_contains "ABORT-REVIEW ${SN:0:8}" "$OUT" "names the snapshot commit"

# ---- own MR squashed by a colleague: author self, committer colleague, MR author apittrich
fx_reset; add_pending self chaslauer
mr 8 chaslauer development '[]' null "\"$PSHA\"" '[]' apittrich
md check --no-local
assert_eq 0 "$RC" "own MR squashed and merged by a colleague passes"
assert_contains 'authored-by-apittrich' "$(cat "$W"/state/run/*/mr-8.verdict)" "own MR passes as authored-by-apittrich"

# ---- own MR merged by a colleague: the colleague's merge commit maps to that MR
fx_reset
git -C "$W/repo" checkout -q -b feat
mig 20260301000000_AddCol 'migrationBuilder.AddColumn<bool>(name: "b", table: "t", type: "boolean", nullable: false, defaultValue: false);' 'migrationBuilder.DropColumn(name: "b", table: "t");'
FSHA=$(gitc self "feat")
git -C "$W/repo" checkout -q development
GIT_AUTHOR_NAME=chaslauer GIT_AUTHOR_EMAIL=chaslauer@example.com GIT_COMMITTER_NAME=chaslauer GIT_COMMITTER_EMAIL=chaslauer@example.com \
  git -C "$W/repo" merge -q --no-ff feat -m "Merge branch 'feat' into 'development'"
MSHA=$(git -C "$W/repo" rev-parse HEAD); push
mr 9 chaslauer development '[]' "\"$MSHA\"" null "[{\"id\":\"$FSHA\"}]" apittrich
md check --no-local
assert_eq 0 "$RC" "own MR merged by a colleague (merge commit by the colleague) passes"
mr 9 chaslauer development '[]' "\"$MSHA\"" null "[{\"id\":\"$FSHA\"}]" chaslauer
md check --no-local
assert_eq 10 "$RC" "the same MR authored by a colleague still aborts"
assert_contains "ABORT-REVIEW ${MSHA:0:8}" "$OUT" "names the colleague's merge commit"

# ---- all aborts in one pass: review and pre-check lines together
fx_reset
mig 20260301000000_Drop 'migrationBuilder.DropColumn(name: "a", table: "t");' 'migrationBuilder.AddColumn<int>(name: "a", table: "t", nullable: true);'
DSHA=$(gitc chaslauer "drop a"); push
md check --no-local
assert_eq 10 "$RC" "review and pre-check aborts: exit code of the first (review)"
assert_contains "ABORT-REVIEW ${DSHA:0:8} chaslauer" "$OUT" "one pass: review line"
assert_contains 'ABORT-DROP-COLUMN 20260301000000_Drop' "$OUT" "one pass: pre-check line in the same run"
assert_contains 'ABORT-PIN bpp-cons1' "$OUT" "one pass: PIN line in the same run"
echo 20260202000000_Reverted >> "$FIX/devdb.txt"
export STUB_EF_VERSION=9.0.8
md check --no-local
assert_eq 13 "$RC" "dev-ahead first -> exit 13"
assert_contains 'ABORT-DEV-AHEAD 20260202000000_Reverted' "$OUT" "one pass: dev-ahead line"
assert_contains "ABORT-REVIEW ${DSHA:0:8}" "$OUT" "one pass: review line after dev-ahead"
assert_contains 'ABORT-DROP-COLUMN' "$OUT" "one pass: pre-check line after dev-ahead"
assert_contains 'ABORT-ENV dotnet-ef 9.0.8' "$OUT" "one pass: old dotnet-ef line too"
unset STUB_EF_VERSION

# ---- acked commits stay acked after a green run (snapshot commits are re-gated past B..S)
fx_reset
echo '// colleague snapshot edit' >> "$W/repo/$MIGREL/Migrations/BppContextModelSnapshot.cs"
SN=$(gitc chaslauer "snapshot"); echo y > "$W/repo/y.txt"; L2=$(gitc self y); push
md check --no-local --since "$L2" --ack "${SN:0:8}" --ack-reason 'Alex: "snapshot ok"'
assert_eq 0 "$RC" "acked snapshot commit passes in check"
assert_eq "" "$(ls "$W/state/acked-commits" 2>/dev/null)" "check mode persists no ack"
md run --since "$L2" --ack "${SN:0:8}" --ack-reason 'Alex: "snapshot ok"'
assert_eq 0 "$RC" "acked snapshot commit passes in run"
assert_contains "$SN" "$(cat "$W/state/acked-commits")" "green run persists the acked sha"
md run
assert_eq 0 "$RC" "next run without acks: the acked snapshot commit stays acked"
assert_contains "OK review ${SN:0:8} acked earlier" "$OUT" "says acked earlier"
fx_reset
mig 20260301000000_AddCol 'migrationBuilder.AddColumn<int>(name: "b", table: "t", nullable: true);' 'migrationBuilder.DropColumn(name: "b", table: "t");'
C1=$(gitc chaslauer "c1"); push
mr 11 chaslauer development '[]' null null "[{\"id\":\"$C1\"}]"
md run --ack '!11' --ack-reason 'Alex: "!11 ok"'
assert_eq 0 "$RC" "MR ack passes in run"
assert_contains "$C1 !11" "$(cat "$W/state/acked-commits")" "MR ack persisted per commit with its key"

# ---- the release trigger commit (user as author and committer) passes
fx_reset
echo 'Forced package release' > "$W/repo/.release-trigger"; gitc self "chore(release): force" >/dev/null; push
md run
assert_eq 0 "$RC" "own release-trigger commit passes; nothing pending is green"

finish
