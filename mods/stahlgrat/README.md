# stahlgrat

STAHLGRAT skin for Claude Code: war scenes from the STAHLGRAT game design (PAX blue against GEC red)
in the band above the prompt, and as the backdrop behind the desktop chat. A new scene every
30 minutes (see Night below). The scene gets busier as the context fills (calm patrol, contact, firefight, heavy
assault), and each finished turn plays one short event (a gun shot, tracers, a flare).

Vehicles and silhouettes only; explosions are stylised flashes and smoke.

## Commands

| Command | What it does |
|---|---|
| `/stahlgrat` | Toggles on and off. On: takes this session's skin claim, sets the STAHLGRAT theme, starts drawing. Off: releases the claim (only if it names stahlgrat) and clears the theme |
| `/stahlgrat on` / `/stahlgrat off` | The same, one way only |
| `/stahlgrat next` | Shows the next scene of the current pool (day or night) |
| `/stahlgrat list` | Lists every scene (id, title, line); night raids are marked night only |
| `/stahlgrat preview <scene> [0-3]` | Prints a few frames of one scene as text, at an intensity (any scene, any time) |

The status line shows `STAHLGRAT · <scene title> · <mood>`.

## Night

By Vienna local time, from 22:00 to 06:00 the 30-minute rotation picks only the night raid scenes
(the `raid-*` scenes, marked `night: true` in their `index.ts`). From 06:00 to 22:00 it never picks
them. `/stahlgrat next` moves on inside the current pool; `preview` and `list` work at any time.

At night the band is also quiet: the scene clock runs at half speed and the colours are dimmed
(the desktop backdrop gets a dark veil). The burst after each turn still shows.

## Living next to seasons

`seasons` is the default skin; stahlgrat is off until you turn it on. It follows the shared rules
in `~/.claude/mods/SKINS.md`:

- The switch is the per-session claim file `~/.claude/state/skins/<sessionId>.json`.
  Turning it on (`/stahlgrat`) writes it with `"skin": "stahlgrat"`, turning it off writes `null`.
- The claim is only read at session start (never written there), on every `/stahlgrat`
  command and every 30 s. When it names another skin, stahlgrat draws nothing, sets no theme
  and clears its status text.
- While stahlgrat holds the claim it hides the rows of `seasons` and `bewegte-schule`, so only
  one scene shows.
- No wallpaper timer; the GNOME wallpaper stays with `seasons`. No state files of its own.

## Scenes

| id | Title |
|---|---|
| armour-column | Grenzwald Column |
| artillery-night | Quarry Battery |
| carrier-dawn | Carrier Dawn |
| commander-map | Command Post |
| convoy | Slope Road Convoy |
| grenzwald-night | Grenzwald Night |
| harrow-dam-helis | Harrow Dam |
| heli-insertion | Harrow Dam LZ |
| infantry-assault | Rotmoor Fields |
| jet-strike | Rotmoor Ridge Strike |
| naphtha-jets | Naphtha Flats Low Pass |
| naval-boats | Saltspur Lagoon Run |
| proving-ground | Proving Ground |
| raid-grenzwald-infiltration | Grenzwald Infiltration (night only) |
| raid-harrow-dam-drop | Harrow Dam Drop (night only) |
| raid-saltspur-fishplant | Fish Plant Raid (night only) |
| raid-tollgate-depot | Tollgate Depot Raid (night only) |
| rotmoor-tank-duel | Rotmoor Tank Duel |
| saltspur-landing | Saltspur Landing |
| sniper-ridge | Hill Bunker Ridge |
| tollgate-checkpoint | Tollgate 9 Checkpoint |

Each scene lives in `hooks/scenes/<id>/` and has one line in `hooks/scenes/registry.ts`.

## Checks

```
npx -y -p typescript@5 tsc -p ~/.claude/mods/stahlgrat
claude plugin validate ~/.claude/mods/stahlgrat
claude plugin test ~/.claude/mods/stahlgrat
node ~/.claude/mods/stahlgrat/tools/preview.mjs <id> --i all --w 80 --h 6
```
