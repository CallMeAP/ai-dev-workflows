import { expect, test } from 'claude-code/testing'

import { checkBackdrop, checkBand, checkMounted } from '../check'
import { backdrop } from './backdrop'
import { band, isFrozen, SONG } from './band'
import type { BandInput, Cell, LocalTime } from '../types'

test('tanzpause: every row fills the band exactly, at every width, height and step', { timeoutMs: 60_000 }, () => checkBand(band))

test('tanzpause: the mod draws the scene with the same rows', { timeoutMs: 60_000 }, ($, on) => checkMounted($, on, 'tanzpause', band))

test('tanzpause: the backdrop is a small, safe SVG', () => checkBackdrop(backdrop))

// Scene tests: dancing kids, music notes, Stopptanz, desks at the walls, night and small heights.

const at = (hour: number, minute = 0): LocalTime => ({ year: 2026, month: 12, day: 9, hour, minute })
const input = (more: Partial<BandInput> = {}): BandInput => ({
  columns: 80, maxRows: 6, tick: 12, step: 3, phase: 0, fill: 40, local: at(10), ...more,
})
const cells = (more: Partial<BandInput> = {}): Cell[][] => (band(input(more)) ?? []).map(row => row.cells)
const text = (more: Partial<BandInput> = {}): string => cells(more).map(row => row.map(c => c.ch).join('')).join('\n')
const DANCERS = ['💃', '🕺', '🙆', '🙌', '🤸', '🧒', '👧', '👦']
const NOTES = ['♪', '♫', '♬']
const count = (rows: Cell[][], glyphs: readonly string[]): number => rows.flat().filter(c => glyphs.includes(c.ch)).length

test('tanzpause: the kids dance, and the dance changes from tick to tick', () => {
  expect(count(cells(), DANCERS)).toBeGreaterThan(5)
  expect(text({ tick: 12 })).not.toBe(text({ tick: 13 }))
  expect(text()).toContain('📻')
  expect(text()).toContain('Tanzpause')
})

test('tanzpause: music notes float through the room', () => {
  expect(count(cells({ tick: 20 }), NOTES)).toBeGreaterThan(0)
  expect(count(cells({ tick: 20, fill: 100, columns: 160 }), NOTES)).toBeGreaterThan(0)
})

test('tanzpause: when the music stops everyone freezes, then dances again', () => {
  const stop = Array.from({ length: SONG }, (_, t) => t).find(isFrozen) as number
  const frozen = cells({ tick: stop + 1 })
  expect(count(frozen, DANCERS)).toBe(0)
  expect(frozen.flat().filter(c => c.ch === '🧍').length).toBeGreaterThan(5)
  expect(text({ tick: stop + 1 })).toContain('Stopp!')
  expect(text({ tick: stop + 1 })).toBe(text({ tick: stop + 2 }))
  expect(count(cells({ tick: SONG + 4 }), DANCERS)).toBeGreaterThan(5)
})

test('tanzpause: the desks stand at both walls', () => {
  const desk = cells({ maxRows: 1 })[0] ?? []
  expect(desk[1]?.ch).toBe('▄')
  expect(desk[desk.length - 2]?.ch).toBe('▄')
})

test('tanzpause: at night the room is empty and the window shows stars', () => {
  const rows = cells({ local: at(22) })
  expect(count(rows, [...DANCERS, '🧍', '👩'])).toBe(0)
  expect(count(rows, NOTES)).toBe(0)
  expect(rows.flat().some(c => c.star === true && c.view === true)).toBe(true)
})

test('tanzpause: one to three rows still show dancing kids', () => {
  for (const maxRows of [1, 2, 3]) {
    const rows = cells({ maxRows, columns: 40 })
    expect(rows.length).toBe(maxRows)
    expect(count(rows, DANCERS)).toBeGreaterThan(0)
  }
  expect(band(input({ columns: 23 }))).toBeNull()
})
