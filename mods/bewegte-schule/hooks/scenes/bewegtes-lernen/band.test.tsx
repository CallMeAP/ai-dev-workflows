import { expect, test } from 'claude-code/testing'

import { checkBackdrop, checkBand, checkMounted } from '../check'
import { backdrop } from './backdrop'
import { band, CLIPBOARD, fieldCount, FIELDS, HEDGEHOG, hopOf, MAGENTA, TEACHER } from './band'
import type { BandInput, Cell, LocalTime } from '../types'

test('bewegtes-lernen: every row fills the band exactly, at every width, height and step', { timeoutMs: 60_000 }, () => checkBand(band))

test('bewegtes-lernen: the mod draws the scene with the same rows', { timeoutMs: 60_000 }, ($, on) => checkMounted($, on, 'bewegtes-lernen', band))

test('bewegtes-lernen: the backdrop is a small, safe SVG', () => checkBackdrop(backdrop))

// Scene tests: the number fields, the hopping, the stations, the teacher and the night.

const at = (hour: number): LocalTime => ({ year: 2027, month: 5, day: 12, hour, minute: 0 })
const input = (more: Partial<BandInput> = {}): BandInput => ({
  columns: 80, maxRows: 5, tick: 4, step: 1, phase: 0, fill: 40, local: at(10), ...more,
})
const cells = (more: Partial<BandInput> = {}): Cell[][] => (band(input(more)) ?? []).map(row => row.cells)
const text = (rows: Cell[][]): string => rows.map(row => row.map(c => c.ch).join('')).join('\n')
const meadow = (more: Partial<BandInput> = {}): Cell[] => (band(input(more)) ?? []).find(r => r.key === 'meadow')?.cells ?? []
// The digits drawn on the coloured fields, in order.
const digits = (row: Cell[]): string => row.filter(c => FIELDS.includes(c.bg as (typeof FIELDS)[number]) && /\d/.test(c.ch)).map(c => c.ch).join('')

test('bewegtes-lernen: the number fields run from 1 to 10 at 80 columns, fewer when narrow', () => {
  expect(fieldCount(80)).toBe(10)
  expect(fieldCount(24)).toBe(3)
  expect(digits(meadow({ local: at(22) }))).toBe('12345678910')
  expect(digits(meadow({ columns: 40, local: at(22) }))).toBe('12345')
})

test('bewegtes-lernen: a kid hops along the fields, in the air every other tick', () => {
  const field = (tick: number): number => hopOf(tick, 10).field
  expect(field(0)).toBe(0)
  expect(field(4)).toBe(2)
  expect(hopOf(1, 10).air).toBe(true)
  expect(hopOf(2, 10).air).toBe(false)
  const kidRow = (tick: number): string | undefined =>
    (band(input({ tick, columns: 60 })) ?? []).find(r => r.cells.some(c => c.ch === '🧒'))?.key
  expect(kidRow(10)).toBe('people')
  expect(kidRow(11)).toBe('horizon')
  // In front of the school the jump stays in the people row.
  expect(kidRow(3)).toBe('people')
})

test('bewegtes-lernen: wobble board tilts, Sitzball and teacher with clipboard are there', () => {
  const board = (tick: number): string => meadow({ tick }).filter(c => c.color === '#c08a52').map(c => c.ch).join('')
  expect(board(0)).not.toBe(board(2))
  expect(meadow({ columns: 130 }).some(c => c.color === MAGENTA)).toBe(true)
  const all = text(cells({ columns: 130, maxRows: 7 }))
  expect(all).toContain(TEACHER)
  expect(all).toContain(CLIPBOARD)
  expect(all).toContain('🌞')
})

test('bewegtes-lernen: at night the meadow is empty and a hedgehog wanders', () => {
  const night = text(cells({ local: at(22), maxRows: 6 }))
  expect(night).toContain(HEDGEHOG)
  expect(night).not.toContain(TEACHER)
  expect(night).toContain('🌙')
  expect(backdrop({ fill: 40, local: at(22) })).not.toContain('class="hop')
  expect(backdrop({ fill: 40, local: at(10) })).toContain('class="hop')
})

test('bewegtes-lernen: a fuller context brings more flowers', () => {
  const flowers = (fill: number): number => meadow({ columns: 160, fill }).filter(c => c.ch === '✿').length
  expect(flowers(100)).toBeGreaterThan(flowers(0))
  const svgFlowers = (fill: number): number => (backdrop({ fill, local: null }).match(/<circle/g) ?? []).length
  expect(svgFlowers(100)).toBeGreaterThan(svgFlowers(0))
})

test('bewegtes-lernen: one row still shows the fields, a kid and the teacher', () => {
  for (const columns of [24, 60, 160]) {
    const rows = cells({ maxRows: 1, columns })
    expect(rows.length).toBe(1)
    expect(rows[0]?.length).toBe(columns)
    expect(rows[0]?.some(c => FIELDS.includes(c.bg as (typeof FIELDS)[number]))).toBe(true)
    expect(text(rows)).toContain(TEACHER)
    expect(text(rows)).toMatch(/🧒/)
  }
  expect(band(input({ columns: 23 }))).toBeNull()
})
