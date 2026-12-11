import { expect, test } from 'claude-code/testing'

import { checkBackdrop, checkBand, checkMounted } from '../check'
import { backdrop } from './backdrop'
import { band, candleCount, candleState } from './band'
import type { BandInput, Cell, LocalTime } from '../types'

test('birthday-cake: every row fills the band exactly, at every width, height and step', { timeoutMs: 60_000 }, () => checkBand(band))

test('birthday-cake: the mod draws the scene with the same rows', { timeoutMs: 60_000 }, ($, on) => checkMounted($, on, 'birthday-cake', band))

test('birthday-cake: the backdrop is a small, safe SVG', () => checkBackdrop(backdrop))

// Scene tests: the candles, the blow-out cycle, the slice and small heights.

const at = (hour: number): LocalTime => ({ year: 2027, month: 4, day: 5, hour, minute: 0 })
const input = (more: Partial<BandInput> = {}): BandInput => ({
  columns: 80, maxRows: 5, tick: 4, step: 1, phase: 0, fill: 40, local: at(18), ...more,
})
const cells = (more: Partial<BandInput> = {}): Cell[][] => (band(input(more)) ?? []).map(row => row.cells)
const FLAMES = ['#ffd36b', '#ffb347', '#ff8c1a']
const flames = (rows: Cell[][]): number => rows.flat().filter(c => FLAMES.includes(c.color ?? '') && (c.ch === '●' || c.ch === '•')).length
const smoke = (rows: Cell[][]): number => rows.flat().filter(c => c.ch === '˙').length

test('birthday-cake: every candle burns, then all are blown out, then lit again', () => {
  for (const maxRows of [2, 3, 5, 8]) {
    const n = candleCount(40, 80)
    expect(flames(cells({ maxRows, tick: 4 }))).toBe(n)
    expect(flames(cells({ maxRows, tick: 40 }))).toBe(0)
    expect(smoke(cells({ maxRows, tick: 40 }))).toBe(n)
    expect(flames(cells({ maxRows, tick: 47 }))).toBe(n)
    expect(flames(cells({ maxRows, tick: 48 + 4 }))).toBe(n)
  }
})

test('birthday-cake: the breath blows the candles out from left to right', () => {
  const n = 6
  const states = Array.from({ length: n }, (_, i) => candleState(35, i, n))
  expect(states).toEqual(['out', 'out', 'out', 'lit', 'lit', 'lit'])
  // The match lights them again from the left.
  expect(Array.from({ length: n }, (_, i) => candleState(45, i, n))).toEqual(['lit', 'lit', 'lit', 'out', 'out', 'out'])
  const text = cells({ tick: 35 }).map(row => row.map(c => c.ch).join('')).join('\n')
  expect(text).toContain('~~')
})

test('birthday-cake: the fuller the context, the more candles', () => {
  expect(candleCount(0, 80)).toBe(3)
  expect(candleCount(100, 80)).toBe(11)
  expect(flames(cells({ fill: 95 }))).toBeGreaterThan(flames(cells({ fill: 5 })))
  // A narrow band still fits the cake.
  expect(candleCount(100, 24)).toBeLessThanOrEqual(6)
})

test('birthday-cake: late in the evening a slice is cut out', () => {
  const wedge = (rows: Cell[][]): boolean => rows.flat().some(c => c.ch === '◢')
  expect(wedge(cells({ local: at(22) }))).toBe(true)
  expect(wedge(cells({ local: at(18) }))).toBe(false)
  expect(wedge(cells({ local: null }))).toBe(false)
})

test('birthday-cake: two rows still show flames, candles and cake; the greeting shows when tall', () => {
  const two = cells({ maxRows: 2, columns: 40 })
  expect(two.length).toBe(2)
  expect(flames(two)).toBeGreaterThan(0)
  expect(two[1]?.some(c => c.bg === '#d9779c')).toBe(true)
  const tall = cells({ maxRows: 8 }).map(row => row.map(c => c.ch).join('')).join('\n')
  expect(tall).toContain('Happy Birthday!')
  expect(tall).toContain('🎈')
  expect(tall).toContain('🎁')
  expect(band(input({ columns: 23 }))).toBeNull()
})

