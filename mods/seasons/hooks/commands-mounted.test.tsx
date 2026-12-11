import { expect, test } from 'claude-code/testing'
import type { TestBody } from 'claude-code/testing'

type Engine = Parameters<TestBody>[0]
type On = Parameters<TestBody>[1]

// /seasons weather, preview and gallery, through the mounted mod.
const BAND = {
  plugin: 'seasons',
  component: 'AbovePrompt',
  surface: 'terminal',
  props: { hasSurvey: false, isCollapsed: false, isWorking: false, maxRows: 6, bodyColumns: 120, scroll: { offset: 0, bodyRows: 6 }, view: {} },
} as const

const BACKDROP = {
  plugin: 'seasons',
  component: 'Backdrop',
  surface: 'desktop',
  props: { scene: 'christmas-night', plugin: 'seasons', glass: false },
} as const

const STATUS = {
  plugin: 'seasons',
  component: 'StatusLine',
  surface: 'terminal',
  props: { text: null, isManaged: false, isWorking: false, maxRows: 2, columns: 120 },
} as const

// Wed 9 Dec 2026, 14:10 in Vienna: the village's half hour is 14:00-14:30.
const NOW = Date.UTC(2026, 11, 9, 13, 10)
const CACHE = '/home/test/.claude/state/seasons/weather.json'
const SHEET = '/home/test/Pictures/wallpapers/seasonal/contact-sheet.jpg'

const textOf = (node: unknown): string => {
  if (typeof node === 'string') return node
  if (Array.isArray(node)) return node.map(textOf).join('')
  if (node !== null && typeof node === 'object') {
    const element = node as { children?: unknown; props?: { children?: unknown } }
    return textOf(element.children ?? element.props?.children)
  }
  return ''
}

// The engine around /seasons: a clock, a home folder, its files, no network.
const engine = (on: On, now: () => number, files: Record<string, string>) => {
  on('clock.now', () => ({ value: now() }))
  on('clock.every', () => ({ value: undefined }))
  on('ui.toast', () => ({ value: undefined }))
  on('ui.log', () => ({ value: undefined }))
  on('session.usage', () => ({ value: { startedAt: 0, context: { window: 200_000, percent: 10 }, rateLimits: [] } }))
  on('theme.set', () => ({ value: { isDrawn: false, reason: 'a test draws no theme' } }))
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
  on('fs.exists', (_, e) => ({ value: (e as unknown as { path: string }).path in files }))
  on('fs.write', () => ({ value: undefined }))
}

// A fresh cache file, as the weather layer writes it (its clock is the real one).
const cache = () =>
  JSON.stringify({
    version: 1,
    fetchedAt: Date.now(),
    lastAttemptAt: Date.now(),
    weather: { updatedAt: new Date().toISOString(), tempC: -4.2, condition: 'snow', precipMmH: 0.8, windKmh: 18, windDeg: 270, forecast: [], warnings: [] },
  })

const run = async ($: Engine, args: string, command = 'seasons') =>
  (await $.command.run({ command, args } as Parameters<typeof $.command.run>[0])).text ?? ''

const svgOf = async ($: Engine) => {
  const desk = await $.ui.mount(BACKDROP)
  const svg = String((await desk.find({ type: 'Svg' }))?.props.source ?? '')
  await desk.unmount()
  return svg
}

const statusOf = async ($: Engine) => {
  const status = await $.ui.mount(STATUS)
  const text = textOf(await status.find({ type: 'Box' }))
  await status.unmount()
  return text
}

test('/seasons weather prints the cached Grieskirchen weather and leaves the scene off', async ($, on) => {
  engine(on, () => NOW, { [CACHE]: cache() })

  const text = await run($, 'weather')
  expect(text.split('\n')[0]).toBe('Weather in Grieskirchen (GeoSphere Austria, station Gallspach):')
  expect(text).toContain('-4°C, snow, 0.8 mm/h, wind 18 km/h from the W.')
  expect(text).toContain('Data from just now')
  expect(text).toContain('Warnings: none.')

  const band = await $.ui.mount(BAND)
  expect(await band.find({ type: 'Box' })).toBeUndefined()
  await band.unmount()
})

test('/seasons weather without any data says so', async ($, on) => {
  engine(on, () => NOW, {})

  expect(await run($, 'weather')).toMatch(/^No weather data for Grieskirchen/)
})

test('/seasons preview forces a scene and a weather for the half hour; next ends it', async ($, on) => {
  let now = NOW
  engine(on, () => now, {})

  expect(await run($, 'preview market storm')).toBe('Previewing Christmas market in storm (12°C) until 14:30. /seasons next or /seasons off ends it sooner.')
  expect(await run($, 'list')).toMatch(/▸ market:/)

  // Storm on the band and the desktop, the card and the warning with it.
  const band = await $.ui.mount(BAND)
  const text = textOf(await band.find({ type: 'Box' }))
  await band.unmount()
  expect(Array.from(text).filter(ch => ch === '╲' || ch === '╱').length).toBeGreaterThan(5)
  const svg = await svgOf($)
  expect(svg).toContain('fx-rain')
  expect(svg).toContain('fx-gust')
  expect(svg).toContain('>Sturmwarnung</text>')
  expect(svg.length).toBeLessThan(131_072)
  expect(await statusOf($)).toContain('12°C Grieskirchen ⚠ Sturm')

  // /seasons next ends the preview: no weather data, so no card and no rain.
  await run($, 'next')
  const after = await svgOf($)
  expect(after).not.toContain('fx-gust')
  expect(after).not.toContain('Sturmwarnung')

  // A new preview runs out with its half hour.
  await run($, 'preview village fog')
  expect(await svgOf($)).toContain('Nebel · Grieskirchen')
  now += 25 * 60_000
  expect(await svgOf($)).not.toContain('Nebel · Grieskirchen')
  expect(await statusOf($)).not.toContain('Grieskirchen')
})

test('/seasons preview says what is wrong and changes nothing', async ($, on) => {
  engine(on, () => NOW, {})

  expect(await run($, 'preview')).toMatch(/^Usage: \/seasons preview <scene> <weather>/)
  expect(await run($, 'preview nope rain')).toMatch(/^No scene "nope"\./)
  expect(await run($, 'preview market hail')).toMatch(/^No weather "hail"\./)
  expect(await svgOf($)).toBe('')

  // Indoors the weather stays outside, and the answer says so.
  expect(await run($, 'preview living-room snow')).toMatch(/until 14:30\. .* Indoors, so the weather stays outside\.$/)
})

test('/seasons gallery lists the year and points at the contact sheet; /christmas still works', async ($, on) => {
  engine(on, () => NOW, { [SHEET]: 'jpg' })

  const text = await run($, 'gallery')
  expect(text.split('\n')[0]).toBe('Scenes of 2026 by season (dates in Vienna), each for 30 minutes in turn:')
  expect(text).toContain('Advent, 29 Nov – 30 Dec:')
  expect(text).toContain(`Open it with: xdg-open '${SHEET}'`)

  const old = await run($, 'gallery', 'christmas')
  expect(old).toBe(`/christmas is now /seasons.\n${text}`)

  // The help names the new words.
  expect(await run($, 'nope')).toBe(
    'No scene "nope". /seasons [on|off|next|list|weather|gallery|preview <scene> <weather>|<scene>]: on, off, the next scene, the scenes of the season, the weather in Grieskirchen, all scenes of the year, a scene in a weather of your choice, or one scene until the next half hour.',
  )
})
