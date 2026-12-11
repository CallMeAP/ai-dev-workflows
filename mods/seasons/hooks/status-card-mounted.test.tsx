import { expect, mock, test } from 'claude-code/testing'
import type { TestBody } from 'claude-code/testing'

import { sunTimes } from './astro'
import { SLOT_MS } from './calendar'
import { paletteOf } from './palette'

type Engine = Parameters<TestBody>[0]
type On = Parameters<TestBody>[1]

// The weather in the status line, the weather card on the desktop and the
// accent colours, through the mounted mod.
const STATUS = {
  plugin: 'seasons',
  component: 'StatusLine',
  surface: 'terminal',
  props: { text: null, isManaged: false, isWorking: false, maxRows: 2, columns: 120 },
} as const

const backdrop = (surface: 'desktop' | 'mobile') =>
  ({
    plugin: 'seasons',
    component: 'Backdrop',
    surface,
    props: { scene: 'christmas-night', plugin: 'seasons', glass: false },
  }) as const

// Vienna local time in winter (CET) to UTC ms.
const cet = (y: number, mo: number, d: number, h: number, mi = 0): number => Date.UTC(y, mo - 1, d, h - 1, mi)

// Tue 8 Dec 2026, 13:00 in Vienna: Advent, by day.
const NOON = cet(2026, 12, 8, 13)
const CACHE = '/home/test/.claude/state/seasons/weather.json'

// A cached reading: the weather layer's own clock is the real one, so it is
// fresh now; the warning runs across every test time.
const weatherCache = (withWarning: boolean, begin = '2020-01-01T00:00:00.000Z') =>
  JSON.stringify({
    version: 1,
    fetchedAt: Date.now(),
    lastAttemptAt: Date.now(),
    weather: {
      updatedAt: new Date().toISOString(),
      tempC: -2.4,
      condition: 'snow',
      precipMmH: 0.3,
      windKmh: 5,
      windDeg: 270,
      forecast: [],
      warnings: withWarning
        ? [{ id: 1, type: 'storm', level: 2, color: 'orange', begin, end: '2100-01-01T00:00:00.000Z', text: 'Orange Wind Warning' }]
        : [],
    },
  })

const world = (on: On, files: Record<string, string>, looks: string[] = []) => {
  on('ui.toast', () => ({ value: undefined }))
  on('ui.log', () => ({ value: undefined }))
  on('session.usage', () => ({ value: { startedAt: 0, context: { window: 200_000, percent: 10 }, rateLimits: [] } }))
  on('theme.set', (_, e) => {
    looks.push(JSON.stringify(e.colors ?? null))
    return { value: { isDrawn: false, reason: 'a test draws no theme' } }
  })
  on('theme.clear', () => ({ value: { isDrawn: false, reason: 'a test draws no theme' } }))
  on('env.get', () => ({ value: '/home/test' }))
  on('http.fetch', () => {
    throw new Error('no network in tests')
  })
  on('fs.read', (_, e) => {
    const path = (e as unknown as { path: string }).path
    const text = files[path]
    if (text === undefined) throw new Error(`ENOENT ${path}`)
    return { value: text }
  })
  on('fs.write', () => ({ value: undefined }))
}

const seasons = async ($: Engine, args: string) =>
  (await $.command.run({ command: 'seasons', args } as Parameters<typeof $.command.run>[0])).text ?? ''

// Waits up to a second for a check to hold: the weather is read in the background.
const settle = async (check: () => Promise<boolean>) => {
  const timer = globalThis as unknown as { setTimeout: (done: () => void, ms: number) => void }
  for (let i = 0; i < 200 && !(await check()); i += 1) {
    await new Promise<void>(resolve => timer.setTimeout(resolve, 5))
  }
}

type Found = { text?: string; props: Record<string, unknown> }

const statusTexts = async ($: Engine): Promise<Found[]> => {
  const ui = await $.ui.mount(STATUS)
  const texts = (await ui.findAll({ type: 'Text' })) as unknown as Found[]
  await ui.unmount()
  return texts
}

const svgOf = async ($: Engine, surface: 'desktop' | 'mobile'): Promise<string> => {
  const ui = await $.ui.mount(backdrop(surface))
  const svg = String((await ui.find({ type: 'Svg' }))?.props.source ?? '')
  await ui.unmount()
  return svg
}

