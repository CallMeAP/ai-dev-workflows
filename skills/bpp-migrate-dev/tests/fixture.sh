# shellcheck shell=bash
# Test fixture: a fake bpp-shared repo with an origin, stub glab/psql/dotnet on PATH, a fake dev and
# local DB (text files with migration ids) and the REAL release-staging lib with a fixture secret.
# Nothing here reaches a real DB, GitLab or the real state dir.
# shellcheck disable=SC2016

T_HERE=$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)
SKILL=$(cd "$T_HERE/.." && pwd)
MD="$SKILL/migrate-dev.sh"
REAL_RS=${BPP_MIGRATE_DEV_TEST_RS:-$HOME/.claude/skills/bpp-release-staging/lib}
ROOT_TMP=$(mktemp -d)
trap 'rm -rf "$ROOT_TMP"' EXIT
DEV_PW='DevSecretPw987xq'
LOCAL_PW='LocalPwUnique55z'
SELF='a.pittrich@lipso.dev'
P=grp%2Fshared
MIGREL=BPP.Shared.NET/BPP.Shared.NET.DbMigrator

# fx_reset: fresh fixture world in $W
fx_reset() {
  W=$(mktemp -d "$ROOT_TMP/w.XXXX")
  export HOME="$W/home" STUB_LOG="$W/log" FIX="$W/fix"
  mkdir -p "$HOME" "$STUB_LOG" "$FIX/glab" "$W/bin"
  export BPP_RELEASE_SECRETS=envfile
  printf 'BPP_DB_DEVELOPMENT="Host=dev.db.example;Port=5432;Database=bpp_dev;Username=dev_user;Password=%s"\n' "$DEV_PW" > "$HOME/.bpp-release.env"
  chmod 600 "$HOME/.bpp-release.env"
  export BPP_MIGRATE_DEV_RS_LIB="$REAL_RS"
  export BPP_MIGRATE_DEV_STATE="$W/state"
  export BPP_MIGRATE_DEV_REPO="$W/repo"
  export BPP_MIGRATE_DEV_RELEASE_LOCK="$W/release-lock"
  export BPP_MIGRATE_DEV_LOCAL_APPSETTINGS="$W/local-ref.json"
  export BPP_MIGRATE_DEV_MANIFEST="$W/manifest.tsv"
  export BPP_MIGRATE_DEV_PROJECT="$P"
  export BPP_MIGRATE_DEV_PIPELINE_WAIT=0 BPP_MIGRATE_DEV_PIPELINE_POLL=0
  # a dev connection string in the caller's env must never reach a local dotnet call
  export ConnectionStrings__DefaultConnection="Host=dev.db.example;Database=bpp_dev;Username=x;Password=$DEV_PW"
  unset STUB_EF_VERSION STUB_PROBE_DIRTY STUB_PROBE_FAIL STUB_BUILD_FAIL STUB_DOWN_FAIL STUB_LOCAL_UP_FAIL STUB_DEV_FAIL STUB_DEV_SKIP STUB_DRIFT_AT \
    STUB_OLDTX STUB_NULLS STUB_RELTUPLES
  printf '{"ConnectionStrings":{"DefaultConnection":"Host=localhost;Port=5432;Database=bpp;Username=local_admin;Password=x"}}\n' > "$W/local-ref.json"
  printf '#name\tpath\tenc\tclass\ttags\tstate\tlocal\tbranch\nbpp-cons1\tg/bpp-cons1\tcons1\tbackend\t-\tactive\t-\tdevelopment\n' > "$W/manifest.tsv"
  : > "$FIX/glab/index"
  fx_stubs
  export PATH="$W/bin:$ORIG_PATH"
  fx_repo
}
ORIG_PATH=$PATH

