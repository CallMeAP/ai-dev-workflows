import { expect, test } from 'claude-code/testing'

import { checkBackdrop, checkBand, checkMounted } from '../check'
import { backdrop } from './backdrop'
import { band, churchAt, layout, playing, prost, seated, timeOf } from './band'
import type { BandInput, BandRow } from '../types'

test('heuriger: every row fills the band exactly, at every width, height and step', { timeoutMs: 60_000 }, () => checkBand(band))

test('heuriger: the mod draws the scene with the same rows', { timeoutMs: 60_000 }, ($, on) => checkMounted($, on, 'heuriger', band))

test('heuriger: the backdrop is a small, safe SVG', () => checkBackdrop(backdrop))

const input = (over: Partial<BandInput> = {}): BandInput => ({ columns: 80, maxRows: 5, tick: 0, step: 0, phase: 0, fill: 40, local: null, ...over })
const text = (rows: BandRow[] | null): string => (rows ?? []).map(row => row.cells.map(cell => cell.ch).join('')).join('\n')
const at = (hour: number) => ({ year: 2026, month: 7, day: 14, hour, minute: 0 })

test('heuriger: two rows show the lights over the gate and the tables with wine', () => {
  const rows = band(input({ maxRows: 2 })) ?? []

  expect(rows.map(row => row.key)).toEqual(['heuriger-lights-0', 'heuriger-tables-1'])
  expect(text(rows)).toContain('🌿')
  expect(text(rows)).toContain('🏮')
  expect(text(rows)).toContain('🍷')
})

test('heuriger: the house and its sign show when there is room', () => {
  expect(text(band(input({ maxRows: 5 })))).toContain('Heuriger')
  expect(text(band(input({ maxRows: 2 })))).not.toContain('Heuriger')
})

test('heuriger: day until 17:00, dusk until 21:00, night after, closed after midnight', () => {
  expect(timeOf(null)).toBe('dusk')
  expect(timeOf(at(6))).toBe('day')
  expect(timeOf(at(16))).toBe('day')
  expect(timeOf(at(17))).toBe('dusk')
  expect(timeOf(at(20))).toBe('dusk')
  expect(timeOf(at(21))).toBe('night')
  expect(timeOf(at(0))).toBe('closed')
  expect(text(band(input({ maxRows: 4, local: at(22) })))).toContain('🌙')
})

test('heuriger: closed at night: no guests, no wine, no music', () => {
  const closed = text(band(input({ local: at(2), fill: 100 })))

  expect(closed).not.toContain('🍷')
  expect(closed).not.toContain('🪗')
  expect(closed).toContain('🌿')
})

test('heuriger: more guests as the context fills', () => {
  const count = (full: number) => Array.from({ length: 40 }, (_, i) => seated(i, full)).filter(Boolean).length

  expect(count(100)).toBe(40)
  expect(count(0)).toBeLessThan(count(60))
})

test('heuriger: the accordion plays and the glasses clink now and then', () => {
  expect(playing(0, 'dusk')).toBe(true)
  expect(playing(170, 'dusk')).toBe(false)
  expect(text(band(input({ tick: 10 })))).toContain('🪗')
  expect(text(band(input({ tick: 170 })))).not.toContain('🪗')
  expect(prost(0, 0)).toBe(true)
  expect(text(band(input({ tick: 0, fill: 100 })))).toContain('🥂')
})

test('heuriger: the backdrop follows the time of day', () => {
  const dusk = backdrop({ fill: 100, local: at(19) })
  const night = backdrop({ fill: 100, local: at(22) })
  const closed = backdrop({ fill: 100, local: at(2) })
  const moon = 'a34 34'

  expect(dusk).toContain('url(#hg)')
  expect(dusk).not.toContain(moon)
  expect(night).toContain(moon)
  expect(night).toContain('♪')
  expect(closed).not.toContain('url(#hg)')
  expect(closed).not.toContain('♪')
  // No guests' glasses when closed.
  expect(closed).not.toContain('#a8263a')
  expect(dusk).toContain('#a8263a')
})

test('heuriger: the house needs 70 columns', () => {
  expect(text(band(input({ columns: 69, maxRows: 5 })))).not.toContain('Heuriger')
  expect(text(band(input({ columns: 70, maxRows: 5 })))).toContain('Heuriger')
})

test('heuriger: when closed every bulb is off', () => {
  const rows = band(input({ local: at(2), maxRows: 8 })) ?? []
  const bulbs = rows.flatMap(row => row.cells).filter(cell => cell.ch === '●')

  expect(bulbs.length).toBeGreaterThan(0)
  for (const bulb of bulbs) {
    expect(bulb.color).toBe('#4a4048')
  }
})

test('heuriger: the tables spread over the garden, no wide empty end', () => {
  for (const columns of [40, 60, 69, 80, 130, 160]) {
    const house = columns >= 70 ? columns - 15 : -1
    const { tables } = layout(columns, house)
    const last = tables[tables.length - 1] ?? 0
    const end = house < 0 ? columns : house
    // Spare cells before the first table and after the last one (13 cells wide, 6 always kept free).
    const before = (tables[0] ?? 0) - 11
    const after = end - 6 - (last + 13)

    expect(tables.length).toBeGreaterThan(0)
    expect(Math.abs(after - before)).toBeLessThanOrEqual(1)
  }
})

test('heuriger: the accordion player sits in his own gap', () => {
  const rows = band(input({ columns: 80, maxRows: 5, tick: 10 })) ?? []
  const tables = rows.find(row => row.key.startsWith('heuriger-tables')) ?? { cells: [] }
  const { musician, tables: at0 } = layout(80, 80 - 15)
  const ch = (x: number) => tables.cells[x]?.ch

  expect(ch(musician)).toBe('🧓')
  expect(ch(musician + 2)).toBe('🪗')
  expect(ch(musician - 1)).toBe(' ')
  expect(ch(musician + 4)).toBe(' ')
  expect(at0[1] ?? 0).toBeGreaterThan(musician + 4)
})

test('heuriger: with 8 rows the far hills reach down to the lights, the church stands on a hill', () => {
  const rows = band(input({ columns: 80, maxRows: 8 })) ?? []
  const far = rows.find(row => row.key.startsWith('heuriger-far')) ?? { cells: [] }
  const lights = rows.find(row => row.key.startsWith('heuriger-lights')) ?? { cells: [] }
  const church = churchAt(80)

  expect(lights.cells.slice(10).every(cell => cell.bg === '#2a2c44')).toBe(true)
  expect(far.cells[church]?.ch).toBe('▲')
  expect(far.cells[church]?.bg).toBe('#2a2c44')
})

test('heuriger: by day a blue sky without stars, moon or glowing lights, guests still there', () => {
  const day = text(band(input({ maxRows: 8, fill: 100, local: at(14) })))
  expect(day).not.toContain('🌙')
  expect(day).not.toContain('⋆')
  const svg = backdrop({ fill: 100, local: at(14) })
  expect(svg).toContain('#35598a')
  expect(svg).not.toContain('M1440 216a34')
  expect(svg).not.toContain('url(#hg)')
  expect(svg).toContain('♪')
})
