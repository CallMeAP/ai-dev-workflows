// Heilige Drei Könige: a house with C+M+B chalked on the door, the Sternsinger
// with their star in front of it, and the three kings with their camels
// coming from the right, following the great star.
import { fill, hash, put, putAll, putText, putWide } from '../cells'
import type { Band, Cell, LocalTime } from '../types'

const SKY = ['#1b2138', '#20283f', '#262f4a', '#29324e', '#2c3653', '#303a58']
const GROUND = '#262e45'
const SNOW = '#e6eef5'
const GOLD = '#e3b23c'
const STARLIGHT = '#fff4c2'
const ROOF = '#a33a3a'
const WALL = '#7a4a2a'
const DOOR = '#3a2212'
const WARM = '#ffd36b'
const HILL = '#3a4566'
const CHALK = '#f4f1e8'

// The chalk blessing, Austrian form 20*C+M+B*27: the year that starts (in December, the next one).
export const chalk = (local: LocalTime | null, long: boolean): string => {
  const year = local === null ? 2027 : local.month === 12 ? local.year + 1 : local.year
  const yy = String(year % 100).padStart(2, '0')

  return long ? `${Math.floor(year / 100)}*C+M+B*${yy}` : 'C+M+B'
}

// On 6 January the kings have arrived and stand still beside the house.
const arrived = (local: LocalTime | null): boolean => local !== null && local.month === 1 && local.day === 6

// A sky row with a few stars; the lowest sky row is the lightest.
const skyRow = (columns: number, bg: string, r: number, step: number): Cell[] => {
  const cells = fill(columns, { ch: ' ', bg })

  for (let x = 0; x < columns; x += 1) {
    const h = hash(r * 1000 + x + 31)

    if (h % 17 === 0) {
      cells[x] = { ch: h % 3 === 0 ? '⋆' : '·', color: STARLIGHT, bg, dim: (h + step) % 6 !== 0, star: true }
    }
  }

  return cells
}

// The ground: frozen earth, with more snow the fuller the context is.
const groundRow = (columns: number, full: number): Cell[] =>
  Array.from({ length: columns }, (_, x) =>
    hash(Math.floor(x / 5) + 777) % 100 < full ? { ch: '▂', color: SNOW, bg: GROUND } : { ch: ' ', bg: GROUND },
  )

