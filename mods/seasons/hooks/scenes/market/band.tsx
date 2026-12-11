// The Christmas market band: wooden stalls with lights, Glühwein steam,
// Lebkuchen hearts, a turning carousel, people strolling and, now and then,
// a brass band. Closed (shutters down, dark) from 22:00 to 10:00.
import { fill, hash, put, putText, putWide } from '../cells'
import type { Band, BandRow, Cell, LocalTime } from '../types'

const SKY = ['#1b2138', '#20283f', '#262f4a', '#29324e', '#2c3653', '#303a58']
const BACK = '#262e45'
const STREET = '#aab4c0'
const PRINT = '#8e99a8'
const SNOW = '#e6eef5'
const STAR = '#fff4c2'
const GOLD = '#e3b23c'
const WARM = '#ffd36b'
const BULBS = ['#d7263d', '#2e8b57', '#e3b23c', '#9fd8ef', '#c45ab3']
const OFF = '#4a4048'
const ROOF = '#a33a3a'
const CREAM = '#e8d6a8'
const WALL = '#7a4a2a'
const FRAME = '#4a2c14'
const INSIDE = '#5a3418'
const SHUTTER = '#5e3a20'
const STEAM = '#c8d0dc'
const RIDE = '#3a2a3e'
const BRASS = '#b8862b'

type Layer = 'lights' | 'sky' | 'roof' | 'inside' | 'counter' | 'ground'
type Ware = 'punsch' | 'heart' | 'maroni' | 'baubles' | 'candles'
type Part =
  | { kind: 'stall'; w: number; ware: Ware; sign: string }
  | { kind: 'carousel'; w: number }
  | { kind: 'square'; w: number }
  | { kind: 'gap'; w: number }

// The street from left to right; it repeats on wide terminals.
const STREET_PARTS: Part[] = [
  { kind: 'stall', w: 12, ware: 'punsch', sign: 'Glühwein' },
  { kind: 'gap', w: 3 },
  { kind: 'stall', w: 13, ware: 'heart', sign: 'Lebkuchen' },
  { kind: 'gap', w: 3 },
  { kind: 'carousel', w: 18 },
  { kind: 'gap', w: 2 },
  { kind: 'square', w: 12 },
  { kind: 'stall', w: 11, ware: 'maroni', sign: 'Maroni' },
  { kind: 'gap', w: 3 },
  { kind: 'stall', w: 12, ware: 'baubles', sign: 'Kugeln' },
  { kind: 'gap', w: 3 },
  { kind: 'stall', w: 11, ware: 'candles', sign: 'Kerzen' },
  { kind: 'gap', w: 3 },
  { kind: 'stall', w: 12, ware: 'punsch', sign: 'Punsch' },
  { kind: 'gap', w: 3 },
]

// Which layers show for a given height, top to bottom. Two rows: roof and counter.
const layersFor = (rows: number): Layer[] => {
  const base: Layer[][] = [
    ['counter'],
    ['roof', 'counter'],
    ['roof', 'counter', 'ground'],
    ['sky', 'roof', 'counter', 'ground'],
    ['sky', 'roof', 'inside', 'counter', 'ground'],
    ['lights', 'sky', 'roof', 'inside', 'counter', 'ground'],
    ['lights', 'sky', 'sky', 'roof', 'inside', 'counter', 'ground'],
    ['sky', 'lights', 'sky', 'sky', 'roof', 'inside', 'counter', 'ground'],
  ]

  return base[Math.min(rows, base.length) - 1] as Layer[]
}

// Open from 10:00 to 22:00; with no clock the market is open.
export const isOpen = (local: LocalTime | null): boolean => local === null || (local.hour >= 10 && local.hour < 22)

// The brass band plays for 45 s every 3 minutes.
export const bandPlays = (tick: number, open: boolean): boolean => open && Math.floor(tick / 60) % 4 === 0

type Placed = { part: Part; x: number }

