import { expect, test } from 'claude-code/testing'

import { checkBackdrop, checkBand, checkMeta, checkMounted } from '../check'
import type { SceneInput } from '../scene'
import type { Cell } from '../types'
import { scene } from './index'

test('tollgate-checkpoint: id, title and line', () => checkMeta(scene))

test('tollgate-checkpoint: every row fills the band exactly, at every width, height, intensity and burst', { timeoutMs: 120_000 }, () => checkBand(scene))

test('tollgate-checkpoint: the mod draws the scene with the same rows', { timeoutMs: 60_000 }, ($, on) => checkMounted($, on, scene))

test('tollgate-checkpoint: the backdrop is a small, safe SVG', () => checkBackdrop(scene))

// Scene tests: the mood, the burst, the night and the small heights.

const input = (more: Partial<SceneInput> = {}): SceneInput => ({
  columns: 100, maxRows: 8, tick: 8, step: 2, phase: 1, fill: 10, local: null, intensity: 0, burst: null, ...more,
})
const cells = (more: Partial<SceneInput> = {}): Cell[] => (scene.band(input(more)) ?? []).flatMap(row => row.cells)
const count = (list: Cell[], test: (cell: Cell) => boolean): number => list.filter(test).length
const lit = (frame: Cell[]): number => count(frame, c => c.bold === true || '─╱╲✶✷✦'.includes(c.ch))
const action = (intensity: 0 | 1 | 2 | 3): number =>
  Array.from({ length: 40 }, (_, tick) => lit(cells({ tick, step: tick >> 2, intensity }))).reduce((a, b) => a + b, 0)

test('tollgate-checkpoint: calm patrol is quiet and heavy assault is busy', () => {
  expect(action(1)).toBeGreaterThan(action(0))
  expect(action(2)).toBeGreaterThan(action(1))
  expect(action(3)).toBeGreaterThan(action(2))
})

test('tollgate-checkpoint: a finished turn fires: more shots and flashes while the burst runs', () => {
  for (const intensity of [0, 1, 2, 3] as const) {
    for (const phase of [0, 1]) {
      for (const tick of [12, 40, 77]) {
        for (const age of [0, 1]) {
          const at = { intensity, phase, tick: tick + age }
          expect(lit(cells({ ...at, burst: age })), `${intensity} ${phase} ${tick} ${age}`).toBeGreaterThan(lit(cells({ ...at, burst: null })))
        }
      }
    }
  }
})

test('tollgate-checkpoint: the squad grows with the mood and the flares come from a firefight on', () => {
  const figures = (intensity: 0 | 1 | 2 | 3) => count(cells({ intensity, tick: 9 }), c => c.ch === '╿' || c.ch === '╽')
  expect(figures(3)).toBeGreaterThan(figures(0))
  const flares = (intensity: 0 | 1 | 2 | 3) => Array.from({ length: 16 }, (_, tick) => count(cells({ intensity, tick }), c => c.ch === '✦')).reduce((a, b) => a + b, 0)
  expect(flares(1)).toBe(0)
  expect(flares(2)).toBeGreaterThan(0)
})

test('tollgate-checkpoint: one row still shows the lane, the barrier and a vehicle', () => {
  for (const columns of [24, 40, 80, 160]) {
    for (const intensity of [0, 3] as const) {
      const row = cells({ columns, maxRows: 1, intensity, tick: 300 })
      expect(row.length).toBe(columns)
      expect(count(row, c => c.ch === '▬')).toBeGreaterThan(0)
      expect(count(row, c => c.color === '#C2A878' || c.color === '#d6c191')).toBeGreaterThan(0)
    }
  }
})

test('tollgate-checkpoint: the night lights the booth and the canopy', () => {
  const at = (hour: number) => count(cells({ local: { year: 2026, month: 12, day: 11, hour, minute: 0 }, tick: 1 }), c => c.color === '#ffd36b')
  expect(at(23)).toBeGreaterThan(at(12))
})

test('tollgate-checkpoint: no red or blue fills a whole cell, so the blocs stay small accents', () => {
  for (const intensity of [0, 1, 2, 3] as const) {
    expect(count(cells({ intensity, tick: 21 }), c => c.bg === '#3FA7C9' || c.bg === '#C8553D')).toBe(0)
  }
})
