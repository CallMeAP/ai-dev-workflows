import { expect, test } from 'claude-code/testing'

import { checkBackdrop, checkBand, checkMounted } from '../check'
import { backdrop } from './backdrop'
import { band } from './band'

test('sledding: every row fills the band exactly, at every width, height and step', { timeoutMs: 60_000 }, () => checkBand(band))

test('sledding: the mod draws the scene with the same rows', { timeoutMs: 60_000 }, ($, on) => checkMounted($, on, 'sledding', band))

test('sledding: the backdrop is a small, safe SVG', () => checkBackdrop(backdrop))

const at = (hour: number) => ({ year: 2027, month: 1, day: 15, hour, minute: 0 })
const input = (tick: number, local: ReturnType<typeof at> | null, fill = 40) => ({ columns: 80, maxRows: 4, tick, step: Math.floor(tick / 4), phase: 0, fill, local })
const text = (rows: ReturnType<typeof band>) => (rows ?? []).map(row => row.cells.map(cell => cell.ch).join('')).join('\n')
const count = (rows: ReturnType<typeof band>, ch: string) => text(rows).split(ch).length - 1

test('sledding: by day children ride down, pull a sled up and throw snowballs', () => {
  const day = band(input(0, at(15)))

  expect(count(day, '🧒')).toBeGreaterThan(0)
  expect(count(day, '🛷')).toBeGreaterThan(1)
  expect(count(day, '⛄')).toBe(1)
  // The snowball is in the air at some point of its flight.
  expect([0, 1, 2, 3, 4, 5, 6].some(tick => count(band(input(tick, at(15))), '●') > 0)).toBe(true)
  expect(text(band(input(1, at(15))))).not.toBe(text(day))
})

// Columns where a glyph starts, counting a wide glyph as two cells.
const cols = (rows: ReturnType<typeof band>, ch: string) =>
  (rows ?? []).flatMap(row => row.cells.flatMap((cell, x) => (cell.ch === ch ? [x] : [])))

test('sledding: by day no child is drawn over, at any tick and width', { timeoutMs: 60_000 }, () => {
  for (const columns of [60, 80, 100, 130]) {
    for (let maxRows = 2; maxRows <= 7; maxRows += 1) {
      let both = 0

      for (let tick = 0; tick <= 300; tick += 1) {
        const rows = band({ ...input(tick, at(15)), columns, maxRows })
        const kids = cols(rows, '🧒')
        const thrower = Math.max(...kids)

        expect(count(rows, '👧')).toBe(1)
        expect(count(rows, '⛄')).toBe(1)
        // The sledder is always there, on the sled or resting beside it.
        expect(count(rows, '👦')).toBe(1)
        expect(kids.length >= 1 && kids.length <= 2).toBe(true)
        // The resting sledder keeps clear of the snowball thrower.
        expect(thrower - cols(rows, '👦')[0]! >= 3).toBe(true)
        both += kids.length === 2 ? 1 : 0
      }
      // The climber hides only at the top and while the sled passes: still out in 2 of 5 ticks or more.
      expect(both > 120).toBe(true)
    }
  }
})

test('sledding: no clock reads as the evening with children out', () => {
  expect(text(band(input(5, null)))).toBe(text(band(input(5, at(18)))))
})

test('sledding: at night the hill is empty and the sleds wait at the foot', () => {
  const night = band(input(0, at(23)))

  expect(count(night, '🧒')).toBe(0)
  expect(count(night, '👧')).toBe(0)
  expect(count(night, '🛷')).toBe(2)
  expect(count(night, '●')).toBe(0)
})

test('sledding: more snow falls as the context fills', () => {
  const flakes = (fill: number) => count(band(input(3, null, fill)), '❅')

  expect(flakes(100)).toBeGreaterThan(flakes(0))
})

test('sledding: the backdrop shows the children by day only', () => {
  expect(backdrop({ fill: 40, local: at(15) })).toContain('class="ball"')
  expect(backdrop({ fill: 40, local: at(23) })).not.toContain('class="ball"')
  expect(backdrop({ fill: 90, local: null }).length).toBeGreaterThan(backdrop({ fill: 0, local: null }).length)
})
