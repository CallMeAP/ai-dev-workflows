import { expect, test } from 'claude-code/testing'

import { checkBackdrop, checkBand, checkMounted } from '../check'
import type { BandInput, BandRow } from '../types'
import { alt, backdrop } from './backdrop'
import { band } from './band'

test('workshop: every row fills the band exactly, at every width, height and step', { timeoutMs: 60_000 }, () => checkBand(band))

test('workshop: the mod draws the scene with the same rows', { timeoutMs: 60_000 }, ($, on) => checkMounted($, on, 'workshop', band))

test('workshop: the backdrop is a small, safe SVG', () => checkBackdrop(backdrop))

const at = (input: Partial<BandInput> = {}): BandInput => ({ columns: 80, maxRows: 5, tick: 0, step: 0, phase: 0, fill: 40, local: null, ...input })
const text = (rows: BandRow[] | null, key: string): string =>
  (rows ?? []).find(row => row.key === `workshop-${key}`)?.cells.map(cell => cell.ch).join('') ?? ''
const count = (line: string, ch: string): number => line.split(ch).length - 1

test('workshop: two rows show Santa, the elves, the reindeer and the belt', () => {
  const rows = band(at({ maxRows: 2 }))

  expect(rows?.map(row => row.key)).toEqual(['workshop-bench', 'workshop-belt'])
  expect(text(rows, 'bench')).toContain('🎅')
  expect(text(rows, 'bench')).toContain('🧝')
  expect(text(rows, 'bench')).toContain('🦌')
})

test('workshop: more rows add the garland, wall, title and floor', () => {
  expect(band(at({ maxRows: 10 }))?.map(row => row.key)).toEqual([
    'workshop-lights',
    'workshop-sign',
    'workshop-wall',
    'workshop-bench',
    'workshop-belt',
    'workshop-floor',
  ])
  expect(text(band(at({ maxRows: 6, columns: 130 })), 'sign')).toContain("SANTA'S WORKSHOP")
})

test('workshop: toys move along the belt and are presents after the wrapping elf', () => {
  expect(text(band(at({ tick: 1 })), 'belt')).not.toBe(text(band(at({ tick: 0 })), 'belt'))
  expect([0, 1, 2, 3, 4, 5, 6, 7, 8].some(tick => text(band(at({ fill: 0, tick })), 'belt').includes('🎁'))).toBe(true)
})

test('workshop: Santa ticks off each name in turn', () => {
  expect(text(band(at({ tick: 0 })), 'bench')).toContain('Anna ?')
  expect(text(band(at({ tick: 2 })), 'bench')).toContain('Anna ✓')
  expect(text(band(at({ step: 1, tick: 2 })), 'bench')).toContain('Ben ✓')
})

test('workshop: snow on the sill and the pile of presents grow with the fill', () => {
  expect(count(text(band(at({ fill: 100 })), 'wall'), '▄')).toBeGreaterThan(count(text(band(at({ fill: 0 })), 'wall'), '▄'))
  expect(count(text(band(at({ fill: 100 })), 'floor'), '🎁')).toBeGreaterThan(count(text(band(at({ fill: 0 })), 'floor'), '🎁'))
  expect(backdrop({ fill: 100, local: null })).not.toBe(backdrop({ fill: 0, local: null }))
})

test('workshop: the backdrop has a description', () => {
  expect(alt.length).toBeGreaterThan(20)
})

// Column of the first cell holding ch, counted in cells.
const column = (rows: BandRow[] | null, key: string, pick: (ch: string) => boolean): number =>
  (rows ?? []).find(row => row.key === `workshop-${key}`)?.cells.findIndex(cell => pick(cell.ch)) ?? -1
const isToy = (ch: string): boolean => ch.length > 1

test('workshop: the belt and its toys move right together', () => {
  const toy0 = column(band(at({ tick: 0, fill: 0 })), 'belt', isToy)
  const dot0 = column(band(at({ tick: 0, fill: 0 })), 'belt', ch => ch === '·')

  expect(column(band(at({ tick: 1, fill: 0 })), 'belt', isToy)).toBe(toy0 + 1)
  expect(column(band(at({ tick: 1, fill: 0 })), 'belt', ch => ch === '·')).toBe(dot0 + 1)
})

test('workshop: no toy on the belt runs onto another', () => {
  for (const columns of [80, 104, 113, 122, 131, 140, 149, 158]) {
    const counts = Array.from({ length: 12 }, (_, tick) => {
      const cells = band(at({ columns, tick, fill: 0, maxRows: 2 }))?.[1]?.cells ?? []

      return cells.filter(cell => isToy(cell.ch)).length
    })

    // A toy hides only in the belt's last cell, so the count drops by one at most.
    expect(Math.min(...counts), `${columns} columns`).toBeGreaterThanOrEqual(Math.max(...counts) - 1)
  }
})

test('workshop: the floor elf carries his present up to the pile', () => {
  for (const fill of [0, 100]) {
    const rows = Array.from({ length: 30 }, (_, tick) => band(at({ tick, fill })))
    const near = rows.some(rows => {
      const line = (rows ?? []).find(row => row.key === 'workshop-floor')?.cells ?? []
      const elf = line.findIndex(cell => cell.ch === '🧝')
      const pile = line.findIndex((cell, x) => x > elf + 3 && cell.ch === '🎁')

      return elf >= 0 && (pile < 0 ? elf + 3 >= 80 - 12 - 2 : pile - (elf + 3) <= 2)
    })

    expect(near, `fill ${fill}`).toBe(true)
  }
})

test('workshop: Santa is there on a narrow band too', () => {
  expect(text(band(at({ columns: 24, maxRows: 4 })), 'bench')).toContain('🎅')
})
