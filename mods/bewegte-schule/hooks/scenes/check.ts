// Shared checks for every scene's band.test.tsx. Shared by all scenes: do not change.
// Modelled on seasons' check.ts, without its weather and sky layers.
import { expect } from 'claude-code/testing'
import type { TestBody } from 'claude-code/testing'

import { STEP_TICKS, viennaTime } from '../time'
import { isWide } from './cells'
import type { Backdrop, Band, BandInput, LocalTime } from './types'

const WIDTHS = [24, 40, 80, 130, 160]
// The first 48 ticks one by one, then a few far ones for slow cycles.
const TICKS = [...Array.from({ length: 48 }, (_, i) => i), 97, 160, 333, 480, 1000, 4321, 99_999]
// Times worth a look: none (tests), early morning, a school morning, noon, evening, midnight.
const TIMES: (LocalTime | null)[] = [
  null,
  { year: 2026, month: 12, day: 9, hour: 6, minute: 45 },
  { year: 2026, month: 12, day: 9, hour: 10, minute: 0 },
  { year: 2027, month: 6, day: 15, hour: 12, minute: 0 },
  { year: 2026, month: 12, day: 11, hour: 23, minute: 59 },
  { year: 2027, month: 1, day: 1, hour: 0, minute: 10 },
]

// How many terminal cells a row's text takes.
const widthOf = (text: string): number => Array.from(text).reduce((sum, ch) => sum + (isWide(ch) ? 2 : 1), 0)

const inputAt = (columns: number, maxRows: number, tick: number, i: number): BandInput => ({
  columns,
  maxRows,
  tick,
  step: Math.floor(tick / STEP_TICKS),
  phase: tick % 7,
  fill: (tick * 7) % 101,
  local: TIMES[i % TIMES.length] ?? null,
})

// Under 24 columns a band may give null. From 24 columns: 1 to maxRows rows,
// unique keys, every row exactly `columns` cells; a wide glyph (cells.isWide)
// is followed by '' and '' only follows one; every cell is one code point and
// has a background (or is a full block). The same input draws the same band.
export const checkBand = (band: Band): void => {
  const problems: string[] = []
  const fail = (where: string, what: string) => problems.length < 20 && problems.push(`${where}: ${what}`)
  let i = 0

  for (const columns of [8, 23]) {
    const rows = band(inputAt(columns, 4, 0, 0))

    if (rows !== null && rows.some(row => row.cells.length !== columns)) {
      fail(`columns ${columns}`, 'a narrow band must be null or exactly that wide')
    }
  }

  for (const columns of WIDTHS) {
    for (let maxRows = 1; maxRows <= 10; maxRows += 1) {
      for (const tick of TICKS) {
        if (problems.length >= 20) {
          break
        }
        const where = `columns ${columns}, maxRows ${maxRows}, tick ${tick}`
        const rows = band(inputAt(columns, maxRows, tick, i))

        i += 1
        if (rows === null || rows.length < 1 || rows.length > maxRows) {
          fail(where, `${rows?.length ?? 'null'} rows, want 1 to ${maxRows}`)
          continue
        }
        if (new Set(rows.map(row => row.key)).size !== rows.length) {
          fail(where, 'row keys are not unique')
        }

        for (const row of rows) {
          const at = `${where}, row ${row.key}`

          if (row.cells.length !== columns) {
            fail(at, `${row.cells.length} cells, want ${columns}`)
          }
          row.cells.forEach((cell, x) => {
            const here = `${at}, cell ${x} ${JSON.stringify(cell.ch)}`

            if (Array.from(cell.ch).length > 1) {
              fail(here, 'more than one code point')
            }
            if (isWide(cell.ch) && row.cells[x + 1]?.ch !== '') {
              fail(here, "a wide glyph is not followed by ''")
            }
            if (cell.ch === '' && !isWide(row.cells[x - 1]?.ch ?? ' ')) {
              fail(here, "'' does not follow a wide glyph")
            }
            if (cell.ch !== '█' && cell.bg === undefined) {
              fail(here, 'no background')
            }
          })
          if (widthOf(row.cells.map(cell => cell.ch).join('')) !== columns) {
            fail(at, 'the text is not the band width')
          }
        }
      }
    }
  }
  expect(problems).toEqual([])

  const input = inputAt(80, 6, 123, 3)
  expect(JSON.stringify(band(input))).toBe(JSON.stringify(band(input)))
}

