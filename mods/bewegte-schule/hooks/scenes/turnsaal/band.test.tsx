import { expect, test } from 'claude-code/testing'

import { checkBackdrop, checkBand, checkMounted } from '../check'
import { backdrop } from './backdrop'
import { band, isNight, spots } from './band'
import type { BandInput, Cell, LocalTime } from '../types'

test('turnsaal: every row fills the band exactly, at every width, height and step', { timeoutMs: 60_000 }, () => checkBand(band))

test('turnsaal: the mod draws the scene with the same rows', { timeoutMs: 60_000 }, ($, on) => checkMounted($, on, 'turnsaal', band))

test('turnsaal: the backdrop is a small, safe SVG', () => checkBackdrop(backdrop))

// Scene tests: the equipment, the climbers, the balls, day and night, small heights.

const at = (hour: number): LocalTime => ({ year: 2026, month: 12, day: 9, hour, minute: 30 })
const input = (more: Partial<BandInput> = {}): BandInput => ({
  columns: 80, maxRows: 5, tick: 4, step: 1, phase: 0, fill: 40, local: at(10), ...more,
})
const cells = (more: Partial<BandInput> = {}): Cell[][] => (band(input(more)) ?? []).map(row => row.cells)
const text = (more: Partial<BandInput> = {}): string => cells(more).map(row => row.map(c => c.ch).join('')).join('\n')
const BRAND = ['#68b022', '#dedc00', '#c50c1f', '#B5007C']

test('turnsaal: the hall has the Sprossenwand, the rope, the bench, the mats and the basket', () => {
  const rows = cells({ columns: 130, maxRows: 7 })
  const all = rows.flat()
  const t = text({ columns: 130, maxRows: 7 })
  expect(t).toContain('╫')
  expect(t).toContain('🧗')
  expect(all.some(c => c.ch === '│' && c.color === '#8b5a2b')).toBe(true)
  expect(all.filter(c => c.ch === '▄' && c.color === '#c8955a').length).toBeGreaterThan(4)
  expect(rows.at(-1)?.some(c => c.bg === '#2f5f9e')).toBe(true)
  expect(all.some(c => c.ch === '═' && c.color === '#c50c1f')).toBe(true)
})

test('turnsaal: the things in the middle fit at every width and never overlap', () => {
  for (const columns of [24, 40, 80, 130, 160]) {
    const list = spots(10, columns - 1, true)
    list.forEach((s, i) => {
      expect(s.x).toBeGreaterThanOrEqual(10)
      expect(s.x + s.width).toBeLessThanOrEqual(columns - 1)
      const next = list[i + 1]
      if (next !== undefined) {
        expect(next.x).toBeGreaterThanOrEqual(s.x + s.width + 3)
      }
    })
  }
  expect(spots(10, 107, true).map(s => s.name)).toEqual(['rope', 'mat', 'bench', 'pass'])
  expect(spots(10, 107, false).map(s => s.name)).toEqual(['rope', 'bench', 'pass'])
})

test('turnsaal: the basketball flies to the basket and drops through the net', () => {
  const ballAt = (tick: number): { r: number; x: number } | undefined => {
    const rows = cells({ columns: 130, maxRows: 7, tick })
    for (let r = 0; r < rows.length; r += 1) {
      const x = rows[r]?.findIndex(c => c.ch === '🏀') ?? -1
      if (x >= 0) {
        return { r, x }
      }
    }

    return undefined
  }
  const start = ballAt(1)
  const top = ballAt(8)
  const drop = ballAt(12)
  expect(start).toBeDefined()
  expect(top?.x ?? 0).toBeGreaterThan(start?.x ?? 0)
  expect(top?.r ?? 9).toBeLessThan(start?.r ?? 0)
  expect(drop?.x).toBe(130 - 6)
})

test('turnsaal: balls bounce, and more context brings more of them', () => {
  const balls = (fill: number, tick = 4): number => cells({ columns: 160, maxRows: 7, fill, tick }).flat().filter(c => c.ch === '●' && BRAND.includes(c.color ?? '')).length
  expect(balls(100)).toBeGreaterThan(balls(0))
  const frames = new Set([0, 1, 2, 3].map(tick => text({ tick })))
  expect(frames.size).toBeGreaterThan(2)
})

test('turnsaal: the windows show the day, or stars at night with brighter lamps', () => {
  expect(isNight(at(21))).toBe(true)
  expect(isNight(null)).toBe(false)
  const day = cells({ maxRows: 7 })[0] ?? []
  const night = cells({ maxRows: 7, local: at(21) })[0] ?? []
  expect(day.some(c => c.bg === '#a8d4f0')).toBe(true)
  expect(night.some(c => c.bg === '#16233d')).toBe(true)
  expect(night.some(c => c.ch === '◓' && c.bold === true)).toBe(true)
  expect(day.some(c => c.ch === '◓' && c.dim === true)).toBe(true)
})

test('turnsaal: one to three rows still show the wall bars, kids and a ball', () => {
  for (const maxRows of [1, 2, 3]) {
    const t = text({ maxRows, columns: 40 })
    expect(cells({ maxRows, columns: 40 }).length).toBe(maxRows)
    expect(t).toContain('╫')
    expect(t).toMatch(/[🧗🧒👧👦]/u)
    expect(t).toMatch(/[●•]/)
  }
  expect(band(input({ columns: 23 }))).toBeNull()
})
