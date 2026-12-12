import { atom, read, update } from 'claude-code'
import type { EngineInterface, Register, RenderChildren, Timer } from 'claude-code'

import { OTHER_SKINS, readClaim, SKIN, writeClaim } from './claim'
import type { Cycle } from './cycle'
import { CYCLE, cyclePath, parseCycle } from './cycle'
import { dimHex, dimSvg, KEEP_BG, KEEP_FG } from './dim'
import { BACKDROP_SCENE, LOOK } from './look'
import { sceneAt } from './schedule'
import { isSceneId, SCENE_IDS, SCENES, sceneById } from './scenes/registry'
import type { Cell } from './scenes/types'
import { asStats, fetchStats, statsText } from './stats'
import { statusText } from './status'
import { STEP_TICKS, viennaTime } from './time'

// The skin the session's claim file names (cached; SKINS.md Rule 4).
const claim = atom({ plugin: 'bewegte-schule', key: 'claim' } as const, null)
const tick = atom({ plugin: 'bewegte-schule', key: 'tick' } as const, 0)
const shown = atom({ plugin: 'bewegte-schule', key: 'shown' } as const, '')
const percent = atom({ plugin: 'bewegte-schule', key: 'percent' } as const, 0)
const phase = atom({ plugin: 'bewegte-schule', key: 'phase' } as const, 0)
const pin = atom({ plugin: 'bewegte-schule', key: 'pin' } as const, '')
const celebrateUntil = atom({ plugin: 'bewegte-schule', key: 'celebrateUntil' } as const, 0)
const stats = atom({ plugin: 'bewegte-schule', key: 'stats' } as const, null)

// The scene clock: +1 every 1.5 s (slowed down so the band is calmer); the scene choice is checked
// every STEP_TICKS ticks, so `step` still moves every 3 s.
const TICK_MS = 1500
// The claim file is read at least this often.
const CLAIM_MS = 30_000
// The look is set again this often while holding the claim, in case another skin replaced it.
const THEME_MS = 10 * 60_000
// How long the Verleihung shows after a stats run found more submissions.
const CELEBRATE_MS = 3 * 60_000
const STORE_STATS = 'stats'

const HELP =
  '/gs-skin ohne Argument schaltet ein und aus. /gs-skin on|off|next|list|preview <szene>|stats|status: an, aus, nächste Szene, alle Szenen, eine Szene zeigen, ' +
  'Einreichungen abrufen, Zustand.'

// Module values start over on a reload; session.start fills them again.
let cycle: Cycle = CYCLE
let tickClock: Timer | undefined
let claimClock: Timer | undefined
let ticks = 0
let isCollapsed = false
let themeSetAt = 0
// Whether our status line may be on screen; true at start so the first check clears it once.
let isStatusShown = true

const nowOrNull = async ($: EngineInterface): Promise<number | null> => {
  try {
    return await $.clock.now()
  } catch {
    return null
  }
}

const holds = async ($: EngineInterface): Promise<boolean> => (await read($, claim)) === SKIN

const loadCycle = async ($: EngineInterface): Promise<void> => {
  try {
    cycle = parseCycle(await $.fs.read(cyclePath((await $.env.get('HOME')) ?? '')))
  } catch {
    cycle = CYCLE
  }
}

const readFill = async ($: EngineInterface): Promise<void> => {
  const full = await $.session.usage().then(
    usage => usage.context.percent ?? 0,
    () => 0,
  )

  await update($, percent, () => full)
}

// The scene due now: the Verleihung after new submissions, else a pinned scene, else the schedule.
const refreshScene = async ($: EngineInterface): Promise<void> => {
  const now = await nowOrNull($)

  if (now === null) {
    return
  }
  const pinned = await read($, pin)
  const id = (await read($, celebrateUntil)) > now ? 'verleihung' : isSceneId(pinned) ? pinned : sceneAt(viennaTime(now))

  await update($, shown, old => (old === id ? old : id))
}

const refreshStatus = async ($: EngineInterface): Promise<void> => {
  const now = await nowOrNull($)

  if (now !== null && (await holds($))) {
    $.ui.status(statusText(cycle, now, await read($, stats)))
    isStatusShown = true
  }
}

const clearStatus = ($: EngineInterface): void => {
  if (isStatusShown) {
    $.ui.status(undefined)
    isStatusShown = false
  }
}

const applyTheme = async ($: EngineInterface): Promise<void> => {
  themeSetAt = (await nowOrNull($)) ?? 0
  try {
    await $.theme.set(LOOK)
  } catch (error) {
    $.ui.log(`bewegte-schule: das Desktop-Design wurde nicht gesetzt: ${String(error)}`)
  }
}

const startTick = ($: EngineInterface): void => {
  tickClock ??= $.clock.every(TICK_MS, async () => {
    ticks += 1
    if (!isCollapsed) {
      await update($, tick, n => n + 1)
    }
    if (ticks % STEP_TICKS === 0) {
      await refreshScene($)
    }
  })
}

