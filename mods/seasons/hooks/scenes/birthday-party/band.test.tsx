import { expect, test } from 'claude-code/testing'

import { checkBackdrop, checkBand, checkMounted } from '../check'
import { backdrop } from './backdrop'
import { band, SKY } from './band'
import type { BandInput } from '../types'

test('birthday-party: every row fills the band exactly, at every width, height and step', { timeoutMs: 60_000 }, () => checkBand(band))

test('birthday-party: the mod draws the scene with the same rows', { timeoutMs: 60_000 }, ($, on) => checkMounted($, on, 'birthday-party', band))

test('birthday-party: the backdrop is a small, safe SVG', () => checkBackdrop(backdrop))

const at = (over: Partial<BandInput>): BandInput => ({ columns: 80, maxRows: 4, tick: 0, step: 0, phase: 0, fill: 0, local: null, ...over })
const text = (input: BandInput): string => (band(input) ?? []).map(row => row.cells.map(cell => cell.ch).join('')).join('\n')

test('birthday-party: two rows show the bunting with balloons and the guests with presents', () => {
  const drawn = text(at({ maxRows: 2 }))
  for (const thing of ['◥◤', '🎈', '🥳', '🎁', '🧁', '📻']) {
    expect(drawn).toContain(thing)
  }
})

test('birthday-party: a party popper goes off within one cycle', () => {
  // '∗' is drawn only by a popper going off.
  const pops = Array.from({ length: 8 }, (_, tick) => text(at({ tick })).includes('∗'))
  expect(pops).toContain(true)
})

test('birthday-party: the balloons bob up and down', () => {
  expect(text(at({ maxRows: 6, step: 0 }))).not.toBe(text(at({ maxRows: 6, step: 2 })))
})

test('birthday-party: confetti piles up on the floor as the context fills', () => {
  const floor = (fill: number): number => (band(at({ fill })) ?? []).at(-1)!.cells.filter(cell => cell.ch === ',' || cell.ch === '·').length
  expect(floor(90)).toBeGreaterThan(floor(10))
})

test('birthday-party: the backdrop has more confetti on the floor on a fuller context', () => {
  expect(backdrop({ fill: 100, local: null }).length).toBeGreaterThan(backdrop({ fill: 0, local: null }).length)
})

test('birthday-party: nothing but stars, the moon and the bar is drawn in the window sky', () => {
  for (const columns of [60, 80, 130]) {
    for (const maxRows of [3, 4, 6]) {
      for (let tick = 0; tick < 16; tick += 1) {
        for (const row of band(at({ columns, maxRows, tick, step: tick })) ?? []) {
          for (const cell of row.cells) {
            if (SKY.includes(cell.bg ?? '')) {
              expect([' ', '⋆', '│', '●']).toContain(cell.ch)
            }
          }
        }
      }
    }
  }
})

test('birthday-party: at three rows and 60 columns the window and a balloon show', () => {
  const rows = (band(at({ columns: 60, maxRows: 3 })) ?? []).map(row => row.cells.map(cell => cell.ch).join(''))
  expect(rows[1]).toContain('█')
  expect(rows.slice(1).join('')).toContain('🎈')
})

test('birthday-party: both ends of the bunting are string, balloon, string', () => {
  for (const columns of [60, 61, 62, 80, 130]) {
    const top = (band(at({ columns })) ?? [])[0]!.cells.map(cell => cell.ch).join('')
    expect(top.startsWith('─🎈─')).toBe(true)
    expect(top.endsWith('─🎈─')).toBe(true)
    expect(top).not.toMatch(/◥─|─◤/)
  }
})
