import { expect, test } from 'claude-code/testing'

import { checkBackdrop, checkBand, checkMounted } from '../check'
import type { BandInput, BandRow } from '../types'
import { backdrop } from './backdrop'
import { band } from './band'

test('sleigh-ride: every row fills the band exactly, at every width, height and step', { timeoutMs: 60_000 }, () => checkBand(band))

test('sleigh-ride: the mod draws the scene with the same rows', { timeoutMs: 60_000 }, ($, on) => checkMounted($, on, 'sleigh-ride', band))

test('sleigh-ride: the backdrop is a small, safe SVG', () => checkBackdrop(backdrop))

const at = (tick: number, more: Partial<BandInput> = {}): BandRow[] =>
  band({ columns: 80, maxRows: 5, tick, step: Math.floor(tick / 4), phase: 0, fill: 40, local: null, ...more }) ?? []

const row = (rows: BandRow[], layer: string): string =>
  rows.find(r => r.key === `sleigh-${layer}`)?.cells.map(cell => cell.ch).join('') ?? ''

test('sleigh-ride: nine reindeer pull the sleigh, Santa rides behind', () => {
  const flight = row(at(30), 'flight')

  expect(flight).toContain('●🦌🦌🦌🦌🦌🦌🦌🦌🦌~🛷🎅')
})

test("sleigh-ride: Rudolph's nose blinks from one redraw to the next", () => {
  const nose = (tick: number) => at(tick).find(r => r.key === 'sleigh-flight')?.cells.find(cell => cell.ch === '●')?.color

  expect(nose(30)).not.toBe(nose(31))
  expect(nose(30)).toBe(nose(32))
})

test('sleigh-ride: a present falls into a chimney once Santa has passed it', () => {
  const ticks = Array.from({ length: 140 }, (_, tick) => tick)

  expect(ticks.some(tick => row(at(tick), 'drop').includes('🎁'))).toBe(true)
  expect(ticks.some(tick => at(tick).some(r => r.cells.some(cell => cell.ch === '✨')))).toBe(true)
})

test('sleigh-ride: two rows show the sleigh over the rooftops; three add the aurora', () => {
  expect(at(30, { maxRows: 2 }).map(r => r.key)).toEqual(['sleigh-flight', 'sleigh-roofs'])
  const three = at(30, { maxRows: 3 })

  expect(three.map(r => r.key)).toEqual(['sleigh-aurora', 'sleigh-flight', 'sleigh-roofs'])
  expect(row(three, 'aurora')).toMatch(/[░▒]/)
})

test('sleigh-ride: more snow falls as the context fills', () => {
  const flakes = (fill: number) =>
    [0, 1, 2, 3, 4, 5].reduce((sum, tick) => sum + at(tick * 4, { fill, maxRows: 8 }).flatMap(r => r.cells).filter(cell => cell.color === '#e6eef5' && (cell.ch === '∗' || cell.ch === '·')).length, 0)

  expect(flakes(95)).toBeGreaterThan(flakes(5))
})

test('sleigh-ride: the backdrop has the team, a nose that blinks, and a still look', () => {
  const svg = backdrop({ fill: 40, local: null })

  expect(svg.match(/href="#deer"/g)?.length).toBe(9)
  expect(svg).toContain('class="nose"')
  expect(svg).toContain('@keyframes p')
  // Reduced motion stops the flight and the bob.
  const still = svg.slice(svg.indexOf('prefers-reduced-motion'))
  expect(still).toMatch(/\.bob[^{]*\{animation:none/)
  expect(still).toMatch(/\.team\{animation:none/)
  // A transform on the bob group would be the start of its animation, so the team would swing far.
  expect(svg).not.toMatch(/class="bob"[^>]*transform/)
})

test('sleigh-ride: one row shows just the sleigh in the sky', () => {
  for (const columns of [24, 60, 80, 130]) {
    for (let tick = 0; tick < 200; tick += 7) {
      const rows = band({ columns, maxRows: 1, tick, step: Math.floor(tick / 4), phase: 0, fill: 40, local: null }) ?? []
      expect(rows.map(r => r.key)).toEqual(['sleigh-flight'])
      expect(rows[0]?.cells.length).toBe(columns)
    }
  }
})

test('sleigh-ride: the moon stays whole with two rows', () => {
  const moon = (columns: number) => (band({ columns, maxRows: 2, tick: 0, step: 0, phase: 0, fill: 40, local: null }) ?? []).some(r => r.cells.some(cell => cell.ch === '🌕'))
  for (const columns of [40, 60, 61, 80, 100, 130]) {
    expect(moon(columns)).toBe(true)
  }
})

test('sleigh-ride: four rows already show a falling present', () => {
  const ticks = Array.from({ length: 140 }, (_, tick) => tick)
  expect(at(0, { maxRows: 4 }).map(r => r.key)).toEqual(['sleigh-aurora', 'sleigh-flight', 'sleigh-drop', 'sleigh-roofs'])
  expect(ticks.some(tick => row(at(tick, { maxRows: 4 }), 'drop').includes('🎁'))).toBe(true)
})
