import { expect, test } from 'claude-code/testing'

import { checkBackdrop, checkBand, checkMeta, checkMounted } from '../check'
import type { SceneInput } from '../scene'
import type { Cell } from '../types'
import { scene } from './index'

test('carrier-dawn: id, title and line', () => checkMeta(scene))

test('carrier-dawn: every row fills the band exactly, at every width, height, intensity and burst', { timeoutMs: 120_000 }, () => checkBand(scene))

test('carrier-dawn: the mod draws the scene with the same rows', { timeoutMs: 60_000 }, ($, on) => checkMounted($, on, scene))

test('carrier-dawn: the backdrop is a small, safe SVG', () => checkBackdrop(scene))

// Scene tests: the mood, the burst, the rotors, the dawn and the small heights.

const input = (more: Partial<SceneInput> = {}): SceneInput => ({
  columns: 100, maxRows: 8, tick: 8, step: 2, phase: 0, fill: 10, local: null, intensity: 0, burst: null, ...more,
})
const cells = (more: Partial<SceneInput> = {}): Cell[] => (scene.band(input(more)) ?? []).flatMap(row => row.cells)
const DAWN = { year: 2026, month: 12, day: 11, hour: 7, minute: 0 }
const count = (list: Cell[], test: (cell: Cell) => boolean): number => list.filter(test).length
const isAction = (c: Cell): boolean => c.bold === true || '✶✷≈'.includes(c.ch)
// Over a run of ticks, how many cells show lights, flashes and wakes.
const action = (intensity: 0 | 1 | 2 | 3): number =>
  Array.from({ length: 40 }, (_, tick) => cells({ tick, intensity, step: Math.floor(tick / 4) })).reduce((sum, frame) => sum + count(frame, isAction), 0)

test('carrier-dawn: calm patrol is quiet and heavy assault is busy', () => {
  expect(action(1)).toBeGreaterThan(action(0))
  expect(action(2)).toBeGreaterThan(action(1))
  expect(action(3)).toBeGreaterThan(action(2))
})

test('carrier-dawn: a finished turn launches the jet or fires decoys at age 0 and 1', () => {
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

test('carrier-dawn: rotors are still on calm patrol and turn at full speed from contact on', () => {
  const full = (intensity: 0 | 1 | 2 | 3) =>
    Array.from({ length: 30 }, (_, tick) => count(cells({ tick, intensity }), c => c.ch === '━' || c.ch === '╍')).reduce((a, b) => a + b, 0)
  expect(full(1)).toBeGreaterThan(full(0))
  const still = count(cells({ tick: 20 }), c => c.ch === '╶' || c.ch === '╴')
  expect(still).toBeGreaterThan(0)
})

test('carrier-dawn: helicopters lift off the deck from contact on', () => {
  const deckRow = (intensity: 0 | 1 | 2 | 3, tick: number) => (scene.band(input({ intensity, tick, local: DAWN })) ?? [])
  const lifted = (intensity: 0 | 1 | 2 | 3) =>
    Array.from({ length: 60 }, (_, tick) => deckRow(intensity, tick).slice(0, 3).flatMap(r => r.cells).filter(c => c.color === '#C2A878').length).reduce((a, b) => a + b, 0)
  expect(lifted(0)).toBe(0)
  expect(lifted(1)).toBeGreaterThan(0)
})

test('carrier-dawn: the dawn sun sits on the horizon and deck crew lights show', () => {
  const frame = cells({ tick: 3 })
  expect(count(frame, c => c.color === '#ffd08a')).toBeGreaterThan(0)
  const crew = Array.from({ length: 20 }, (_, tick) => count(cells({ tick }), c => c.color === '#ffd36b' && '╲╱│'.includes(c.ch))).reduce((a, b) => a + b, 0)
  expect(crew).toBeGreaterThan(0)
})

test('carrier-dawn: one row still shows the deck and a helicopter', () => {
  for (const columns of [24, 40, 80, 160]) {
    const row = cells({ columns, maxRows: 1, intensity: 3, tick: 30, local: DAWN })
    expect(row.length).toBe(columns)
    expect(count(row, c => c.ch === '╌')).toBeGreaterThan(0)
    expect(count(row, c => c.color === '#C2A878')).toBeGreaterThan(0)
  }
})

test('carrier-dawn: no red or blue fills a whole cell, so the blocs stay small accents', () => {
  for (const intensity of [0, 1, 2, 3] as const) {
    for (const tick of [5, 21, 60]) {
      expect(count(cells({ intensity, tick }), c => c.bg === '#3FA7C9' || c.bg === '#C8553D')).toBe(0)
    }
  }
})