const stopTick = (): void => {
  tickClock?.cancel()
  tickClock = undefined
}

// Reads the claim file and follows it: draw while it names us, else yield.
const refreshClaim = async ($: EngineInterface): Promise<void> => {
  const skin = await readClaim($)

  await update($, claim, old => (old === skin ? old : skin))
  if (skin === SKIN) {
    startTick($)
    const now = await nowOrNull($)
    if (now !== null && now - themeSetAt >= THEME_MS) {
      await applyTheme($)
    }
    await refreshScene($)
    await refreshStatus($)
  } else {
    stopTick()
    clearStatus($)
  }
}

const startClaimClock = ($: EngineInterface): void => {
  claimClock ??= $.clock.every(CLAIM_MS, () => refreshClaim($))
}

// Turns the skin on: claim, look, then drawing (SKINS.md Rule 3).
const turnOn = async ($: EngineInterface): Promise<void> => {
  await writeClaim($, SKIN, (await nowOrNull($)) ?? 0)
  await update($, claim, () => SKIN)
  await applyTheme($)
  startTick($)
  await readFill($)
  await refreshScene($)
  await refreshStatus($)
}

// Turns the skin off, only if it holds the claim; the one place the look is cleared.
const turnOff = async ($: EngineInterface): Promise<string> => {
  const skin = await readClaim($)

  if (skin !== SKIN) {
    await update($, claim, () => skin)

    return skin === null ? 'Der Gütesiegel-Skin ist in dieser Sitzung nicht aktiv.' : `Der Gütesiegel-Skin ist nicht aktiv; diese Sitzung zeigt „${skin}“.`
  }
  await writeClaim($, null, (await nowOrNull($)) ?? 0)
  await update($, claim, () => null)
  await update($, pin, () => '')
  stopTick()
  await $.theme.clear().catch(() => undefined)
  clearStatus($)

  return 'Gütesiegel-Skin aus.'
}

const listText = async ($: EngineInterface): Promise<string> => {
  const current = await read($, shown)
  const lines = SCENES.map(scene => `${scene.id === current ? '▸' : ' '} ${scene.id}: ${scene.title}`)

  return ['Szenen (Schultag nach Uhrzeit, Wochenende und Ferien im 30-Minuten-Wechsel):', ...lines].join('\n')
}

const statusAnswer = async ($: EngineInterface): Promise<string> => {
  const skin = await readClaim($)
  await update($, claim, old => (old === skin ? old : skin))
  const now = (await nowOrNull($)) ?? Date.now()
  const last = await read($, stats)
  const state = skin === SKIN ? 'aktiv' : skin === null ? 'aus (kein Skin gewählt)' : `aus (diese Sitzung zeigt „${skin}“)`

  return [
    `Gütesiegel-Skin: ${state}`,
    `Szene: ${sceneById(await read($, shown)).title}`,
    statusText(cycle, now, last),
    ...(last === null ? ['Noch keine Statistik abgerufen: /gs-skin stats'] : []),
  ].join('\n')
}

// /gs-skin stats: the one place the API is called.
const runStats = async ($: EngineInterface): Promise<string> => {
  const now = await $.clock.now()
  const result = await fetchStats($, cycle, now)

  if ('error' in result) {
    return result.error
  }
  const previous = (await read($, stats)) ?? asStats(await $.store.get(STORE_STATS).catch(() => undefined))
  const gained = previous === null ? 0 : result.stats.current - previous.current

  await update($, stats, () => result.stats)
  await $.store.set(STORE_STATS, result.stats)
  if (gained > 0) {
    await update($, celebrateUntil, () => now + CELEBRATE_MS)
  }
  await refreshScene($)
  await refreshStatus($)

  return gained > 0 ? `${statsText(result.stats, cycle)}\n+${gained} neue Einreichungen seit dem letzten Abruf: Verleihung!` : statsText(result.stats, cycle)
}

