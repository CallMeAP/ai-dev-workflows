import { expect, test } from 'claude-code/testing'

import { checkBackdrop, checkBand, checkMounted } from '../check'
import { backdrop } from './backdrop'
import { band, launchAt } from './band'
import type { BandInput } from '../types'

test('sleigh-hangar: every row fills the band exactly, at every width, height and step', { timeoutMs: 60_000 }, () => checkBand(band))

test('sleigh-hangar: the mod draws the scene with the same rows', { timeoutMs: 60_000 }, ($, on) => checkMounted($, on, 'sleigh-hangar', band))

test('sleigh-hangar: the backdrop is a small, safe SVG', () => checkBackdrop(backdrop))

// Scene checks of our own.

const at = (over: Partial<BandInput>): BandInput => ({ columns: 80, maxRows: 5, tick: 40, step: 10, phase: 0, fill: 40, local: null, ...over })
const textOf = (input: BandInput): string[] => (band(input) ?? []).map(row => row.cells.map(cell => cell.ch).join(''))
const floorOf = (input: BandInput): string => textOf(input).at(-1) ?? ''

test('sleigh-hangar: elves work on the sleigh and the reindeer eat', () => {
  const floor = floorOf(at({}))

  expect(floor).toContain('🛷')
  expect(floor).toContain('🔧')
  expect(floor).toContain('🦌')
  expect(floor).toContain('🧝')
})

test('sleigh-hangar: a countdown runs, then the sleigh rolls out through the door on the left', () => {
  expect(launchAt(165, 80).part).toBe('count')
  expect(textOf(at({ tick: 160 })).join('')).toContain('START IN 3')
  expect(textOf(at({ tick: 168 })).join('')).toContain('START IN 1')

  const parked = floorOf(at({ tick: 171 })).indexOf('🛷')
  const rolling = floorOf(at({ tick: 180 })).indexOf('🛷')
  expect(rolling).toBeLessThan(parked)
  expect(textOf(at({ tick: 180 })).join('')).toContain('LOS LOS LOS')

  // Later the sleigh is gone, then work starts again.
  const gone = Array.from({ length: 80 }, (_, i) => 172 + i).find(tick => launchAt(tick, 80).part === 'gone') ?? 0
  expect(floorOf(at({ tick: gone }))).not.toContain('🛷')
  expect(textOf(at({ tick: gone })).join('')).toContain('GUTEN FLUG')
})

test('sleigh-hangar: the door on the left shows the night sky', () => {
  const rows = band(at({})) ?? []

  expect(rows[0]?.cells[0]?.bg).toBe('#1b2138')
  // The runway floor is snow, and the frame stands at the door's edge.
  const floor = rows.at(-1)?.cells ?? []
  expect(floor[0]?.bg).toBe('#e6eef5')
  const doorW = Math.max(7, Math.min(40, Math.round(80 * 0.22)))
  expect(floor[doorW - 1]?.ch).toBe('█')
})

test('sleigh-hangar: on narrow bands the board drops the item instead of cutting it', () => {
  for (const columns of [24, 30, 40]) {
    for (let step = 0; step < 6; step += 1) {
      const wall = textOf(at({ columns, step }))[1] ?? ''
      expect(/ STARTCHECK(?: · \p{L}+ ok)? /u.test(wall), `${columns} columns: ${wall}`).toBe(true)
    }
  }
})

test('sleigh-hangar: after Christmas Eve the board says the sleigh is back', () => {
  expect(textOf(at({ local: { year: 2026, month: 12, day: 27, hour: 20, minute: 0 } })).join('')).toContain('DAHEIM')
})

test('sleigh-hangar: the reindeer eat the hay as the context fills', () => {
  const hay = (fill: number) => Array.from(floorOf(at({ fill }))).filter(ch => ch === '🌾').length

  expect(hay(0)).toBe(3)
  expect(hay(100)).toBe(0)
  expect(textOf(at({ fill: 95 })).join('')).toContain('MEHR HEU!')
})

test('sleigh-hangar: the board counts the days to Christmas Eve, and Santa boards on the 24th', () => {
  const dec = (day: number, hour: number) => ({ year: 2026, month: 12, day, hour, minute: 0 })

  expect(textOf(at({ local: dec(14, 20) })).join('')).toContain('T-10 TAGE')
  expect(textOf(at({ local: dec(24, 12) })).join('')).toContain('HEUTE NACHT')
  expect(floorOf(at({ local: dec(24, 21), tick: 165 }))).toContain('🎅')
  expect(floorOf(at({ local: dec(14, 21), tick: 165 }))).not.toContain('🎅')
})

test('sleigh-hangar: two rows still show the board and the sleigh', () => {
  const rows = textOf(at({ maxRows: 2, columns: 60 }))

  expect(rows.length).toBe(2)
  expect(rows[0]).toContain('STARTCHECK')
  expect(rows[1]).toContain('🛷')
})
