// Birthday party: a party room with bunting under the ceiling, balloons
// bobbing on strings, confetti falling, a window onto the night sky, and
// guests, presents, cupcakes, a dog and a radio on the floor.
import { fill, hash, put, putWide } from '../cells'
import type { Band, BandInput, BandRow, Cell } from '../types'

// Night sky in the window (the village's navy).
export const SKY = ['#1b2138', '#20283f', '#262f4a', '#29324e', '#2c3653', '#303a58']
const CEILING = '#1f1a33'
// Wall, a little lighter towards the floor.
const WALL = ['#251e3a', '#282040', '#2b2344', '#2e2648']
const FLOOR = '#3a2a1f'
const FRAME = '#4a2c14'
const STAR = '#fff4c2'
const GOLD = '#e3b23c'
const STRING = '#8a8f99'
const COLORS = ['#d7263d', '#2e8b57', '#e3b23c', '#9fd8ef', '#c45ab3', '#4fd1a0']
// A party popper goes off once every 8 ticks (6 s).
const POP = 8

// Things on the floor, as a share of the width. 'guest' sways, the others stand.
const FLOOR_THINGS: [number, string][] = [
  [0.03, '🎁'], [0.09, 'guest'], [0.15, '🎉'], [0.22, '🧁'], [0.27, '🥤'], [0.34, 'guest'], [0.42, '🐶'],
  [0.5, '📻'], [0.58, 'guest'], [0.65, '🎊'], [0.72, '🍰'], [0.79, '🎉'], [0.86, 'guest'], [0.94, '🎁'],
]

// Where the window sits on the wall: its first and last column.
const windowAt = (columns: number): [number, number] => {
  const left = Math.floor(columns * 0.1)

  return [left, left + Math.max(7, Math.floor(columns * 0.11))]
}

// Draws a cell only on an empty wall or ceiling cell, never in the window's sky.
const onWall = (row: Cell[] | undefined, x: number, cell: Omit<Cell, 'bg'>): void => {
  const at = row?.[x]

  if (row !== undefined && at !== undefined && at.ch === ' ' && at.bg !== FLOOR && !SKY.includes(at.bg ?? '')) {
    row[x] = { ...cell, bg: at.bg }
  }
}

// Bunting under the ceiling: flags in turn, on a gold string; balloons tied at both ends.
// The flags ◥◤ are not on the contract's glyph list, but have the same width class as ◢◣.
const bunting = (row: Cell[], columns: number, step: number): void => {
  for (let x = 0; x < columns; x += 1) {
    const k = Math.floor(x / 3)
    const color = COLORS[k % COLORS.length] as string
    const at = x % 3

    if (at === 0) {
      row[x] = { ch: '─', color: GOLD, bg: CEILING, dim: true }
    } else {
      // Every few seconds one flag shines a little brighter.
      row[x] = { ch: at === 1 ? '◥' : '◤', color, bg: CEILING, bold: (k + step) % 7 === 0 }
    }
  }
  putWide(row, 1, '🎈', { bg: CEILING })
  // The right end matches the left: string, balloon, string, and no half flag before it.
  putWide(row, columns - 3, '🎈', { bg: CEILING })
  row[columns - 4] = { ch: '─', color: GOLD, bg: CEILING, dim: true }
  row[columns - 1] = { ch: '─', color: GOLD, bg: CEILING, dim: true }
  if (row[columns - 5]?.ch === '◥') {
    row[columns - 5] = { ch: '─', color: GOLD, bg: CEILING, dim: true }
  }
}

// The window: a frame, a cross bar and stars in the night sky.
const pane = (rows: Cell[][], top: number, bottom: number, columns: number, step: number): void => {
  const [left, right] = windowAt(columns)
  const middle = Math.floor((left + right) / 2)

  for (let r = top; r <= bottom; r += 1) {
    const row = rows[r]!
    const bg = SKY[Math.min(SKY.length - 1, r - top)] as string

    for (let x = left; x <= right; x += 1) {
      const h = hash(r * 997 + x * 31 + 5)
      if (x === left || x === right) {
        row[x] = { ch: '█', color: FRAME, bg: FRAME }
      } else if (x === middle) {
        row[x] = { ch: '│', color: FRAME, bg }
      } else if (h % 5 === 0) {
        row[x] = { ch: '⋆', color: STAR, bg, dim: (h + step) % 4 !== 0, star: true }
      } else {
        row[x] = { ch: ' ', bg }
      }
    }
  }
  // The moon in the top right pane; marked as a star, so it goes by day.
  put(rows[top]!, right - 2, { ch: '●', color: STAR, bg: rows[top]![right - 2]?.bg, star: true })
}

