import { expect, test } from 'claude-code/testing'

import { checkBackdrop, checkBand, checkMounted } from '../check'
import { backdrop } from './backdrop'
import { band } from './band'

test('weinlese: every row fills the band exactly, at every width, height and step', { timeoutMs: 60_000 }, () => checkBand(band))

test('weinlese: the mod draws the scene with the same rows', { timeoutMs: 60_000 }, ($, on) => checkMounted($, on, 'weinlese', band))

test('weinlese: the backdrop is a small, safe SVG', () => checkBackdrop(backdrop))

const at = (hour: number) => ({ year: 2026, month: 9, day: 20, hour, minute: 0 })
const input = (tick: number, local: ReturnType<typeof at> | null, fill = 40, maxRows = 4, columns = 80) => ({ columns, maxRows, tick, step: Math.floor(tick / 4), phase: 0, fill, local })
const text = (rows: ReturnType<typeof band>) => (rows ?? []).map(row => row.cells.map(cell => cell.ch).join('')).join('\n')
const count = (rows: ReturnType<typeof band>, ch: string) => text(rows).split(ch).length - 1

test('weinlese: Sturm, a tractor and baskets at every height, grapes in the vines from 3 rows', () => {
  for (let maxRows = 2; maxRows <= 10; maxRows += 1) {
    // At tick 90 the tractor is in the middle of the band.
    const rows = band(input(90, at(15), 40, maxRows))

    expect(text(rows)).toContain('Sturm')
    expect(count(rows, '🥂')).toBe(1)
    expect(count(rows, '🚜')).toBe(1)
    expect(count(rows, '🧺')).toBeGreaterThan(0)
    // The vines are calm: a bunch every 10-12 cells.
    expect(count(rows, '🍇')).toBeGreaterThan(maxRows >= 3 ? 2 : 0)
  }
})

test('weinlese: pickers and starlings by day, the moon and no pickers at night', () => {
  const day = band(input(5, at(15)))
  const night = band(input(5, at(22)))

  expect(count(day, '👒')).toBeGreaterThan(1)
  expect(count(day, '🌙')).toBe(0)
  expect(text(day)).toContain('v')
  expect(count(night, '👒')).toBe(0)
  expect(count(night, '🌙')).toBe(1)
  expect(text(band(input(5, null)))).toBe(text(band(input(5, at(17)))))
})

test('weinlese: the tractor drives by day and is parked at night', () => {
  const tractorX = (tick: number, hour: number) => (band(input(tick, at(hour)))?.at(-1)?.cells ?? []).findIndex(cell => cell.ch === '🚜')

  expect(tractorX(0, 15)).not.toBe(tractorX(30, 15))
  expect(tractorX(0, 23)).toBe(tractorX(30, 23))
})

test('weinlese: the trailer fills with grapes as the context fills', () => {
  const load = (fill: number) => (band(input(90, at(15), fill))?.at(-1)?.cells ?? []).filter(cell => cell.ch === '●').length

  expect(load(0)).toBe(1)
  expect(load(100)).toBe(6)
  expect(load(100)).toBeGreaterThan(load(40))
})

test('weinlese: the backdrop has a sun by day, a moon and lantern at night, and a bigger load as the context fills', () => {
  expect(backdrop({ fill: 40, local: at(15) })).toContain('url(#sunglow)')
  expect(backdrop({ fill: 40, local: at(22) })).toContain('url(#lantern)')
  expect(backdrop({ fill: 40, local: at(22) })).not.toContain('url(#sunglow)')
  expect(backdrop({ fill: 90, local: null })).not.toBe(backdrop({ fill: 0, local: null }))
})

test('weinlese: at least two pickers by day and both baskets at night, at every height', () => {
  for (const columns of [60, 80]) {
    for (let maxRows = 2; maxRows <= 10; maxRows += 1) {
      // Tick 0: the tractor has not come in yet, so it covers no picker on the track.
      expect(count(band(input(0, at(15), 40, maxRows, columns)), '👒')).toBeGreaterThanOrEqual(2)
      expect(count(band(input(90, at(22), 40, maxRows, columns)), '🧺')).toBe(2)
    }
  }
})

test('weinlese: no picker blinks in and out as they move', () => {
  for (const columns of [40, 60, 80]) {
    // At 4 rows the pickers stand in a vine row, away from the tractor.
    const first = count(band(input(0, at(15), 40, 4, columns)), '👒')

    for (let tick = 0; tick <= 200; tick += 1) {
      expect(count(band(input(tick, at(15), 40, 4, columns)), '👒')).toBe(first)
    }
  }
})

test('weinlese: the crescent moon is cut by a mask, with no dark disc on the sky', () => {
  const night = backdrop({ fill: 40, local: at(22) })

  expect(night).toContain('mask="url(#crescent)"')
  expect(night).not.toContain('fill="#20283f"/>')
})
