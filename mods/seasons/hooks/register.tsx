import { atom, read, update } from 'claude-code'
import type { EngineInterface, Register, RenderChildren, ThemeSetArgs, Timer } from 'claude-code'

import { galleryText, parsePreview, PREVIEW_WEATHERS, previewReport, weatherText } from './commands'
import { countdown, nextChoice, rotationAt, sceneAt, scenesOf, seasonOf, SLOT_MS, viennaTime } from './calendar'
import type { Context } from './calendar'
import { eventAt, eventsPath, parseEvents } from './events'
import { fxOf, INDOOR, skyOf, weatherBackdrop, weatherBand } from './fx'
import { lookOf, paletteOf } from './palette'
import type { Palette } from './palette'
import type { Report } from './report'
import { activeWarning, asReport, reportOf, statusSegments, weatherCard, withCard } from './report'
import { SCENES, sceneById } from './scenes/registry'
import type { Cell } from './scenes/types'
import { getWeather, weatherIo } from './weather'
import { dayPartAt, isQuiet, parseQuiet, quietBackdrop, quietBand, sceneClock, skyBackdrop, skyBand, skyTimeAt } from './skytime'
import type { QuietHours, SkyTime } from './skytime'

// How far the lights have chased along the wire. A write redraws the band.
const phase = atom({ plugin: 'seasons', key: 'phase' } as const, 0)
// The scene's own clock. Santa, the snowball, the singers and the dog move by
// it; the rest of the scene takes a step every STEP_TICKS ticks.
const tick = atom({ plugin: 'seasons', key: 'tick' } as const, 0)
// Off until /seasons turns it on, for this session only.
const isOn = atom({ plugin: 'seasons', key: 'isOn' } as const, false)
// How full the context window is, 0 to 100, read after each turn.
const percent = atom({ plugin: 'seasons', key: 'percent' } as const, 0)
// The scene shown now, by id. '' is the village.
const shown = atom({ plugin: 'seasons', key: 'shown' } as const, '')
// /seasons next moves the rotation on by this many scenes.
const skip = atom({ plugin: 'seasons', key: 'skip' } as const, 0)
// A scene /seasons <id> pinned, and the half hour it holds for.
const pin = atom({ plugin: 'seasons', key: 'pin' } as const, '')
const pinSlot = atom({ plugin: 'seasons', key: 'pinSlot' } as const, 0)
// The weather the snow, rain and frost follow; null without data.
const sky = atom({ plugin: 'seasons', key: 'sky' } as const, null)
// When the frost came on (clock ms), so it creeps in once; null when warm.
const frostSince = atom({ plugin: 'seasons', key: 'frostSince' } as const, null)
// The real sky now in short (day part, quiet hours, holiday, moon, the scene's
// hour), so the desktop redraws when one of them changes.
const skyKey = atom({ plugin: 'seasons', key: 'skyKey' } as const, '')
// Your event days from $HOME/.claude/state/seasons/events.json.
const events = atom({ plugin: 'seasons', key: 'events' } as const, [])
// The weather for the status line and the desktop card; null without data.
const report = atom({ plugin: 'seasons', key: 'report' } as const, null)
// A weather /seasons preview forces, and the half hour it holds for.
const preview = atom({ plugin: 'seasons', key: 'preview' } as const, null)

// Santa glides a cell every 0.75 s. Smoke, fire and baubles take a step
// every 3 s.
const TICK_MS = 750
const STEP_TICKS = 4
// The weather is read again every 5 minutes; the weather layer itself
// fetches at most every 15 minutes and serves its cache in between.
const SKY_TICKS = 400

// The desktop and mobile apps' half: a Christmas night, with the accent of
// the season and the day part. The terminal draws none of it; there the band
// above the prompt is the whole scene.
const lookAt = (now: number | null): { key: string; look: ThemeSetArgs } => {
  const season = now === null ? 'advent' : seasonOf(viennaTime(now))
  const part = now === null ? 'night' : dayPartAt(now)

  return {
    key: `${season}|${part}`,
    look: {
      colors: lookOf(season, part).colors,
      // Panels frosted in the night's own blue, so the words stay easy to read.
      backdrop: { scene: 'christmas-night', glass: { blur: 14, tint: '#121831', opacity: 0.72 } },
    },
  }
}

