import { expect, test } from 'claude-code/testing'

import { checkBackdrop, checkBand, checkMeta, checkMounted } from '../check'
import type { SceneInput } from '../scene'
import type { Cell } from '../types'
import { scene } from './index'

test('saltspur-landing: id, title and line', () => checkMeta(scene))

test('saltspur-landing: every row fills the band exactly, at every width, height, intensity and burst', { timeoutMs: 120_000 }, () => checkBand(scene))

test('saltspur-landing: the mod draws the scene with the same rows', { timeoutMs: 60_000 }, ($, on) => checkMounted($, on, scene))

test('saltspur-landing: the backdrop is a small, safe SVG', () => checkBackdrop(scene))

// Scene tests: the mood, the burst, the gulls and the small heights.

const input = (more: Partial<SceneInput> = {}): SceneInput => ({
  columns: 100, maxRows: 8, tick: 8, step: 2, phase: 1, fill: 10, local: null, intensity: 0, burst: null, ...more,
})
const cells = (more: Partial<SceneInput> = {}): Cell[] => (scene.band(input(more)) ?? []).flatMap(row => row.cells)
const count = (list: Cell[], test: (cell: Cell) => boolean): number => list.filter(test).length
const lit = (frame: Cell[]): number => count(frame, c => c.bold === true || '─╱╲✶✷✦'.includes(c.ch))
const action = (intensity: 0 | 1 | 2 | 3): number =>
  Array.from({ length: 40 }, (_, tick) => lit(cells({ tick, step: tick >> 2, intensity }))).reduce((a, b) => a + b, 0)

test('saltspur-landing: calm patrol is quiet and heavy assault is busy', () => {
  expect(action(1)).toBeGreaterThan(action(0))
  expect(action(2)).toBeGreaterThan(action(1))
  expect(action(3)).toBeGreaterThan(action(2))
})

test('saltspur-landing: a finished turn fires: more shots and flashes while the burst runs', () => {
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

test('saltspur-landing: gulls fly when calm, the helicopter only from a firefight on', () => {
  const gulls = (intensity: 0 | 1 | 2 | 3) => count(cells({ intensity, tick: 5 }), c => c.ch === 'ˇ' || c.ch === '˘')
  expect(gulls(0)).toBeGreaterThan(gulls(3))
  const rotor = (intensity: 0 | 1 | 2 | 3) => Array.from({ length: 10 }, (_, tick) => count(cells({ intensity, tick }), c => c.ch === '┬')).reduce((a, b) => a + b, 0)
  expect(rotor(1)).toBe(0)
  expect(rotor(2)).toBeGreaterThan(0)
})

test('saltspur-landing: one row still shows the surf, the beach and the hovercraft', () => {
  for (const columns of [24, 40, 80, 160]) {
    for (const intensity of [0, 3] as const) {
      const row = cells({ columns, maxRows: 1, intensity, tick: 30 })
      expect(row.length).toBe(columns)
      expect(count(row, c => c.bg === '#3d5f6e')).toBeGreaterThan(0)
      expect(count(row, c => '◘▃▅▖'.includes(c.ch) && c.color !== undefined && c.color.startsWith('#'))).toBeGreaterThan(0)
    }
  }
})

test('saltspur-landing: no red or blue fills a whole cell, so the blocs stay small accents', () => {
  for (const intensity of [0, 1, 2, 3] as const) {
    expect(count(cells({ intensity, tick: 21 }), c => c.bg === '#3FA7C9' || c.bg === '#C8553D')).toBe(0)
  }
})
