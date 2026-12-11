import { expect, test } from 'claude-code/testing'
import type { TestBody } from 'claude-code/testing'

type Engine = Parameters<TestBody>[0]
type On = Parameters<TestBody>[1]

// The scene choice and your events, through the mounted mod.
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
  props: { text: null, isManaged: false, isWorking: false, maxRows: 2, columns: 80 },
} as const

// Sun 13 Dec 2026, 15:00 in Vienna (UTC+1).
const BUMMEL = Date.UTC(2026, 11, 13, 14, 0)
// Wed 4 Nov 2026, 12:00 in Vienna.
const AUTUMN_WED = Date.UTC(2026, 10, 4, 11, 0)

const EVENTS = [
  { date: '2026-12-13', title: 'Gallspacher Bummel-Advent', scene: 'market', from: '14:00', to: '18:00' },
  { date: '05-04', title: 'Florianitag' },
]

const textOf = (node: unknown): string => {
  if (typeof node === 'string') return node
  if (Array.isArray(node)) return node.map(textOf).join('')
  if (node !== null && typeof node === 'object') {
    const element = node as { children?: unknown; props?: { children?: unknown } }
    return textOf(element.children ?? element.props?.children)
  }
  return ''
}

// The engine around /seasons: a clock, a home folder and the files in it.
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
  on('fs.write', () => ({ value: undefined }))
}

const weatherCache = (condition: string) =>
  JSON.stringify({
    version: 1,
    fetchedAt: Date.now(),
    lastAttemptAt: Date.now(),
    weather: { updatedAt: new Date().toISOString(), tempC: 6, condition, precipMmH: 1, windKmh: 5, windDeg: 270, forecast: [], warnings: [] },
  })

const run = async ($: Engine, args: string) =>
  (await $.command.run({ command: 'seasons', args } as Parameters<typeof $.command.run>[0])).text ?? ''

// Waits up to a second for a check to hold: the weather is read in the background.
const settle = async (check: () => Promise<boolean>) => {
  const timer = globalThis as unknown as { setTimeout: (done: () => void, ms: number) => void }
  for (let i = 0; i < 200 && !(await check()); i += 1) {
    await new Promise<void>(resolve => timer.setTimeout(resolve, 5))
  }
}

test('an event from events.json shows its scene, its pennant on band and desktop, and its title in the status line', async ($, on) => {
  engine(on, () => BUMMEL, { '/home/test/.claude/state/seasons/events.json': JSON.stringify({ events: EVENTS }) })

  await run($, 'on')
  const list = await run($, 'list')
  expect(list).toMatch(/▸ market:/)
  expect(list).toContain('Today: Gallspacher Bummel-Advent.')
  expect(list).toContain('An event shows market now.')

  const band = await $.ui.mount(BAND)
  const text = textOf(await band.find({ type: 'Box' }))
  await band.unmount()
  expect(text).toContain('▼▼▼')
  expect(text).toContain('Gallspacher Bummel-Advent')

  const desk = await $.ui.mount(BACKDROP)
  const svg = String((await desk.find({ type: 'Svg' }))?.props.source ?? '')
  await desk.unmount()
  expect(svg).toContain('>Gallspacher Bummel-Advent</text>')
  // Gold and green flags, not the red-white-red of a public holiday.
  expect(svg).toContain('fill="#3f9a5f"')
  expect(svg).not.toContain('fill="#d23f4a"/>')
  expect(svg.length).toBeLessThan(131_072)

  const status = await $.ui.mount(STATUS)
  expect((await status.find({ type: 'Text', text: /Weihnachten/ }))?.text).toMatch(/Tage bis Weihnachten · Gallspacher Bummel-Advent$/)
  await status.unmount()
})

test('without events.json nothing changes: the plain rotation and no event line', async ($, on) => {
  engine(on, () => BUMMEL, {})

  await run($, 'on')
  const list = await run($, 'list')
  expect(list).not.toContain('Today:')
  // Sunday 15:00 is not a weekend moment (the second half of the hour is): the whole Advent rotation.
  expect(list).not.toContain('*')

  const status = await $.ui.mount(STATUS)
  expect((await status.find({ type: 'Text', text: /Weihnachten/ }))?.text).toMatch(/Tage bis Weihnachten$/)
  await status.unmount()
})

test('real rain picks the rain scenes; /seasons list says why and marks them', async ($, on) => {
  engine(on, () => AUTUMN_WED, { '/home/test/.claude/state/seasons/weather.json': weatherCache('rain') })

  await run($, 'on')
  await settle(async () => /▸ (rainy-october|cafe-rain):/.test(await run($, 'list')))
  const list = await run($, 'list')
  expect(list).toMatch(/▸ (rainy-october|cafe-rain):/)
  expect(list).toContain('rainy-october: Rainy October day *')
  expect(list).toContain('cafe-rain: Café in the rain *')
  expect(list).not.toContain('windy-leaves: Windy autumn day *')
  expect(list).toContain('* Now: it rains in Grieskirchen, so the rain scenes take turns.')
})

test('in fog /seasons next steps through the whole season for the half hour, then the fog scene is back', async ($, on) => {
  let now = AUTUMN_WED
  engine(on, () => now, { '/home/test/.claude/state/seasons/weather.json': weatherCache('fog') })

  await run($, 'on')
  await settle(async () => /▸ foggy-forest:/.test(await run($, 'list')))
  expect(await run($, 'list')).toMatch(/▸ foggy-forest:/)
  expect(await run($, 'next')).toBe('Now showing Café in the rain.')
  expect(await run($, 'next')).toBe('Now showing Martini.')
  now += 30 * 60_000
  expect(await run($, 'list')).toMatch(/▸ foggy-forest:/)
})
