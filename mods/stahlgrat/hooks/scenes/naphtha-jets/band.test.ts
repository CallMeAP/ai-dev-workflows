import { expect, test } from 'claude-code/testing'

import { checkBackdrop, checkBand, checkMeta, checkMounted } from '../check'
import { FIRE, FLASH_HOT } from '../palette'
import type { SceneInput } from '../scene'
import type { Cell } from '../types'
import { scene } from './index'

test('naphtha-jets: id, title and line', () => checkMeta(scene))

test('naphtha-jets: every row fills the band exactly, at every width, height, intensity and burst', { timeoutMs: 120_000 }, () => checkBand(scene))

test('naphtha-jets: the mod draws the scene with the same rows', { timeoutMs: 60_000 }, ($, on) => checkMounted($, on, scene))

test('naphtha-jets: the backdrop is a small, safe SVG', () => checkBackdrop(scene))

// Scene tests: the mood, the burst, the fires and the small heights.

const input = (more: Partial<SceneInput> = {}): SceneInput => ({
  columns: 100, maxRows: 8, tick: 8, step: 2, phase: 1, fill: 10, local: null, intensity: 0, burst: null, ...more,
})
const cells = (more: Partial<SceneInput> = {}): Cell[] => (scene.band(input(more)) ?? []).flatMap(row => row.cells)
const count = (list: Cell[], test: (cell: Cell) => boolean): number => list.filter(test).length
const lit = (frame: Cell[]): number => count(frame, c => c.bold === true || '─╱╲✶✷✦'.includes(c.ch))
const action = (intensity: 0 | 1 | 2 | 3): number =>
  Array.from({ length: 40 }, (_, tick) => lit(cells({ tick, step: tick >> 2, intensity }))).reduce((a, b) => a + b, 0)

test('naphtha-jets: calm patrol is quiet and heavy assault is busy', () => {
  expect(action(1)).toBeGreaterThan(action(0))
  expect(action(2)).toBeGreaterThan(action(1))
  expect(action(3)).toBeGreaterThan(action(2))
})

test('naphtha-jets: a finished turn brings a low pass or flak: more flares and flashes while the burst runs', () => {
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

test('naphtha-jets: no wellhead burns when calm, more burn as the mood rises; the low pass drops flares', () => {
  const fires = (intensity: 0 | 1 | 2 | 3) => count(cells({ intensity, tick: 9 }), c => c.ch === '█' && (c.color === FIRE || c.color === FLASH_HOT))
  expect(fires(0)).toBe(0)
  expect(fires(1)).toBeGreaterThan(0)
  expect(fires(3)).toBeGreaterThan(fires(1))
  const flares = (intensity: 0 | 1 | 2 | 3) => Array.from({ length: 30 }, (_, tick) => count(cells({ intensity, tick }), c => c.ch === '✦')).reduce((a, b) => a + b, 0)
  expect(flares(0)).toBe(0)
  expect(flares(1)).toBeGreaterThan(0)
})

test('naphtha-jets: one row still shows the plain, a pumpjack and the supply truck', () => {
  for (const columns of [24, 40, 80, 160]) {
    for (const intensity of [0, 3] as const) {
      for (const tick of [0, 30, 120]) {
        const row = cells({ columns, maxRows: 1, intensity, tick })
        expect(row.length).toBe(columns)
        expect(count(row, c => c.color === '#5d5f57' && (c.ch === '▀' || c.ch === '▄'))).toBeGreaterThan(0)
      }
    }
  }
})

test('naphtha-jets: no red or blue fills a whole cell, so the blocs stay small accents', () => {
  for (const intensity of [0, 1, 2, 3] as const) {
    expect(count(cells({ intensity, tick: 21 }), c => c.bg === '#3FA7C9' || c.bg === '#C8553D')).toBe(0)
  }
})
