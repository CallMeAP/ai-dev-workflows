# shellcheck shell=bash
# Empty probe in the worktree, and the local test on the local bpp DB (localhost only).

# step_probe: build, check every appsettings points at the local stack DB (the probe runs migrator
# code), then an empty probe migration. Failure tails are redacted.
step_probe() {
  local name csproj="$WT/$CSPROJ_REL" log="$RUN_DIR/probe.log" f stmts rc
  dn "$BUILD_TIMEOUT" build "$csproj" 2>&1 | redact_local > "$RUN_DIR/build.log"
  rc=${PIPESTATUS[0]}
  [ "$rc" -eq 0 ] || die PROBE 11 "dotnet build failed (exit $rc): $(tail -5 "$RUN_DIR/build.log" | tr '\n' ' ')"
  local_settings_check
  name="Probe$(date +%Y%m%d%H%M%S)"
  dn "$BUILD_TIMEOUT" ef migrations add "$name" --project "$csproj" --startup-project "$csproj" 2>&1 | redact_local > "$log"
  rc=${PIPESTATUS[0]}
  f=$(find "$WT/$MIG_DIR" -maxdepth 1 -name "*_$name.cs" 2>/dev/null | head -1)
  stmts=''
  [ -n "$f" ] && stmts=$(awk -f "$HERE_LIB/cs-statements.awk" "$f")
  # delete the files by hand, never with the ef remove command (bpp-shared CLAUDE.md)
  find "$WT/$MIG_DIR" -maxdepth 1 \( -name "*_$name.cs" -o -name "*_$name.Designer.cs" \) -delete 2>/dev/null
  git -C "$WT" checkout -- "$SNAPSHOT_REL" 2>/dev/null
  [ "$rc" -eq 0 ] || die PROBE 11 "dotnet ef migrations add failed (exit $rc): $(tail -5 "$log" | tr '\n' ' ')"
  [ -n "$f" ] || die PROBE 11 "probe migration file not created; see $log"
  [ -z "$stmts" ] || die PROBE 11 "the model at S has changes no migration covers; dev would drift: $(printf '%s' "$stmts" | head -3 | cut -c1-150 | tr '\n' ' ')"
  [ -z "$(git -C "$WT" status --porcelain)" ] || die PROBE 11 "worktree not clean after the probe: $(git -C "$WT" status --porcelain | head -3 | tr '\n' ' ')"
  ok "probe empty Up and Down"
}

