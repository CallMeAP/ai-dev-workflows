import { expect, test } from 'claude-code/testing'

import { checkBackdrop, checkBand, checkMeta, checkMounted } from '../check'
import type { SceneInput } from '../scene'
import type { Cell } from '../types'
import { scene } from './index'

test('rotmoor-tank-duel: id, title and line', () => checkMeta(scene))

test('rotmoor-tank-duel: every row fills the band exactly, at every width, height, intensity and burst', { timeoutMs: 120_000 }, () => checkBand(scene))

test('rotmoor-tank-duel: the mod draws the scene with the same rows', { timeoutMs: 60_000 }, ($, on) => checkMounted($, on, scene))

test('rotmoor-tank-duel: the backdrop is a small, safe SVG', () => checkBackdrop(scene))

// Scene tests: the mood, the burst, both tanks and the night.

const input = (more: Partial<SceneInput> = {}): SceneInput => ({
  columns: 100, maxRows: 8, tick: 8, step: 2, phase: 1, fill: 10, local: null, intensity: 0, burst: null, ...more,
})
const cells = (more: Partial<SceneInput> = {}): Cell[] => (scene.band(input(more)) ?? []).flatMap(row => row.cells)
const count = (list: Cell[], test: (cell: Cell) => boolean): number => list.filter(test).length
const lit = (frame: Cell[]): number => count(frame, c => c.bold === true || '─╱╲✶✷✦'.includes(c.ch))
const action = (intensity: 0 | 1 | 2 | 3): number =>
  Array.from({ length: 40 }, (_, tick) => lit(cells({ tick, step: tick >> 2, intensity }))).reduce((a, b) => a + b, 0)

test('rotmoor-tank-duel: calm patrol is quiet and heavy assault is busy', () => {
  expect(action(1)).toBeGreaterThan(action(0))
  expect(action(2)).toBeGreaterThan(action(1))
  expect(action(3)).toBeGreaterThan(action(2))
})

test('rotmoor-tank-duel: a finished turn fires a main gun: more flashes while the burst runs', () => {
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

test('rotmoor-tank-duel: both tanks show at every height, the PAX marking on the left and the GEC one on the right', () => {
  for (const maxRows of [1, 2, 3, 8]) {
    for (const columns of [24, 80, 160]) {
      const rows = scene.band(input({ columns, maxRows, tick: 30 })) ?? []
      const xs = (colors: string[]) => rows.flatMap(row => row.cells.map((c, x) => (colors.includes(c.color ?? '') ? x : -1))).filter(x => x >= 0)
      const pax = xs(['#3FA7C9'])
      const gec = xs(['#C8553D'])
      expect(pax.length, `${columns}x${maxRows}`).toBeGreaterThan(0)
      expect(gec.length, `${columns}x${maxRows}`).toBeGreaterThan(0)
      expect(Math.min(...pax)).toBeLessThan(Math.min(...gec))
    }
  }
})

test('rotmoor-tank-duel: the sun sets by day and the stars come out at night', () => {
  const at = (hour: number) => cells({ local: { year: 2026, month: 12, day: 11, hour, minute: 0 } })
  expect(count(at(12), c => c.ch === '●')).toBeGreaterThan(0)
  expect(count(at(23), c => c.ch === '●')).toBe(0)
})

test('rotmoor-tank-duel: no red or blue fills a whole cell, so the blocs stay small accents', () => {
  for (const intensity of [0, 1, 2, 3] as const) {
    expect(count(cells({ intensity, tick: 21 }), c => c.bg === '#3FA7C9' || c.bg === '#C8553D')).toBe(0)
  }
})
