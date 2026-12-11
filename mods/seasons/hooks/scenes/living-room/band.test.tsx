import { expect, test } from 'claude-code/testing'

import { checkBackdrop, checkBand, checkMounted } from '../check'
import { backdrop } from './backdrop'
import { band } from './band'
import type { BandInput, LocalTime } from '../types'
import { visitAt } from './visit'

test('living-room: every row fills the band exactly, at every width, height and step', { timeoutMs: 60_000 }, () => checkBand(band))

test('living-room: the mod draws the scene with the same rows', { timeoutMs: 60_000 }, ($, on) => checkMounted($, on, 'living-room', band))

test('living-room: the backdrop is a small, safe SVG', () => checkBackdrop(backdrop))

// Scene tests: Santa's night, the fire and the snow on the sill.

const at = (hour: number, minute = 0): LocalTime => ({ year: 2026, month: 12, day: 24, hour, minute })
const input = (local: LocalTime | null, more: Partial<BandInput> = {}): BandInput => ({
  columns: 100, maxRows: 5, tick: 3, step: 0, phase: 0, fill: 40, local, ...more,
})
const text = (local: LocalTime | null, more: Partial<BandInput> = {}): string =>
  (band(input(local, more)) ?? []).map(row => row.cells.map(cell => cell.ch).join('')).join('\n')
const count = (s: string, glyph: string): number => s.split(glyph).length - 1

test('living-room: the evening plate is full, Santa eats it from 23:40, the plate stays empty', () => {
  expect(count(text(at(20)), '🍪')).toBe(3)
  expect(count(text(null), '🍪')).toBe(3)
  expect(count(text(at(0, 20)), '🍪')).toBe(1)
  expect(count(text(at(6)), '🍪')).toBe(0)
  expect(visitAt(at(20)).milk).toBe(3)
  expect(visitAt(at(0, 20)).milk).toBe(1)
  expect(visitAt(at(6)).milk).toBe(0)
  expect(count(text(at(15)), '🍪')).toBe(0)
})

test('living-room: Santa is there from 23:00 to 05:00, presents come after', () => {
  expect(count(text(at(20)), '🎅')).toBe(0)
  for (const [h, m] of [[23, 10], [0, 20], [2, 0], [4, 0]] as const) {
    expect(count(text(at(h, m)), '🎅')).toBe(1)
  }
  expect(count(text(at(6)), '🎅')).toBe(0)
  expect(count(text(at(20)), '🎁')).toBe(0)
  expect(count(text(at(6)), '🎁')).toBe(4)
  expect(count(text(at(6)), '▖') + count(text(at(6)), '▗')).toBeGreaterThan(3)
})

test('living-room: Santa, the gifts and the tree all show, at every width and height', { timeoutMs: 60_000 }, () => {
  for (let columns = 24; columns <= 160; columns += 1) {
    for (let maxRows = 1; maxRows <= 8; maxRows += 1) {
      for (const [h, m] of [[23, 10], [0, 20], [2, 0], [3, 30], [4, 0], [4, 50], [6, 0]] as const) {
        const s = text(at(h, m), { columns, maxRows })
        const where = `${columns}x${maxRows} ${h}:${m}`

        expect([where, count(s, '🎁')]).toEqual([where, visitAt(at(h, m)).gifts])
        expect([where, count(s, '🎅')]).toEqual([where, h >= 5 && h < 23 ? 0 : 1])
        if (maxRows >= 2) {
          expect([where, count(s, '⭐') + count(s, '🎄')]).toEqual([where, 1])
        }
      }
    }
  }
})

test('living-room: the fire burns in the evening and is embers late at night', () => {
  expect(count(text(at(20)), '🔥')).toBe(1)
  expect(count(text(at(2)), '🔥')).toBe(0)
  expect(count(text(at(20), { maxRows: 2 }), '🔥')).toBe(1)
})

test('living-room: the fire changes only every 3 s, not every tick', () => {
  // The two bottom rows hold the fire; the window's snow above them may move.
  const fire = (tick: number) => text(at(20), { tick, step: 1 }).split('\n').slice(-2).join('\n')

  expect(fire(4)).toBe(fire(7))
})

test('living-room: more context, more snow on the sill', () => {
  const snow = (fill: number) => (band(input(null, { fill })) ?? []).flatMap(row => row.cells).filter(cell => cell.color === '#e6eef5' && '▁▂▃▄▅▆▇█'.includes(cell.ch)).length

  expect(snow(0)).toBe(0)
  expect(snow(90)).toBeGreaterThan(snow(30))
})

test('living-room: the desktop follows the night: snow pile, presents, Santa', () => {
  expect(backdrop({ fill: 0, local: null })).not.toContain('<path d="M96 512')
  expect(backdrop({ fill: 80, local: null })).toContain('<path d="M96 512')
  expect(backdrop({ fill: 40, local: at(20) })).not.toContain('translate(')
  expect(backdrop({ fill: 40, local: at(0, 20) })).toContain('translate(')
  expect(count(backdrop({ fill: 40, local: at(6) }), 'rx="3" fill=')).toBe(4)
  expect(count(backdrop({ fill: 40, local: at(20) }), 'rx="3" fill=')).toBe(0)
})