fx_stubs() {
  cat > "$W/bin/glab" <<'STUB'
#!/usr/bin/env bash
printf '%s\n' "$*" >> "$STUB_LOG/glab.log"
[ "$1" = auth ] && exit 0
[ "$1" = api ] || exit 1
path=$2
best=''; file=''
while IFS=$'\t' read -r pre f; do
  case "$path" in "$pre"*) if [ ${#pre} -ge ${#best} ]; then best=$pre; file=$f; fi ;; esac
done < "$FIX/glab/index"
if [ -n "$file" ]; then cat "$FIX/glab/$file"; exit 0; fi
case "$path" in *per_page*) echo '[]'; exit 0 ;; esac
echo '{"message":"404 Not Found"}'; exit 1
STUB
  cat > "$W/bin/psql" <<'STUB'
#!/usr/bin/env bash
printf '%s\n' "$*" >> "$STUB_LOG/psql.argv"
q=''; while [ $# -gt 0 ]; do [ "$1" = -c ] && q=$2; shift; done
if [ "$PGHOST" = localhost ]; then db="$FIX/localdb.txt"; else db="$FIX/devdb.txt"; fi
case "$q" in *'count(*) FROM "__EFMigrationsHistory"'*) ;; *) echo "NOTICE: session for $PGUSER with password ${PGPASSWORD:-}" >&2 ;; esac
case "$q" in
  *'count(*) FROM "__EFMigrationsHistory"'*) grep -c . "$db"; exit 0 ;;
  *migration_id*)
    if [ "$db" = "$FIX/devdb.txt" ]; then
      n=$(( $(cat "$FIX/devreads" 2>/dev/null || echo 0) + 1 )); echo "$n" > "$FIX/devreads"
      [ "${STUB_DRIFT_AT:-0}" = "$n" ] && echo 29990101000000_Concurrent >> "$db"
    fi
    sort "$db"; exit 0 ;;
  *pg_stat_activity*) echo "N=${STUB_OLDTX:-0}"; exit 0 ;;
  *'IS NULL'*) echo "N=${STUB_NULLS:-0}"; exit 0 ;;
  *reltuples*) echo "N=${STUB_RELTUPLES:-10}"; exit 0 ;;
esac
echo "unexpected query" >&2; exit 3
STUB
  cat > "$W/bin/dotnet" <<'STUB'
#!/usr/bin/env bash
printf '%s\n' "$*" >> "$STUB_LOG/dotnet.argv"
printf 'cs=%s env=%s\n' "${ConnectionStrings__DefaultConnection:-<unset>}" "${ASPNETCORE_ENVIRONMENT:-<unset>}" >> "$STUB_LOG/dotnet.env"
arg_after() { local k=$1; shift; while [ $# -gt 0 ]; do [ "$1" = "$k" ] && { echo "$2"; return; }; shift; done; }
ids_in() { find "$1/Migrations" -maxdepth 1 -name '[0-9]*.cs' ! -name '*.Designer.cs' | sed 's#.*/##; s/\.cs$//' | sort; }
apply() { # apply <db> <migrator dir> [skip id]
  local id; for id in $(ids_in "$2"); do grep -qx "$id" "$1" || { [ "$id" = "${3:-}" ] || echo "$id" >> "$1"; }; done
}
case "$1 $2" in
  "ef --version") printf 'Entity Framework Core .NET Command-line Tools\n%s\n' "${STUB_EF_VERSION:-10.0.13}"; exit 0 ;;
  "ef migrations")
    name=$4; proj=$(arg_after --project "$@"); d=$(dirname "$proj")/Migrations
    # real dotnet ef needs a restored project (NETSDK1004 otherwise)
    [ -f "$(dirname "$proj")/obj/project.assets.json" ] || { echo "error NETSDK1004: Assets file 'obj/project.assets.json' not found."; exit 1; }
    if [ -n "${STUB_PROBE_FAIL:-}" ]; then echo "Npgsql failed for $(jq -r .ConnectionStrings.DefaultConnection "$(dirname "$proj")/appsettings.json")"; exit 1; fi
    body=''; [ -n "${STUB_PROBE_DIRTY:-}" ] && body='migrationBuilder.AddColumn<int>(name: "x", table: "t", nullable: true);'
    printf 'class P { protected override void Up(MigrationBuilder migrationBuilder) { %s } protected override void Down(MigrationBuilder migrationBuilder) { } }\n' "$body" > "$d/29990101000000_$name.cs"
    echo designer > "$d/29990101000000_$name.Designer.cs"
    echo '// probe touched' >> "$d/BppContextModelSnapshot.cs"
    exit 0 ;;
  "ef database")
    target=$4; conn=$(arg_after --connection "$@"); proj=$(arg_after --project "$@")
    # like the design-time factory: an env var wins over appsettings.json
    [ -n "$conn" ] || conn=${ConnectionStrings__DefaultConnection:-}
    [ -n "$conn" ] || { echo "no connection string"; exit 1; }
    if [ -n "${STUB_DOWN_FAIL:-}" ]; then echo "Npgsql error for $conn"; exit 1; fi
    for id in $(ids_in "$(dirname "$proj")"); do
      if [[ "$id" > "$target" ]]; then grep -vx "$id" "$FIX/localdb.txt" > "$FIX/l.tmp"; mv "$FIX/l.tmp" "$FIX/localdb.txt"; fi
    done
    echo "Reverted to $target using $conn"; exit 0 ;;