// The season and day part of the look set last, so the clock sets it again
// only when one of them changes.
let lookKey = ''

// Sets the look, and says nothing where a surface has no use for it.
const showNight = async ($: EngineInterface): Promise<void> => {
  const { key, look } = lookAt(await nowOrNull($))

  lookKey = key
  try {
    await $.theme.set(look)
  } catch (error) {
    $.ui.log(`seasons: the desktop look was not set: ${String(error)}`)
  }
}

// Sets the look again when the season or the day part has moved on.
const refreshLook = async ($: EngineInterface): Promise<void> => {
  if (lookAt(await nowOrNull($)).key !== lookKey) {
    await showNight($)
  }
}

// The accent colours for what the mod draws now.
const paletteNow = (now: number): Palette => paletteOf(seasonOf(viennaTime(now)), dayPartAt(now))

// Reads how full the context window is into `percent`, so the snow can follow it.
const readFill = async ($: EngineInterface): Promise<void> => {
  const full = await $.session.usage().then(
    usage => usage.context.percent ?? 0,
    () => 0,
  )

  await update($, percent, () => full)
}

// Reads the weather into `sky`. Never throws: without data the scenes keep
// their own weather.
const refreshSky = async ($: EngineInterface): Promise<void> => {
  try {
    const reading = await getWeather(await weatherIo($))
    const next = skyOf(reading)

    await update($, sky, old => (JSON.stringify(old) === JSON.stringify(next) ? old : next))
    const now = await nowOrNull($)
    const nextReport = reportOf(reading, now ?? Date.now())
    await update($, report, old => (JSON.stringify(old) === JSON.stringify(nextReport) ? old : nextReport))
    await update($, frostSince, old => (next !== null && next.tempC < 0 ? (old ?? now) : null))
  } catch {
    // No weather this time; the next try is in 5 minutes.
  }
}

// Reads your event days into `events`. A missing or broken file means none.
const refreshEvents = async ($: EngineInterface): Promise<void> => {
  try {
    const text = await $.fs.read(eventsPath((await $.env.get('HOME')) ?? ''))
    const next = parseEvents(text, id => SCENES.some(scene => scene.id === id))

    await update($, events, old => (JSON.stringify(old) === JSON.stringify(next) ? old : next))
  } catch {
    await update($, events, old => (old.length === 0 ? old : []))
  }
}

// What the scene choice needs besides the clock: weather and events.
const contextNow = async ($: EngineInterface): Promise<Context> => ({ sky: await skyInEffect($), events: await read($, events) })

// The preview's weather while its half hour runs, else null.
const previewNow = async ($: EngineInterface, now: number | null): Promise<string | null> => {
  const p = await read($, preview)

  return p === null || now === null || p.slot !== Math.floor(now / SLOT_MS) ? null : p.weather
}

// The weather the effects follow: a running preview's, else the real one.
const skyInEffect = async ($: EngineInterface) => {
  const forced = await previewNow($, await nowOrNull($))

  return forced === null ? await read($, sky) : (PREVIEW_WEATHERS[forced] ?? null)
}

// The weather the status line and the card show: a running preview's, else the real one.
const reportInEffect = async ($: EngineInterface, now: number): Promise<Report | null> => {
  const forced = await previewNow($, now)

  return forced === null ? asReport(await read($, report)) : previewReport(forced, now)
}

// The pennant of a running event, in gold and green. It takes the place of a
// public holiday's pennant on the same day.
const EVENT_COLORS = ['#d4a72c', '#3f9a5f', '#d4a72c'] as const

const withEvent = async ($: EngineInterface, st: SkyTime, now: number): Promise<SkyTime> => {
  const accent = eventAt(viennaTime(now), await read($, events)).accent

  return accent === null ? st : { ...st, holiday: { id: 'event', name: accent.title, colors: EVENT_COLORS } }
}

// The weather effects for a scene, from the stored weather.
const fxNow = async ($: EngineInterface, id: string) => fxOf(id, skyOf(await skyInEffect($)))

// How long the frost has been on, in ms, or undefined when not known.
const frostAge = async ($: EngineInterface): Promise<number | undefined> => {
  const since = await read($, frostSince)
  const now = since === null ? null : await nowOrNull($)

  return since === null || now === null ? undefined : Math.max(0, now - since)
}

