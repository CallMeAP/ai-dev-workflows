import { expect, test } from 'claude-code/testing'

import { checkBackdrop, checkBand, checkMounted } from '../check'
import { backdrop } from './backdrop'
import { band } from './band'

test('skiing: every row fills the band exactly, at every width, height and step', { timeoutMs: 60_000 }, () => checkBand(band))

test('skiing: the mod draws the scene with the same rows', { timeoutMs: 60_000 }, ($, on) => checkMounted($, on, 'skiing', band))

test('skiing: the backdrop is a small, safe SVG', () => checkBackdrop(backdrop))

const at = (hour: number, minute = 0) => ({ year: 2027, month: 1, day: 15, hour, minute })
const input = (tick: number, local: ReturnType<typeof at> | null, fill = 40) => ({ columns: 80, maxRows: 4, tick, step: Math.floor(tick / 4), phase: 0, fill, local })
const text = (rows: ReturnType<typeof band>) => (rows ?? []).map(row => row.cells.map(cell => cell.ch).join('')).join('\n')
const count = (rows: ReturnType<typeof band>, ch: string) => text(rows).split(ch).length - 1
// Where a glyph is: one 'row:column' entry for each cell that holds it.
const where = (rows: ReturnType<typeof band>, ch: string) =>
  (rows ?? []).flatMap((row, r) => row.cells.flatMap((cell, x) => (cell.ch === ch ? [`${r}:${x}`] : []))).join(' ')

test('skiing: in the evening riders come down under the floodlights and the chairs move', () => {
  const evening = band(input(0, at(19)))

  expect(count(evening, '🏂')).toBeGreaterThan(0)
  expect(count(evening, '¡')).toBeGreaterThan(0)
  expect(where(band(input(1, at(19))), '╤')).not.toBe(where(evening, '╤'))
})

test('skiing: no clock reads as evening', () => {
  expect(text(band(input(5, null)))).toBe(text(band(input(5, at(20)))))
})

test('skiing: by day the lift runs without floodlights', () => {
  const day = band(input(0, at(12)))

  expect(count(day, '🏂')).toBeGreaterThan(0)
  expect(count(day, '¡')).toBe(0)
})

test('skiing: at night the lift stands still and the groomer climbs the slope', () => {
  const night = band(input(0, at(23, 30)))

  expect(count(night, '🏂')).toBe(0)
  expect(count(night, '🚜')).toBe(1)
  // Within one 3 s step nothing moves.
  expect(text(band(input(1, at(23, 30))))).toBe(text(night))
  expect(where(band(input(4, at(23, 30))), '🚜')).not.toBe(where(night, '🚜'))
})

test('skiing: the hut has lit windows, even in two rows', () => {
  for (const maxRows of [2, 4, 8]) {
    const rows = band({ ...input(0, null), maxRows }) ?? []
    const windows = rows.flatMap(row => row.cells).filter(cell => cell.ch === '█' && cell.bg === '#7a4a2a')

    expect(windows.length, `maxRows ${maxRows}`).toBe(2)
  }
})

test('skiing: more snow falls as the context fills', () => {
  const flakes = (fill: number) => count(band(input(0, at(12), fill)), '❅') + count(band(input(0, at(12), fill)), '·')

  expect(flakes(100)).toBeGreaterThan(flakes(0))
})

test('skiing: the desktop lift stops at night and the groomer comes out', () => {
  const evening = backdrop({ fill: 40, local: at(19) })
  const night = backdrop({ fill: 40, local: at(23, 30) })

  expect(evening).toContain('class="lift"')
  expect(evening).toContain('url(#bulb)')
  expect(night).not.toContain('class="lift"')
  expect(night).not.toContain('class="s0"')
  expect(night).toContain('class="groomer"')
})

// A rider, the groomer or the skis must keep the colour of the land behind them,
// so they never show as a white box standing up into the sky.
test('skiing: riders, groomer and skis keep the colour behind them', { timeoutMs: 20_000 }, () => {
  // 1440 band() calls at about 2 ms each, so this needs more than the default 5 s.
  // Problems are collected and checked once at the end: one expect per cell made this test slow.
  const problems: string[] = []

  for (const columns of [60, 80, 130]) {
    for (const maxRows of [2, 3, 5, 8]) {
      for (const local of [at(19), at(23, 30)]) {
        const frames = Array.from({ length: 60 }, (_, tick) => band({ ...input(tick, local), columns, maxRows }) ?? [])

        frames.forEach(rows =>
          rows.forEach((row, r) =>
            row.cells.forEach((cell, x) => {
              if (!['🏂', '🚜', '🎿'].includes(cell.ch)) {
                return
              }
              // The same cell in a frame where nothing stands on it.
              const land = frames.map(f => f[r]?.cells[x]).find(c => c !== undefined && !['🏂', '🚜', '🎿', ''].includes(c.ch))

              if (land !== undefined && cell.bg !== land.bg) {
                problems.push(`${cell.ch} at ${columns}/${maxRows} r${r} x${x}: bg ${cell.bg}, land ${land.bg}`)
              }
            }),
          ),
        )
      }
    }
  }
  expect(problems).toEqual([])
})
