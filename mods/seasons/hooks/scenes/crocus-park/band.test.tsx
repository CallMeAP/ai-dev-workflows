import { expect, test } from 'claude-code/testing'

import { checkBackdrop, checkBand, checkMounted } from '../check'
import { backdrop } from './backdrop'
import { band, CROCUS, lightOf } from './band'
import { isWide } from '../cells'
import type { BandInput, BandRow } from '../types'

test('crocus-park: every row fills the band exactly, at every width, height and step', { timeoutMs: 60_000 }, () => checkBand(band))

test('crocus-park: the mod draws the scene with the same rows', { timeoutMs: 60_000 }, ($, on) => checkMounted($, on, 'crocus-park', band))

test('crocus-park: the backdrop is a small, safe SVG', () => checkBackdrop(backdrop))

const MORNING = { year: 2027, month: 3, day: 20, hour: 8, minute: 0 }
const DAY = { year: 2027, month: 3, day: 20, hour: 14, minute: 0 }
const NIGHT = { year: 2027, month: 3, day: 20, hour: 22, minute: 0 }
const at = (over: Partial<BandInput> = {}): BandInput => ({ columns: 80, maxRows: 8, tick: 40, step: 10, phase: 0, fill: 40, local: MORNING, ...over })
const text = (rows: BandRow[] | null): string => (rows ?? []).map(r => r.cells.map(c => c.ch).join('')).join('\n')
const open = (rows: BandRow[] | null): number => (rows ?? []).flatMap(r => r.cells).filter(c => c.ch === 'Y' && (CROCUS as readonly string[]).includes(c.color ?? '')).length

test('crocus-park: no clock means morning; night is 20:00 to 05:59', () => {
  expect(lightOf(null)).toBe('morning')
  expect(lightOf(MORNING)).toBe('morning')
  expect(lightOf(DAY)).toBe('day')
  expect(lightOf(NIGHT)).toBe('night')
  expect(lightOf({ ...NIGHT, hour: 5 })).toBe('night')
})

test('crocus-park: two rows show sky and lawn; one row keeps the lawn', () => {
  expect(band(at({ maxRows: 2 }))?.map(r => r.key)).toEqual(['sky', 'lawn'])
  expect(band(at({ maxRows: 1 }))?.map(r => r.key)).toEqual(['lawn'])
})

test('crocus-park: in the morning crocuses are open, birds fly home and someone feeds a sparrow', () => {
  const rows = band(at())

  expect(open(rows)).toBeGreaterThan(5)
  expect(text(rows)).toMatch(/[v⌒]/)
  expect(text(rows)).toContain('🧓')
  expect(rows?.flatMap(r => r.cells).some(c => c.ch === '•' && c.color === '#8a6a48')).toBe(true)
  expect(text(rows)).toContain('●')
  expect(text(rows)).not.toContain('🌙')
})

test('crocus-park: at night the crocuses close, the moon is out and a hedgehog walks', () => {
  const rows = band(at({ local: NIGHT, tick: 90 }))

  expect(open(rows)).toBe(0)
  expect(text(rows)).toContain('◓')
  expect(text(rows)).toContain('🌙')
  expect(text(rows)).toContain('🦔')
  expect(text(rows)).not.toContain('🧓')
})

test('crocus-park: more crocuses open as the context fills', () => {
  expect(open(band(at({ fill: 95 })))).toBeGreaterThan(open(band(at({ fill: 0 }))))
})

test('crocus-park: hour sweep on top of checkBand: rows fill the band exactly at every hour', { timeoutMs: 60_000 }, () => {
  const bad: string[] = []

  for (const hour of [0, 6, 8, 11, 14, 19, 20, 23]) {
    for (const columns of [24, 33, 80, 131, 160]) {
      for (let maxRows = 1; maxRows <= 10; maxRows += 1) {
        for (const tick of [0, 1, 7, 55, 999]) {
          const where = `${hour}h ${columns}x${maxRows} tick ${tick}`
          const rows = band(at({ columns, maxRows, tick, step: Math.floor(tick / 4), local: { ...MORNING, hour } })) ?? []

          if (rows.length < 1 || rows.length > maxRows) {
            bad.push(`${where}: ${rows.length} rows`)
          }
          for (const row of rows) {
            const ok = row.cells.length === columns && row.cells.every((c, i) => (c.ch === '█' || c.bg !== undefined) && (c.ch !== '' || isWide(row.cells[i - 1]?.ch ?? '')))
            if (!ok) {
              bad.push(`${where}: row ${row.key}`)
            }
          }
        }
      }
    }
  }
  expect(bad).toEqual([])
})

test('crocus-park: more crocuses bloom on the desktop as the context fills; night has no birds', () => {
  const count = (fill: number) => (backdrop({ fill, local: MORNING }).match(/<use href="#c/g) ?? []).length

  expect(count(90)).toBeGreaterThan(count(10))
  expect(backdrop({ fill: 40, local: NIGHT })).not.toContain('class="f1"')
})

test('crocus-park: with 2 rows the sun or moon always shows', () => {
  const bad: string[] = []

  for (const [local, mark] of [[MORNING, '●'], [DAY, '🌞'], [NIGHT, '🌙']] as const) {
    for (const columns of [24, 40, 60, 80, 130]) {
      for (let tick = 0; tick < 200; tick += 1) {
        const sky = band(at({ columns, maxRows: 2, tick, step: Math.floor(tick / 4), local }))?.[0]

        if (!sky?.cells.some(c => c.ch === mark && (mark !== '●' || c.color === '#ffd9a0'))) {
          bad.push(`${mark} ${columns} tick ${tick}`)
        }
      }
    }
  }
  expect(bad).toEqual([])
})

test('crocus-park: no trunk or lamp post stands where the person and the sparrow sit', () => {
  for (const columns of [24, 40, 60, 80, 100, 130, 160]) {
    const lawn = band(at({ columns, maxRows: 3, local: DAY }))?.find(r => r.key === 'lawn')?.cells ?? []
    const bench = Math.floor(columns * 0.58)

    expect(lawn.slice(Math.max(0, bench - 3), bench + 14).some(c => c.ch === '█' || c.ch === '│')).toBe(false)
  }
})

test('crocus-park: the walker, dog and hedgehog go right to left', () => {
  const where = (rows: BandRow[] | null, ch: string): number => (rows ?? []).flatMap(r => [r.cells.findIndex(c => c.ch === ch)]).find(x => x >= 0) ?? -1

  expect(where(band(at({ local: DAY, tick: 30 })), '🚶')).toBeGreaterThan(where(band(at({ local: DAY, tick: 60 })), '🚶'))
  expect(where(band(at({ local: DAY, tick: 30 })), '🐕')).toBeLessThan(where(band(at({ local: DAY, tick: 30 })), '🚶'))
  expect(where(band(at({ local: NIGHT, tick: 40 })), '🦔')).toBeGreaterThan(where(band(at({ local: NIGHT, tick: 80 })), '🦔'))
})

test('crocus-park: on the desktop no crocus grows on the path, and reduced motion keeps the birds in view', () => {
  const svg = backdrop({ fill: 95, local: MORNING })
  const spots = [...svg.matchAll(/<use href="#c\d" transform="translate\((\d+) (\d+)\)/g)].map(m => [Number(m[1]), Number(m[2])] as const)

  expect(spots.length).toBeGreaterThan(40)
  for (const [x, y] of spots) {
    expect(x >= 160 && y > 770 + 10).toBe(true)
  }
  expect(svg).toMatch(/prefers-reduced-motion[^@]*\.f1\{transform:translate/)
})