esac
if [ "$1" = restore ]; then
  d=$(dirname "$2"); mkdir -p "$d/obj"; echo '{}' > "$d/obj/project.assets.json"; echo "Restored"; exit 0
fi
if [ "$1" = build ]; then
  d=$(dirname "$2")
  if [ -n "${STUB_BUILD_FAIL:-}" ]; then echo "error CS1002 near $(jq -r .ConnectionStrings.DefaultConnection "$d/appsettings.json")"; exit 1; fi
  mkdir -p "$d/obj" "$d/bin/Debug/net10.0"; echo '{}' > "$d/obj/project.assets.json"; cp "$d"/appsettings*.json "$d/bin/Debug/net10.0/"; echo "Build succeeded"; exit 0
fi
if [ "$1" = run ]; then
  d=$(arg_after --project "$@")
  if [ -n "${ConnectionStrings__DefaultConnection:-}" ]; then
    echo "migrating with $ConnectionStrings__DefaultConnection"
    [ -n "${STUB_DEV_FAIL:-}" ] && { echo "42P07 failed"; exit 1; }
    apply "$FIX/devdb.txt" "$d" "${STUB_DEV_SKIP:-}"
  else
    pw=$(sed -n 's/.*Password=\([^"]*\)".*/\1/p' "$d/appsettings.json")
    echo "migrating local with password $pw"
    [ -n "${STUB_LOCAL_UP_FAIL:-}" ] && exit 1
    apply "$FIX/localdb.txt" "$d"
  fi
  exit 0
fi
echo "dotnet stub: unknown $*" >&2; exit 9
STUB
  chmod +x "$W/bin/glab" "$W/bin/psql" "$W/bin/dotnet"
}

# glfix <path prefix> <json>: stub glab answers requests starting with the prefix
glfix() {
  local f; f="f$(wc -l < "$FIX/glab/index")"
  printf '%s\n' "$2" > "$FIX/glab/$f"
  printf '%s\t%s\n' "$1" "$f" >> "$FIX/glab/index"
}

# gitc <who> <message> [committer]: commit all changes; who/committer = self or a login
gitc() {
  local who=$1 msg=$2 com=${3:-$1} ae ce
  ae=$SELF; [ "$who" = self ] || ae="$who@example.com"
  ce=$SELF; [ "$com" = self ] || ce="$com@example.com"
  git -C "$W/repo" add -A
  GIT_AUTHOR_NAME="$who" GIT_AUTHOR_EMAIL="$ae" GIT_COMMITTER_NAME="$com" GIT_COMMITTER_EMAIL="$ce" \
    git -C "$W/repo" commit -q -m "$msg"
  git -C "$W/repo" rev-parse HEAD
}
push() { git -C "$W/repo" push -q origin HEAD:development 2>/dev/null; }

# mig <id> <up statements> [down statements]: writes a migration and its Designer file
mig() {
  local d="$W/repo/$MIGREL/Migrations"
  printf 'using Microsoft.EntityFrameworkCore.Migrations;\nnamespace X\n{\n    public partial class M : Migration\n    {\n        protected override void Up(MigrationBuilder migrationBuilder)\n        {\n%s\n        }\n\n        protected override void Down(MigrationBuilder migrationBuilder)\n        {\n%s\n        }\n    }\n}\n' "$2" "${3:-}" > "$d/$1.cs"
  echo "// designer $1" > "$d/$1.Designer.cs"
}

