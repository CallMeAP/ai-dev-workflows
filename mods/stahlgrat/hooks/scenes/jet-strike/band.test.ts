import { expect, test } from 'claude-code/testing'

import { checkBackdrop, checkBand, checkMeta, checkMounted } from '../check'
import type { SceneInput } from '../scene'
import type { Cell } from '../types'
import { scene } from './index'

test('jet-strike: id, title and line', () => checkMeta(scene))

test('jet-strike: every row fills the band exactly, at every width, height, intensity and burst', { timeoutMs: 120_000 }, () => checkBand(scene))

test('jet-strike: the mod draws the scene with the same rows', { timeoutMs: 60_000 }, ($, on) => checkMounted($, on, scene))

test('jet-strike: the backdrop is a small, safe SVG', () => checkBackdrop(scene))

// Scene tests: the mood, the burst, the bomb run and the small heights.

const input = (more: Partial<SceneInput> = {}): SceneInput => ({
  columns: 100, maxRows: 8, tick: 8, step: 2, phase: 0, fill: 10, local: null, intensity: 0, burst: null, ...more,
})
const cells = (more: Partial<SceneInput> = {}): Cell[] => (scene.band(input(more)) ?? []).flatMap(row => row.cells)
const count = (list: Cell[], test: (cell: Cell) => boolean): number => list.filter(test).length
const lit = (c: Cell): boolean => c.bold === true || '─╱╲✶✷✦'.includes(c.ch)
const action = (intensity: 0 | 1 | 2 | 3): number =>
  Array.from({ length: 40 }, (_, tick) => cells({ tick, intensity })).reduce((sum, frame) => sum + count(frame, lit), 0)

test('jet-strike: calm patrol is quiet and heavy assault is busy', () => {
  expect(action(1)).toBeGreaterThan(action(0))
  expect(action(2)).toBeGreaterThan(action(1))
  expect(action(3)).toBeGreaterThan(action(2))
})

test('jet-strike: a finished turn fires: more bombs, tracers or flares at burst age 0 and 1', () => {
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

test('jet-strike: the bombs fall first and the blast comes after', () => {
  const run = Array.from({ length: 40 }, (_, tick) => cells({ tick, intensity: 1 }))
  const bomb = run.findIndex(frame => frame.some(c => c.ch === '▾'))
  const blast = run.findIndex(frame => frame.some(c => c.ch === '✶' && c.bold === true))
  expect(bomb).toBeGreaterThan(-1)
  expect(blast).toBeGreaterThan(bomb)
})

test('jet-strike: calm patrol is a high pass with a contrail and no bombs', () => {
  const run = Array.from({ length: 40 }, (_, tick) => cells({ tick, intensity: 0 }))
  expect(run.some(frame => frame.some(c => c.ch === '▶'))).toBe(true)
  expect(run.some(frame => frame.some(c => c.ch === '┄'))).toBe(true)
  expect(run.some(frame => frame.some(c => c.ch === '▾'))).toBe(false)
})

test('jet-strike: one row still shows the ground and an AA post', () => {
  for (const columns of [24, 40, 80, 160]) {
    const row = cells({ columns, maxRows: 1, intensity: 3, tick: 30 })
    expect(row.length).toBe(columns)
    expect(count(row, c => c.ch === '═' || c.ch === '╪')).toBeGreaterThan(0)
    expect(count(row, c => c.ch === '╱' || c.ch === '╲')).toBeGreaterThan(0)
  }
})

test('jet-strike: no red or blue fills a whole cell, so the blocs stay small accents', () => {
  for (const intensity of [0, 1, 2, 3] as const) {
    for (const tick of [0, 12, 200]) {
      expect(count(cells({ intensity, tick }), c => c.bg === '#3FA7C9' || c.bg === '#C8553D')).toBe(0)
    }
  }
})
