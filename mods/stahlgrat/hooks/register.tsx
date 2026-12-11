import { atom, read, update } from 'claude-code'
import type { EngineInterface, Register, RenderChildren, Timer } from 'claude-code'

import { claimPath, claimText, OTHER_SKINS, parseClaim, SKIN } from './claim'
import { LOOK, LOOK_PROBLEM } from './look'
import { parsePreview, previewText } from './preview'
import { quietBackdrop, quietBand } from './quiet'
import { sceneById, SCENES } from './scenes'
import { burstOf, intensityOf, MOOD } from './scenes/scene'
import type { Cell } from './scenes/types'
import { isNight, isNightScene, NIGHT_FROM, NIGHT_TO, pickScene, SLOT_MS, viennaTime } from './time'

// Whether this session's claim file names stahlgrat (cached).
const isOn = atom({ plugin: 'stahlgrat', key: 'isOn' } as const, false)
// The scene clock: +1 every 0.75 s while on. A write redraws the band.
const tick = atom({ plugin: 'stahlgrat', key: 'tick' } as const, 0)
// +1 on each finished turn.
const phase = atom({ plugin: 'stahlgrat', key: 'phase' } as const, 0)
// The tick of the last finished turn, for the short burst; -1 for none yet.
const burstTick = atom({ plugin: 'stahlgrat', key: 'burstTick' } as const, -1)
// How full the context window is, 0 to 100.
const percent = atom({ plugin: 'stahlgrat', key: 'percent' } as const, 0)
// /stahlgrat next moves the rotation on by this many scenes.
const skip = atom({ plugin: 'stahlgrat', key: 'skip' } as const, 0)
// The scene shown now; a change redraws the desktop backdrop.
const shown = atom({ plugin: 'stahlgrat', key: 'shown' } as const, '')

const TICK_MS = 750
const STEP_TICKS = 4
// Read the claim again every 30 s (SKINS.md Rule 4).
const CLAIM_TICKS = 40

const HELP =
  '/stahlgrat alone turns the STAHLGRAT skin on or off for this session. /stahlgrat [next|list|preview <scene> [0-3]]: ' +
  'show the next scene, list the scenes, or print a few frames of one scene at an intensity (on and off also work).'

// The time now, or null where nothing answers the clock.
const nowOrNull = async ($: EngineInterface): Promise<number | null> => {
  try {
    return await $.clock.now()
  } catch {
    return null
  }
}

const pathOf = async ($: EngineInterface): Promise<string> => claimPath((await $.env.get('HOME')) ?? '', await $.session.id())

// The skin this session's claim names; null without a file or with a broken one.
const readClaim = async ($: EngineInterface): Promise<string | null> => {
  try {
    return parseClaim(await $.fs.read(await pathOf($)))?.skin ?? null
  } catch {
    return null
  }
}

const writeClaim = async ($: EngineInterface, skin: string | null): Promise<void> => {
  await $.fs.write(await pathOf($), claimText(skin, (await nowOrNull($)) ?? Date.now()))
}

// Reads how full the context window is into `percent`.
const readFill = async ($: EngineInterface): Promise<void> => {
  const full = await $.session.usage().then(
    usage => usage.context.percent ?? 0,
    () => 0,
  )

  await update($, percent, () => full)
}

// Whether it was night (quiet) when the scene was last picked; the clock reads it.
let isQuietNow = false

// Points `shown` at the scene the rotation picks now.
const refreshScene = async ($: EngineInterface): Promise<void> => {
  const now = await nowOrNull($)

  if (now === null || SCENES.length === 0) {
    return
  }
  isQuietNow = isNight(viennaTime(now))
  const id = (pickScene(SCENES, now, await read($, skip)) ?? SCENES[0])?.id ?? ''

  await update($, shown, old => (old === id ? old : id))
}

// The status line text set last, so it is only set again when it changes.
let lastStatus = ''

const refreshStatus = async ($: EngineInterface): Promise<void> => {
  const text = `STAHLGRAT · ${sceneById(await read($, shown)).title} · ${MOOD[intensityOf(await read($, percent))]}`

  if (text !== lastStatus) {
    lastStatus = text
    $.ui.status(text)
  }
}

// Set when the desktop shows another plugin's backdrop while we hold the claim.
let isReplaced = false