# local_settings_check: every appsettings that can run must point at the local stack's DB
local_settings_check() {
  local ref reft f c bin=''
  [ -f "$LOCAL_REF" ] || die ENV 15 "local stack settings $LOCAL_REF not found (set BPP_MIGRATE_DEV_LOCAL_APPSETTINGS)"
  ref=$(jq -r '.ConnectionStrings.DefaultConnection // empty' "$LOCAL_REF")
  [ -n "$ref" ] || die ENV 15 "no DefaultConnection in $LOCAL_REF"
  reft=$(conn_target "$ref")
  case "$reft" in localhost:*) ;; *) die ENV 15 "local stack DB is not on localhost ($reft)" ;; esac
  while IFS= read -r f; do
    c=$(jq -r '.ConnectionStrings.DefaultConnection // empty' "$f" 2>/dev/null)
    [ -n "$c" ] || continue
    if [ "$(conn_target "$c")" != "$reft" ]; then
      die ENV 15 "${f#"$WT"/} points at $(conn_target "$c"), not the local stack DB $reft"
    fi
    case "$f" in */bin/*/appsettings.json) bin=$f ;; esac
  done < <(find "$WT/$MIG_REL" -name 'appsettings*.json' -not -path '*/obj/*')
  [ -n "$bin" ] || die ENV 15 "built appsettings.json not found under $MIG_REL/bin"
  LOCAL_CONN=$(jq -r '.ConnectionStrings.DefaultConnection' "$bin")
  ok "local target $reft (built appsettings.json checked)"
}

# local_up <label>: migrate-stage.sh local in the worktree, under a timeout
local_up() {
  local rc
  timeout "$LOCAL_TIMEOUT" bash "$RS/migrate-stage.sh" local --shared-dir "$WT" 2>&1 | redact_local > "$RUN_DIR/local-$1.log"
  rc=${PIPESTATUS[0]}
  [ "$rc" -eq 0 ] || local_fail "$1" "$rc"
}

local_fail() {
  local hint=''
  [ "$2" -eq 124 ] && hint=' timed out: stop the local stack (bpp-stop-local-stack) and retry.'
  [ "$1" = down ] && hint="$hint If the local DB got a pending id from an older feature-branch version of the file, its Down may not match (see WARN LOCAL-DRIFT)."
  die LOCALTEST 12 "$1 failed (exit $2).$hint Last lines: $(tail -30 "$RUN_DIR/local-$1.log" | tr '\n' ' ' | cut -c1-1500)"
}

# local_has_all <label>: every pending id is in the local history
local_check() {
  local h missing present
  h=$(local_history) || die LOCALTEST 12 "local history read failed after $1"
  missing=$(LC_ALL=C comm -23 "$RUN_DIR/pending.txt" <(printf '%s\n' "$h" | sed '/^$/d'))
  present=$(LC_ALL=C comm -12 "$RUN_DIR/pending.txt" <(printf '%s\n' "$h" | sed '/^$/d'))
  case "$2" in
    all) [ -z "$missing" ] || die LOCALTEST 12 "after $1 the local history lacks: $(printf '%s' "$missing" | tr '\n' ' ')" ;;
    none) [ -z "$present" ] || die LOCALTEST 12 "after $1 the local history still has: $(printf '%s' "$present" | tr '\n' ' ')" ;;
  esac
}

# step_localtest: runs after step_probe, which built the worktree and checked the local settings
step_localtest() {
  local csproj="$WT/$CSPROJ_REL" rc before drift oldest p wide
  [ -n "$LOCAL_CONN" ] || die LOCALTEST 12 "local settings not checked (step_probe must run first)"
  before=$(local_history) || die ENV 15 "local DB not reachable ($(conn_target "$LOCAL_CONN"))"
  warn "LOCAL-WRITE - local test changes the local bpp: Down drops data in the objects of the pending migrations"
  drift=$(LC_ALL=C comm -23 <(printf '%s\n' "$before" | sed '/^$/d') "$RUN_DIR/repo-ids.txt" | tr '\n' ' ')
  [ -z "${drift// /}" ] || warn "LOCAL-DRIFT - local has ids not at S: $drift(feature branches; a Down failure can come from them)"
  local_up up
  local_check up all
  oldest=$(head -1 "$RUN_DIR/pending.txt")
  p=$(awk -v o="$oldest" '$0 < o' "$RUN_DIR/repo-ids.txt" | tail -1)
  [ -n "$p" ] || die LOCALTEST 12 "no migration before $oldest to go down to"
  wide=$(awk -v p="$p" '$0 > p' "$RUN_DIR/repo-ids.txt" | LC_ALL=C comm -23 - "$RUN_DIR/pending.txt" | tr '\n' ' ')
  [ -z "${wide// /}" ] || warn "ROUNDTRIP-WIDE - going down to $p also reverts ids already on dev, locally only: $wide"
  dn_local "$LOCAL_TIMEOUT" ef database update "$p" --project "$csproj" --startup-project "$csproj" 2>&1 \
    | redact_local > "$RUN_DIR/local-down.log"
  rc=${PIPESTATUS[0]}
  [ "$rc" -eq 0 ] || local_fail down "$rc"
  local_check down none
  local_up up-again
  local_check up-again all
  ok "localtest up/down/up on $(conn_target "$LOCAL_CONN") (down to $p)"
}
