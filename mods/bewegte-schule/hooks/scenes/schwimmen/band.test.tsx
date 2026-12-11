import { expect, test } from 'claude-code/testing'

import { checkBackdrop, checkBand, checkMounted } from '../check'
import { backdrop } from './backdrop'
import { band, clockFace, layout, swimmersPerLane, whistling } from './band'
import type { BandInput, Cell, LocalTime } from '../types'

test('schwimmen: every row fills the band exactly, at every width, height and step', { timeoutMs: 60_000 }, () => checkBand(band))

test('schwimmen: the mod draws the scene with the same rows', { timeoutMs: 60_000 }, ($, on) => checkMounted($, on, 'schwimmen', band))

test('schwimmen: the backdrop is a small, safe SVG', () => checkBackdrop(backdrop))

// Scene tests: the pool, the kids, the teacher, day and night, small heights.

const at = (hour: number): LocalTime => ({ year: 2026, month: 12, day: 9, hour, minute: 30 })
const input = (more: Partial<BandInput> = {}): BandInput => ({
  columns: 80, maxRows: 5, tick: 4, step: 1, phase: 0, fill: 40, local: at(10), ...more,
})
const cells = (more: Partial<BandInput> = {}): Cell[][] => (band(input(more)) ?? []).map(row => row.cells)
const text = (more: Partial<BandInput> = {}): string => cells(more).map(row => row.map(c => c.ch).join('')).join('\n')
const kids = (more: Partial<BandInput> = {}): number => (text(more).match(/[👧👦🧒🏊]/gu) ?? []).length

test('schwimmen: water comes first, then the deck, the wall and the ceiling', () => {
  expect(layout(1)).toEqual(['lane0'])
  expect(layout(2)).toEqual(['deck', 'lane0'])
  expect(layout(5)[0]).toBe('wall')
  expect(layout(6)[0]).toBe('ceiling')
  expect(layout(40).length).toBe(9)
  expect((band(input({ maxRows: 1 })) ?? []).map(r => r.key)).toEqual(['lane0'])
})

test('schwimmen: kids swim in every lane, more as the context fills', () => {
  expect(kids({ maxRows: 1 })).toBeGreaterThanOrEqual(1)
  expect(swimmersPerLane(130, 80)).toBeGreaterThan(swimmersPerLane(130, 10))
  // Lanes swim in turns: at one tick or another, each style shows up.
  const all = [0, 1, 2, 3, 4, 5, 6, 7].map(tick => cells({ columns: 160, maxRows: 9, tick, fill: 90 }).flat())
  const flat = all.flat()
  expect(flat.some(c => c.ch === '◖' && c.color === '#f28c28')).toBe(true)
  expect(kids({ columns: 160, maxRows: 9, fill: 90 })).toBeGreaterThanOrEqual(6)
})

test('schwimmen: the swimmers move with the tick', () => {
  const frames = new Set([0, 2, 4, 6].map(tick => text({ tick, maxRows: 3 })))
  expect(frames.size).toBe(4)
})

test('schwimmen: lane ropes with red floats at the ends', () => {
  const rows = band(input({ maxRows: 4 })) ?? []
  const rope = rows.find(r => r.key === 'rope0')?.cells ?? []
  expect(rope[0]?.color).toBe('#c50c1f')
  expect(rope[40]?.ch).toMatch(/[●•]/)
})

test('schwimmen: the teacher blows the whistle now and then', () => {
  expect(whistling(0)).toBe(true)
  expect(whistling(8)).toBe(false)
  expect(text({ tick: 1, maxRows: 6 })).toMatch(/🧑/u)
  expect(text({ tick: 1, maxRows: 6 })).toMatch(/[♪♫]/)
  expect(text({ tick: 8, maxRows: 6 })).not.toMatch(/[♪♫]/)
})

test('schwimmen: the wall clock shows the hour', () => {
  expect(clockFace(null)).toBe('🕙')
  expect(clockFace(at(12))).toBe('🕛')
  expect(clockFace(at(9))).toBe('🕘')
  expect(text({ maxRows: 6, local: at(9) })).toContain('🕘')
})

test('schwimmen: at night the pool is empty and still', () => {
  expect(kids({ local: at(22), maxRows: 9, columns: 130 })).toBe(0)
  const night = cells({ local: at(22), maxRows: 9, columns: 130 }).flat()
  expect(night.some(c => c.star === true)).toBe(true)
})
