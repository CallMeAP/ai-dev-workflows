import { expect, test } from 'claude-code/testing'

import { checkBackdrop, checkBand, checkMounted } from '../check'
import { alt, backdrop } from './backdrop'
import { band, KID_PERIOD, kidAt, pilesOf, SCARF, walkerAt } from './band'
import type { BandInput, BandRow } from '../types'

test('windy-leaves: every row fills the band exactly, at every width, height and step', { timeoutMs: 60_000 }, () => checkBand(band))

test('windy-leaves: the mod draws the scene with the same rows', { timeoutMs: 60_000 }, ($, on) => checkMounted($, on, 'windy-leaves', band))

test('windy-leaves: the backdrop is a small, safe SVG', () => checkBackdrop(backdrop))

const DAY = { year: 2026, month: 11, day: 10, hour: 14, minute: 0 }
const NIGHT = { year: 2026, month: 10, day: 20, hour: 21, minute: 0 }
const at = (over: Partial<BandInput> = {}): BandInput => ({ columns: 80, maxRows: 8, tick: 40, step: 10, phase: 0, fill: 40, local: DAY, ...over })
const rowOf = (rows: BandRow[] | null, key: string): BandRow | undefined => (rows ?? []).find(r => r.key === key)
const chars = (r: BandRow | undefined): string[] => (r?.cells ?? []).map(c => c.ch)
const SMALL = ['•', '∗', '°', '·']

test('windy-leaves: autumn days and nights fill the band exactly too', () => {
  const problems: string[] = []
  // The narrowest and widest band and one between. Ticks 7 apart: both
  // parities, every gust and many points of the kid's round.
  for (const local of [DAY, NIGHT, null]) {
    for (const columns of [24, 80, 160]) {
      for (let maxRows = 1; maxRows <= 10; maxRows += 1) {
        for (let tick = 0; tick < 140; tick += 7) {
          const where = `${JSON.stringify(local)}, columns ${columns}, maxRows ${maxRows}, tick ${tick}`
          const rows = band(at({ columns, maxRows, tick, step: Math.floor(tick / 4), local })) ?? []

          if (rows.length < 1 || rows.length > maxRows) {
            problems.push(`${where}: ${rows.length} rows`)
          }
          rows.forEach(r => r.cells.length !== columns && problems.push(`${where}, row ${r.key}: ${r.cells.length} cells`))
        }
      }
    }
  }
  expect(problems).toEqual([])
})

test('windy-leaves: two rows show the air and the park; one row keeps the park', () => {
  expect(band(at({ maxRows: 2 }))?.map(r => r.key)).toEqual(['air', 'park'])
  expect(band(at({ maxRows: 1 }))?.map(r => r.key)).toEqual(['park'])
  expect(band(at({ columns: 23 }))).toBeNull()
})

test('windy-leaves: a kid runs in, jumps into the pile and climbs out again', () => {
  const pile = pilesOf(80)[0] as number
  const kinds = Array.from({ length: KID_PERIOD }, (_, k) => kidAt(pile, k).kind)

  expect(kinds.indexOf('run')).toBe(0)
  expect(kinds.indexOf('hop')).toBeGreaterThan(kinds.lastIndexOf('run'))
  expect(kinds.indexOf('in')).toBeGreaterThan(kinds.lastIndexOf('hop'))
  expect(kinds.indexOf('out')).toBeGreaterThan(kinds.lastIndexOf('in'))
  // The first kid (tick 10 of its round) is in the air above the pile, even with two rows.
  expect(chars(rowOf(band(at({ maxRows: 2, tick: 10 })), 'air'))).toContain('🤸')
  // Two ticks later it lands in the pile and leaves burst up beside it.
  const landed = band(at({ maxRows: 2, tick: 12 }))
  expect(chars(rowOf(landed, 'park'))).toContain('🧒')
  const air = chars(rowOf(landed, 'air'))
  expect(SMALL.includes(air[pile - 2] as string) || SMALL.includes(air[pile + 3] as string)).toBe(true)
})

test('windy-leaves: in a gust the whole crown bends, with no hole in it', () => {
  const holes: string[] = []
  for (let tick = 0; tick < 60; tick += 1) {
    for (const maxRows of [4, 7]) {
      const crowns = rowOf(band(at({ columns: 130, maxRows, tick, fill: 0 })), 'crowns')?.cells ?? []
      // Every crown is 7 cells in one run, from its left edge to its right edge.
      crowns.forEach((c, x) => {
        const run = crowns.slice(x, x + 7).map(d => d.ch).join('')
        if (c.ch === '▐' && x + 7 <= crowns.length && !/^▐[█▓]{5}▌$/.test(run)) {
          holes.push(`tick ${tick}, rows ${maxRows}, x ${x}: ${run}`)
        }
      })
    }
  }
  expect(holes).toEqual([])
})

