# Christmas mod: rotating scenes — planned for tonight, IN PARALLEL with the other two workflows, on the user's go

## User request (verbatim)
"pls also schedule another workflow tonight where u pls create more chistmas themed mod which cycle through every 30
min when running /christmas - maybe add an cozy indoor fireplace with christmas tree / mild and cookie for sanat and
presents which is set late at nate etc. other suggestions here? when implementing pls send me screenshots of results
so i can give feedback on the fly. suggestions for themes?"
Answers (2026-12-01): scenes = Cozy living room, Santa's workshop, Christmas market, Sleigh ride over rooftops, "maybe
also an sana schlitten maintenance room where elves perform repairs and feed reindeers and where raindeers are being
feed before launch?"; cycle = every 30 min + time of day; screenshots = mail with PNGs; run = in parallel.

## Scenes (the current village stays as scene 1)
1. Village (current v5 + follow-up: igloo, cat, snowed-in house, Sternsinger …) — unchanged.
2. Cozy living room: fireplace with crackling fire, stockings, decorated tree, window with falling snow. Late at night
   (~23:00–05:00) Santa's visit: milk + cookies on a plate (cookies get eaten, glass empties), presents appear under
   the tree after he's been, sooty boot prints from the fireplace.
3. Santa's workshop: elves at workbenches, conveyor belt with toys, wrapping station, the list being checked,
   reindeer stable seen through the door.
4. Christmas market: wooden stalls with lights, Glühwein steam, Lebkuchen hearts, a turning carousel, strolling
   people, a brass band now and then.
5. Sleigh ride over rooftops: sleigh + 9 reindeer (Rudolph's nose blinking) over a snowy town at night, presents
   dropping into chimneys, aurora.
6. Sleigh hangar / maintenance room: elves repairing the sleigh (runners, bells, a wrench, sparks), reindeer being fed
   (hay, carrots, water) before launch; launch countdown now and then, sleigh rolls out.

## Behaviour
- Rotate every 30 min in a fixed order (predictable); late at night the living room shows Santa's visit.
- A way to jump to the next scene (e.g. `/christmas next`, if the mod API allows a sub-argument; else document why not).
- Existing context-%-driven effects (snow depth, snowed-in house) should have a sensible equivalent per scene where
  natural (e.g. snow piling on the window sill indoors), not forced.
- Both terminal band (hooks/register.tsx, keep the navy-sky rule and exact row widths) and desktop backdrop
  (hooks/night-scene.ts → one SVG per scene; keep under the size limit).

## Feedback loop
- Screenshots per scene (terminal band on plum bg at 80/130 cols + desktop PNG) mailed as PNG attachments in the
  away-mode status thread, numbered (e.g. "living room 2/3"), as each scene is ready. Do not wait; apply the user's
  replies on the fly (away-mode tick reads them), next mail shows the change.

## Checks
- Mod at ~/.claude/mods/christmas-lights (back up first). claude plugin validate, tsc (typescript 5.9.3),
  claude plugin test twice 0 fail, widths exact, previews looked at. Then sync-my-skills (canonical + mirror).
- Runs in parallel with the comment audit and BRO-1345 advisor assignment (no repo overlap: the mod is not in a repo).

## Extension (user 2026-12-01 ~18:30): seasonal, calendar-driven mod
User: "lets also create an new years mod where we have mulitple scenes like fireworks at midnight - silvester essen -
etc. suggestions here for more themes? then what theme would be fittign after january first?"
Answers: one mod, calendar-driven (Recommended) — extend/rename christmas-lights into a seasonal mod; each season keeps
its 30-min scene rotation; /christmas (or a new /season) toggles it.
- Advent + Christmas: until 30 Dec — the 6 scenes above.
- Silvester: 31 Dec + 1 Jan — scenes: big fireworks at the new year's start (midnight), Silvester dinner (Raclette/
  Fondue, Sekt, Wachsgießen, "Dinner for One" on TV), countdown on the town square (clock from ~23:50, crowd,
  Donauwalzer at midnight, Pummerin), rooftop party (Wunderkerzen, Glücksschwein/Kleeblatt/Rauchfangkehrer, confetti,
  skyline fireworks), Neujahrstag morning (rocket sticks in the snow, Neujahrskonzert on TV, coffee, sleepy cat).
  Time of day: midnight 31 Dec → fireworks scene.
- 2–6 Jan: Heilige Drei Könige (Sternsinger, C+M+B chalk, kings with camels).
- 7 Jan → end of Feb: calm winter theme (skiing, ice skating, sledding, cozy hut) until Fasching.
- Screenshots per scene by mail as before; feedback applied on the fly.
