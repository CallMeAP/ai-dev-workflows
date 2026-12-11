import { expect, test } from 'claude-code/testing'

import { checkBackdrop, checkBand, checkMounted } from '../check'
import { backdrop } from './backdrop'
import { band } from './band'
import type { BandInput, BandRow } from '../types'

test('alpine-hike: every row fills the band exactly, at every width, height and step', { timeoutMs: 60_000 }, () => checkBand(band))

test('alpine-hike: the mod draws the scene with the same rows', { timeoutMs: 60_000 }, ($, on) => checkMounted($, on, 'alpine-hike', band))

test('alpine-hike: the backdrop is a small, safe SVG', () => checkBackdrop(backdrop))

const at = (over: Partial<BandInput> = {}): BandInput => ({ columns: 80, maxRows: 5, tick: 0, step: 0, phase: 0, fill: 40, local: null, ...over })
const all = (rows: BandRow[] | null): string => (rows ?? []).map(r => r.cells.map(c => c.ch).join('')).join('\n')
const count = (text: string, ch: string): number => Array.from(text).filter(c => c === ch).length
const DAY = { year: 2027, month: 7, day: 20, hour: 14, minute: 0 }
const EVENING = { year: 2027, month: 7, day: 20, hour: 19, minute: 30 }
const NIGHT = { year: 2027, month: 7, day: 20, hour: 23, minute: 30 }

test('alpine-hike: summer rows stay exact at every width, height and time of day', () => {
  // Collected and checked once at the end: one expect per row made this test slow.
  const problems: string[] = []

  for (const local of [DAY, EVENING, NIGHT]) {
    for (const columns of [24, 40, 80, 160]) {
      for (let maxRows = 1; maxRows <= 10; maxRows += 1) {
        for (const tick of [0, 5, 13, 50, 777]) {
          const rows = band(at({ columns, maxRows, tick, step: Math.floor(tick / 4), fill: tick % 101, local })) ?? []
          const where = `${local.hour}h ${columns}x${maxRows} tick ${tick}`

          if (rows.length > maxRows) {
            problems.push(`${where}: ${rows.length} rows`)
          }
          if (new Set(rows.map(r => r.key)).size !== rows.length) {
            problems.push(`${where}: a key twice`)
          }
          for (const row of rows) {
            if (row.cells.length !== columns) {
              problems.push(`${where} ${row.key}: ${row.cells.length} cells`)
            }
          }
        }
      }
    }
  }
  expect(problems).toEqual([])
})

test('alpine-hike: two rows show the peaks with the cross, the hut, its flag, cows and the trail', () => {
  const rows = band(at({ maxRows: 2, local: DAY }))
  const text = all(rows)

  expect(rows?.map(r => r.key)).toEqual(['alp0', 'meadow'])
  expect(text).toContain('┼')
  expect(text).toContain('▀▀')
  expect(text).toContain('━')
  expect(text).toContain('🐄')
  expect(text).toContain('🚶')
  expect(text).toContain('─')
})

test('alpine-hike: with open sky the summit cross stands above the highest peak', () => {
  const rows = band(at({ maxRows: 8, local: DAY })) ?? []
  const crossRow = rows.findIndex(r => r.cells.some(c => c.ch === '┼'))
  const x = rows[crossRow]?.cells.findIndex(c => c.ch === '┼') ?? -1

  expect(crossRow).toBeGreaterThanOrEqual(0)
  // The cell below the cross is the snowy top.
  const below = rows[crossRow + 1]?.cells[x]

  expect([below?.bg, below?.color]).toContain('#e6eef5')
})

test('alpine-hike: more hikers come as the context fills; none walk at night', () => {
  const hikers = (fill: number, local = DAY) => count(all(band(at({ columns: 160, maxRows: 6, fill, local }))), '🚶')

  expect(hikers(0)).toBe(1)
  expect(hikers(100)).toBeGreaterThan(hikers(0))
  expect(hikers(100, NIGHT)).toBe(0)
})

test('alpine-hike: the hikers walk up the trail, one cell every two redraws', () => {
  const where = (tick: number) => (band(at({ tick, local: DAY })) ?? []).map(r => r.cells.findIndex(c => c.ch === '🚶')).join(',')

  expect(where(1)).toBe(where(0))
  expect(where(2)).not.toBe(where(0))
})

test('alpine-hike: cow bells ring by day, the cows sleep at night under the moon', () => {
  const notes = (local: typeof DAY) =>
    Array.from({ length: 20 }, (_, tick) => all(band(at({ tick, step: Math.floor(tick / 4), local })))).join('')

  expect(notes(DAY)).toMatch(/[♪♫]/)
  expect(notes(NIGHT)).not.toMatch(/[♪♫]/)
  expect(all(band(at({ local: NIGHT })))).toContain('🌙')
})

test('alpine-hike: the hut windows light up in the evening', () => {
  const warm = (local: typeof DAY) => (band(at({ local })) ?? []).some(r => r.cells.some(c => c.bg === '#ffd36b'))

  expect(warm(DAY)).toBe(false)
  expect(warm(EVENING)).toBe(true)
  expect(warm(NIGHT)).toBe(true)
})

test('alpine-hike: the backdrop has the hut, flag and cross; hikers by day, none at night', () => {
  const day = backdrop({ fill: 40, local: DAY })
  const night = backdrop({ fill: 40, local: NIGHT })

  expect(day).toContain('class="flag"')
  expect(day).toContain('class="bell"')
  expect(day).toContain('class="step"')
  expect(night).not.toContain('class="step"')
  expect(night).toContain('#ffd36b')
  expect(day).toContain('♪')
  expect(backdrop({ fill: 100, local: DAY }).split('class="step"').length).toBeGreaterThan(day.split('class="step"').length)
})

test('alpine-hike: one row left shows the meadow only', () => {
  expect(band(at({ maxRows: 1, local: DAY }))?.map(r => r.key)).toEqual(['meadow'])
})

test('alpine-hike: with two rows the peaks carry snow over rock', () => {
  const peaks = band(at({ maxRows: 2, local: DAY }))?.[0]?.cells ?? []

  expect(peaks.some(c => c.ch === '▀' && c.color === '#e6eef5' && c.bg === '#66708e')).toBe(true)
})

test('alpine-hike: no clouds without open sky; stars stay out of the valley row', () => {
  for (const maxRows of [2, 3]) {
    for (let step = 0; step < 40; step += 1) {
      const rows = band(at({ maxRows, step, tick: step * 4, local: DAY })) ?? []

      expect(rows.some(r => r.cells.some(c => c.color === '#d6deea'))).toBe(false)
    }
  }
  for (const maxRows of [3, 5, 8]) {
    const rows = band(at({ columns: 160, maxRows, local: NIGHT })) ?? []
    const valley = rows[rows.length - 2]?.cells ?? []

    expect(valley.some(c => c.color === '#fff4c2')).toBe(false)
  }
})

test('alpine-hike: the sign post stands on the trail without cutting it', () => {
  const meadow = band(at({ maxRows: 5, local: DAY }))?.at(-1)?.cells ?? []

  expect(meadow[80 - 6]?.ch).toBe('┴')
})
