import { expect, test } from 'claude-code/testing'

import { band as beeMeadowBand } from './scenes/bee-meadow/band'

// The mod with the weather layer on top, as the terminal and desktop draw it.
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

const RAIN = { tempC: 9, condition: 'rain', precipMmH: 3, windKmh: 40, gustKmh: 80, windDeg: 270 }
// Mid-December, midday in Vienna.
const NOW = Date.UTC(2026, 11, 14, 11)

const textOf = (node: unknown): string => {
  if (typeof node === 'string') return node
  if (Array.isArray(node)) return node.map(textOf).join('')
  if (node !== null && typeof node === 'object') {
    const element = node as { children?: unknown; props?: { children?: unknown } }
    return textOf(element.children ?? element.props?.children)
  }
  return ''
}

test('with real rain stored, the band rains slanted with the wind and the desktop rains too', async ($, on) => {
  on('state.get', (_, e) => ({
    value: { value: e.key === 'isOn' ? true : e.key === 'sky' ? RAIN : e.key === 'tick' ? 30 : 0, version: 1 },
  }))
  on('clock.now', () => ({ value: NOW }))

  const ui = await $.ui.mount(BAND)
  const text = textOf(await ui.find({ type: 'Box' }))
  await ui.unmount()
  // West wind: the streaks lean right.
  expect(Array.from(text).filter(ch => ch === '╲').length).toBeGreaterThan(5)

  const desk = await $.ui.mount(BACKDROP)
  const svg = String((await desk.find({ type: 'Svg' }))?.props.source ?? '')
  await desk.unmount()
  expect(svg).toContain('fx-rain')
  expect(svg).toContain('fx-gust')
  expect(svg.length).toBeLessThan(131_072)
})

test('without weather a scene with no snow of its own is drawn exactly as the scene gives it', async ($, on) => {
  on('state.get', (_, e) => ({
    value: { value: e.key === 'isOn' ? true : e.key === 'shown' ? 'bee-meadow' : e.key === 'sky' ? null : e.key === 'tick' ? 30 : 0, version: 1 },
  }))
  on('clock.now', () => ({ value: NOW }))

  const ui = await $.ui.mount(BAND)
  const rows = beeMeadowBand({ columns: 120, maxRows: 6, tick: 30, step: 7, phase: 0, fill: 0, local: { year: 2026, month: 12, day: 14, hour: 12, minute: 0 } }) ?? []
  for (const row of rows) {
    expect(textOf((await ui.find({ key: row.key }))?.children)).toBe(row.cells.map(cell => cell.ch).join(''))
  }
  await ui.unmount()
})

test('/seasons on reads the cached Grieskirchen weather into the state, without holding up the command', async ($, on) => {
  const written: { key: string; value: unknown }[] = []
  const cache = JSON.stringify({
    version: 1,
    fetchedAt: Date.now(),
    lastAttemptAt: Date.now(),
    weather: { updatedAt: new Date().toISOString(), tempC: -4, condition: 'snow', precipMmH: 1.2, windKmh: 20, gustKmh: 30, windDeg: 90, forecast: [], warnings: [] },
  })
  let reads = 0
  on('state.get', () => ({ value: { value: 0, version: 1 } }))
  on('state.set', (_, e) => {
    const event = e as unknown as { key: string; value: unknown }
    written.push({ key: event.key, value: event.value })
    return { value: { isSet: true, version: 2 } }
  })
  on('clock.now', () => ({ value: NOW }))
  on('env.get', () => ({ value: '/home/test' }))
  on('fs.read', () => {
    reads += 1
    return { value: cache }
  })

  const answer = await $.command.run({ command: 'seasons', args: 'on' } as Parameters<typeof $.command.run>[0])
  expect(JSON.stringify(answer)).toContain('Seasonal scene on')

  // The weather is read in the background: wait for it, up to a second.
  const timer = globalThis as unknown as { setTimeout: (done: () => void, ms: number) => void }
  for (let i = 0; i < 200 && !written.some(w => w.key === 'sky'); i += 1) {
    await new Promise<void>(resolve => timer.setTimeout(resolve, 5))
  }
  expect(reads).toBeGreaterThan(0)
  expect(written.find(w => w.key === 'sky')?.value).toEqual({ tempC: -4, condition: 'snow', precipMmH: 1.2, windKmh: 20, gustKmh: 30, windDeg: 90 })
})
