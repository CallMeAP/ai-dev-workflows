import { expect, test } from 'claude-code/testing'

import { isWide } from '../cells'
import { checkBackdrop, checkBand, checkMounted } from '../check'
import { backdrop } from './backdrop'
import { band } from './band'
import type { BandInput, BandRow } from '../types'

test('lake-swim: every row fills the band exactly, at every width, height and step', { timeoutMs: 60_000 }, () => checkBand(band))

test('lake-swim: the mod draws the scene with the same rows', { timeoutMs: 60_000 }, ($, on) => checkMounted($, on, 'lake-swim', band))

test('lake-swim: the backdrop is a small, safe SVG', () => checkBackdrop(backdrop))

const at = (over: Partial<BandInput> = {}): BandInput => ({ columns: 80, maxRows: 5, tick: 0, step: 0, phase: 0, fill: 40, local: null, ...over })
const text = (rows: BandRow[] | null, key: string): string => (rows ?? []).find(r => r.key === key)?.cells.map(c => c.ch).join('') ?? ''
const all = (rows: BandRow[] | null): string => (rows ?? []).map(r => r.cells.map(c => c.ch).join('')).join('\n')
const AFTERNOON = { year: 2027, month: 7, day: 20, hour: 15, minute: 0 }
const EVENING = { year: 2027, month: 7, day: 20, hour: 19, minute: 30 }
const NIGHT = { year: 2027, month: 7, day: 20, hour: 23, minute: 0 }

test('lake-swim: one row shows the lake alone', () => {
  expect(band(at({ maxRows: 1, local: AFTERNOON }))?.map(r => r.key)).toEqual(['lake'])
})

test('lake-swim: two rows show the mountains and the lake with the jetty and the pedal boat', () => {
  const rows = band(at({ maxRows: 2, local: AFTERNOON }))

  expect(rows?.map(r => r.key)).toEqual(['peaks', 'lake'])
  expect(text(rows, 'peaks')).toContain('◢◣')
  expect(text(rows, 'lake')).toContain('🧑')
})

test('lake-swim: summer rows stay exact at every width, height and time of day', { timeoutMs: 60_000 }, () => {
  const bad: string[] = []

  for (const local of [AFTERNOON, EVENING, NIGHT]) {
    for (const columns of [24, 40, 80, 160]) {
      for (let maxRows = 1; maxRows <= 10; maxRows += 1) {
        for (const tick of [0, 9, 11, 13, 50]) {
          const rows = band(at({ columns, maxRows, tick, step: Math.floor(tick / 4), local })) ?? []

          const where = `${local.hour}h ${columns}x${maxRows} tick ${tick}`

          if (rows.length > maxRows) {
            bad.push(`${where}: ${rows.length} rows`)
          }
          for (const row of rows) {
            if (row.cells.length !== columns || row.cells.some(c => c.bg === undefined)) {
              bad.push(`${where} ${row.key}: width or background`)
            }
            // A wide glyph is followed by '', and '' only follows a wide glyph.
            row.cells.forEach((c, x) => {
              if ((isWide(c.ch) && row.cells[x + 1]?.ch !== '') || (c.ch === '' && !isWide(row.cells[x - 1]?.ch ?? ' '))) {
                bad.push(`${where} ${row.key}: wide glyph at ${x}`)
              }
            })
          }
        }
      }
    }
  }
  expect(bad).toEqual([])
})

test('lake-swim: someone jumps from the jetty and splashes in', () => {
  expect(all(band(at({ tick: 0, local: AFTERNOON })))).toContain('🧍')
  expect(all(band(at({ tick: 8, local: AFTERNOON })))).toContain('🤸')
  expect(all(band(at({ tick: 10, local: AFTERNOON })))).toContain('∗')
})

test('lake-swim: more swimmers come as the context fills', () => {
  const swimmers = (fill: number) => Array.from(all(band(at({ columns: 160, fill, local: AFTERNOON })))).filter(c => c === '🏊').length

  expect(swimmers(100)).toBeGreaterThan(swimmers(0))
})

test('lake-swim: at night the lake is empty, the boat is tied up and the kiosk is shut', () => {
  const night = all(band(at({ maxRows: 8, local: NIGHT })))

  expect(night).not.toContain('🏊')
  expect(night).not.toContain('🧑')
  expect(night).toContain('🌙')
  expect(night).toContain('▒▒')
  expect(all(band(at({ maxRows: 8, local: AFTERNOON })))).toContain('🍦')
})

test('lake-swim: the pedal boat moves one cell every four redraws', () => {
  const lake = (tick: number) => text(band(at({ tick, local: AFTERNOON })), 'lake')
  const boatAt = (tick: number) => lake(tick).indexOf('▜')

  expect(boatAt(3)).toBe(boatAt(0))
  expect(boatAt(4)).not.toBe(boatAt(0))
})

test('lake-swim: the backdrop shows swimmers by day and a still lake under the moon at night', () => {
  const day = backdrop({ fill: 40, local: AFTERNOON })
  const night = backdrop({ fill: 40, local: NIGHT })

  expect(day).toContain('class="bob"')
  expect(day).toContain('class="boat"')
  expect(night).not.toContain('class="boat"')
  expect(night).toContain('mask="url(#mo)"')
  expect((backdrop({ fill: 100, local: AFTERNOON }).match(/class="sw"/g) ?? []).length).toBeGreaterThan(
    (backdrop({ fill: 0, local: AFTERNOON }).match(/class="sw"/g) ?? []).length,
  )
})

test('lake-swim: swimmers never cut into the pedal boat or the jumper on a shared row', { timeoutMs: 60_000 }, () => {
  const bad: string[] = []

  for (const columns of [24, 40, 60, 80, 130]) {
    for (let maxRows = 1; maxRows <= 3; maxRows += 1) {
      for (let tick = 0; tick < 200; tick += 1) {
        for (const fill of [0, 50, 100]) {
          const lake = text(band(at({ columns, maxRows, tick, step: Math.floor(tick / 4), fill, local: AFTERNOON })), 'lake')

          const boatBroken = lake.includes('🧑') && !lake.includes('▜🧑👧▛')
          const jumperGone = (tick % 16 === 8 || tick % 16 === 9) && !lake.includes('🤸')

          if (boatBroken || jumperGone) {
            bad.push(`${columns}x${maxRows} tick ${tick} fill ${fill}: ${lake}`)
          }
        }
      }
    }
  }
  expect(bad).toEqual([])
})

test('lake-swim: the jumper flies over the water, not in the rows above', () => {
  for (let maxRows = 2; maxRows <= 8; maxRows += 1) {
    const rows = band(at({ maxRows, tick: 8, local: AFTERNOON }))

    expect(text(rows, 'lake')).toContain('🤸')
    expect(all(rows).split('🤸').length).toBe(2)
  }
})

test('lake-swim: swimmers going either way leave a wake behind them', () => {
  const lake2 = text(band(at({ columns: 160, fill: 100, local: AFTERNOON })), 'lake2')

  expect(lake2).toContain('~🏊')
  expect(lake2).toContain('🏊~')
})
