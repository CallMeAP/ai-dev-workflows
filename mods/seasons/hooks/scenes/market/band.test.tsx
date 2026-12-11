import { expect, test } from 'claude-code/testing'

import { checkBackdrop, checkBand, checkMounted } from '../check'
import { backdrop } from './backdrop'
import { band, bandPlays, isOpen } from './band'
import type { BandInput, BandRow } from '../types'

test('market: every row fills the band exactly, at every width, height and step', { timeoutMs: 60_000 }, () => checkBand(band))

test('market: the mod draws the scene with the same rows', { timeoutMs: 60_000 }, ($, on) => checkMounted($, on, 'market', band))

test('market: the backdrop is a small, safe SVG', () => checkBackdrop(backdrop))

const input = (over: Partial<BandInput> = {}): BandInput => ({ columns: 80, maxRows: 5, tick: 0, step: 0, phase: 0, fill: 40, local: null, ...over })
const text = (rows: BandRow[] | null): string => (rows ?? []).map(row => row.cells.map(cell => cell.ch).join('')).join('\n')
const night = { year: 2026, month: 12, day: 14, hour: 23, minute: 0 }

test('market: two rows show the stall roofs and the counters with the wares', () => {
  const rows = band(input({ maxRows: 2 })) ?? []

  expect(rows.map(row => row.key)).toEqual(['market-roof-0', 'market-counter-1'])
  expect(text(rows)).toContain('☕')
  expect(text(rows)).toContain('♥')
  expect(text(rows)).toContain('🎠')
})

test('market: the stalls carry their signs when there is room', () => {
  expect(text(band(input()))).toContain('Glühwein')
  expect(text(band(input()))).toContain('Lebkuchen')
})

test('market: the brass band plays now and then', () => {
  expect(bandPlays(0, true)).toBe(true)
  expect(bandPlays(100, true)).toBe(false)
  expect(bandPlays(240, true)).toBe(true)
  expect(text(band(input({ tick: 10 })))).toContain('🎺')
  expect(text(band(input({ tick: 100 })))).not.toContain('🎺')
})

test('market: the carousel turns', () => {
  // Only the carousel cells of the counter row (layout x 32 to 49 at 80 columns).
  const ride = (tick: number): string =>
    (band(input({ tick }))?.find(row => row.key.includes('counter'))?.cells ?? [])
      .slice(32, 50)
      .map(cell => cell.ch)
      .join('')

  expect(ride(1)).toContain('🎠')
  expect(ride(1)).not.toBe(ride(3))
})

test('market: steam rises above the Glühwein stall', () => {
  const sky = band(input())?.[0]

  expect(sky?.cells.some(cell => cell.ch === '~')).toBe(true)
})

test('market: closed at night: shutters down, nobody about, no band', () => {
  expect(isOpen(night)).toBe(false)
  expect(isOpen({ ...night, hour: 12 })).toBe(true)
  const closed = text(band(input({ tick: 10, local: night })))

  expect(closed).not.toContain('☕')
  expect(closed).not.toContain('🚶')
  expect(closed).not.toContain('🎺')
  expect(closed).toContain('─')
  expect(closed).not.toMatch(/[~∘♪♫]/)
})

test('market: more context fill puts more snow on the roofs', () => {
  const snow = (fill: number) => (band(input({ fill }))?.find(row => row.key.includes('roof'))?.cells ?? []).filter(cell => cell.ch === '▀').length

  expect(snow(0)).toBe(0)
  expect(snow(90)).toBeGreaterThan(snow(30))
})

test('market: the backdrop snow grows with the fill', () => {
  expect(backdrop({ fill: 90, local: null })).not.toBe(backdrop({ fill: 40, local: null }))
})

test('market: under reduced motion every animated part stops', () => {
  const svg = backdrop({ fill: 40, local: null })
  const calm = svg.split('@media (prefers-reduced-motion: reduce){')[1]?.split('</style>')[0] ?? ''
  const rules = calm.split('}').map(rule => rule.split('{'))

  for (const cls of ['tw', 'tw2', 'bl', 'bl2', 'st', 'sw', 'bob', 'spin', 'nt', 'wr', 'wl']) {
    expect(svg).toContain(`class="${cls}"`)
    const stopped = rules.some(([sel, body]) => (sel ?? '').split(',').some(x => x.trim() === `.${cls}`) && (body ?? '').includes('animation:none'))

    expect(stopped).toBe(true)
  }
})
