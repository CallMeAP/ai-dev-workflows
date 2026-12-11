import { expect, test } from 'claude-code/testing'

import { checkBackdrop, checkBand, checkMeta, checkMounted } from '../check'
import type { SceneInput } from '../scene'
import type { Cell } from '../types'
import { scene } from './index'

test('infantry-assault: id, title and line', () => checkMeta(scene))

test('infantry-assault: every row fills the band exactly, at every width, height, intensity and burst', { timeoutMs: 120_000 }, () => checkBand(scene))

test('infantry-assault: the mod draws the scene with the same rows', { timeoutMs: 60_000 }, ($, on) => checkMounted($, on, scene))

test('infantry-assault: the backdrop is a small, safe SVG', () => checkBackdrop(scene))

// Scene tests: the mood, the burst, the squad, the smoke and the small heights.

const input = (more: Partial<SceneInput> = {}): SceneInput => ({
  columns: 100, maxRows: 8, tick: 8, step: 2, phase: 0, fill: 10, local: null, intensity: 0, burst: null, ...more,
})
const cells = (more: Partial<SceneInput> = {}): Cell[] => (scene.band(input(more)) ?? []).flatMap(row => row.cells)
const count = (list: Cell[], test: (cell: Cell) => boolean): number => list.filter(test).length
const isAction = (c: Cell): boolean => c.bold === true || '─╱╲│✶✷•'.includes(c.ch)
// Over a run of ticks, how many cells show tracers, flashes and aircraft lights.
const action = (intensity: 0 | 1 | 2 | 3): number =>
  Array.from({ length: 40 }, (_, tick) => cells({ tick, intensity, step: Math.floor(tick / 4) })).reduce((sum, frame) => sum + count(frame, isAction), 0)

test('infantry-assault: calm patrol is quiet and heavy assault is busy', () => {
  expect(action(1)).toBeGreaterThan(action(0))
  expect(action(2)).toBeGreaterThan(action(1))
  expect(action(3)).toBeGreaterThan(action(2))
})

test('infantry-assault: a finished turn fires a volley or a signal flare at age 0 and 1', () => {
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

test('infantry-assault: the squad walks on calm patrol and bounds in two teams once in contact', () => {
  const runners = (intensity: 0 | 1 | 2 | 3, tick: number) => count(cells({ intensity, tick }), c => c.ch === 'λ' || c.ch === 'Λ')
  const prone = (intensity: 0 | 1 | 2 | 3, tick: number) => count(cells({ intensity, tick }), c => c.ch === '▃')
  expect(runners(0, 40)).toBeGreaterThan(3)
  expect(prone(0, 40)).toBe(0)
  for (const tick of [20, 28]) {
    expect(runners(1, tick)).toBeGreaterThan(0)
    expect(prone(1, tick)).toBeGreaterThan(0)
  }
})

test('infantry-assault: a smoke screen stands before the hedge from a firefight on', () => {
  const screen = (intensity: 0 | 1 | 2 | 3) => count(cells({ intensity, tick: 30 }), c => '▓▒░'.includes(c.ch) && ['#a9aaa2', '#8f9188', '#76786f'].includes(c.color ?? ''))
  expect(screen(0)).toBe(0)
  expect(screen(2)).toBeGreaterThan(10)
  expect(screen(3)).toBeGreaterThan(10)
})

test('infantry-assault: one row still shows the field, the IFV and the hedge', () => {
  for (const columns of [24, 40, 80, 160]) {
    const row = cells({ columns, maxRows: 1, intensity: 3, tick: 30 })
    expect(row.length).toBe(columns)
    expect(count(row, c => c.color === '#C2A878' || c.color === '#d6c191')).toBeGreaterThan(0)
    const calm = cells({ columns, maxRows: 1, intensity: 0, tick: 30 })
    expect(count(calm, c => c.bg === '#2f3d24' || c.bg === '#26321e')).toBeGreaterThan(0)
  }
})

test('infantry-assault: no red or blue fills a whole cell, so the blocs stay small accents', () => {
  for (const intensity of [0, 1, 2, 3] as const) {
    for (const tick of [5, 21, 60]) {
      expect(count(cells({ intensity, tick }), c => c.bg === '#3FA7C9' || c.bg === '#C8553D')).toBe(0)
    }
  }
})
