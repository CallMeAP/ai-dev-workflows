export const meta = {
  name: 'christmas-mod-v2',
  description: 'Improve the christmas-lights mod: chimney smoke, detailed Santa and sledder, richer snow, scene ideas from the user reference image (terminal band + desktop backdrop)',
  phases: [{ title: 'Build' }, { title: 'Integrate' }, { title: 'Review' }, { title: 'Polish' }],
}
const MOD = '/home/alex/.claude/mods/christmas-lights'
const SP = '/tmp/claude-1000/-home-alex-Entwicklung-bpp/aa7fe769-80a4-4638-aae6-363d1a450b74/scratchpad/christmas'
const PROV = `PROVENANCE: the user asked verbatim: "can u ran an ultracode flow again to improve /christmas mod - maybe add smoke to chimney? also do u have some suggestions? for exmaple can we make sante more detailed? also the child on schlitten when driving schlitten down etc. also improve snow and make it more detailed. also take some suggestions from [Image]". The reference image (a screenshot the user shared) shows a moonlit snowy alpine night in cool blue-grey: tall jagged snow mountains with shaded ridges, rolling snow hills dotted with dark pine trees casting long shadows, a village of chalet houses with warm lit windows and LONG wavy smoke trails rising from MANY chimneys, warm street lamps with glow pools on the snow, a stone arch bridge with snow-capped pillars over a frozen pond, moonlight reflecting on the ice, a child pulling a sled across the ice with a dog running nearby, a couple walking under a lamp, a bare snowy tree in the foreground, distant lights of another village, snowman by a fence, wooden fences.
THE MOD: ${MOD} (hooks/register.tsx, hooks/register.test.tsx, hooks/make-colors.js, types/index.d.ts). It is a Claude Code mod. Read the plugin-authoring docs before coding: /tmp/claude-1000/bundled-skills/2.1.332/4ac271de233d2ba41cd0ed66ffea7a22/plugin-authoring/ (SKILL-like files reference.md, look.md, examples/) and the API types at ${MOD}/.claude-plugin/types/claude-code/index.d.ts (grep, it is large). Two surfaces: (1) the TERMINAL band above the prompt (ui.render AbovePrompt): a grid of cells, one Cell per terminal cell, wide glyphs (emoji, ⛄, ✨) take 2 cells with a following '' cell; rows depend on e.props.maxRows (today: garland, sky>=4, roof>=3, trees>=2, ground>=5/6); a test asserts every row fills the band exactly at any step and several widths, so use only glyphs whose width the test's cellsOf knows, or extend cellsOf correctly (most BMP symbols like ❄ U+2744 are 1 cell in common terminals; be careful with emoji presentation; prefer plain text symbols). (2) the DESKTOP/MOBILE backdrop: an SVG string (nightScene) drawn behind the chat, viewBox 1600x900, slow CSS animation only, and every moving part must have a sensible resting look (people who asked for reduced motion); text must stay readable over it (glass tint exists).
RULES: keep the existing behaviour, commands, atoms and tests passing (adjust a test only when its assertion is about something you deliberately changed, and say so). Comments short and plain (no words like gate, band-aid, sweep, flip, bucket). Simple code, no needless abstraction. Never touch anything outside ${MOD} except writing notes/renders to ${SP} (mkdir -p). No git, no network. Backup of the original is in /tmp/claude-1000/-home-alex-Entwicklung-bpp/aa7fe769-80a4-4638-aae6-363d1a450b74/scratchpad/christmas-backup.
CHECKS: cd ${MOD} && claude plugin validate . && npx -y -p typescript@5.6.3 tsc -p . --noEmit (or the tsc the types header names) && claude plugin test . (run the tests twice; one earlier run had a single flaky failure).`

