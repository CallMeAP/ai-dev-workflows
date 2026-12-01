#!/usr/bin/env bash
# Pre-check catalogue: one fixture migration per check, expected level, and acks.
here=$(cd "$(dirname "$0")" && pwd)
# shellcheck source=assert.sh
. "$here/assert.sh"
# shellcheck source=fixture.sh
. "$here/fixture.sh"
ID=20260301000000_Change
R='Alex: "ok for this check"'

# one <up> [down]: fresh world with one self-authored pending migration; sets PSHA
one() {
  fx_reset
  mig "$ID" "$1" "${2-migrationBuilder.Sql(\"SELECT 1\");}"
  PSHA=$(gitc self "change"); push
}

# ---- drops and renames, and PIN
one 'migrationBuilder.DropColumn(name: "a", table: "t");'
md check --no-local
assert_eq 11 "$RC" "DROP-COLUMN -> exit 11"
assert_contains "ABORT-DROP-COLUMN $ID drops column public.t.a (ack key: $ID:DROP-COLUMN)" "$OUT" "DROP-COLUMN line with ack key"
assert_contains "ABORT-PIN bpp-cons1 runs bpp-shared ${BASE:0:8}, which lacks ${PSHA:0:8}" "$OUT" "PIN: consumer pinned before the migration"
md check --no-local --ack "$ID:DROP-COLUMN" --ack-reason "$R"
assert_eq 11 "$RC" "PIN needs its own ack"
md check --no-local --ack "$ID:DROP-COLUMN" --ack "$ID:PIN" --ack-reason "$R"
assert_eq 0 "$RC" "DROP-COLUMN + PIN acked -> green"
cons_pin "$PSHA"
md check --no-local --ack "$ID:DROP-COLUMN" --ack-reason "$R"
assert_eq 0 "$RC" "deployed pin contains the migration -> PIN passes"
assert_contains "INFO CONSUMERS-AHEAD URGENT $ID is already in the pinned package of: bpp-cons1" "$OUT" "consumers ahead reported"
glfix "projects/cons1/pipelines/7/jobs" '[{"name":"deploy","stage":"deploy","status":"failed"}]'
md check --no-local --ack "$ID:DROP-COLUMN" --ack-reason "$R"
assert_eq 11 "$RC" "red consumer deploy job -> exit 11"
assert_contains 'ABORT-PIN bpp-cons1 latest development deploy is not green (failed' "$OUT" "PIN names the red deploy"

one 'migrationBuilder.DropTable(name: "t");'
md check --no-local
assert_contains "ABORT-DROP-TABLE $ID drops table t" "$OUT" "DROP-TABLE"
one 'migrationBuilder.RenameColumn(name: "a", table: "t", newName: "b");'
md check --no-local
assert_contains "ABORT-RENAME $ID renames a to b" "$OUT" "RENAME"

# ---- NOT-NULL with a read-only NULL count
one 'migrationBuilder.AlterColumn<int>(name: "a", table: "t", type: "integer", nullable: false, oldClrType: typeof(int), oldType: "integer", oldNullable: true);'
export STUB_NULLS=3
md check --no-local
assert_eq 11 "$RC" "NOT NULL with NULL rows -> exit 11"
assert_contains 'dev has 3 NULL rows' "$OUT" "NOT-NULL names the count"
export STUB_NULLS=0
md check --no-local
assert_eq 0 "$RC" "NOT NULL without NULL rows passes"
assert_contains 'has no NULL rows on dev' "$OUT" "NOT-NULL ok line"
unset STUB_NULLS
assert_contains 'COPY (SELECT '"'"'N='"'"' || (SELECT count(*) FROM "public"."t" WHERE "a" IS NULL)) TO STDOUT' "$(cat "$STUB_LOG/psql.argv")" "NULL count is one read-only COPY query"

