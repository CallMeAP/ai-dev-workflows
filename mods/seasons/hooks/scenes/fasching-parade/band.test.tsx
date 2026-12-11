import { expect, test } from 'claude-code/testing'

import { checkBackdrop, checkBand, checkMounted } from '../check'
import { backdrop } from './backdrop'
import { band, isParade, MARCHERS } from './band'
import type { BandInput, BandRow, LocalTime } from '../types'

test('fasching-parade: every row fills the band exactly, at every width, height and step', { timeoutMs: 60_000 }, () => checkBand(band))

test('fasching-parade: the mod draws the scene with the same rows', { timeoutMs: 60_000 }, ($, on) => checkMounted($, on, 'fasching-parade', band))

test('fasching-parade: the backdrop is a small, safe SVG', () => checkBackdrop(backdrop))

const input = (over: Partial<BandInput> = {}): BandInput => ({ columns: 80, maxRows: 5, tick: 0, step: 0, phase: 0, fill: 40, local: null, ...over })
const text = (rows: BandRow[] | null): string => (rows ?? []).map(row => row.cells.map(cell => cell.ch).join('')).join('\n')
const at = (hour: number, day = 10): LocalTime => ({ year: 2027, month: 2, day, hour, minute: 0 })

test('fasching-parade: two rows show the houses and the parade with the band and the Krapfen', () => {
  const rows = band(input({ maxRows: 2 })) ?? []

  expect(rows.map(row => row.key)).toEqual(['fasching-parade-facade-0', 'fasching-parade-parade-1'])
  expect(text(rows)).toContain('🎺')
  expect(text(rows)).toContain('🥁')
  expect(text(rows)).toContain('🤡')
  expect(text(rows)).toContain('🍩')
  expect(text(rows)).toContain('Krapfen')
})

test('fasching-parade: the parade marches on', () => {
  const parade = (tick: number): string => text([(band(input({ tick, maxRows: 2 })) ?? [])[1] as BandRow])

  expect(parade(0)).not.toBe(parade(2))
})

test('fasching-parade: the marchers keep their order and gaps at every width', () => {
  const glyphs = new Set(MARCHERS.map(([ch]) => ch))

  for (const columns of [60, 80, 130]) {
    for (let tick = 0; tick < 120; tick += 1) {
      const cells = (band(input({ columns, maxRows: 1, tick })) ?? [])[0]?.cells ?? []
      // Marchers from the front (right) to the back (left).
      const seen = cells.flatMap((cell, x) => (glyphs.has(cell.ch) ? [{ x, ch: cell.ch }] : [])).reverse()
      const first = seen[0]

      if (!first) {
        continue
      }
      // Find the start in the order; two 🎺 exist, so try each match.
      const starts = MARCHERS.flatMap(([ch], k) => (ch === first.ch ? [k] : []))
      const fits = starts.some(start =>
        seen.every((m, j) => {
          const k = (start + j) % MARCHERS.length
          const prev = seen[j - 1]
          const prevGap = (MARCHERS[(k - 1 + MARCHERS.length) % MARCHERS.length] as [string, number])[1]

          return (MARCHERS[k] as [string, number])[0] === m.ch && (!prev || prev.x - m.x === 2 + prevGap)
        }),
      )

      expect(fits).toBe(true)
    }
  }
})

test('fasching-parade: the parade marches by day, the square is quiet at night', () => {
  expect(isParade(at(6))).toBe(true)
  expect(isParade(at(21))).toBe(true)
  expect(isParade(at(22))).toBe(false)
  expect(isParade(at(3))).toBe(false)

  const night = text(band(input({ local: at(23), tick: 12 })))
  expect(night).not.toContain('🎺')
  expect(night).not.toContain('🍩')
  expect(night).toContain('🧹')
})

test('fasching-parade: more confetti lies on the cobbles as the context fills', () => {
  const lying = (fill: number): number =>
    (band(input({ maxRows: 8, fill })) ?? [])
      .find(row => row.key.includes('ground'))
      ?.cells.filter(cell => cell.ch === '·' && cell.bold).length ?? 0

  expect(lying(90)).toBeGreaterThan(lying(5))
})

test('fasching-parade: rows fill the band exactly on Fasching days, day and night', () => {
  // Collected and checked once at the end: one expect per row made this test slow.
  const problems: string[] = []

  for (const hour of [0, 4, 9, 14, 21, 23]) {
    for (const columns of [24, 61, 80, 160]) {
      for (let maxRows = 1; maxRows <= 9; maxRows += 1) {
        for (const tick of [0, 1, 5, 33, 401]) {
          const rows = band(input({ columns, maxRows, tick, step: tick >> 2, local: at(hour, 8) })) ?? []
          const where = `${hour}h ${columns}x${maxRows} tick ${tick}`

          if (rows.length === 0 || rows.length > maxRows) {
            problems.push(`${where}: ${rows.length} rows`)
          }
          for (const row of rows) {
            if (row.cells.length !== columns) {
              problems.push(`${where} ${row.key}: ${row.cells.length} cells`)
            }
            if (!row.cells.every(cell => cell.bg !== undefined)) {
              problems.push(`${where} ${row.key}: a cell without bg`)
            }
          }
        }
      }
    }
  }
  expect(problems).toEqual([])
})

test('fasching-parade: the backdrop shows the parade and the stand, and grows confetti with fill', () => {
  const svg = backdrop({ fill: 40, local: at(15) })

  expect(svg).toContain('Krapfen')
  expect(svg).toContain('class="march"')
  expect(backdrop({ fill: 90, local: null }).length).toBeGreaterThan(backdrop({ fill: 0, local: null }).length)
  expect(backdrop({ fill: 40, local: null })).toBe(backdrop({ fill: 40, local: null }))
})