const layout = (columns: number): Placed[] => {
  const placed: Placed[] = []
  let x = 1

  for (let i = 0; x < columns; i += 1) {
    const part = STREET_PARTS[i % STREET_PARTS.length] as Part

    placed.push({ part, x })
    x += part.w
  }

  return placed
}

// Background of a structure row between the stalls.
const gapBg = (layer: Layer): string => (layer === 'roof' ? (SKY[5] as string) : layer === 'ground' ? STREET : BACK)

const drawStall = (row: Cell[], layer: Layer, x0: number, part: Extract<Part, { kind: 'stall' }>, s: Ctx): void => {
  const { w, ware, sign } = part
  const last = x0 + w - 1

  if (layer === 'roof') {
    put(row, x0, { ch: '◢', color: ROOF, bg: gapBg(layer) })
    put(row, last, { ch: '◣', color: ROOF, bg: gapBg(layer) })
    for (let x = x0 + 1; x < last; x += 1) {
      const i = x - x0
      const snowy = i % 2 === 0 && hash(x * 31 + 7) % 100 < s.fill
      const bulb = BULBS[(i + s.step) % BULBS.length] as string

      put(row, x, snowy ? { ch: '▀', color: SNOW, bg: ROOF } : i % 2 === 1 ? { ch: '•', color: s.open ? bulb : OFF, bg: ROOF } : { ch: ' ', bg: ROOF })
    }
  } else if (layer === 'inside') {
    const bg = s.open ? INSIDE : '#2a1a10'

    for (let x = x0; x <= last; x += 1) {
      put(row, x, { ch: ' ', bg: x === x0 || x === last ? FRAME : bg })
    }
    putText(row, x0 + 1 + Math.floor((w - 2 - sign.length) / 2), sign, { color: s.open ? WARM : '#7a6a50', bg, bold: s.open })
  } else if (layer === 'counter') {
    for (let x = x0; x <= last; x += 1) {
      put(row, x, x === x0 || x === last ? { ch: ' ', bg: FRAME } : s.open ? { ch: ' ', bg: WALL } : { ch: '─', color: FRAME, bg: SHUTTER })
    }
    if (s.open) {
      drawWares(row, x0 + 1, w - 2, ware, s)
    }
  }
}

const HEARTS = ['#d7263d', '#c8743a', '#f2a7b8']

const drawWares = (row: Cell[], x0: number, w: number, ware: Ware, s: Ctx): void => {
  for (let i = 0; i < w; i += 1) {
    const x = x0 + i

    if (ware === 'punsch' && i % 3 === 1 && i + 1 < w) {
      putWide(row, x, '☕', { bg: WALL })
    } else if (ware === 'heart' && i % 2 === 1) {
      put(row, x, { ch: '♥', color: HEARTS[(i >> 1) % HEARTS.length] as string, bg: WALL, bold: true })
    } else if (ware === 'maroni' && (i === 1 || i === w - 3)) {
      putWide(row, x, '🌰', { bg: WALL })
    } else if (ware === 'maroni' && i > 3 && i < w - 4) {
      const ember = hash(x * 13 + s.step) % 3

      put(row, x, { ch: ember === 0 ? '∗' : '·', color: ember === 1 ? '#ff5a1f' : '#ff8c1a', bg: WALL })
    } else if (ware === 'baubles' && i % 2 === 0) {
      put(row, x, { ch: '●', color: BULBS[hash(x) % BULBS.length] as string, bg: WALL })
    } else if (ware === 'candles' && i % 2 === 1) {
      put(row, x, { ch: '¡', color: hash(x * 5 + s.step) % 3 === 0 ? '#ffb347' : WARM, bg: WALL })
    }
  }
}

