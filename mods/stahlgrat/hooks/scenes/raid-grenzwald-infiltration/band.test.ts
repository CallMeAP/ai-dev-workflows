import { expect, test } from 'claude-code/testing'

import { checkBackdrop, checkBand, checkMeta, checkMounted } from '../check'
import type { SceneInput } from '../scene'
import type { Cell } from '../types'
import { scene } from './index'

test('raid-grenzwald-infiltration: id, title and line, marked night only', () => {
  checkMeta(scene)
  expect(scene.night).toBe(true)
})

test('raid-grenzwald-infiltration: every row fills the band exactly, at every width, height, intensity and burst', { timeoutMs: 120_000 }, () => checkBand(scene))

test('raid-grenzwald-infiltration: the mod draws the scene with the same rows', { timeoutMs: 60_000 }, ($, on) => checkMounted($, on, scene))

test('raid-grenzwald-infiltration: the backdrop is a small, safe SVG', () => checkBackdrop(scene))

// Scene tests: the light, the burst, the goggle green and the small heights.

const input = (more: Partial<SceneInput> = {}): SceneInput => ({
  columns: 100, maxRows: 8, tick: 8, step: 2, phase: 0, fill: 10, local: null, intensity: 0, burst: null, ...more,
})
const cells = (more: Partial<SceneInput> = {}): Cell[] => (scene.band(input(more)) ?? []).flatMap(row => row.cells)
const count = (list: Cell[], test: (cell: Cell) => boolean): number => list.filter(test).length
const green = (hex: string): number => (Number.parseInt(hex.slice(1), 16) >> 8) & 255
// Over a run of ticks, how many cells are lit by lamps, torch or flare.
const light = (intensity: 0 | 1 | 2 | 3): number =>
  Array.from({ length: 60 }, (_, tick) => cells({ tick, intensity, step: Math.floor(tick / 4) })).reduce(
    (sum, frame) => sum + count(frame, c => green(c.bg ?? '#000000') > 90),
    0,
  )

test('raid-grenzwald-infiltration: more context brings more light', { timeoutMs: 30_000 }, () => {
  expect(light(1)).toBeGreaterThan(light(0))
  expect(light(2)).toBeGreaterThan(light(1))
  expect(light(3)).toBeGreaterThan(light(2))
})

test('raid-grenzwald-infiltration: it stays quiet, even under heavy assault', () => {
  for (let tick = 0; tick < 60; tick += 1) {
    expect(count(cells({ tick, intensity: 3 }), c => c.bold === true)).toBeLessThan(4)
  }
})

test('raid-grenzwald-infiltration: a finished turn is one suppressed shot that puts the tower lamp out', () => {
  for (const intensity of [0, 1, 2, 3] as const) {
    for (const tick of [12, 40, 77]) {
      const spark = (frame: Cell[]) => count(frame, c => c.bold === true && c.ch === '·')
      expect(spark(cells({ intensity, tick, burst: 0 }))).toBe(1)
      for (const age of [1, 2, 3, 4, 5]) {
        const lamps = (burst: number | null) => count(cells({ intensity, tick: tick + age, burst }), c => c.ch === '◉')
        expect(lamps(age)).toBe(lamps(null) - 1)
      }
    }
  }
})

test('raid-grenzwald-infiltration: everything is goggle green and the clock changes nothing', () => {
  for (const intensity of [0, 3] as const) {
    for (const c of cells({ intensity, tick: 20 })) {
      const n = Number.parseInt((c.bg ?? c.color ?? '#000000').slice(1), 16)
      expect((n >> 8) & 255).toBeGreaterThanOrEqual((n >> 16) & 255)
      expect((n >> 8) & 255).toBeGreaterThanOrEqual(n & 255)
    }
  }
  const day = { year: 2026, month: 12, day: 11, hour: 12, minute: 0 }
  expect(JSON.stringify(scene.band(input({ local: day })))).toBe(JSON.stringify(scene.band(input())))
})

test('raid-grenzwald-infiltration: one row still shows the team, the wire and the lamp', () => {
  for (const columns of [24, 40, 80, 160]) {
    for (const tick of [0, 30, 90]) {
      const row = cells({ columns, maxRows: 1, tick })
      expect(row.length).toBe(columns)
      expect(count(row, c => 'λΛ▂▅'.includes(c.ch))).toBeGreaterThan(0)
      expect(count(row, c => c.ch === '×' || c.ch === '┼')).toBeGreaterThan(0)
      expect(count(row, c => c.ch === '◉')).toBe(1)
    }
  }
})

test('raid-grenzwald-infiltration: the team goes flat when the lamp finds them', () => {
  const flat = Array.from({ length: 200 }, (_, tick) => count(cells({ tick }), c => c.ch === '▂')).reduce((a, b) => a + b, 0)
  expect(flat).toBeGreaterThan(0)
})