// The time now, or null where nothing answers the clock (tests).
const nowOrNull = async ($: EngineInterface): Promise<number | null> => {
  try {
    return await $.clock.now()
  } catch {
    return null
  }
}

// The quiet hours from the mod's settings (default 22:00-07:00, "off" for none).
let quietHours: QuietHours = parseQuiet(undefined)

// What the real sky adds to a scene now, and the time the scene is drawn at;
// both null without a clock (tests).
const skyNow = async ($: EngineInterface, id: string) => {
  const now = await nowOrNull($)

  return now === null ? { st: null, local: null } : { st: await withEvent($, skyTimeAt(now, quietHours), now), local: sceneClock(id, now) }
}

// Writes `skyKey` for the scene shown now; only a change redraws.
const refreshSkyKey = async ($: EngineInterface): Promise<void> => {
  const now = await nowOrNull($)

  if (now === null) {
    return
  }
  const id = sceneById(await read($, shown)).id
  const st = await withEvent($, skyTimeAt(now, quietHours), now)
  // The running warning and the date too: the status line and the card show them.
  const warning = activeWarning(await reportInEffect($, now), now)?.type ?? ''
  const t = viennaTime(now)
  // And a running preview, so its end redraws.
  const forced = (await previewNow($, now)) ?? ''
  const key = `${st.part}|${st.quiet}|${st.holiday?.name ?? ''}|${st.moonName}|${sceneClock(id, now).hour}|${warning}|${t.year}-${t.month}-${t.day}|${forced}`

  await update($, skyKey, old => (old === key ? old : key))
}

// The scene the calendar picks now, or null without a clock.
const pickScene = async ($: EngineInterface): Promise<string | null> => {
  const now = await nowOrNull($)

  if (now === null) {
    return null
  }

  return sceneAt(now, { skip: await read($, skip), pin: await read($, pin), pinSlot: await read($, pinSlot) }, await contextNow($))
}

// Points `shown` at the scene the calendar picks now; a change redraws.
const refreshScene = async ($: EngineInterface): Promise<void> => {
  const id = await pickScene($)

  if (id !== null) {
    await update($, shown, old => (old === id ? old : id))
  }
}

// The running clock, while the scene is on. A reload drops it with the
// module, and session.start starts it again if the scene was on.
let clock: Timer | undefined
let ticks = 0

const startClock = ($: EngineInterface): void => {
  clock ??= $.clock.every(TICK_MS, async () => {
    ticks += 1
    // In the quiet hours the scene moves at half speed.
    if (ticks % 2 === 0 || !(await isQuietNow($))) {
      await update($, tick, n => n + 1)
    }
    // Every 3 s, see whether the next scene is due.
    if (ticks % STEP_TICKS === 0) {
      await refreshScene($)
      await refreshSkyKey($)
      await refreshLook($)
    }
    if (ticks % SKY_TICKS === 0) {
      void refreshSky($)
      void refreshEvents($)
    }
  })
}

const isQuietNow = async ($: EngineInterface): Promise<boolean> => {
  const now = await nowOrNull($)

  return now !== null && isQuiet(viennaTime(now), quietHours)
}

const stopClock = (): void => {
  clock?.cancel()
  clock = undefined
}

// Switches the scene on: clock, snow depth, desktop look and today's scene.
const turnOn = async ($: EngineInterface): Promise<void> => {
  await update($, isOn, () => true)
  startClock($)
  await readFill($)
  await refreshEvents($)
  await refreshScene($)
  await refreshSkyKey($)
  await showNight($)
  // In the background, so a slow network never holds up the command.
  void refreshSky($)
}

// Printed above the answer when someone still types /christmas.
const RENAMED = '/christmas is now /seasons.'

const HELP =
  '/seasons [on|off|next|list|weather|gallery|preview <scene> <weather>|<scene>]: on, off, the next scene, the scenes of the season, ' +
  'the weather in Grieskirchen, all scenes of the year, a scene in a weather of your choice, or one scene until the next half hour.'

// The contact sheet the wallpaper script makes of all scenes.
const sheetPath = (home: string): string => `${home}/Pictures/wallpapers/seasonal/contact-sheet.jpg`

