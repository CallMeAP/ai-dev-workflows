import { fill, hash, put, putText, putWide } from '../cells'
import type { Band, BandRow, Cell } from '../types'

// Café in the rain: inside a Viennese café, looking out of the big window.
// Rain runs past the glass, people with umbrellas walk by, the houses across
// the street glow at night. On the marble table: a Melange with steam, a
// Kipferl and the newspaper, under a warm hanging lamp. More context, more
// rain, and the Kipferl gets eaten.

// Rain sky by night and by day, top to horizon (navy family).
const NIGHT_SKY = ['#1b2138', '#20283f', '#262f4a', '#29324e', '#2c3653', '#303a58'] as const
const DAY_SKY = ['#272e45', '#2b334b', '#2f3851', '#333d57', '#37425d', '#3b4763'] as const
const RAIN = '#8fb0d8'
const DROP = '#b8d4ee'
const FRAME = '#4a2c14'
const WALL = '#5a2a2a'
const DAMASK = '#e3b23c'
const HOUSE = '#222a40'
const LIT = '#ffd36b'
const CORD = '#2a1a10'
const SHADE = '#c98a2e'
const LAMP = '#ffd36b'
const MARBLE = '#cfc6b4'
const MARBLE_WARM = '#e6d3a8'
const VEIN = '#a89f8e'
const PAPER = '#efe9da'
const INK = '#3a3a44'
const STEAM = '#f4f1ea'
// The cup, drawn dark so it shows on the marble where the glyph is not in colour.
const CUP = '#5e3a20'
const CRUMB = '#c08a52'
const BENCH = '#6e1f2a'
const TUFT = '#9a3a48'
const WOOD = '#3a2212'

const mod = (n: number, m: number): number => ((n % m) + m) % m

