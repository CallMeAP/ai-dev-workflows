import { expect, mock, test } from 'claude-code/testing'
import type { TestBody } from 'claude-code/testing'

import { claimPath, parseClaim } from './claim'
import { previewText, parsePreview } from './preview'
import { sceneById, SCENES } from './scenes'
import { burstOf, intensityOf } from './scenes/scene'
import { quietBackdrop, quietBand } from './quiet'
import { isNight, isNightScene, pickScene, poolAt, rotationIndex, SLOT_MS, viennaTime } from './time'

type Engine = Parameters<TestBody>[0]
type On = Parameters<TestBody>[1]

const HOME = '/home/test'
const SESSION = 'sess-1'
const CLAIM = `${HOME}/.claude/state/skins/${SESSION}.json`
const NOW = Date.UTC(2026, 11, 10, 12)

const BAND = {
  plugin: 'stahlgrat',
  component: 'AbovePrompt',
  surface: 'terminal',
  props: { hasSurvey: false, isCollapsed: false, isWorking: false, maxRows: 6, bodyColumns: 100, scroll: { offset: 0, bodyRows: 6 }, view: {} },
} as const

// The engine around /stahlgrat: a clock, a home folder, a session id and the
// files, which the test can read back. Records theme and status calls.
// `now` sets the time; null leaves the clock to the test (mock.clock).
const engine = (on: On, files: Record<string, string>, now: number | null = NOW) => {
  const calls: string[] = []
  const status: (string | undefined)[] = []
  if (now !== null) {
    on('clock.now', () => ({ value: now }))
    on('clock.every', () => ({ value: undefined }))
  }
  on('ui.toast', () => ({ value: undefined }))
  on('ui.log', () => ({ value: undefined }))
  on('ui.status', (_, e) => {
    status.push((e as unknown as { text?: string }).text)
    return { value: undefined }
  })
  on('session.id', () => ({ value: SESSION }))
  on('session.usage', () => ({ value: { startedAt: 0, context: { window: 200_000, percent: 60 }, rateLimits: [] } }))
  on('theme.set', () => {
    calls.push('set')
    return { value: { isDrawn: false, reason: 'a test draws no theme' } }
  })
  on('theme.clear', () => {
    calls.push('clear')
    return { value: { isDrawn: false, reason: 'a test draws no theme' } }
  })
  on('env.get', () => ({ value: HOME }))
  on('fs.read', (_, e) => {
    const path = (e as unknown as { path: string }).path
    const text = files[path]
    if (text === undefined) throw new Error(`ENOENT ${path}`)
    return { value: text }
  })
  on('fs.write', (_, e) => {
    const { path, text } = e as unknown as { path: string; text: string }
    files[path] = text
    return { value: undefined }
  })

  return { calls, status }
}

const run = async ($: Engine, args: string) =>
  (await $.command.run({ command: 'stahlgrat', args } as Parameters<typeof $.command.run>[0])).text ?? ''

const bandRows = async ($: Engine): Promise<number> => {
  const ui = await $.ui.mount(BAND)
  // The row keys of the scene the rotation shows at NOW.
  const scene = pickScene(SCENES, NOW, 0) as (typeof SCENES)[number]
  const keys = (scene.band({ columns: 100, maxRows: 6, tick: 0, step: 0, phase: 0, fill: 60, local: null, intensity: 2, burst: null }) ?? []).map(row => row.key)
  const rows = await Promise.all(keys.map(key => ui.find({ key })))
  await ui.unmount()
  return rows.filter(row => row !== undefined).length
}

test('the claim file lives per session under ~/.claude/state/skins', () => {
  expect(claimPath('/h', 'abc')).toBe('/h/.claude/state/skins/abc.json')
  expect(parseClaim('{"skin":"stahlgrat","since":5}')).toEqual({ skin: 'stahlgrat', since: 5 })
  expect(parseClaim('{"skin":null,"since":5}')).toEqual({ skin: null, since: 5 })
  expect(parseClaim('{"skin":3,"since":5}')).toBe(null)
  expect(parseClaim('not json')).toBe(null)
})

test('off by default: no claim file, no band', async ($, on) => {
  engine(on, {})
  expect(await bandRows($)).toBe(0)
})

