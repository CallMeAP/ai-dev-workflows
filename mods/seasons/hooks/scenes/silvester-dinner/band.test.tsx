import { expect, test } from 'claude-code/testing'

import { checkBackdrop, checkBand, checkMounted } from '../check'
import { backdrop } from './backdrop'
import { band, banner, isFireworks } from './band'
import type { BandInput } from '../types'

test('silvester-dinner: every row fills the band exactly, at every width, height and step', { timeoutMs: 60_000 }, () => checkBand(band))

test('silvester-dinner: the mod draws the scene with the same rows', { timeoutMs: 60_000 }, ($, on) => checkMounted($, on, 'silvester-dinner', band))

test('silvester-dinner: the backdrop is a small, safe SVG', () => checkBackdrop(backdrop))

const at = (input: Partial<BandInput>): BandInput => ({ columns: 100, maxRows: 5, tick: 0, step: 0, phase: 0, fill: 40, local: null, ...input })
const text = (input: BandInput): string[] => (band(input) ?? []).map(row => row.cells.map(cell => cell.ch).join(''))
const NIGHT = { year: 2026, month: 12, day: 31, hour: 20, minute: 15 }
const snowOf = (input: BandInput): number => (band(input) ?? []).flatMap(row => row.cells).filter(cell => cell.ch === '▄').length

test('silvester-dinner: the banner toasts the coming year', () => {
  expect(banner({ year: 2026, month: 12, day: 31, hour: 20, minute: 0 })).toBe('Prosit 2027')
  expect(banner({ year: 2027, month: 1, day: 1, hour: 1, minute: 0 })).toBe('Prosit 2027')
  expect(banner(null)).toBe('Prosit Neujahr')
  expect(text(at({ local: { year: 2026, month: 12, day: 31, hour: 20, minute: 15 } })).join('\n')).toContain('Prosit 2027')
})

test('silvester-dinner: the table, the TV and the wall clock are there', () => {
  const rows = text(at({ local: { year: 2026, month: 12, day: 31, hour: 20, minute: 15 } })).join('\n')

  for (const thing of ['🫕', '🥂', '🧀', '🥣', '🐯', 'Ω', '20:15']) {
    expect(rows).toContain(thing)
  }
  // Two rows still show the table and the TV.
  const small = text(at({ maxRows: 2, columns: 80 })).join('\n')

  expect(small).toContain('🥂')
  expect(small).toContain('🐯')
  expect(small).toContain('Dinner for One')
})

test('silvester-dinner: the TV subtitles change and only whole lines are shown', () => {
  const screens = Array.from({ length: 10 }, (_, i) => text(at({ step: i * 4, tick: i * 16, columns: 80 }))[1] ?? '')

  expect(screens.some(row => row.includes('Skol!'))).toBe(true)
  expect(screens.some(row => row.includes('Cheerio!'))).toBe(true)
  // The long line does not fit at 80 columns, so it is never cut.
  expect(screens.some(row => row.includes('The same procedure'))).toBe(false)
})

test('silvester-dinner: snow on the window sill grows with the context fill', () => {
  expect(snowOf(at({ fill: 0 }))).toBe(0)
  expect(snowOf(at({ fill: 50 }))).toBeGreaterThan(0)
  expect(snowOf(at({ fill: 100 }))).toBeGreaterThan(snowOf(at({ fill: 50 })))
})

test('silvester-dinner: the desktop shows the dinner and follows the fill', () => {
  const svg = backdrop({ fill: 0, local: { year: 2026, month: 12, day: 31, hour: 21, minute: 0 } })

  expect(svg).toContain('Dinner for One')
  expect(svg).toContain('Prosit 2027')
  expect(backdrop({ fill: 100, local: null })).not.toBe(backdrop({ fill: 0, local: null }))
})

test('silvester-dinner: at 60 columns wax pouring, the title and the table stay whole', () => {
  for (const maxRows of [2, 3, 4]) {
    for (let tick = 0; tick < 60; tick += 1) {
      const rows = text(at({ columns: 60, maxRows, tick, step: Math.floor(tick / 4), local: NIGHT })).join('\n')

      expect(rows).toContain('🥄🥣')
      expect(rows).toContain('┬')
      expect(rows.includes('Dinner for O') && !rows.includes('Dinner for One')).toBe(false)
    }
  }
})

test('silvester-dinner: the desktop uses the same day and fireworks times as the band', () => {
  const when = (hour: number) => ({ year: 2026, month: 12, day: 31, hour, minute: 0 })

  expect(backdrop({ fill: 0, local: when(12) })).not.toContain('class="fw"')
  for (const hour of [5, 12, 17, 20]) {
    expect(backdrop({ fill: 0, local: when(hour) }).includes('class="fw"')).toBe(isFireworks(when(hour)))
  }
})
