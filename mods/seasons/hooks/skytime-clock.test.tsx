import { expect, mock, test } from 'claude-code/testing'
import type { TestBody } from 'claude-code/testing'

import { sunTimes } from './astro'
import { SLOT_MS, viennaTime } from './calendar'

// Every state write the mod makes, by key and value, passed on to the kit's
// own state. Keys in `held` are answered here and not stored, so a write that
// changes nothing cannot redraw anything.
const watchWrites = (on: Parameters<TestBody>[1], held: Set<string> = new Set()) => {
  const writes: { key: string; value: unknown }[] = []
  on('state.set', (_, e, next) => {
    const event = e as unknown as { key: string; value: unknown }
    writes.push({ key: event.key, value: event.value })
    return held.has(event.key) ? { value: { isSet: true, version: 1 } } : next(e)
  })
  return writes
}

const BACKDROP = {
  plugin: 'seasons',
  component: 'Backdrop',
  surface: 'desktop',
  props: { scene: 'christmas-night', plugin: 'seasons', glass: false },
} as const

// Vienna local time in winter (CET) to UTC ms.
const cet = (y: number, mo: number, d: number, h: number, mi = 0): number => Date.UTC(y, mo - 1, d, h - 1, mi)

// What the engine answers beneath the mod, but the clock.
const quietWorld = (on: Parameters<TestBody>[1]) => {
  on('ui.toast', () => ({ value: undefined }))
  on('ui.log', () => ({ value: undefined }))
  on('session.usage', () => ({ value: { startedAt: 0, context: { window: 200_000, percent: 10 }, rateLimits: [] } }))
  on('theme.set', () => ({ value: { isDrawn: false, reason: 'a test draws no theme' } }))
  on('theme.clear', () => ({ value: { isDrawn: false, reason: 'a test draws no theme' } }))
}

const seasons = async ($: Parameters<TestBody>[0], args: string) =>
  (await $.command.run({ command: 'seasons', args } as Parameters<typeof $.command.run>[0])).text ?? ''

// How many steps the scene clock takes in 6 s of real time.
const stepsIn6s = async ($: Parameters<TestBody>[0], on: Parameters<TestBody>[1], now: number): Promise<number> => {
  const clock = mock.clock(on, { now })
  quietWorld(on)
  const writes = watchWrites(on)
  await seasons($, 'on')
  const before = writes.filter(w => w.key === 'tick').length
  await clock.advance(6000)
  const after = writes.filter(w => w.key === 'tick').length
  await seasons($, 'off')
  return after - before
}

test('in the quiet hours the scene moves at half speed', async ($, on) => {
  expect(viennaTime(cet(2026, 12, 9, 23)).hour).toBe(23)
  expect(await stepsIn6s($, on, cet(2026, 12, 9, 23))).toBe(4)
})

test('outside the quiet hours the scene moves at full speed', async ($, on) => {
  expect(await stepsIn6s($, on, cet(2026, 12, 9, 12))).toBe(8)
})

test('the desktop backdrop follows the sun with nothing else changing: a pinned scene goes from day to dusk', { timeoutMs: 60_000 }, async ($, on) => {
  // Dusk starts half an hour before sunset. From 2 minutes before to 2 minutes
  // after, in one half hour slot and short of the 5 minute weather read, so no
  // other value the backdrop reads is written.
  const duskStarts = Date.parse(sunTimes(cet(2026, 12, 9, 12)).sunset ?? '') - 30 * 60_000
  const start = duskStarts - 2 * 60_000
  expect(Math.floor(start / SLOT_MS)).toBe(Math.floor((start + 4 * 60_000) / SLOT_MS))
  const clock = mock.clock(on, { now: start })
  quietWorld(on)
  const held = new Set<string>()
  const writes = watchWrites(on, held)
  await seasons($, 'village')
  const desk = await $.ui.mount(BACKDROP)
  const svg = async () => String((await desk.find({ type: 'Svg' }))?.props.source ?? '')
  expect(await svg()).toContain('st-day')
  expect(await svg()).not.toContain('st-dusk')

  // From here on the scene is only written again as it is ('village'): keep
  // those writes out of the state, so only the sky can redraw the backdrop.
  held.add('shown')
  const before = writes.length
  await clock.advance(4 * 60_000)
  const later = writes.slice(before)
  expect(later.filter(w => w.key === 'shown').every(w => w.value === 'village')).toBe(true)
  expect([...new Set(later.map(w => w.key))].sort()).toEqual(['shown', 'skyKey', 'tick'])
  expect(await svg()).toContain('st-dusk')
  expect(await svg()).not.toContain('st-day')
  await desk.unmount()
  await seasons($, 'off')
})
