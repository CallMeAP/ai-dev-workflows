import { expect, test } from 'claude-code/testing'

import { checkBackdrop, checkBand, checkMounted } from '../check'
import { backdrop } from './backdrop'
import { band, flashAt } from './band'
import type { BandInput, Cell, LocalTime } from '../types'

test('thunderstorm: every row fills the band exactly, at every width, height and step', { timeoutMs: 60_000 }, () => checkBand(band))

test('thunderstorm: the mod draws the scene with the same rows', { timeoutMs: 60_000 }, ($, on) => checkMounted($, on, 'thunderstorm', band))

test('thunderstorm: the backdrop is a small, safe SVG', () => checkBackdrop(backdrop))

// Scene tests: lightning, rain, the house and the small heights.

const at = (hour: number): LocalTime => ({ year: 2027, month: 6, day: 10, hour, minute: 0 })
const input = (more: Partial<BandInput> = {}): BandInput => ({
  columns: 80, maxRows: 5, tick: 4, step: 1, phase: 0, fill: 40, local: at(20), ...more,
})
const cells = (more: Partial<BandInput> = {}): Cell[][] => (band(input(more)) ?? []).map(row => row.cells)
const BOLT = '#fff4c2'
const WARM = ['#ffd36b', '#ffc85a', '#ffdb80']
const bolt = (rows: Cell[][]): number => rows.flat().filter(c => c.color === BOLT).length
const lit = (rows: Cell[][]): number => rows.flat().filter(c => c.ch === '█' && WARM.includes(c.color ?? '')).length
const rain = (rows: Cell[][]): number => rows.flat().filter(c => c.ch === '╱').length

test('thunderstorm: lightning flashes now and then, not all the time', () => {
  const ticks = Array.from({ length: 240 }, (_, i) => i)
  const flashing = ticks.filter(tick => flashAt(tick) > 0)
  expect(flashing.length).toBeGreaterThan(10)
  expect(flashing.length).toBeLessThan(ticks.length / 4)
  // A bright flash shows a bolt; a tick without a flash shows none.
  const bright = ticks.find(tick => flashAt(tick) === 2) ?? -1
  const calm = ticks.find(tick => flashAt(tick) === 0) ?? -1
  for (const maxRows of [3, 5, 8]) {
    expect(bolt(cells({ maxRows, tick: bright }))).toBeGreaterThan(0)
    expect(bolt(cells({ maxRows, tick: calm }))).toBe(0)
  }
})

test('thunderstorm: a bolt never hides the house windows', () => {
  for (let tick = 0; tick < 120; tick += 1) {
    if (flashAt(tick) > 0) {
      for (const columns of [24, 40, 80, 160]) {
        for (const maxRows of [2, 5, 8]) {
          expect(lit(cells({ columns, maxRows, tick }))).toBe(lit(cells({ columns, maxRows, tick: 0, step: 1 })))
        }
      }
    }
  }
})

test('thunderstorm: the rain falls with the tick, and the fuller the context, the more it rains', () => {
  const text = (tick: number): string => cells({ maxRows: 6, tick }).map(row => row.map(c => c.ch).join('')).join('\n')
  expect(rain(cells({ maxRows: 6 }))).toBeGreaterThan(5)
  expect(text(4)).not.toBe(text(5))
  // Most drops move one cell down and left, and keep their look.
  const calm = Array.from({ length: 200 }, (_, i) => i).find(t => flashAt(t) === 0 && flashAt(t + 1) === 0) ?? 0
  const now = cells({ maxRows: 8, columns: 130, tick: calm })
  const next = cells({ maxRows: 8, columns: 130, tick: calm + 1 })
  let drops = 0
  let moved = 0
  let same = 0
  now.slice(0, -2).forEach((row, r) =>
    row.forEach((c, x) => {
      const there = next[r + 1]?.[x - 1]
      // Only drops whose next cell is open sky.
      const open = ['#1b2138', '#20283f', '#262f4a', '#29324e', '#2c3653', '#303a58', '#1d3833'].includes(there?.bg ?? '')
      if (c.ch !== '╱' || there === undefined || !open || (there.ch !== ' ' && there.ch !== '╱')) {
        return
      }
      drops += 1
      if (there?.ch === '╱') {
        moved += 1
        same += there.dim === c.dim ? 1 : 0
      }
    }),
  )
  expect(drops).toBeGreaterThan(15)
  expect(moved).toBeGreaterThan(drops * 0.7)
  expect(same).toBe(moved)
  const total = (fill: number): number =>
    [0, 1, 2, 3].reduce((sum, tick) => sum + rain(cells({ maxRows: 8, columns: 130, fill, tick })), 0)
  expect(total(95)).toBeGreaterThan(total(5) * 1.5)
})

test('thunderstorm: the windows glow in the evening; late at night only one does', () => {
  for (const maxRows of [1, 2, 5, 8]) {
    expect(lit(cells({ maxRows }))).toBeGreaterThan(0)
    expect(cells({ maxRows }).flat().some(c => c.color === '#3a2a1a')).toBe(false)
    expect(lit(cells({ maxRows, local: null }))).toBeGreaterThan(0)
    const late = cells({ maxRows, local: at(2) })
    expect(lit(late)).toBeGreaterThan(0)
    expect(late.flat().some(c => c.color === '#3a2a1a')).toBe(true)
  }
  expect(backdrop({ fill: 40, local: at(20) })).not.toContain('#3a2a1a')
  expect(backdrop({ fill: 40, local: at(2) })).toContain('#3a2a1a')
})

