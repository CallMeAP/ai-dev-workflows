// Small helpers for drawing into a row of cells. Shared by all scenes: do not change.
import type { Cell } from './types'

// Glyphs that take two terminal cells. Use no other wide glyph, and never a
// glyph made of several code points (no U+FE0F, no joined emoji).
const WIDE_BMP = new Set([
  0x231a, 0x231b, 0x23f0, 0x23f3, 0x2614, 0x2615, 0x26c4, 0x26c5, 0x26ea, 0x26f2, 0x26f3, 0x26f5, 0x26fa, 0x26fd,
  0x2728, 0x2b50,
])

// Whether a glyph takes two cells: U+1F300 to U+1FAFF, plus the few above.
export const isWide = (ch: string): boolean => {
  const point = ch.codePointAt(0) ?? 0

  return (point >= 0x1f300 && point <= 0x1faff) || WIDE_BMP.has(point)
}

// A row of `columns` cells, all one look.
export const fill = (columns: number, cell: Cell): Cell[] => Array.from({ length: columns }, () => cell)

// Before a cell is drawn over, a wide glyph it cuts in half goes, so the
// row keeps its width.
export const free = (row: Cell[], col: number): void => {
  if (row[col]?.ch === '' && col > 0) {
    row[col - 1] = { ch: ' ', bg: row[col - 1]?.bg }
  }
  if (row[col + 1]?.ch === '') {
    row[col + 1] = { ch: ' ', bg: row[col + 1]?.bg }
  }
}

// A two-cell glyph, drawn only where both of its cells exist.
export const putWide = (row: Cell[], col: number, ch: string, look: Omit<Cell, 'ch'> = {}): void => {
  if (col >= 0 && col + 1 < row.length) {
    free(row, col)
    free(row, col + 1)
    row[col] = { ch, ...look }
    row[col + 1] = { ch: '', ...look }
  }
}

// A one-cell glyph, drawn only inside the row.
export const put = (row: Cell[], col: number, cell: Cell): void => {
  if (col >= 0 && col < row.length) {
    free(row, col)
    row[col] = cell
  }
}

// Several one-cell glyphs side by side, from `col`.
export const putAll = (row: Cell[], col: number, cells: readonly Cell[]): void => {
  cells.forEach((cell, i) => put(row, col + i, cell))
}

// Text of one-cell glyphs, from `col`, in one look.
export const putText = (row: Cell[], col: number, text: string, look: Omit<Cell, 'ch'> = {}): void => {
  Array.from(text).forEach((ch, i) => put(row, col + i, { ch, ...look }))
}

// One scrambled number for n, the same every time: use it in place of Math.random.
export const hash = (n: number): number => {
  let x = Math.imul(n ^ 0x9e3779b9, 2654435761)
  x ^= x >>> 15
  x = Math.imul(x, 2246822519)

  return (x ^ (x >>> 13)) >>> 0
}
