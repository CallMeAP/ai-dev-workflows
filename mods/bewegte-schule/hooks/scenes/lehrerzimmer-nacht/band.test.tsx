import { expect, test } from 'claude-code/testing'

import { checkBackdrop, checkBand, checkMounted } from '../check'
import { backdrop } from './backdrop'
import { band, clockOf, countAt, envelopeAt, FLY, PERIOD, stretchingAt } from './band'
import type { BandInput, Cell, LocalTime } from '../types'

test('lehrerzimmer-nacht: every row fills the band exactly, at every width, height and step', { timeoutMs: 60_000 }, () => checkBand(band))

test('lehrerzimmer-nacht: the mod draws the scene with the same rows', { timeoutMs: 60_000 }, ($, on) => checkMounted($, on, 'lehrerzimmer-nacht', band))

test('lehrerzimmer-nacht: the backdrop is a small, safe SVG', () => checkBackdrop(backdrop))

// Scene tests: the lit window, the envelopes and the counter, the clock, small heights.

const at = (hour: number, minute = 0): LocalTime => ({ year: 2026, month: 12, day: 9, hour, minute })
const input = (more: Partial<BandInput> = {}): BandInput => ({
  columns: 80, maxRows: 5, tick: 4, step: 1, phase: 0, fill: 40, local: at(22), ...more,
})
const cells = (more: Partial<BandInput> = {}): Cell[] => (band(input(more)) ?? []).flatMap(row => row.cells)
const text = (more: Partial<BandInput> = {}): string => (band(input(more)) ?? []).map(row => row.cells.map(c => c.ch).join('')).join('\n')

test('lehrerzimmer-nacht: one window is lit, someone works there at a laptop', () => {
  for (const columns of [40, 80, 130, 160]) {
    const all = cells({ columns })
    expect(all.filter(c => c.ch === '💻').length).toBe(1)
    expect(all.some(c => c.ch === '🧑' || c.ch === '🙆')).toBe(true)
  }
})

test('lehrerzimmer-nacht: now and then the person stands up to stretch', () => {
  const ticks = Array.from({ length: 80 }, (_, t) => t)
  expect(ticks.some(stretchingAt)).toBe(true)
  expect(ticks.filter(stretchingAt).length).toBeLessThan(20)
  const stretch = ticks.find(stretchingAt) as number
  expect(cells({ tick: stretch }).some(c => c.ch === '🙆')).toBe(true)
  expect(cells({ tick: 0 }).some(c => c.ch === '🧑')).toBe(true)
})

test('lehrerzimmer-nacht: the envelope counter only goes up, and ticks up now and then', () => {
  let last = countAt(0)
  for (let tick = 1; tick < 2000; tick += 1) {
    const now = countAt(tick)
    expect(now === last || now === last + 1).toBe(true)
    last = now
  }
  expect(countAt(2000) - countAt(0)).toBeGreaterThan(40)
  expect(countAt(2000) - countAt(0)).toBeLessThan(2000 / PERIOD + 1)
})

test('lehrerzimmer-nacht: an envelope flies in before the counter goes up, and the band shows the count', () => {
  const up = Array.from({ length: 300 }, (_, t) => t + 1).find(t => countAt(t) > countAt(t - 1)) as number
  expect(envelopeAt(up - 1)).toBe(FLY - 1)
  expect(envelopeAt(up)).toBeNull()
  expect(cells({ tick: up - 2 }).some(c => c.ch === '📩')).toBe(true)
  for (const maxRows of [1, 3, 8]) {
    expect(text({ tick: up, maxRows })).toContain(`📥 ${countAt(up)}`)
  }
})

test('lehrerzimmer-nacht: the school clock shows the Vienna hour', () => {
  expect(clockOf(at(22))).toBe('🕙')
  expect(clockOf(at(6, 30))).toBe('🕡')
  expect(clockOf(at(0))).toBe('🕛')
  expect(text({ maxRows: 6, local: at(23) })).toContain('🕚')
})

test('lehrerzimmer-nacht: stars twinkle, a cat walks by, and the night is not frozen', () => {
  expect(cells().some(c => c.star === true)).toBe(true)
  expect(text({ tick: 4 })).not.toBe(text({ tick: 5 }))
  const catSeen = Array.from({ length: 60 }, (_, t) => t).some(tick => cells({ tick }).some(c => c.ch === '🐈'))
  expect(catSeen).toBe(true)
})

test('lehrerzimmer-nacht: the fuller the context, the more computers glow in standby', () => {
  const glow = (fill: number): number => cells({ columns: 160, fill }).filter(c => c.bg === '#2a3d66').length
  expect(glow(100)).toBeGreaterThan(glow(0))
})

test('lehrerzimmer-nacht: at dusk the sky is lighter than at midnight', () => {
  const top = (local: LocalTime): string | undefined => band(input({ maxRows: 6, local }))?.[0]?.cells[0]?.bg
  expect(top(at(17))).not.toBe(top(at(23)))
  expect(backdrop({ fill: 0, local: at(17) })).not.toBe(backdrop({ fill: 0, local: at(23) }))
})

test('lehrerzimmer-nacht: one to three rows still show the lit window and the counter', () => {
  for (const maxRows of [1, 2, 3]) {
    const rows = band(input({ maxRows, columns: 40 })) ?? []
    expect(rows.length).toBe(maxRows)
    expect(rows.flatMap(row => row.cells).some(c => c.ch === '💻')).toBe(true)
    expect(rows.flatMap(row => row.cells).some(c => c.ch === '📥')).toBe(true)
  }
  expect(band(input({ columns: 23 }))).toBeNull()
})
