import { hash, put, putWide } from '../cells'
import type { Band, Cell, LocalTime } from '../types'

// Almabtrieb: decorated cows come down from the alp on the right, along the
// road into the village on the left. Bells ring above them. At night the cows
// rest by the road and the village windows are lit.

const DAY_SKY = ['#25345c', '#2b3c66', '#31446f', '#384c77', '#3f557f', '#465d86'] as const
const NIGHT_SKY = ['#1b2138', '#20283f', '#262f4a', '#29324e', '#2c3653', '#303a58'] as const
const STAR = '#fff4c2'
const SUN = '#ffd36b'
const LARCH = '#d9a531'
const PINE = '#1f5c3a'
const DOME = '#2f5a3a'

// Colours of the land and the village: by day, and darker at night.
const LAND = {
  day: { snow: '#dfe6ee', rock: '#5a6178', alm: '#3f6e3a', larch: LARCH, roof: '#a33a3a', wood: '#7a4a2a', plaster: '#e8dcc4', dome: DOME },
  night: { snow: '#8e97ab', rock: '#363c52', alm: '#25402a', larch: '#8a6a2a', roof: '#6a2a30', wood: '#4a2e1c', plaster: '#9a927f', dome: '#22402c' },
} as const
const GOLD = '#e3b23c'
const GERANIUM = '#d7263d'
const NOTE = '#f2d27a'
const FLOWERS = ['#d7263d', '#e3b23c', '#9fd8ef', '#c45ab3'] as const

// More rows only make the mountains taller; past this it is enough.
const MAX_ROWS = 7
// Cells from one cow to the next in the procession.
const GAP = 6

// The cows walk from 7:00 until 20:00. No clock counts as day.
export const cowsOut = (local: LocalTime | null): boolean => local === null || (local.hour >= 7 && local.hour < 20)

// More cows come down as the context fills: 3 to 7.
export const herdSize = (full: number): number => 3 + Math.min(4, Math.floor(full / 25))

