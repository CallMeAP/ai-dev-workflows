import { expect, test } from 'claude-code/testing'

import { checkBackdrop, checkBand, checkMounted } from '../check'
import { backdrop } from './backdrop'
import { band, games, isNight, ringing } from './band'
import type { BandInput, Cell, LocalTime } from '../types'

test('pausenhof: every row fills the band exactly, at every width, height and step', { timeoutMs: 60_000 }, () => checkBand(band))

test('pausenhof: the mod draws the scene with the same rows', { timeoutMs: 60_000 }, ($, on) => checkMounted($, on, 'pausenhof', band))

test('pausenhof: the backdrop is a small, safe SVG', () => checkBackdrop(backdrop))

// Scene tests: the games, the bell, day and night, small heights.

const at = (hour: number): LocalTime => ({ year: 2026, month: 12, day: 9, hour, minute: 30 })
const input = (more: Partial<BandInput> = {}): BandInput => ({
  columns: 80, maxRows: 5, tick: 4, step: 1, phase: 0, fill: 40, local: at(10), ...more,
})
const cells = (more: Partial<BandInput> = {}): Cell[][] => (band(input(more)) ?? []).map(row => row.cells)
const text = (more: Partial<BandInput> = {}): string => cells(more).map(row => row.map(c => c.ch).join('')).join('\n')
const kids = (more: Partial<BandInput> = {}): number => (text(more).match(/[👧👦🧒🏃]/gu) ?? []).length

test('pausenhof: in the break the kids play: rope, ball, tag and the chalk field', () => {
  const rows = cells({ columns: 130, maxRows: 7 })
  const all = rows.flat()
  expect(all.some(c => c.color === '#B5007C' && '╭╮╰╯─'.includes(c.ch))).toBe(true)
  expect(all.some(c => c.ch === '●' && c.color === '#ffffff')).toBe(true)
  expect(rows.at(-1)?.some(c => c.ch === '8')).toBe(true)
  expect(kids({ columns: 130, maxRows: 7 })).toBeGreaterThanOrEqual(6)
})

test('pausenhof: the games fit at every width and never overlap', () => {
  for (const columns of [24, 40, 80, 130, 160]) {
    const list = games(10, columns - 1, true)
    list.forEach((g, i) => {
      expect(g.x).toBeGreaterThanOrEqual(10)
      expect(g.x + g.width).toBeLessThanOrEqual(columns - 1)
      const next = list[i + 1]
      if (next !== undefined) {
        expect(next.x).toBeGreaterThanOrEqual(g.x + g.width + 3)
      }
    })
  }
  expect(games(10, 129, true).map(g => g.name)).toEqual(['hop', 'rope', 'ball'])
  expect(games(10, 129, false).map(g => g.name)).toEqual(['rope', 'ball'])
})

test('pausenhof: the rope swings and the ball moves with the tick', () => {
  const frames = new Set([0, 1, 2, 3].map(tick => text({ tick })))
  expect(frames.size).toBe(4)
})

test('pausenhof: the bell rings now and then, with notes', () => {
  expect(ringing(0)).toBe(true)
  expect(ringing(10)).toBe(false)
  expect(text({ tick: 1, maxRows: 7 })).toMatch(/[♪♫]/)
  expect(text({ tick: 10, maxRows: 7 })).not.toMatch(/[♪♫]/)
  expect(text({ tick: 10, maxRows: 7 })).toContain('🔔')
})

test('pausenhof: at night the yard is empty, the moon is up and the ball lies still', () => {
  expect(isNight(at(22))).toBe(true)
  expect(isNight(null)).toBe(false)
  const night = { local: at(22), maxRows: 7, columns: 130 }
  expect(kids(night)).toBe(0)
  expect(text(night)).toContain('🌙')
  expect(text(night)).not.toMatch(/[♪♫]/)
  expect(text({ ...night, tick: 5 })).toBe(text({ ...night, tick: 7 }))
  expect(text({ maxRows: 7 })).toContain('🌞')
})

test('pausenhof: more context, more chalk drawings', () => {
  const chalk = (fill: number): number => cells({ columns: 160, maxRows: 7, fill }).at(-1)?.filter(c => '☆♥○✿~'.includes(c.ch)).length ?? 0
  expect(chalk(100)).toBeGreaterThan(chalk(0) + 10)
})

test('pausenhof: one to three rows still show kids, the tree and the school', () => {
  for (const maxRows of [1, 2, 3]) {
    const t = text({ maxRows, columns: 40 })
    expect(cells({ maxRows, columns: 40 }).length).toBe(maxRows)
    expect(t).toContain('🌳')
    expect(t).toContain('🏫')
    expect(kids({ maxRows, columns: 40 })).toBeGreaterThan(0)
  }
  expect(band(input({ columns: 23 }))).toBeNull()
})

test('pausenhof: the big school has a sign, the ribbon and the bell', () => {
  const t = text({ maxRows: 7, columns: 80, tick: 10 })
  expect(t).toContain('SCHULE')
  expect(t).toContain('🔔')
  expect(cells({ maxRows: 7, columns: 80 }).flat().filter(c => c.ch === '●' && c.bg === '#f1e6cf').length).toBe(4)
})
