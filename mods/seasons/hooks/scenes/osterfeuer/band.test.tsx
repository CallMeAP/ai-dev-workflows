import { expect, test } from 'claude-code/testing'

import { checkBackdrop, checkBand, checkMounted } from '../check'
import { alt, backdrop } from './backdrop'
import { band, flameScale } from './band'
import type { BandInput, BandRow, LocalTime } from '../types'

test('osterfeuer: every row fills the band exactly, at every width, height and step', { timeoutMs: 60_000 }, () => checkBand(band))

test('osterfeuer: the mod draws the scene with the same rows', { timeoutMs: 60_000 }, ($, on) => checkMounted($, on, 'osterfeuer', band))

test('osterfeuer: the backdrop is a small, safe SVG', () => checkBackdrop(backdrop))

const at = (extra: Partial<BandInput> = {}): BandInput => ({
  columns: 80,
  maxRows: 5,
  tick: 0,
  step: 0,
  phase: 0,
  fill: 0,
  local: EASTER_EVE,
  ...extra,
})
const cells = (rows: BandRow[] | null) => (rows ?? []).flatMap(row => row.cells)
const text = (rows: BandRow[] | null): string => (rows ?? []).map(row => row.cells.map(cell => cell.ch).join('')).join('\n')
// Holy Saturday night, when the Osterfeuer burns.
const EASTER_EVE: LocalTime = { year: 2027, month: 3, day: 27, hour: 21, minute: 0 }
const FLAMES = ['#ffe08a', '#ffb347', '#ff8c1a', '#ff5a1f']

test('osterfeuer: the fire burns down as the context fills', () => {
  const flames = (fill: number): number => {
    let n = 0

    for (let tick = 0; tick < 20; tick += 1) {
      n += cells(band(at({ fill, tick, maxRows: 8 }))).filter(cell => cell.ch === '▄' && FLAMES.includes(cell.color ?? '')).length
    }

    return n
  }

  expect(flameScale(0)).toBe(1)
  expect(flameScale(100)).toBeGreaterThan(0.5)
  expect(flames(0)).toBeGreaterThan(flames(100))
})

test('osterfeuer: sparks fly in the sky at different heights and move with the tick', () => {
  // maxRows 8: two ground rows, so the sky is rows 0 to 5.
  const hz = 6
  const sparks = (tick: number): string[] =>
    (band(at({ tick, maxRows: 8 })) ?? [])
      .slice(0, hz)
      .map(row => row.cells.map(cell => (['∗', '•', '·', '˙'].includes(cell.ch) && FLAMES.includes(cell.color ?? '') ? cell.ch : ' ')).join(''))
  const seen = Array.from({ length: 12 }, (_, tick) => sparks(tick))
  const heights = new Set(seen.flatMap(frame => frame.flatMap((line, y) => (line.trim() === '' ? [] : [y]))))

  expect(heights.size).toBeGreaterThan(1)
  expect(new Set(seen.map(frame => frame.join('\n'))).size).toBeGreaterThan(1)
})

test('osterfeuer: people stand round the fire, even in a two-row band', () => {
  for (const maxRows of [2, 5, 8]) {
    const rows = band(at({ maxRows }))

    expect(cells(rows).filter(cell => cell.ch === '●' && cell.color === '#120c0a').length).toBeGreaterThan(3)
    expect(cells(rows).some(cell => cell.ch === '▄' && FLAMES.includes(cell.color ?? ''))).toBe(true)
  }
})

test('osterfeuer: a greeting when there is room, none in a small band', () => {
  expect(text(band(at({ maxRows: 5 })))).toContain('Frohe Ostern')
  expect(text(band(at({ maxRows: 3 })))).not.toContain('Frohe Ostern')
  expect(text(band(at({ maxRows: 5, columns: 50 })))).not.toContain('Frohe Ostern')
})

test('osterfeuer: every row has the band width and a background', () => {
  for (const columns of [24, 61, 160]) {
    for (let maxRows = 1; maxRows <= 10; maxRows += 1) {
      const rows = band(at({ columns, maxRows, tick: 7, step: 1 })) ?? []

      expect(rows.length).toBe(Math.min(maxRows, 10))
      expect(rows.every(row => row.cells.length === columns && row.cells.every(cell => cell.bg !== undefined))).toBe(true)
    }
  }
})

test('osterfeuer: the desktop fire is lower with a full context, and rests calmly', () => {
  const svg = backdrop({ fill: 0, local: EASTER_EVE })

  expect(svg).toContain('scale(1 1)')
  expect(backdrop({ fill: 100, local: EASTER_EVE })).toContain('scale(1 0.55)')
  expect(svg).toContain('prefers-reduced-motion')
  expect(alt).toContain('bonfire')
})
