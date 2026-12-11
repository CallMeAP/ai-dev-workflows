import { expect, test } from 'claude-code/testing'

import { checkBackdrop, checkBand, checkMounted } from '../check'
import { backdrop } from './backdrop'
import { band } from './band'
import type { BandInput, BandRow } from '../types'

test('golden-forest: every row fills the band exactly, at every width, height and step', { timeoutMs: 60_000 }, () => checkBand(band))

test('golden-forest: the mod draws the scene with the same rows', { timeoutMs: 60_000 }, ($, on) => checkMounted($, on, 'golden-forest', band))

test('golden-forest: the backdrop is a small, safe SVG', () => checkBackdrop(backdrop))

const at = (over: Partial<BandInput> = {}): BandInput => ({ columns: 80, maxRows: 5, tick: 6, step: 1, phase: 0, fill: 40, local: null, ...over })
const all = (rows: BandRow[] | null): string => (rows ?? []).map(r => r.cells.map(c => c.ch).join('')).join('\n')
const DAY = { year: 2027, month: 9, day: 20, hour: 14, minute: 0 }
const EVENING = { year: 2027, month: 10, day: 5, hour: 18, minute: 30 }
const NIGHT = { year: 2027, month: 10, day: 12, hour: 23, minute: 0 }

test('golden-forest: autumn rows stay exact at every width, height and time of day', () => {
  // Collected and checked once at the end: one expect per row made this test slow.
  const problems: string[] = []

  for (const local of [DAY, EVENING, NIGHT]) {
    for (const columns of [24, 40, 80, 160]) {
      for (let maxRows = 1; maxRows <= 10; maxRows += 1) {
        for (const tick of [0, 5, 13, 50, 777]) {
          const rows = band(at({ columns, maxRows, tick, step: Math.floor(tick / 4), fill: tick % 101, local })) ?? []
          const where = `${local.hour}h ${columns}x${maxRows} tick ${tick}`

          if (rows.length < 1 || rows.length > maxRows) {
            problems.push(`${where}: ${rows.length} rows`)
          }
          if (new Set(rows.map(r => r.key)).size !== rows.length) {
            problems.push(`${where}: a key twice`)
          }
          for (const row of rows) {
            if (row.cells.length !== columns) {
              problems.push(`${where} ${row.key}: ${row.cells.length} cells`)
            }
            if (!row.cells.every(c => c.bg !== undefined)) {
              problems.push(`${where} ${row.key}: a cell without bg`)
            }
          }
        }
      }
    }
  }
  expect(problems).toEqual([])
})

test('golden-forest: two rows show crowns, the path, a deer, a mushroom and the walker', () => {
  const rows = band(at({ maxRows: 2, local: DAY }))
  const text = all(rows)

  expect(rows?.length).toBe(2)
  expect(rows?.[0]?.cells.some(c => c.bg === '#e3b23c' || c.bg === '#c8452c' || c.bg === '#e07a22')).toBe(true)
  expect(text).toContain('🦌')
  expect(text).toContain('🍄')
  expect(text).toContain('🚶')
})

test('golden-forest: at night the owl and the moon come out; walker and deer are gone', () => {
  const text = all(band(at({ maxRows: 6, local: NIGHT })))

  expect(text).toContain('🦉')
  expect(text).toContain('🌙')
  expect(text).not.toContain('🚶')
  expect(text).not.toContain('🦌')
})

test('golden-forest: a 3-row night band keeps the owl and stays exact', () => {
  const rows = band(at({ maxRows: 3, local: NIGHT })) ?? []

  expect(rows.length).toBe(3)
  expect(all(rows)).toContain('🦉')
  expect(rows.every(r => r.cells.length === 80)).toBe(true)
})

test('golden-forest: mushrooms and the deer never cover a trunk', () => {
  for (const columns of [40, 60, 80, 130, 160]) {
    for (let maxRows = 2; maxRows <= 8; maxRows += 1) {
      for (let step = 0; step < 30; step += 5) {
        const rows = band(at({ columns, maxRows, step, tick: step * 4, local: DAY })) ?? []
        const bare = band(at({ columns, maxRows, step, tick: step * 4, local: NIGHT })) ?? []
        // Trunk cells at night (no deer, no walker) mark where trunks are; by day the same
        // cells hold no mushroom or deer.
        const last = rows.length - 1
        for (const r of [last, last - 1]) {
          const day = rows[r]?.cells ?? []
          const night = bare[r]?.cells ?? []
          night.forEach((c, x) => {
            if (c.ch === '█' || c.ch === '▀') {
              // A wide glyph covers its own cell and the next one.
              const covered = ['🍄', '🦌'].includes(day[x]?.ch ?? '') || ['🍄', '🦌'].includes(day[x - 1]?.ch ?? '')
              expect(covered).toBe(false)
            }
          })
        }
      }
    }
  }
})

test('golden-forest: the backdrop drops the deer at night, as the band does', () => {
  expect(backdrop({ fill: 40, local: NIGHT })).not.toContain('class="tail"')
})

test('golden-forest: the walker moves along the path, one cell every two redraws', () => {
  const where = (tick: number) => band(at({ tick, local: DAY }))?.at(-1)?.cells.findIndex(c => c.ch === '🚶')

  expect(where(7)).toBe(where(6))
  expect(where(8)).toBe((where(6) ?? 0) - 1)
})

test('golden-forest: leaves fall through the shade under the trees', () => {
  const seen = Array.from({ length: 30 }, (_, tick) => all(band(at({ tick, maxRows: 6, local: DAY })))).join('')

  expect(seen).toMatch(/[🍂🍁]/u)
})

test('golden-forest: more leaves pile up on the path as the context fills', () => {
  const leaves = (fill: number) => band(at({ columns: 160, fill, local: DAY }))?.at(-1)?.cells.filter(c => c.ch !== ' ' && c.ch !== '').length ?? 0

  expect(leaves(100)).toBeGreaterThan(leaves(0) + 30)
})

test('golden-forest: the backdrop has the deer, mushrooms and falling leaves; an owl at night; more leaves with more fill', () => {
  const day = backdrop({ fill: 40, local: DAY })
  const night = backdrop({ fill: 40, local: NIGHT })

  expect(day).toContain('class="tail"')
  expect(day).toContain('class="fall"')
  expect(day).toContain('#d7263d')
  expect(day).not.toContain('class="owl"')
  expect(night).toContain('class="owl"')
  expect(backdrop({ fill: 100, local: DAY }).split('href="#lf"').length).toBeGreaterThan(day.split('href="#lf"').length)
})
