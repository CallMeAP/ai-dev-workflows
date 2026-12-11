import { expect, test } from 'claude-code/testing'

import { checkBackdrop, checkBand, checkMeta, checkMounted } from '../check'
import type { SceneInput } from '../scene'
import type { Cell } from '../types'
import { scene } from './index'

test('convoy: id, title and line', () => checkMeta(scene))

test('convoy: every row fills the band exactly, at every width, height, intensity and burst', { timeoutMs: 120_000 }, () => checkBand(scene))

test('convoy: the mod draws the scene with the same rows', { timeoutMs: 60_000 }, ($, on) => checkMounted($, on, scene))

test('convoy: the backdrop is a small, safe SVG', () => checkBackdrop(scene))

// Scene tests: the mood, the burst, the one-row look and the bloc accents.

const input = (more: Partial<SceneInput> = {}): SceneInput => ({
  columns: 100, maxRows: 8, tick: 8, step: 2, phase: 1, fill: 10, local: null, intensity: 0, burst: null, ...more,
})
const cells = (more: Partial<SceneInput> = {}): Cell[] => (scene.band(input(more)) ?? []).flatMap(row => row.cells)
const count = (list: Cell[], test: (cell: Cell) => boolean): number => list.filter(test).length
const lit = (c: Cell): boolean => c.bold === true || '─╱╲│✶✷•'.includes(c.ch)
// Over a run of ticks, how many cells show shots, tracers and flashes.
const action = (intensity: 0 | 1 | 2 | 3): number =>
  Array.from({ length: 40 }, (_, tick) => cells({ tick, intensity })).reduce((sum, frame) => sum + count(frame, lit), 0)

test('convoy: the convoy rolls quietly when calm, an ambush and a blast under heavy assault', () => {
  expect(action(1)).toBeGreaterThan(action(0))
  expect(action(2)).toBeGreaterThan(action(1))
  expect(action(3)).toBeGreaterThan(action(2))
})

test('convoy: a finished turn makes the escort fire or pop smoke at age 0 and 1', () => {
  for (const intensity of [0, 1, 2, 3] as const) {
    for (const phase of [0, 1]) {
      for (const tick of [12, 40, 77]) {
        for (const age of [0, 1]) {
          const calm = count(cells({ intensity, phase, burst: null, tick: tick + age }), lit)
          expect(count(cells({ intensity, phase, burst: age, tick: tick + age }), lit)).toBeGreaterThan(calm)
        }
      }
    }
  }
})

test('convoy: the ambush comes from a firefight on, the helicopter only under heavy assault', () => {
  const rotor = (intensity: 0 | 1 | 2 | 3) => Array.from({ length: 40 }, (_, tick) => count(cells({ tick, intensity }), c => c.ch === '┬')).reduce((a, b) => a + b, 0)
  const rocks = (intensity: 0 | 1 | 2 | 3) => count(cells({ intensity, tick: 5 }), c => c.ch === '▟' || c.ch === '▙')
  expect(rocks(2)).toBeGreaterThan(rocks(1))
  expect(rotor(2)).toBe(0)
  expect(rotor(3)).toBeGreaterThan(0)
})

test('convoy: a vehicle is on the road in most frames, even in one row', () => {
  const hulls = ['#C2A878', '#d6c191', '#4F5B3A', '#6f7a4f', '#8E7D5B', '#3C4233']
  for (const columns of [24, 40, 80, 160]) {
    for (const maxRows of [1, 3, 8]) {
      const seen = Array.from({ length: 60 }, (_, k) => cells({ columns, maxRows, tick: k * 7 })).filter(frame => count(frame, c => hulls.includes(c.color ?? '') || hulls.includes(c.bg ?? '')) > 0).length
      expect(seen).toBeGreaterThan(40)
    }
  }
})

test('convoy: no red or blue fills a whole cell, so the blocs stay small accents', () => {
  for (const intensity of [0, 1, 2, 3] as const) {
    for (const tick of [3, 21, 50]) {
      expect(count(cells({ intensity, tick }), c => c.bg === '#3FA7C9' || c.bg === '#C8553D')).toBe(0)
    }
  }
})