test('/stahlgrat on writes the claim, sets the theme and draws; off writes null and clears', async ($, on) => {
  const files: Record<string, string> = {}
  const { calls, status } = engine(on, files)

  expect(await run($, 'on')).toContain('STAHLGRAT on')
  expect(parseClaim(files[CLAIM] ?? '')?.skin).toBe('stahlgrat')
  expect(calls).toContain('set')
  expect(status.some(text => text?.startsWith('STAHLGRAT · ') === true)).toBe(true)
  expect(await bandRows($)).toBeGreaterThan(0)

  expect(await run($, 'off')).toBe('STAHLGRAT off. /stahlgrat turns it on again.')
  expect(parseClaim(files[CLAIM] ?? '')?.skin).toBe(null)
  expect(calls[calls.length - 1]).toBe('clear')
  expect(status[status.length - 1]).toBe(undefined)
  expect(await bandRows($)).toBe(0)
})

test('/stahlgrat alone toggles on and off', async ($, on) => {
  const files: Record<string, string> = {}
  const { calls } = engine(on, files)

  expect(await run($, '')).toContain('STAHLGRAT on')
  expect(parseClaim(files[CLAIM] ?? '')?.skin).toBe('stahlgrat')
  expect(await bandRows($)).toBeGreaterThan(0)

  expect(await run($, '')).toBe('STAHLGRAT off. /stahlgrat turns it on again.')
  expect(parseClaim(files[CLAIM] ?? '')?.skin).toBe(null)
  expect(calls[calls.length - 1]).toBe('clear')
  expect(await bandRows($)).toBe(0)
})

test('off leaves a claim that names another skin alone', async ($, on) => {
  const other = JSON.stringify({ skin: 'seasons', since: 1 })
  const files: Record<string, string> = { [CLAIM]: other }
  engine(on, files)

  await run($, 'off')
  expect(files[CLAIM]).toBe(other)
})

test('yields when the claim names another skin: no row, no status', async ($, on) => {
  const files: Record<string, string> = {}
  const { status } = engine(on, files)

  await run($, 'on')
  expect(await bandRows($)).toBeGreaterThan(0)
  // Another skin takes the claim; the next command reads it and goes quiet.
  files[CLAIM] = JSON.stringify({ skin: 'bewegte-schule', since: 2 })
  await run($, 'list')
  expect(await bandRows($)).toBe(0)
  expect(status[status.length - 1]).toBe(undefined)
  expect(parseClaim(files[CLAIM] ?? '')?.skin).toBe('bewegte-schule')
})

test('while on, the band list leaves out the rows of other skins', async ($, on) => {
  engine(on, {})
  const row = (plugin: string) => ({ plugin, tree: { type: 'Text', props: { key: plugin }, children: [plugin] } })
  let seen: string[] = []
  // Beneath the mod: what its hook passes on.
  on('ui.render', { component: 'AbovePromptList' }, ($, e) => {
    seen = e.props.rows.map(r => r.plugin)
    const { Box } = $.ui.resolve(e)
    return <Box />
  })
  const mountList = async () => {
    const ui = await $.ui.mount({
      plugin: 'stahlgrat',
      component: 'AbovePromptList',
      surface: 'terminal',
      props: {
        rows: [row('seasons'), row('stahlgrat'), row('bewegte-schule'), row('turn-band')],
        hasSurvey: false,
        isCollapsed: false,
        isWorking: false,
        maxRows: 6,
        bodyColumns: 100,
        scroll: { offset: 0, bodyRows: 6 },
        view: {},
      },
    } as unknown as Parameters<typeof $.ui.mount>[0])
    await ui.unmount()
  }

  await mountList()
  expect(seen).toEqual(['seasons', 'stahlgrat', 'bewegte-schule', 'turn-band'])
  await run($, 'on')
  await mountList()
  expect(seen).toEqual(['stahlgrat', 'turn-band'])
})

test('/stahlgrat list names every scene with its line; preview prints frames', async ($, on) => {
  engine(on, {})
  const list = await run($, 'list')
  for (const scene of SCENES) {
    expect(list).toContain(`${scene.id}: ${scene.title}. ${scene.line}`)
  }
  const preview = await run($, 'preview proving-ground 2')
  expect(preview).toContain('intensity 2 (firefight)')
  expect(preview).toContain('burst age 0')
  expect(await run($, 'preview nowhere')).toContain('No scene "nowhere"')
  expect(await run($, 'preview proving-ground 7')).toContain('0, 1, 2 or 3')
  expect(await run($, 'bogus')).toContain('Unknown')
})

test('/stahlgrat next moves the rotation on', async ($, on) => {
  engine(on, {})
  await run($, 'on')
  const text = await run($, 'next')
  expect(text).toContain('Now showing')
})

