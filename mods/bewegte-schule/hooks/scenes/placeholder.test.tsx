import { expect, test } from 'claude-code/testing'

import { checkBackdrop, checkBand } from './check'
import { placeholderBackdrop, placeholderBand } from './placeholder'
import type { Band } from './types'

// A sample scene test: the shared checks pass on the placeholder, and catch a broken band.
const band: Band = input => placeholderBand('Schulweg', input)

test('placeholder: every row fills the band exactly, at every width, height and step', { timeoutMs: 60_000 }, () => checkBand(band))

test('placeholder: the backdrop is a small, safe SVG', () => checkBackdrop(input => placeholderBackdrop('Schulweg', input)))

test('placeholder: under 24 columns it draws nothing', () => {
  expect(band({ columns: 23, maxRows: 4, tick: 0, step: 0, phase: 0, fill: 0, local: null })).toBeNull()
})

test('check: a row one cell short, too many rows or a joined emoji fail', { timeoutMs: 60_000 }, () => {
  const short: Band = input => (band(input) ?? []).map(row => ({ ...row, cells: row.cells.slice(1) }))
  const tall: Band = input => [...(band(input) ?? []), ...(band(input) ?? []).map(row => ({ ...row, key: `${row.key}x` }))]
  const joined: Band = input =>
    (band(input) ?? []).map(row => ({ ...row, cells: [{ ch: '❤️', bg: '#000000' }, ...row.cells.slice(1)] }))

  expect(() => checkBand(short)).toThrow()
  expect(() => checkBand(tall)).toThrow()
  expect(() => checkBand(joined)).toThrow()
  expect(() => checkBackdrop(() => '<svg viewBox="0 0 1600 900"><image/></svg>')).toThrow()
})