test('birthday-cake: the backdrop has more candles with more context, rests lit, and shows the slice late', () => {
  const count = (svg: string): number => svg.split('class="bo"').length - 1
  expect(count(backdrop({ fill: 95, local: null }))).toBeGreaterThan(count(backdrop({ fill: 5, local: null })))
  const svg = backdrop({ fill: 40, local: null })
  expect(svg).toContain('prefers-reduced-motion')
  // At rest the smoke is hidden and the flames show.
  expect(svg).toContain('.sm{opacity:0')
  expect(backdrop({ fill: 40, local: at(22) }).length).toBeGreaterThan(svg.length)
})

test('birthday-cake: the cake, flames and greeting never sit in a window', () => {
  const SKY = ['#1b2138', '#20283f', '#262f4a', '#29324e', '#2c3653', '#303a58']
  const CAKE = ['#fff1dc', '#9fd8ef', '#f7c6d9', '#fff4c2', '#b6e3b0', '#c9b6f2', '#e3b23c', ...FLAMES]
  for (const columns of [24, 30, 40, 46, 50, 60, 80]) {
    for (const maxRows of [4, 5, 8]) {
      for (const hour of [15, 22]) {
        const rows = cells({ columns, maxRows, fill: 100, local: at(hour) })
        const windowCols = new Set<number>()
        const cakeCols = new Set<number>()
        rows.forEach(row => row.forEach((c, x) => {
          if (c.color === '#4a2c14' || SKY.includes(c.bg ?? '')) {
            windowCols.add(x)
          }
          if (c.bg === '#d9779c' || (CAKE.includes(c.color ?? '') && c.ch !== '▀' && c.ch !== '·' && c.ch !== '✧')) {
            cakeCols.add(x)
          }
        }))
        expect([...cakeCols].filter(x => windowCols.has(x))).toEqual([])
      }
    }
  }
})

test('birthday-cake: the bunting stays between the windows', () => {
  const top = cells({ columns: 80, maxRows: 8 })[0] ?? []
  expect(top[0]?.ch).toBe(' ')
  expect(top[1]?.ch).toBe(' ')
  expect(top[79]?.ch).toBe(' ')
  // Two windows from 50 columns.
  expect((cells({ columns: 60, maxRows: 5 })[1] ?? []).filter(c => c.color === '#4a2c14' && c.ch === '█').length).toBe(4)
})

test('birthday-cake: balloons bob in turn and stay off a one-row band', () => {
  // At 80 columns the first two balloons hang at x 21 and x 58.
  const rowOf = (step: number, x: number): number => cells({ maxRows: 8, step }).findIndex(row => row[x]?.ch === '🎈')
  expect(rowOf(0, 21)).toBeGreaterThanOrEqual(0)
  expect(rowOf(0, 21)).not.toBe(rowOf(0, 58))
  expect(rowOf(1, 21)).toBe(rowOf(0, 58))
  expect(cells({ maxRows: 1 }).flat().some(c => c.ch === '🎈')).toBe(false)
})

test('birthday-cake: on a low band the blown-out candles look dim', () => {
  for (const maxRows of [2, 3, 4]) {
    expect(cells({ maxRows, tick: 40 }).flat().some(c => c.dim === true && c.color !== undefined && c.color !== '#aab4c0')).toBe(true)
  }
})

test('birthday-cake: the backdrop candles fit the top tier and the smoke rises from the candles', () => {
  for (const fill of [0, 50, 96, 100]) {
    const svg = backdrop({ fill, local: null })
    const xs = [...svg.matchAll(/<rect x="([\d.]+)" y="[\d.]+" width="12"/g)].map(m => Number(m[1]))
    expect(xs.length).toBe(candleCount(fill, 160))
    expect(Math.min(...xs)).toBeGreaterThanOrEqual(680)
    expect(Math.max(...xs) + 12).toBeLessThanOrEqual(920)
    expect(svg).toMatch(/\.sm\{[^}]*transform-box:fill-box;transform-origin:center/)
  }
})
