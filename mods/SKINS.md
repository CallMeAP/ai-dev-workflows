# Skin mods: rules for running several side by side

A skin mod draws a scene in the band above the prompt and sets the session's theme: colours and
the desktop backdrop. Several skin mods can be installed at once. These rules keep them from
drawing over each other, and let several Claude sessions build and run skins in parallel.

## The facts the rules rest on (Claude Code mod API)

- **There is one theme per session.** The last `$.theme.set` wins. `$.theme.clear()` wipes
  whatever theme stands, whichever plugin set it (see `theme.clear` in the API types).
- **Every plugin that hooks `AbovePrompt` gets its own row.** Two skins that both draw show two
  scenes stacked.
- **`$.store` and the writes of `$.state` belong to each plugin alone.** No plugin can write
  another plugin's values. That is why the shared switch below is a file.

## Rule 1: one folder per skin, never edit another one

- Each skin lives in `~/.claude/mods/<name>/`, where `<name>` is the plugin name from
  `.claude-plugin/plugin.json`.
- Never edit files in another skin's folder. That includes `seasons`.
- Copying is fine: take `seasons/hooks/scenes/types.ts` (the `Band` and `Backdrop` scene types)
  verbatim into your own mod. Never import across mod folders.
- Your own files go under `~/.claude/state/<name>/`, for example caches.

## Rule 2: unique names

Pick and register (Rule 6) all of these before you write code:

- the plugin name;
- the slash command, for example `/seasons` or `/gs-skin`;
- the status-line text prefix;
- the state folder.

## Rule 3: one shared switch per session, the claim file

Each Claude session has its own claim file. It says which skin the session shows:

```
$HOME/.claude/state/skins/<sessionId>.json      # sessionId = await $.session.id()
{ "skin": "<plugin name>" | null, "since": <epoch ms> }
```

Because the file is per session, two sessions can show different skins at the same time. They
never touch each other's file.

- **No file, or `"skin": null`.** Only the default skin, `seasons`, draws. Every other skin
  stays quiet.
- **Turning a skin on**, only on a person's command such as `/gs-skin on`, takes three steps:
  1. Write the claim with your name. Create the folder with `$.fs` first if it is missing.
  2. Call `$.theme.set(...)`.
  3. Start drawing.
- **Turning a skin off**, only on a person's command, takes two steps:
  1. If the claim names you, write `{ "skin": null, "since": <now> }`.
  2. Call `$.theme.clear()`. The default skin sets its own look again on its next check.
- **Never clear or overwrite the claim** at `session.start` or on a hot reload. Read it there,
  nothing else.

## Rule 4: yield when the claim names another skin

Every skin reads the claim at `session.start`, on each `/…` command, and on its own clock at
least every 30 s. Cache the result and don't read the file on every frame. While the claim names
another skin:

- the `AbovePrompt` hook passes (`return next(e)`): no row;
- no `$.theme.set` call, not even on a timer or a day-part change;
- no `$.ui.status` text from you, and clear it once with `$.ui.status(undefined)`;
- commands still answer, for example `/gs-skin on` to take the claim back.

**Belt and braces, until every skin follows Rule 4.** While your skin holds the claim, add an
`AbovePromptList` hook that leaves out the rows of the other registered skins
(`e.rows.filter(r => !OTHER_SKINS.includes(r.plugin))`). Also re-apply your theme whenever your
clock finds it was replaced. **Status:** `seasons` 0.2.0 does not read the claim yet. A small
patch to `seasons` for this is planned and will be recorded in the table below.

## Rule 5: things only one mod owns

- **The GNOME wallpaper** (`gsettings … picture-uri`) and the `seasons-wallpaper` systemd timer
  belong to `seasons`. Other skins must not install wallpaper timers.
- **Production systems:** read-only, and only on a person's explicit command. No background
  polling of a production API. Never write credentials or personal data into `$.store`, into
  state files, or into the scene.

## Rule 6: the registry (append one row for your skin, change no other row)

| Plugin name | Folder | Command | State folder | Default? | Reads claim (Rule 4) | Owner / purpose |
|---|---|---|---|---|---|---|
| `seasons` | `~/.claude/mods/seasons` | `/seasons` | `~/.claude/state/seasons/` | yes | not yet (patch planned) | Seasonal scenes, Grieskirchen weather, GNOME wallpaper |
| `bewegte-schule` | `~/.claude/mods/bewegte-schule` | `/gs-skin` | `~/.claude/state/bewegte-schule/` | no | yes (from 0.1.0) | Gütesiegel „Bewegte Schule“: school-day scenes, cycle countdown, `/gs-skin stats` |
| `stahlgrat` | `~/.claude/mods/stahlgrat` | `/stahlgrat` | `~/.claude/state/stahlgrat/` | no | yes (from 0.1.0) | STAHLGRAT game skin: low-poly combined-arms scenes (PAX blue against GEC red), mood from context fill, status prefix `STAHLGRAT` |

## Working in parallel (several Claude sessions)

- Each session works only in its own mod folder. The only shared files are this one (append your
  registry row, nothing else) and the claim files (each session writes only its own).
- Build in the mod folder and check with:
  - `claude plugin validate <folder>`
  - `tsc -p <folder>`
  - `claude plugin test <folder>`
- Try a skin in one session with `/<command> on`. Every other session keeps its own claim and is
  not affected.
