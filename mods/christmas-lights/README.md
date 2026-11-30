# christmas-lights (Claude Code mod)

Hangs a string of Christmas lights above the prompt and counts the days to Christmas in the status line. `/christmas` turns it on or off for the session.

In the terminal it draws a winter scene above the prompt (Santa, a hut with smoke, a decorated tree, a snowman, children, a sledding hill, snow; with 6-8 rows also mountains and a frozen pond). The desktop and mobile apps get an SVG night scene behind the conversation (`hooks/night-scene.ts`).

Install: copy this folder to `~/.claude/mods/christmas-lights`.

Not included: `.claude-plugin/types/` (the generated Claude Code type files that `tsconfig.json` extends; gitignored in the live mod). They are only needed for type checks and tests.