const TERMINAL = `${PROV}

YOUR PART: the TERMINAL band only. Edit hooks/register.tsx (only the AbovePrompt scene, its helpers and consts) and hooks/register.test.tsx. Do NOT touch nightScene/flakeLayer/the Backdrop hook (another agent moves the desktop scene into a new file at the same time; leave those lines exactly as they are so the merge is clean).
Make it richer, while staying readable and calm (it redraws every 0.75 s):
1. Chimney smoke: a real rising, drifting smoke trail from the hut chimney through the sky row and any rows above (and a smaller one from a second, distant cottage if you add one), puffs that thin out and fade (dim, lighter glyphs like ∘ ° ˚ · ⁘), drifting with a gentle wind, varying each step.
2. Santa more detailed: keep the emoji team but add detail around it: a red-nosed lead reindeer glint, reins between team and sleigh, a gift sack, a twinkling trail; when he lands, a short visible delivery (e.g. he leans to the chimney, gifts go down, the smoke puffs a burst). Fit in the existing round timing or adjust it carefully.
3. The sledder: more lively: a pause at the top, speed on the slope with a snow spray (e.g. ∴ ⁖ ˙) behind, a little jump or bump, sometimes a tumble at the bottom with a snow puff, then pulling the sled back up. Keep it inside the hill area.
4. Snow more detailed: several flake glyphs (·  ˙ ∗ ❄ ❅ ❆), near/far layers (bright vs dim, different speeds), a slight wind slant, snow caps on the trees and the hut roof, and an occasional sparkle on the lying snow. Still: harder snow as the context window fills.
5. From the reference image, where the band has rows to spare (add new rows only when maxRows allows it, highest-priority first, never breaking small bands): a jagged mountain ridge with snowy peaks far behind (dim, cool blue-grey) at the top of the scene under the garland; a frozen pond with a stone arch bridge (stone grey arch glyphs like ╭─╮ ▀▄) and a child pulling a sled across the ice with a dog; a street lamp or two with a warm glow; distant village lights twinkling. Pick what fits; a crowded band is worse than a calm one.
Write tests for the new parts in the existing style (find/text asserts, rows fill the band exactly at any step for the new row counts too). Also write a small render script or test helper that prints the band as plain text for maxRows 4, 6, 8 at 80, 120 and 160 columns for a few ticks into ${SP}/terminal-renders.txt so reviewers can see it (claude-code/testing mount + ui text; if impossible, explain).
Return: what you built (short list), any test you changed and why, check outputs verbatim (pass/fail lines).`

const DESKTOP = `${PROV}

YOUR PART: the DESKTOP/MOBILE backdrop only. Create a NEW file ${MOD}/hooks/night-scene.ts that exports \`nightScene(full: number): string\` (same contract as the current one in register.tsx, which you must read for the starting point: stars, moon, hills, decorated tree, snowman, cabin with smoke, snow depth by context fill, flake layers, the CSS keyframes). Do NOT edit register.tsx (another agent edits it now; the integrator will switch the import).
Rebuild the scene inspired by the reference image, much more detailed but tasteful, in the same night palette (cool blue-greys, warm yellow windows and lamps):
- layered jagged mountains with snow-lit ridges and shaded faces, a moon with halo and soft moonlight;
- rolling snow hills with many small dark pines casting long shadows, a few far chalets with lit windows;
- the village: 2-3 chalet houses + the existing cabin, warm lit windows, the decorated tree, snowman, fences, street lamps with warm glow pools;
- LONG wavy smoke trails rising and drifting from every chimney (animated slowly: a path that sways/rises and fades; resting look = a still trail);
- a stone arch bridge with snow-capped pillars over a frozen pond with moonlight reflection on the ice; a child pulling a sled across the ice and a small dog; a couple under a lamp; a bare snowy tree in the foreground;
- Santa: a detailed sleigh with reindeer (SVG shapes, not emoji), crossing the sky slowly now and then (long animation, mostly off-screen), with a faint trail;
- snow: 3+ parallax layers with different sizes, speeds and a slight wind drift, plus flakes of varied shapes; the lying snow keeps rising with the context fill as today.
Keep the SVG valid and reasonably small (aim < 60 KB), deterministic (seeded random, no Date/Math.random at runtime), only CSS animations, prefers-reduced-motion: stop animations (@media (prefers-reduced-motion: reduce)).
Render it to PNG to check how it looks: write ${SP}/night-scene.svg (for full 20 and 80) by running the function (node/bun can import a .ts? use 'npx -y tsx' or 'bun' if present; else a quick copy as .mjs), then convert with rsvg-convert, inkscape, or 'npx -y @resvg/resvg-js-cli' if available; LOOK at the PNG with the Read tool and iterate until it looks good. Save the final PNGs to ${SP}/night-scene-20.png and -80.png.
Return: what is in the scene, file size, how you rendered and checked it.`