const applyTheme = async ($: EngineInterface): Promise<void> => {
  isReplaced = false
  if (LOOK_PROBLEM !== undefined) {
    $.ui.log(`stahlgrat: ${LOOK_PROBLEM}`)
  }
  try {
    await $.theme.set(LOOK)
  } catch (error) {
    $.ui.log(`stahlgrat: the desktop look was not set: ${String(error)}`)
  }
}

// The running clock while on. A reload drops it with the module; session.start starts it again.
let clock: Timer | undefined
let ticks = 0

const startClock = ($: EngineInterface): void => {
  clock ??= $.clock.every(TICK_MS, async () => {
    ticks += 1
    // At night the scene moves at half speed.
    if (ticks % 2 === 0 || !isQuietNow) {
      await update($, tick, n => n + 1)
    }
    if (ticks % STEP_TICKS === 0) {
      await refreshScene($)
      await refreshStatus($)
    }
    if (ticks % CLAIM_TICKS === 0) {
      await checkClaim($)
      if (isReplaced && (await read($, isOn))) {
        await applyTheme($)
      }
    }
  })
}

const stopClock = (): void => {
  clock?.cancel()
  clock = undefined
}

// Draws: clock, fill, scene, look and status line.
const show = async ($: EngineInterface): Promise<void> => {
  await update($, isOn, () => true)
  startClock($)
  await readFill($)
  await refreshScene($)
  await applyTheme($)
  await refreshStatus($)
}

// Goes quiet: no row, no clock, no status text. The theme stays for whoever set it.
const goQuiet = async ($: EngineInterface): Promise<void> => {
  await update($, isOn, () => false)
  stopClock()
  lastStatus = ''
  $.ui.status(undefined)
}

// Follows the claim: draws when it names stahlgrat, goes quiet otherwise.
const checkClaim = async ($: EngineInterface): Promise<void> => {
  const holds = (await readClaim($)) === SKIN

  if (holds && !(await read($, isOn))) {
    await show($)
  } else if (!holds && (await read($, isOn))) {
    await goQuiet($)
  }
}

const turnOn = async ($: EngineInterface): Promise<string> => {
  await writeClaim($, SKIN)
  await show($)

  return `STAHLGRAT on for this session: ${sceneById(await read($, shown)).title}. /stahlgrat again turns it off.`
}

const turnOff = async ($: EngineInterface): Promise<string> => {
  if ((await readClaim($)) === SKIN) {
    await writeClaim($, null)
  }
  await goQuiet($)
  // The person asked for it off: the one time the theme is cleared.
  await $.theme.clear().catch(() => undefined)

  return 'STAHLGRAT off. /stahlgrat turns it on again.'
}

const listText = async ($: EngineInterface): Promise<string> => {
  const current = (await read($, isOn)) ? await read($, shown) : ''
  const hours = `${String(NIGHT_FROM).padStart(2, '0')}:00-${String(NIGHT_TO).padStart(2, '0')}:00`
  const lines = SCENES.map(
    scene => `${scene.id === current ? '▸' : ' '} ${scene.id}: ${scene.title}. ${scene.line}${isNightScene(scene) ? ` (night only, ${hours})` : ''}`,
  )

  return [`STAHLGRAT scenes, each for ${SLOT_MS / 60_000} minutes. From ${hours} only the night raids show:`, ...lines].join('\n')
}

const runCommand = async ($: EngineInterface, args: string): Promise<string> => {
  const wanted = args.trim()
  const word = wanted.split(/\s+/)[0]?.toLowerCase() ?? ''

  // Rule 4: read the claim on every command.
  await checkClaim($)

  if (word === 'preview') {
    const parsed = parsePreview(wanted.slice('preview'.length), id => SCENES.some(scene => scene.id === id))

    return 'error' in parsed ? parsed.error : previewText(sceneById(parsed.id), parsed.intensity)
  }
  if (word === 'list') {
    return await listText($)
  }
  if (word === 'next') {
    await update($, skip, n => n + 1)
    if (!(await read($, isOn))) {
      return 'STAHLGRAT is off in this session; /stahlgrat shows it.'
    }
    await refreshScene($)
    await refreshStatus($)

    return `Now showing ${sceneById(await read($, shown)).title}.`
  }
  if (word === 'on') {
    return await turnOn($)
  }
  if (word === 'off') {
    return await turnOff($)
  }
  if (word === '') {
    return (await read($, isOn)) ? await turnOff($) : await turnOn($)
  }

  return `Unknown: "${wanted}". ${HELP}`
}

