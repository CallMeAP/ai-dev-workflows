#!/usr/bin/env bash
# Static rules: SKILL.md shape, no dollar-digit in SKILL.md, forbidden text in scripts, shellcheck.
here=$(cd "$(dirname "$0")" && pwd)
# shellcheck source=assert.sh
. "$here/assert.sh"
S="$here/.."
md=$(cat "$S/SKILL.md")
assert_eq 'name: bpp-migrate-dev' "$(sed -n 2p "$S/SKILL.md")" "SKILL.md frontmatter name"
assert_contains 'description: Use when' "$(sed -n 3p "$S/SKILL.md")" "SKILL.md description starts with Use when"
if grep -Eq '\$[0-9]' "$S/SKILL.md"; then _fail "SKILL.md has a dollar-digit sequence (skill args would rewrite it)"; else _pass "SKILL.md has no dollar-digit sequence"; fi
assert_contains '## Red Flags' "$md" "SKILL.md has a Red Flags section"
assert_contains '## Common Mistakes' "$md" "SKILL.md has a Common Mistakes table"
assert_contains 'still running' "$md" "SKILL.md exit 15: pipeline still running"
assert_contains 'rerun later' "$md" "SKILL.md exit 15: rerun later"
assert_contains 'NO-BASELINE needs the user' "$md" "SKILL.md exit 15: NO-BASELINE needs the user"
assert_not_contains 'fix the env cause' "$md" "SKILL.md does not invite fixing tooling"
assert_not_contains 'tool install' "$md" "SKILL.md never says tool install"
assert_contains 'NEXT bpp-bump-shared-version' "$md" "SKILL.md result table names the bump follow-up"
assert_contains 'kept for their own MR' "$md" "SKILL.md: repos kept for their own MR are listed"
design=$(cat "$S/DESIGN.md")
# shellcheck disable=SC2016  # backticks are literal text
assert_contains '| SNAPSHOT | `git diff B..S` of the snapshot: names in removed `HasColumnName("x")` / `ToTable("x")` lines' "$design" "DESIGN.md SNAPSHOT row matches the code"
assert_contains 'DROP\s+(TABLE|COLUMN|SCHEMA|TYPE|VIEW|MATERIALIZED|FUNCTION|SEQUENCE|DATABASE)' "$design" "DESIGN.md SQL-DESTROY row matches the code"
assert_contains "to_regclass" "$design" "DESIGN.md BIG-TABLE row matches the code"
assert_not_contains 'Nothing here has been built' "$design" "DESIGN.md does not claim nothing was built"
assert_contains 'steps-pre.sh' "$design" "DESIGN.md lists the real layout"
assert_not_contains '00-preflight.sh' "$design" "DESIGN.md has no old layout names"
scripts=$(cat "$S/migrate-dev.sh" "$S"/lib/*)
assert_not_contains 'MigrationId' "$scripts" "scripts never use the MigrationId column"
assert_not_contains 'get_secret' "$scripts" "scripts never read a secret themselves"
assert_not_contains 'Password=' "$scripts" "scripts hold no Password="
assert_not_contains 'migrations remove' "$scripts" "scripts never run migrations remove"
assert_not_contains 'cat /dev/zero' "$scripts" "no cat /dev/zero"
assert_not_contains 'tool install' "$scripts" "scripts never suggest tool install"
assert_not_contains '--connection' "$scripts" "scripts never pass a connection string on argv"
for f in "$S/migrate-dev.sh" "$S"/tests/*.sh; do
  [ -x "$f" ] || case "$f" in */assert.sh|*/fixture.sh) continue ;; *) _fail "not executable: $f"; continue ;; esac
done
_pass "scripts executable"
if command -v shellcheck >/dev/null 2>&1; then
  if (cd "$S" && shellcheck -x migrate-dev.sh && shellcheck -e SC2034,SC2154 lib/*.sh && shellcheck -x -e SC1091,SC2034,SC2153 tests/*.sh) >/dev/null 2>&1; then
    _pass "shellcheck clean"
  else
    _fail "shellcheck findings: run (cd $S && shellcheck -x migrate-dev.sh; shellcheck -e SC2034,SC2154 lib/*.sh; shellcheck -x tests/*.sh)"
  fi
else
  echo "SKIP-INFO: shellcheck not installed"
fi
finish
