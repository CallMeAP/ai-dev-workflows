import { expect, test } from 'claude-code/testing'

import { checkBackdrop, checkBand, checkMounted } from '../check'
import { backdrop } from './backdrop'
import { band, stopping } from './band'
import type { BandInput, Cell, LocalTime } from '../types'

test('schulweg: every row fills the band exactly, at every width, height and step', { timeoutMs: 60_000 }, () => checkBand(band))

test('schulweg: the mod draws the scene with the same rows', { timeoutMs: 60_000 }, ($, on) => checkMounted($, on, 'schulweg', band))

test('schulweg: the backdrop is a small, safe SVG', () => checkBackdrop(backdrop))

// Scene tests: kids, the guard and the car, the sun, night and small heights.

const at = (hour: number, minute = 0): LocalTime => ({ year: 2026, month: 12, day: 9, hour, minute })
const input = (more: Partial<BandInput> = {}): BandInput => ({
  columns: 80, maxRows: 5, tick: 4, step: 1, phase: 0, fill: 40, local: at(7, 30), ...more,
})
const cells = (more: Partial<BandInput> = {}): Cell[][] => (band(input(more)) ?? []).map(row => row.cells)
const text = (more: Partial<BandInput> = {}): string => cells(more).map(row => row.map(c => c.ch).join('')).join('\n')

test('schulweg: kids with backpacks walk to the school and move with the tick', () => {
  for (const columns of [40, 80, 130, 160]) {
    expect(text({ columns })).toContain('🎒')
    expect(text({ columns })).toContain('SCHULE')
  }
  expect(text({ tick: 4 })).not.toBe(text({ tick: 6 }))
})

test('schulweg: the guard holds the stop sign up while the car waits, then lowers it', () => {
  const up = Array.from({ length: 40 }, (_, tick) => tick).filter(stopping)
  expect(up.length).toBeGreaterThan(5)
  expect(up.length).toBeLessThan(40)
  expect(text({ tick: up[3] as number })).toContain('🛑')
  expect(text({ tick: 2 })).not.toContain('🛑')
  expect(text({ tick: 2 })).toContain('🧍')
  // The car stands still while the sign is up.
  const car = (tick: number): number => (cells({ tick }).at(-1) ?? []).findIndex(c => ['🚗', '🚌', '🚙'].includes(c.ch))
  expect(car(16)).toBe(car(22))
  expect(car(4)).not.toBe(car(8))
})

test('schulweg: the sun climbs with the morning', () => {
  const sunRow = (local: LocalTime): number => cells({ maxRows: 8, local }).findIndex(row => row.some(c => c.ch === '●' && c.color === '#ffd36b'))
  expect(sunRow(at(6, 0))).toBeGreaterThan(sunRow(at(7, 30)))
})

test('schulweg: at night the street is empty, the moon is up and windows glow', () => {
  const night = text({ maxRows: 6, local: at(22) })
  expect(night).toContain('🌙')
  expect(night).not.toContain('🎒')
  expect(night).not.toContain('🧍')
  expect(cells({ maxRows: 6, local: at(22) }).flat().some(c => c.ch === '█' && c.color === '#ffd36b')).toBe(true)
})

test('schulweg: the fuller the context, the more kids are on the way', () => {
  const kids = (fill: number): number => cells({ columns: 160, fill }).flat().filter(c => c.ch === '🎒' || c.ch === '🛴').length
  expect(kids(100)).toBeGreaterThan(kids(0))
})

test('schulweg: one to three rows still show kids, the zebra and the school', () => {
  for (const maxRows of [1, 2, 3]) {
    const rows = cells({ maxRows, columns: 40 })
    expect(rows.length).toBe(maxRows)
    expect(rows.flat().some(c => c.ch === '█' && c.color === '#f4f4f4')).toBe(true)
  }
  expect(text({ maxRows: 1, columns: 40 })).toContain('🏫')
  expect(band(input({ columns: 23 }))).toBeNull()
})
