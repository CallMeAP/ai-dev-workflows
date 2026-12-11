import { expect, test } from 'claude-code/testing'

import { checkBackdrop, checkBand, checkMounted } from '../check'
import { backdrop } from './backdrop'
import { band, isOpen, kidsOut, krapfenLeft } from './band'
import type { BandInput, BandRow } from '../types'

test('fasching-krapfen: every row fills the band exactly, at every width, height and step', { timeoutMs: 60_000 }, () => checkBand(band))

test('fasching-krapfen: the mod draws the scene with the same rows', { timeoutMs: 60_000 }, ($, on) => checkMounted($, on, 'fasching-krapfen', band))

test('fasching-krapfen: the backdrop is a small, safe SVG', () => checkBackdrop(backdrop))

const input = (over: Partial<BandInput> = {}): BandInput => ({ columns: 80, maxRows: 5, tick: 0, step: 0, phase: 0, fill: 40, local: null, ...over })
const text = (rows: BandRow[] | null): string => (rows ?? []).map(row => row.cells.map(cell => cell.ch).join('')).join('\n')
const at = (hour: number) => ({ year: 2027, month: 2, day: 6, hour, minute: 0 })
const KIDS = ['🦸', '👸', '🤡', '🧚', '🧙', '🤠', '🦄']
const count = (rows: BandRow[] | null, ch: string): number => (rows ?? []).flatMap(row => row.cells).filter(cell => cell.ch === ch).length

test('fasching-krapfen: two rows show the awning and the trays of Krapfen with a mask', () => {
  const rows = band(input({ maxRows: 2 }))

  expect(rows?.map(row => row.key)).toEqual(['krapfen-awning-0', 'krapfen-shelf-1'])
  expect(text(rows)).toContain('🍩')
  expect(text(rows)).toContain('🎭')
})

test('fasching-krapfen: the sign, the garland and the door sign show when there is room', () => {
  const all = text(band(input({ maxRows: 8 })))

  expect(all).toContain('Bäckerei')
  expect(all).toContain('◥◤')
  expect(all).toContain('OFFEN')
})

test('fasching-krapfen: kids in costumes walk past by day', () => {
  const street = (tick: number): string => text(band(input({ tick, local: at(11) }))?.slice(-1) ?? null)

  expect(KIDS.some(kid => street(0).includes(kid))).toBe(true)
  expect(street(0)).not.toBe(street(4))
})

test('fasching-krapfen: the trays empty over the day', () => {
  expect(krapfenLeft(null)).toBe(1)
  expect(Math.round(krapfenLeft(at(18)) * 100)).toBe(40)
  const wide = (hour: number) => count(band(input({ columns: 160, local: at(hour) })), '🍩')

  expect(wide(7)).toBeGreaterThan(wide(17))
})

test('fasching-krapfen: closed at night: ZU on the door and nobody about', () => {
  expect(isOpen(at(22))).toBe(false)
  expect(isOpen(at(6))).toBe(true)
  expect(kidsOut(at(7))).toBe(false)
  expect(text(band(input({ local: at(22) })))).toContain('ZU')
  for (const hour of [7, 22]) {
    const street = text(band(input({ columns: 160, local: at(hour) }))?.slice(-1) ?? null)

    for (const glyph of [...KIDS, '🎈']) {
      expect(street).not.toContain(glyph)
    }
  }
})

test('fasching-krapfen: one row shows the trays and the door sign', () => {
  const rows = band(input({ maxRows: 1 }))

  expect(rows?.map(row => row.key)).toEqual(['krapfen-shelf-0'])
  expect(text(rows)).toContain('OFFEN')
})

test('fasching-krapfen: with two rows the kids never cover the door sign', () => {
  for (const columns of [60, 80, 130]) {
    for (let tick = 0; tick < 400; tick += 1) {
      expect(text(band(input({ columns, maxRows: 2, tick, local: at(11) })))).toContain('OFFEN')
    }
  }
})

test('fasching-krapfen: pennants are never cut at a pane edge', () => {
  const garland = text(band(input({ columns: 60, maxRows: 8 }))?.filter(row => row.key.includes('garland')) ?? null)

  expect(garland).not.toMatch(/◥(?!◤)/)
  expect(garland).not.toMatch(/(?<!◥)◤/)
})

test('fasching-krapfen: confetti on the pavement grows with the context', () => {
  const street = (fill: number): number => (band(input({ fill, local: at(22) }))?.slice(-1)[0]?.cells ?? []).filter(cell => cell.ch === '•' || cell.ch === '·').length

  expect(street(90)).toBeGreaterThan(street(5))
})

test('fasching-krapfen: the backdrop shows kids by day, none at night, and stays the same for the same input', () => {
  const day = backdrop({ fill: 40, local: at(11) })

  expect(day).toContain('href="#k1"')
  expect(day).toContain('OFFEN')
  expect(backdrop({ fill: 40, local: at(22) })).not.toContain('href="#k1"')
  expect(backdrop({ fill: 40, local: at(11) })).toBe(day)
})