export const band: Band = ({ columns, maxRows, tick, step, fill: full, local }) => {
  if (columns < 24) {
    return null
  }

  const h = Math.max(1, Math.min(maxRows, 6))
  const ground = h - 1
  const skyBg = (r: number): string => SKY[Math.max(0, SKY.length - h + r)] as string
  const rows: Cell[][] = Array.from({ length: h }, (_, r) =>
    r === ground ? groundRow(columns, full) : skyRow(columns, skyBg(r), r, step),
  )
  const row = (r: number): Cell[] | undefined => (r >= 0 ? rows[r] : undefined)

  // The house on the left with the chalk blessing.
  const text = chalk(local, columns >= 64)
  const doorW = text.length + 2
  const houseW = doorW + 5
  const hx = 2
  const lower = rows[ground] as Cell[]
  const wall: Cell = { ch: ' ', bg: WALL }
  const glow: Cell = { ch: ' ', bg: WARM }
  const roofRow = h >= 4 ? h - 3 : h - 2
  const mid = h >= 4 ? row(h - 2) : undefined

  if (mid) {
    // Tall band: the blessing on the wall above a narrow door, a lit window beside.
    for (let i = 0; i < houseW; i += 1) {
      put(mid, hx + i, wall)
      put(lower, hx + i, wall)
    }
    putText(mid, hx + 2, text, { color: CHALK, bg: WALL, bold: true })
    putAll(mid, hx + doorW + 2, [glow, glow])
    putAll(lower, hx + 1 + Math.floor((doorW - 3) / 2), [{ ch: ' ', bg: DOOR }, { ch: '▪', color: GOLD, bg: DOOR }, { ch: ' ', bg: DOOR }])
    putAll(lower, hx + doorW + 2, [glow, glow])
  } else {
    // Low band: the blessing on a wide door.
    put(lower, hx, wall)
    for (let i = 0; i < doorW; i += 1) {
      put(lower, hx + 1 + i, { ch: ' ', bg: DOOR })
    }
    putText(lower, hx + 2, text, { color: CHALK, bg: DOOR, bold: true })
    putAll(lower, hx + doorW + 1, [wall, glow, glow, wall])
  }

  // The roof, with snow on it.
  const roof = row(roofRow)

  if (roof) {
    const bg = skyBg(roofRow)

    put(roof, hx - 1, { ch: '◢', color: ROOF, bg })
    for (let i = 0; i < houseW; i += 1) {
      put(roof, hx + i, { ch: '▀', color: SNOW, bg: ROOF })
    }
    put(roof, hx + houseW, { ch: '◣', color: ROOF, bg })
  }

  // The Sternsinger at the door; the first holds the star, the others sing.
  const kids = columns >= 60 ? 3 : 2
  const kx = hx + houseW + 2

  for (let i = 0; i < kids; i += 1) {
    putWide(lower, kx + i * 2, '🧒', { bg: GROUND })
  }

  const upper = row(h - 2)

  if (upper) {
    const bg = upper[kx]?.bg ?? GROUND

    putWide(upper, kx, '⭐', { bg })
    for (let i = 1; i < kids; i += 1) {
      if ((step + i) % 3 !== 0) {
        put(upper, kx + i * 2 + 1, { ch: i % 2 === 1 ? '♪' : '♫', color: STARLIGHT, bg, dim: true })
      }
    }
  }

  // The caravan walks left towards the house, one cell every 3 s.
  const start = kx + kids * 2 + 2
  const span = columns - start
  const pairs = span < 4 ? 0 : Math.min(3, Math.max(1, Math.floor((span - 2) / 5)))
  const width = pairs * 5 - 1
  const front = arrived(local) ? start : columns - (step % (span + width))

  for (let i = 0; i < pairs; i += 1) {
    const x = front + i * 5
    const wide = (col: number, ch: string) => {
      if (col >= start && col + 1 < columns) {
        putWide(lower, col, ch, { bg: GROUND })
      }
    }

    wide(x, '🤴')
    wide(x + 2, i === pairs - 1 ? '🐪' : '🐫')
  }

  // Low far hills behind the caravan: rounded, of different heights.
  const hills = h >= 3 ? row(h - 2) : undefined
  const slope = ['▁', '▂', '▃', '▄', '▅']

  if (hills) {
    const bg = skyBg(h - 2)

    for (let x = start; x < columns - 2; ) {
      const w = 5 + 2 * (hash(x + 5) % 3)
      const top = 2 + (hash(x + 7) % 3)
      const gap = 4 + (hash(x + 9) % 9)

      if (x + w < columns) {
        for (let i = 0; i < w; i += 1) {
          put(hills, x + i, { ch: slope[Math.min(top, i, w - 1 - i)] as string, color: HILL, bg })
        }
      }
      x += w + gap
    }
  }

  // The great star ahead of the caravan, with a short shimmering tail.
  const starRow = h >= 4 ? 1 : h >= 2 ? 0 : -1
  const sky = row(starRow)

  if (sky && span >= 8) {
    const bg = skyBg(starRow)
    const sx = Math.min(columns - 6, Math.max(start, front - 3))

    putWide(sky, sx, '🌟', { bg })
    put(sky, sx + 2, { ch: tick % 2 === 0 ? '✧' : '⋆', color: GOLD, bg })
    put(sky, sx + 3, { ch: '·', color: STARLIGHT, bg })
    put(sky, sx + 4, { ch: '˙', color: STARLIGHT, bg, dim: true })
  }

  return rows.map((cells, r) => ({ key: `dk${r}`, cells }))
}

