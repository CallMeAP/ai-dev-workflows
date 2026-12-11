import { expect, test } from 'claude-code/testing'

import { checkBackdrop, checkBand, checkMounted } from '../check'
import { backdrop } from './backdrop'
import { band, dancing, mugsFor, POLE, poleAt, SQUARE } from './band'

test('maibaum: every row fills the band exactly, at every width, height and step', { timeoutMs: 60_000 }, () => checkBand(band))

test('maibaum: the mod draws the scene with the same rows', { timeoutMs: 60_000 }, ($, on) => checkMounted($, on, 'maibaum', band))

test('maibaum: the backdrop is a small, safe SVG', () => checkBackdrop(backdrop))

// 1 May 2027, when the scene is forced all day.
const at = (hour: number) => ({ year: 2027, month: 5, day: 1, hour, minute: 0 })
const input = (tick: number, local: ReturnType<typeof at> | null, fill = 40, maxRows = 4, columns = 80) => ({
  columns, maxRows, tick, step: Math.floor(tick / 4), phase: 0, fill, local,
})
const text = (rows: ReturnType<typeof band>) => (rows ?? []).map(row => row.cells.map(cell => cell.ch).join('')).join('\n')
const count = (rows: ReturnType<typeof band>, ch: string) => text(rows).split(ch).length - 1
const dancers = (rows: ReturnType<typeof band>) => count(rows, '💃') + count(rows, '🕺')

test('maibaum: by day couples dance round the pole to a brass band', () => {
  for (const maxRows of [2, 3, 5, 7]) {
    for (const columns of [24, 40, 60, 80, 160]) {
      for (const tick of [0, 7, 20, 33]) {
        const rows = band(input(tick, at(14), 40, maxRows, columns))
        const playing = ['🎺', '🪗', '🥁'].filter(ch => count(rows, ch) === 1).length

        expect(dancers(rows)).toBe(4)
        // At 24 columns only two instruments fit beside the dancers.
        expect(playing).toBe(columns < 40 ? 2 : 3)
        expect(count(rows, '🔥')).toBe(0)
      }
    }
  }
})

// The columns where dancers stand on the square.
const dancerColumns = (rows: ReturnType<typeof band>) =>
  (rows ?? []).flatMap(row => row.cells.flatMap((cell, x) => (cell.ch === '💃' || cell.ch === '🕺' ? [x] : []))).join(',')

test('maibaum: the dancers move', () => {
  // Ticks 0 and 3 share one step, so only the dance itself can differ.
  expect(dancerColumns(band(input(0, at(14))))).not.toBe(dancerColumns(band(input(3, at(14)))))
})

test('maibaum: no clock reads as day', () => {
  expect(text(band(input(30, null)))).toBe(text(band(input(30, at(14)))))
})

test('maibaum: at night two lads guard the pole by a fire', () => {
  for (const hour of [21, 23, 3]) {
    const rows = band(input(30, at(hour)))

    expect(dancers(rows)).toBe(0)
    expect(count(rows, '🔥')).toBe(1)
    expect(count(rows, '🧔') + count(rows, '👨')).toBe(2)
    expect(count(rows, '🌙')).toBe(1)
  }
})

test('maibaum: the pole and its wreath stand in every row from the wreath down', () => {
  for (const hour of [14, 22]) {
    for (const maxRows of [2, 3, 5, 7]) {
      for (const columns of [40, 80, 160]) {
        const rows = band(input(0, at(hour), 40, maxRows, columns)) ?? []
        const cx = poleAt(columns)
        const wreath = rows.findIndex(row => row.cells[cx + 1]?.ch === '•')
        const walk = rows.findIndex(row => row.cells[0]?.bg === SQUARE)

        expect(wreath).toBeGreaterThanOrEqual(0)
        expect(rows[wreath]?.cells[cx - 2]?.ch).toBe('(')
        expect(rows[wreath]?.cells[cx + 2]?.ch).toBe(')')
        expect(walk).toBeGreaterThan(wreath)
        // By day a dancer may step in front of the pole on the square.
        for (let r = wreath + 1; r < (hour === 14 ? walk : walk + 1); r += 1) {
          const cell = rows[r]?.cells[cx]

          expect(cell?.bg === POLE || cell?.color === POLE).toBe(true)
        }
      }
    }
  }
})

test('maibaum: the table, band and fire watch never cover the inn or each other', () => {
  for (const columns of [40, 50, 56, 60, 64, 80, 100, 160]) {
    for (const hour of [14, 23]) {
      const rows = band(input(0, at(hour), 100, 4, columns)) ?? []
      const line = (rows[1]?.cells ?? []).map(cell => cell.ch)
      const inn = columns - Math.min(16, Math.round(columns * 0.16)) - 1

      // The roof corner of the inn is never hidden by a mug.
      expect(line[inn]).toBe('◢')
      expect(count(rows, '🍺') === 0 || count(rows, '🍺') === 4).toBe(true)
      expect(count(rows, hour === 14 ? '🥁' : '👨')).toBe(1)
    }
  }
})

test('maibaum: more beer mugs stand on the table as the context fills', () => {
  expect(mugsFor(0)).toBe(1)
  expect(mugsFor(100)).toBe(4)
  expect(count(band(input(0, at(14), 100)), '🍺')).toBeGreaterThan(count(band(input(0, at(14), 0)), '🍺'))
})

test('maibaum: the dance runs from 6:00 until 21:00', () => {
  expect(dancing(at(5))).toBe(false)
  expect(dancing(at(6))).toBe(true)
  expect(dancing(at(20))).toBe(true)
  expect(dancing(at(21))).toBe(false)
})

test('maibaum: the desktop shows the dance by day and the fire watch at night', () => {
  const day = backdrop({ fill: 40, local: at(14) })
  const night = backdrop({ fill: 40, local: at(23) })

  expect(day).toContain('class="hop"')
  expect(day).toContain('class="note"')
  expect(night).not.toContain('class="note"')
  expect(night).toContain('class="fl"')
  expect(backdrop({ fill: 40, local: null })).toBe(day)
  const mugs = (fill: number) => backdrop({ fill, local: at(14) }).match(/class="mug"/g)?.length ?? 0
  // Every mug stands in its own place on the table.
  const spots = (fill: number) => new Set(backdrop({ fill, local: at(14) }).match(/class="mug" x="\d+"/g)).size

  expect(mugs(100)).toBeGreaterThan(mugs(50))
  expect(mugs(50)).toBeGreaterThan(mugs(0))
  expect(spots(100)).toBe(mugs(100))
})
