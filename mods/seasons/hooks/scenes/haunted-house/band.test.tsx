import { expect, test } from 'claude-code/testing'

import { checkBackdrop, checkBand, checkMounted } from '../check'
import { backdrop } from './backdrop'
import { band } from './band'
import type { BandInput, Cell, LocalTime } from '../types'

test('haunted-house: every row fills the band exactly, at every width, height and step', { timeoutMs: 60_000 }, () => checkBand(band))

test('haunted-house: the mod draws the scene with the same rows', { timeoutMs: 60_000 }, ($, on) => checkMounted($, on, 'haunted-house', band))

test('haunted-house: the backdrop is a small, safe SVG', () => checkBackdrop(backdrop))

// Scene tests: moon and bats, windows, gate, ghost, fog and the small heights.

const at = (hour: number): LocalTime => ({ year: 2026, month: 10, day: 28, hour, minute: 0 })
const input = (more: Partial<BandInput> = {}): BandInput => ({
  columns: 80, maxRows: 5, tick: 4, step: 1, phase: 0, fill: 40, local: at(20), ...more,
})
const cells = (more: Partial<BandInput> = {}): Cell[][] => (band(input(more)) ?? []).map(row => row.cells)
const text = (more: Partial<BandInput> = {}): string => cells(more).map(row => row.map(c => c.ch).join('')).join('\n')
const LIT = ['#ffb347', '#ffd36b', '#ff8c1a']
const lit = (rows: Cell[][]): number => rows.flat().filter(c => c.ch === '█' && LIT.includes(c.color ?? '')).length

test('haunted-house: the full moon and the bats circling it, at every height', () => {
  for (const maxRows of [2, 3, 5, 9]) {
    const t = text({ maxRows })
    expect(t).toContain('🌕')
    expect(t).toContain('🦇')
  }
  // The bats move round the moon.
  const bats = (tick: number): string => cells({ tick }).map(row => row.map(c => (c.ch === '🦇' ? 'b' : '.')).join('')).join('|')
  expect(bats(0)).not.toBe(bats(3))
})

test('haunted-house: lit windows that flicker over time', () => {
  for (const maxRows of [1, 2, 5, 9]) {
    expect(lit(cells({ maxRows }))).toBeGreaterThan(0)
  }
  const look = (step: number): string => cells({ maxRows: 9, step, tick: step * 4 }).flat().filter(c => c.ch === '█' || c.ch === '▒').map(c => `${c.color}${c.dim === true}`).join()
  const looks = new Set(Array.from({ length: 8 }, (_, s) => look(s)))
  expect(looks.size).toBeGreaterThan(1)
})

test('haunted-house: the gate is shut, swings open with a creak, and shuts again', () => {
  const yard = (tick: number): string => (cells({ tick, columns: 130 }).at(-1) ?? []).map(c => c.ch).join('')
  expect(yard(0)).toContain('╫╫')
  expect(yard(0)).not.toContain('creak')
  expect(yard(9)).toContain('╲╱')
  expect(yard(11)).toContain('║  ║')
  expect(yard(11)).toContain('creak')
  expect(yard(20)).toContain('╫╫')
  expect(text({ maxRows: 2 })).not.toContain('╫')
})

test('haunted-house: the friendly ghost comes now and then, and every time in the witching hour', () => {
  const ghost = (tick: number, hour: number): boolean => text({ tick, maxRows: 6, columns: 100, local: at(hour) }).includes('👻')
  const seen = Array.from({ length: 400 }, (_, tick) => ghost(tick, 20))
  expect(seen.some(Boolean)).toBe(true)
  expect(seen.filter(Boolean).length).toBeLessThan(200)
  // Some evening cycles skip the ghost; after midnight none do.
  const cycles = (hour: number): number => Array.from({ length: 10 }, (_, c) => ghost(c * 40 + 4, hour)).filter(Boolean).length
  expect(cycles(20)).toBeLessThan(10)
  expect(cycles(1)).toBe(10)
})

test('haunted-house: the fuller the context, the thicker the fog', () => {
  const fog = (fill: number): number => cells({ maxRows: 6, fill, columns: 130 }).flat().filter(c => c.ch === '~').length
  expect(fog(0)).toBe(0)
  expect(fog(95)).toBeGreaterThan(fog(20) + 10)
})

test('haunted-house: one row shows the wall; narrow bands still fit', () => {
  for (const columns of [24, 40, 160]) {
    const rows = cells({ maxRows: 1, columns })
    expect(rows.length).toBe(1)
    expect(rows[0]?.length).toBe(columns)
    expect(rows[0]?.some(c => c.bg === '#15111f')).toBe(true)
  }
  expect(band(input({ columns: 23 }))).toBeNull()
})

test('haunted-house: the desktop fog thickens with the context; a window goes dark late', () => {
  const fog = (svg: string): number => Number(/<rect x="0" y="(\d+)"[^>]*url\(#mist\)/.exec(svg)?.[1])
  expect(fog(backdrop({ fill: 90, local: null }))).toBeLessThan(fog(backdrop({ fill: 10, local: null })))
  expect(backdrop({ fill: 40, local: at(20) })).not.toContain('#16121f"')
  expect(backdrop({ fill: 40, local: at(2) })).toContain('fill="#16121f"/>')
  expect(backdrop({ fill: 40, local: null })).toContain('display:none')
})

test('haunted-house: fog stays off the house wall and door', () => {
  for (const columns of [40, 60, 130]) {
    for (const maxRows of [2, 4, 6, 9]) {
      for (const step of [0, 1, 2, 3]) {
        const fogged = cells({ columns, maxRows, step, fill: 100 }).flat().filter(c => c.ch === '~')
        expect(fogged.some(c => c.bg === '#4b4163' || c.bg === '#15111f')).toBe(false)
      }
    }
  }
})

test('haunted-house: four rows at 60 columns show the taller house; from five rows the moon sits on row 1', () => {
  const rows = cells({ maxRows: 4, columns: 60 })
  expect(rows[0]?.some(c => c.color === '#352a48')).toBe(true)
  expect(rows[0]?.some(c => c.ch === '🌕')).toBe(true)
  expect(cells({ maxRows: 5, columns: 60 })[1]?.some(c => c.ch === '🌕')).toBe(true)
})

test('haunted-house: each window keeps its colour from step to step', () => {
  const seen = new Map<string, Set<string>>()
  for (let step = 0; step < 12; step += 1) {
    cells({ maxRows: 9, step }).forEach((row, r) => row.forEach((c, x) => {
      if (c.ch === '█' && LIT.includes(c.color ?? '')) {
        seen.set(`${r},${x}`, (seen.get(`${r},${x}`) ?? new Set()).add(c.color ?? ''))
      }
    }))
  }
  expect(seen.size).toBeGreaterThan(0)
  expect([...seen.values()].every(colours => colours.size === 1)).toBe(true)
})
