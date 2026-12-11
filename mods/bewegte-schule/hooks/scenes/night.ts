import type { Cell } from './types'

// At night a dim light drifts along a row, one free cell further each step, so a still scene keeps a little motion.
// `free` names the glyphs the light may cover.
export const nightLight = (row: Cell[] | undefined, step: number, free = ' '): void => {
  const spots = (row ?? []).flatMap((cell, x) => (cell.ch !== '' && free.includes(cell.ch) ? [x] : []))
  const x = spots[step % Math.max(1, spots.length)]
  const cell = x === undefined ? undefined : row?.[x]
  if (row !== undefined && x !== undefined && cell !== undefined) {
    row[x] = { ch: '·', color: '#fff4c2', bg: cell.bg, dim: true }
  }
}
