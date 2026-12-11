import { expect, test } from 'claude-code/testing'

import { checkBackdrop, checkBand, checkMounted } from '../check'
import { backdrop } from './backdrop'
import { band, towerAt } from './band'

test('palmbuschen: every row fills the band exactly, at every width, height and step', { timeoutMs: 60_000 }, () => checkBand(band))

test('palmbuschen: the mod draws the scene with the same rows', { timeoutMs: 60_000 }, ($, on) => checkMounted($, on, 'palmbuschen', band))

test('palmbuschen: the backdrop is a small, safe SVG', () => checkBackdrop(backdrop))

// Palmsonntag 2027 is 21 March.
const at = (hour: number) => ({ year: 2027, month: 3, day: 21, hour, minute: 0 })
const input = (tick: number, local: ReturnType<typeof at> | null, fill = 40, maxRows = 4, columns = 80) => ({
  columns, maxRows, tick, step: Math.floor(tick / 4), phase: 0, fill, local,
})
const text = (rows: ReturnType<typeof band>) => (rows ?? []).map(row => row.cells.map(cell => cell.ch).join('')).join('\n')
const count = (rows: ReturnType<typeof band>, ch: string) => text(rows).split(ch).length - 1

test('palmbuschen: by day people walk to the church with Palmbuschen and a cross in front', () => {
  for (const maxRows of [2, 3, 5, 7]) {
    for (const columns of [40, 80, 160]) {
      // At tick 40 the head of the procession is 30 cells in.
      const rows = band(input(40, at(10), 40, maxRows, columns))
      const people = ['👨', '🧒', '👩', '👧', '👴', '👦', '👵'].reduce((sum, ch) => sum + count(rows, ch), 0)

      expect(people).toBeGreaterThan(1)
      expect(count(rows, '🌿')).toBe(people - 1)
      expect(count(rows, '┼')).toBeGreaterThan(0)
    }
  }
})

test('palmbuschen: no walker steps into the church tower', () => {
  for (let tick = 0; tick < 400; tick += 1) {
    const rows = band(input(tick, at(10), 40, 4, 80)) ?? []
    const walk = rows[2]?.cells ?? []

    walk.forEach((cell, x) => {
      if (['👨', '🧒', '👩', '👧', '👴', '👦', '👵'].includes(cell.ch)) {
        expect(x + 1).toBeLessThan(towerAt(80))
      }
    })
    // No Palmbuschen in the carry row covers the tower's left wall.
    expect(rows[1]?.cells[towerAt(80) - 1]?.ch).not.toBe('🌿')
  }
})

test('palmbuschen: the procession moves', () => {
  expect(text(band(input(2, at(10))))).not.toBe(text(band(input(30, at(10)))))
})

test('palmbuschen: no clock reads as day', () => {
  expect(text(band(input(30, null)))).toBe(text(band(input(30, at(10)))))
})

test('palmbuschen: at night the path is empty and two Palmbuschen lean beside the tower', () => {
  const night = band(input(30, at(22)))

  expect(count(night, '👩')).toBe(0)
  expect(count(night, '🌿')).toBe(2)
  expect(count(night, '🌙')).toBe(1)
})

test('palmbuschen: more boxwood leaves lie on the path as the context fills', () => {
  // Only the path row, so night stars do not count.
  const leaves = (fill: number) => {
    const path = (band(input(0, at(22), fill, 2)) ?? []).slice(1)

    return count(path, '·') + count(path, '∗')
  }

  expect(leaves(100)).toBeGreaterThan(leaves(0))
})

test('palmbuschen: the desktop shows the procession by day and lit windows at night', () => {
  const day = backdrop({ fill: 40, local: at(10) })
  const night = backdrop({ fill: 40, local: at(22) })

  expect(day).toContain('class="bob"')
  expect(night).not.toContain('class="bob"')
  expect(night).toContain('#ffd36b')
  expect(backdrop({ fill: 40, local: null })).toBe(day)
})
