import { expect, test } from 'claude-code/testing'

import { checkBackdrop, checkBand, checkMounted } from '../check'
import { backdrop } from './backdrop'
import { band, banner } from './band'
import type { BandInput } from '../types'

test('rooftop-party: every row fills the band exactly, at every width, height and step', { timeoutMs: 60_000 }, () => checkBand(band))

test('rooftop-party: the mod draws the scene with the same rows', { timeoutMs: 60_000 }, ($, on) => checkMounted($, on, 'rooftop-party', band))

test('rooftop-party: the backdrop is a small, safe SVG', () => checkBackdrop(backdrop))

const at = (over: Partial<BandInput>): BandInput => ({ columns: 80, maxRows: 4, tick: 0, step: 0, phase: 0, fill: 0, local: null, ...over })
const text = (input: BandInput): string => (band(input) ?? []).map(row => row.cells.map(cell => cell.ch).join('')).join('\n')

test('rooftop-party: the banner wishes a good slide before midnight and a happy new year after it', () => {
  expect(banner({ year: 2026, month: 12, day: 31, hour: 22, minute: 0 })).toBe('Guten Rutsch!')
  expect(banner({ year: 2027, month: 1, day: 1, hour: 0, minute: 40 })).toBe('Prosit 2027!')
  expect(banner(null)).toBe('Prosit 2027!')
  expect(text(at({ local: { year: 2026, month: 12, day: 31, hour: 22, minute: 0 } }))).toContain('Guten Rutsch!')
})

test('rooftop-party: the terrace has the lucky pig, the clover, sparklers and the sweep in two rows', () => {
  const drawn = text(at({ maxRows: 2 }))
  for (const thing of ['🐷', '🍀', '🎇', '🎩', 'Prosit 2027!']) {
    expect(drawn).toContain(thing)
  }
})

test('rooftop-party: a firework bursts in the sky within one cycle', () => {
  // '∗' is drawn only by a bursting firework.
  const bursts = Array.from({ length: 14 }, (_, tick) => text(at({ maxRows: 6, tick })).includes('∗'))
  expect(bursts).toContain(true)
})

test('rooftop-party: confetti piles up on the terrace as the context fills', () => {
  const floor = (fill: number): number => (band(at({ fill })) ?? []).at(-1)!.cells.filter(cell => cell.ch === ',' || cell.ch === '·').length
  expect(floor(90)).toBeGreaterThan(floor(10))
})

test('rooftop-party: the backdrop shows the banner and more confetti on a fuller context', () => {
  expect(backdrop({ fill: 0, local: null })).toContain('Prosit 2027!')
  expect(backdrop({ fill: 100, local: null }).length).toBeGreaterThan(backdrop({ fill: 0, local: null }).length)
})
