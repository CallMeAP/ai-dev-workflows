import { expect, test } from 'claude-code/testing'

import { checkBackdrop, checkBand, checkMounted } from '../check'
import { backdrop } from './backdrop'
import { band } from './band'
import type { BandInput, Cell, LocalTime } from '../types'

test('witch-moon: every row fills the band exactly, at every width, height and step', { timeoutMs: 60_000 }, () => checkBand(band))

test('witch-moon: the mod draws the scene with the same rows', { timeoutMs: 60_000 }, ($, on) => checkMounted($, on, 'witch-moon', band))

test('witch-moon: the backdrop is a small, safe SVG', () => checkBackdrop(backdrop))

// Scene tests: the moon, the witch crossing it, the cat and the leaves.

const at = (hour: number): LocalTime => ({ year: 2026, month: 10, day: 31, hour, minute: 0 })
const input = (more: Partial<BandInput> = {}): BandInput => ({
  columns: 80, maxRows: 5, tick: 4, step: 1, phase: 0, fill: 40, local: at(20), ...more,
})
const cells = (more: Partial<BandInput> = {}): Cell[][] => (band(input(more)) ?? []).map(row => row.cells)
const has = (rows: Cell[][], color: string): boolean => rows.flat().some(c => c.bg === color || c.color === color)
const MOON = '#f4d27a'
const CRATER = '#e6bd5f'
const WITCH = '#3d1f5c'
const CAT = '#0a0a0f'
const EYE = '#f2e13a'
const holds = (c: Cell | undefined, color: string): boolean => c !== undefined && (c.bg === color || (c.ch === '▀' && c.color === color))

test('witch-moon: the moon, the witch and the cat show at every height', () => {
  for (const maxRows of [2, 3, 4, 5, 6, 7, 8, 9]) {
    const rows = cells({ maxRows, tick: 40 })
    expect(rows.length).toBe(maxRows)
    expect(has(rows, MOON)).toBe(true)
    expect(has(rows, WITCH)).toBe(true)
    expect(rows.flat().some(c => c.color === EYE && c.ch === '•')).toBe(true)
  }
  expect(band(input({ columns: 23 }))).toBeNull()
})

test('witch-moon: the witch never touches the cat', () => {
  const problems: string[] = []
  const witchIn = (rows: Cell[][], lo: number, hi: number): boolean => rows.some(row => row.some((c, x) => x >= lo && x <= hi && holds(c, WITCH)))

  for (let maxRows = 2; maxRows <= 9; maxRows += 1) {
    for (const columns of [60, 80, 130]) {
      // The cat's columns, read from the band while the witch is off screen.
      const catXs = cells({ maxRows, columns, tick: 0 }).flatMap(row => row.flatMap((c, x) => (holds(c, CAT) ? [x] : [])))
      const catMin = Math.min(...catXs)
      const catMax = Math.max(...catXs)
      // She flies one column a tick, so only her pass over the cat matters:
      // from just before she reaches it until she has left it.
      const first = catMin + 3
      const last = catMax + 22
      const where = `maxRows ${maxRows}, columns ${columns}`

      // The pass lies inside: she is clear left of the cat before it, clear
      // right of it after it, and over it in between.
      if (witchIn(cells({ maxRows, columns, tick: first }), catMin - 1, columns)) {
        problems.push(`${where}: the witch is already near the cat at tick ${first}`)
      }
      if (witchIn(cells({ maxRows, columns, tick: last }), 0, catMax + 1)) {
        problems.push(`${where}: the witch is still near the cat at tick ${last}`)
      }
      let passed = false

      for (let tick = first; tick <= last; tick += 1) {
        const rows = cells({ maxRows, columns, tick })

        passed ||= witchIn(rows, catMin - 2, catMax + 2)
        rows.forEach((row, r) =>
          row.forEach((c, x) => {
            if (holds(c, CAT) && (holds(c, WITCH) || holds(row[x - 1], WITCH) || holds(row[x + 1], WITCH))) {
              problems.push(`${where}, tick ${tick}: the witch touches the cat at row ${r}, column ${x}`)
            }
          }),
        )
      }
      if (!passed) {
        problems.push(`${where}: the witch never passes the cat`)
      }
    }
  }
  expect(problems).toEqual([])
})

test('witch-moon: from 3 rows up the cat has ears above its eyes', () => {
  for (let maxRows = 3; maxRows <= 9; maxRows += 1) {
    const rows = cells({ maxRows, tick: 0 })
    const r = rows.findIndex(row => row.some(c => c.color === EYE))
    const x = (rows[r] ?? []).findIndex(c => c.color === EYE)
    expect(r).toBeGreaterThan(0)
    expect(rows[r - 1]?.[x]?.bg).toBe(CAT)
  }
})

test('witch-moon: the moon is round, never a box', () => {
  for (let maxRows = 2; maxRows <= 9; maxRows += 1) {
    // Moon width per half row, top half first.
    const widths = cells({ maxRows, tick: 0 }).flatMap(row => [
      row.filter(c => (c.ch === '▀' ? c.color : c.bg) === MOON || (c.ch === '▀' ? c.color : c.bg) === CRATER).length,
      row.filter(c => c.bg === MOON || c.bg === CRATER).length,
    ]).filter(w => w > 0)
    expect(widths[0] ?? 0).toBeLessThan(Math.max(...widths))
  }
})

test('witch-moon: the witch flies across and passes in front of the moon', () => {
  // Leftmost witch cell per tick.
  const left = (tick: number): number => Math.min(...cells({ maxRows: 8, tick }).map(row => row.findIndex(c => c.bg === WITCH || c.color === WITCH)).filter(x => x >= 0))
  expect(left(40)).toBeGreaterThan(left(30))
  // Somewhere in her loop she covers part of the moon: a cell holds both.
  const over = Array.from({ length: 100 }, (_, tick) => cells({ maxRows: 8, tick })).some(rows =>
    rows.flat().some(c => (c.color === WITCH && c.bg === MOON) || (c.color === MOON && c.bg === WITCH)),
  )
  expect(over).toBe(true)
})

test('witch-moon: the cat sleeps late at night', () => {
  const eyes = (local: LocalTime | null): string => cells({ maxRows: 6, local }).flat().filter(c => c.color === EYE).map(c => c.ch).join('')
  expect(eyes(at(2))).toBe('‿‿')
  expect(eyes(null)).not.toBe('‿‿')
})

test('witch-moon: the fuller the context, the more leaves on the ground', () => {
  const ground = (fill: number): number => (cells({ maxRows: 6, columns: 130, fill }).at(-1) ?? []).filter(c => c.ch === '❦' || c.ch === '•' || c.ch === '🍂' || c.ch === '🍁').length
  expect(ground(95)).toBeGreaterThan(ground(5) + 10)
})

test('witch-moon: the backdrop shows more fallen leaves as the context fills', () => {
  const count = (fill: number): number => backdrop({ fill, local: null }).split('href="#leaf"').length
  expect(count(90)).toBeGreaterThan(count(0))
  expect(backdrop({ fill: 40, local: null })).toContain('prefers-reduced-motion')
})
