import { expect, test } from 'claude-code/testing'

import { checkBackdrop, checkBand, checkMounted } from '../check'
import { backdrop } from './backdrop'
import { band } from './band'

test('neujahr-morning: every row fills the band exactly, at every width, height and step', { timeoutMs: 60_000 }, () => checkBand(band))

test('neujahr-morning: the mod draws the scene with the same rows', { timeoutMs: 60_000 }, ($, on) => checkMounted($, on, 'neujahr-morning', band))

test('neujahr-morning: the backdrop is a small, safe SVG', () => checkBackdrop(backdrop))

const at = (columns: number, maxRows: number, fill: number, tick = 0) =>
  band({ columns, maxRows, tick, step: Math.floor(tick / 4), phase: 0, fill, local: null }) ?? []
const text = (rows: ReturnType<typeof at>) => rows.map(row => row.cells.map(cell => cell.ch).join('')).join('\n')

test('neujahr-morning: cat, coffee and concert show even in two rows', () => {
  const rows = at(80, 2, 10)

  expect(rows.length).toBe(2)
  expect(text(rows)).toContain('🐈')
  expect(text(rows)).toContain('☕')
  expect(text(rows)).toContain('¡')
})

test('neujahr-morning: the coffee steams while the context is low, and is cold when it is nearly full', () => {
  const steam = (rows: ReturnType<typeof at>) => rows.flatMap(row => row.cells).filter(cell => cell.color === '#c8d0dc').length

  expect(steam(at(80, 5, 10))).toBeGreaterThan(0)
  expect(steam(at(80, 5, 90))).toBe(0)
  expect(backdrop({ fill: 10, local: null })).toContain('opacity="1"')
  expect(backdrop({ fill: 90, local: null })).not.toContain('opacity="1"')
})

test('neujahr-morning: a tall band shows the label, the calendar and rocket sticks in the snow', () => {
  const rows = at(130, 8, 40)
  const all = text(rows)
  // Only the window, left of the frame, on the two snow rows.
  const snow = rows.slice(-2).map(row => row.cells.slice(0, Math.floor(130 * 0.42)).map(cell => cell.ch).join('')).join('')

  expect(all).toContain('Neujahrskonzert')
  expect(all).toContain('1 JAN')
  expect(/[╱│╲]/.test(snow)).toBe(true)
})

test('neujahr-morning: one row shows the floor with the cat and the coffee', () => {
  for (const columns of [24, 60, 130]) {
    const rows = at(columns, 1, 10)

    expect(rows.length).toBe(1)
    expect(rows[0]?.cells.length).toBe(columns)
  }
  expect(text(at(60, 1, 10))).toContain('🐈')
})

test('neujahr-morning: the cat sleeps deeper the fuller the context', () => {
  const zs = (fill: number) => (text(at(80, 3, fill)).match(/z+Z?/) ?? [''])[0]

  expect(zs(0)).toBe('z')
  expect(zs(90)).toBe('zzZ')
})

test('neujahr-morning: the sun and the tubes never cover half a pine', () => {
  for (const columns of [60, 80, 130]) {
    for (const maxRows of [3, 5, 8]) {
      const line = text(at(columns, maxRows, 40))

      expect(/◢(?!◣)/.test(line)).toBe(false)
      expect(/(?<!◢)◣/.test(line)).toBe(false)
    }
  }
})

test('neujahr-morning: the band is null below 24 columns', () => {
  expect(band({ columns: 23, maxRows: 4, tick: 0, step: 0, phase: 0, fill: 0, local: null })).toBe(null)
})
