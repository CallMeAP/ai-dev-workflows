import { expect, test } from 'claude-code/testing'

import { checkBackdrop, checkBand, checkMounted } from '../check'
import { backdrop } from './backdrop'
import { band, poseAt, ROUND } from './band'
import type { BandInput, Cell, LocalTime } from '../types'

test('klassenzimmer: every row fills the band exactly, at every width, height and step', { timeoutMs: 60_000 }, () => checkBand(band))

test('klassenzimmer: the mod draws the scene with the same rows', { timeoutMs: 60_000 }, ($, on) => checkMounted($, on, 'klassenzimmer', band))

test('klassenzimmer: the backdrop is a small, safe SVG', () => checkBackdrop(backdrop))

// Scene tests: the Tafel, the Bewegungspause, the Sitzbälle, night and small heights.

const at = (hour: number, minute = 0): LocalTime => ({ year: 2026, month: 12, day: 9, hour, minute })
const input = (more: Partial<BandInput> = {}): BandInput => ({
  columns: 80, maxRows: 6, tick: 20, step: 5, phase: 0, fill: 40, local: at(10), ...more,
})
const cells = (more: Partial<BandInput> = {}): Cell[][] => (band(input(more)) ?? []).map(row => row.cells)
const text = (more: Partial<BandInput> = {}): string => cells(more).map(row => row.map(c => c.ch).join('')).join('\n')
const SITTING = ['🧒', '👧', '👦', '🙋']

test('klassenzimmer: a Bewegungspause comes about every 40 s and lasts a few seconds', () => {
  expect(ROUND * 0.75).toBeGreaterThan(35)
  expect(ROUND * 0.75).toBeLessThan(45)
  const poses = Array.from({ length: ROUND }, (_, tick) => poseAt(tick))
  const pause = poses.filter(p => p !== 'sit').length
  expect(pause).toBeGreaterThan(4)
  expect(pause).toBeLessThan(15)
  expect(poses).toContain('stretch')
  expect(poseAt(ROUND)).toBe('sit')
})

test('klassenzimmer: in the pause every kid stands up and stretches, then sits down again', () => {
  const stretch = Array.from({ length: ROUND }, (_, t) => t).find(t => poseAt(t) === 'stretch') as number
  const sitting = cells({ tick: 20 }).flat().filter(c => SITTING.includes(c.ch)).length
  expect(sitting).toBeGreaterThan(3)
  const up = cells({ tick: stretch })
  expect(up.flat().filter(c => SITTING.includes(c.ch)).length).toBe(0)
  expect(up.flat().filter(c => c.ch === '🙆' || c.ch === '🙌').length).toBeGreaterThan(sitting)
  expect(text({ tick: stretch })).toContain('Bewegungspause')
  expect(cells({ tick: ROUND + 20 }).flat().filter(c => SITTING.includes(c.ch)).length).toBe(sitting)
})

test('klassenzimmer: the teacher stands at the green Tafel and writes on it', () => {
  expect(text()).toContain('👩')
  expect(cells().flat().some(c => c.bg === '#2f5d3a')).toBe(true)
  expect(text({ tick: 2 })).not.toBe(text({ tick: 10 }))
})

test('klassenzimmer: the fuller the context, the more kids sit on a Sitzball', () => {
  const balls = (fill: number): number => cells({ columns: 160, fill, tick: 21 }).flat().filter(c => c.ch === '◖').length
  expect(balls(100)).toBeGreaterThan(balls(0))
})

test('klassenzimmer: at night the room is empty and the window shows stars', () => {
  const rows = cells({ local: at(22) })
  expect(rows.flat().some(c => SITTING.includes(c.ch) || c.ch === '👩')).toBe(false)
  expect(rows.flat().some(c => c.star === true && c.view === true)).toBe(true)
})

test('klassenzimmer: one to three rows still show kids at desks and the Tafel', () => {
  for (const maxRows of [1, 2, 3]) {
    const rows = cells({ maxRows, columns: 40 })
    expect(rows.length).toBe(maxRows)
    expect(rows.flat().some(c => SITTING.includes(c.ch))).toBe(true)
    expect(rows.flat().some(c => c.bg === '#2f5d3a')).toBe(true)
  }
  expect(band(input({ columns: 23 }))).toBeNull()
})