export const band: Band = input => {
  const { columns: w, tick, step, fill: full, local } = input

  if (w < 24) {
    return null
  }

  const rows = Math.min(input.maxRows, MAX_ROWS)
  const day = cowsOut(local)
  const palette = day ? DAY_SKY : NIGHT_SKY
  // The road is the last row; from 5 rows a strip of meadow lies in front of it.
  const road = rows >= 5 ? rows - 2 : rows - 1
  const sky = (r: number): string => palette[Math.round((r * (palette.length - 1)) / Math.max(1, rows - 1))] as string
  const { snow: SNOW, rock: ROCK, alm: ALM, roof: ROOF, wood: WOOD, plaster: PLASTER } = day ? LAND.day : LAND.night

  // The mountains, in half cells from the top: a jagged range on the right,
  // low hills behind the village on the left. Each peak drops one half cell
  // per column, so the slopes read as slopes.
  const half = 2 * road
  // A peak every few columns from 40 % of the width, so the range has no gaps on wide bands.
  const peaks = Array.from({ length: Math.ceil((w * 0.6) / 4.5) + 1 }, (_, i) => {
    const tall = 0.6 + (hash(i * 53 + 9) % 40) / 100

    return [w * 0.4 + i * 4.5, Math.round(half * (1 - tall))] as const
  })
  // Worked out once per column, as it is read for every cell.
  const tops = Array.from({ length: w }, (_, x) =>
    Math.min(half, Math.round(half * 0.75 + Math.abs(x / w - 0.25) * half * 0.4), ...peaks.map(([px, top]) => Math.round(top + Math.abs(x - px)))),
  )
  const surface = (x: number): number => tops[x] ?? half
  // Snow caps on the high peaks, rock below, the green alp lower down.
  const rock = (hc: number): string => (hc < Math.max(1, half * 0.35) ? SNOW : hc < half * 0.6 ? ROCK : ALM)
  const look = (r: number, x: number, hc: number): string => (hc < surface(x) ? sky(r) : rock(hc))

  const grid: Cell[][] = Array.from({ length: rows }, (_, r) => {
    if (r < road) {
      return Array.from({ length: w }, (_, x) => {
        const upper = look(r, x, 2 * r)
        const lower = look(r, x, 2 * r + 1)

        return upper === lower ? { ch: ' ', bg: upper } : { ch: '▄', color: lower, bg: upper }
      })
    }
    if (r === road) {
      // The dirt road, with a few pebbles.
      return Array.from({ length: w }, (_, x) =>
        hash(x * 17 + 3) % 9 === 0 ? { ch: '·', color: '#9a8a68', bg: day ? '#6b5a3e' : '#4a3f30' } : { ch: ' ', bg: day ? '#6b5a3e' : '#4a3f30' },
      )
    }

    // The meadow in front, with flowers and a fence on the right.
    return Array.from({ length: w }, (_, x) => {
      const bg = day ? '#2f5a2c' : '#1f3a22'
      const h = hash(x * 29 + 11)

      if (x > w * 0.55 && x % 4 !== 1) {
        return { ch: x % 4 === 3 ? '┼' : '─', color: '#9a7a52', bg }
      }

      return h % 7 === 0 ? { ch: '·', color: FLOWERS[h % FLOWERS.length] as string, bg, dim: !day } : { ch: ' ', bg }
    })
  })
  const at = (r: number, x: number, cell: Cell): void => {
    const row = grid[r]

    if (row !== undefined) {
      put(row, x, cell)
    }
  }
  const bgAt = (r: number, x: number): string => grid[r]?.[x]?.bg ?? sky(r)
  const isSky = (r: number, x: number): boolean => r < road && 2 * r + 1 < surface(x)

  // Stars at night.
  if (!day) {
    for (let r = 0; r < road; r += 1) {
      for (let x = 0; x < w; x += 1) {
        const h = hash(r * 997 + x * 31 + 7)

        if (h % 15 === 0 && isSky(r, x)) {
          at(r, x, { ch: h % 3 === 0 ? '·' : '⋆', color: STAR, bg: sky(r), dim: (h + step) % 6 !== 0 })
        }
      }
    }
  }

  // Golden larches on the green slopes.
  for (let r = 0; r < road; r += 1) {
    for (let x = 0; x < w; x += 1) {
      const cell = grid[r]?.[x]

      if (cell?.ch === ' ' && cell.bg === ALM && hash(r * 131 + x * 7) % 4 === 0) {
        at(r, x, { ch: '▲', color: hash(x * 3 + r) % 3 === 0 ? (day ? PINE : '#173f29') : day ? LARCH : LAND.night.larch, bg: ALM })
      }
    }
  }

  // The village on the left: chalets and a church.
  // Columns the village takes, so the bells skip over it.
  const village = new Set<number>()
  const wall = road - 1
  const window: Cell = day ? { ch: '▄', color: GERANIUM, bg: '#3a2f2a' } : { ch: '▄', color: GERANIUM, bg: '#ffd36b' }

  if (wall >= 0 && road >= 2) {
    const roof = wall - 1
    const chalets = [2, 10, 18].filter(x => x + 6 < w * 0.4)

    for (const x0 of chalets) {
      for (let x = x0; x < x0 + 6; x += 1) {
        village.add(x)
        at(wall, x, x === x0 + 1 || x === x0 + 4 ? window : { ch: ' ', bg: x === x0 + 2 || x === x0 + 3 ? WOOD : PLASTER })
      }
      at(roof, x0, { ch: '◢', color: ROOF, bg: bgAt(roof, x0) })
      for (let x = x0 + 1; x < x0 + 5; x += 1) {
        at(roof, x, { ch: ' ', bg: ROOF })
      }
      at(roof, x0 + 5, { ch: '◣', color: ROOF, bg: bgAt(roof, x0 + 5) })
    }

    // The church: a white tower, taller than the chalets, with a green onion dome and a gold cross.
    const cx = chalets.length > 0 ? (chalets[chalets.length - 1] as number) + 8 : 2
    const dome = day ? LAND.day.dome : LAND.night.dome

    if (cx + 2 < w * 0.45) {
      for (let x = cx; x < cx + 2; x += 1) {
        village.add(x)
      }
      if (roof < 1) {
        // Three rows: no room for a tower, so a small church stands by the road.
        putWide(grid[wall] as Cell[], cx, '⛪', { bg: bgAt(wall, cx) })
      } else {
        // One more tower row above the roofs when there is room for the dome on top.
        const top = roof >= 2 ? roof - 1 : roof

        for (let r = top; r <= wall; r += 1) {
          at(r, cx, r === wall ? { ch: '▐', color: '#3a2212', bg: PLASTER } : { ch: ' ', bg: PLASTER })
          at(r, cx + 1, r === wall ? { ch: '▌', color: '#3a2212', bg: PLASTER } : { ch: ' ', bg: PLASTER })
        }
        // The clock face.
        at(top, cx, { ch: '▗', color: GOLD, bg: PLASTER })
        at(top, cx + 1, { ch: '▖', color: GOLD, bg: PLASTER })
        at(top - 1, cx, { ch: '◢', color: dome, bg: bgAt(top - 1, cx) })
        at(top - 1, cx + 1, { ch: '◣', color: dome, bg: bgAt(top - 1, cx + 1) })
        if (top >= 2) {
          at(top - 2, cx, { ch: '┼', color: GOLD, bg: bgAt(top - 2, cx), bold: true })
        }
      }
    }
  } else {
    // Two rows: the village is a house and a church above the road.
    putWide(grid[0] as Cell[], 2, '🏡', { bg: bgAt(0, 2) })
    putWide(grid[0] as Cell[], 5, '⛪', { bg: bgAt(0, 5) })
    for (let x = 2; x < 7; x += 1) {
      village.add(x)
    }
  }

  // The sun by day, the moon at night: in the open sky between the village and the peaks.
  const start = Math.max(Math.round(w * 0.2), (village.size > 0 ? Math.max(...village) : 0) + 4)
  const open = (x: number): boolean => isSky(0, x) && grid[0]?.[x]?.ch === ' '

  for (let x = start; x < w - 2; x += 1) {
    // A clear cell on each side, so it does not touch a peak.
    if (open(x - 1) && open(x) && open(x + 1) && (day || open(x + 2))) {
      if (day) {
        at(0, x, { ch: '●', color: SUN, bg: sky(0), bold: true })
      } else {
        putWide(grid[0] as Cell[], x, '🌙', { bg: sky(0) })
      }
      break
    }
  }

  const roadRow = grid[road] as Cell[]
  const roadBg = (x: number): string => roadRow[x]?.bg ?? '#6b5a3e'
  const cows = herdSize(full)

  if (!day) {
    // Night: the cows rest by the road at the edge of the village, headdresses off.
    // Moved left on narrow bands, so all three fit.
    const rest = Math.min(Math.round(w * 0.45), w - 2 - 2 * GAP)

    for (let i = 0; i < 3; i += 1) {
      putWide(roadRow, rest + i * GAP, '🐄', { bg: roadBg(0) })
    }
    // Now and then one bell rings softly.
    if (step % 3 === 0 && road >= 1) {
      const x = rest + (step % 9 === 0 ? GAP : 0) + 2

      if (isSky(road - 1, x) || grid[road - 1]?.[x]?.ch === ' ') {
        at(road - 1, x, { ch: '♪', color: NOTE, bg: bgAt(road - 1, x), dim: true })
      }
    }
  } else {
    // The procession walks left: a girl leads, the cows follow, then the dog and the herder.
    const length = 4 + cows * GAP + 8
    const loop = w + length + 6
    const headX = w + 4 - (Math.floor(tick / 2) % loop)

    putWide(roadRow, headX - 4, '👧', { bg: roadBg(0) })
    for (let i = 0; i < cows; i += 1) {
      const x = headX + i * GAP

      if (i === 0) {
        // The lead cow wears the big crown of flowers.
        putWide(roadRow, x - 2, '🌻', { bg: roadBg(0) })
      } else {
        put(roadRow, x - 1, { ch: '✶', color: FLOWERS[i % FLOWERS.length] as string, bg: roadBg(0), bold: true })
      }
      putWide(roadRow, x, '🐄', { bg: roadBg(0) })

      // Bells: a note above every other cow, taking turns.
      const nx = x + 1 + ((tick + i) % 2)

      if (road >= 1 && (tick + i) % 4 < 2 && !village.has(nx) && nx >= 0 && nx < w) {
        // Only on open cells (sky, meadow or a tree), never on a half-block edge:
        // if the first row has an edge there, the note goes one row up.
        const high = road >= 3 && (tick + i) % 8 < 4
        const r = [high ? road - 2 : road - 1, high ? road - 1 : road - 2].find(row => {
          const ch = grid[row]?.[nx]?.ch

          return (ch === ' ' || ch === '▲') && grid[row]?.[nx + 1]?.ch !== ''
        })

        if (r !== undefined) {
          at(r, nx, { ch: i % 2 === 0 ? '♪' : '♫', color: NOTE, bg: grid[r]?.[nx]?.bg ?? sky(r) })
        }
      }
    }
    putWide(roadRow, headX + cows * GAP, '🐕', { bg: roadBg(0) })
    putWide(roadRow, headX + cows * GAP + 4, '🧑', { bg: roadBg(0) })
  }

  return grid.map((cells, r) => ({ key: `alm${r}`, cells }))
}
