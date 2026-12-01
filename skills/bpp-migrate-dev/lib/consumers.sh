# shellcheck shell=bash
# Consumer repos of BPP.Shared.NET and their pinned bpp-shared commit (the +<sha> of BppSharedVersion).
# Same discovery as bpp-bump-shared-version: manifest bpp-* repos with a BPP.*/Directory.Build.props.

# props_pin <enc> <props path> <ref>: prints the sha after "+" in BppSharedVersion
props_pin() {
  gl "projects/$1/repository/files/$(printf '%s' "$2" | sed 's#/#%2F#g')/raw?ref=$3" \
    | sed -n 's/.*<BppSharedVersion>[^<+]*+\([0-9a-f]*\)<\/BppSharedVersion>.*/\1/p' | head -1
}

consumers_load() {
  local repo enc dir pin n=0
  [ -f "$RUN_DIR/consumers.tsv" ] && return 0
  [ -f "$MANIFEST" ] || die ENV 15 "fleet manifest $MANIFEST missing (run bpp-project-index)"
  : > "$RUN_DIR/consumers.tsv"
  while IFS=$'\t' read -r repo enc; do
    for dir in $(gl "projects/$enc/repository/tree?ref=development&per_page=100" \
        | jq -r '.[]? | select(.type=="tree" and (.name|test("^BPP\\."))) | .name' 2>/dev/null); do
      pin=$(props_pin "$enc" "$dir/Directory.Build.props" development)
      if [ -n "$pin" ]; then
        printf '%s\t%s\t%s\t%s\n' "$repo" "$enc" "$dir/Directory.Build.props" "$pin" >> "$RUN_DIR/consumers.tsv"
        n=$((n + 1))
        break
      fi
    done
  done < <(awk -F'\t' '!/^#/ && $6=="active" && $1 ~ /^bpp-/ && $1 != "bpp-shared" && $5 !~ /shared-source/ {print $1 "\t" $3}' "$MANIFEST" | LC_ALL=C sort)
  [ "$n" -gt 0 ] || die ENV 15 "no BPP.Shared.NET consumers found (GitLab or manifest problem)"
  info "consumers $n found"
}

# pin_has <pin sha> <commit>: true when the pinned commit contains <commit>
pin_has() {
  local full
  full=$(git_r rev-parse --verify -q "$1^{commit}") || return 1
  git_r merge-base --is-ancestor "$2" "$full"
}

# deployed_pin <enc> <props>: prints "<pin>" of the latest development pipeline with a green deploy,
# "nodeploy <pin>" when that pipeline has no deploy job, or "bad <status> <url>"
deployed_pin() {
  local pl id sha url jobs st
  pl=$(gl "projects/$1/pipelines?ref=development&per_page=1")
  id=$(printf '%s' "$pl" | jq -r '.[0].id // empty'); sha=$(printf '%s' "$pl" | jq -r '.[0].sha // empty')
  url=$(printf '%s' "$pl" | jq -r '.[0].web_url // empty')
  [ -n "$id" ] || { echo "bad no-pipeline -"; return; }
  jobs=$(gl_list "projects/$1/pipelines/$id/jobs")
  st=$(printf '%s' "$jobs" | jq -r '[.[] | select(.stage=="deploy" or (.name|test("deploy")))] | if length==0 then "none" elif all(.status=="success") then "success" else (map(.status)|unique|join(",")) end')
  case "$st" in
    none) echo "nodeploy $(props_pin "$1" "$2" "$sha")" ;;
    success) props_pin "$1" "$2" "$sha" ;;
    *) echo "bad $st $url" ;;
  esac
}

check_consumers() {
  local id c repo enc props pin dp ahead=''
  while IFS= read -r id; do
    [ -n "$id" ] || continue
    c=$(git_r log --diff-filter=A --format=%H -1 "$S" -- "$(mig_file "$id")")
    [ -n "$c" ] || continue
    # reverse of PIN: deployed code already maps this migration, so it fails until dev is migrated
    while IFS=$'\t' read -r repo enc props pin; do
      pin_has "$pin" "$c" && ahead="$ahead $repo"
    done < "$RUN_DIR/consumers.tsv"
    [ -z "$ahead" ] || info "CONSUMERS-AHEAD URGENT $id is already in the pinned package of:$ahead; those services may fail with 42703 until dev is migrated"
    ahead=''
    grep -qx "$id" "$RUN_DIR/pin-ids.txt" || continue
    while IFS=$'\t' read -r repo enc props pin; do
      dp=$(deployed_pin "$enc" "$props")
      case "$dp" in
        bad\ *) gate "$id:PIN" PIN "$repo latest development deploy is not green (${dp#bad }); old code may still read what $id drops or renames" ; continue ;;
        nodeploy\ *) dp=${dp#nodeploy }; info "PIN $repo has no deploy job; checked its development pin only" ;;
      esac
      if ! pin_has "$dp" "$c"; then
        gate "$id:PIN" PIN "$repo runs bpp-shared ${dp:-unknown}, which lacks ${c:0:8} ($id); it still uses what $id drops or renames"
      fi
    done < "$RUN_DIR/consumers.tsv"
  done < "$RUN_DIR/pending.txt"
}
