import { expect, test } from 'claude-code/testing'

import { checkBackdrop, checkBand, checkMounted } from '../check'
import { backdrop } from './backdrop'
import { band, SERVE, SNACKS } from './band'
import type { BandInput, Cell, LocalTime } from '../types'

test('gesunde-jause: every row fills the band exactly, at every width, height and step', { timeoutMs: 60_000 }, () => checkBand(band))

test('gesunde-jause: the mod draws the scene with the same rows', { timeoutMs: 60_000 }, ($, on) => checkMounted($, on, 'gesunde-jause', band))

test('gesunde-jause: the backdrop is a small, safe SVG', () => checkBackdrop(backdrop))

// Scene tests: snacks on the counter, the queue, kids walking off, night and small heights.

const at = (hour: number, minute = 0): LocalTime => ({ year: 2026, month: 12, day: 9, hour, minute })
const input = (more: Partial<BandInput> = {}): BandInput => ({
  columns: 80, maxRows: 5, tick: 20, step: 5, phase: 0, fill: 40, local: at(10), ...more,
})
const cells = (more: Partial<BandInput> = {}): Cell[][] => (band(input(more)) ?? []).map(row => row.cells)
const text = (more: Partial<BandInput> = {}): string => cells(more).map(row => row.map(c => c.ch).join('')).join('\n')
const KIDS = ['🧒', '👧', '👦', '🙋']
const count = (rows: Cell[][], glyphs: readonly string[]): number => rows.flat().filter(c => glyphs.includes(c.ch)).length

test('gesunde-jause: the counter shows snacks and its name, the shelf has water bottles', () => {
  expect(count(cells(), SNACKS)).toBeGreaterThan(5)
  expect(text()).toContain('Gesunde Jause')
  expect(text()).toContain('▮')
  expect(cells().flat().some(c => c.bg === '#68b022')).toBe(true)
})

test('gesunde-jause: the first kid raises a hand, the snack leaves the counter, then the queue moves up', () => {
  const serve = SERVE * 3
  expect(text({ tick: serve + 4 })).toContain('🙋')
  expect(count(cells({ tick: serve + 6, maxRows: 1 }), SNACKS)).toBeLessThan(count(cells({ tick: serve + 1, maxRows: 1 }), SNACKS))
  expect(text({ tick: serve })).not.toBe(text({ tick: serve + 2 }))
})

test('gesunde-jause: served kids walk off along the floor with their snack', () => {
  const floor = (tick: number): string => (cells({ tick, columns: 130 }).at(-1) ?? []).map(c => c.ch).join('')
  expect(KIDS.some(k => floor(20).includes(k))).toBe(true)
  expect(SNACKS.some(s => floor(20).includes(s))).toBe(true)
  expect(floor(20)).not.toBe(floor(21))
})

test('gesunde-jause: the fuller the context, the longer the queue', () => {
  const kids = (fill: number): number => count(cells({ columns: 160, maxRows: 1, fill, tick: 2 }), KIDS)
  expect(kids(100)).toBeGreaterThan(kids(0))
})

test('gesunde-jause: at night the shutter is down and nobody is there', () => {
  const rows = cells({ local: at(22) })
  expect(count(rows, KIDS)).toBe(0)
  // The counter row: the shutter is down, no snacks (the apple poster on the wall stays).
  const counter = rows.find(row => row.map(c => c.ch).join('').includes('Geschlossen')) ?? []
  expect(counter.length).toBe(80)
  expect(count([counter], SNACKS)).toBe(0)
  expect(rows.flat().some(c => c.star === true && c.view === true)).toBe(true)
})

test('gesunde-jause: one to three rows still show snacks and kids', () => {
  for (const maxRows of [1, 2, 3]) {
    const rows = cells({ maxRows, columns: 40 })
    expect(rows.length).toBe(maxRows)
    expect(count(rows, SNACKS)).toBeGreaterThan(0)
    expect(count(rows, KIDS)).toBeGreaterThan(0)
  }
  expect(band(input({ columns: 23 }))).toBeNull()
})