test('windy-leaves: the walker never wipes out a kid', () => {
  const lost: string[] = []
  for (const columns of [60, 80, 130]) {
    for (let tick = 0; tick < 400; tick += 1) {
      const park = chars(rowOf(band(at({ columns, maxRows: 3, tick })), 'park'))
      const kids = park.filter(ch => ['🏃', '🧒', '👧'].includes(ch)).length
      const alone = pilesOf(columns).filter((p, i) => {
        const k = (tick + i * 29) % KID_PERIOD
        const kind = kidAt(p, k).kind
        return kind === 'run' || kind === 'in' || kind === 'out'
      }).length
      if (kids !== alone) {
        lost.push(`columns ${columns}, tick ${tick}: ${kids} of ${alone}`)
      }
    }
  }
  expect(lost).toEqual([])
})

test('windy-leaves: a one-row band still has leaves on the wind and no bare lamp pole', () => {
  const park = chars(rowOf(band(at({ maxRows: 1, tick: 5 })), 'park'))
  expect(park).not.toContain('│')
  expect(park.filter(ch => SMALL.includes(ch)).length).toBeGreaterThan(0)
})

test('windy-leaves: the walker leans into the wind with a red scarf behind him', () => {
  const tick = 40
  const x = walkerAt(80, tick) as number
  const park = rowOf(band(at({ tick })), 'park')

  expect(park?.cells[x]?.ch).toBe('🚶')
  expect(park?.cells[x + 2]?.color).toBe(SCARF)
  expect(park?.cells[x + 4]?.color).toBe(SCARF)
  // He walks right to left, into the wind.
  expect(walkerAt(80, tick + 2)).toBe(x - 1)
})

test('windy-leaves: leaves fly in the sky and move with the wind', () => {
  const sky = (tick: number) => (band(at({ tick })) ?? []).filter(r => ['clouds', 'sky', 'tops', 'crowns', 'air'].includes(r.key))
  const leafy = (rows: BandRow[]) => rows.flatMap(r => r.cells).filter(c => ['•', '∗', '°', '·', '🍂', '🍁'].includes(c.ch)).length

  // Where the leaves are, row by row: they must have moved one tick later.
  const where = (rows: BandRow[]) => rows.map(r => r.cells.flatMap((c, x) => (['•', '∗', '°', '·', '🍂', '🍁'].includes(c.ch) ? [x] : [])))

  expect(leafy(sky(40))).toBeGreaterThan(5)
  expect(where(sky(40))).not.toEqual(where(sky(41)))
})

test('windy-leaves: a fuller context means barer trees and more leaves on the lawn', () => {
  const lawnLeaves = (fill: number) => chars(rowOf(band(at({ fill, tick: 1 })), 'lawn')).filter(ch => ch === '•' || ch === '·').length
  const crownLeaves = (fill: number) => (rowOf(band(at({ fill })), 'crowns')?.cells ?? []).filter(c => ['█', '▓', '▐', '▌'].includes(c.ch)).length

  expect(lawnLeaves(95)).toBeGreaterThan(lawnLeaves(5))
  expect(crownLeaves(95)).toBeLessThan(crownLeaves(5))
})

test('windy-leaves: the lamp is lit at night only', () => {
  const lamp = (local: typeof DAY | null) => chars(rowOf(band(at({ local, tick: 1 })), 'air'))

  expect(lamp(NIGHT)).toContain('●')
  expect(lamp(DAY)).not.toContain('●')
  expect(lamp(null)).not.toContain('●')
})

test('windy-leaves: the backdrop shows the park, darker at night, with more fallen leaves when full', () => {
  const day = backdrop({ fill: 10, local: DAY })
  const night = backdrop({ fill: 10, local: NIGHT })
  const count = (svg: string) => svg.split('href="#lf"').length

  expect(day).toContain('class="scarf"')
  expect(day).toContain('class="jump"')
  expect(night).toContain('url(#glow)')
  expect(day).not.toContain('url(#glow)')
  expect(count(backdrop({ fill: 90, local: DAY }))).toBeGreaterThan(count(day))
  expect(alt).not.toContain('placeholder')
})
