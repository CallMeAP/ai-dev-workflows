import { expect, test } from 'claude-code/testing'

import { checkBackdrop, checkBand, checkMounted } from '../check'
import { alt, backdrop } from './backdrop'
import { band, kidCount } from './band'
import type { BandInput, Cell, LocalTime } from '../types'

test('wandertag: every row fills the band exactly, at every width, height and step', { timeoutMs: 60_000 }, () => checkBand(band))

test('wandertag: the mod draws the scene with the same rows', { timeoutMs: 60_000 }, ($, on) => checkMounted($, on, 'wandertag', band))

test('wandertag: the backdrop is a small, safe SVG', () => checkBackdrop(backdrop))

// Scene tests: the class on the trail, the Jause, the summit cross, the night.

const at = (hour: number): LocalTime => ({ year: 2027, month: 6, day: 15, hour, minute: 0 })
const input = (more: Partial<BandInput> = {}): BandInput => ({ columns: 80, maxRows: 7, tick: 30, step: 7, phase: 0, fill: 40, local: at(10), ...more })
const rowText = (more: Partial<BandInput> = {}, key?: string): string =>
  (band(input(more)) ?? [])
    .filter(row => key === undefined || row.key === key)
    .map(row => row.cells.map((cell: Cell) => cell.ch).join(''))
    .join('\n')
const count = (haystack: string, needle: string): number => haystack.split(needle).length - 1

test('wandertag: the teacher leads, every kid on the trail carries a backpack', () => {
  const path = rowText({ tick: 20 }, 'wt-path')
  expect(count(path, '🚶')).toBe(1)
  expect(count(path, '🧒')).toBeGreaterThan(0)
  expect(count(path, '🎒')).toBe(count(path, '🧒'))
  expect(path.indexOf('🚶')).toBeLessThan(path.indexOf('🧒'))
  expect(rowText({ tick: 22 }, 'wt-path')).not.toBe(path)
})

test('wandertag: more kids walk as the context fills, as many as fit', () => {
  expect(kidCount(160, 100)).toBeGreaterThan(kidCount(160, 0))
  expect(kidCount(24, 100) * 6 + 8).toBeLessThanOrEqual(24 + 6)
})

test('wandertag: Jause on the meadow, the summit cross and the trail sign', () => {
  const meadow = rowText({}, 'wt-meadow')
  expect(meadow).toContain('🥨')
  expect(meadow).toContain('🥤')
  expect(rowText({}, 'wt-sky')).toContain('┼')
  expect(rowText({}, 'wt-hills')).toContain('Gipfel 2 h')
})

test('wandertag: at night the trail is empty and a tent and a fire stand on the meadow', () => {
  const night = rowText({ local: at(23) })
  expect(night).not.toContain('🚶')
  expect(night).not.toContain('🧒')
  expect(night).toContain('⛺')
  expect(night).toContain('🔥')
  expect(night).toContain('🌙')
})

test('wandertag: one row is the trail with the class', () => {
  const one = band(input({ maxRows: 1 })) ?? []
  expect(one.map(row => row.key)).toEqual(['wt-path'])
  expect(rowText({ maxRows: 1, tick: 20 })).toContain('🚶')
})

test('wandertag: the backdrop differs by day and night, with a German alt text', () => {
  expect(backdrop({ fill: 40, local: at(10) })).not.toBe(backdrop({ fill: 40, local: at(23) }))
  expect(alt).toContain('Gipfelkreuz')
})
