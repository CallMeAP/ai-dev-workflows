# Prints every "**Open rollout order" paragraph of a CLAUDE.md as one line.
# Port of rolloutHalt() input in bpp-release-staging workflow.js: a paragraph runs until a blank line.
/^\*\*Open rollout order/ { inp = 1; line = "" }
inp && /^[[:space:]]*$/ { print line; inp = 0; next }
inp { line = (line == "" ? $0 : line " " $0) }
END { if (inp) print line }