const two = (n: number): string => `${n}`.padStart(2, '0')

// /seasons preview <scene> <weather>: pins the scene and forces the weather
// until the half hour ends.
const runPreview = async ($: EngineInterface, args: string): Promise<string> => {
  const parsed = parsePreview(args, id => SCENES.some(scene => scene.id === id))

  if ('error' in parsed) {
    return parsed.error
  }
  const now = await $.clock.now()
  const slot = Math.floor(now / SLOT_MS)
  const end = viennaTime((slot + 1) * SLOT_MS)
  const scene = sceneById(parsed.scene)

  await update($, pin, () => scene.id)
  await update($, pinSlot, () => slot)
  await update($, preview, () => ({ weather: parsed.weather, slot }))
  await turnOn($)

  const indoor = INDOOR.has(scene.id) ? ' Indoors, so the weather stays outside.' : ''

  return (
    `Previewing ${scene.title} in ${parsed.weather} (${PREVIEW_WEATHERS[parsed.weather]?.tempC}°C) until ${two(end.hour)}:${two(end.minute)}. ` +
    `/seasons next or /seasons off ends it sooner.${indoor}`
  )
}

// Why the rotation is narrowed now, for /seasons list.
const WHY: Record<string, string> = {
  rain: 'it rains in Grieskirchen, so the rain scenes take turns',
  storm: 'a storm in Grieskirchen, so the storm scenes take turns',
  sleet: 'sleet in Grieskirchen, so the snowy scenes take turns',
  snow: 'it snows in Grieskirchen, so the snowy scenes take turns',
  fog: 'fog in Grieskirchen, so the foggy scenes take turns',
  feierabend: 'Feierabend, so the leisure scenes take turns',
  weekend: 'a weekend moment, so the leisure scenes take turns',
}

// The season's scenes, one per line, the one shown now marked, and why
// only some of them take turns now (weather, Feierabend, weekend, an event).
const listText = async ($: EngineInterface): Promise<string> => {
  const now = await nowOrNull($)
  const t = viennaTime(now ?? Date.UTC(2026, 11, 10, 11))
  const season = seasonOf(t)
  const ctx = await contextNow($)
  const current = sceneById(await read($, shown)).id
  const rotation = rotationAt(t, ctx)
  const lines = scenesOf(season).map(scene => {
    const mark = scene.id === current ? '▸' : ' '
    const turn = rotation.why !== null && rotation.list.includes(scene) ? ' *' : ''

    return `${mark} ${scene.id}: ${scene.title}${turn}`
  })
  const event = eventAt(t, ctx.events)
  const notes = [
    ...(rotation.why === null ? [] : [`* Now: ${WHY[rotation.why] ?? rotation.why}.`]),
    ...(event.accent === null ? [] : [`Today: ${event.accent.title}.`]),
    ...(event.scene === null ? [] : [`An event shows ${event.scene} now.`]),
  ]

  return [`Scenes of the season (${season}), each for 30 minutes:`, ...lines, ...notes].join('\n')
}

