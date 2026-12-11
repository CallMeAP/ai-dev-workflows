import { expect, test } from 'claude-code/testing'

import { checkBackdrop, checkBand, checkMeta, checkMounted } from '../check'
import { LAMP } from '../palette'
import type { SceneInput } from '../scene'
import type { Cell } from '../types'
import { scene } from './index'

test('raid-saltspur-fishplant: id, title and line, marked night only', () => {
  checkMeta(scene)
  expect(scene.night).toBe(true)
})

test('raid-saltspur-fishplant: every row fills the band exactly, at every width, height, intensity and burst', { timeoutMs: 120_000 }, () => checkBand(scene))

test('raid-saltspur-fishplant: the mod draws the scene with the same rows', { timeoutMs: 60_000 }, ($, on) => checkMounted($, on, scene))

test('raid-saltspur-fishplant: the backdrop is a small, safe SVG', () => checkBackdrop(scene))

// Scene tests: the light, the burst, the boat and the small heights.

const input = (more: Partial<SceneInput> = {}): SceneInput => ({
  columns: 100, maxRows: 8, tick: 8, step: 2, phase: 0, fill: 10, local: null, intensity: 0, burst: null, ...more,
})
const cells = (more: Partial<SceneInput> = {}): Cell[] => (scene.band(input(more)) ?? []).flatMap(row => row.cells)
const count = (list: Cell[], test: (cell: Cell) => boolean): number => list.filter(test).length
const lum = (hex: string): number => {
  const n = Number.parseInt(hex.slice(1), 16)
  return (0.3 * ((n >> 16) & 255) + 0.59 * ((n >> 8) & 255) + 0.11 * (n & 255)) / 255
}
// Over a run of ticks, how many cells are lit by lamps, torch, searchlight or flare.
const light = (intensity: 0 | 1 | 2 | 3): number =>
  Array.from({ length: 60 }, (_, tick) => cells({ tick, intensity, step: Math.floor(tick / 4) })).reduce(
    (sum, frame) => sum + count(frame, c => lum(c.bg ?? '#000000') > 0.16),
    0,
  )
const lamps = (frame: Cell[]): number => count(frame, c => c.ch === '●' && c.color === LAMP)

test('raid-saltspur-fishplant: more context brings more light', { timeoutMs: 30_000 }, () => {
  expect(light(1)).toBeGreaterThan(light(0))
  expect(light(2)).toBeGreaterThan(light(1))
  expect(light(3)).toBeGreaterThan(light(2))
})

test('raid-saltspur-fishplant: it stays quiet, even under heavy assault', () => {
  for (let tick = 0; tick < 60; tick += 1) {
    const frame = cells({ tick, intensity: 3 })
    expect(count(frame, c => c.bold === true) - lamps(frame)).toBeLessThan(3)
  }
})

test('raid-saltspur-fishplant: a finished turn is one suppressed shot that puts a quay lamp out', () => {
  for (const intensity of [0, 1, 2, 3] as const) {
    for (const tick of [12, 40, 77]) {
      expect(count(cells({ intensity, tick, burst: 0 }), c => c.bold === true && c.ch === '·')).toBe(1)
      for (const age of [1, 2, 3, 4, 5]) {
        expect(lamps(cells({ intensity, tick: tick + age, burst: age }))).toBe(lamps(cells({ intensity, tick: tick + age })) - 1)
      }
    }
  }
})

test('raid-saltspur-fishplant: the boat glides in, lands at the slip and the crew go ashore', () => {
  const frames = Array.from({ length: 200 }, (_, tick) => cells({ tick }))
  const bow = (frame: Cell[]): number => frame.findIndex(c => c.ch === '◣' && c.color === '#020305') % 100
  expect(bow(frames[60] as Cell[])).toBeGreaterThan(bow(frames[20] as Cell[]))
  expect(frames.some(frame => count(frame, c => c.ch === 'λ' || c.ch === 'Λ') > 0)).toBe(true)
})

test('raid-saltspur-fishplant: the crew keep low under the searchlight or a flare', () => {
  const humps = (intensity: 0 | 3) =>
    Array.from({ length: 80 }, (_, tick) => count(cells({ tick, intensity }), c => c.ch === '▆' && c.color === '#020305')).reduce((a, b) => a + b, 0)
  expect(humps(3)).toBeLessThan(humps(0))
})

test('raid-saltspur-fishplant: the clock changes nothing', () => {
  const day = { year: 2026, month: 12, day: 11, hour: 12, minute: 0 }
  expect(JSON.stringify(scene.band(input({ local: day })))).toBe(JSON.stringify(scene.band(input())))
})

test('raid-saltspur-fishplant: one row still shows the boat and the quay lamps', () => {
  for (const columns of [24, 40, 80, 160]) {
    for (const tick of [10, 40, 70]) {
      const row = cells({ columns, maxRows: 1, tick })
      expect(row.length).toBe(columns)
      expect(count(row, c => c.color === '#020305')).toBeGreaterThan(0)
      expect(lamps(row)).toBeGreaterThan(0)
    }
  }
})
