import { expect, test } from 'claude-code/testing'

import { checkBackdrop, checkBand, checkMounted } from '../check'
import { backdrop } from './backdrop'
import { band } from './band'

test('bee-meadow: every row fills the band exactly, at every width, height and step', { timeoutMs: 60_000 }, () => checkBand(band))

test('bee-meadow: the mod draws the scene with the same rows', { timeoutMs: 60_000 }, ($, on) => checkMounted($, on, 'bee-meadow', band))

test('bee-meadow: the backdrop is a small, safe SVG', () => checkBackdrop(backdrop))

const at = (hour: number) => ({ year: 2027, month: 5, day: 20, hour, minute: 0 })
const input = (tick: number, local: ReturnType<typeof at> | null, fill = 40, maxRows = 4, columns = 80) => ({ columns, maxRows, tick, step: Math.floor(tick / 4), phase: 0, fill, local })
const text = (rows: ReturnType<typeof band>) => (rows ?? []).map(row => row.cells.map(cell => cell.ch).join('')).join('\n')
const count = (rows: ReturnType<typeof band>, ch: string) => text(rows).split(ch).length - 1
const blooms = (rows: ReturnType<typeof band>) => ['🌼', '🌸', '🌻', '🌷'].reduce((sum, ch) => sum + count(rows, ch), 0)

// The hive's door is the only cell in this colour.
const hasHive = (rows: ReturnType<typeof band>) => (rows ?? []).some(row => row.cells.some(cell => cell.color === '#3a2212'))

test('bee-meadow: bees, flowers and the hive at every height by day', () => {
  for (const columns of [60, 80]) {
    for (let maxRows = 2; maxRows <= 10; maxRows += 1) {
      const rows = band(input(5, at(15), 40, maxRows, columns))

      expect(count(rows, '🐝')).toBeGreaterThan(1)
      expect(blooms(rows)).toBeGreaterThan(2)
      expect(hasHive(rows)).toBe(true)
    }
  }
})

test('bee-meadow: bees stay low, at most one row above the meadow', () => {
  for (let tick = 0; tick < 200; tick += 1) {
    const rows = band(input(tick, at(15), 40, 8)) ?? []

    rows.slice(0, 4).forEach(row => expect(row.cells.some(cell => cell.ch === '🐝')).toBe(false))
  }
})

test('bee-meadow: at night the bees are home and fireflies glow', () => {
  const night = band(input(5, at(23)))

  expect(count(night, '🐝')).toBe(0)
  expect(count(night, '🦋')).toBe(0)
  expect((night ?? []).flatMap(row => row.cells).some(cell => cell.color === '#f5e663')).toBe(true)
  expect(text(band(input(5, null)))).toBe(text(band(input(5, at(15)))))
})

test('bee-meadow: the bees move as time goes on', () => {
  expect(text(band(input(0, null)))).not.toBe(text(band(input(1, null))))
})

test('bee-meadow: more flowers open as the context fills', () => {
  expect(blooms(band(input(3, null, 100, 8)))).toBeGreaterThan(blooms(band(input(3, null, 0, 8))))
})

test('bee-meadow: the backdrop shows bees by day, fireflies by night, more flowers when full', () => {
  expect(backdrop({ fill: 40, local: at(15) })).toContain('href="#bee"')
  expect(backdrop({ fill: 40, local: at(23) })).not.toContain('href="#bee"')
  expect(backdrop({ fill: 40, local: at(23) })).toContain('class="ff0"')
  expect(backdrop({ fill: 100, local: null }).split('<use').length).toBeGreaterThan(backdrop({ fill: 0, local: null }).split('<use').length)
})
