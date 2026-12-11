import { expect, test } from 'claude-code/testing'

import { checkBackdrop, checkBand, checkMounted } from '../check'
import { backdrop } from './backdrop'
import { band, gustAt } from './band'

test('windy-spring: every row fills the band exactly, at every width, height and step', { timeoutMs: 60_000 }, () => checkBand(band))

test('windy-spring: the mod draws the scene with the same rows', { timeoutMs: 60_000 }, ($, on) => checkMounted($, on, 'windy-spring', band))

test('windy-spring: the backdrop is a small, safe SVG', () => checkBackdrop(backdrop))

const at = (hour: number) => ({ year: 2027, month: 3, day: 20, hour, minute: 0 })
const input = (tick: number, local: ReturnType<typeof at> | null, fill = 40, maxRows = 4, columns = 80) => ({
  columns, maxRows, tick, step: Math.floor(tick / 4), phase: 0, fill, local,
})
const text = (rows: ReturnType<typeof band>) => (rows ?? []).map(row => row.cells.map(cell => cell.ch).join('')).join('\n')
const count = (rows: ReturnType<typeof band>, ch: string) => text(rows).split(ch).length - 1

test('windy-spring: by day two children fly two kites under the sun', () => {
  for (const maxRows of [2, 3, 4, 5, 7]) {
    for (const columns of [40, 80, 160]) {
      const day = band(input(5, at(14), 40, maxRows, columns))
      // At 2 rows and 40 columns there is room for one child only.
      const kids = maxRows === 2 && columns === 40 ? 1 : 2

      expect(count(day, '🧒')).toBe(1)
      expect(count(day, '👧')).toBe(kids - 1)
      expect(count(day, '🪁')).toBe(kids)
      expect(count(day, '🌞')).toBe(1)
    }
  }
})

test('windy-spring: from 3 rows the kites fly above the children, and no string runs between them', () => {
  const rowOf = (lines: string[], ch: string) => lines.findIndex(line => line.includes(ch))

  for (const maxRows of [3, 4]) {
    for (let tick = 0; tick < 24; tick += 1) {
      const lines = text(band(input(tick, at(14), 40, maxRows, 60))).split('\n')
      const kid = rowOf(lines, '🧒')
      const kidRow = lines[kid] as string

      expect(rowOf(lines, '🪁')).toBeLessThan(kid)
      expect(kidRow.slice(kidRow.indexOf('🧒'), kidRow.indexOf('👧'))).not.toContain('╌')
    }
  }
})

test('windy-spring: no clock reads as day', () => {
  expect(text(band(input(5, null)))).toBe(text(band(input(5, at(14)))))
})

test('windy-spring: at night the hill is empty and the moon is out', () => {
  const night = band(input(5, at(23)))

  expect(count(night, '🧒')).toBe(0)
  expect(count(night, '🪁')).toBe(0)
  expect(count(night, '🌙')).toBe(1)
})

test('windy-spring: the clouds and petals move with the wind', () => {
  expect(text(band(input(1, at(14))))).not.toBe(text(band(input(0, at(14)))))
})

test('windy-spring: a gust bends the trees', () => {
  const gust = Array.from({ length: 40 }, (_, step) => step).find(step => gustAt(step))!
  const calm = Array.from({ length: 40 }, (_, step) => step).find(step => !gustAt(step))!

  // At night, so no kite string (which also uses '╱') is drawn.
  expect(count(band(input(gust * 4, at(23))), '╱')).toBeGreaterThan(0)
  expect(count(band(input(calm * 4, at(23))), '╱')).toBe(0)
})

test('windy-spring: more petals lie on the grass as the context fills', () => {
  const petals = (fill: number) => count(band(input(0, at(23), fill, 2)), '❀') + count(band(input(0, at(23), fill, 2)), '∗')

  expect(petals(100)).toBeGreaterThan(petals(0))
})

test('windy-spring: the backdrop shows the kites by day only, and more fallen petals as the context fills', () => {
  expect(backdrop({ fill: 40, local: at(14) })).toContain('class="swayA"')
  expect(backdrop({ fill: 40, local: at(23) })).not.toContain('class="swayA"')
  expect(backdrop({ fill: 90, local: null }).length).toBeGreaterThan(backdrop({ fill: 0, local: null }).length)
})
