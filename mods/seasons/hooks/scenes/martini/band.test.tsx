import { expect, test } from 'claude-code/testing'

import { checkBackdrop, checkBand, checkMounted } from '../check'
import { backdrop } from './backdrop'
import { band, headAt, kidsFor, walkOn } from './band'

test('martini: every row fills the band exactly, at every width, height and step', { timeoutMs: 60_000 }, () => checkBand(band))

test('martini: the mod draws the scene with the same rows', { timeoutMs: 60_000 }, ($, on) => checkMounted($, on, 'martini', band))

test('martini: the backdrop is a small, safe SVG', () => checkBackdrop(backdrop))

const at = (hour: number) => ({ year: 2026, month: 11, day: 11, hour, minute: 0 })
const input = (tick: number, local: ReturnType<typeof at> | null, fill = 40, maxRows = 4) => ({ columns: 80, maxRows, tick, step: Math.floor(tick / 4), phase: 0, fill, local })
const text = (rows: ReturnType<typeof band>) => (rows ?? []).map(row => row.cells.map(cell => cell.ch).join('')).join('\n')
const count = (rows: ReturnType<typeof band>, ch: string) => text(rows).split(ch).length - 1
const kids = (rows: ReturnType<typeof band>) => count(rows, '🧒') + count(rows, '👧') + count(rows, '👦')

test('martini: in the evening St. Martin leads children with lanterns', () => {
  const rows = band(input(0, at(18)))

  expect(count(rows, '🏇')).toBe(1)
  expect(kids(rows)).toBe(kidsFor(40))
  expect(rows?.[2]?.cells.some(cell => ['●', '◓', '✶'].includes(cell.ch) && cell.bold === true)).toBe(true)
})

test('martini: the goose sits in a lit window on 11 Nov, at every height', () => {
  for (let maxRows = 2; maxRows <= 8; maxRows += 1) {
    const rows = band(input(0, at(12), 40, maxRows))
    const goose = rows?.flatMap(row => row.cells).find(cell => cell.ch === '🍗')

    expect(goose?.bg, `maxRows ${maxRows}`).toBe('#ffd36b')
  }
})

test('martini: outside the walk hours St. Martin rides alone', () => {
  for (const hour of [9, 14, 21, 23]) {
    const rows = band(input(10, at(hour)))

    expect(count(rows, '🏇')).toBe(1)
    expect(kids(rows)).toBe(0)
  }
  expect(walkOn(at(16))).toBe(true)
  expect(walkOn(at(20))).toBe(true)
})

test('martini: no clock reads as the evening walk', () => {
  expect(text(band(input(5, null)))).toBe(text(band(input(5, at(18)))))
})

test('martini: more children join the walk as the context fills', () => {
  expect(kidsFor(0)).toBe(3)
  expect(kidsFor(100)).toBe(8)
  expect(kids(band({ ...input(0, at(18), 100), columns: 130 }))).toBe(8)
})

test('martini: the walk moves along and loops', () => {
  const heads = Array.from({ length: 400 }, (_, tick) => headAt(80, tick, 3))

  expect(new Set(heads).size).toBeGreaterThan(80)
  expect(Math.min(...heads)).toBe(-2)
})

test('martini: the backdrop shows the walk in the evening and St. Martin alone otherwise', () => {
  const evening = backdrop({ fill: 40, local: at(18) })
  const morning = backdrop({ fill: 40, local: at(9) })

  expect(evening.split('class="sw"').length - 1).toBe(kidsFor(40))
  expect(morning).not.toContain('class="sw"')
  expect(morning).toContain('#b3262e')
  expect(backdrop({ fill: 40, local: null })).toBe(evening)
})

test('martini: the walk hides the goose window only for a short moment', () => {
  // A lantern passing in front of the window covers the goose. With the most
  // children that is at most 10 ticks (7.5 s) at a time, once per loop.
  const ticks = 600

  for (const columns of [80, 130]) {
    let hidden = 0
    let run = 0
    let longest = 0

    for (let tick = 0; tick < ticks; tick += 1) {
      if (count(band({ ...input(tick, at(18), 100), columns }), '🍗') === 0) {
        hidden += 1
        run += 1
        longest = Math.max(longest, run)
      } else {
        run = 0
      }
    }
    expect(longest, `columns ${columns}`).toBeLessThanOrEqual(10)
    expect(hidden, `columns ${columns}`).toBeLessThan(ticks * 0.2)
  }
})

test('martini: at rest the horse clears the goose house and the children clear the church door', () => {
  for (let fill = 0; fill <= 100; fill += 10) {
    const svg = backdrop({ fill, local: at(18) })
    const xs = [...svg.matchAll(/<g transform="translate\((-?[\d.]+) 846\)/g)].map(m => Number(m[1]))
    const horse = xs[0] ?? 0
    const last = Math.min(...xs.slice(1))

    expect(xs.length, `fill ${fill}`).toBe(1 + kidsFor(fill))
    expect(horse + 140, `fill ${fill}`).toBeLessThan(1180)
    expect(last - 20, `fill ${fill}`).toBeGreaterThan(338)
  }
})
