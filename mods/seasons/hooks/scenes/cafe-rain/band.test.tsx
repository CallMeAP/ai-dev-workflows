import { expect, test } from 'claude-code/testing'

import { checkBackdrop, checkBand, checkMounted } from '../check'
import { backdrop } from './backdrop'
import { band } from './band'
import type { BandInput, Cell, LocalTime } from '../types'

test('cafe-rain: every row fills the band exactly, at every width, height and step', { timeoutMs: 60_000 }, () => checkBand(band))

test('cafe-rain: the mod draws the scene with the same rows', { timeoutMs: 60_000 }, ($, on) => checkMounted($, on, 'cafe-rain', band))

test('cafe-rain: the backdrop is a small, safe SVG', () => checkBackdrop(backdrop))

// Scene tests: the table, the rain, the time of day and the small heights.

const at = (hour: number): LocalTime => ({ year: 2026, month: 11, day: 5, hour, minute: 0 })
const input = (more: Partial<BandInput> = {}): BandInput => ({
  columns: 80, maxRows: 5, tick: 4, step: 1, phase: 0, fill: 40, local: at(20), ...more,
})
const cells = (more: Partial<BandInput> = {}): Cell[][] => (band(input(more)) ?? []).map(row => row.cells)
const text = (rows: Cell[][]): string => rows.flat().map(c => c.ch).join('')

test('cafe-rain: the table holds the Melange, the Kipferl and the newspaper at every height', () => {
  for (const maxRows of [1, 2, 3, 5, 8]) {
    const rows = cells({ maxRows })
    expect(rows.length).toBe(Math.min(maxRows, 8))
    expect(text(rows)).toContain('☕')
    expect(text(rows)).toContain('🥐')
    expect(text(rows)).toContain('📰')
  }
  expect(band(input({ columns: 23 }))).toBeNull()
})

test('cafe-rain: when the context is nearly full, the Kipferl is eaten', () => {
  expect(text(cells({ fill: 79 }))).toContain('🥐')
  expect(text(cells({ fill: 80 }))).not.toContain('🥐')
  expect(cells({ fill: 90 }).flat().some(c => c.color === '#c08a52')).toBe(true)
})

test('cafe-rain: the fuller the context, the harder it rains', () => {
  const rain = (fill: number): number => cells({ maxRows: 8, columns: 130, fill }).flat().filter(c => c.ch === '╱' && c.color === '#8fb0d8').length
  expect(rain(95)).toBeGreaterThan(rain(5) + 20)
})

test('cafe-rain: the houses across the street glow at night, not by day', () => {
  const lit = (hour: number | null): number =>
    cells({ maxRows: 5, local: hour === null ? null : at(hour) }).flat().filter(c => c.color === '#ffd36b' && c.ch !== '█').length
  expect(lit(20)).toBeGreaterThan(3)
  expect(lit(null)).toBeGreaterThan(3)
  expect(lit(12)).toBe(0)
})

test('cafe-rain: the hanging lamp shines and the rain and the umbrellas move', () => {
  for (const maxRows of [2, 5, 8]) {
    expect(cells({ maxRows }).flat().some(c => c.ch === '█' && c.color === '#ffd36b')).toBe(true)
  }
  expect(text(cells({ tick: 3 }))).not.toBe(text(cells({ tick: 4 })))
  const umbrellas = Array.from({ length: 60 }, (_, tick) => text(cells({ tick, maxRows: 2 })).includes('☔'))
  expect(umbrellas.some(Boolean)).toBe(true)
})

test('cafe-rain: the desktop rains harder with the context, eats the Kipferl and rests without motion', () => {
  const calm = backdrop({ fill: 10, local: null })
  const wet = backdrop({ fill: 90, local: null })
  expect(wet.length).toBeGreaterThan(calm.length)
  expect(calm).toContain('#dba25e')
  expect(wet).not.toContain('#dba25e')
  expect(calm).toContain('animation:none')
  expect(backdrop({ fill: 40, local: at(20) })).toBe(backdrop({ fill: 40, local: at(20) }))
})

