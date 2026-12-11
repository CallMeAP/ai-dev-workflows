import { expect, test } from 'claude-code/testing'

import { checkBackdrop, checkBand, checkMounted } from '../check'
import { backdrop } from './backdrop'
import { along, band, followers, isNight, layout } from './band'
import type { BandInput, Cell, LocalTime } from '../types'

test('wintersportwoche: every row fills the band exactly, at every width, height and step', { timeoutMs: 60_000 }, () => checkBand(band))

test('wintersportwoche: the mod draws the scene with the same rows', { timeoutMs: 60_000 }, ($, on) => checkMounted($, on, 'wintersportwoche', band))

test('wintersportwoche: the backdrop is a small, safe SVG', () => checkBackdrop(backdrop))

// Scene tests: the ski course, the lift, the snow, day and night, small heights.

const at = (hour: number): LocalTime => ({ year: 2026, month: 12, day: 9, hour, minute: 30 })
const input = (more: Partial<BandInput> = {}): BandInput => ({
  columns: 80, maxRows: 6, tick: 4, step: 1, phase: 0, fill: 40, local: at(10), ...more,
})
const cells = (more: Partial<BandInput> = {}): Cell[][] => (band(input(more)) ?? []).map(row => row.cells)
const text = (more: Partial<BandInput> = {}): string => cells(more).map(row => row.map(c => c.ch).join('')).join('\n')
const count = (s: string, re: RegExp): number => (s.match(re) ?? []).length

test('wintersportwoche: the slope comes first, then the mountains, the foot and the sky', () => {
  expect(layout(1)).toEqual(['slope0'])
  expect(layout(2)).toEqual(['peaks', 'slope0'])
  expect(layout(5)).toContain('base')
  expect(layout(40).length).toBe(8)
})

test('wintersportwoche: the instructor leads a line of kids in the snowplough', () => {
  for (const maxRows of [1, 3, 8]) {
    const t = text({ maxRows, columns: 130 })
    expect(count(t, /🧑/gu)).toBe(1)
    expect(count(t, /∧/g)).toBeGreaterThanOrEqual(3)
  }
  const tips = cells({ columns: 130, maxRows: 8 }).flat().filter(c => c.ch === '∧')
  expect(tips.some(c => c.color === '#c50c1f')).toBe(true)
  expect(followers(130, 90)).toBeGreaterThan(followers(130, 10))
})

test('wintersportwoche: the line turns at the end of each row', () => {
  expect(along(0, 10, 2)).toEqual({ row: 0, x: 0, dir: 1 })
  expect(along(9, 10, 2)).toEqual({ row: 0, x: 9, dir: 1 })
  expect(along(10, 10, 2)).toEqual({ row: 1, x: 9, dir: -1 })
  expect(along(20, 10, 2)).toEqual({ row: 0, x: 0, dir: 1 })
  expect(along(-1, 10, 2)).toEqual({ row: 1, x: 0, dir: -1 })
})

test('wintersportwoche: the T-bar lift pulls kids up when the band is wide enough', () => {
  const t = text({ columns: 100, maxRows: 8 })
  expect(t).toContain('╱')
  expect(t).toMatch(/T[👧👦🧒]/u)
  expect(text({ columns: 40, maxRows: 8 })).not.toContain('╱')
})

test('wintersportwoche: the course moves with the tick and it keeps snowing', () => {
  const frames = new Set([0, 1, 2, 3].map(tick => text({ tick })))
  expect(frames.size).toBe(4)
  expect(count(text({ fill: 100, maxRows: 8 }), /[❅·]/g)).toBeGreaterThan(count(text({ fill: 0, maxRows: 8 }), /[❅·]/g))
})

test('wintersportwoche: at night the slope is empty, the moon and the stars are up', () => {
  expect(isNight(at(21))).toBe(true)
  expect(isNight(null)).toBe(false)
  const t = text({ local: at(21), maxRows: 8, columns: 100 })
  expect(t).not.toMatch(/[🧑👧👦🧒]/u)
  expect(t).toContain('🌙')
  expect(cells({ local: at(21), maxRows: 8 }).flat().some(c => c.star === true)).toBe(true)
})
