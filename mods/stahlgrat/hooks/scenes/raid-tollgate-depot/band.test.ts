import { expect, test } from 'claude-code/testing'

import { checkBackdrop, checkBand, checkMeta, checkMounted } from '../check'
import type { SceneInput } from '../scene'
import type { Cell } from '../types'
import { scene } from './index'

test('raid-tollgate-depot: id, title and line', () => checkMeta(scene))

test('raid-tollgate-depot: every row fills the band exactly, at every width, height, intensity and burst', { timeoutMs: 120_000 }, () => checkBand(scene))

test('raid-tollgate-depot: the mod draws the scene with the same rows', { timeoutMs: 60_000 }, ($, on) => checkMounted($, on, scene))

test('raid-tollgate-depot: the backdrop is a small, safe SVG', () => checkBackdrop(scene))

// Scene tests: night only, the goggles, the charge, the late flash, the burst and the small heights.

const input = (more: Partial<SceneInput> = {}): SceneInput => ({
  columns: 100, maxRows: 8, tick: 8, step: 2, phase: 0, fill: 10, local: null, intensity: 0, burst: null, ...more,
})
const cells = (more: Partial<SceneInput> = {}): Cell[] => (scene.band(input(more)) ?? []).flatMap(row => row.cells)
const count = (list: Cell[], test: (cell: Cell) => boolean): number => list.filter(test).length
const rgb = (hex: string | undefined): [number, number, number] => {
  const n = Number.parseInt((hex ?? '#000000').slice(1), 16)
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255]
}
const lum = (hex: string | undefined): number => {
  const [r, g, b] = rgb(hex)
  return (0.3 * r + 0.59 * g + 0.11 * b) / 255
}
const frameLight = (frame: Cell[]): number => frame.reduce((s, c) => s + lum(c.bg), 0)

test('raid-tollgate-depot: the scene is marked night-only', () => {
  expect(scene.night).toBe(true)
})

test('raid-tollgate-depot: always drawn at night, whatever the clock says', () => {
  const noon = { year: 2026, month: 12, day: 11, hour: 12, minute: 0 }
  expect(JSON.stringify(scene.band(input({ local: noon })))).toBe(JSON.stringify(scene.band(input())))
})

test('raid-tollgate-depot: the goggles turn every background green', () => {
  for (const columns of [24, 80, 160]) {
    for (const intensity of [0, 3] as const) {
      const frame = cells({ columns, intensity })
      const green = count(frame, c => {
        const [r, g, b] = rgb(c.bg)
        return g >= r && g >= b
      })
      expect(green).toBe(frame.length)
    }
  }
})

test('raid-tollgate-depot: the charge blinks on the tank', () => {
  const states = new Set<string>()
  for (let tick = 0; tick < 8; tick += 1) {
    const charge = cells({ tick }).filter(c => c.ch === '▪')
    states.add(charge.map(c => c.color).join())
  }
  expect(states.size).toBeGreaterThan(1)
})

test('raid-tollgate-depot: the muffled flash comes only under heavy assault, late in the cycle', () => {
  const brightest = (intensity: 0 | 1 | 2 | 3): number =>
    Math.max(...Array.from({ length: 64 }, (_, tick) => frameLight(cells({ tick, intensity, step: Math.floor(tick / 4) }))))
  const before = frameLight(cells({ tick: 40, intensity: 3, step: 10 }))
  const flash = frameLight(cells({ tick: 46, intensity: 3, step: 11 }))
  expect(flash).toBeGreaterThan(before * 1.05)
  expect(brightest(3)).toBeGreaterThan(brightest(2))
  // The flash glows; it draws no bold sparks.
  expect(count(cells({ tick: 46, intensity: 3 }), c => c.bold === true)).toBe(0)
})

test('raid-tollgate-depot: calm patrol has no flashing at all', () => {
  for (let tick = 0; tick < 90; tick += 1) {
    expect(count(cells({ tick, step: Math.floor(tick / 4) }), c => c.bold === true)).toBe(0)
  }
})

test('raid-tollgate-depot: a finished turn draws one small shot or snip', () => {
  for (const intensity of [0, 1, 2, 3] as const) {
    for (const phase of [0, 1]) {
      for (const tick of [12, 40, 77]) {
        const at = { intensity, phase, tick, step: Math.floor(tick / 4) }
        const lit = (frame: Cell[]) => count(frame, c => c.bold === true)
        const extra = lit(cells({ ...at, burst: 0 })) - lit(cells({ ...at, burst: null }))
        expect(extra).toBe(1)
      }
    }
  }
})

test('raid-tollgate-depot: one row still shows the wire, its cut and a sapper', () => {
  for (const columns of [24, 40, 80, 160]) {
    const row = cells({ columns, maxRows: 1, intensity: 2, tick: 30 })
    expect(row.length).toBe(columns)
    expect(count(row, c => c.ch === '┼' || c.ch === '╫')).toBeGreaterThan(columns / 3)
    expect(count(row, c => c.ch === '╯' || c.ch === '╰')).toBe(2)
    expect(count(row, c => c.ch === '▗' || c.ch === '▂')).toBeGreaterThan(0)
  }
})