// Where the band draws the wall frame and the mullions (same rule as band.tsx).
const frameColumns = (columns: number): number[] => {
  const wall = Math.max(2, Math.round(columns * 0.06))
  const right = columns - 1 - wall
  const panes = columns >= 60 ? 3 : 2
  return [wall, right, ...Array.from({ length: panes - 1 }, (_, p) => wall + Math.round(((right - wall) * (p + 1)) / panes))]
}

test('cafe-rain: the lamp, the steam and the rain never cover the window frame', { timeoutMs: 30_000 }, () => {
  const broken: string[] = []
  for (let columns = 24; columns <= 200; columns += 1) {
    for (const maxRows of [2, 3, 4, 5, 8]) {
      // Ticks 0 and 2 put the steam on both of its spots; 5 moves the rain.
      for (const tick of [0, 2, 5]) {
        const rows = band(input({ columns, maxRows, tick, step: Math.floor(tick / 4), fill: 95 })) ?? []
        for (const row of rows.filter(r => r.key.startsWith('glass'))) {
          for (const x of frameColumns(columns)) {
            const c = row.cells[x]
            if (c?.ch !== '█' || c.color !== '#4a2c14') {
              broken.push(`${columns}x${maxRows} tick ${tick} ${row.key} col ${x}: ${c?.ch}`)
            }
          }
        }
      }
    }
  }
  expect(broken.slice(0, 5)).toEqual([])
})

test('cafe-rain: the lamp hangs over the cup and lights it, inside in front of the houses', () => {
  for (const columns of [24, 40, 60, 80, 130, 160]) {
    for (const maxRows of [2, 3, 5, 8]) {
      const rows = band(input({ columns, maxRows })) ?? []
      const table = rows.find(r => r.key === 'table')?.cells ?? []
      const cup = table.findIndex(c => c.ch === '☕')
      expect(table[cup]?.bg).toBe('#e6d3a8')
      const glass = rows.filter(r => r.key.startsWith('glass'))
      const lampRow = glass.findIndex(r => r.cells.some(c => c.ch === '█' && c.color === '#ffd36b'))
      expect(lampRow).toBe(glass.length >= 3 ? glass.length - 2 : glass.length - 1)
    }
  }
})

test('cafe-rain: the desktop rain covers the whole window all the time, and still people stay in view', () => {
  const svg = backdrop({ fill: 40, local: null })
  // An animated element must not carry its own transform: the animation would replace it.
  expect(svg).not.toMatch(/class="(ra|rb|sl|st|walk|gl)[^"]*"[^>]*transform=/)
  for (const cls of ['ra', 'rb']) {
    const shifts = [...svg.matchAll(new RegExp(`translate\\(0 (-?\\d+)\\)"><use class="${cls}"`, 'g'))].map(m => Number(m[1])).sort((a, b) => a - b)
    // Each copy covers 300 px; the slide moves them 0 to 300 px down. The window is y 60 to 690.
    for (const slide of [0, 150, 300]) {
      const spans = shifts.map(s => [s + slide, s + slide + 300] as const)
      expect(spans[0]?.[0] ?? 999).toBeLessThanOrEqual(60)
      expect(spans[spans.length - 1]?.[1] ?? 0).toBeGreaterThanOrEqual(690)
      spans.slice(1).forEach((span, i) => expect(span[0]).toBeLessThanOrEqual((spans[i] as readonly number[])[1] as number))
    }
  }
  // Without motion the people with umbrellas rest inside the window (x 170 to 1430).
  const reduced = svg.slice(svg.indexOf('prefers-reduced-motion'))
  for (const m of reduced.matchAll(/\.(walk|w2)\{transform:translateX\((\d+)px\)\}/g)) {
    expect(Number(m[2])).toBeGreaterThan(170)
    expect(Number(m[2]) + 60).toBeLessThan(1430)
  }
  expect([...reduced.matchAll(/translateX\(\d+px\)/g)].length).toBe(2)
})
