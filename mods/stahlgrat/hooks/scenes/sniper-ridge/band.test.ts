import { expect, test } from 'claude-code/testing'

import { checkBackdrop, checkBand, checkMeta, checkMounted } from '../check'
import type { SceneInput } from '../scene'
import type { Cell } from '../types'
import { scene } from './index'

test('sniper-ridge: id, title and line', () => checkMeta(scene))

test('sniper-ridge: every row fills the band exactly, at every width, height, intensity and burst', { timeoutMs: 120_000 }, () => checkBand(scene))

test('sniper-ridge: the mod draws the scene with the same rows', { timeoutMs: 60_000 }, ($, on) => checkMounted($, on, scene))

test('sniper-ridge: the backdrop is a small, safe SVG', () => checkBackdrop(scene))

// Scene tests: the mood, the burst, the one-row look and the bloc accents.

const input = (more: Partial<SceneInput> = {}): SceneInput => ({
  columns: 100, maxRows: 8, tick: 8, step: 2, phase: 1, fill: 10, local: null, intensity: 0, burst: null, ...more,
})
const cells = (more: Partial<SceneInput> = {}): Cell[] => (scene.band(input(more)) ?? []).flatMap(row => row.cells)
const count = (list: Cell[], test: (cell: Cell) => boolean): number => list.filter(test).length
const lit = (c: Cell): boolean => c.bold === true || '─╱╲│✶✷•'.includes(c.ch)
// Over a run of ticks, how many cells show shots, tracers, flashes and flares.
const action = (intensity: 0 | 1 | 2 | 3): number =>
  Array.from({ length: 40 }, (_, tick) => cells({ tick, intensity })).reduce((sum, frame) => sum + count(frame, lit), 0)

test('sniper-ridge: a lone shot at most when calm, return fire and mortars under heavy assault', () => {
  expect(action(1)).toBeGreaterThan(action(0))
  expect(action(2)).toBeGreaterThan(action(1))
  expect(action(3)).toBeGreaterThan(action(2))
})

test('sniper-ridge: a finished turn fires the rifle or puts up a flare at age 0 and 1', () => {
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

test('sniper-ridge: the scopes glint now and then, more often when busy', () => {
  const glints = (intensity: 0 | 1 | 2 | 3) => Array.from({ length: 40 }, (_, tick) => count(cells({ tick, intensity }), c => c.ch === '✦' && c.bold === true)).reduce((a, b) => a + b, 0)
  expect(glints(0)).toBeGreaterThan(0)
  expect(glints(3)).toBeGreaterThan(glints(0))
})

test('sniper-ridge: the wind streamers fly at every mood', () => {
  for (const intensity of [0, 3] as const) {
    const frame = cells({ intensity, tick: 9, step: 40 })
    expect(count(frame, c => '~≈═-▏'.includes(c.ch))).toBeGreaterThan(0)
  }
})

test('sniper-ridge: one row still shows the pair on the ridge and the rifle', () => {
  for (const columns of [24, 40, 80, 160]) {
    for (const intensity of [0, 3] as const) {
      const row = cells({ columns, maxRows: 1, intensity, tick: 30 })
      expect(row.length).toBe(columns)
      expect(count(row, c => c.ch === '╤' || c.ch === '╼' || c.ch === '✦')).toBeGreaterThan(0)
    }
  }
})

test('sniper-ridge: no red or blue fills a whole cell, so the blocs stay small accents', () => {
  for (const intensity of [0, 1, 2, 3] as const) {
    for (const tick of [3, 21, 50]) {
      expect(count(cells({ intensity, tick }), c => c.bg === '#3FA7C9' || c.bg === '#C8553D')).toBe(0)
    }
  }
})
