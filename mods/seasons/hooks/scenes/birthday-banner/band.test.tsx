import { expect, test } from 'claude-code/testing'

import { checkBackdrop, checkBand, checkMounted } from '../check'
import { backdrop } from './backdrop'
import { band, BULBS, CLOTH, layout, TEXT } from './band'
import type { BandInput, BandRow } from '../types'

test('birthday-banner: every row fills the band exactly, at every width, height and step', { timeoutMs: 60_000 }, () => checkBand(band))

test('birthday-banner: the mod draws the scene with the same rows', { timeoutMs: 60_000 }, ($, on) => checkMounted($, on, 'birthday-banner', band))

test('birthday-banner: the backdrop is a small, safe SVG', () => checkBackdrop(backdrop))

const at = (extra: Partial<BandInput> = {}): BandInput => ({ columns: 80, maxRows: 3, tick: 0, step: 0, phase: 0, fill: 40, local: null, ...extra })
const text = (rows: BandRow[] | null): string => (rows ?? []).map(row => row.cells.map(cell => cell.ch).join('')).join('\n')

test('birthday-banner: the banner reads Happy Birthday at every width and height', () => {
  for (const columns of [24, 40, 80, 130, 160]) {
    for (let maxRows = 1; maxRows <= 10; maxRows += 1) {
      expect(text(band(at({ columns, maxRows }))), `${columns}x${maxRows}`).toContain(TEXT)
    }
  }
})

test('birthday-banner: lights and bunting hang above the banner; a tall band gets a hemmed banner and a lawn', () => {
  expect(layout(1)).toEqual(['text'])
  expect(layout(2)).toEqual(['lights', 'text'])
  expect(layout(4)).toEqual(['sky', 'lights', 'bunting', 'text'])
  expect(layout(7)).toEqual(['sky', 'lights', 'bunting', 'top', 'text', 'bottom', 'lawn'])
  expect(band(at({ maxRows: 20 }))?.length).toBe(10)
})

test('birthday-banner: the bulbs chase on with each turn', () => {
  const lit = (phase: number): string =>
    (band(at({ phase }))?.find(row => row.key.startsWith('lights'))?.cells ?? [])
      .filter(cell => cell.ch === '●')
      .map(cell => (cell.dim ? '0' : '1'))
      .join('')

  expect(lit(0)).not.toBe(lit(1))
  expect(lit(0)).toBe(lit(4))
  expect(band(at())?.[1]?.cells.filter(cell => cell.ch === '●').every(cell => (BULBS as readonly string[]).includes(cell.color ?? ''))).toBe(true)
})

test('birthday-banner: sparkles pop in the sky now and then, never on the banner or next to it', () => {
  let pops = 0
  // Collected and checked once at the end: one expect per cell made this test slow.
  const problems: string[] = []

  for (const [columns, maxRows] of [[130, 6], [60, 10], [60, 3], [80, 8]] as const) {
    for (let tick = 0; tick < 40; tick += 1) {
      const rows = band(at({ tick, step: Math.floor(tick / 4), columns, maxRows })) ?? []
      const textRow = rows.find(row => row.key.startsWith('text'))?.cells ?? []
      const left = textRow.findIndex(cell => cell.ch === '▐')
      const right = textRow.findIndex(cell => cell.ch === '▌')

      pops += rows.flatMap(row => row.cells).filter(cell => cell.ch === '✶').length
      if (!textRow.map(cell => cell.ch).join('').includes(TEXT)) {
        problems.push(`${columns}x${maxRows} tick ${tick}: no banner text`)
      }
      for (const row of rows.filter(row => /^(top|text|bottom)/.test(row.key))) {
        // The banner span holds only cloth, ribbon and hem.
        row.cells.slice(left, right + 1).forEach((cell, i) => {
          if (!(cell.bg === CLOTH || '▐▌▗▖▝▘▄▀'.includes(cell.ch))) {
            problems.push(`${columns}x${maxRows} tick ${tick} ${row.key} col ${left + i}: not cloth`)
          }
        })
        // And no sparkle sits within two cells of it.
        const near = [...row.cells.slice(Math.max(0, left - 2), left), ...row.cells.slice(right + 1, right + 3)]

        if (near.some(cell => '⋆✶✧∗'.includes(cell.ch) && cell.ch !== '')) {
          problems.push(`${columns}x${maxRows} tick ${tick} ${row.key}: sparkle next to the banner`)
        }
      }
    }
  }
  expect(problems).toEqual([])
  expect(pops).toBeGreaterThan(0)
})

test('birthday-banner: no sparkles when the banner text row is the only sky', () => {
  for (let tick = 0; tick < 40; tick += 1) {
    const cells = band(at({ tick, columns: 60, maxRows: 2 }))?.flatMap(row => row.cells) ?? []

    expect(cells.some(cell => '⋆✶✧∗'.includes(cell.ch) && cell.ch !== '')).toBe(false)
  }
})

test('birthday-banner: more confetti on the lawn the fuller the context', () => {
  const confetti = (fill: number): number =>
    (band(at({ fill, maxRows: 8 }))?.find(row => row.key.startsWith('lawn'))?.cells ?? []).filter(cell => cell.color !== undefined && cell.ch !== '"').length

  expect(confetti(90)).toBeGreaterThan(confetti(5))
})

test('birthday-banner: the backdrop spells the banner and drops more confetti with a fuller context', () => {
  const svg = backdrop({ fill: 0, local: null })
  const letters = Array.from(svg.matchAll(/>([A-Z])<\/text>/g), m => m[1]).join('')

  expect(letters).toBe('HAPPYBIRTHDAY')
  expect(backdrop({ fill: 100, local: null }).split('<rect').length).toBeGreaterThan(svg.split('<rect').length)
})
