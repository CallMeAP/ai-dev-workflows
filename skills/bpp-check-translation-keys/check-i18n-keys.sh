#!/usr/bin/env bash
#
# bpp-check-translation-keys: the deterministic scan. No model, no write to any repo.
#
# Reads every repo at origin/development (never a working tree), compares what the code references with the three
# translation stores, and writes a report plus the lists the review workflow works from.
#
#   ./check-i18n-keys.sh                          fetch development in every repo, scan, print the summary
#   ./check-i18n-keys.sh --no-fetch               scan the refs as they are
#   ./check-i18n-keys.sh --out <dir>              keep the output there (default: a new temp dir, printed at the end)
#   ./check-i18n-keys.sh --repo bpp-stella-ui=/path/to/brokernet-app     a clone that sits somewhere else
#
# Every other argument goes to lib/collect.mjs (see its --help). Clones are found through the fleet manifest
# (~/.claude/bpp-fleet/manifest.tsv), then below /home/alex/Entwicklung/bpp.
# Exit: 0 ran · 1 environment error · 2 bad arguments · 3 ran, but a required repo is missing ("unused" not decided)
set -uo pipefail
here=$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)
command -v node >/dev/null 2>&1 || { echo "FAIL — node not found (Node 18 or newer is needed)" >&2; exit 1; }
command -v git  >/dev/null 2>&1 || { echo "FAIL — git not found" >&2; exit 1; }
major=$(node -p 'process.versions.node.split(".")[0]' 2>/dev/null || echo 0)
[ "$major" -ge 18 ] || { echo "FAIL — Node $major is too old (18 or newer is needed)" >&2; exit 1; }

fetch=--fetch; args=()
for a in "$@"; do
  if [ "$a" = "--no-fetch" ]; then fetch=""; else args+=("$a"); fi
done
# ${args[@]+…}: an empty array is "unbound" under set -u in bash 3.2 (macOS)
exec node "$here/lib/collect.mjs" $fetch ${args[@]+"${args[@]}"}