phase('Build')
const [term, desk] = await parallel([
  () => agent(TERMINAL, { label: 'terminal-band', phase: 'Build' }),
  () => agent(DESKTOP, { label: 'desktop-backdrop', phase: 'Build' }),
])

phase('Integrate')
const integ = await agent(`${PROV}

Two agents just worked in parallel. Terminal band report: ${term}
Desktop backdrop report: ${desk}
YOUR PART: integrate. In ${MOD}/hooks/register.tsx import { nightScene } from './night-scene' (check how make-colors.js is imported and what the mod loader accepts for a .ts sibling; verify with claude plugin validate), delete the old nightScene/flakeLayer/seeded/n1 there if now unused, keep the Backdrop hook and its alt text accurate to the new scene. Update the backdrop test if it asserted old details. Run all CHECKS (tests twice) and fix what is broken. Also update plugin.json description only if it no longer describes the mod. Return the check outputs verbatim and the final file list with line counts.`, { label: 'integrate', phase: 'Integrate' })

phase('Review')
const REVIEW = { type: 'object', properties: { verdict: { type: 'string', enum: ['approve', 'changes'] }, issues: { type: 'array', items: { type: 'string' } }, praise: { type: 'array', items: { type: 'string' } } }, required: ['verdict', 'issues'] }
const reviews = (await parallel([
  () => agent(`${PROV}\n\nIntegration report: ${integ}\nReview the TERMINAL band as a picky pixel artist and a careful engineer: read ${SP}/terminal-renders.txt (regenerate it if stale) and the code. Is it readable and calm, are rows exactly the band width, do glyphs line up (no half emoji, no overlaps with Santa/children/hut), do the smoke, Santa, sledder and snow do what the user asked, is the band still fine at maxRows 2-4 and 60 columns, is the code simple? Run the tests. READ-ONLY: do not edit. List concrete issues (file:line + fix).`, { label: 'review-terminal', phase: 'Review', schema: REVIEW }),
  () => agent(`${PROV}\n\nIntegration report: ${integ}\nReview the DESKTOP backdrop: look at ${SP}/night-scene-20.png and -80.png (re-render from the current hooks/night-scene.ts first, same method as the report), compare with the reference description. Is it beautiful, coherent in perspective and scale, readable behind text, are smoke trails, bridge, pond, lamps, Santa and snow good, reduced-motion handled, SVG valid and small? READ-ONLY. List concrete issues (element + fix).`, { label: 'review-desktop', phase: 'Review', schema: REVIEW }),
])).filter(Boolean)

phase('Polish')
const issues = reviews.flatMap(r => r.issues || [])
const polish = issues.length ? await agent(`${PROV}\n\nReviewers found: ${JSON.stringify(reviews)}\nFix every issue that is real and in scope (terminal band in register.tsx, desktop scene in night-scene.ts, tests). Re-render both previews (${SP}/terminal-renders.txt, ${SP}/night-scene-*.png) and look at them. Run all CHECKS (tests twice). Then write ${SP}/SUMMARY.md: what changed (terminal / desktop), a short list of further ideas you did not build, and the check outputs. Return that summary.`, { label: 'polish', phase: 'Polish' }) : null
return { term, desk, integ, reviews, polish }