const runCommand = async ($: EngineInterface, args: string): Promise<string> => {
  const [word = '', ...rest] = args.trim().toLowerCase().split(/\s+/)

  await loadCycle($)
  switch (word) {
    case '':
      // The bare command toggles: off while this skin holds the claim, else on.
      if ((await readClaim($)) === SKIN) {
        return await turnOff($)
      }
      await update($, pin, () => '')
      await turnOn($)

      return `Gütesiegel-Skin an: ${sceneById(await read($, shown)).title}. /gs-skin schaltet ihn wieder aus.`
    case 'on':
      await update($, pin, () => '')
      await turnOn($)

      return `Gütesiegel-Skin an: ${sceneById(await read($, shown)).title}. /gs-skin off schaltet ihn aus.`
    case 'off':
      return await turnOff($)
    case 'next': {
      const current = SCENE_IDS.indexOf(sceneById(await read($, shown)).id)
      const id = SCENE_IDS[(current + 1) % SCENE_IDS.length] as string

      await update($, celebrateUntil, () => 0)
      await update($, pin, () => id)
      await turnOn($)

      return `Jetzt: ${sceneById(id).title}. /gs-skin on kehrt zum Stundenplan zurück.`
    }
    case 'list':
      await refreshScene($)

      return await listText($)
    case 'preview': {
      const id = rest[0] ?? ''

      if (!isSceneId(id)) {
        return `Keine Szene „${id}“. Szenen: ${SCENE_IDS.join(', ')}`
      }
      await update($, celebrateUntil, () => 0)
      await update($, pin, () => id)
      await turnOn($)

      return `Vorschau: ${sceneById(id).title}. /gs-skin on kehrt zum Stundenplan zurück.`
    }
    case 'stats':
      return await runStats($)
    case 'status':
      return `${await statusAnswer($)}\n${HELP}`
    default:
      return `Unbekannt: „${word}“. ${HELP}`
  }
}

export const register: Register = on => {
  on('session.start', async ($, e, next) => {
    await $.command.register({
      name: 'gs-skin',
      description: 'Gütesiegel „Bewegte Schule“: ohne Argument ein/aus; Szenen, Zyklus-Countdown und Statistik (on, off, next, list, preview, stats, status)',
      argumentHint: '[on|off|next|list|preview <szene>|stats|status]',
      immediate: true,
    })
    // Read the claim only: never clear it or the look here (SKINS.md Rule 3).
    await loadCycle($)
    const kept = asStats(await $.store.get(STORE_STATS).catch(() => undefined))
    if (kept !== null) {
      await update($, stats, old => old ?? kept)
    }
    await refreshClaim($)
    if (await holds($)) {
      await readFill($)
    }
    startClaimClock($)

    return next(e)
  })

  // Every slash command reads the claim again (SKINS.md Rule 4).
  on('command.run', async ($, e, next) => {
    await refreshClaim($).catch(() => undefined)

    return next(e)
  }).catch(($, e, next) => next(e))

  on('command.run', { command: 'gs-skin' }, async ($, e) => ({
    text: await runCommand($, e.args),
    isTextDisplayOnly: true,
  }))

  on('prompt.submit', async ($, e, next) => {
    await update($, phase, n => n + 1)

    return next(e)
  }).catch(($, e, next) => next(e))

  on('turn.complete', async ($, e, next) => {
    await update($, phase, n => n + 1)
    if (await holds($)) {
      await readFill($)
    }

    return next(e)
  })

  // Desktop and mobile: the current scene behind the chat, while we hold the claim.
  on('ui.render', { component: 'Backdrop' }, async ($, e, next) => {
    if ((e.surface !== 'desktop' && e.surface !== 'mobile') || e.props.scene !== BACKDROP_SCENE || !(await holds($))) {
      return next(e)
    }
    const { Svg } = $.ui.resolve(e)
    const scene = sceneById(await read($, shown))
    const now = await nowOrNull($)
    const svg = scene.backdrop({ fill: await read($, percent), local: now === null ? null : viennaTime(now) })

    return <Svg source={dimSvg(svg)} alt={scene.alt} isInteractive />
  })

  // Another plugin set its look while this skin holds the claim: set ours again (SKINS.md Rule 4).
  on('theme.set', async ($, e, next) => {
    const result = await next(e)
    if (next.origin.plugin !== SKIN && (await holds($))) {
      await applyTheme($)
    }

    return result
  })

  // Hide the other skins' rows while this skin holds the claim (SKINS.md Rule 4).
  on('ui.render', { component: 'AbovePromptList' }, async ($, e, next) => {
    if (!(await holds($))) {
      return next(e)
    }

    return next({ ...e, props: { ...e.props, rows: e.props.rows.filter(row => !OTHER_SKINS.includes(row.plugin)) } })
  })

  // The scene in the band above the prompt.
  on('ui.render', { component: 'AbovePrompt' }, async ($, e, next) => {
    if (e.surface !== 'terminal') {
      return next(e)
    }
    isCollapsed = e.props.isCollapsed
    if (e.props.hasSurvey || e.props.maxRows < 1 || !(await holds($))) {
      return next(e)
    }
    const { Box, Text } = $.ui.resolve(e)
    const at = await read($, tick)
    const scene = sceneById(await read($, shown))
    const now = await nowOrNull($)
    const rows = scene.band({
      columns: Math.min(e.props.bodyColumns, 160),
      maxRows: e.props.maxRows,
      tick: at,
      step: Math.floor(at / STEP_TICKS),
      phase: await read($, phase),
      fill: await read($, percent),
      local: now === null ? null : viennaTime(now),
    })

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
          <Text color={dimHex(first.color, KEEP_FG)} backgroundColor={dimHex(first.bg, KEEP_BG)} dimColor={first.dim} weight={first.bold ? 'bold' : undefined}>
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
}
