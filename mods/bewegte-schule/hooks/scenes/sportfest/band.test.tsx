import { expect, test } from 'claude-code/testing'

import { checkBackdrop, checkBand, checkMounted } from '../check'
import { alt, backdrop } from './backdrop'
import { band } from './band'
import type { BandInput, Cell, LocalTime } from '../types'

test('sportfest: every row fills the band exactly, at every width, height and step', { timeoutMs: 60_000 }, () => checkBand(band))

test('sportfest: the mod draws the scene with the same rows', { timeoutMs: 60_000 }, ($, on) => checkMounted($, on, 'sportfest', band))

test('sportfest: the backdrop is a small, safe SVG', () => checkBackdrop(backdrop))

// Scene tests: the race, the podium, the night and the small heights.

const at = (hour: number): LocalTime => ({ year: 2027, month: 6, day: 15, hour, minute: 0 })
const input = (more: Partial<BandInput> = {}): BandInput => ({ columns: 80, maxRows: 8, tick: 30, step: 7, phase: 0, fill: 40, local: at(10), ...more })
const text = (more: Partial<BandInput> = {}): string =>
  (band(input(more)) ?? []).map(row => row.cells.map((cell: Cell) => cell.ch).join('')).join('\n')
const count = (haystack: string, needle: string): number => haystack.split(needle).length - 1

test('sportfest: two relay runners race by day and move with the tick', () => {
  const day = text()
  expect(count(day, '🏃')).toBe(2)
  expect(day).toContain('🧍')
  expect(text({ tick: 31 })).not.toBe(day)
})

test('sportfest: the podium shows 2, 1, 3 with kids and the gold medal', () => {
  const rows = (band(input()) ?? []).map(row => row.cells.map(cell => cell.ch).join(''))
  const low = rows.find(row => row.includes('2') && row.includes('1') && row.includes('3')) ?? ''
  expect(low.replace(/ /g, '').endsWith('213')).toBe(true)
  expect(count(rows.join(''), '🧒')).toBe(3)
  expect(rows.join('')).toContain('🥇')
})

test('sportfest: the ribbon breaks at the finish and confetti flies', () => {
  // At 80 columns the finish is at column 57: the run lasts 55 ticks after a 6-tick call.
  const before = text({ tick: 20 })
  const after = text({ tick: 63 })
  expect(before).toContain('┃')
  expect(after).not.toContain('┃')
  expect(after).toMatch(/[╲╱]/)
  expect(after).toMatch(/[•▪]/)
})

test('sportfest: the start call shows before each race', () => {
  expect(text({ tick: 0 })).toContain('Achtung')
  expect(text({ tick: 5 })).toContain('Los!')
})

test('sportfest: at night the field is empty and the trophy waits on the podium', () => {
  const night = text({ local: at(23) })
  expect(night).not.toContain('🏃')
  expect(night).not.toContain('🧒')
  expect(night).toContain('🏆')
  expect(night).toContain('🌙')
})

test('sportfest: one row is the track with the finish line, two rows add the podium', () => {
  const one = band(input({ maxRows: 1 })) ?? []
  expect(one.map(row => row.key)).toEqual(['sf-lane1'])
  expect(one[0]?.cells.some(cell => cell.ch === '▚')).toBe(true)
  const two = band(input({ maxRows: 2 })) ?? []
  expect(two.map(row => row.key)).toEqual(['sf-low', 'sf-lane1'])
})

test('sportfest: the backdrop has a podium by day and a trophy at night, and a German alt text', () => {
  expect(backdrop({ fill: 40, local: at(10) })).toContain('Sportfest')
  expect(backdrop({ fill: 40, local: at(10) })).not.toBe(backdrop({ fill: 40, local: at(23) }))
  expect(alt).toContain('Siegespodest')
})
