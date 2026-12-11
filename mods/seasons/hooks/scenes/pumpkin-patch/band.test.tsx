import { expect, test } from 'claude-code/testing'

import { checkBackdrop, checkBand, checkMounted } from '../check'
import { backdrop } from './backdrop'
import { band } from './band'

test('pumpkin-patch: every row fills the band exactly, at every width, height and step', { timeoutMs: 60_000 }, () => checkBand(band))

test('pumpkin-patch: the mod draws the scene with the same rows', { timeoutMs: 60_000 }, ($, on) => checkMounted($, on, 'pumpkin-patch', band))

test('pumpkin-patch: the backdrop is a small, safe SVG', () => checkBackdrop(backdrop))

const at = (hour: number) => ({ year: 2026, month: 10, day: 28, hour, minute: 0 })
const input = (tick: number, local: ReturnType<typeof at> | null, fill = 40, maxRows = 4) => ({ columns: 80, maxRows, tick, step: Math.floor(tick / 4), phase: 0, fill, local })
const text = (rows: ReturnType<typeof band>) => (rows ?? []).map(row => row.cells.map(cell => cell.ch).join('')).join('\n')
const count = (rows: ReturnType<typeof band>, ch: string) => text(rows).split(ch).length - 1
// The scarecrow's burlap head, not a far pumpkin.
const head = (rows: ReturnType<typeof band>) => (rows ?? []).flatMap(row => row.cells).filter(cell => cell.color === '#d9b77a' && ['◍', '◓'].includes(cell.ch)).length
const glowing = (rows: ReturnType<typeof band>) => (rows ?? []).flatMap(row => row.cells).filter(cell => cell.ch === '🎃' && cell.bg !== '#27201d').length

test('pumpkin-patch: pumpkins, the moon, a scarecrow and crows, at every height', () => {
  for (let maxRows = 2; maxRows <= 10; maxRows += 1) {
    const rows = band(input(5, null, 40, maxRows))

    expect(count(rows, '🎃')).toBeGreaterThan(3)
    expect(count(rows, '🌕')).toBe(1)
    expect(head(rows)).toBe(1)
    expect(count(rows, '◢') + count(rows, '◣')).toBeGreaterThan(0)
  }
})

test('pumpkin-patch: the pumpkins glow at dusk and at night, not by day', () => {
  expect(glowing(band(input(3, at(19))))).toBeGreaterThan(3)
  expect(glowing(band(input(3, at(2))))).toBeGreaterThan(3)
  expect(glowing(band(input(3, at(12))))).toBe(0)
  expect(text(band(input(3, null)))).toBe(text(band(input(3, at(19)))))
})

test('pumpkin-patch: crows fly and mist drifts as time goes on', () => {
  expect(text(band(input(0, null)))).not.toBe(text(band(input(1, null))))
  const bgs = (tick: number) => (band(input(tick, null)) ?? []).map(row => row.cells.map(cell => cell.bg).join()).join()

  expect(bgs(0)).not.toBe(bgs(40))
})

test('pumpkin-patch: more mist as the context fills', () => {
  const misty = (fill: number) =>
    (band(input(3, at(12), fill)) ?? []).flatMap(row => row.cells).filter(cell => ['#3a4362', '#353e5d', '#38343a', '#2f2a2b'].includes(cell.bg ?? '')).length

  expect(misty(100)).toBeGreaterThan(misty(0))
})

test('pumpkin-patch: the backdrop glows by night only and thickens its mist with the context', () => {
  expect(backdrop({ fill: 40, local: at(19) })).toContain('url(#lantern)')
  expect(backdrop({ fill: 40, local: at(12) })).not.toContain('url(#lantern)')
  expect(backdrop({ fill: 90, local: null })).not.toBe(backdrop({ fill: 0, local: null }))
})