test('the rotation changes every 30 minutes and wraps', () => {
  expect(rotationIndex(0, 0, 5)).toBe(0)
  expect(rotationIndex(SLOT_MS - 1, 0, 5)).toBe(0)
  expect(rotationIndex(SLOT_MS, 0, 5)).toBe(1)
  expect(rotationIndex(SLOT_MS * 4, 2, 5)).toBe(1)
  expect(rotationIndex(123, 0, 0)).toBe(0)
})

test('mood from the context fill, and the burst after a turn', () => {
  expect([0, 24, 25, 49, 50, 74, 75, 100].map(intensityOf)).toEqual([0, 0, 1, 1, 2, 2, 3, 3])
  expect(burstOf(10, -1)).toBe(null)
  expect(burstOf(10, 10)).toBe(0)
  expect(burstOf(15, 10)).toBe(5)
  expect(burstOf(16, 10)).toBe(null)
})

test('preview helpers', () => {
  expect(parsePreview(' proving-ground ', id => id === 'proving-ground')).toEqual({ id: 'proving-ground', intensity: null })
  expect(previewText(sceneById('proving-ground'), null).split('-- intensity').length).toBe(5)
})

// Night: the raid scenes rotate only from 22:00 to 06:00 Vienna time, and the band is quiet.

// UTC milliseconds for a Vienna wall time, given the offset from UTC in hours.
const at = (year: number, month: number, day: number, hour: number, minute: number, offset: number): number =>
  Date.UTC(year, month - 1, day, hour - offset, minute)
const RAIDS = SCENES.filter(isNightScene).map(scene => scene.id)
// Vienna 02:00 on 11 Dec 2026 (winter, UTC+1).
const NIGHT = at(2026, 12, 11, 2, 0, 1)

test('the four raid scenes are night scenes, and only they are', () => {
  expect([...RAIDS].sort()).toEqual(['raid-grenzwald-infiltration', 'raid-harrow-dam-drop', 'raid-saltspur-fishplant', 'raid-tollgate-depot'])
  expect(SCENES.length).toBe(21)
})

test('the day pool never holds a raid, the night pool only raids', () => {
  for (let hour = 0; hour < 24; hour += 1) {
    const now = at(2026, 12, 11, hour, 30, 1)
    const ids = poolAt(SCENES, now).map(scene => scene.id)
    const night = hour >= 22 || hour < 6

    expect(ids.length, `hour ${hour}`).toBe(night ? 4 : SCENES.length - 4)
    expect(ids.every(id => RAIDS.includes(id) === night), `hour ${hour}`).toBe(true)
    // Every slot of a whole day, every skip: the pick stays in the pool.
    for (let skip = 0; skip < 25; skip += 1) {
      expect(RAIDS.includes(pickScene(SCENES, now, skip)?.id ?? ''), `hour ${hour}, skip ${skip}`).toBe(night)
    }
  }
})

test('night starts at 22:00 and ends at 06:00 Vienna time, in winter, summer and on the DST days', () => {
  // [UTC offset that day, year, month, day]: winter, summer, the spring switch, the autumn switch.
  const days: [number, number, number, number][] = [
    [1, 2026, 12, 11],
    [2, 2026, 7, 15],
    [2, 2026, 3, 29],
    [1, 2026, 10, 25],
  ]
  for (const [offset, year, month, day] of days) {
    const where = `${year}-${month}-${day}`
    const isRaid = (hour: number, minute: number) => isNightScene(pickScene(SCENES, at(year, month, day, hour, minute, offset), 0) as (typeof SCENES)[number])

    expect(viennaTime(at(year, month, day, 21, 59, offset)), where).toEqual({ year, month, day, hour: 21, minute: 59 })
    expect(isRaid(21, 59), `${where} 21:59`).toBe(false)
    expect(isRaid(22, 0), `${where} 22:00`).toBe(true)
    expect(isRaid(5, 59), `${where} 05:59`).toBe(true)
    expect(isRaid(6, 0), `${where} 06:00`).toBe(false)
  }
  // 29 Mar 2026: 05:59 is already summer time (03:59 UTC); 26 Oct 2026 06:00 is winter (05:00 UTC).
  expect(isNight(viennaTime(Date.UTC(2026, 2, 29, 3, 59)))).toBe(true)
  expect(isNight(viennaTime(Date.UTC(2026, 2, 29, 4, 0)))).toBe(false)
  expect(isNight(viennaTime(Date.UTC(2026, 9, 26, 4, 59)))).toBe(true)
  expect(isNight(viennaTime(Date.UTC(2026, 9, 26, 5, 0)))).toBe(false)
})

