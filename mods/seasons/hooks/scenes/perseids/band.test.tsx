import { expect, test } from 'claude-code/testing'

import { checkBackdrop, checkBand, checkMounted } from '../check'
import { backdrop } from './backdrop'
import { band, meteorAt, meteorGap, timeOf } from './band'
import type { BandInput, BandRow } from '../types'

test('perseids: every row fills the band exactly, at every width, height and step', { timeoutMs: 60_000 }, () => checkBand(band))

test('perseids: the mod draws the scene with the same rows', { timeoutMs: 60_000 }, ($, on) => checkMounted($, on, 'perseids', band))

test('perseids: the backdrop is a small, safe SVG', () => checkBackdrop(backdrop))

const at = (over: Partial<BandInput> = {}): BandInput => ({ columns: 80, maxRows: 5, tick: 0, step: 0, phase: 0, fill: 40, local: null, ...over })
const all = (rows: BandRow[] | null): string => (rows ?? []).map(r => r.cells.map(c => c.ch).join('')).join('\n')
const NIGHT = { year: 2027, month: 8, day: 12, hour: 23, minute: 0 }
const DUSK = { year: 2027, month: 8, day: 12, hour: 20, minute: 30 }
const DAY = { year: 2027, month: 7, day: 20, hour: 14, minute: 0 }

test('perseids: day, dusk and night follow the clock; no clock means night', () => {
  expect(timeOf(null)).toBe('night')
  expect(timeOf(NIGHT)).toBe('night')
  expect(timeOf({ ...NIGHT, hour: 3 })).toBe('night')
  expect(timeOf(DUSK)).toBe('dusk')
  expect(timeOf({ ...DUSK, hour: 5 })).toBe('dusk')
  expect(timeOf(DAY)).toBe('day')
})

test('perseids: summer rows stay exact at every width, height and time of day', () => {
  const problems: string[] = []
  // The narrowest and widest band and one between. By day there are no
  // meteors and only the step moves the clouds, so one tick per step is
  // enough; at night and dusk every tick, through three meteors.
  for (const local of [NIGHT, DUSK, DAY]) {
    const ticks = local === DAY ? Array.from({ length: 10 }, (_, s) => s * 4) : Array.from({ length: 30 }, (_, t) => t)

    for (const columns of [24, 80, 160]) {
      for (let maxRows = 1; maxRows <= 10; maxRows += 1) {
        for (const tick of ticks) {
          const where = `${timeOf(local)}, columns ${columns}, maxRows ${maxRows}, tick ${tick}`
          const rows = band(at({ columns, maxRows, tick, step: Math.floor(tick / 4), local })) ?? []

          if (rows.length < 1 || rows.length > maxRows) {
            problems.push(`${where}: ${rows.length} rows`)
          }
          for (const row of rows) {
            if (row.cells.length !== columns) {
              problems.push(`${where}, row ${row.key}: ${row.cells.length} cells`)
            }
            if (!row.cells.every(c => c.bg !== undefined)) {
              problems.push(`${where}, row ${row.key}: a cell without background`)
            }
          }
        }
      }
    }
  }
  expect(problems).toEqual([])
})

test('perseids: two rows show the sky and the meadow with the blanket and the basket', () => {
  const rows = band(at({ maxRows: 2, local: NIGHT }))

  expect(rows?.map(r => r.key)).toEqual(['sky0', 'meadow'])
  expect(all(rows)).toContain('●●')
  expect(all(rows)).toContain('🧺')
})

test('perseids: shooting stars cross the night sky, none by day', () => {
  const ticks = Array.from({ length: 60 }, (_, tick) => tick)

  expect(ticks.some(tick => all(band(at({ tick, local: NIGHT }))).includes('✶'))).toBe(true)
  // By day no head and no tail in the sky rows.
  const sky = (tick: number) => all(band(at({ tick, local: DAY }))?.filter(r => r.key.startsWith('sky')) ?? null)
  expect(ticks.some(tick => /[✶•━─]/.test(sky(tick)))).toBe(false)
  expect(all(band(at({ local: DAY })))).toContain('🌞')
})