# ---- WARN-only checks
one 'migrationBuilder.AddColumn<int>(name: "c", table: "t", type: "integer", nullable: false);
migrationBuilder.AlterColumn<string>(name: "d", table: "t", type: "text", nullable: true, oldClrType: typeof(string), oldType: "character varying(50)", oldNullable: true);' ''
export STUB_RELTUPLES=2000000
md check --no-local
assert_eq 0 "$RC" "WARN-only migration is green"
assert_contains "WARN ADD-NOT-NULL $ID public.t.c" "$OUT" "ADD-NOT-NULL warns"
assert_contains "WARN ALTER-TYPE $ID public.t.d character varying(50) -> text" "$OUT" "ALTER-TYPE warns"
assert_contains "WARN NO-DOWN $ID" "$OUT" "NO-DOWN warns"
assert_contains "WARN BIG-TABLE $ID public.t has about 2000000 rows" "$OUT" "BIG-TABLE warns"
unset STUB_RELTUPLES

# ---- raw SQL
one 'migrationBuilder.Sql("DROP TABLE old_stuff;");'
md check --no-local
assert_contains "ABORT-SQL-DESTROY $ID raw SQL drops or truncates" "$OUT" "SQL DROP TABLE"
one 'migrationBuilder.Sql(@"DELETE FROM t;");'
md check --no-local
assert_contains "ABORT-SQL-DESTROY $ID raw SQL deletes without WHERE" "$OUT" "DELETE without WHERE"
one 'migrationBuilder.Sql(@"UPDATE t SET a = 1 WHERE a IS NULL; DELETE FROM t WHERE a = 2;");'
md check --no-local
assert_eq 0 "$RC" "UPDATE / DELETE with WHERE is WARN only"
assert_contains "WARN SQL-CHANGE $ID raw SQL changes data" "$OUT" "SQL-CHANGE warns"
one 'migrationBuilder.Sql(BuildSql());'
md check --no-local
assert_contains "WARN SQL-CHANGE $ID has Sql() built by a helper" "$OUT" "helper-built SQL warns"
one 'migrationBuilder.Sql("CREATE INDEX CONCURRENTLY ix ON t (a);");'
md check --no-local
assert_contains "ABORT-CONCURRENTLY $ID" "$OUT" "CONCURRENTLY in a transaction"
one 'migrationBuilder.Sql("CREATE INDEX CONCURRENTLY ix ON t (a);", suppressTransaction: true);'
md check --no-local
assert_eq 0 "$RC" "CONCURRENTLY with suppressTransaction passes"

# ---- enum labels
one 'migrationBuilder.Sql("ALTER TYPE e ADD VALUE '"'"'neu'"'"';");
migrationBuilder.Sql("UPDATE t SET kind = '"'"'neu'"'"' WHERE kind IS NULL;");'
md check --no-local
assert_contains "ABORT-ADD-VALUE $ID adds enum label 'neu' and uses it in the same transaction (55P04)" "$OUT" "ADD VALUE used later in the migration"
one 'migrationBuilder.Sql("ALTER TYPE e ADD VALUE '"'"'neu'"'"';");'
md check --no-local
assert_eq 0 "$RC" "ADD VALUE not used afterwards is WARN"
assert_contains "WARN ADD-VALUE $ID adds enum label 'neu'" "$OUT" "ADD-VALUE warns"
one 'migrationBuilder.Sql("ALTER TYPE e ADD VALUE IF NOT EXISTS '"'"'neu'"'"';", suppressTransaction: true);
migrationBuilder.Sql("UPDATE t SET kind = '"'"'neu'"'"' WHERE kind IS NULL;");'
md check --no-local
assert_not_contains 'ADD-VALUE' "$OUT" "ADD VALUE with suppressTransaction is fine"

# ---- Down, order, name
one 'migrationBuilder.AddColumn<int>(name: "e", table: "t", nullable: true);' 'migrationBuilder.Sql("DO $$ BEGIN RAISE EXCEPTION '"'"'no'"'"'; END $$;");'
md check --no-local
assert_contains "WARN DOWN-RAISES $ID" "$OUT" "DOWN-RAISES warns"
fx_reset
mig 20260115000000_OldBackfill 'migrationBuilder.AddColumn<int>(name: "f", table: "t", nullable: true);' 'migrationBuilder.DropColumn(name: "f", table: "t");'
gitc self old >/dev/null; push
md check --no-local
assert_contains 'WARN OUT-OF-ORDER 20260115000000_OldBackfill is older than' "$OUT" "OUT-OF-ORDER warns"
assert_contains 'WARN BACKFILL 20260115000000_OldBackfill' "$OUT" "BACKFILL warns"

