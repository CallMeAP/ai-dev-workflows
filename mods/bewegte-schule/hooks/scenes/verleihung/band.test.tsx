import { expect, test } from 'claude-code/testing'

import { checkBackdrop, checkBand, checkMounted } from '../check'
import { backdrop } from './backdrop'
import { band, BOARD, CYCLE, GREEN, levelOf, momentOf, YELLOW } from './band'
import type { BandInput, Cell, LocalTime } from '../types'

test('verleihung: every row fills the band exactly, at every width, height and step', { timeoutMs: 60_000 }, () => checkBand(band))

test('verleihung: the mod draws the scene with the same rows', { timeoutMs: 60_000 }, ($, on) => checkMounted($, on, 'verleihung', band))

test('verleihung: the backdrop is a small, safe SVG', () => checkBackdrop(backdrop))

// Scene tests: the plaque, its stars, the hand-over, the applause and the small heights.

const at = (hour: number): LocalTime => ({ year: 2026, month: 12, day: 9, hour, minute: 0 })
const input = (more: Partial<BandInput> = {}): BandInput => ({
  columns: 80, maxRows: 5, tick: 4, step: 1, phase: 0, fill: 40, local: at(10), ...more,
})
const cells = (more: Partial<BandInput> = {}): Cell[][] => (band(input(more)) ?? []).map(row => row.cells)
const text = (rows: Cell[][]): string => rows.map(row => row.map(c => c.ch).join('')).join('\n')
const stars = (rows: Cell[][]): number => rows.flat().filter(c => c.ch === '★' && c.bg === GREEN && c.color === YELLOW).length
// Column of the plaque's first star in the stage row.
const plaqueAt = (tick: number): number => (band(input({ tick, step: Math.floor(tick / 4) })) ?? []).find(r => r.key === 'stage')?.cells.findIndex(c => c.ch === '★') ?? -1

test('verleihung: the plaque shows one to three stars, a new level every hand-over', () => {
  for (const maxRows of [1, 2, 5, 7]) {
    for (const k of [0, 1, 2]) {
      const tick = k * CYCLE + 2
      expect(stars(cells({ maxRows, tick }))).toBe(levelOf(tick))
    }
  }
  expect([0, 1, 2].map(k => levelOf(k * CYCLE))).toEqual([1, 2, 3])
})

test('verleihung: the plaque travels from the presenter to the delegation', () => {
  expect(momentOf(0)).toBe('hold')
  expect(momentOf(15)).toBe('carry')
  expect(momentOf(30)).toBe('cheer')
  expect(plaqueAt(10)).toBeGreaterThan(plaqueAt(2))
  expect(plaqueAt(20)).toBeGreaterThan(plaqueAt(10))
  // In the cheer it is held up in front of the banner.
  const cheer = band(input({ tick: 30 })) ?? []
  expect(cheer.find(r => r.key === 'banner')?.cells.some(c => c.ch === '★')).toBe(true)
})

test('verleihung: the people, the banner and the applause are there', () => {
  const rows = cells({ maxRows: 7, columns: 130, tick: 30 })
  const all = text(rows)
  expect(all).toContain('🧑')
  expect(all).toContain('Gütesiegel-Verleihung · Bewegte Schule')
  expect(text(cells({ columns: 80, maxRows: 4 }))).toContain('Gütesiegel-Verleihung')
  expect(text(cells({ columns: 80, maxRows: 4 }))).toContain('Bewegte Schule')
  // One row, no banner: the name stands on the stage wall.
  expect(text(cells({ columns: 80, maxRows: 1 }))).toContain('Bewegte Schule')
  expect(all).toMatch(/👏|🙌/)
  expect(rows.flat().some(c => c.bg === BOARD)).toBe(true)
  expect(text(cells({ columns: 40, maxRows: 3 }))).toContain('Gütesiegel')
})

test('verleihung: more confetti in the cheer and with a fuller context', () => {
  const confetti = (more: Partial<BandInput>): number => cells({ maxRows: 7, columns: 130, ...more }).flat().filter(c => '▪▴•◆▘▗'.includes(c.ch) && c.ch !== '').length
  expect(confetti({ tick: 30 })).toBeGreaterThan(confetti({ tick: 2 }))
  expect(confetti({ tick: 2, fill: 100 })).toBeGreaterThan(confetti({ tick: 2, fill: 0 }))
})

test('verleihung: the windows show day or night', () => {
  const day = cells({ maxRows: 7, local: at(10) }).flat().some(c => c.bg === '#8ec5ea')
  const night = cells({ maxRows: 7, local: at(21) }).flat().some(c => c.bg === '#2c3653')
  expect(day).toBe(true)
  expect(night).toBe(true)
  expect(backdrop({ fill: 40, local: at(21) })).toContain('#2c3653')
  expect(backdrop({ fill: 40, local: at(10) })).toContain('#8ec5ea')
})

test('verleihung: one row still shows presenter, plaque and delegation', () => {
  for (const columns of [24, 60, 160]) {
    const rows = cells({ maxRows: 1, columns })
    expect(rows.length).toBe(1)
    expect(rows[0]?.length).toBe(columns)
    expect(stars(rows)).toBeGreaterThan(0)
    expect(text(rows)).toContain('🧑')
  }
  expect(band(input({ columns: 23 }))).toBeNull()
})
