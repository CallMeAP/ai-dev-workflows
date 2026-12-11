import { expect, test } from 'claude-code/testing'

import { checkBackdrop, checkBand, checkMounted } from '../check'
import { alt, backdrop } from './backdrop'
import { band, isNight, tramFront, tramLength } from './band'
import type { BandInput, BandRow } from '../types'

test('rainy-october: every row fills the band exactly, at every width, height and step', { timeoutMs: 60_000 }, () => checkBand(band))

test('rainy-october: the mod draws the scene with the same rows', { timeoutMs: 60_000 }, ($, on) => checkMounted($, on, 'rainy-october', band))

test('rainy-october: the backdrop is a small, safe SVG', () => checkBackdrop(backdrop))

const NIGHT = { year: 2026, month: 10, day: 20, hour: 21, minute: 0 }
const DAY = { year: 2026, month: 10, day: 20, hour: 13, minute: 0 }
const at = (over: Partial<BandInput> = {}): BandInput => ({ columns: 80, maxRows: 8, tick: 40, step: 10, phase: 0, fill: 40, local: NIGHT, ...over })
const text = (rows: BandRow[] | null): string => (rows ?? []).map(r => r.cells.map(c => c.ch).join('')).join('\n')
const rowOf = (rows: BandRow[] | null, key: string): BandRow | undefined => (rows ?? []).find(r => r.key === key)

// checkBand only tries Dec/Jan times: this checks October days and nights.
test('rainy-october: October times fill the band exactly', () => {
  // Collected and checked once at the end: one expect per row made this test slow.
  const problems: string[] = []

  for (const local of [DAY, NIGHT, { ...DAY, hour: 17 }, { ...DAY, hour: 6 }]) {
    for (const columns of [24, 60, 80, 160]) {
      for (let maxRows = 1; maxRows <= 10; maxRows += 1) {
        for (const tick of [0, 13, 40, 77, 150]) {
          const rows = band(at({ columns, maxRows, tick, step: Math.floor(tick / 4), local })) ?? []
          const where = `${local.hour}h ${columns}x${maxRows} tick ${tick}`

          if (rows.length > maxRows) {
            problems.push(`${where}: ${rows.length} rows`)
          }
          rows.forEach(r => {
            if (r.cells.length !== columns) {
              problems.push(`${where} ${r.key}: ${r.cells.length} cells`)
            }
          })
        }
      }
    }
  }
  expect(problems).toEqual([])
})

test('rainy-october: two rows show the shop fronts and the street; one row keeps the street', () => {
  expect(band(at({ maxRows: 2 }))?.map(r => r.key)).toEqual(['shop', 'street'])
  expect(band(at({ maxRows: 1 }))?.map(r => r.key)).toEqual(['street'])
  expect(band(at({ columns: 23 }))).toBeNull()
})

test('rainy-october: people walk under umbrellas', () => {
  const rows = band(at({ maxRows: 2 }))

  expect(text(rows)).toContain('☔')
  expect(rowOf(rows, 'street')?.cells.some(c => c.ch === '🚶' || c.ch === '👫')).toBe(true)
})

test('rainy-october: the tram drives by and leaves again, and the cobbles mirror it', () => {
  const red = (rows: BandRow[] | null) => rowOf(rows, 'street')?.cells.filter(c => c.bg === '#b8262f').length ?? 0
  const seen = band(at({ tick: 40 }))

  expect(tramFront(80, 40)).toBe(40)
  expect(red(seen)).toBe(tramLength(80))
  expect(text(seen)).toContain('D')
  expect(rowOf(seen, 'cobble')?.cells.some(c => c.color === '#b8262f')).toBe(true)
  expect(red(band(at({ tick: 100 })))).toBe(0)
})

test('rainy-october: shop windows glow at night and stay grey by day', () => {
  const lit = (local: typeof NIGHT) => rowOf(band(at({ local, tick: 100 })), 'shop')?.cells.filter(c => c.bg === '#b5833a').length ?? 0

  expect(lit(NIGHT)).toBeGreaterThan(10)
  expect(lit(DAY)).toBe(0)
  expect(isNight(null)).toBe(true)
})

test('rainy-october: puddles grow as the context fills', () => {
  const water = (fill: number) => rowOf(band(at({ fill })), 'cobble2')?.cells.filter(c => c.bg === '#2e4a6b').length ?? 0

  expect(water(100)).toBeGreaterThan(water(0))
})

test('rainy-october: the backdrop shows the tram and lights more windows at night', () => {
  const night = backdrop({ fill: 40, local: NIGHT })
  const day = backdrop({ fill: 40, local: DAY })
  const lit = (svg: string) => svg.split('url(#win)').length

  expect(night).toContain('id="tram"')
  expect(lit(night)).toBeGreaterThan(lit(day))
  expect(alt).toContain('tram')
})

test('rainy-october: no walker stands on the tram', { timeoutMs: 60_000 }, () => {
  for (const columns of [60, 80, 130]) {
    for (let tick = 0; tick <= 200; tick += 1) {
      const street = rowOf(band(at({ columns, maxRows: 3, tick })), 'street')?.cells ?? []

      street.forEach(c => (c.ch === '🚶' || c.ch === '👫') && expect(c.bg).not.toBe('#b8262f'))
    }
  }
})

test('rainy-october: the pantograph never covers a shop sign, and signs are never cut off', { timeoutMs: 60_000 }, () => {
  for (const columns of [60, 80, 130]) {
    for (let tick = 0; tick <= 200; tick += 1) {
      const facade = rowOf(band(at({ columns, maxRows: 5, tick })), 'facade')?.cells ?? []
      const line = facade.map(c => c.ch).join('')
      const covered = facade.some(c => c.bg === '#2a2230' && '╱╲✶'.includes(c.ch))
      const words = line.match(/[A-Z]+/g) ?? []

      expect(covered).toBe(false)
      expect(words.filter(w => !['CAFE', 'BUCH', 'TABAK', 'BAR', 'BLUMEN'].includes(w))).toEqual([])
    }
  }
})

test('rainy-october: some shops stay dark at night', () => {
  const shop = rowOf(band(at({ columns: 130, tick: 100 })), 'shop')?.cells ?? []

  expect(shop.some(c => c.bg === '#2a2f40')).toBe(true)
  expect(shop.some(c => c.bg === '#b5833a')).toBe(true)
})