export const band: Band = input => {
  const { columns, maxRows, tick, step, fill: full, local } = input

  if (columns < 24) {
    return null
  }

  const total = Math.min(maxRows, 8)
  // From the bottom: the red velvet bench (5+ rows), the table, the window.
  const bench = total >= 5 ? 1 : 0
  const glass = total - 1 - bench
  const day = local !== null && local.hour >= 8 && local.hour < 17
  const sky = day ? DAY_SKY : NIGHT_SKY
  const bgOf = (r: number): string => sky[glass <= 1 ? 5 : Math.round((r * 5) / (glass - 1))] as string

  // Wall on both sides, the window between; mullions split the glass.
  const wall = Math.max(2, Math.round(columns * 0.06))
  const left = wall
  const right = columns - 1 - wall
  const panes = columns >= 60 ? 3 : 2
  const frames = new Set([left, right])
  for (let p = 1; p < panes; p += 1) {
    frames.add(left + Math.round(((right - left) * p) / panes))
  }
  const isGlass = (x: number): boolean => x > left && x < right && !frames.has(x)

  // Where things stand on the table: cup, lamp and paper in the middle of one
  // pane (the middle one of three, the left one of two), so the lamp shade and
  // the steam never touch a mullion and the lamp lights the cup and the paper.
  const edges = [...frames].sort((a, b) => a - b)
  const pane = panes === 3 ? 1 : 0
  const paneA = (edges[pane] as number) + 1
  const paneB = (edges[pane + 1] as number) - 1
  const cupX = paneA + Math.max(0, Math.floor((paneB - paneA + 1 - 6) / 2))
  const lampX = cupX + 4
  const paperX = cupX + 6
  const kipferlX = Math.max(left, cupX - 5)

  const rows: Cell[][] = Array.from({ length: glass }, (_, r) => {
    const bg = bgOf(r)

    return Array.from({ length: columns }, (_, x): Cell => {
      if (frames.has(x)) {
        return { ch: '█', color: FRAME }
      }
      if (!isGlass(x)) {
        // Damask wallpaper: a small gold dot on every other cell.
        return mod(x + r, 2) === 0 ? { ch: '·', color: DAMASK, bg: WALL, dim: true } : { ch: ' ', bg: WALL }
      }

      return { ch: ' ', bg }
    })
  })

  // The houses across the street, on the lowest window row: house fronts of
  // 3-5 cells, tall ones with a window or two that is lit at night.
  if (glass >= 2) {
    const r = glass - 1
    const cells = rows[r] as Cell[]
    let x = left + 1
    for (let b = 0; x < right; b += 1) {
      const h = hash(b * 13 + 7)
      const w = 3 + (h % 3)
      const tall = h % 3 !== 0
      for (let i = 0; i < w && x + i < right; i += 1) {
        const at = x + i
        if (!isGlass(at)) {
          continue
        }
        if (!tall) {
          cells[at] = { ch: '▄', color: HOUSE, bg: bgOf(r) }
        } else if ((i === 1 || (w >= 5 && i === w - 2)) && !day && hash(b * 5 + i) % 2 === 0) {
          cells[at] = { ch: '▗', color: LIT, bg: HOUSE, dim: hash(b + i) % 3 === 0 }
        } else {
          cells[at] = { ch: ' ', bg: HOUSE }
        }
      }
      // A one-cell gap (sky) between some houses.
      x += w + (h % 4 === 0 ? 1 : 0)
    }
  }

  // Rain falls past the glass, slanted a little; heavier as the context fills.
  if (glass >= 1) {
    const drops = Math.round((right - left) * glass * (0.05 + full * 0.0012))
    for (let k = 0; k < drops; k += 1) {
      const h = hash(k * 7 + 3)
      const r = mod(((h >>> 8) % glass) + tick, glass)
      const x = left + 1 + mod((h % (right - left)) - tick, right - left - 1)
      const cells = rows[r] as Cell[]
      if (isGlass(x) && cells[x]?.ch === ' ') {
        cells[x] = { ch: k % 4 === 0 ? '│' : '╱', color: RAIN, bg: cells[x]?.bg ?? bgOf(r), dim: k % 3 !== 0 }
      }
    }

    // Drops on the glass, sliding down slowly.
    for (let k = 0; k < Math.round((right - left) / 9); k += 1) {
      const h = hash(k * 31 + 17)
      const x = left + 1 + (h % (right - left - 1))
      const r = mod(((h >>> 9) % glass) + Math.floor((step + (h % 7)) / 2), glass)
      const cells = rows[r] as Cell[]
      if (isGlass(x) && cells[x]?.ch === ' ') {
        cells[x] = { ch: h % 2 === 0 ? '°' : '∘', color: DROP, bg: cells[x]?.bg ?? bgOf(r) }
      }
    }
  }

  // People with umbrellas walk past, along the lowest window row.
  if (glass >= 1) {
    const r = glass - 1
    const cells = rows[r] as Cell[]
    const span = right - left + 24
    for (let k = 0; k < (columns >= 100 ? 2 : 1); k += 1) {
      const x = left - 12 + mod(Math.floor(tick / 2) + k * Math.round(span / 2), span)
      if (isGlass(x) && isGlass(x + 1)) {
        putWide(cells, x, '☔', { color: RAIN, bg: cells[x]?.bg ?? bgOf(r) })
      }
    }
  }

  // The hanging lamp inside the café: cord from the top, the shade one row
  // above the houses when there is room, so it does not read as a street lamp.
  if (glass >= 1 && isGlass(lampX - 1) && isGlass(lampX + 1)) {
    const shadeRow = glass >= 3 ? glass - 2 : glass - 1
    for (let r = 0; r < shadeRow; r += 1) {
      put(rows[r] as Cell[], lampX, { ch: '│', color: CORD, bg: bgOf(r) })
    }
    const cells = rows[shadeRow] as Cell[]
    put(cells, lampX - 1, { ch: '◢', color: SHADE, bg: bgOf(shadeRow) })
    put(cells, lampX, { ch: '█', color: LAMP })
    put(cells, lampX + 1, { ch: '◣', color: SHADE, bg: bgOf(shadeRow) })
  }

  // Steam over the Melange, curling with the tick.
  if (glass >= 1) {
    const r = glass - 1
    const cells = rows[r] as Cell[]
    const x = cupX + mod(Math.floor(tick / 2), 2)
    if (isGlass(x)) {
      put(cells, x, { ch: tick % 4 < 2 ? '~' : '∘', color: STEAM, bg: cells[x]?.bg ?? bgOf(r), dim: true })
    }
    const upX = cupX + 1 - mod(Math.floor(tick / 2), 2)
    if (glass >= 2 && isGlass(upX)) {
      const up = rows[r - 1] as Cell[]
      put(up, upX, { ch: '·', color: STEAM, bg: bgOf(r - 1), dim: true })
    }
  }

  // The marble table: warm under the lamp, wood at the ends.
  const table = Array.from({ length: columns }, (_, x): Cell => {
    if (x < left || x > right) {
      return { ch: ' ', bg: WOOD }
    }
    const warm = Math.abs(x - lampX) <= Math.max(4, Math.round(columns * 0.05))
    const bg = warm ? MARBLE_WARM : MARBLE

    return hash(x * 29 + 3) % 9 === 0 ? { ch: '╱', color: VEIN, bg, dim: true } : { ch: ' ', bg }
  })
  const tableBg = (x: number): string => table[x]?.bg ?? MARBLE

  // The Kipferl on its plate; crumbs only once the context is nearly full.
  if (full >= 80) {
    put(table, kipferlX, { ch: '∘', color: CRUMB, bg: tableBg(kipferlX) })
    put(table, kipferlX + 1, { ch: '·', color: CRUMB, bg: tableBg(kipferlX + 1) })
  } else {
    putWide(table, kipferlX, '🥐', { bg: tableBg(kipferlX) })
  }
  putWide(table, cupX, '☕', { color: CUP, bg: tableBg(cupX) })
  putWide(table, paperX, '📰', { bg: tableBg(paperX) })
  // On a wider band the paper lies open: a headline in a block of newsprint.
  if (columns >= 70) {
    const title = 'ZEITUNG'
    for (let i = -1; i <= title.length; i += 1) {
      put(table, paperX + 3 + i, { ch: ' ', bg: PAPER })
    }
    putText(table, paperX + 3, title, { color: INK, bg: PAPER, bold: true })
  }

  const result: BandRow[] = rows.map((cells, r) => ({ key: `glass${r}`, cells }))
  result.push({ key: 'table', cells: table })

  // The red velvet bench along the wall, buttoned.
  if (bench === 1) {
    const cells = fill(columns, { ch: ' ', bg: BENCH })
    for (let x = 0; x < columns; x += 1) {
      if (x < left || x > right) {
        cells[x] = { ch: '│', color: FRAME, bg: WOOD }
      } else if (mod(x - left, 4) === 2) {
        cells[x] = { ch: '·', color: TUFT, bg: BENCH }
      }
    }
    result.push({ key: 'bench', cells })
  }

  return result
}