# ---- snapshot lost a column with no pending drop
fx_reset
printf '// snapshot\nb.Property<int>("Gone").HasColumnName("gone");\n' > "$W/repo/$MIGREL/Migrations/BppContextModelSnapshot.cs"
gitc self s1 >/dev/null; push; git -C "$W/repo" rev-parse HEAD > "$W/state/last-reviewed-sha"
printf '// snapshot\n' > "$W/repo/$MIGREL/Migrations/BppContextModelSnapshot.cs"
mig "$ID" 'migrationBuilder.AddColumn<int>(name: "g", table: "t", nullable: true);' 'migrationBuilder.DropColumn(name: "g", table: "t");'
gitc self s2 >/dev/null; push
md check --no-local
assert_contains 'WARN SNAPSHOT - snapshot lost gone' "$OUT" "SNAPSHOT warns"

# ---- rollout note in CLAUDE.md
one 'migrationBuilder.AddColumn<int>(name: "h", table: "t", nullable: true);' 'migrationBuilder.DropColumn(name: "h", table: "t");'
printf '# CLAUDE\n\n**Open rollout order - X:** deploy consumers first,\nthen run %s on staging.\n\nother text\n' "$ID" > "$W/repo/CLAUDE.md"
gitc self note >/dev/null; push
md check --no-local
assert_eq 11 "$RC" "pending id named in a rollout note -> exit 11"
assert_contains "ABORT-ROLLOUT $ID is named in an \"Open rollout order\" note" "$OUT" "ROLLOUT line"
md check --no-local --ack "$ID:ROLLOUT" --ack-reason "$R"
assert_eq 0 "$RC" "ROLLOUT acked -> green"

# ---- migrator files changed
one 'migrationBuilder.AddColumn<int>(name: "i", table: "t", nullable: true);' 'migrationBuilder.DropColumn(name: "i", table: "t");'
echo 'class Program { /* own edit */ }' > "$W/repo/$MIGREL/Program.cs"; OWN=$(gitc self program); push
md check --no-local
assert_eq 11 "$RC" "own email on a direct push (no MR evidence) -> exit 11"
assert_contains "ABORT-MIGRATOR-CHANGED ${OWN:0:8} changed $MIGREL/Program.cs" "$OUT" "own email alone is not enough"
glfix "projects/$P/merge_requests?state=merged" "[{\"iid\":22,\"merge_commit_sha\":\"$OWN\",\"squash_commit_sha\":null}]"
glfix "projects/$P/merge_requests/22" '{"iid":22,"state":"merged","target_branch":"development","author":{"username":"apittrich"},"merged_by":{"username":"chaslauer"},"web_url":"https://gl/mr/22"}'
glfix "projects/$P/merge_requests/22/commits" '[]'
md check --no-local
assert_eq 0 "$RC" "own commit in an MR authored by apittrich -> no abort"
assert_contains "INFO MIGRATOR-CHANGED ${OWN:0:8} changed $MIGREL/Program.cs (own commit, !22 authored-by-apittrich)" "$OUT" "own migrator change is reported as INFO with the MR"
glfix "projects/$P/merge_requests/22" '{"iid":22,"state":"merged","target_branch":"development","author":{"username":"chaslauer"},"merged_by":{"username":"chaslauer"},"web_url":"https://gl/mr/22"}'
glfix "projects/$P/merge_requests/22/approvals" '{"approved":true,"approved_by":[{"user":{"username":"apittrich"}}]}'
md check --no-local
assert_eq 0 "$RC" "own commit in an MR approved by apittrich -> no abort"
assert_contains "(own commit, !22 approved-by-apittrich)" "$OUT" "approved MR named in the INFO line"
glfix "projects/$P/merge_requests/22/approvals" '{"approved":true,"approved_by":[]}'
md check --no-local
assert_eq 11 "$RC" "own email in a colleague's MR nobody of us approved -> exit 11"
glfix "projects/$P/merge_requests/22/approvals" '{"approved":true,"approved_by":[{"user":{"username":"apittrich"}}]}'
echo 'class Program { /* other db */ }' > "$W/repo/$MIGREL/Program.cs"; PC=$(gitc chaslauer program); push
glfix "projects/$P/merge_requests?state=merged" "[{\"iid\":22,\"merge_commit_sha\":\"$OWN\",\"squash_commit_sha\":null},{\"iid\":21,\"merge_commit_sha\":\"$PC\",\"squash_commit_sha\":null}]"
glfix "projects/$P/merge_requests/21" '{"iid":21,"state":"merged","target_branch":"development","author":{"username":"chaslauer"},"merged_by":{"username":"apittrich"},"web_url":"https://gl/mr/21"}'
glfix "projects/$P/merge_requests/21/commits" '[]'
md check --no-local
assert_eq 11 "$RC" "Program.cs changed by a colleague (reviewed MR) -> exit 11"
assert_contains "ABORT-MIGRATOR-CHANGED ${PC:0:8} changed $MIGREL/Program.cs" "$OUT" "names the Program.cs commit"
md check --no-local --ack "${PC:0:10}:MIGRATOR-CHANGED" --ack-reason "$R"
assert_eq 0 "$RC" "ack with a longer sha prefix passes"
fx_reset
echo 'more' >> "$W/repo/$MIGREL/Readme.md"; gitc self readme >/dev/null; push
md check --no-local
assert_eq 0 "$RC" "Readme change is WARN only"
assert_contains "WARN MIGRATOR-CHANGED - $MIGREL/Readme.md" "$OUT" "Readme change warns"