// A row's whole text, read through the runs it is drawn in.
const textOf = (node: unknown): string => {
  if (typeof node === 'string') {
    return node
  }
  if (Array.isArray(node)) {
    return node.map(textOf).join('')
  }
  if (node !== null && typeof node === 'object') {
    const element = node as { children?: unknown; props?: { children?: unknown } }

    return textOf(element.children ?? element.props?.children)
  }

  return ''
}

type Test$ = Parameters<TestBody>[0]
type TestOn = Parameters<TestBody>[1]

// Wed 9 Dec 2026, 10:00 in Vienna.
const NOW = Date.UTC(2026, 11, 9, 9)

// The mod, holding the claim and showing this scene, draws each row of the
// band as the scene gave it, at the band width (at most 160).
export const checkMounted = async ($: Test$, on: TestOn, id: string, band: Band): Promise<void> => {
  let tick = 0
  on('state.get', (_, e) => ({
    value: {
      value: e.key === 'claim' ? 'bewegte-schule' : e.key === 'shown' ? id : e.key === 'tick' ? tick : e.key === 'percent' ? 40 : 0,
      version: 1,
    },
  }))
  on('clock.now', () => ({ value: NOW }))

  for (const bodyColumns of [40, 80, 130, 200]) {
    for (const maxRows of [2, 5, 10]) {
      for (tick of [0, 37]) {
        const columns = Math.min(bodyColumns, 160)
        const rows = band({ columns, maxRows, tick, step: Math.floor(tick / STEP_TICKS), phase: 0, fill: 40, local: viennaTime(NOW) }) ?? []
        const ui = await $.ui.mount({
          plugin: 'bewegte-schule',
          component: 'AbovePrompt',
          surface: 'terminal',
          props: { hasSurvey: false, isCollapsed: false, isWorking: false, maxRows, bodyColumns, scroll: { offset: 0, bodyRows: maxRows }, view: {} },
        })

        for (const row of rows) {
          const drawn = await ui.find({ key: row.key })
          const where = `columns ${bodyColumns}, maxRows ${maxRows}, tick ${tick}, row ${row.key}`

          expect(drawn, where).toBeDefined()
          expect(widthOf(textOf(drawn?.children)), where).toBe(columns)
          expect(textOf(drawn?.children), where).toBe(row.cells.map(cell => cell.ch).join(''))
        }
        await ui.unmount()
      }
    }
  }
}

// The backdrop: one SVG with viewBox 0 0 1600 900, under 60 KB, nothing the
// engine refuses (no &, outside links, <image>, data: or scripts), a still look
// under reduced motion, and the same string for the same input.
export const checkBackdrop = (backdrop: Backdrop, maxBytes = 60 * 1024): void => {
  for (const fill of [0, 50, 100]) {
    for (const local of TIMES) {
      const svg = backdrop({ fill, local })
      const where = `fill ${fill}, ${JSON.stringify(local)}`

      expect(svg.startsWith('<svg'), where).toBe(true)
      expect(svg, where).toContain('viewBox="0 0 1600 900"')
      expect(svg.length, where).toBeLessThan(maxBytes)
      expect(svg, where).not.toMatch(/&|href="(?!#)|<image|data:|foreignObject|<script/)
      if (svg.includes('@keyframes')) {
        expect(svg, `${where}: a still look under reduced motion`).toContain('prefers-reduced-motion')
      }
      expect(backdrop({ fill, local }), where).toBe(svg)
    }
  }
}