export const register: Register = on => {
  on('session.start', async ($, e, next) => {
    await $.command.register({
      name: 'stahlgrat',
      description: 'STAHLGRAT war scenes above the prompt: /stahlgrat alone toggles on/off; also next, list, preview',
      argumentHint: '[next|list|preview <scene> [0-3]] (none = on/off)',
      immediate: true,
    })
    // Rule 3: only read the claim here, never write it.
    if ((await readClaim($)) === SKIN) {
      await show($)
    } else {
      await goQuiet($)
    }

    return next(e)
  })

  on('command.run', { command: 'stahlgrat' }, async ($, e) => ({
    text: await runCommand($, e.args),
    isTextDisplayOnly: true,
  }))

  // Each finished turn: a short burst in the scene, and the mood follows the context.
  on('turn.complete', async ($, e, next) => {
    if (await read($, isOn)) {
      const at = await read($, tick)

      await update($, phase, n => n + 1)
      await update($, burstTick, () => at)
      await readFill($)
      await refreshStatus($)
    }

    return next(e)
  })

  on('ui.render', { component: 'AbovePrompt' }, async ($, e, next) => {
    if (e.surface !== 'terminal' || e.props.hasSurvey || e.props.maxRows < 1 || !(await read($, isOn))) {
      return next(e)
    }
    const { Box, Text } = $.ui.resolve(e)
    const at = await read($, tick)
    const full = await read($, percent)
    const now = await nowOrNull($)
    const scene = sceneById(await read($, shown))
    const local = now === null ? null : viennaTime(now)
    const drawn = scene.band({
      columns: Math.min(e.props.bodyColumns, 160),
      maxRows: e.props.maxRows,
      tick: at,
      step: Math.floor(at / STEP_TICKS),
      phase: await read($, phase),
      fill: full,
      local,
      intensity: intensityOf(full),
      burst: burstOf(at, await read($, burstTick)),
    })
    // Dimmer at night.
    const rows = drawn !== null && local !== null && isNight(local) ? quietBand(drawn) : drawn

    // Too narrow for the scene: leave the band alone rather than overflow it.
    if (rows === null || rows.length === 0) {
      return next(e)
    }
    // Neighbouring cells of one look become one Text, so a row stays small.
    const draw = (key: string, cells: Cell[]) => {
      const runs: RenderChildren[] = []
      let i = 0

      while (i < cells.length) {
        const first = cells[i] as Cell
        let text = ''

        while (i < cells.length) {
          const cell = cells[i] as Cell

          if (cell.color !== first.color || cell.bg !== first.bg || cell.dim !== first.dim || cell.bold !== first.bold) {
            break
          }
          text += cell.ch
          i += 1
        }
        runs.push(
          <Text color={first.color} backgroundColor={first.bg} dimColor={first.dim} weight={first.bold ? 'bold' : undefined}>
            {text}
          </Text>,
        )
      }

      return (
        <Box key={key} flexDirection="row">
          {runs}
        </Box>
      )
    }

    return <Box flexDirection="column">{rows.slice(0, e.props.maxRows).map(row => draw(row.key, row.cells))}</Box>
  })

  // While we hold the claim, other skins' rows stay out of the band (SKINS.md Rule 4).
  on('ui.render', { component: 'AbovePromptList' }, async ($, e, next) => {
    if (!(await read($, isOn))) {
      return next(e)
    }

    return next({ ...e, props: { ...e.props, rows: e.props.rows.filter(row => !OTHER_SKINS.includes(row.plugin)) } })
  })

  // The desktop and mobile apps draw the scene behind the conversation.
  on('ui.render', { component: 'Backdrop' }, async ($, e, next) => {
    if ((e.surface !== 'desktop' && e.surface !== 'mobile') || !(await read($, isOn))) {
      return next(e)
    }
    if (e.props.plugin !== SKIN) {
      // Someone else's backdrop while we hold the claim: the clock sets ours again.
      isReplaced = true

      return next(e)
    }
    const { Svg } = $.ui.resolve(e)
    const scene = sceneById(await read($, shown))
    const full = await read($, percent)
    const now = await nowOrNull($)
    const local = now === null ? null : viennaTime(now)
    const own = scene.backdrop({ fill: full, local, intensity: intensityOf(full) })
    const svg = local !== null && isNight(local) ? quietBackdrop(own) : own

    return <Svg source={svg} alt={scene.alt} isInteractive />
  })
}
