#!/usr/bin/env bash
# Prints the christmas-lights terminal band as plain text into terminal-renders.txt.
# Runs a copy of the mod with one extra test, so the mod itself stays as it is.
set -euo pipefail
HERE="$(cd "$(dirname "$0")" && pwd)"
COPY="$HERE/render-copy"
rm -rf "$COPY" && mkdir -p "$COPY"
cp -r /home/alex/.claude/mods/christmas-lights/. "$COPY/"
rm -f "$COPY"/hooks/*.test.tsx "$COPY"/hooks/*.test.ts
cp "$HERE/render.test.tsx" "$COPY/hooks/render.test.tsx"
claude plugin test "$COPY" 2>&1 | sed -n '/RENDER-BEGIN/,/RENDER-END/p' | sed '1d;$d' > "$HERE/terminal-renders.txt"
wc -l "$HERE/terminal-renders.txt"