test('thunderstorm: two rows still show the roof, the door and a lit window', () => {
  const rows = cells({ maxRows: 2, columns: 40 })
  expect(rows.length).toBe(2)
  expect(rows[0]?.some(c => c.color === '#a33a3a')).toBe(true)
  expect(rows[1]?.some(c => c.bg === '#3a2212')).toBe(true)
  expect(lit(rows)).toBeGreaterThan(0)
  expect(band(input({ columns: 23 }))).toBeNull()
})

test('thunderstorm: rows fit exactly on summer evenings and nights too', { timeoutMs: 30_000 }, () => {
  for (const hour of [0, 2, 12, 18, 21, 23]) {
    for (const columns of [24, 61, 80, 160]) {
      for (const maxRows of [1, 2, 3, 4, 6, 7, 8, 12]) {
        for (const tick of [0, 19, 31, 70]) {
          const rows = band(input({ columns, maxRows, tick, step: Math.floor(tick / 4), local: at(hour) })) ?? []
          expect(rows.length).toBe(Math.min(maxRows, 8))
          rows.forEach(row => {
            expect(row.cells.length).toBe(columns)
            expect(row.cells.every(c => c.ch === '█' || c.bg !== undefined)).toBe(true)
          })
        }
      }
    }
  }
})

test('thunderstorm: the desktop rain gets heavier and the puddles bigger with the context', () => {
  const streaks = (svg: string): number => (svg.match(/M\d+ \d+v\d+/g) ?? []).length
  expect(streaks(backdrop({ fill: 90, local: null }))).toBeGreaterThan(streaks(backdrop({ fill: 10, local: null })))
  const puddle = (svg: string): number => Number(/cx="360" cy="860" rx="([\d.]+)"/.exec(svg)?.[1])
  expect(puddle(backdrop({ fill: 90, local: null }))).toBeGreaterThan(puddle(backdrop({ fill: 10, local: null })))
})

test('thunderstorm: the desktop rain loops without a jump, and reduced motion stops it all', () => {
  const svg = backdrop({ fill: 40, local: null })
  // The skew slants each tile so that one loop moves by exactly one tile.
  const slant = Math.tan((16.7 * Math.PI) / 180)
  for (const [id, size] of [['ra', 300], ['rb', 420]] as const) {
    expect(svg).toContain(`<pattern id="${id}" width="${size}" height="${size}" patternUnits="userSpaceOnUse" patternTransform="skewX(-16.7)">`)
    const move = new RegExp(`@keyframes ${id}\\{to\\{transform:translate\\(-(\\d+)px,(\\d+)px\\)`).exec(svg)
    expect(Number(move?.[2])).toBe(size)
    expect(Math.abs(Number(move?.[1]) - slant * size)).toBeLessThan(0.5)
  }
  const calm = /@media \(prefers-reduced-motion: reduce\)\{(.*)\}/.exec(svg)?.[1] ?? ''
  expect(calm).toContain('.cl,.ve,.sw,.gl,.ra,.rb{animation:none}')
  expect(calm).toContain('.bo,.rp{animation:none;opacity:0}')
})

test('thunderstorm: no cloud on the roof, no sky hole at the floor, no cut puddle', () => {
  for (const tick of [0, 13, 31, 50]) {
    for (const columns of [40, 80, 130]) {
      for (const maxRows of [4, 6]) {
        const rows = cells({ columns, maxRows, tick, step: 0 })
        rows.forEach(row => {
          const roof = row.flatMap((c, x) => (c.color === '#a33a3a' ? [x] : []))
          if (roof.length > 0) {
            const from = Math.min(...roof) - 5
            const to = Math.max(...roof) + 5
            expect(row.some((c, x) => x >= from && x <= to && c.ch === '▀')).toBe(false)
          }
        })
      }
      const two = cells({ columns, maxRows: 2, tick })
      const sky = ['#1b2138', '#20283f', '#262f4a', '#29324e', '#2c3653', '#303a58']
      expect(two[1]?.some(c => c.ch === ' ' && sky.includes(c.bg ?? ''))).toBe(false)
      const meadow = cells({ columns, maxRows: 5, tick, fill: 95 })[4] ?? []
      expect(meadow[columns - 1]?.bg).not.toBe('#2f4a63')
    }
  }
})

test('thunderstorm: the bolt is at least two bold cells at small heights', () => {
  const bright = Array.from({ length: 200 }, (_, i) => i).filter(t => flashAt(t) === 2)
  for (const tick of bright) {
    for (const maxRows of [2, 3, 4]) {
      const hits = cells({ columns: 80, maxRows, tick }).flat().filter(c => c.color === BOLT)
      expect(hits.length).toBeGreaterThanOrEqual(2)
      expect(hits.every(c => c.bold === true)).toBe(true)
    }
  }
})
