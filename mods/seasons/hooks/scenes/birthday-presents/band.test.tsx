import { expect, test } from 'claude-code/testing'

import { checkBackdrop, checkBand, checkMounted } from '../check'
import { backdrop } from './backdrop'
import { band, PER, progress, REST } from './band'
import type { BandInput, Cell, LocalTime } from '../types'

test('birthday-presents: every row fills the band exactly, at every width, height and step', { timeoutMs: 60_000 }, () => checkBand(band))

test('birthday-presents: the mod draws the scene with the same rows', { timeoutMs: 60_000 }, ($, on) => checkMounted($, on, 'birthday-presents', band))

test('birthday-presents: the backdrop is a small, safe SVG', () => checkBackdrop(backdrop))

// Scene tests: presents open one by one, the gifts show, paper flies, the floor fills.

const at = (hour: number): LocalTime => ({ year: 2027, month: 4, day: 5, hour, minute: 0 })
const input = (more: Partial<BandInput> = {}): BandInput => ({
  columns: 80, maxRows: 5, tick: 0, step: 0, phase: 0, fill: 0, local: at(18), ...more,
})
const cells = (more: Partial<BandInput> = {}): Cell[][] => (band(input(more)) ?? []).map(row => row.cells)
const GIFTS = ['🧸', '🎮', '📚', '🎸', '🪁', '🎨', '🚂', '🧩', '🔭', '🎧', '🎲', '🛼']
const gifts = (rows: Cell[][]): number => rows.flat().filter(c => GIFTS.includes(c.ch)).length

test('birthday-presents: the presents open one after another, then all are wrapped again', () => {
  // 80 columns: 5 presents.
  expect(gifts(cells({ tick: 0 }))).toBe(0)
  expect(gifts(cells({ tick: PER + 4 }))).toBe(2)
  expect(gifts(cells({ tick: 3 * PER + 5 }))).toBe(4)
  expect(gifts(cells({ tick: 5 * PER + 1 }))).toBe(5)
  expect(gifts(cells({ tick: 5 * PER + REST }))).toBe(0)
  for (let tick = 0; tick < 5 * PER + REST; tick += 1) {
    const { current } = progress(tick, 5, false)
    expect(gifts(cells({ tick }))).toBeGreaterThanOrEqual(current)
  }
})

test('birthday-presents: the bow pops and paper flies while a present opens', () => {
  const tiles = ['▘', '▝', '▖', '▗', '∗', '~']
  // Above the boxes only (no floor row at 3 rows).
  const flying = (tick: number): number => cells({ tick, maxRows: 3 }).flat().filter(c => tiles.includes(c.ch)).length
  expect(flying(0)).toBe(0)
  expect(flying(3)).toBeGreaterThan(0)
  expect(flying(6)).toBeGreaterThan(0)
  expect(cells({ tick: 6 }).flat().some(c => c.ch === '✨')).toBe(true)
})

test('birthday-presents: after midnight all presents stay open and nothing moves', () => {
  const night = (tick: number, step: number) => JSON.stringify(band(input({ tick, step, local: at(2) })))
  expect(gifts(cells({ local: at(2) }))).toBe(5)
  expect(night(3, 0)).toBe(night(30, 7))
  expect(night(3, 1)).toBe(night(3, 2))
})

test('birthday-presents: the fuller the context, the more paper on the floor', () => {
  const floor = (fill: number): number => (cells({ fill, columns: 130 }).at(-1) ?? []).filter(c => ['▘', '▝', '▖', '▗'].includes(c.ch)).length
  expect(floor(95)).toBeGreaterThan(floor(5) + 8)
})

test('birthday-presents: two rows still show bows, ribbons and a window', () => {
  const rows = cells({ maxRows: 2, columns: 40 })
  expect(rows.length).toBe(2)
  expect(rows[0]?.some(c => c.ch === '◣')).toBe(true)
  expect(rows[0]?.some(c => c.bg === '#1b2138' || c.bg === '#2c3653')).toBe(true)
  expect(rows[1]?.some(c => c.bg === '#e3b23c')).toBe(true)
  expect(band(input({ columns: 23 }))).toBeNull()
  expect(band(input({ maxRows: 1 }))).toBeNull()
})

test('birthday-presents: the desktop gets more paper with the context and opens everything late', () => {
  const rects = (svg: string): number => svg.split('<rect').length
  expect(rects(backdrop({ fill: 90, local: null }))).toBeGreaterThan(rects(backdrop({ fill: 10, local: null })) + 20)
  expect(backdrop({ fill: 40, local: at(18) })).toContain('class="ld"')
  expect(backdrop({ fill: 40, local: at(2) })).not.toContain('class="ld"')
  // Reduced motion: lids and glow stand still, the glow is off.
  const calm = backdrop({ fill: 40, local: null })
  expect(calm).toMatch(/prefers-reduced-motion[^}]*\.ld[^}]*animation:none/)
  expect(calm).toMatch(/prefers-reduced-motion[^@]*\.gw\{animation:none;opacity:0\}/)
})
