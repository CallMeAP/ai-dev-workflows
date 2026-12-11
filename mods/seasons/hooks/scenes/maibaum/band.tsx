import { fill, hash, put, putText, putWide } from '../cells'
import type { Band, Cell, LocalTime } from '../types'

// 1 May on the village square: a tall Maibaum with a spruce top, a wreath and
// ribbons. A brass band plays, couples dance round the pole, beer stands on
// the table. At night the dance is over and two lads guard the pole by a
// fire (the Maibaumwache), so nobody steals it.

const SKY = ['#1b2138', '#20283f', '#262f4a', '#29324e', '#2c3653', '#303a58'] as const
// By day: a summer blue, lighter at the horizon.
const DAY_SKY = ['#4a6b96', '#5274a0', '#5b7ea9', '#6488b2', '#6d91ba', '#779bc2'] as const
const STAR = '#fff4c2'
const GOLD = '#e3b23c'
export const SQUARE = '#6e6252'
const COBBLE = '#8a7c68'
const GRASS = '#3f8a4c'
const FAR = '#2b4a3c'
export const POLE = '#e6eef5'
const STRIPE = '#3c6fb0'
const PINE = '#2e8b57'
const WALL = '#e8e0cc'
const INN = '#e0c98f'
// Darker walls at night, so the lit windows stand out.
const WALL_NIGHT = '#8a8272'
const INN_NIGHT = '#8c7a52'
const ROOF = '#a33a3a'
const WINDOW_DAY = '#5b6a8a'
const WINDOW_NIGHT = '#ffd36b'
const TABLE = '#7a4a2a'
const RIBBON = ['#d7263d', '#e3b23c', '#9fd8ef', '#c45ab3', '#f4f8fb'] as const
const FLOWER = ['#e3b23c', '#f4f8fb', '#c45ab3', '#d7263d'] as const

const DANCERS = ['💃', '🕺', '💃', '🕺'] as const
const BAND = ['🎺', '🪗', '🥁'] as const
// More rows only make the pole and sky taller; past this it is enough.
const MAX_ROWS = 7

// The dance runs from 6:00 until 21:00. No clock counts as day.
export const dancing = (local: LocalTime | null): boolean => local === null || (local.hour >= 6 && local.hour < 21)

// The pole's column at band width w.
export const poleAt = (w: number): number => Math.round(w * 0.5)

// How many beer mugs stand on the table: more as the context fills.
export const mugsFor = (full: number): number => 1 + Math.min(3, Math.floor(full / 25))

