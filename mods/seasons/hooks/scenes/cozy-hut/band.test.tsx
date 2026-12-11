import { expect, test } from 'claude-code/testing'

import { checkBackdrop, checkBand, checkMounted } from '../check'
import { backdrop } from './backdrop'
import { band } from './band'
import type { BandInput, Cell, LocalTime } from '../types'

test('cozy-hut: every row fills the band exactly, at every width, height and step', { timeoutMs: 60_000 }, () => checkBand(band))

test('cozy-hut: the mod draws the scene with the same rows', { timeoutMs: 60_000 }, ($, on) => checkMounted($, on, 'cozy-hut', band))

test('cozy-hut: the backdrop is a small, safe SVG', () => checkBackdrop(backdrop))

// Scene tests: the windows, the smoke, the snow and the small heights.

const at = (hour: number): LocalTime => ({ year: 2027, month: 1, day: 15, hour, minute: 0 })
const input = (more: Partial<BandInput> = {}): BandInput => ({
  columns: 80, maxRows: 5, tick: 4, step: 1, phase: 0, fill: 40, local: at(20), ...more,
})
const cells = (more: Partial<BandInput> = {}): Cell[][] => (band(input(more)) ?? []).map(row => row.cells)
const WARM = ['#ffd36b', '#ffc85a', '#ffdb80']
// Window cells: a full block in a warm or a dark window colour.
const lit = (rows: Cell[][]): number => rows.flat().filter(c => c.ch === '█' && WARM.includes(c.color ?? '')).length
const dark = (rows: Cell[][]): number => rows.flat().filter(c => c.ch === '█' && c.color === '#3a2a1a').length

test('cozy-hut: both windows glow in the evening; after midnight only one still does', () => {
  for (const maxRows of [2, 5, 8]) {
    expect(lit(cells({ maxRows }))).toBeGreaterThan(0)
    expect(dark(cells({ maxRows }))).toBe(0)
    expect(dark(cells({ maxRows, local: null }))).toBe(0)
    const late = cells({ maxRows, local: at(2) })
    expect(dark(late)).toBe(lit(late))
  }
})

test('cozy-hut: smoke rises from the chimney and moves with the tick', () => {
  const smoke = (tick: number): string => cells({ maxRows: 8, tick }).flat().filter(c => c.color === '#c7d0d8').map(c => c.ch).join('')
  expect(smoke(0).length).toBeGreaterThanOrEqual(2)
  expect(smoke(0)).not.toBe(smoke(2))
  // Two rows: no sky above the roof, the smoke drifts out beside it.
  expect(cells({ maxRows: 2 }).flat().some(c => c.color === '#c7d0d8')).toBe(true)
})

test('cozy-hut: the fuller the context, the deeper the drifts and the more it snows', () => {
  const snow = (fill: number): number => cells({ maxRows: 6, fill, columns: 130 }).flat().filter(c => c.ch === '▄' || c.ch === '·' || c.ch === '❅').length
  expect(snow(95)).toBeGreaterThan(snow(5) + 20)
})

test('cozy-hut: two rows still show the snowy roof, the door and a lit window', () => {
  const rows = cells({ maxRows: 2, columns: 40 })
  expect(rows.length).toBe(2)
  expect(rows[0]?.some(c => c.ch === '▀' && c.bg === '#a33a3a')).toBe(true)
  expect(rows[1]?.some(c => c.bg === '#3a2212')).toBe(true)
  expect(lit(rows)).toBeGreaterThan(0)
  expect(band(input({ columns: 23 }))).toBeNull()
})

test('cozy-hut: the moon and the far mountains appear when there is room', () => {
  const text = cells({ maxRows: 8 }).map(row => row.map(c => c.ch).join('')).join('\n')
  expect(text).toContain('🌙')
  expect(cells({ maxRows: 8 }).flat().some(c => c.color === '#3a4560')).toBe(true)
  expect(cells({ maxRows: 3 }).flat().some(c => c.ch === '🌙')).toBe(false)
  expect(cells({ maxRows: 3 }).flat().some(c => c.color === '#3a4560')).toBe(false)
})

test('cozy-hut: the desktop snow gets deeper with the context, and one window goes dark late', () => {
  const ground = (svg: string): number => Number(/<rect x="1090" y="(\d+)"/.exec(svg)?.[1])
  expect(ground(backdrop({ fill: 90, local: null }))).toBeLessThan(ground(backdrop({ fill: 10, local: null })))
  expect(backdrop({ fill: 40, local: at(20) })).not.toContain('#3a2a1a')
  expect(backdrop({ fill: 40, local: at(2) })).toContain('#3a2a1a')
  expect(backdrop({ fill: 40, local: null })).toContain('animation:none')
})

test('cozy-hut: one row shows the log wall and fills the width', () => {
  for (const columns of [24, 60, 130]) {
    const rows = cells({ maxRows: 1, columns })
    expect(rows.length).toBe(1)
    expect(rows[0]?.length).toBe(columns)
    expect(rows[0]?.some(c => c.bg === '#3a2212')).toBe(true)
  }
})

test('cozy-hut: no snow drifts inside the door', () => {
  for (const columns of [24, 30, 60, 160]) {
    for (const maxRows of [2, 3, 5, 6, 9]) {
      for (const fill of [0, 40, 100]) {
        expect(cells({ columns, maxRows, fill }).flat().some(c => c.ch === '▄' && c.bg === '#3a2212')).toBe(false)
      }
    }
  }
})