test('at night /stahlgrat on shows a raid and next stays among the raids', async ($, on) => {
  engine(on, {}, NIGHT)
  const titles = SCENES.filter(isNightScene).map(scene => scene.title)
  const shown = (text: string) => titles.some(title => text.includes(title))

  expect(shown(await run($, 'on'))).toBe(true)
  const seen = new Set<string>()
  for (let i = 0; i < 8; i += 1) {
    const text = await run($, 'next')
    expect(shown(text), text).toBe(true)
    seen.add(text)
  }
  expect(seen.size).toBe(4)
})

test('by day next never reaches a raid', async ($, on) => {
  engine(on, {})
  await run($, 'on')
  const raidTitles = SCENES.filter(isNightScene).map(scene => scene.title)
  for (let i = 0; i < SCENES.length + 2; i += 1) {
    const text = await run($, 'next')
    expect(raidTitles.some(title => text.includes(title)), text).toBe(false)
  }
})

test('list marks the raids as night only; preview works by day', async ($, on) => {
  engine(on, {})
  const list = await run($, 'list')
  for (const scene of SCENES) {
    const line = list.split('\n').find(l => l.includes(`${scene.id}: `)) ?? ''
    expect(line.includes('(night only, 22:00-06:00)'), scene.id).toBe(isNightScene(scene))
  }
  expect(await run($, 'preview raid-tollgate-depot 3')).toContain('Tollgate Depot Raid')
})

// How far the scene clock moves over 16 clock beats (12 s), seen from the mod's writes.
const ticksOver = async ($: Engine, on: On, start: number): Promise<number> => {
  const clock = mock.clock(on, { now: start })
  const ticks: number[] = []
  on('state.set', (_, e, next) => {
    const write = e as unknown as { key: string; value: unknown }
    if (write.key === 'tick' && typeof write.value === 'number') ticks.push(write.value)
    return next(e)
  })
  engine(on, {}, null)
  await run($, 'on')
  await clock.advance(750 * 16)
  await run($, 'off')
  return ticks.length
}

test('by day the scene clock runs at full speed', async ($, on) => {
  expect(await ticksOver($, on, NOW)).toBe(16)
})

test('at night the scene clock runs at half speed', async ($, on) => {
  expect(await ticksOver($, on, NIGHT)).toBe(8)
})

test('at night the band is dimmed and the burst still shows', async ($, on) => {
  engine(on, {}, NIGHT)
  await run($, 'on')
  const scene = pickScene(SCENES, NIGHT, 0) as (typeof SCENES)[number]
  const input = { columns: 80, maxRows: 4, tick: 12, step: 3, phase: 0, fill: 10, local: viennaTime(NIGHT), intensity: 0 as const, burst: 0 }
  const own = scene.band(input) ?? []
  const quiet = quietBand(own)
  const sum = (hex: string | undefined) => (hex === undefined ? 0 : [1, 3, 5].reduce((n, i) => n + Number.parseInt(hex.slice(i, i + 2), 16), 0))
  const light = (rows: typeof own) => rows.flatMap(row => row.cells).reduce((n, cell) => n + sum(cell.color) + sum(cell.bg), 0)

  expect(light(quiet)).toBeLessThan(light(own) * 0.75)
  // Same glyphs and the same bold cells: only the colours change.
  expect(quiet.map(row => row.cells.map(cell => cell.ch).join(''))).toEqual(own.map(row => row.cells.map(cell => cell.ch).join('')))
  expect(quiet.flatMap(row => row.cells).filter(cell => cell.bold === true).length).toBe(own.flatMap(row => row.cells).filter(cell => cell.bold === true).length)

  // The mod draws the night band dimmed.
  // What the mod draws: tick 0, context 60 %, width 100, 6 rows.
  const mine = { columns: 100, maxRows: 6, tick: 0, step: 0, phase: 0, fill: 60, local: viennaTime(NIGHT), intensity: 2 as const, burst: null }
  const ui = await $.ui.mount(BAND)
  const first = quietBand(scene.band(mine) ?? [])[0]
  const drawn = (await ui.find({ key: first?.key ?? '' })) as unknown as { children?: { props?: { color?: string; backgroundColor?: string } }[] } | undefined
  const run0 = drawn?.children?.[0]?.props
  expect(run0?.backgroundColor).toBe(first?.cells[0]?.bg)
  expect(run0?.backgroundColor).not.toBe(scene.band(mine)?.[0]?.cells[0]?.bg)
  await ui.unmount()

  const svg = quietBackdrop('<svg viewBox="0 0 1600 900"><rect/></svg>')
  expect(svg).toBe('<svg viewBox="0 0 1600 900"><rect/><rect width="1600" height="900" fill="#000000" opacity="0.3" pointer-events="none"/></svg>')
})
