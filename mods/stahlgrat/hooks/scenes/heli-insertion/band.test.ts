import { expect, test } from 'claude-code/testing'

import { checkBackdrop, checkBand, checkMeta, checkMounted } from '../check'
import type { SceneInput } from '../scene'
import type { Cell } from '../types'
import { scene } from './index'

test('heli-insertion: id, title and line', () => checkMeta(scene))

test('heli-insertion: every row fills the band exactly, at every width, height, intensity and burst', { timeoutMs: 120_000 }, () => checkBand(scene))

test('heli-insertion: the mod draws the scene with the same rows', { timeoutMs: 60_000 }, ($, on) => checkMounted($, on, scene))

test('heli-insertion: the backdrop is a small, safe SVG', () => checkBackdrop(scene))

// Scene tests: the mood, the burst, the fast-rope and the small heights.

const input = (more: Partial<SceneInput> = {}): SceneInput => ({
  columns: 100, maxRows: 8, tick: 8, step: 2, phase: 0, fill: 10, local: null, intensity: 0, burst: null, ...more,
})
const cells = (more: Partial<SceneInput> = {}): Cell[] => (scene.band(input(more)) ?? []).flatMap(row => row.cells)
const count = (list: Cell[], test: (cell: Cell) => boolean): number => list.filter(test).length
const lit = (c: Cell): boolean => c.bold === true || '─╱╲✶✷✦'.includes(c.ch)
const action = (intensity: 0 | 1 | 2 | 3): number =>
  Array.from({ length: 56 }, (_, tick) => cells({ tick, intensity })).reduce((sum, frame) => sum + count(frame, lit), 0)

test('heli-insertion: calm patrol is quiet and heavy assault is busy', () => {
  expect(action(1)).toBeGreaterThan(action(0))
  expect(action(2)).toBeGreaterThan(action(1))
  expect(action(3)).toBeGreaterThan(action(2))
})

test('heli-insertion: a finished turn fires: more shots, flares or rockets at burst age 0 and 1', () => {
  for (const intensity of [0, 1, 2, 3] as const) {
    for (const phase of [0, 1, 2]) {
      for (const tick of [12, 40, 77]) {
        for (const age of [0, 1]) {
          const at = tick + age
          expect(count(cells({ intensity, phase, burst: age, tick: at }), lit)).toBeGreaterThan(count(cells({ intensity, phase, burst: null, tick: at }), lit))
        }
      }
    }
  }
})

test('heli-insertion: the helicopter hovers with ropes down, then flies on', () => {
  const ropes = (tick: number) => count(cells({ tick }), c => c.ch === '│')
  expect(ropes(24)).toBeGreaterThan(0)
  expect(ropes(4)).toBe(0)
  expect(ropes(46)).toBe(0)
})

test('heli-insertion: the escort flies from a firefight on', () => {
  const escort = (intensity: 0 | 1 | 2 | 3) => count(cells({ intensity, tick: 24 }), c => c.ch === '◣')
  // The dam's foot is a '◣' too; the escort's nose adds one more.
  expect(escort(2)).toBeGreaterThan(escort(1))
  expect(escort(1)).toBe(escort(0))
})

test('heli-insertion: one row still shows the moor and the helicopter at the LZ', () => {
  for (const columns of [24, 40, 80, 160]) {
    for (const tick of [0, 30]) {
      const row = cells({ columns, maxRows: 1, intensity: 3, tick })
      expect(row.length).toBe(columns)
      expect(count(row, c => c.ch === '▟')).toBeGreaterThan(0)
    }
  }
})

test('heli-insertion: no red or blue fills a whole cell, so the blocs stay small accents', () => {
  for (const intensity of [0, 1, 2, 3] as const) {
    for (const tick of [0, 24, 140]) {
      expect(count(cells({ intensity, tick }), c => c.bg === '#3FA7C9' || c.bg === '#C8553D')).toBe(0)
    }
  }
})
