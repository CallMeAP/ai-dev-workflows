import { expect, test } from 'claude-code/testing'

import { isWide } from '../cells'
import { checkBackdrop, checkBand, checkMounted } from '../check'
import { backdrop } from './backdrop'
import { band, cowsOut, herdSize } from './band'

test('almabtrieb: every row fills the band exactly, at every width, height and step', { timeoutMs: 60_000 }, () => checkBand(band))

test('almabtrieb: the mod draws the scene with the same rows', { timeoutMs: 60_000 }, ($, on) => checkMounted($, on, 'almabtrieb', band))

test('almabtrieb: the backdrop is a small, safe SVG', () => checkBackdrop(backdrop))

const at = (hour: number) => ({ year: 2027, month: 9, day: 25, hour, minute: 0 })
const input = (tick: number, local: ReturnType<typeof at> | null, fill = 40, columns = 80, maxRows = 4) => ({ columns, maxRows, tick, step: Math.floor(tick / 4), phase: 0, fill, local })
const text = (rows: ReturnType<typeof band>) => (rows ?? []).map(row => row.cells.map(cell => cell.ch).join('')).join('\n')
const count = (rows: ReturnType<typeof band>, ch: string) => text(rows).split(ch).length - 1

test('almabtrieb: in September every row fills the band, wide glyphs keep their second cell', { timeoutMs: 60_000 }, () => {
  for (const hour of [11, 22]) {
    for (const columns of [24, 61, 80, 130, 160]) {
      for (const maxRows of [2, 3, 4]) {
        for (let tick = 0; tick < 200; tick += 13) {
          const rows = band(input(tick, at(hour), 60, columns, maxRows)) ?? []

          expect(rows.length).toBe(maxRows)
          for (const row of rows) {
            const bad = row.cells.some(
              (cell, x) =>
                (cell.bg === undefined && cell.ch !== '█') ||
                (cell.ch === '' && !isWide(row.cells[x - 1]?.ch ?? ' ')) ||
                (isWide(cell.ch) && row.cells[x + 1]?.ch !== ''),
            )

            expect(row.cells.length).toBe(columns)
            expect(bad).toBe(false)
          }
        }
      }
    }
  }
})

test('almabtrieb: by day the whole herd walks by, the lead cow wears the sunflower crown', { timeoutMs: 60_000 }, () => {
  const seen = (fill: number) => Math.max(...Array.from({ length: 200 }, (_, tick) => count(band(input(tick, at(11), fill, 130)), '🐄')))

  expect(seen(0)).toBe(herdSize(0))
  expect(seen(100)).toBe(herdSize(100))
  expect(herdSize(100)).toBeGreaterThan(herdSize(0))
  expect(Array.from({ length: 200 }, (_, tick) => count(band(input(tick, at(11))), '🌻')).some(n => n === 1)).toBe(true)
  // The girl in front moves left, and the bells ring.
  const girl = (tick: number) => text(band(input(tick, at(11)))).split('\n').findIndex(line => line.includes('👧'))
  const girlX = (tick: number) => (band(input(tick, at(11))) ?? [])[girl(tick)]?.cells.findIndex(cell => cell.ch === '👧') ?? -1

  expect(girlX(20)).toBeGreaterThan(0)
  expect(girlX(22)).toBe(girlX(20) - 1)
  expect(Array.from({ length: 40 }, (_, tick) => /[♪♫]/.test(text(band(input(tick + 60, at(11), 40, 130))))).some(Boolean)).toBe(true)
})

test('almabtrieb: no clock reads as day', () => {
  expect(cowsOut(null)).toBe(true)
  expect(text(band(input(5, null)))).toBe(text(band(input(5, at(11)))))
})

test('almabtrieb: at night three cows rest by the road, no crowns, no herder', () => {
  for (let tick = 0; tick < 40; tick += 1) {
    const night = band(input(tick, at(22), 40, [24, 60, 80][tick % 3]))

    expect(count(night, '🐄')).toBe(3)
    expect(count(night, '🌻')).toBe(0)
    expect(count(night, '🧑')).toBe(0)
    expect(count(night, '👧')).toBe(0)
  }
})

test('almabtrieb: the backdrop shows the walking herd by day only, more cows as the context fills', () => {
  expect(backdrop({ fill: 40, local: at(11) })).toContain('class="herd"')
  expect(backdrop({ fill: 40, local: at(22) })).not.toContain('class="herd"')
  const cows = (fill: number) => backdrop({ fill, local: at(11) }).split('href="#cow"').length - 1

  expect(cows(0)).toBe(herdSize(0))
  expect(cows(100)).toBe(herdSize(100))
  expect(backdrop({ fill: 100, local: at(11) }).length).toBeLessThan(60_000)
})

test('almabtrieb: the night band is darker than the day band, not only the sky', () => {
  const looks = (hour: number) => (band(input(5, at(hour), 40, 80, 4)) ?? []).flatMap(row => row.cells.map(cell => cell.bg))
  const day = looks(11)
  const night = looks(22)
  // The chalet plaster and the snow must change too.
  expect(day).toContain('#e8dcc4')
  expect(night).not.toContain('#e8dcc4')
  expect(night).not.toContain('#dfe6ee')
})

test('almabtrieb: the sun and the moon show at narrow widths, clear of the village', () => {
  for (const columns of [60, 80, 130]) {
    for (const maxRows of [3, 4, 5]) {
      expect(count(band(input(5, at(11), 40, columns, maxRows)), '●')).toBe(1)
      expect(count(band(input(5, at(22), 40, columns, maxRows)), '🌙')).toBe(1)
    }
  }
})

test('almabtrieb: the church tower stands above the chalet roofs, a church glyph at 3 rows', () => {
  expect(text(band(input(5, at(11), 40, 80, 3)))).toContain('⛪')
  // At 7 rows: the gold cross is above the dome, which is above the chalet roofs (chalet roof starts at column 2).
  const tall = band(input(5, at(11), 40, 80, 7)) ?? []
  const rowOf = (test: (ch: string, x: number) => boolean) => tall.findIndex(row => row.cells.some((cell, x) => test(cell.ch, x)))
  const cross = rowOf((ch, x) => ch === '┼' && x < 40)
  const roof = rowOf((ch, x) => ch === '◢' && x === 2)

  expect(cross).toBeGreaterThanOrEqual(0)
  expect(roof - cross).toBeGreaterThanOrEqual(2)
})

test('almabtrieb: bell notes sit only on open cells, never on a half-block edge', { timeoutMs: 60_000 }, () => {
  for (const maxRows of [3, 4, 7]) {
    const ticks = Array.from({ length: 120 }, (_, tick) => band(input(tick, at(11), 100, 130, maxRows)) ?? [])
    // The land without notes: for each cell, a tick where no note is on it.
    const land = (r: number, x: number) => ticks.map(rows => rows[r]?.cells[x]?.ch).find(ch => ch !== '♪' && ch !== '♫')
    let notes = 0

    ticks.forEach(rows =>
      rows.forEach((row, r) =>
        row.cells.forEach((cell, x) => {
          if (cell.ch === '♪' || cell.ch === '♫') {
            notes += 1
            expect([' ', '▲']).toContain(land(r, x))
          }
        }),
      ),
    )
    expect(notes).toBeGreaterThan(0)
  }
})
