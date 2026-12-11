import { expect, test } from 'claude-code/testing'
import type { TestBody } from 'claude-code/testing'

import { backdrop as goldenForestBackdrop } from './scenes/golden-forest/backdrop'
import { band as hauntedHouseBand } from './scenes/haunted-house/band'
import { viennaTime } from './calendar'
import { MOON_EMOJI, sceneClock, skyTimeAt } from './skytime'

// The mod with the real sky on top, as the terminal and desktop draw it.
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

// 8 Dec 2026 (Mariä Empfängnis), 22:30 in Vienna: night, in the default quiet hours.
const HOLIDAY_NIGHT = Date.UTC(2026, 11, 8, 21, 30)
// 9 Dec 2026, 16:20 in Vienna: dusk.
const DUSK = Date.UTC(2026, 11, 9, 15, 20)

const textOf = (node: unknown): string => {
  if (typeof node === 'string') return node
  if (Array.isArray(node)) return node.map(textOf).join('')
  if (node !== null && typeof node === 'object') {
    const element = node as { children?: unknown; props?: { children?: unknown } }
    return textOf(element.children ?? element.props?.children)
  }
  return ''
}

const seed = (shownId: string) => (_: unknown, e: { key: string }) => ({
  value: { value: e.key === 'isOn' ? true : e.key === 'shown' ? shownId : e.key === 'sky' ? null : e.key === 'tick' ? 30 : e.key === 'frostSince' ? null : 0, version: 1 },
})

const backdropAt = async ($: Parameters<TestBody>[0], on: Parameters<TestBody>[1], ms: number, id: string): Promise<string> => {
  on('state.get', seed(id))
  on('clock.now', () => ({ value: ms }))
  const desk = await $.ui.mount(BACKDROP)
  const svg = String((await desk.find({ type: 'Svg' }))?.props.source ?? '')
  await desk.unmount()
  return svg
}

test('on a holiday night in the quiet hours the desktop hangs the pennants, shows the real moon and dims', async ($, on) => {
  const svg = await backdropAt($, on, HOLIDAY_NIGHT, 'village')
  expect(svg).toContain('>Mariä Empfängnis</text>')
  expect(svg).toContain('st-quiet')
  // About a day after the new moon: the village moon is nearly all in shadow.
  expect(svg).toContain('st-moon')
  expect(svg.length).toBeLessThan(131_072)
})

test('quiet hours can be switched off in the settings', { options: { quietHours: 'off' } }, async ($, on) => {
  const svg = await backdropAt($, on, HOLIDAY_NIGHT, 'village')
  expect(svg).not.toContain('st-quiet')
  expect(svg).toContain('st-holiday')
})

test('own quiet hours from the settings are used', { options: { quietHours: '16:00-17:00' } }, async ($, on) => {
  expect(await backdropAt($, on, DUSK, 'village')).toContain('st-quiet')
})

test('at dusk the desktop is tinted and a scene with its own light is drawn at the sun clock', async ($, on) => {
  expect(await backdropAt($, on, DUSK, 'village')).toContain('st-dusk')
  // golden-forest at 16:20 on a December day: evening light (its 17:00 to 20:00) on the sun clock.
  const clock = sceneClock('golden-forest', DUSK)
  expect(clock.hour).toBeGreaterThanOrEqual(17)
  expect(clock.hour).toBeLessThan(20)
})

test('the mounted backdrop of a scene with its own light is drawn at the sun clock, not the wall clock', async ($, on) => {
  const atSun = goldenForestBackdrop({ fill: 0, local: sceneClock('golden-forest', DUSK) })
  const atWall = goldenForestBackdrop({ fill: 0, local: viennaTime(DUSK) })
  expect(atSun).not.toBe(atWall)
  const svg = await backdropAt($, on, DUSK, 'golden-forest')
  expect(svg.startsWith(atSun.slice(0, atSun.lastIndexOf('</svg>')))).toBe(true)
})

test('the band on a holiday night: the pennant and the real moon in place of the scene\'s', async ($, on) => {
  on('state.get', seed('haunted-house'))
  on('clock.now', () => ({ value: HOLIDAY_NIGHT }))
  const ui = await $.ui.mount(BAND)
  const text = textOf(await ui.find({ type: 'Box' }))
  await ui.unmount()
  expect(text).toContain('▼▼▼')
  const moon = MOON_EMOJI[skyTimeAt(HOLIDAY_NIGHT, null).moonName]
  // The scene itself draws a full moon at this hour; about a day after new moon the real one is not full.
  const plain = (hauntedHouseBand({ columns: 120, maxRows: 6, tick: 30, step: 7, phase: 0, fill: 0, local: viennaTime(HOLIDAY_NIGHT) }) ?? [])
    .map(row => row.cells.map(cell => cell.ch).join(''))
    .join('')
  expect(plain.includes('🌕') || plain.includes('🌙')).toBe(true)
  expect(moon).not.toBe('🌕')
  expect(text).toContain(moon)
  expect(text).not.toContain('🌕')
})