// Balloons on strings, bobbing up and down a little, clear of the window.
const balloons = (rows: Cell[][], top: number, bottom: number, columns: number, step: number): void => {
  const [left, right] = windowAt(columns)
  const count = Math.max(2, Math.floor(columns / 16))

  for (let i = 0; i < count; i += 1) {
    const h = hash(i * 41 + 7)
    const x = Math.floor(((i + 0.5) * columns) / count) + (h % 3) - 1
    if (x + 1 >= left - 1 && x <= right + 1) {
      continue
    }
    const span = bottom - top + 1
    const base = top + ((h >>> 4) % Math.max(1, Math.ceil(span / 2)))
    const y = Math.min(bottom, base + ((step + i) % 4 < 2 ? 0 : 1))
    const row = rows[y]!

    putWide(row, x, '🎈', { bg: row[x]?.bg })
    for (let s = y + 1; s <= bottom; s += 1) {
      onWall(rows[s], x, { ch: '│', color: STRING, dim: true })
    }
  }
}

// Confetti falling down the room, one row every two ticks.
const confetti = (rows: Cell[][], bottom: number, columns: number, tick: number): void => {
  const count = Math.floor(columns / 8)

  for (let i = 0; i < count; i += 1) {
    const h = hash(i * 17 + 3)
    const fall = Math.floor((tick + (h % 40)) / 2)
    const y = fall % (bottom + 1)
    const x = ((h >>> 6) % columns) + (fall % 2)
    onWall(rows[y], x, { ch: ['•', '·', '˙', ','][i % 4] as string, color: COLORS[i % COLORS.length] as string })
  }
}

// The floor: guests, presents and treats; poppers go off and the radio plays.
// At two rows the row above is the full bunting, so pops and notes do not show.
// Confetti on the floor piles up as the context fills.
const floor = (row: Cell[], above: Cell[] | undefined, input: BandInput): void => {
  const { columns, tick, step, fill: full } = input

  for (let x = 0; x < columns; x += 1) {
    if (hash(x * 29 + 11) % 100 < full * 0.4) {
      row[x] = { ch: hash(x) % 2 === 0 ? '·' : ',', color: COLORS[hash(x * 3) % COLORS.length] as string, bg: FLOOR, dim: true }
    }
  }

  let next = 0
  FLOOR_THINGS.forEach(([share, what], i) => {
    const at = Math.floor(share * columns)
    if (at < next || at + 3 > columns) {
      return
    }
    next = at + 3
    if (what === 'guest') {
      // Guests dance: a step to the side every few seconds.
      putWide(row, at + ((step + i) % 2), '🥳', { bg: FLOOR })
      return
    }
    putWide(row, at, what, { bg: FLOOR })
    if (what === '🎉' && above !== undefined) {
      const age = (tick + i * 3) % POP
      if (age === 0) {
        onWall(above, at + 2, { ch: '∗', color: COLORS[(i + Math.floor(tick / POP)) % COLORS.length] as string, bold: true })
        onWall(above, at + 3, { ch: '·', color: GOLD })
      } else if (age === 1) {
        onWall(above, at + 2, { ch: '˙', color: STAR })
        onWall(above, at + 3, { ch: '✧', color: COLORS[(i + 2) % COLORS.length] as string })
        onWall(above, at + 4, { ch: '·', color: GOLD, dim: true })
      }
    }
    if (what === '📻' && above !== undefined) {
      // A note floats up from the radio.
      onWall(above, at + (tick % 2 === 0 ? 0 : 2), { ch: tick % 4 < 2 ? '♪' : '♫', color: GOLD })
    }
  })
}

export const band: Band = input => {
  const { columns, maxRows, tick, step } = input

  if (columns < 24) {
    return null
  }

  const height = Math.min(maxRows, 6)
  const last = height - 1
  const rows: Cell[][] = Array.from({ length: height }, (_, r) =>
    fill(columns, { ch: ' ', bg: r === last ? FLOOR : r === 0 ? CEILING : WALL[Math.min(WALL.length - 1, r - 1)] }),
  )

  if (height >= 2) {
    bunting(rows[0]!, columns, step)
  }
  if (height >= 3) {
    pane(rows, 1, last - 1, columns, step)
    balloons(rows, 1, last - 1, columns, step)
  }
  if (height >= 2) {
    confetti(rows, last - 1, columns, tick)
  }
  floor(rows[last]!, rows[last - 1], input)

  return rows.map((cells, r): BandRow => ({ key: r === last ? 'floor' : r === 0 ? 'ceiling' : `wall${r}`, cells }))
}
