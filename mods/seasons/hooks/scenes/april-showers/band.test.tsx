import { expect, test } from 'claude-code/testing'

import { checkBackdrop, checkBand, checkMounted } from '../check'
import { backdrop } from './backdrop'
import { band, CLEAR_FROM, rainAt } from './band'
import type { BandInput, BandRow } from '../types'

test('april-showers: every row fills the band exactly, at every width, height and step', { timeoutMs: 60_000 }, () => checkBand(band))

test('april-showers: the mod draws the scene with the same rows', { timeoutMs: 60_000 }, ($, on) => checkMounted($, on, 'april-showers', band))

test('april-showers: the backdrop is a small, safe SVG', () => checkBackdrop(backdrop))

const DAY = { year: 2027, month: 4, day: 14, hour: 14, minute: 0 }
const NIGHT = { year: 2027, month: 4, day: 14, hour: 22, minute: 0 }
const RAINY = 10
const CLEAR = CLEAR_FROM + 2
const at = (over: Partial<BandInput> = {}): BandInput => ({ columns: 80, maxRows: 8, tick: RAINY * 4, step: RAINY, phase: 0, fill: 40, local: DAY, ...over })
const text = (rows: BandRow[] | null): string => (rows ?? []).map(r => r.cells.map(c => c.ch).join('')).join('\n')
// Cells drawn in the rainbow's half-blocks with an outer (red) band colour.
const bowCells = (rows: BandRow[] | null): number => (rows ?? []).flatMap(r => r.cells).filter(c => c.ch === '▀' && (c.color === '#7a4a5a' || c.bg === '#7a4a5a')).length

test('april-showers: the weather loop rains first, then clears', () => {
  expect(rainAt(RAINY)).toBeGreaterThan(0)
  expect(rainAt(CLEAR)).toBe(0)
  expect(rainAt(CLEAR + 40)).toBe(0)
})

test('april-showers: two rows show sky and park; one row keeps the park', () => {
  expect(band(at({ maxRows: 2 }))?.map(r => r.key)).toEqual(['sky', 'park'])
  expect(band(at({ maxRows: 1 }))?.map(r => r.key)).toEqual(['park'])
})

test('april-showers: while it rains people walk under umbrellas and the puddles ripple', () => {
  const rows = band(at())

  expect(text(rows)).toContain('☔')
  expect(text(rows)).toMatch(/[╱│]/)
  expect((rows ?? []).find(r => r.key === 'path')?.cells.some(c => ['·', '∘', '○'].includes(c.ch) && c.bg === '#2e4a6b')).toBe(true)
})

test('april-showers: on a clear afternoon the sun is out and a rainbow arcs over the park', () => {
  const rows = band(at({ step: CLEAR, tick: CLEAR * 4 }))

  expect(text(rows)).toContain('🌞')
  expect(text(rows)).not.toContain('☔')
  expect(bowCells(rows)).toBeGreaterThan(10)
  expect(text(band(at({ step: CLEAR, tick: CLEAR * 4, maxRows: 2 })))).toContain('🌈')
})

test('april-showers: on a clear night the moon shows and no rainbow', () => {
  const rows = band(at({ step: CLEAR, tick: CLEAR * 4, local: NIGHT }))

  expect(text(rows)).toContain('🌙')
  expect(bowCells(rows)).toBe(0)
  expect(text(band(at({ step: CLEAR, tick: CLEAR * 4, local: NIGHT, maxRows: 2 })))).not.toContain('🌈')
})

test('april-showers: puddles grow as the context fills', () => {
  const water = (fill: number) => (band(at({ fill })) ?? []).find(r => r.key === 'path')?.cells.filter(c => c.bg === '#2e4a6b').length ?? 0

  expect(water(100)).toBeGreaterThan(water(0))
})

test('april-showers: the backdrop has a rainbow by day and none at night', () => {
  expect(backdrop({ fill: 40, local: DAY })).toContain('class="bow"')
  expect(backdrop({ fill: 40, local: NIGHT })).not.toContain('class="bow"')
})

// Many frames: a few widths, every step of the loop, day and night.
const frames = (maxRows: number): BandRow[][] =>
  [60, 80, 130].flatMap(columns =>
    Array.from({ length: 160 }, (_, tick) => band(at({ columns, maxRows, tick, step: Math.floor(tick / 4), local: tick % 2 ? DAY : NIGHT })) ?? []))

test('april-showers: at two rows every lamp keeps its post under it', () => {
  for (const [sky, park] of frames(2)) {
    sky?.cells.forEach((c, x) => c.ch === '●' && expect(park?.cells[x]?.ch).toBe('│'))
  }
})

test('april-showers: no rain falls inside the tree crowns', () => {
  for (const rows of frames(8)) {
    const crowns = rows.find(r => r.key === 'trees')?.cells ?? []

    expect(crowns.filter(c => c.bg === '#3f8f4f' && c.ch === '╱').length).toBe(0)
  }
})

test('april-showers: the rainbow leaves no sky hole around a lamp', () => {
  for (const columns of [80, 130]) {
    for (const maxRows of [5, 8]) {
      const rows = band(at({ columns, maxRows, step: CLEAR, tick: CLEAR * 4 })) ?? []
      const skies = new Set(rows.flatMap(r => r.cells).filter(c => c.ch === ' ').map(c => c.bg))

      rows.forEach((r, i) => r.cells.forEach((c, x) => {
        const near = [r.cells[x - 1], r.cells[x + 1]]

        // A lamp between two rainbow cells takes a rainbow colour too.
        if (c.ch === '●' && near.every(n => n?.ch === '▀')) {
          expect(skies.has(c.bg)).toBe(false)
        }
      }))
    }
  }
})
