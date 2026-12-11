// Shared checks for every scene's band.test.tsx. Shared by all scenes: do not change.
import { expect } from 'claude-code/testing'
import type { TestBody } from 'claude-code/testing'

import { fxOf, weatherBand } from '../fx'
import { parseQuiet, quietBand, sceneClock, skyBand, skyTimeAt } from '../skytime'
import { isWide } from './cells'
import type { Backdrop, Band, BandInput, LocalTime } from './types'

const WIDTHS = [40, 80, 130, 200]
// The first 48 ticks one by one, then a few far ones for slow cycles.
const TICKS = [...Array.from({ length: 48 }, (_, i) => i), 97, 160, 333, 480, 1000, 4321, 99_999]
// Times of day worth a look: none (tests), midnight, Santa's night, New Year's Eve, midday.
const TIMES: (LocalTime | null)[] = [
  null,
  { year: 2026, month: 12, day: 24, hour: 0, minute: 0 },
  { year: 2026, month: 12, day: 24, hour: 23, minute: 30 },
  { year: 2026, month: 12, day: 31, hour: 23, minute: 55 },
  { year: 2027, month: 1, day: 1, hour: 0, minute: 10 },
  { year: 2027, month: 1, day: 15, hour: 12, minute: 0 },
]

// How many terminal cells a row's text takes.
const widthOf = (text: string): number => Array.from(text).reduce((sum, ch) => sum + (isWide(ch) ? 2 : 1), 0)

const inputAt = (columns: number, maxRows: number, tick: number, i: number): BandInput => ({
  columns,
  maxRows,
  tick,
  step: Math.floor(tick / 4),
  phase: tick % 7,
  fill: (tick * 7) % 101,
  local: TIMES[i % TIMES.length] ?? null,
})

// Every row has exactly `columns` cells; a wide glyph is followed by '' and
// '' only follows a wide glyph; every cell is one code point; every cell has
// a background (or is a full block), so no terminal colour shows through.
export const checkBand = (band: Band): void => {
  const problems: string[] = []
  const fail = (where: string, what: string) => problems.length < 20 && problems.push(`${where}: ${what}`)
  let i = 0

  for (const columns of WIDTHS) {
    for (let maxRows = 2; maxRows <= 10; maxRows += 1) {
      for (const tick of TICKS) {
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
              fail(here, "more than one code point")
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

  // The same input draws the same band.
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

// Mid-December, midday in Vienna.
const NOW = Date.UTC(2026, 11, 14, 11)

// The mod, switched on and showing this scene, draws each row of the band
// as the scene gave it (with the weather layer on top), at the full band width.
export const checkMounted = async ($: Test$, on: TestOn, id: string, band: Band): Promise<void> => {
  let tick = 0
  on('state.get', (_, e) => ({
    value: { value: e.key === 'isOn' ? true : e.key === 'shown' ? id : e.key === 'tick' ? tick : e.key === 'percent' ? 40 : 0, version: 1 },
  }))
  on('clock.now', () => ({ value: NOW }))

  for (const bodyColumns of WIDTHS) {
    for (const maxRows of [2, 5, 10]) {
      for (tick of [0, 37]) {
        const columns = Math.min(bodyColumns, 160)
        // The mod draws the real sky (moon, day part) and the scene's own snow
        // stronger on top (no weather data here), at the scene's own clock.
        const st = skyTimeAt(NOW, parseQuiet(undefined))
        const own = band({ columns, maxRows, tick, step: Math.floor(tick / 4), phase: 0, fill: 40, local: sceneClock(id, NOW) }) ?? []
        const rows = quietBand(weatherBand(skyBand(own, id, st), fxOf(id, null), tick, tick, id), st)
        const ui = await $.ui.mount({
          plugin: 'seasons',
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

// The backdrop: one SVG with a 1600x900 view, under 60 KB, nothing the
// engine refuses (no &, links, images or scripts), a still look under
// reduced motion, and the same string for the same input. Only the village,
// older than this rule, passes a larger limit.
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