# ---- applied migration changed afterwards
fx_reset
echo '// edited' >> "$W/repo/$MIGREL/Migrations/20260201000000_Second.cs"; gitc self edit >/dev/null; push
md check --no-local
assert_eq 11 "$RC" "applied migration edited -> exit 11"
assert_contains 'ABORT-MODIFIED-APPLIED 20260201000000_Second is applied on dev' "$OUT" "MODIFIED-APPLIED line"

# ---- dev has an id the repo lacks
fx_reset
echo 20260202000000_Reverted >> "$FIX/devdb.txt"
md check --no-local
assert_eq 13 "$RC" "dev ahead -> exit 13"
assert_contains 'ABORT-DEV-AHEAD 20260202000000_Reverted is applied on dev but not in bpp-shared' "$OUT" "DEV-AHEAD line with options"
md check --no-local --ack 20260202000000_Reverted:DEV-AHEAD --ack-reason "$R"
assert_eq 0 "$RC" "DEV-AHEAD acked -> green"

# ---- bpp-shared pipeline at S
one 'migrationBuilder.AddColumn<int>(name: "j", table: "t", nullable: true);' 'migrationBuilder.DropColumn(name: "j", table: "t");'
glfix "projects/$P/pipelines?sha=" '[{"id":2,"status":"failed","web_url":"https://gl/p/2"}]'
md check --no-local
assert_eq 11 "$RC" "red pipeline at S -> exit 11"
assert_contains 'ABORT-PIPELINE bpp-shared development pipeline https://gl/p/2 is failed' "$OUT" "PIPELINE line"
glfix "projects/$P/pipelines?sha=" '[{"id":3,"status":"running","web_url":"https://gl/p/3"}]'
md check --no-local
assert_eq 15 "$RC" "pipeline still running after the wait -> exit 15, no ping-worthy check abort"
assert_contains 'still running after 0s; rerun later' "$OUT" "running pipeline message"
glfix "projects/$P/pipelines?sha=" '[]'
md check --no-local
assert_eq 15 "$RC" "no pipeline for S -> exit 15"

# ---- no pipeline wait when an ABORT is already collected
fx_reset; add_pending chaslauer
glfix "projects/$P/pipelines?sha=" '[{"id":3,"status":"running","web_url":"https://gl/p/3"}]'
t0=$(date +%s)
OUT=$(BPP_MIGRATE_DEV_PIPELINE_WAIT=1500 BPP_MIGRATE_DEV_PIPELINE_POLL=1 timeout 60 bash "$MD" check --no-local 2>&1); RC=$?
assert_eq 10 "$RC" "review ABORT collected + running pipeline -> exit 10, no wait"
assert_eq yes "$([ $(( $(date +%s) - t0 )) -lt 30 ] && echo yes)" "did not wait for the pipeline"
assert_contains "INFO pipeline S=${PSHA:0:8} running; not awaited (ABORT already collected)" "$OUT" "says the pipeline was not awaited"

finish
