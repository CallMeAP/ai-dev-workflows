# shellcheck shell=bash
# Safety pre-checks on the pending migrations at S. Read-only for every DB.
# ABORT findings stop the run unless the user acked "<key>:<CHECK>"; WARN findings are reported only.
# All ABORT lines are collected; the dispatcher stops after the pre-checks (one pass for the user).

PRE_ABORTS=0

# gate <ack key> <CHECK> <detail>: one ABORT finding, unless acked
gate() {
  local key=$1
  # show a full sha in the key as 8 chars; has_ack accepts any prefix of 7+
  [[ ${key%%:*} =~ ^[0-9a-f]{40}$ ]] && key="${key:0:8}:${key#*:}"
  if has_ack "$1"; then ok "precheck $key acked"; return; fi
  collect "$2" 11 "$3 (ack key: $key)"
  PRE_ABORTS=$((PRE_ABORTS + 1))
}

# arg <statement> <name>: value of a  name: "value"  argument
arg() { printf '%s' "$1" | sed -n "s/.*[ (,]$2: \"\\([^\"]*\\)\".*/\\1/p" | head -1; }
qual() { local s; s=$(arg "$1" schema); printf '%s.%s' "${s:-public}" "$(arg "$1" table)"; }
safe_ident() { [[ $1 =~ ^[A-Za-z0-9_]+$ ]]; }

check_pipeline() {
  local end st pl
  end=$(( $(date +%s) + PIPELINE_WAIT ))
  while :; do
    pl=$(gl "projects/$PROJ/pipelines?sha=$S&ref=development&per_page=1")
    st=$(printf '%s' "$pl" | jq -r '.[0].status // "none"' 2>/dev/null)
    case "$st" in
      success) ok "pipeline S=$S8 success"; return ;;
      failed|canceled)
        gate "$S8:PIPELINE" PIPELINE "bpp-shared development pipeline $(printf '%s' "$pl" | jq -r '.[0].web_url') is $st; force-shared-release would stop on it"
        return ;;
      none|'') die ENV 15 "no development pipeline found for S=$S8; check GitLab CI" ;;
    esac
    # an ABORT already stops this run: waiting for the pipeline would only delay the report
    if [ "$ABORT_CODE" -ne 0 ]; then info "pipeline S=$S8 $st; not awaited (ABORT already collected)"; return; fi
    [ "$(date +%s)" -lt "$end" ] || die ENV 15 "pipeline for S=$S8 still $st after ${PIPELINE_WAIT}s; rerun later"
    sleep "$PIPELINE_POLL"
  done
}

# Files that decide which DB a migrator run writes to, and what code runs.
migrator_core_file() {
  case "$1" in
    "$MIG_REL/Program.cs"|"$MIG_REL/BppContextDesignTimeFactory.cs"|"$MIG_REL"/appsettings*.json|"$MIG_REL"/*.csproj) return 0 ;;
    Directory.Build.props|Directory.Build.targets|*/Directory.Build.props|*/Directory.Build.targets) return 0 ;;
  esac
  return 1
}

check_migrator_changed() {
  local f c how
  while IFS= read -r f; do
    [ -n "$f" ] || continue
    if migrator_core_file "$f"; then
      for c in $(git_r log --format=%H "$B..$S" -- "$f"); do
        # own = the user's author email (self-declared) AND an MR the user authored, merged or approved
        # shellcheck disable=SC2046  # iids are numbers, one per word
        if [ "$(git_r log -1 --format=%ae "$c")" = "$USER_EMAIL" ] && how=$(commit_reviewed $(commit_mrs "$c")); then
          info "MIGRATOR-CHANGED ${c:0:8} changed $f (own commit, $how)"
          continue
        fi
        gate "$c:MIGRATOR-CHANGED" MIGRATOR-CHANGED "${c:0:8} changed $f (decides which DB the migrator writes to)"
      done
    else
      case "$f" in
        "$MIG_DIR"/*) ;;
        "$MIG_REL"/*) warn "MIGRATOR-CHANGED - $f changed since ${B:0:8}" ;;
      esac
    fi
  done < <(git_r diff --name-only "$B" "$S")
}

check_modified_applied() {
  local f id
  while IFS= read -r f; do
    id=${f##*/}; id=${id%.cs}; id=${id%.Designer}
    [[ $id =~ $ID_RE ]] || continue
    grep -qx "$id" "$RUN_DIR/dev-before.txt" || continue
    gate "$id:MODIFIED-APPLIED" MODIFIED-APPLIED "$id is applied on dev but $f changed since ${B:0:8}; dev keeps the old schema"
  done < <(git_r diff --name-only "$B" "$S" -- "$MIG_DIR/" | awk '!seen[$0]++')
}

