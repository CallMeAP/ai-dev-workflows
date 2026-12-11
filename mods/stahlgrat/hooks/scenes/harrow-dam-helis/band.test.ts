import { expect, test } from 'claude-code/testing'

import { checkBackdrop, checkBand, checkMeta, checkMounted } from '../check'
import type { SceneInput } from '../scene'
import type { Cell } from '../types'
import { scene } from './index'

test('harrow-dam-helis: id, title and line', () => checkMeta(scene))

test('harrow-dam-helis: every row fills the band exactly, at every width, height, intensity and burst', { timeoutMs: 120_000 }, () => checkBand(scene))

test('harrow-dam-helis: the mod draws the scene with the same rows', { timeoutMs: 60_000 }, ($, on) => checkMounted($, on, scene))

test('harrow-dam-helis: the backdrop is a small, safe SVG', () => checkBackdrop(scene))

// Scene tests: the mood, the burst, the rotor wash and the small heights.

const input = (more: Partial<SceneInput> = {}): SceneInput => ({
  columns: 100, maxRows: 8, tick: 8, step: 2, phase: 0, fill: 10, local: null, intensity: 0, burst: null, ...more,
})
const cells = (more: Partial<SceneInput> = {}): Cell[] => (scene.band(input(more)) ?? []).flatMap(row => row.cells)
const count = (list: Cell[], test: (cell: Cell) => boolean): number => list.filter(test).length
const isAction = (c: Cell): boolean => c.bold === true || '─╱╲│✶✷•'.includes(c.ch)
// Over a run of ticks, how many cells show tracers, flashes and aircraft lights.
const action = (intensity: 0 | 1 | 2 | 3): number =>
  Array.from({ length: 40 }, (_, tick) => cells({ tick, intensity, step: Math.floor(tick / 4) })).reduce((sum, frame) => sum + count(frame, isAction), 0)

test('harrow-dam-helis: calm patrol is quiet and heavy assault is busy', () => {
  expect(action(1)).toBeGreaterThan(action(0))
  expect(action(2)).toBeGreaterThan(action(1))
  expect(action(3)).toBeGreaterThan(action(2))
})

test('harrow-dam-helis: a finished turn fires rockets or flares at age 0 and 1', () => {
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

test('harrow-dam-helis: the coaxial Sturmfalke shows from contact on, the Kranich from a firefight on', () => {
  const over = (intensity: 0 | 1 | 2 | 3, ch: string) =>
    Array.from({ length: 140 }, (_, tick) => count(cells({ tick, intensity }), c => c.ch === ch)).reduce((a, b) => a + b, 0)
  expect(over(0, '┿')).toBe(0)
  expect(over(1, '┿')).toBeGreaterThan(0)
  const kranich = (intensity: 0 | 1 | 2 | 3) => count(cells({ intensity }), c => c.ch === '•' && c.color === '#1d2226')
  expect(kranich(1)).toBe(0)
  expect(kranich(2)).toBeGreaterThan(0)
})

test('harrow-dam-helis: the Plover whips up spray when it skims the river', () => {
  const spray = Array.from({ length: 140 }, (_, tick) => count(cells({ tick }), c => '˙·∙°'.includes(c.ch) && c.color === '#cfe3e8')).reduce((a, b) => a + b, 0)
  expect(spray).toBeGreaterThan(0)
})

test('harrow-dam-helis: night lights the crest lamps', () => {
  const night = cells({ local: { year: 2026, month: 12, day: 11, hour: 23, minute: 0 } })
  const day = cells({ local: { year: 2026, month: 12, day: 11, hour: 12, minute: 0 } })
  expect(count(night, c => c.color === '#ffd36b')).toBeGreaterThan(count(day, c => c.color === '#ffd36b'))
})

test('harrow-dam-helis: one row still shows the crest and the Corvid', () => {
  for (const columns of [24, 40, 80, 160]) {
    const row = cells({ columns, maxRows: 1, intensity: 3, tick: 30 })
    expect(row.length).toBe(columns)
    expect(count(row, c => c.ch === '▪')).toBeGreaterThan(0)
    expect(count(row, c => c.color === '#C2A878')).toBeGreaterThan(0)
  }
})

test('harrow-dam-helis: no red or blue fills a whole cell, so the blocs stay small accents', () => {
  for (const intensity of [0, 1, 2, 3] as const) {
    for (const tick of [5, 21, 60]) {
      expect(count(cells({ intensity, tick }), c => c.bg === '#3FA7C9' || c.bg === '#C8553D')).toBe(0)
    }
  }
})
