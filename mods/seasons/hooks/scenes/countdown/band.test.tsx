import { expect, test } from 'claude-code/testing'

import { checkBackdrop, checkBand, checkMounted } from '../check'
import type { BandInput, LocalTime } from '../types'
import { backdrop } from './backdrop'
import { band } from './band'
import { FAST_TICKS, LOOP_TICKS, SLOW_TICKS, momentAt } from './clock'

test('countdown: every row fills the band exactly, at every width, height and step', { timeoutMs: 60_000 }, () => checkBand(band))

test('countdown: the mod draws the scene with the same rows', { timeoutMs: 60_000 }, ($, on) => checkMounted($, on, 'countdown', band))

test('countdown: the backdrop is a small, safe SVG', () => checkBackdrop(backdrop))

const at = (local: LocalTime | null, tick = 0, maxRows = 3, columns = 80): BandInput => ({ columns, maxRows, tick, step: Math.floor(tick / 4), phase: 0, fill: 40, local })
const text = (input: BandInput): string => (band(input) ?? []).map(row => row.cells.map(cell => cell.ch).join('')).join('\n')
const eve = (hour: number, minute: number): LocalTime => ({ year: 2026, month: 12, day: 31, hour, minute })

test('countdown: near midnight the clock shows the real time and the minutes left', () => {
  const drawn = text(at(eve(23, 55)))

  expect(drawn).toContain('23:55')
  expect(drawn).toContain('noch 5 Min.')
  expect(text(at(eve(23, 59)))).toContain('noch 1 Min.')
})

test('countdown: just after midnight it wishes a happy new year, with notes and the bell', () => {
  const drawn = text(at({ year: 2027, month: 1, day: 1, hour: 0, minute: 2 }, 0, 5))

  expect(drawn).toContain('00:02')
  expect(drawn).toContain('Prosit Neujahr 2027!')
  expect(drawn).toMatch(/[♪♫]/)
  expect(drawn).toContain('🔔')
})

test('countdown: away from midnight it runs the loop from 23:50 to the new year', () => {
  expect(text(at(null, 0))).toContain('23:50:00')
  expect(text(at(null, FAST_TICKS + SLOW_TICKS - 5))).toContain('23:59:55')
  expect(text(at(null, FAST_TICKS + SLOW_TICKS - 5))).toContain('5 ...')
  expect(text(at(null, FAST_TICKS + SLOW_TICKS))).toContain('00:00:00')
  expect(text(at(null, LOOP_TICKS))).toContain('23:50:00')
  expect(momentAt(0, { year: 2026, month: 12, day: 14, hour: 20, minute: 0 }).real).toBe(false)
})

test('countdown: the clock reaches midnight exactly once per loop', () => {
  const lefts = Array.from({ length: LOOP_TICKS }, (_, t) => momentAt(t, null).left)

  expect(lefts.filter((left, t) => left === 0 && (lefts[t - 1] ?? 1) > 0).length).toBe(1)
  // It never runs backwards before midnight.
  lefts.forEach((left, t) => t > 0 && left > 0 && expect(left).toBeLessThanOrEqual(lefts[t - 1] as number))
})

test('countdown: with six rows or more the time is drawn in big digits', () => {
  const big = text(at(eve(23, 55), 0, 8))

  expect(big).not.toContain('23:55')
  expect(big).toContain('█')
  expect(big).toContain('noch 5 Min.')
})

test('countdown: a fuller context fills the square with more people', () => {
  const heads = (fill: number): number => (band({ ...at(null, 0, 2), fill }) ?? []).flatMap(row => row.cells).filter(cell => cell.ch === '●').length

  expect(heads(95)).toBeGreaterThan(heads(5))
})

test('countdown: the backdrop clock shows the snapshot time and rings in the new year at midnight', () => {
  const before = backdrop({ fill: 40, local: eve(23, 55) })
  const after = backdrop({ fill: 40, local: { year: 2027, month: 1, day: 1, hour: 0, minute: 5 } })
  const demo = backdrop({ fill: 40, local: null })

  // 55 minutes: the minute hand at 330 degrees; the bell starts in 300 s.
  expect(before).toContain('rotate(330 1340 330)')
  expect(before).toContain('.bell{animation:swing 4s ease-in-out 300s infinite}')
  expect(after).toContain('.bell{animation:swing 4s ease-in-out 0s infinite}')
  expect(demo).not.toContain('.bell{animation')
  expect(demo).toContain('Prosit 2027')
})

const newYear = (minute: number): LocalTime => ({ year: 2027, month: 1, day: 1, hour: 0, minute })

test('countdown: at midnight the cheering crowd raises both arms', () => {
  for (const rows of [2, 4, 8]) {
    const drawn = text(at(newYear(0), 0, rows))

    expect((drawn.match(/╲/g) ?? []).length).toBeGreaterThan(0)
    expect((drawn.match(/╱/g) ?? []).length).toBeGreaterThan(0)
  }
})

test('countdown: the bell rings over the houses without cutting holes in them', () => {
  // Tick 0 rings, tick 80 is quiet; a ring mark keeps the background that was there.
  const ringing = band(at(newYear(0), 0, 8)) ?? []
  const quiet = band(at(newYear(0), 80, 8)) ?? []
  let waves = 0

  ringing.forEach((row, r) =>
    row.cells.forEach((cell, x) => {
      if (cell.ch === '(' || cell.ch === ')') {
        waves += 1
        expect(cell.bg).toBe(quiet[r]?.cells[x]?.bg)
      }
    }),
  )
  expect(waves).toBeGreaterThan(0)
})

test('countdown: at 60 columns the new year wish still shows with big digits', () => {
  for (const tick of [0, 1, 40, 79]) {
    // The wish takes turns with the waltz line every few steps.
    expect(text(at(newYear(2), tick, 8, 60))).toMatch(/Prosit (Neujahr )?2027!|Donauwalzer/)
    expect(text(at(null, FAST_TICKS + SLOW_TICKS + (tick % 40), 8, 60))).toMatch(/Prosit (Neujahr )?2027!|Donauwalzer/)
  }
  for (const tick of [0, 4, 16]) {
    expect(text(at(newYear(2), tick, 8, 60))).toMatch(/Prosit (Neujahr )?2027!/)
  }
  expect(text(at(null, 60, 8, 48))).toContain('noch 4 Min.')
})