check_snapshot() {
  local diff gone expected n
  diff=$(git_r diff "$B" "$S" -- "$SNAPSHOT_REL")
  [ -n "$diff" ] || return 0
  gone=$(LC_ALL=C comm -23 \
    <(printf '%s\n' "$diff" | sed -n 's/^-.*\(HasColumnName\|ToTable\)("\([^"]*\)".*/\2/p' | LC_ALL=C sort -u) \
    <(printf '%s\n' "$diff" | sed -n 's/^+.*\(HasColumnName\|ToTable\)("\([^"]*\)".*/\2/p' | LC_ALL=C sort -u))
  expected=$(cat "$RUN_DIR"/stmt-*.txt 2>/dev/null | grep -E '^UP	migrationBuilder\.(DropColumn|RenameColumn|DropTable|RenameTable)\(' \
    | sed -n 's/.*[ (,]name: "\([^"]*\)".*/\1/p' | LC_ALL=C sort -u)
  n=$(LC_ALL=C comm -23 <(printf '%s\n' "$gone" | sed '/^$/d') <(printf '%s\n' "$expected" | sed '/^$/d') | tr '\n' ' ')
  [ -z "${n// /}" ] || warn "SNAPSHOT - snapshot lost $n since ${B:0:8} with no pending Drop/Rename for it"
}

check_rollout() {
  local notes id
  notes=$(git_r show "$S:CLAUDE.md" 2>/dev/null | awk -f "$HERE_LIB/rollout-notes.awk")
  [ -n "$notes" ] || return 0
  while IFS= read -r id; do
    [ -n "$id" ] || continue
    if printf '%s\n' "$notes" | grep -q "$id"; then
      gate "$id:ROLLOUT" ROLLOUT "$id is named in an \"Open rollout order\" note of bpp-shared CLAUDE.md: $(printf '%s\n' "$notes" | grep "$id" | head -1 | cut -c1-200)"
    fi
  done < "$RUN_DIR/pending.txt"
}

