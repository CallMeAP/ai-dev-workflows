import { expect, test } from 'claude-code/testing'

import { checkBackdrop, checkBand, checkMounted } from '../check'
import { backdrop } from './backdrop'
import { band, housesFor, walk } from './band'

test('trick-or-treat: every row fills the band exactly, at every width, height and step', { timeoutMs: 60_000 }, () => checkBand(band))

test('trick-or-treat: the mod draws the scene with the same rows', { timeoutMs: 60_000 }, ($, on) => checkMounted($, on, 'trick-or-treat', band))

test('trick-or-treat: the backdrop is a small, safe SVG', () => checkBackdrop(backdrop))

const at = (hour: number) => ({ year: 2026, month: 10, day: 31, hour, minute: 0 })
const input = (tick: number, local: ReturnType<typeof at> | null, fill = 40, maxRows = 4) => ({ columns: 80, maxRows, tick, step: Math.floor(tick / 4), phase: 0, fill, local })
const text = (rows: ReturnType<typeof band>) => (rows ?? []).map(row => row.cells.map(cell => cell.ch).join('')).join('\n')
const count = (rows: ReturnType<typeof band>, ch: string) => text(rows).split(ch).length - 1

test('trick-or-treat: in the evening a vampire, a witch and a ghost with a lantern walk the street', () => {
  const seen = (ch: string) => Array.from({ length: 200 }, (_, tick) => count(band(input(tick, at(19))), ch)).some(n => n > 0)

  for (const ch of ['🧛', '🧙', '👻', '🏮']) {
    expect(seen(ch), ch).toBe(true)
  }
  expect(count(band(input(0, at(19))), '🐈')).toBe(0)
})

test('trick-or-treat: the children stop at every door and it opens with a sweet', () => {
  const doors = housesFor(80).map(x => x + 4)
  const visited = new Set<number>()

  for (let tick = 0; tick < 1000; tick += 1) {
    const visit = walk(80, tick)

    if (visit.door !== null) {
      visited.add(visit.door)
      // The ghost waits right beside the door.
      expect(visit.x).toBe(visit.door - 1)
    }
  }
  expect([...visited].sort((a, b) => a - b)).toEqual(doors)

  // Some tick has the door open: a sweet in the doorway, on the house wall row.
  const sweetInDoor = Array.from({ length: 400 }, (_, tick) => band(input(tick, at(19))))
    .some(rows => rows?.[rows.length - 2]?.cells.some(cell => cell.ch === '🍬') ?? false)

  expect(sweetInDoor).toBe(true)
})

test('trick-or-treat: late at night and by day the street is empty and a cat walks it', () => {
  for (const hour of [2, 12, 23]) {
    const rows = band(input(10, at(hour)))

    expect(count(rows, '👻')).toBe(0)
    expect(count(rows, '🐈')).toBe(1)
  }
})

test('trick-or-treat: no clock reads as the evening with children out', () => {
  expect(text(band(input(5, null)))).toBe(text(band(input(5, at(19)))))
})

test('trick-or-treat: two rows still show houses, pumpkins and the children', () => {
  const rows = band({ ...input(30, at(19)), maxRows: 2 })

  expect(rows?.length).toBe(2)
  expect(count(rows, '🎃')).toBeGreaterThan(1)
  expect(count(rows, '▐')).toBeGreaterThan(0)
  expect(count(rows, '👻')).toBe(1)
})

test('trick-or-treat: more leaves drift down as the context fills', () => {
  const leaves = (fill: number) => count(band(input(3, null, fill, 7)), '•')

  expect(leaves(100)).toBeGreaterThan(leaves(0))
})

test('trick-or-treat: the backdrop shows the children in the evening and a cat otherwise', () => {
  expect(backdrop({ fill: 40, local: at(19) })).toContain('class="kids"')
  expect(backdrop({ fill: 40, local: at(2) })).not.toContain('class="kids"')
  expect(backdrop({ fill: 90, local: null }).length).toBeGreaterThan(backdrop({ fill: 0, local: null }).length)
})

test('trick-or-treat: fewer windows are lit at 02:00 than at 19:00', () => {
  const lit = (hour: number) =>
    (band(input(0, at(hour), 40, 7)) ?? []).flatMap(row => row.cells).filter(cell => cell.ch === '┼' && cell.bg === '#ffb347').length

  expect(lit(2)).toBeLessThan(lit(19))
})

// Where the ghost stands in the SVG at the first and last walk keyframe.
const ghostEnds = (svg: string): [number, number] => {
  const [, x, k] = svg.match(/translate\(([-\d.]+),[-\d.]+\) scale\(([\d.]+)\)"><g class="kids">/) ?? []
  const walkKeys = svg.match(/@keyframes walk\{(.*?)\}\}/)?.[1] ?? ''
  const moves = [...walkKeys.matchAll(/translateX\(([-\d.]+)px\)/g)].map(m => Number(x) + Number(m[1]) * Number(k))

  return [moves[0] as number, moves[moves.length - 1] as number]
}

test('trick-or-treat: on the desktop the children start and end the walk off screen', () => {
  const [first, last] = ghostEnds(backdrop({ fill: 40, local: at(19) }))

  // The lantern reaches about 85 px right of the ghost; the last child about 160 px left.
  expect(first + 85).toBeLessThan(0)
  expect(last - 160).toBeGreaterThan(1600)
})

test('trick-or-treat: with motion off the children rest at an open door', () => {
  const svg = backdrop({ fill: 40, local: at(19) })

  expect(svg).toContain('class="dl d2" opacity="1"')
  expect(svg).toContain('.kids,.dl{animation:none}')
  expect(backdrop({ fill: 40, local: at(2) })).not.toContain('opacity="1"><rect')
})