const drawCarousel = (row: Cell[], layer: Layer, x0: number, w: number, s: Ctx, aboveRoof: boolean): void => {
  const last = x0 + w - 1
  // The canopy and poles turn slowly; at night they stand still.
  const turn = s.open ? Math.floor(s.tick / 2) : 0
  const mid = x0 + Math.floor(w / 2)

  if (layer === 'sky' && aboveRoof) {
    put(row, mid, { ch: '▲', color: GOLD, bg: row[mid]?.bg ?? (SKY[5] as string) })
  } else if (layer === 'roof') {
    put(row, x0, { ch: '◢', color: ROOF, bg: gapBg(layer) })
    put(row, last, { ch: '◣', color: ROOF, bg: gapBg(layer) })
    for (let x = x0 + 1; x < last; x += 1) {
      const stripe = Math.floor((x - x0 + turn) / 2) % 2 === 0 ? ROOF : CREAM

      put(row, x, (x - x0 + turn) % 4 === 1 ? { ch: '•', color: s.open ? WARM : OFF, bg: stripe } : { ch: ' ', bg: stripe })
    }
  } else if (layer === 'inside') {
    for (let x = x0 + 1; x < last; x += 1) {
      const pole = (x - x0 + turn) % 4 === 0

      put(row, x, x === mid ? { ch: ' ', bg: BRASS } : pole ? { ch: '│', color: GOLD, bg: RIDE } : { ch: ' ', bg: RIDE })
    }
  } else if (layer === 'counter') {
    for (let x = x0 + 1; x < last; x += 1) {
      put(row, x, { ch: ' ', bg: RIDE })
    }
    // Three horses on a round track: the front half moves right, the back half left.
    const lane = w - 4
    for (let h = 0; h < 3; h += 1) {
      const p = (Math.floor((h * 2 * lane) / 3) + turn) % (2 * lane)
      const at = p < lane ? p : 2 * lane - 1 - p

      putWide(row, x0 + 1 + at, '🎠', { bg: RIDE })
    }
  } else if (layer === 'ground') {
    for (let x = x0; x <= last; x += 1) {
      put(row, x, { ch: '▀', color: BRASS, bg: STREET })
    }
  }
}

// The square between the carousel and the next stall: a tree, and the band when it plays.
const drawSquare = (row: Cell[], layer: Layer, x0: number, w: number, s: Ctx, bandLayer: Layer, layers: Layer[]): void => {
  const above = layers[layers.indexOf(bandLayer) - 1]

  if (layer === 'counter') {
    putWide(row, x0 + w - 3, '🎄', { bg: row[x0 + w - 3]?.bg ?? BACK })
  }
  if (!s.playing) {
    return
  }
  if (layer === bandLayer) {
    const bg = row[x0]?.bg ?? BACK
    ;['🎺', '🥁', '🎷', '🎺'].forEach((ch, i) => putWide(row, x0 + 1 + i * 2, ch, { bg }))
  } else if (layer === above) {
    // Notes drift up from the band.
    for (let i = 0; i < 3; i += 1) {
      const x = x0 + 1 + ((i * 3 + Math.floor(s.tick / 2)) % 6)
      put(row, x, { ch: (s.tick + i) % 2 === 0 ? '♪' : '♫', color: GOLD, bg: row[x]?.bg ?? BACK, bold: true })
    }
  }
}

type Ctx = { tick: number; step: number; phase: number; fill: number; open: boolean; playing: boolean }

const WALKERS = ['🚶', '👫', '🧒', '🚶', '🐕', '👫', '🚶']