// /seasons toggles the scene; on and off set it; next, list and a scene id
// pick what it shows. Answers with the text to print.
const runSeasons = async ($: EngineInterface, args: string): Promise<string> => {
  const wanted = args.trim().toLowerCase()

  if (wanted === 'weather') {
    // The weather layer's own clock, so the age matches its cache.
    return weatherText(await getWeather(await weatherIo($)), Date.now())
  }

  if (wanted === 'gallery') {
    const path = sheetPath((await $.env.get('HOME')) ?? '')
    const hasSheet = await $.fs.exists(path).catch(() => false)

    return galleryText(viennaTime((await nowOrNull($)) ?? Date.now()).year, path, hasSheet)
  }

  if (/^preview(\s|$)/.test(wanted)) {
    return await runPreview($, wanted.slice('preview'.length))
  }

  if (wanted === 'list') {
    await refreshScene($)

    return await listText($)
  }

  if (wanted === 'next') {
    const now = await nowOrNull($)

    await update($, preview, () => null)
    if (now !== null) {
      const choice = { skip: await read($, skip), pin: await read($, pin), pinSlot: await read($, pinSlot) }
      const next = nextChoice(now, choice, await contextNow($))

      await update($, skip, () => next.skip)
      await update($, pin, () => next.pin)
      await update($, pinSlot, () => next.pinSlot)
    }
    await turnOn($)

    const scene = sceneById(await read($, shown))

    return `Now showing ${scene.title}.`
  }

  const picked = SCENES.find(scene => scene.id === wanted)

  if (picked !== undefined) {
    const now = await nowOrNull($)

    await update($, preview, () => null)
    await update($, pin, () => picked.id)
    await update($, pinSlot, () => (now === null ? 0 : Math.floor(now / SLOT_MS)))
    await turnOn($)

    return `Showing ${picked.title} until the next half hour.`
  }

  if (wanted !== '' && wanted !== 'on' && wanted !== 'off') {
    return `No scene "${wanted}". ${HELP}`
  }

  const isWanted = wanted === 'on' ? true : wanted === 'off' ? false : !(await read($, isOn))

  if (isWanted) {
    await turnOn($)
    $.ui.toast(`Jahreszeiten an — ${countdown(await $.clock.now())}`)

    return 'Seasonal scene on for this session. /seasons again turns it off.'
  }

  await update($, isOn, () => false)
  await update($, preview, () => null)
  stopClock()
  // The person asked for it off, which is the one time a theme is cleared.
  await $.theme.clear().catch(() => undefined)

  return 'Seasonal scene off.'
}

