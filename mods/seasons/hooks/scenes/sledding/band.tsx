import { fill, hash, put, putWide } from '../cells'
import type { Band, Cell, LocalTime } from '../types'

// Calm winter: children sled down a hill, pull their sleds back up and
// throw snowballs on the flat ground. At night the hill is empty.

// The night sky, top to horizon.
const SKY = ['#1b2138', '#20283f', '#262f4a', '#29324e', '#2c3653', '#303a58'] as const
const STAR = '#fff4c2'
const SNOW = '#e6eef5'
const FLAKE = '#dfe8f2'
// Sled tracks and the spray behind a sled.
const TRACK = '#aab4c0'
const PINE = '#2e8b57'
const ROPE = '#7a4a2a'
// A snowball: white in the sky, grey-blue against the snow.
const BALL_SKY = '#f4f8fb'
const BALL_SNOW = '#7d8ea3'
const LAMP = '#ffd36b'
const POST = '#5a6478'

// More rows only make the hill taller; past this it is enough.
const MAX_ROWS = 7

// Children are out from 7:00 until 21:00. No clock counts as evening.
export const kidsOut = (local: LocalTime | null): boolean => local === null || (local.hour >= 7 && local.hour < 21)

export const band: Band = input => {
  const { columns: w, tick, step, fill: full, local } = input

  if (w < 24) {
    return null
  }

  const rows = Math.min(input.maxRows, MAX_ROWS)
  const out = kidsOut(local)
  // Heights in half cells from the top: a cell has a top and a bottom half.
  const flat = 2 * rows - 2
  const peak = Math.max(1, Math.round(rows * 0.6))
  const peakX = Math.round(w * 0.16)
  const footX = Math.round(w * 0.55)
  const sky = (r: number): string => SKY[Math.round((r * (SKY.length - 1)) / Math.max(1, rows - 1))] as string

  // Where the snow starts at column x: a gentle back side, a long run down to the right.
  const surface = (x: number): number => {
    if (x <= peakX) {
      return Math.min(flat, peak + Math.floor((peakX - x) / 3))
    }
    if (x >= footX) {
      return flat
    }

    const t = (x - peakX) / (footX - peakX)

    return peak + Math.round(t * t * (3 - 2 * t) * (flat - peak))
  }
  // The row a figure stands in: the first cell at column x that holds snow.
  const top = (x: number): number => Math.min(rows - 1, Math.floor(surface(Math.max(0, Math.min(w - 1, x))) / 2))

  const grid: Cell[][] = Array.from({ length: rows }, (_, r) => {
    const cells = fill(w, { ch: ' ', bg: sky(r) })

    for (let x = 0; x < w; x += 1) {
      const s = surface(x)
      const upper = 2 * r < s ? sky(r) : SNOW
      const lower = 2 * r + 1 < s ? sky(r) : SNOW

      cells[x] = upper === lower ? { ch: ' ', bg: upper } : { ch: '▄', color: lower, bg: upper }
    }

    return cells
  })
  const isSky = (r: number, x: number): boolean => 2 * r + 1 < surface(x)
  // Behind a figure: the sky only where the cell has no snow at all.
  const behind = (r: number, x: number): string => (isSky(r, x) ? sky(r) : SNOW)
  const at = (r: number, x: number, cell: Cell): void => {
    const row = grid[r]

    if (row !== undefined) {
      put(row, x, cell)
    }
  }
  const wide = (r: number, x: number, ch: string): void => {
    const row = grid[r]

    if (row !== undefined && x >= 0) {
      putWide(row, x, ch, { bg: isSky(r, x) && isSky(r, x + 1) ? sky(r) : SNOW })
    }
  }

  // Stars that twinkle slowly.
  for (let r = 0; r < rows - 1; r += 1) {
    for (let x = 0; x < w; x += 1) {
      const h = hash(r * 997 + x * 31 + 5)

      if (h % 17 === 0 && isSky(r, x)) {
        at(r, x, { ch: h % 3 === 0 ? '·' : '⋆', color: STAR, bg: sky(r), dim: (h + step) % 6 !== 0, star: true })
      }
    }
  }

  // The moon, top right.
  wide(0, w - 4, '🌙')

  // Sled tracks down the slope, below the surface cells.
  if (rows >= 3) {
    for (let x = peakX + 3; x < footX; x += 4) {
      const r = top(x) + 1

      if (r < rows && surface(x) % 2 === 0) {
        at(r, x, { ch: '╲', color: TRACK, bg: SNOW })
      }
    }
  }

  // Pines on the back of the hill and at the far right.
  const pines = [Math.round(w * 0.04), Math.round(w * 0.09), w - 13, w - 10]

  for (const x of pines) {
    const r = top(x) - 1

    if (r >= 0 && isSky(r, x) && isSky(r, x + 1)) {
      at(r, x, { ch: '◢', color: PINE, bg: sky(r) })
      at(r, x + 1, { ch: '◣', color: PINE, bg: sky(r) })
    }
  }

  // A lamp post at the top of the run, lit while children are out.
  const lampX = peakX + 2
  const lampRow = top(lampX) - 1

  // It needs two sky rows above the hill top, so it shows from 6 rows.
  if (lampRow >= 1) {
    at(lampRow, lampX, { ch: '│', color: POST, bg: sky(lampRow) })
    at(lampRow - 1, lampX, { ch: out ? '●' : '∘', color: out ? LAMP : POST, bg: sky(lampRow - 1), bold: out })
  }

  // The snowman on the flat ground, right.
  const manX = w - 8

  wide(top(manX), manX, '⛄')

  // The snowball corner, between the sledder's rest spot and the snowman.
  const aX = footX + Math.max(7, Math.round((manX - footX) * 0.15))
  const bX = Math.min(manX - 4, aX + Math.max(8, Math.round((manX - footX) * 0.5)))
  const groundRow = top(footX)

  if (!out) {
    // Night: the sleds wait at the foot of the hill.
    wide(groundRow, footX + 1, '🛷')
    wide(groundRow, footX + 4, '🛷')
  } else {
    // Snowball fight: a ball flies from one child to the other and back.
    if (bX - aX >= 6) {
      wide(groundRow, aX, '🧒')
      wide(groundRow, bX, '👧')

      const span = bX - aX - 3
      const t = tick % (2 * span + 2)
      const along = t <= span ? t : 2 * span + 1 - t
      const ballX = t <= span ? aX + 2 + along : bX - 1 - (span - along)
      const lift = rows >= 3 && along > span * 0.2 && along < span * 0.8 ? 1 : 0
      const ballRow = groundRow - lift

      if (ballX > aX + 1 && ballX < bX) {
        at(ballRow, ballX, { ch: '●', color: lift ? BALL_SKY : BALL_SNOW, bg: lift ? sky(ballRow) : SNOW })
      }
    }

    // A sledder rides down, glides out a little, then gets off for a while.
    const run = footX + 1 - peakX
    const ride = (tick + 11) % (run + 8)
    const rideX = peakX + Math.min(ride, run)
    const riding = ride <= run

    // A child pulls a sled up the hill, one column every two ticks.
    // It steps aside (is not drawn) while the sledder passes it.
    const climb = footX - 6 - (peakX + 2)
    const up = Math.floor(tick / 2) % (climb + 6)
    const climbX = footX - 6 - up
    const passing = riding && rideX - 3 <= climbX + 5 && rideX + 1 >= climbX - 1

    if (up < climb && !passing) {
      // The child, rope and sled share the sled's row, so they stay together.
      const x = climbX
      const r = top(x + 3)

      wide(r, x, '🧒')
      at(r, x + 2, { ch: '─', color: ROPE, bg: behind(r, x + 2) })
      wide(r, x + 3, '🛷')
    }

    if (riding) {
      // The child sits behind the sled, on the sled's row.
      const x = rideX
      const r = top(x)

      wide(r, x - 2, '👦')
      wide(r, x, '🛷')
      if (ride > 1) {
        at(r, x - 3, { ch: '∗', color: TRACK, bg: behind(r, x - 3) })
      }
    } else {
      wide(top(rideX), rideX, '🛷')
      wide(top(rideX + 2), rideX + 2, '👦')
    }
  }

  // Falling snow: more as the context fills.
  for (let x = 0; x < w; x += 1) {
    const h = hash(x * 131 + 77)

    if (h % 100 < 4 + full / 8) {
      const r = (Math.floor(tick / 2) + (h >>> 8)) % rows
      const cell = grid[r]?.[x]

      if (cell !== undefined && cell.ch === ' ' && isSky(r, x)) {
        at(r, x, { ch: h % 2 === 0 ? '·' : '❅', color: FLAKE, bg: sky(r), dim: true })
      }
    }
  }

  return grid.map((cells, r) => ({ key: `sled${r}`, cells }))
}