// People stroll along the street; they keep off the carousel and leave room around the band.
const drawWalkers = (row: Cell[], columns: number, s: Ctx, placed: Placed[]): void => {
  if (!s.open) {
    return
  }
  const blocked = (x: number): boolean =>
    placed.some(({ part, x: p }) =>
      part.kind === 'carousel' ? x >= p && x < p + part.w : part.kind === 'square' && s.playing && x >= p - 1 && x <= p + 10,
    )
  const span = columns + 6
  const count = Math.max(2, Math.ceil(columns / 16))

  for (let i = 0; i < count; i += 1) {
    const slow = 2 + (i % 2)
    const dir = i % 3 === 0 ? -1 : 1
    const start = hash(i * 97 + 3) % span
    const x = ((((start + dir * Math.floor(s.tick / slow)) % span) + span) % span) - 3
    const ch = WALKERS[i % WALKERS.length] as string

    if (blocked(x) || blocked(x + 1)) {
      continue
    }
    putWide(row, x, ch, { bg: row[x]?.bg ?? STREET })
  }
}

const skyRow = (columns: number, bg: string, r: number, s: Ctx): Cell[] => {
  const row = fill(columns, { ch: ' ', bg })

  for (let x = 0; x < columns; x += 1) {
    const h = hash(r * 1000 + x + 17)

    if (h % 29 === 0) {
      row[x] = { ch: '⋆', color: STAR, bg, dim: (h + s.step) % 5 !== 0, star: true }
    }
  }

  return row
}

// A string of lights across the street.
const lightsRow = (columns: number, bg: string, s: Ctx): Cell[] =>
  Array.from({ length: columns }, (_, x) =>
    x % 4 === 2
      ? { ch: '●', color: s.open ? (BULBS[(Math.floor(x / 4) + s.phase) % BULBS.length] as string) : OFF, bg }
      : { ch: '─', color: '#5a5068', bg },
  )

export const band: Band = input => {
  const { columns, maxRows, tick, step, phase, fill: full, local } = input

  if (columns < 24) {
    return null
  }

  const open = isOpen(local)
  const s: Ctx = { tick, step, phase, fill: full, open, playing: bandPlays(tick, open) }
  const layers = layersFor(maxRows)
  const skyCount = layers.filter(l => l === 'sky' || l === 'lights').length
  const bandLayer: Layer = layers.includes('ground') ? 'ground' : 'counter'
  const placed = layout(columns)
  const rows: Cell[][] = []

  layers.forEach((layer, r) => {
    let row: Cell[]

    if (layer === 'sky' || layer === 'lights') {
      const bg = SKY[Math.max(0, 6 - skyCount + r)] as string

      row = layer === 'lights' ? lightsRow(columns, bg, s) : skyRow(columns, bg, r, s)
    } else {
      row = fill(columns, { ch: ' ', bg: gapBg(layer) })
      if (layer === 'ground') {
        for (let x = 0; x < columns; x += 1) {
          if (hash(x * 7 + 1) % 9 === 0) {
            row[x] = { ch: '·', color: PRINT, bg: STREET }
          }
        }
      }
    }

    const aboveRoof = layers[r + 1] === 'roof'
    for (const { part, x } of placed) {
      if (part.kind === 'stall') {
        drawStall(row, layer, x, part, s)
        // Glühwein steam rises from the punsch stalls into the sky above the roof.
        const lift = layers.indexOf('roof') - r

        if (layer === 'sky' && part.ware === 'punsch' && open && lift <= 2) {

          for (const mug of [2, 8]) {
            // One wiggle moves up the rows, so the plume rises.
            const drift = (hash(Math.floor(tick / 2) - lift + x + mug) % 3) - 1
            const sx = x + mug + drift

            put(row, sx, { ch: lift === 1 ? '~' : '∘', color: STEAM, bg: row[sx]?.bg ?? BACK })
          }
        }
      } else if (part.kind === 'carousel') {
        drawCarousel(row, layer, x, part.w, s, aboveRoof)
      }
    }
    if (layer === 'ground') {
      drawWalkers(row, columns, s, placed)
    }
    for (const { part, x } of placed) {
      if (part.kind === 'square') {
        drawSquare(row, layer, x, part.w, s, bandLayer, layers)
      }
    }
    rows.push(row)
  })

  return rows.map((cells, r): BandRow => ({ key: `market-${layers[r]}-${r}`, cells }))
}