# check_one <id>: statement checks of one pending migration
check_one() {
  local id=$1 st body stmts maxdev sqls=0 sqlfirst='' labels l rest
  stmts="$RUN_DIR/stmt-$id.txt"
  git_r show "$S:$(mig_file "$id")" | awk -f "$HERE_LIB/cs-statements.awk" > "$stmts"
  maxdev=$(tail -1 "$RUN_DIR/dev-before.txt")
  [[ "$id" < "$maxdev" ]] && warn "OUT-OF-ORDER $id is older than dev's newest $maxdev"
  case "$id" in *[Bb]ackfill*) warn "BACKFILL $id name says backfill; check run time on dev data" ;; esac
  grep -q '^DOWN	' "$stmts" || warn "NO-DOWN $id has an empty Down"
  grep -q '^DOWN	.*RAISE EXCEPTION' "$stmts" && warn "DOWN-RAISES $id Down can refuse to run (RAISE EXCEPTION)"
  while IFS= read -r st; do
    body=${st#UP	}
    case "$body" in
      migrationBuilder.DropTable\(*)
        gate "$id:DROP-TABLE" DROP-TABLE "$id drops table $(arg "$body" name)"
        echo "$id" >> "$RUN_DIR/pin-ids.txt" ;;
      migrationBuilder.DropColumn\(*)
        gate "$id:DROP-COLUMN" DROP-COLUMN "$id drops column $(qual "$body").$(arg "$body" name)"
        echo "$id" >> "$RUN_DIR/pin-ids.txt"; qual "$body" >> "$RUN_DIR/tables-$id.txt"; echo >> "$RUN_DIR/tables-$id.txt" ;;
      migrationBuilder.RenameColumn\(*|migrationBuilder.RenameTable\(*)
        gate "$id:RENAME" RENAME "$id renames $(arg "$body" name) to $(arg "$body" newName)"
        echo "$id" >> "$RUN_DIR/pin-ids.txt" ;;
      migrationBuilder.AlterColumn\<*)
        if [[ $body =~ [\ \(,]nullable:\ false ]] && [[ $body =~ oldNullable:\ true ]]; then
          check_not_null "$id" "$body"
        fi
        local ty oty
        ty=$(arg "$body" type); oty=$(arg "$body" oldType)
        if [ -n "$oty" ] && [ "$ty" != "$oty" ]; then
          warn "ALTER-TYPE $id $(qual "$body").$(arg "$body" name) $oty -> $ty"
          { qual "$body"; echo; } >> "$RUN_DIR/tables-$id.txt"
        fi ;;
      migrationBuilder.AddColumn\<*)
        if [[ $body =~ [\ \(,]nullable:\ false ]] && [[ $body != *defaultValue* ]]; then
          warn "ADD-NOT-NULL $id $(qual "$body").$(arg "$body" name) is NOT NULL without a default"
          { qual "$body"; echo; } >> "$RUN_DIR/tables-$id.txt"
        fi ;;
      migrationBuilder.Sql\(*)
        check_sql "$id" "$body" ;;
    esac
  done < <(grep '^UP	' "$stmts")
  # ADD VALUE inside the migration transaction: the new label cannot be used before commit (55P04).
  # EF Core 10 runs each migration in its own transaction, so only the same migration matters.
  labels=$(grep '^UP	' "$stmts" | grep -v 'suppressTransaction: true' \
    | grep -Eio "ADD VALUE( IF NOT EXISTS)? '[^']+'" | sed "s/.*'\\([^']*\\)'/\\1/")
  for l in $labels; do
    rest=$(grep '^UP	' "$stmts" | awk -v l="$l" 'f {print} index($0, "ADD VALUE") && index($0, "'\''" l "'\''") {f=1}')
    if printf '%s' "$rest" | grep -qF "'$l'"; then
      gate "$id:ADD-VALUE" ADD-VALUE "$id adds enum label '$l' and uses it in the same transaction (55P04)"
    else
      warn "ADD-VALUE $id adds enum label '$l' without suppressTransaction: true"
    fi
  done
  sqls=$(grep -c '^UP	migrationBuilder\.Sql(' "$stmts")
  sqlfirst=$(grep -Ei '^UP	migrationBuilder\.Sql\(.*(UPDATE |DELETE |ALTER TYPE|ALTER TABLE|INSERT INTO)' "$stmts" | head -1 | cut -c1-120)
  if [ -n "$sqlfirst" ]; then warn "SQL-CHANGE $id raw SQL changes data or schema ($sqls Sql calls), first: ${sqlfirst#UP	}"; fi
  if grep '^UP	migrationBuilder\.Sql(' "$stmts" | grep -vq '"'; then
    warn "SQL-CHANGE $id has Sql() built by a helper method; read it by hand"
  fi
}

check_sql() {
  local id=$1 body=$2
  if printf '%s' "$body" | grep -Eiq 'DROP[[:space:]]+(TABLE|COLUMN|SCHEMA|TYPE|VIEW|MATERIALIZED|FUNCTION|SEQUENCE|DATABASE)|TRUNCATE'; then
    gate "$id:SQL-DESTROY" SQL-DESTROY "$id raw SQL drops or truncates: $(printf '%s' "$body" | cut -c1-120)"
  elif printf '%s' "$body" | grep -Eiq 'DELETE[[:space:]]+FROM' && ! printf '%s' "$body" | grep -Eiq 'WHERE'; then
    gate "$id:SQL-DESTROY" SQL-DESTROY "$id raw SQL deletes without WHERE: $(printf '%s' "$body" | cut -c1-120)"
  fi
  if printf '%s' "$body" | grep -Eiq 'CONCURRENTLY' && [[ $body != *"suppressTransaction: true"* ]]; then
    gate "$id:CONCURRENTLY" CONCURRENTLY "$id uses CONCURRENTLY inside the migration transaction (25001)"
  fi
}

check_not_null() {
  local id=$1 body=$2 t s c n
  t=$(arg "$body" table); s=$(arg "$body" schema); s=${s:-public}; c=$(arg "$body" name)
  echo "$s.$t" >> "$RUN_DIR/tables-$id.txt"
  if ! safe_ident "$t" || ! safe_ident "$s" || ! safe_ident "$c"; then
    gate "$id:NOT-NULL" NOT-NULL "$id makes $s.$t.$c NOT NULL; names not plain, cannot count NULL rows"
    return
  fi
  n=$(dev_number "SELECT count(*) FROM \"$s\".\"$t\" WHERE \"$c\" IS NULL") || n=''
  if [ "$n" = 0 ]; then
    ok "precheck $id NOT-NULL $s.$t.$c has no NULL rows on dev"
  else
    gate "$id:NOT-NULL" NOT-NULL "$id makes $s.$t.$c NOT NULL; dev has ${n:-unknown (count failed)} NULL rows"
  fi
}

check_big_tables() {
  local id t s n
  while IFS= read -r id; do
    [ -f "$RUN_DIR/tables-$id.txt" ] || continue
    while IFS= read -r t; do
      s=${t%%.*}
      if ! safe_ident "$s" || ! safe_ident "${t#*.}"; then continue; fi
      n=$(dev_number "SELECT coalesce((SELECT reltuples::bigint FROM pg_class WHERE oid = to_regclass('\"$s\".\"${t#*.}\"')), 0)") || continue
      if [ "${n%%.*}" -gt 1000000 ] 2>/dev/null; then warn "BIG-TABLE $id $t has about $n rows"; fi
    done < <(sed '/^$/d' "$RUN_DIR/tables-$id.txt" | sort -u)
  done < "$RUN_DIR/pending.txt"
}

step_prechecks() {
  local id
  PRE_ABORTS=0
  : > "$RUN_DIR/pin-ids.txt"
  check_migrator_changed
  check_modified_applied
  if [ "$PENDING_N" -gt 0 ]; then
    while IFS= read -r id; do check_one "$id"; done < "$RUN_DIR/pending.txt"
    check_rollout
    check_big_tables
    check_pipeline
    consumers_load
    check_consumers
  fi
  check_snapshot
  [ "$PRE_ABORTS" -ne 0 ] || ok "prechecks done, $WARNS warnings"
}