test('perseids: a meteor moves across the sky as the ticks go', () => {
  const tick = Array.from({ length: 30 }, (_, t) => t).find(t => meteorAt(t, 40, 80, 3)?.age === 0) ?? -1
  const first = meteorAt(tick, 40, 80, 3)
  const next = meteorAt(tick + 1, 40, 80, 3)

  expect(first).not.toBeNull()
  expect(next?.x).toBe((first?.x ?? 0) + (first?.dir ?? 0) * 4)
})

test('perseids: the shower gets busier as the context fills', () => {
  const count = (fill: number) => Array.from({ length: 240 }, (_, t) => meteorAt(t, fill, 80, 3)?.age === 0).filter(Boolean).length

  expect(meteorGap(100)).toBeLessThan(meteorGap(0))
  expect(count(100)).toBeGreaterThan(count(0))
})

test('perseids: crickets chirp at night, not by day', () => {
  const steps = Array.from({ length: 20 }, (_, step) => step)
  const chirps = (local: BandInput['local']) => steps.some(step => /[♪♫]/.test(all(band(at({ step, tick: step * 4, local })))))

  expect(chirps(NIGHT)).toBe(true)
  expect(chirps(DAY)).toBe(false)
})

test('perseids: the desktop shows more shooting stars when the context is fuller, and none by day', () => {
  const meteors = (svg: string) => (svg.match(/class="m/g) ?? []).length

  expect(meteors(backdrop({ fill: 100, local: NIGHT }))).toBeGreaterThan(meteors(backdrop({ fill: 0, local: NIGHT })))
  expect(meteors(backdrop({ fill: 50, local: DAY }))).toBe(0)
  expect(backdrop({ fill: 50, local: DAY })).toContain('#ffd36b')
})

test('perseids: at dusk only every second meteor shows', () => {
  const gap = meteorGap(40)
  const ticks = Array.from({ length: gap * 40 }, (_, tick) => tick)
  // Meteors whose head shows in the band, counted once each.
  const shown = (local: BandInput['local']) => new Set(ticks.filter(tick => all(band(at({ tick, local }))).includes('✶')).map(tick => Math.floor(tick / gap))).size
  const night = shown(NIGHT)
  const dusk = shown(DUSK)

  expect(night).toBeGreaterThan(10)
  expect(dusk).toBeGreaterThan(night * 0.3)
  expect(dusk).toBeLessThan(night * 0.7)
})

test('perseids: meteors fly from the upper right down to the left', () => {
  for (let tick = 0; tick < 200; tick += 1) {
    const m = meteorAt(tick, 40, 80, 4)
    const next = meteorAt(tick + 1, 40, 80, 4)

    if (m !== null && next !== null && next.age === m.age + 1) {
      expect(m.dir).toBe(-1)
      expect(next.x).toBeLessThan(m.x)
      expect(next.y).toBeGreaterThanOrEqual(m.y)
    }
  }
})

test('perseids: the tail bends up only when the head really stepped down a row', () => {
  for (let tick = 0; tick < 200; tick += 1) {
    const m = meteorAt(tick, 40, 80, 2)
    const before = meteorAt(tick - 1, 40, 80, 2)

    if (m?.stepped === true) {
      expect(before?.y).toBe(m.y - 1)
    }
  }
})

test('perseids: the farm on the hills shows only after dusk', () => {
  const hills = (local: BandInput['local']) => band(at({ maxRows: 3, local }))?.find(r => r.key === 'hills')?.cells ?? []
  const farm = Math.floor(80 * 0.86)

  expect(hills(NIGHT)[farm]?.ch).toBe('▪')
  expect(hills(DAY).some(c => c.ch === '▪')).toBe(false)
  expect(hills(DAY)[farm]?.ch).not.toBe(' ')
})

test('perseids: the desktop farmhouse and blanket stripes are drawn in the right order', () => {
  const svg = backdrop({ fill: 40, local: NIGHT })

  // The house comes before the far hill, so the hill covers its foot.
  expect(svg.indexOf('fill="#0e151d"')).toBeLessThan(svg.indexOf('fill="#141c26"'))
  // The stripes are clipped to the blanket; the people are drawn over the grass.
  expect(svg).toContain('clip-path="url(#bk)"')
  expect(svg.indexOf('stroke-linecap="round"/>')).toBeLessThan(svg.indexOf('fill="#7a2f36"'))
  // The dark rift in the milky way is a soft gradient, not a clipped blur.
  expect(svg).toContain('fill="url(#rift)"')
})