export const register: Register = (on, options) => {
  quietHours = parseQuiet(typeof options.quietHours === 'string' ? options.quietHours : undefined)

  on('session.start', async ($, e, next) => {
    // Registered in every session: the desktop app hosts its sessions the way
    // the SDK does, and a -p run only ever starts the clock if someone types it.
    await $.command.register({
      name: 'seasons',
      description: 'Seasonal scenes above the prompt: on, off, next, list, weather, gallery, preview a scene in a weather, or pick a scene',
      argumentHint: '[on|off|next|list|weather|gallery|preview <scene> <weather>|<scene>]',
      immediate: true,
    })
    // The old name, kept out of the menu; it prints a hint and runs /seasons.
    await $.command.register({
      name: 'christmas',
      description: 'Old name of /seasons',
      argumentHint: '[on|off|next|list|weather|gallery|preview <scene> <weather>|<scene>]',
      immediate: true,
      isHidden: true,
    })
    // Still on from before a reload: pick the clock and the look back up.
    if (await read($, isOn)) {
      startClock($)
      await refreshEvents($)
      await refreshScene($)
      await showNight($)
      void refreshSky($)
    }

    return next(e)
  })

  on('command.run', { command: 'seasons' }, async ($, e) => ({
    text: await runSeasons($, e.args),
    isTextDisplayOnly: true,
  }))

  // The old name still works for a while, with a hint about the new one.
  on('command.run', { command: 'christmas' }, async ($, e) => ({
    text: `${RENAMED}\n${await runSeasons($, e.args)}`,
    isTextDisplayOnly: true,
  }))

  // Every turn moves the lights one bulb along the wire.
  on('prompt.submit', async ($, e, next) => {
    await update($, phase, n => n + 1)

    return next(e)
    // Lights are decoration: a failure here must never hold up a prompt.
  }).catch(($, e, next) => next(e))

  on('turn.complete', async ($, e, next) => {
    await update($, phase, n => n + 1)

    // The window has grown by this turn: let the snow catch up.
    if (await read($, isOn)) {
      await readFill($)
    }

    return next(e)
  })

  // The desktop and mobile apps draw the scene behind the conversation.
  on('ui.render', { component: 'Backdrop' }, async ($, e, next) => {
    if (e.surface !== 'desktop' && e.surface !== 'mobile') {
      return next(e)
    }
    if (e.props.plugin !== 'seasons' || !(await read($, isOn))) {
      return next(e)
    }

    const { Svg } = $.ui.resolve(e)
    const scene = sceneById(await read($, shown))
    // Read so a new day part, quiet hours, holiday, moon or warning redraws the backdrop.
    await read($, skyKey)
    const { st, local } = await skyNow($, scene.id)
    // The scene, then the real sky, then the weather; the quiet dimming on top.
    const drawn = scene.backdrop({ fill: await read($, percent), local })
    const withSky = st === null ? drawn : skyBackdrop(drawn, scene.id, st)
    const frostSeconds = await frostAge($).then(ms => (ms === undefined ? undefined : ms / 1000))
    const now = await nowOrNull($)
    const withWeather = weatherBackdrop(withSky, await fxNow($, scene.id), scene.id, frostSeconds, now !== null && dayPartAt(now) === 'night')
    // The weather card, top right, on the desktop only.
    const card = e.surface !== 'desktop' || now === null ? '' : weatherCard(await reportInEffect($, now), now, paletteNow(now), dayPartAt(now) === 'night', scene.id)
    const withCardDrawn = withCard(withWeather, card)

    return <Svg source={st === null ? withCardDrawn : quietBackdrop(withCardDrawn, st)} alt={scene.alt} isInteractive />
  })

  // The scene shown now, hung in the band above the prompt, as many of its
  // rows as the band allows.
  on('ui.render', { component: 'AbovePrompt' }, async ($, e, next) => {
    if (e.surface !== 'terminal' || !(await read($, isOn)) || e.props.hasSurvey || e.props.maxRows < 1) {
      return next(e)
    }

    const { Box, Text } = $.ui.resolve(e)
    const at = await read($, tick)
    const scene = sceneById(await read($, shown))
    const { st, local } = await skyNow($, scene.id)
    const drawn = scene.band({
      columns: Math.min(e.props.bodyColumns, 160),
      maxRows: e.props.maxRows,
      tick: at,
      // The scene's step, so all but Santa, the snowball and the walkers keep a 3 s pace.
      step: Math.floor(at / STEP_TICKS),
      phase: await read($, phase),
      fill: await read($, percent),
      local,
    })

    // Too narrow for the scene: leave the band alone rather than overflow it.
    if (drawn === null || drawn.length === 0) {
      return next(e)
    }
    // The real sky on top (dawn, dusk, moon, holiday), then the weather:
    // snow, rain, wind, frost, breath, heat and fog.
    const frostMs = await frostAge($)
    const withSky = st === null ? drawn : skyBand(drawn, scene.id, st)
    const withWeather = weatherBand(withSky, await fxNow($, scene.id), at, frostMs === undefined ? at : Math.floor(frostMs / TICK_MS), scene.id)
    // Quiet hours dim it all, the weather too.
    const rows = st === null ? withWeather : quietBand(withWeather, st)

    // Neighbouring cells of one style become one Text, so a row stays small.
    const draw = (key: string, cells: Cell[]) => {
      const runs: RenderChildren[] = []
      let i = 0

      while (i < cells.length) {
        const first = cells[i] as Cell
        let text = ''

        while (i < cells.length) {
          const cell = cells[i] as Cell
          const isSame =
            cell.color === first.color &&
            cell.bg === first.bg &&
            cell.dim === first.dim &&
            cell.bold === first.bold

          if (!isSame) {
            break
          }
          text += cell.ch
          i += 1
        }

        runs.push(
          <Text
            color={first.color}
            backgroundColor={first.bg}
            dimColor={first.dim}
            weight={first.bold ? 'bold' : undefined}
          >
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

  // The weather and the countdown, on their own row under whatever the status line already says.
  on('ui.render', { component: 'StatusLine' }, async ($, e, next) => {
    // Every mod shares this site, so keep what the ones beneath draw.
    const beneath = await next(e)

    if (!(await read($, isOn))) {
      return beneath
    }

    if (e.props.maxRows < 1) {
      return beneath
    }

    const { Box, Text } = $.ui.resolve(e)
    // Read so a new day part, warning or day redraws the line.
    await read($, skyKey)
    const now = await $.clock.now()
    // A running event of yours, after the countdown.
    const event = eventAt(viennaTime(now), await read($, events)).accent
    const parts = statusSegments(await reportInEffect($, now), now, {
      countdown: countdown(now),
      event: event === null ? null : event.title,
      columns: e.props.columns,
      palette: paletteNow(now),
    })

    return (
      <Box flexDirection="column">
        {beneath}
        <Box flexDirection="row">
          {parts.map(part => (
            <Text color={part.color} weight={part.bold ? 'bold' : undefined}>
              {part.text}
            </Text>
          ))}
        </Box>
      </Box>
    )
  })
}
