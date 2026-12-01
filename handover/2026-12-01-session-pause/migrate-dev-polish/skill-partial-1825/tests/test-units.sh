#!/usr/bin/env bash
# Unit tests: ack matching, connection targets, the C# statement splitter, rollout notes, id regex.
# shellcheck disable=SC2016
here=$(cd "$(dirname "$0")" && pwd)
# shellcheck source=assert.sh
. "$here/assert.sh"
# shellcheck source=../lib/common.sh
. "$here/../lib/common.sh"
AWK="$here/../lib/cs-statements.awk"
NOTES="$here/../lib/rollout-notes.awk"

# ---- has_ack
FULL=0123456789abcdef0123456789abcdef01234567
ACKS=(0123456 '!12' 20260101000000_X:PIN 0123456789:MIGRATOR-CHANGED)
has_ack "$FULL"; assert_eq 0 $? "ack: 7-char sha prefix matches the full sha"
has_ack '!12'; assert_eq 0 $? "ack: MR iid"
has_ack '!1'; assert_eq 1 $? "ack: other MR iid does not match"
has_ack 20260101000000_X:PIN; assert_eq 0 $? "ack: id:CHECK"
has_ack 20260101000000_X:DROP-COLUMN; assert_eq 1 $? "ack: same id, other check does not match"
has_ack "$FULL:MIGRATOR-CHANGED"; assert_eq 0 $? "ack: sha prefix with a check"
has_ack "$FULL:ROLLOUT"; assert_eq 1 $? "ack: sha prefix with another check does not match"
ACKS=(012345)
has_ack "$FULL"; assert_eq 1 $? "ack: prefix shorter than 7 does not match"

# ---- stale lock takeover: exactly one of two racing runs gets it
STATE=$(mktemp -d); mkdir -p "$STATE/lock.d"; printf 'old\n%s\n' "$(( $(date +%s) - 20000 ))" > "$STATE/lock.d/owner"
racer() { ( RUN_ID=$1; lock_take >/dev/null 2>&1; echo "$RUN_ID got" >> "$STATE/got"; sleep 2 ) ; }
racer r1 & racer r2 & wait
assert_eq 1 "$(grep -c got "$STATE/got" 2>/dev/null)" "stale lock: only one racing run takes it over"
rm -rf "$STATE"

# ---- connection targets
assert_eq 'localhost:5432/bpp' "$(conn_target 'Host=127.0.0.1;Database=bpp;Username=a;Password=b')" "conn_target: default port, 127.0.0.1 = localhost"
assert_eq 'db.x:5433/bpp2' "$(conn_target 'Server=db.x; Port=5433; Database="bpp2"')" "conn_target: Server key, quotes, spaces"

# ---- statement splitter
src='class M { protected override void Up(MigrationBuilder migrationBuilder) {
  // a comment; with ; and )
  migrationBuilder.Sql(@"UPDATE t SET a = ""x;y"" WHERE b = 1; DELETE FROM t WHERE c = 2;");
  migrationBuilder.Sql("SELECT 1; -- \"q;\"");
  migrationBuilder.Sql("""
     DO $$ BEGIN PERFORM 1; END $$;
     """);
  foreach (var x in xs) { migrationBuilder.Sql($"ALTER TABLE {x} ADD c int;"); }
  /* block ; */
} protected override void Down(MigrationBuilder migrationBuilder) { } }'
out=$(printf '%s\n' "$src" | awk -f "$AWK")
assert_eq 4 "$(printf '%s\n' "$out" | grep -c '^UP	')" "splitter: four Up statements despite ; inside strings and comments"
assert_eq 0 "$(printf '%s\n' "$out" | grep -c '^DOWN	')" "splitter: empty Down has no statements"
assert_contains 'DELETE FROM t WHERE c = 2;")' "$out" "splitter: verbatim string kept whole"
assert_contains 'PERFORM 1; END $$;' "$out" "splitter: raw string kept whole"
assert_not_contains 'a comment' "$out" "splitter: comments dropped"

# ---- rollout notes (port of the release-staging rolloutHalt cases)
notes=$(printf '# X\n\n**Open rollout order - BRO-1341 (`20261130081512_UnmapX`):** step 1\n20261130081512_UnmapX first, then 20261130104051_DropX later.\n\n**Other:** 20260101000000_Nope\n' | awk -f "$NOTES")
assert_eq 1 "$(printf '%s\n' "$notes" | grep -c .)" "rollout: one note paragraph found"
assert_contains '20261130104051_DropX' "$notes" "rollout: id only in the note text is found"
assert_not_contains '20260101000000_Nope' "$notes" "rollout: other paragraphs ignored"

# ---- migration id regex
for f in 20260101000000_Init 20261111130725_RenameVollmachtToAbschlussvollmacht; do
  [[ $f =~ $ID_RE ]]; assert_eq 0 $? "id regex accepts $f"
done
for f in BppContextModelSnapshot WishesAndNeedsSeedSqlUtil 2026010100000_Short; do
  [[ $f =~ $ID_RE ]]; assert_eq 1 $? "id regex rejects $f"
done

finish
