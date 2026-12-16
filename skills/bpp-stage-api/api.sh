#!/usr/bin/env bash
# Login token and read-only GET requests against the BPP APIs on development and staging.
#
#   api.sh login <development|staging>          log in (bpp-auth), cache the JWT until it expires; prints only "ok, valid until …"
#   api.sh get   <development|staging> <url> ['Header: value'...]   GET with the cached JWT (logs in when needed); prints body, then "HTTP <code>"
#   api.sh status                               which stages have a cached, valid token (no token values)
#
# Credentials: ~/bpp-<dev|staging>-login.env ("username: …", "pwd: …", mode 600), never printed.
# Token cache: ~/.claude/state/bpp-stage-api/<stage>.jwt (mode 600). Only GET; only https hosts of that stage
# (*.dev.go-plattform.at / *.staging.go-plattform.at). Main is not supported.
set -euo pipefail
umask 077
STATE="$HOME/.claude/state/bpp-stage-api"; mkdir -p "$STATE"

stage_short() { case "$1" in development) echo dev ;; staging) echo staging ;; *) echo "stage $1 not supported (development, staging)" >&2; exit 2 ;; esac; }
jwt_exp() { local p; p=$(cut -d. -f2 <<<"$1" | tr '_-' '/+'); while [ $(( ${#p} % 4 )) -ne 0 ]; do p+='='; done; base64 -d <<<"$p" 2>/dev/null | jq -r '.exp // 0' 2>/dev/null || echo 0; }
valid_token() { local f="$STATE/$1.jwt" t; [ -s "$f" ] || return 1; t=$(<"$f"); [ "$(jwt_exp "$t")" -gt $(( $(date +%s) + 60 )) ] && printf '%s' "$t"; }

login() {
  local stage=$1 s file user pw body jar code token
  s=$(stage_short "$stage"); file="$HOME/bpp-$s-login.env"
  [ -f "$file" ] || { echo "missing $file" >&2; exit 3; }
  [ "$(stat -c %a "$file")" = 600 ] || { echo "$file must be mode 600 (chmod 600 $file)" >&2; exit 4; }
  user=$(awk -F': *' '$1=="username"{sub(/^[^:]*: */,""); print; exit}' "$file")
  pw=$(awk -F': *' '$1=="pwd"{sub(/^[^:]*: */,""); print; exit}' "$file")
  [ -n "$user" ] && [ -n "$pw" ] || { echo "$file needs username: and pwd: lines" >&2; exit 3; }
  body=$(jq -nc --arg u "$user" --arg p "$pw" '{loginEmail: $u, password: $p}'); unset pw
  jar=$(mktemp "$STATE/jar.XXXXXX")
  code=$(curl -sS -o "$STATE/login-body.tmp" -w '%{http_code}' --max-time 20 -c "$jar" \
    -H 'Content-Type: application/json' --data-binary @- "https://auth.$s.go-plattform.at/api/auth-go-user/login" <<<"$body")
  unset body
  if [ "$code" != 200 ]; then rm -f "$jar" "$STATE/login-body.tmp"; echo "login $stage failed: HTTP $code" >&2; exit 5; fi
  # UseCookie=true: JWT in a cookie; otherwise in the body
  token=$(sed 's/^#HttpOnly_//' "$jar" | awk '!/^#/ && NF>=7 && $7 ~ /^eyJ/ {print $7; exit}')
  [ -n "$token" ] || token=$(tr -d '"' <"$STATE/login-body.tmp")
  rm -f "$jar" "$STATE/login-body.tmp"
  case "$token" in eyJ*) ;; *) echo "login $stage: no JWT in cookie or body" >&2; exit 5 ;; esac
  printf '%s' "$token" >"$STATE/$stage.jwt"
  echo "login $stage ok, valid until $(date -d "@$(jwt_exp "$token")" '+%F %H:%M')"
}

case "${1:-}" in
  login) login "${2:?stage}" ;;
  status)
    for st in development staging; do
      if t=$(valid_token "$st"); then echo "$st: valid until $(date -d "@$(jwt_exp "$t")" '+%F %H:%M')"; else echo "$st: no valid token"; fi
    done ;;
  get)
    stage=${2:?stage}; url=${3:?url}; s=$(stage_short "$stage")
    host=$(sed -E 's#^https://([^/]+).*#\1#' <<<"$url")
    case "$url" in https://*) ;; *) echo "only https URLs" >&2; exit 2 ;; esac
    case "$host" in *."$s".go-plattform.at|"$s".go-plattform.at) ;; *) echo "host $host is not a $stage host (*.$s.go-plattform.at)" >&2; exit 2 ;; esac
    t=$(valid_token "$stage") || { login "$stage" >&2; t=$(valid_token "$stage"); }
    shift 3; hdr=(); for h in "$@"; do case "$h" in [Aa]uthorization:*) echo "no own Authorization header" >&2; exit 2 ;; esac; hdr+=(-H "$h"); done
    curl -sS --max-time 60 -w '\nHTTP %{http_code}\n' -H "Authorization: Bearer $t" -H 'Accept: application/json' "${hdr[@]}" "$url"
    unset t ;;
  *) sed -n '2,10p' "$0"; exit 2 ;;
esac
