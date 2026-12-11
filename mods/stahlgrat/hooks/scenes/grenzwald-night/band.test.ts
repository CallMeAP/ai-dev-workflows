import { expect, test } from 'claude-code/testing'

import { checkBackdrop, checkBand, checkMeta, checkMounted } from '../check'
import type { SceneInput } from '../scene'
import type { Cell } from '../types'
import { scene } from './index'

test('grenzwald-night: id, title and line', () => checkMeta(scene))

test('grenzwald-night: every row fills the band exactly, at every width, height, intensity and burst', { timeoutMs: 120_000 }, () => checkBand(scene))

test('grenzwald-night: the mod draws the scene with the same rows', { timeoutMs: 60_000 }, ($, on) => checkMounted($, on, scene))

test('grenzwald-night: the backdrop is a small, safe SVG', () => checkBackdrop(scene))

// Scene tests: the mood, the burst, the flares, the goggles and the small heights.

const input = (more: Partial<SceneInput> = {}): SceneInput => ({
  columns: 100, maxRows: 8, tick: 8, step: 2, phase: 0, fill: 10, local: null, intensity: 0, burst: null, ...more,
})
const cells = (more: Partial<SceneInput> = {}): Cell[] => (scene.band(input(more)) ?? []).flatMap(row => row.cells)
const count = (list: Cell[], test: (cell: Cell) => boolean): number => list.filter(test).length
const isAction = (c: Cell): boolean => c.bold === true || '─╱╲│✶✷•'.includes(c.ch)
// Over a run of ticks, how many cells show tracers, flashes and aircraft lights.
const action = (intensity: 0 | 1 | 2 | 3): number =>
  Array.from({ length: 40 }, (_, tick) => cells({ tick, intensity, step: Math.floor(tick / 4) })).reduce((sum, frame) => sum + count(frame, isAction), 0)

test('grenzwald-night: calm patrol is quiet and heavy assault is busy', { timeoutMs: 30_000 }, () => {
  expect(action(1)).toBeGreaterThan(action(0))
  expect(action(2)).toBeGreaterThan(action(1))
  expect(action(3)).toBeGreaterThan(action(2))
})

test('grenzwald-night: a finished turn fires a star shell or the cannon at age 0 and 1', () => {
  const lit = (frame: Cell[]) => count(frame, c => c.bold === true || '✶✷•'.includes(c.ch))
  for (const intensity of [0, 1, 2, 3] as const) {
    for (const phase of [0, 1]) {
      for (const tick of [12, 40, 77]) {
        for (const age of [0, 1]) {
          const at = { intensity, phase, tick: tick + age, step: Math.floor((tick + age) / 4) }
          expect(lit(cells({ ...at, burst: age }))).toBeGreaterThan(lit(cells({ ...at, burst: null })))
        }
      }
    }
  }
})

test('grenzwald-night: flares drift down and light the trees under them', () => {
  let lit = 0
  for (let tick = 0; tick < 60; tick += 1) {
    const frame = cells({ tick, intensity: 2 })
    lit += count(frame, c => c.ch === '●' && c.bold === true)
  }
  expect(lit).toBeGreaterThan(0)
})

test('grenzwald-night: the goggle view turns part of the band green', () => {
  for (const columns of [24, 80, 160]) {
    const green = count(cells({ columns }), c => {
      const n = Number.parseInt((c.bg ?? '#000000').slice(1), 16)
      return ((n >> 8) & 255) > ((n >> 16) & 255) + 12 && ((n >> 8) & 255) > (n & 255) + 12
    })
    expect(green).toBeGreaterThan(columns / 2)
  }
})

test('grenzwald-night: one row still shows the road and the IFV', () => {
  for (const columns of [24, 40, 80, 160]) {
    const row = cells({ columns, maxRows: 1, intensity: 3, tick: 30 })
    expect(row.length).toBe(columns)
    expect(count(row, c => c.ch === '▟' || c.ch === '▙')).toBeGreaterThan(0)
  }
})

test('grenzwald-night: no red or blue fills a whole cell, so the blocs stay small accents', () => {
  for (const intensity of [0, 1, 2, 3] as const) {
    for (const tick of [5, 21, 60]) {
      expect(count(cells({ intensity, tick }), c => c.bg === '#3FA7C9' || c.bg === '#C8553D')).toBe(0)
    }
  }
})
