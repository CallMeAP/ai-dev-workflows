import { expect, test } from 'claude-code/testing'

import { checkBackdrop, checkBand, checkMounted } from '../check'
import { backdrop } from './backdrop'
import { band } from './band'
import type { BandInput, Cell, LocalTime } from '../types'

test('foggy-forest: every row fills the band exactly, at every width, height and step', { timeoutMs: 60_000 }, () => checkBand(band))

test('foggy-forest: the mod draws the scene with the same rows', { timeoutMs: 60_000 }, ($, on) => checkMounted($, on, 'foggy-forest', band))

test('foggy-forest: the backdrop is a small, safe SVG', () => checkBackdrop(backdrop))

// Scene tests: the lantern, the fog, the owl and the autumn months.

const at = (hour: number): LocalTime => ({ year: 2026, month: 11, day: 5, hour, minute: 0 })
const input = (more: Partial<BandInput> = {}): BandInput => ({
  columns: 80, maxRows: 5, tick: 4, step: 1, phase: 0, fill: 40, local: at(20), ...more,
})
const cells = (more: Partial<BandInput> = {}): Cell[][] => (band(input(more)) ?? []).map(row => row.cells)
const SKY = ['#1b2138', '#20283f', '#262f4a', '#29324e', '#2c3653', '#303a58', '#2a241e']
const lamp = (rows: Cell[][]): Cell | undefined => rows.flat().find(c => c.ch === '●' && c.color?.startsWith('#ff'))

test('foggy-forest: the lantern glows at every height, brighter at night', () => {
  for (const maxRows of [1, 2, 3, 5, 9]) {
    expect(lamp(cells({ maxRows }))?.bold).toBe(true)
    expect(lamp(cells({ maxRows, local: null }))?.bold).toBe(true)
    expect(lamp(cells({ maxRows, local: at(12) }))?.dim).toBe(true)
  }
  expect(band(input({ columns: 23 }))).toBeNull()
})

test('foggy-forest: the fuller the context, the thicker the fog', () => {
  const fogged = (fill: number): number => cells({ maxRows: 8, columns: 130, fill }).flat().filter(c => c.ch !== '█' && !SKY.includes(c.bg ?? '')).length
  expect(fogged(95)).toBeGreaterThan(fogged(5) + 40)
})

test('foggy-forest: the fog drifts with the tick', () => {
  // Step stays fixed, so the lantern does not flicker. Only empty cells in both frames
  // count, so falling leaves cannot make the test pass on their own.
  const a = cells({ maxRows: 6, tick: 0 })
  const b = cells({ maxRows: 6, tick: 9 })
  const moved = a.flatMap((row, r) => row.filter((c, x) => c.ch === ' ' && b[r]?.[x]?.ch === ' ' && c.bg !== b[r]?.[x]?.bg))
  expect(moved.length).toBeGreaterThan(20)
})

test('foggy-forest: an owl sits in a tree at night, not by day', () => {
  const owl = (more: Partial<BandInput>): boolean => cells({ maxRows: 6, ...more }).flat().some(c => c.ch === '🦉')
  expect(owl({})).toBe(true)
  expect(owl({ local: at(2) })).toBe(true)
  expect(owl({ local: at(12) })).toBe(false)
  expect(owl({ maxRows: 3 })).toBe(false)
})

test('foggy-forest: rows fill the band in October and November, at every hour', () => {
  for (const month of [10, 11]) {
    for (let hour = 0; hour < 24; hour += 1) {
      for (const columns of [24, 61, 160]) {
        const rows = band(input({ columns, maxRows: 1 + (hour % 9), local: { year: 2026, month, day: 20, hour, minute: 30 } })) ?? []
        expect(rows.length).toBe(Math.min(9, 1 + (hour % 9)))
        expect(new Set(rows.map(row => row.key)).size).toBe(rows.length)
        for (const row of rows) {
          expect(row.cells.length).toBe(columns)
          expect(row.cells.every(c => c.ch === '█' || c.bg !== undefined)).toBe(true)
        }
      }
    }
  }
})

test('foggy-forest: the desktop fog thickens with the context and the owl leaves by day', () => {
  const opacity = (svg: string): number => Number(/<ellipse cx="[-\d.]+" cy="[\d.]+" rx="\d+" ry="\d+" opacity="([\d.]+)"/.exec(svg)?.[1])
  expect(opacity(backdrop({ fill: 90, local: null }))).toBeGreaterThan(opacity(backdrop({ fill: 10, local: null })))
  expect(backdrop({ fill: 40, local: at(20) })).toContain('id="owl"')
  expect(backdrop({ fill: 40, local: at(12) })).not.toContain('id="owl"')
  expect(backdrop({ fill: 40, local: null })).toContain('animation:none')
})

test('foggy-forest: the lantern lights the fog around it, never darkens it', () => {
  const sum = (c: string | undefined): number => [1, 3, 5].reduce((n, i) => n + parseInt((c ?? '#000000').slice(i, i + 2), 16), 0)
  for (const local of [at(20), at(12)]) {
    for (const fill of [0, 50, 100]) {
      const rows = cells({ maxRows: 5, local, fill })
      const lampRow = rows.findIndex(row => row.some(c => c.ch === '●'))
      const row = rows[lampRow] as Cell[]
      const x = row.findIndex(c => c.ch === '●')
      // The cells beside the lamp are lighter than the open cells just outside the glow.
      const out = [-8, -7, 7, 8].map(dx => row[x + dx]).filter(c => c?.ch === ' ').map(c => sum(c?.bg))
      for (const dx of [-1, 1]) {
        expect(sum(row[x + dx]?.bg)).toBeGreaterThan(Math.max(0, ...out))
      }
    }
  }
})

test('foggy-forest: the owl and the mushroom sit on the fog around them', () => {
  // The owl's cell has the same background as the fogged cell beside it.
  const owlRow = cells({ maxRows: 6, local: at(20), fill: 90 }).find(row => row.some(c => c.ch === '🦉')) as Cell[]
  const ox = owlRow.findIndex(c => c.ch === '🦉')
  expect(owlRow[ox]?.bg).toBe(owlRow[ox + 2]?.ch === ' ' ? owlRow[ox + 2]?.bg : owlRow[ox]?.bg)
  expect(owlRow[ox]?.bg).not.toBe(SKY[1])
  // The mushroom sits on the mist colour of its spot, not on the bare floor.
  const floor = (cells({ columns: 130, maxRows: 5, fill: 100 }).at(-1) ?? []) as Cell[]
  const m = floor.findIndex(c => c.ch === '🍄')
  expect(m).toBeGreaterThanOrEqual(0)
  expect(floor[m]?.bg).not.toBe('#2a241e')
})

test('foggy-forest: no far trunk stands right next to the lantern', () => {
  for (const columns of [24, 40, 60, 80, 130, 160]) {
    const rows = cells({ columns, maxRows: 5 })
    const row = rows.find(r => r.some(c => c.ch === '●')) as Cell[]
    const x = row.findIndex(c => c.ch === '●')
    expect(row[x - 1]?.ch).not.toBe('█')
    expect(row[x + 1]?.ch).not.toBe('█')
  }
})