test('the status line shows the weather and a red warning before the countdown, in the season accent', async ($, on) => {
  mock.clock(on, { now: NOON })
  world(on, { [CACHE]: weatherCache(true) })

  await seasons($, 'on')
  await settle(async () => (await statusTexts($)).some(t => t.text === '❄ -2°C Grieskirchen'))
  const texts = await statusTexts($)
  const weather = texts.find(t => t.text === '❄ -2°C Grieskirchen')
  const warning = texts.find(t => t.text === ' ⚠ Sturm')
  const countdown = texts.find(t => /Tage bis Weihnachten$/.test(t.text ?? ''))

  expect(weather?.props.color).toBe(paletteOf('advent', 'day').soft)
  expect(warning?.props.color).toBe('#ff5f5f')
  expect(warning?.props.weight).toBe('bold')
  expect(countdown?.text).toBe('🎄 Noch 17 Tage bis Weihnachten')
  expect(countdown?.props.color).toBe(paletteOf('advent', 'day').accent)
})

test('the desktop backdrop gets the weather card with the warning; mobile and no weather get none', async ($, on) => {
  mock.clock(on, { now: NOON })
  world(on, { [CACHE]: weatherCache(true) })

  await seasons($, 'on')
  await settle(async () => (await svgOf($, 'desktop')).includes('class="wc"'))
  const svg = await svgOf($, 'desktop')
  expect(svg).toContain('class="wc"')
  expect(svg).toContain('>-2°</text>')
  expect(svg).toContain('>Sturmwarnung</text>')
  expect(svg.length).toBeLessThan(131_072)
  expect(await svgOf($, 'mobile')).not.toContain('class="wc"')
})

test('without weather data the status line is the countdown alone and the desktop has no card', async ($, on) => {
  mock.clock(on, { now: NOON })
  world(on, {})

  await seasons($, 'on')
  const texts = await statusTexts($)
  expect(texts.map(t => t.text)).toEqual(['🎄 Noch 17 Tage bis Weihnachten'])
  expect(await svgOf($, 'desktop')).not.toContain('class="wc"')
})

test('the desktop accent follows the day part: the look is set again when dusk comes, and only then', { timeoutMs: 60_000 }, async ($, on) => {
  // From 2 minutes before dusk to 2 minutes after, inside one half hour slot.
  const duskStarts = Date.parse(sunTimes(NOON).sunset ?? '') - 30 * 60_000
  const start = duskStarts - 2 * 60_000
  expect(Math.floor(start / SLOT_MS)).toBe(Math.floor((start + 4 * 60_000) / SLOT_MS))
  const clock = mock.clock(on, { now: start })
  const looks: string[] = []
  world(on, {}, looks)

  await seasons($, 'on')
  expect(looks).toHaveLength(1)
  await clock.advance(60_000)
  expect(looks).toHaveLength(1)
  await clock.advance(3 * 60_000)
  expect(looks).toHaveLength(2)
  expect(looks[1]).not.toBe(looks[0])
  const statusColor = (await statusTexts($)).find(t => /Weihnachten/.test(t.text ?? ''))?.props.color
  expect(statusColor).toBe(paletteOf('advent', 'dusk').accent)
  await seasons($, 'off')
})

test('one mounted status line redraws when a warning starts and when dusk comes, with nothing else changing', { timeoutMs: 60_000 }, async ($, on) => {
  // The warning begins 2 minutes in; dusk a few minutes later, same half hour slot.
  const duskStarts = Date.parse(sunTimes(NOON).sunset ?? '') - 30 * 60_000
  const start = duskStarts - 6 * 60_000
  const clock = mock.clock(on, { now: start })
  world(on, { [CACHE]: weatherCache(true, new Date(start + 2 * 60_000).toISOString()) })

  await seasons($, 'on')
  const ui = await $.ui.mount(STATUS)
  const texts = async () => (await ui.findAll({ type: 'Text' })) as unknown as Found[]
  await settle(async () => (await texts()).some(t => t.text === '❄ -2°C Grieskirchen'))
  expect((await texts()).some(t => t.text === ' ⚠ Sturm')).toBe(false)

  await clock.advance(3 * 60_000)
  expect((await texts()).some(t => t.text === ' ⚠ Sturm')).toBe(true)
  expect((await texts()).find(t => /Weihnachten/.test(t.text ?? ''))?.props.color).toBe(paletteOf('advent', 'day').accent)

  await clock.advance(4 * 60_000)
  expect((await texts()).find(t => /Weihnachten/.test(t.text ?? ''))?.props.color).toBe(paletteOf('advent', 'dusk').accent)
  await ui.unmount()
  await seasons($, 'off')
})
