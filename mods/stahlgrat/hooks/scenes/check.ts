// Shared checks for every scene's band.test.ts. Shared by all scenes: do not change.
import { expect } from 'claude-code/testing'
import type { TestBody } from 'claude-code/testing'

import { viennaTime } from '../time'
import { isWide } from './cells'
import { BURST_TICKS, INTENSITIES, intensityOf } from './scene'
import type { Scene, SceneInput } from './scene'
import type { LocalTime } from './types'

const WIDTHS = [24, 40, 80, 120, 160]
// The first 24 ticks one by one, then a few far ones for slow cycles.
const TICKS = [...Array.from({ length: 24 }, (_, i) => i), 31, 47, 97, 160, 333, 480, 1000, 4321, 99_999]
// No burst, then each burst age.
const BURSTS: (number | null)[] = [null, ...Array.from({ length: BURST_TICKS }, (_, i) => i)]
// Times worth a look: none (tests), night, dawn, midday, dusk.
const TIMES: (LocalTime | null)[] = [
  null,
  { year: 2026, month: 12, day: 11, hour: 2, minute: 0 },
  { year: 2026, month: 12, day: 11, hour: 7, minute: 15 },
  { year: 2026, month: 12, day: 11, hour: 12, minute: 0 },
  { year: 2026, month: 12, day: 11, hour: 17, minute: 40 },
]

// How many terminal cells a row's text takes.
const widthOf = (text: string): number => Array.from(text).reduce((sum, ch) => sum + (isWide(ch) ? 2 : 1), 0)

const inputAt = (columns: number, maxRows: number, tick: number, intensity: 0 | 1 | 2 | 3, i: number): SceneInput => ({
  columns,
  maxRows,
  tick,
  step: Math.floor(tick / 4),
  phase: i % 5,
  fill: intensity * 25 + (tick % 25),
  local: TIMES[i % TIMES.length] ?? null,
  intensity,
  burst: BURSTS[i % BURSTS.length] ?? null,
})

// Every row has exactly `columns` cells at widths 24 to 160, 1 to 10 rows, every
// intensity, many ticks and every burst age; a wide glyph is followed by '' and ''
// only follows one; every cell is one code point and has a background (or is a
// full block); keys are unique; the same input draws the same band.
export const checkBand = (scene: Scene): void => {
  const problems: string[] = []
  const fail = (where: string, what: string) => problems.length < 20 && problems.push(`${where}: ${what}`)
  let i = 0

  for (const columns of WIDTHS) {
    for (let maxRows = 1; maxRows <= 10; maxRows += 1) {
      for (const intensity of INTENSITIES) {
        for (const tick of TICKS) {
          const input = inputAt(columns, maxRows, tick, intensity, i)
          const where = `${scene.id}: columns ${columns}, maxRows ${maxRows}, intensity ${intensity}, tick ${tick}, burst ${input.burst}`
          const rows = scene.band(input)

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
  }
  expect(problems).toEqual([])

  // The same input draws the same band.
  const input = inputAt(80, 6, 123, 2, 3)
  expect(JSON.stringify(scene.band(input))).toBe(JSON.stringify(scene.band(input)))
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

// Thursday 10 Dec 2026, midday UTC.
const NOW = Date.UTC(2026, 11, 10, 12)

// The mod, switched on and showing this scene, draws each row of the band as the
// scene gave it, at the full band width, at every intensity and during a burst.
export const checkMounted = async ($: Test$, on: TestOn, scene: Scene): Promise<void> => {
  let tick = 0
  let percent = 0
  const burstTick = 30
  on('state.get', (_, e) => {
    const values: Record<string, unknown> = { isOn: true, shown: scene.id, tick, percent, burstTick, phase: 3, skip: 0 }

    return { value: { value: values[e.key] ?? 0, version: 1 } }
  })
  on('clock.now', () => ({ value: NOW }))

  for (const bodyColumns of [40, 80, 200]) {
    for (const maxRows of [1, 3, 8]) {
      for (percent of [10, 90]) {
        for (tick of [0, 31]) {
          const columns = Math.min(bodyColumns, 160)
          const own =
            scene.band({
              columns,
              maxRows,
              tick,
              step: Math.floor(tick / 4),
              phase: 3,
              fill: percent,
              local: viennaTime(NOW),
              intensity: intensityOf(percent),
              burst: tick - burstTick >= 0 && tick - burstTick < BURST_TICKS ? tick - burstTick : null,
            }) ?? []
          const ui = await $.ui.mount({
            plugin: 'stahlgrat',
            component: 'AbovePrompt',
            surface: 'terminal',
            props: { hasSurvey: false, isCollapsed: false, isWorking: false, maxRows, bodyColumns, scroll: { offset: 0, bodyRows: maxRows }, view: {} },
          })

          for (const row of own) {
            const drawn = await ui.find({ key: row.key })
            const where = `columns ${bodyColumns}, maxRows ${maxRows}, fill ${percent}, tick ${tick}, row ${row.key}`

            expect(drawn, where).toBeDefined()
            expect(widthOf(textOf(drawn?.children)), where).toBe(columns)
            expect(textOf(drawn?.children), where).toBe(row.cells.map(cell => cell.ch).join(''))
          }
          await ui.unmount()
        }
      }
    }
  }
}

// The backdrop: one SVG with a 1600x900 view, under 60 KB, nothing the engine
// refuses (no &, links, images or scripts), a still look under reduced motion,
// and the same string for the same input, at every intensity.
export const checkBackdrop = (scene: Scene, maxBytes = 60 * 1024): void => {
  for (const intensity of INTENSITIES) {
    for (const local of TIMES) {
      const fill = intensity * 25 + 10
      const svg = scene.backdrop({ fill, local, intensity })
      const where = `${scene.id}: intensity ${intensity}, ${JSON.stringify(local)}`

      expect(svg.startsWith('<svg'), where).toBe(true)
      expect(svg, where).toContain('viewBox="0 0 1600 900"')
      expect(svg.length, where).toBeLessThan(maxBytes)
      expect(svg, where).not.toMatch(/&|href="(?!#)|<image|data:|foreignObject|<script/)
      if (svg.includes('@keyframes')) {
        expect(svg, `${where}: a still look under reduced motion`).toContain('prefers-reduced-motion')
      }
      expect(scene.backdrop({ fill, local, intensity }), where).toBe(svg)
    }
  }
}

// The scene's id, title and line are set, and the id is kebab-case.
export const checkMeta = (scene: Scene): void => {
  expect(scene.id).toMatch(/^[a-z0-9]+(-[a-z0-9]+)*$/)
  expect(scene.title.length).toBeGreaterThan(2)
  expect(scene.title.length).toBeLessThan(32)
  expect(scene.line.length).toBeGreaterThan(10)
  expect(scene.line.length).toBeLessThan(110)
  expect(scene.alt.length).toBeGreaterThan(10)
}
