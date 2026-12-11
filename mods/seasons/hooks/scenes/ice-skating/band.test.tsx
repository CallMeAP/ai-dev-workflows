import { expect, test } from 'claude-code/testing'

import { checkBackdrop, checkBand, checkMounted } from '../check'
import { backdrop } from './backdrop'
import { band } from './band'
import type { BandInput, BandRow } from '../types'

test('ice-skating: every row fills the band exactly, at every width, height and step', { timeoutMs: 60_000 }, () => checkBand(band))

test('ice-skating: the mod draws the scene with the same rows', { timeoutMs: 60_000 }, ($, on) => checkMounted($, on, 'ice-skating', band))

test('ice-skating: the backdrop is a small, safe SVG', () => checkBackdrop(backdrop))

const at = (over: Partial<BandInput> = {}): BandInput => ({ columns: 80, maxRows: 5, tick: 0, step: 0, phase: 0, fill: 40, local: null, ...over })
const row = (rows: BandRow[] | null, key: string): string => (rows ?? []).find(r => r.key === key)?.cells.map(c => c.ch).join('') ?? ''
const EVENING = { year: 2027, month: 1, day: 20, hour: 20, minute: 0 }
const LATE = { year: 2027, month: 1, day: 20, hour: 23, minute: 40 }

test('ice-skating: two rows show the shore with the stand and the ice', () => {
  const rows = band(at({ maxRows: 2 }))

  expect(rows?.map(r => r.key)).toEqual(['shore', 'ice'])
  expect(row(rows, 'shore')).toContain('PUNSCH')
})

test('ice-skating: the stand serves in the evening and is shut late at night', () => {
  expect(row(band(at({ local: EVENING })), 'shore')).toContain('☕')
  const late = row(band(at({ local: LATE })), 'shore')

  expect(late).not.toContain('☕')
  expect(late).toContain('▒')
})

test('ice-skating: skaters glide slowly, one cell every two redraws', () => {
  const ice = (tick: number) => row(band(at({ tick })), 'ice')

  expect(ice(1)).toBe(ice(0))
  expect(ice(2)).not.toBe(ice(0))
})

test('ice-skating: more snow falls as the context fills', () => {
  const flakes = (fill: number) =>
    (band(at({ maxRows: 8, fill })) ?? [])
      .filter(r => ['aurora', 'sky', 'hills', 'roof'].includes(r.key))
      .flatMap(r => r.cells)
      .filter(c => c.color === '#e6eef5' && (c.ch === '❅' || c.ch === '·')).length

  expect(flakes(100)).toBeGreaterThan(flakes(0))
})

test('ice-skating: the backdrop stand steams when open and not late at night', () => {
  expect(backdrop({ fill: 40, local: EVENING })).toContain('class="st"')
  expect(backdrop({ fill: 40, local: LATE })).not.toContain('class="st"')
})

test('ice-skating: the second lane glides one cell every three redraws', () => {
  const ice2 = (tick: number) => row(band(at({ tick })), 'ice2')

  expect(ice2(1)).toBe(ice2(0))
  expect(ice2(2)).toBe(ice2(0))
  expect(ice2(3)).not.toBe(ice2(0))
})

test('ice-skating: late at night one skater is left on the ice, in the evening more', () => {
  const people = ['🧑', '👫', '👩', '🧒', '👦', '👧', '🧓']
  // Most skaters seen on the ice at once over a full crossing.
  const most = (local: typeof EVENING) =>
    Math.max(...Array.from({ length: 200 }, (_, tick) => [...row(band(at({ tick, local })), 'ice')].filter(ch => people.includes(ch)).length))

  expect(most(LATE)).toBe(1)
  expect(most(EVENING)).toBeGreaterThan(1)
})
