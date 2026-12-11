import { expect, test } from 'claude-code/testing'

import { checkBackdrop, checkBand, checkMeta, checkMounted } from '../check'
import type { SceneInput } from '../scene'
import type { Cell } from '../types'
import { scene } from './index'

test('raid-harrow-dam-drop: id, title and line', () => checkMeta(scene))

test('raid-harrow-dam-drop: every row fills the band exactly, at every width, height, intensity and burst', { timeoutMs: 120_000 }, () => checkBand(scene))

test('raid-harrow-dam-drop: the mod draws the scene with the same rows', { timeoutMs: 60_000 }, ($, on) => checkMounted($, on, scene))

test('raid-harrow-dam-drop: the backdrop is a small, safe SVG', () => checkBackdrop(scene))

// Scene tests: night only, stealth, the drop, the burst and the small heights.

const input = (more: Partial<SceneInput> = {}): SceneInput => ({
  columns: 100, maxRows: 8, tick: 8, step: 2, phase: 0, fill: 10, local: null, intensity: 0, burst: null, ...more,
})
const cells = (more: Partial<SceneInput> = {}): Cell[] => (scene.band(input(more)) ?? []).flatMap(row => row.cells)
const count = (list: Cell[], test: (cell: Cell) => boolean): number => list.filter(test).length
const lum = (hex: string | undefined): number => {
  const n = Number.parseInt((hex ?? '#000000').slice(1), 16)
  return (0.3 * ((n >> 16) & 255) + 0.59 * ((n >> 8) & 255) + 0.11 * (n & 255)) / 255
}
// How much light the band shows over a run of ticks: the lamp, the flare.
const light = (intensity: 0 | 1 | 2 | 3): number =>
  Array.from({ length: 60 }, (_, tick) => cells({ tick, intensity, step: Math.floor(tick / 4) })).reduce((sum, frame) => sum + frame.reduce((s, c) => s + lum(c.bg), 0), 0)

test('raid-harrow-dam-drop: the scene is marked night-only', () => {
  expect(scene.night).toBe(true)
})

test('raid-harrow-dam-drop: always drawn at night, whatever the clock says', () => {
  const noon = { year: 2026, month: 12, day: 11, hour: 12, minute: 0 }
  expect(JSON.stringify(scene.band(input({ local: noon })))).toBe(JSON.stringify(scene.band(input())))
})

test('raid-harrow-dam-drop: more context brings more light, but gently', { timeoutMs: 30_000 }, () => {
  expect(light(1)).toBeGreaterThan(light(0))
  expect(light(3)).toBeGreaterThan(light(2))
  expect(light(3)).toBeGreaterThan(light(0))
  // Still a dark scene: the average cell stays dim even under heavy assault.
  expect(light(3) / (60 * 800)).toBeLessThan(0.25)
})

test('raid-harrow-dam-drop: calm patrol has no flashing at all', () => {
  for (let tick = 0; tick < 120; tick += 1) {
    expect(count(cells({ tick, step: Math.floor(tick / 4) }), c => c.bold === true)).toBe(0)
  }
})

test('raid-harrow-dam-drop: the helicopter drops a team on the crest within one cycle', () => {
  let rope = 0
  let walkers = 0
  for (let tick = 0; tick < 120; tick += 1) {
    const frame = cells({ tick, step: Math.floor(tick / 4) })
    rope += count(frame, c => c.ch === '│' || c.ch === '╿')
    walkers += count(frame, c => c.ch === 'λ' || c.ch === 'Λ')
  }
  expect(rope).toBeGreaterThan(0)
  expect(walkers).toBeGreaterThan(0)
})

test('raid-harrow-dam-drop: a finished turn draws a small shot or signal, never a big flash', () => {
  for (const intensity of [0, 1, 2, 3] as const) {
    for (const phase of [0, 1]) {
      for (const tick of [12, 40, 77]) {
        const at = { intensity, phase, tick, step: Math.floor(tick / 4) }
        const lit = (frame: Cell[]) => count(frame, c => c.bold === true)
        const extra = lit(cells({ ...at, burst: 0 })) - lit(cells({ ...at, burst: null }))
        expect(extra).toBeGreaterThan(0)
        expect(extra).toBeLessThan(3)
      }
    }
  }
})

test('raid-harrow-dam-drop: one row still shows the crest and the spillway', () => {
  for (const columns of [24, 40, 80, 160]) {
    const row = cells({ columns, maxRows: 1, intensity: 3, tick: 30 })
    expect(row.length).toBe(columns)
    expect(count(row, c => c.ch === '╤' || c.ch === '▀')).toBeGreaterThan(0)
    expect(count(row, c => '░▒▓◥'.includes(c.ch))).toBeGreaterThan(0)
  }
})

test('raid-harrow-dam-drop: no red or blue fills a whole cell', () => {
  for (const intensity of [0, 1, 2, 3] as const) {
    for (const tick of [5, 21, 60]) {
      expect(count(cells({ intensity, tick }), c => c.bg === '#3FA7C9' || c.bg === '#C8553D')).toBe(0)
    }
  }
})