fx_repo() {
  git init -q --bare "$W/origin.git"
  git init -q -b development "$W/repo"
  git -C "$W/repo" remote add origin "$W/origin.git"
  local d="$W/repo/$MIGREL"
  mkdir -p "$d/Migrations"
  printf '<Project><ItemGroup><PackageReference Include="Microsoft.EntityFrameworkCore.Design" Version="10.0.13" /></ItemGroup></Project>\n' > "$d/BPP.Shared.NET.DbMigrator.csproj"
  echo 'class Program {}' > "$d/Program.cs"
  printf '{"ConnectionStrings":{"DefaultConnection":"Host=localhost;Port=5432;Database=bpp;Username=admin;Password=%s"}}\n' "$LOCAL_PW" > "$d/appsettings.json"
  echo 'readme' > "$d/Readme.md"
  printf '// snapshot\n' > "$d/Migrations/BppContextModelSnapshot.cs"
  echo '// seed util' > "$d/Migrations/WishesAndNeedsSeedSqlUtil.cs"
  printf '# CLAUDE\n\nnothing open\n' > "$W/repo/CLAUDE.md"
  # same ignore rules as the real bpp-shared .gitignore
  printf '[Bb]in/\n[Oo]bj/\n' > "$W/repo/.gitignore"
  mig 20260101000000_Init 'migrationBuilder.CreateTable(name: "t", columns: table => new { id = table.Column<int>(nullable: false) });' 'migrationBuilder.DropTable(name: "t");'
  gitc self init >/dev/null
  mig 20260201000000_Second 'migrationBuilder.AddColumn<int>(name: "a", table: "t", nullable: true);' 'migrationBuilder.DropColumn(name: "a", table: "t");'
  BASE=$(gitc self second)
  push
  printf '20260101000000_Init\n20260201000000_Second\n' > "$FIX/devdb.txt"
  printf '20260101000000_Init\n20260201000000_Second\n' > "$FIX/localdb.txt"
  mkdir -p "$W/state"
  echo "$BASE" > "$W/state/last-reviewed-sha"
  glfix "projects/$P/approvals" '{"reset_approvals_on_push":true}'
  glfix "projects/$P/merge_requests?state=merged" '[]'
  glfix "projects/$P/pipelines?sha=" '[{"id":1,"status":"success","web_url":"https://gl/p/1"}]'
  # consumer cons1: pinned at BASE, deployed green
  glfix "projects/cons1/repository/tree?ref=development" '[{"type":"tree","name":"BPP.C1"}]'
  cons_pin "$BASE"
  glfix "projects/cons1/pipelines?ref=development" '[{"id":7,"sha":"c1sha","web_url":"https://gl/c1/7"}]'
  glfix "projects/cons1/pipelines/7/jobs" '[{"name":"deploy","stage":"deploy","status":"success"}]'
}

# cons_pin <sha>: consumer cons1 pins bpp-shared at <sha> (development and deployed)
cons_pin() {
  local x="<Project><PropertyGroup><BppSharedVersion>2026.1.1.1+${1:0:8}</BppSharedVersion></PropertyGroup></Project>"
  glfix "projects/cons1/repository/files/BPP.C1%2FDirectory.Build.props/raw?ref=development" "$x"
  glfix "projects/cons1/repository/files/BPP.C1%2FDirectory.Build.props/raw?ref=c1sha" "$x"
}

# add_pending [who] [committer]: one plain pending migration, pushed; sets PSHA
add_pending() {
  mig 20260301000000_AddCol 'migrationBuilder.AddColumn<bool>(name: "b", table: "t", type: "boolean", nullable: false, defaultValue: false);' 'migrationBuilder.DropColumn(name: "b", table: "t");'
  PSHA=$(gitc "${1:-self}" "add col" "${2:-${1:-self}}")
  push
}

# md <args>: runs migrate-dev.sh, sets OUT (stdout+stderr) and RC
md() {
  OUT=$(bash "$MD" "$@" 2>&1)
  RC=$?
}
