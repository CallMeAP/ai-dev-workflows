import { expect, test } from 'claude-code/testing'

import { checkBackdrop, checkBand, checkMounted } from '../check'
import { backdrop } from './backdrop'
import { band, isMidnight, SPARKS, yearOf } from './band'
import type { BandInput, BandRow, LocalTime } from '../types'

test('fireworks: every row fills the band exactly, at every width, height and step', { timeoutMs: 60_000 }, () => checkBand(band))

test('fireworks: the mod draws the scene with the same rows', { timeoutMs: 60_000 }, ($, on) => checkMounted($, on, 'fireworks', band))

test('fireworks: the backdrop is a small, safe SVG', () => checkBackdrop(backdrop))

const at = (local: LocalTime | null, extra: Partial<BandInput> = {}): BandInput => ({
  columns: 80,
  maxRows: 3,
  tick: 0,
  step: 0,
  phase: 0,
  fill: 0,
  local,
  ...extra,
})
const text = (rows: BandRow[] | null): string => (rows ?? []).map(row => row.cells.map(cell => cell.ch).join('')).join('\n')
const EVE: LocalTime = { year: 2026, month: 12, day: 31, hour: 23, minute: 55 }
const NEW_YEAR: LocalTime = { year: 2027, month: 1, day: 1, hour: 0, minute: 10 }
// The glyphs of burst rings and glitter.
const RING = ['∗', '✧', '•', '·', '˙', '✶']
const AFTERNOON: LocalTime = { year: 2026, month: 12, day: 31, hour: 15, minute: 0 }

test('fireworks: the new year stands above the city on the eve and on New Year', () => {
  expect(text(band(at(EVE)))).toContain('Prosit 2027')
  expect(text(band(at(NEW_YEAR)))).toContain('Prosit 2027')
  expect(text(band(at(null)))).toContain('Prosit Neujahr')
  expect(yearOf(EVE)).toBe(2027)
  expect(yearOf(NEW_YEAR)).toBe(2027)
  expect(yearOf({ year: 2026, month: 12, day: 14, hour: 12, minute: 0 })).toBe(2027)
})

test('fireworks: a tall band shows the year in big gold digits', () => {
  const rows = band(at(NEW_YEAR, { maxRows: 10 })) ?? []
  const gold = rows.flatMap(row => row.cells).filter(cell => cell.ch === '█' || cell.ch === '▀' || cell.ch === '▄')

  expect(text(rows)).toContain('Prosit Neujahr')
  expect(gold.some(cell => cell.bold === true)).toBe(true)
})

test('fireworks: more bursts round midnight than in the afternoon', () => {
  const sparks = (local: LocalTime): number => {
    let n = 0

    for (let tick = 0; tick < 40; tick += 1) {
      for (const row of band(at(local, { tick, step: Math.floor(tick / 4), columns: 130, maxRows: 6 })) ?? []) {
        n += row.cells.filter(cell => RING.includes(cell.ch) && (SPARKS as readonly string[]).includes(cell.color ?? '')).length
      }
    }

    return n
  }

  expect(isMidnight(NEW_YEAR)).toBe(true)
  expect(isMidnight(AFTERNOON)).toBe(false)
  expect(isMidnight({ year: 2026, month: 12, day: 31, hour: 22, minute: 59 })).toBe(false)
  expect(isMidnight({ year: 2027, month: 1, day: 1, hour: 1, minute: 0 })).toBe(false)
  expect(sparks(NEW_YEAR)).toBeGreaterThan(sparks(AFTERNOON))
})

test('fireworks: the smoke over the city grows with the context fill', () => {
  const smoke = (fill: number): number => text(band(at(null, { fill, maxRows: 6 }))).split('░').length

  expect(smoke(90)).toBeGreaterThan(smoke(0))
})

test('fireworks: the backdrop greets the coming year', () => {
  expect(backdrop({ fill: 40, local: EVE })).toContain('Prosit 2027')
  expect(backdrop({ fill: 40, local: null })).toContain('Prosit Neujahr')
})