export const band: Band = input => {
  const { columns: w, tick, step, fill: full, local } = input

  if (w < 24) {
    return null
  }

  const rows = Math.min(input.maxRows, MAX_ROWS)
  const day = dancing(local)
  // The row people stand in; grass with flowers below it from 4 rows.
  const walk = rows >= 4 ? rows - 2 : rows - 1
  const skyNow = day ? DAY_SKY : SKY
  const sky = (r: number): string => skyNow[Math.round((r * (skyNow.length - 1)) / Math.max(1, rows - 1))] as string

  const grid: Cell[][] = Array.from({ length: rows }, (_, r) =>
    fill(w, r === walk ? { ch: ' ', bg: SQUARE } : r > walk ? { ch: ' ', bg: GRASS } : { ch: ' ', bg: sky(r) }),
  )
  const at = (r: number, x: number, cell: Cell): void => {
    const row = grid[r]

    if (row !== undefined) {
      put(row, x, cell)
    }
  }
  const bgAt = (r: number, x: number): string => {
    const cell = grid[r]?.[x]

    // Behind a glyph on a half-filled cell, the lower half wins.
    return cell?.ch === '▄' ? (cell.color ?? sky(r)) : (cell?.bg ?? sky(r))
  }
  const wide = (r: number, x: number, ch: string): void => {
    const row = grid[r]

    if (row !== undefined && x >= 0) {
      putWide(row, x, ch, { bg: bgAt(r, x) })
    }
  }

  // Stars at night.
  if (!day) {
    for (let r = 0; r < walk; r += 1) {
      for (let x = 0; x < w; x += 1) {
        const h = hash(r * 997 + x * 31 + 7)

        if (h % 17 === 0) {
          at(r, x, { ch: h % 3 === 0 ? '·' : '⋆', color: STAR, bg: sky(r), dim: (h + step) % 6 !== 0 })
        }
      }
    }
  }

  // Far hills just above the square, from 3 rows.
  if (walk >= 2) {
    for (let x = 0; x < w; x += 1) {
      if (Math.sin(x * 0.09 + 2) + Math.sin(x * 0.031) * 0.8 > 0.2) {
        at(walk - 1, x, { ch: '▄', color: FAR, bg: sky(walk - 1) })
      }
    }
  }

  // Sun or moon, top left, from 3 rows.
  if (rows >= 3) {
    wide(0, Math.round(w * 0.12), day ? '🌞' : '🌙')
  }

  // A house: walls from `top` down to the square, a red roof above, windows.
  const house = (x0: number, width: number, top: number, wall: string): void => {
    const glass = day ? WINDOW_DAY : WINDOW_NIGHT

    for (let i = 0; i < width; i += 1) {
      const x = x0 + i

      for (let r = Math.max(0, top); r <= walk; r += 1) {
        const window = i % 3 === 1 && i < width - 1 && (r < walk || top === walk)

        at(r, x, window ? { ch: '▐', color: glass, bg: wall } : { ch: ' ', bg: wall })
      }
      if (top - 1 >= 0) {
        const r = top - 1

        at(r, x, i === 0 ? { ch: '◢', color: ROOF, bg: bgAt(r, x) } : i === width - 1 ? { ch: '◣', color: ROOF, bg: bgAt(r, x) } : { ch: ' ', bg: ROOF })
      }
    }
  }
  const top = rows >= 5 ? walk - 1 : walk
  const cx = poleAt(w)
  // How far the dancers stand from the pole.
  const radius = Math.max(3, Math.min(10, Math.round(w * 0.1)))
  const poleCell = (r: number): Cell => (r % 2 === 0 ? { ch: ' ', bg: POLE } : { ch: '▄', color: POLE, bg: STRIPE })

  // A house on the left and the inn on the right, when there is room.
  if (w >= 56) {
    house(1, Math.min(9, Math.round(w * 0.1)), top, day ? WALL : WALL_NIGHT)
  }
  const innW = Math.min(16, Math.round(w * 0.16))
  const innX = w - innW - 1

  if (w >= 40) {
    const inn = day ? INN : INN_NIGHT

    house(innX, innW, top, inn)
    if (top < walk && innW >= 10) {
      putText(grid[top] as Cell[], innX + Math.round((innW - 7) / 2), 'GASTHOF', { color: day ? '#7a4a2a' : '#3a2212', bg: inn, bold: true })
    }
  }

  // Flowers in the grass below the square.
  for (let r = walk + 1; r < rows; r += 1) {
    for (let x = 0; x < w; x += 1) {
      const h = hash(r * 4099 + x * 17 + 11)

      if (h % 9 === 0) {
        at(r, x, { ch: h % 2 === 0 ? '*' : '.', color: FLOWER[(h >>> 4) % FLOWER.length], bg: GRASS })
      }
    }
  }
  // Cobbles on the square.
  for (let x = 0; x < w; x += 1) {
    const h = hash(x * 131 + 5)

    if (h % 7 === 0 && grid[walk]?.[x]?.ch === ' ' && grid[walk]?.[x]?.bg === SQUARE) {
      at(walk, x, { ch: '·', color: COBBLE, bg: SQUARE })
    }
  }

  // The pole: blue and white stripes from the top down to the square.
  // A spruce top above it; the wreath hangs a little lower.
  const tip = rows >= 3 ? 0 : -1
  const wreath = rows >= 3 ? Math.max(1, Math.floor(walk / 2)) : 0

  for (let r = tip + 1; r <= walk; r += 1) {
    at(r, cx, poleCell(r))
  }
  if (tip === 0) {
    at(0, cx - 1, { ch: '◢', color: PINE, bg: sky(0) })
    at(0, cx, { ch: ' ', bg: PINE })
    at(0, cx + 1, { ch: '◣', color: PINE, bg: sky(0) })
  }
  // The wreath: green with gold dots, the pole runs through it.
  for (const dx of [-2, -1, 1, 2]) {
    const x = cx + dx

    at(wreath, x, Math.abs(dx) === 2 ? { ch: dx < 0 ? '(' : ')', color: PINE, bg: bgAt(wreath, x), bold: true } : { ch: '•', color: GOLD, bg: PINE })
  }
  // Ribbons hang from the wreath and flutter outwards, two each side.
  for (let r = wreath + 1; r < walk; r += 1) {
    const d = r - wreath

    for (const side of [-1, 1]) {
      for (let k = 0; k < 2; k += 1) {
        const sway = (tick + k + (side > 0 ? 1 : 0)) % 4 === 0 ? side : 0
        const x = cx + side * (1 + d + k * 2) + sway
        const color = RIBBON[(k * 2 + (side > 0 ? 1 : 0) + d) % RIBBON.length]

        at(r, x, { ch: side < 0 ? '╱' : '╲', color, bg: bgAt(r, x), bold: true })
      }
    }
  }

  // The table stands just left of the inn, with beer mugs. Only when it
  // clears the dancers and the fire watch.
  const mugs = mugsFor(full)
  const tableX = innX - (2 * mugs + 1) - 1

  if (w >= 40 && tableX >= cx + Math.max(10, radius + 2)) {
    for (let i = 0; i < 2 * mugs + 1; i += 1) {
      at(walk, tableX + i, { ch: '▀', color: TABLE, bg: SQUARE })
    }
    if (walk >= 1) {
      for (let i = 0; i < mugs; i += 1) {
        wide(walk - 1, tableX + i * 2, '🍺')
      }
    }
  }

  if (day) {
    // The brass band left of the dancers, notes rising above it. When the
    // band is narrow, the instruments that do not fit on the left drop out.
    const bandX = Math.min(Math.round(w * 0.2), cx - radius - 10)

    BAND.forEach((ch, i) => wide(walk, bandX + i * 3, ch))
    if (walk >= 1) {
      const r = walk - 1 - (step % Math.max(1, walk))
      const nx = bandX + 1 + ((step * 3) % 7)

      if (r >= 0 && grid[r]?.[nx]?.ch === ' ') {
        at(r, nx, { ch: step % 2 === 0 ? '♪' : '♫', color: GOLD, bg: bgAt(r, nx) })
      }
      const r2 = Math.max(0, r - 1)
      const nx2 = bandX + 6 - ((step * 2) % 5)

      if (grid[r2]?.[nx2]?.ch === ' ') {
        at(r2, nx2, { ch: step % 2 === 0 ? '♫' : '♪', color: GOLD, bg: bgAt(r2, nx2), dim: true })
      }
    }

    // Dancers circle the pole: those behind first, the pole, then those in front.
    const spots = DANCERS.map((ch, i) => {
      const a = tick * 0.12 + (i * Math.PI * 2) / DANCERS.length

      return { ch, x: cx + Math.round(Math.cos(a) * radius) - 1, front: Math.sin(a) >= 0 }
    })

    // Keep every dancer in sight: when two meet on the ring, the right one
    // steps aside, so no dancer hides another.
    const byX = [...spots].sort((p, q) => p.x - q.x)

    byX.forEach((s, i) => {
      const left = byX[i - 1]

      if (left !== undefined) {
        s.x = Math.max(s.x, left.x + 2)
      }
    })

    spots.filter(s => !s.front).forEach(s => wide(walk, s.x, s.ch))
    if (spots.every(s => s.x > cx || s.x + 1 < cx || s.front)) {
      at(walk, cx, poleCell(walk))
    }
    spots.filter(s => s.front).forEach(s => wide(walk, s.x, s.ch))
  } else {
    // The Maibaumwache: two lads by a small fire at the foot of the pole.
    const fx = cx + 4

    wide(walk, fx, '🔥')
    wide(walk, fx - 3, '🧔')
    wide(walk, fx + 3, '👨')
    if (walk >= 1 && step % 3 !== 0) {
      at(walk - 1, fx + 1 - (step % 2), { ch: '˙', color: '#ffb347', bg: bgAt(walk - 1, fx + 1 - (step % 2)) })
    }
  }

  // At 2 rows a short title says what it is, when there is room.
  if (rows === 2 && w >= 100) {
    putText(grid[0] as Cell[], Math.round(w * 0.1) + 4, 'Maibaum', { color: GOLD, bg: sky(0), dim: true })
  }

  return grid.map((cells, r) => ({ key: `mai${r}`, cells }))
}
