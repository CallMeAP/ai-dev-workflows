import { expect, test } from 'claude-code/testing'

import { checkBackdrop, checkBand, checkMounted } from '../check'
import type { BandInput, BandRow, LocalTime } from '../types'
import { backdrop } from './backdrop'
import { band } from './band'

test('drei-koenige: every row fills the band exactly, at every width, height and step', { timeoutMs: 60_000 }, () => checkBand(band))

test('drei-koenige: the mod draws the scene with the same rows', { timeoutMs: 60_000 }, ($, on) => checkMounted($, on, 'drei-koenige', band))

test('drei-koenige: the backdrop is a small, safe SVG', () => checkBackdrop(backdrop))

const at = (columns: number, maxRows: number, tick: number, fill: number, local: LocalTime | null): BandInput => ({
  columns,
  maxRows,
  tick,
  step: Math.floor(tick / 4),
  phase: 0,
  fill,
  local,
})
const textOf = (rows: BandRow[] | null): string => (rows ?? []).map(row => row.cells.map(cell => cell.ch).join('')).join('\n')
const JAN3: LocalTime = { year: 2027, month: 1, day: 3, hour: 18, minute: 0 }
const JAN6: LocalTime = { year: 2027, month: 1, day: 6, hour: 11, minute: 0 }

test('drei-koenige: the door carries the chalk blessing of the year', () => {
  expect(textOf(band(at(80, 2, 0, 40, JAN3)))).toContain('20*C+M+B*27')
  expect(textOf(band(at(80, 2, 0, 40, { year: 2026, month: 12, day: 30, hour: 9, minute: 0 })))).toContain('20*C+M+B*27')
  expect(textOf(band(at(80, 2, 0, 40, { ...JAN3, year: 2028 })))).toContain('20*C+M+B*28')
  expect(textOf(band(at(80, 2, 0, 40, null)))).toContain('20*C+M+B*27')
  // Narrow bands keep only C+M+B.
  expect(textOf(band(at(40, 2, 0, 40, JAN3)))).toContain('C+M+B')
  expect(textOf(band(at(40, 2, 0, 40, JAN3)))).not.toContain('*')
})

test('drei-koenige: two rows show the Sternsinger star, the kings, the camels and the great star', () => {
  // Step 41, so the caravan is on screen.
  const text = textOf(band(at(80, 2, 164, 40, JAN3)))
  const top = text.split('\n')[0] ?? ''

  expect(top).toContain('⭐')
  expect(top.split('🌟').length - 1).toBe(1)
  expect(text).toContain('🧒')
  expect(text).toContain('🤴')
  expect(text).toContain('🐪')
})

test('drei-koenige: a tall band writes the blessing over a narrow door', () => {
  const rows = band(at(80, 4, 0, 40, JAN3)) ?? []
  const line = (r: number) => rows[r]?.cells.map(cell => cell.ch).join('') ?? ''

  expect(line(2)).toContain('20*C+M+B*27')
  expect(line(3)).not.toContain('C+M+B')
})

test('drei-koenige: the caravan walks left, and stands still at the house on 6 January', () => {
  const kingAt = (tick: number, local: LocalTime | null) => band(at(80, 3, tick, 40, local))?.[2]?.cells.findIndex(cell => cell.ch === '🤴')

  expect(kingAt(44, JAN3)).toBe((kingAt(40, JAN3) ?? 0) - 1)
  expect(kingAt(40, JAN6)).toBe(kingAt(400, JAN6))
})

test('drei-koenige: more snow lies on the ground as the context fills', () => {
  const snow = (fill: number) => band(at(130, 3, 0, fill, JAN3))?.[2]?.cells.filter(cell => cell.ch === '▂').length ?? 0

  expect(snow(90)).toBeGreaterThan(snow(10))
})

test('drei-koenige: the backdrop shows the chalk blessing and rests under reduced motion', () => {
  const svg = backdrop({ fill: 40, local: JAN3 })

  expect(svg).toContain('20*C+M+B*27')
  expect(svg).toMatch(/prefers-reduced-motion: reduce\)\{[^}]*animation:none/)
})
