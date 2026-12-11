import { fill, hash, isWide, put, putWide } from '../cells'
import type { Band, BandRow, Cell, LocalTime } from '../types'

// Schwimmen: swimming lessons in the school's indoor pool. Pennants hang
// under the ceiling, big windows show the sky, the teacher paces the edge
// and blows the whistle now and then. Kids swim their lanes: crawl, with
// Schwimmflügel, with a kickboard or a pool noodle. Lane ropes bob and the
// water ripples. At night the hall is dark and the pool lies still.
// More context, more kids in the water.

const CEIL = '#3d4650'
const NIGHT_CEIL = '#1e242b'
const LAMP = '#fff1b8'
const LAMP_OFF = '#5b636d'
const WALL = '#d7ecf4'
const NIGHT_WALL = '#4f5f6b'
const GROUT = '#b3d3e2'
const NIGHT_GROUT = '#42515c'
const FRAME = '#4A4A4A'
const DAY_VIEW = '#8cc8ee'
const NIGHT_VIEW = '#13233d'
const CLOUD = '#ffffff'
const STAR = '#fff4c2'
const DECK = '#e6eef2'
const NIGHT_DECK = '#5e6a74'
const SEAM = '#c4d2da'
const NIGHT_SEAM = '#515c66'
const WATER = ['#1f95cf', '#1a88c0', '#167bb0'] as const
const NIGHT_WATER = ['#0f3a5a', '#0d3452', '#0b2e4a'] as const
const RIPPLE = '#8fdcf5'
const NIGHT_RIPPLE = '#3f6f92'
const SPLASH = '#f4fbff'
const WINGS = '#f28c28'
const BOARD = '#0065ae'
const NOODLE = '#B5007C'
const RED = '#c50c1f'
const YELLOW = '#dedc00'
const WHITE = '#f4f8fb'
const NOTE = '#dedc00'
const BLOCK = '#4A4A4A'
// The brand colours: pennants, towels and the award ribbon on the wall.
const BRAND = ['#0065ae', '#68b022', '#dedc00', '#c50c1f', '#B5007C'] as const
const RIBBON = ['#68b022', '#dedc00', '#c50c1f', '#B5007C'] as const
const HEADS = ['👧', '👦', '🧒'] as const

type RowName = 'ceiling' | 'wall' | 'deck' | 'lane0' | 'rope0' | 'lane1' | 'rope1' | 'lane2' | 'edge'

// Which rows to draw for the height we get: water first, then the far edge, the wall, the ceiling.
export const layout = (maxRows: number): RowName[] => {
  const all: RowName[][] = [
    ['lane0'],
    ['deck', 'lane0'],
    ['deck', 'lane0', 'lane1'],
    ['deck', 'lane0', 'rope0', 'lane1'],
    ['wall', 'deck', 'lane0', 'rope0', 'lane1'],
    ['ceiling', 'wall', 'deck', 'lane0', 'rope0', 'lane1'],
    ['ceiling', 'wall', 'deck', 'lane0', 'rope0', 'lane1', 'edge'],
    ['ceiling', 'wall', 'deck', 'lane0', 'rope0', 'lane1', 'rope1', 'lane2'],
    ['ceiling', 'wall', 'deck', 'lane0', 'rope0', 'lane1', 'rope1', 'lane2', 'edge'],
  ]

  return all[Math.min(Math.max(maxRows, 1), all.length) - 1] as RowName[]
}

// Night from 19:00 to 06:59; no clock reads as a school morning.
export const isNight = (local: LocalTime | null): boolean => local !== null && (local.hour >= 19 || local.hour < 7)

// The whistle blows for 3 ticks every 16 (2 s of every 12 s).
export const whistling = (tick: number): boolean => tick % 16 < 3

// How many kids swim in each lane: more on wide bands and as the context fills.
// At least two, spread over the lap, so one is always in view.
export const swimmersPerLane = (columns: number, fillPct: number): number =>
  Math.max(2, Math.floor(columns / 40)) + (fillPct >= 60 ? 1 : 0)

// The wall clock shows the hour (10 o'clock without a clock).
export const clockFace = (local: LocalTime | null): string => {
  const hour = (local?.hour ?? 10) % 12

  return String.fromCodePoint(hour === 0 ? 0x1f55b : 0x1f550 + hour - 1)
}

const mod = (n: number, m: number): number => ((n % m) + m) % m

// Back and forth between 0 and span, one cell per call of `n`.
const pingPong = (n: number, span: number): number => {
  const m = mod(n, span * 2)

  return m <= span ? m : span * 2 - m
}

// One piece of a swimmer: a narrow glyph or an emoji.
type Piece = { ch: string; color?: string; bold?: boolean }

// A swimmer from back to front, as it moves right. `kind` picks the style.
const swimmer = (kind: number, head: string, tick: number): Piece[] => {
  const trail = { ch: tick % 2 === 0 ? '≈' : '~', color: SPLASH }
  const wake = { ch: tick % 2 === 0 ? '~' : '∼', color: RIPPLE }

  if (kind === 1) {
    return [wake, { ch: '◖', color: WINGS }, { ch: head }, { ch: '◗', color: WINGS }]
  }
  if (kind === 2) {
    return [trail, wake, { ch: head }, { ch: '▬', color: BOARD, bold: true }]
  }
  if (kind === 3) {
    return [wake, { ch: '━', color: NOODLE }, { ch: head }, { ch: '━', color: NOODLE }]
  }
  if (kind === 4) {
    return [trail, wake, { ch: '🏊' }]
  }

  return [trail, wake, { ch: head }]
}

// Mirror a swimmer so it moves left; half circles swap sides.
const mirror = (pieces: Piece[]): Piece[] =>
  [...pieces].reverse().map(p => (p.ch === '◖' ? { ...p, ch: '◗' } : p.ch === '◗' ? { ...p, ch: '◖' } : p))

export const band: Band = input => {
  const { columns, maxRows, tick, step, fill: full, local } = input

  if (columns < 24) {
    return null
  }

  const night = isNight(local)
  const names = layout(maxRows)
  const has = (name: RowName): boolean => names.includes(name)
  const water = night ? NIGHT_WATER : WATER
  const wall = night ? NIGHT_WALL : WALL
  const deck = night ? NIGHT_DECK : DECK
  const ceil = night ? NIGHT_CEIL : CEIL
  const laneBg = (name: RowName): string => water[name === 'lane0' || name === 'rope0' ? 0 : name === 'lane1' || name === 'rope1' ? 1 : 2] as string

  const bgOf = (name: RowName): string =>
    name === 'ceiling' ? ceil : name === 'wall' ? wall : name === 'deck' || name === 'edge' ? deck : laneBg(name)

  const rows: Cell[][] = names.map(name => fill(columns, { ch: ' ', bg: bgOf(name) }))
  const row = (name: RowName): Cell[] | undefined => rows[names.indexOf(name)]

  // Ceiling: lamps and a string of pennants in the brand colours.
  const ceiling = row('ceiling')
  if (ceiling) {
    for (let x = 0; x < columns; x += 1) {
      if (mod(x - 5, 14) === 0) {
        // At night only every third lamp stays on, and dim.
        const on = !night || mod(x - 5, 42) === 0
        ceiling[x] = { ch: '▾', color: on ? LAMP : LAMP_OFF, bg: ceil, bold: on && !night, dim: night }
      } else if (x % 2 === 0) {
        const i = Math.floor(x / 2)
        ceiling[x] = { ch: '▼', color: BRAND[i % BRAND.length] as string, bg: ceil, dim: night || (i + step) % 7 === 0 }
      } else {
        ceiling[x] = { ch: '‿', color: '#9aa4ae', bg: ceil, dim: true }
      }
    }
  }

  // Wall: tiles and big windows with the sky; the ring buoy, the clock and the award ribbon.
  const wallRow = row('wall')
  const clockX = columns - 8
  if (wallRow) {
    const view = night ? NIGHT_VIEW : DAY_VIEW
    for (let x = 0; x < columns; x += 1) {
      const w = mod(x - 3, 16)
      if (w < 8 && x < clockX - 7) {
        if (w === 0 || w === 7) {
          wallRow[x] = { ch: '│', color: FRAME, bg: view, view: true }
        } else {
          const h = hash(x * 13 + 7)
          if (night && h % 5 === 0) {
            wallRow[x] = { ch: h % 3 === 0 ? '⋆' : '·', color: STAR, bg: view, dim: (h + step) % 6 !== 0, star: true, view: true }
          } else {
            wallRow[x] = { ch: ' ', bg: view, view: true }
          }
        }
      } else if (x % 4 === 0) {
        wallRow[x] = { ch: '╎', color: night ? NIGHT_GROUT : GROUT, bg: wall }
      }
    }
    // A cloud drifts past the windows by day.
    if (!night) {
      const cx = mod(Math.floor(step / 2) + 4, Math.max(1, clockX - 8))
      for (let k = 0; k < 3; k += 1) {
        const cell = wallRow[cx + k]
        if (cell !== undefined && cell.ch === ' ' && cell.bg === DAY_VIEW) {
          wallRow[cx + k] = { ch: '▄', color: CLOUD, bg: DAY_VIEW, view: true }
        }
      }
    }
    putWide(wallRow, clockX - 5, '🛟', { bg: wall })
    putWide(wallRow, clockX, clockFace(local), { bg: wall })
    RIBBON.forEach((color, i) => put(wallRow, clockX + 3 + i, { ch: '●', color, bg: wall, dim: night }))
  }

  // Far deck: tile seams, starting blocks, a bench with towels, flip-flops and the teacher.
  const deckRow = row('deck')
  const span = Math.max(4, Math.min(14, Math.floor(columns / 6)))
  const teacherX = 2 + pingPong(step, span)
  if (deckRow) {
    for (let x = 3; x < columns; x += 4) {
      deckRow[x] = { ch: '┊', color: night ? NIGHT_SEAM : SEAM, bg: deck }
    }
    // Starting blocks at the right end, one per lane.
    const lanes = names.filter(n => n.startsWith('lane')).length
    const blocks = Math.min(3, Math.max(1, lanes))
    for (let i = 0; i < blocks; i += 1) {
      const x = columns - 3 - (blocks - 1 - i) * 3
      put(deckRow, x, { ch: '▄', color: BLOCK, bg: deck })
      put(deckRow, x + 1, { ch: String(i + 1), color: BLOCK, bg: deck, bold: true })
    }
    // A bench with towels in the brand colours, then flip-flops.
    const benchX = Math.floor(columns * 0.55)
    if (benchX > teacherX + span + 6 && columns >= 60) {
      for (let k = 0; k < 5; k += 1) {
        put(deckRow, benchX + k, { ch: '▬', color: BRAND[k] as string, bg: deck, dim: night })
      }
      putWide(deckRow, benchX + 6, '🩴', { bg: deck })
    }
    if (!night) {
      // A kid waits at the edge for a turn, by wider bands.
      if (columns >= 80) {
        putWide(deckRow, Math.floor(columns * 0.4), HEADS[step % 3] as string, { bg: deck })
      }
      putWide(deckRow, teacherX, '🧑', { bg: deck })
      if (whistling(tick)) {
        put(deckRow, teacherX + 2, { ch: '◂', color: '#9aa4ae', bg: deck })
        put(deckRow, teacherX + 3, { ch: tick % 2 === 0 ? '♪' : '♫', color: NOTE, bg: deck, bold: true })
      }
    }
  }
  // The whistle's notes rise to the wall above the teacher.
  if (wallRow && !night && whistling(tick)) {
    const x = teacherX + 3 + (tick % 16)
    const cell = wallRow[x]
    put(wallRow, x, { ch: tick % 16 === 1 ? '♫' : '♪', color: NOTE, bg: cell?.bg ?? wall, bold: true, view: cell?.view })
  }

  // Water: ripples drifting with the swimmers, a glint of the lamps.
  const laneNames: RowName[] = ['lane0', 'lane1', 'lane2']
  const ripple = night ? NIGHT_RIPPLE : RIPPLE
  laneNames.forEach((name, lane) => {
    const cells = row(name)
    if (!cells) {
      return
    }
    const bg = laneBg(name)
    const dir = lane % 2 === 0 ? 1 : -1
    const drift = night ? Math.floor(step / 2) : Math.floor(tick / 2)
    for (let x = 0; x < columns; x += 1) {
      const h = hash(lane * 977 + mod(x - dir * drift, 101))
      if (h % 9 === 0) {
        cells[x] = { ch: h % 2 === 0 ? '~' : '∼', color: ripple, bg, dim: true }
      } else if (!night && h % 53 === 1) {
        cells[x] = { ch: '·', color: SPLASH, bg }
      }
    }

    // The kids. Nobody swims at night.
    if (night) {
      return
    }
    const count = swimmersPerLane(columns, full)
    const track = columns + 12
    const period = 2 + lane
    for (let i = 0; i < count; i += 1) {
      const h = hash(lane * 31 + i * 7 + 3)
      let kind = h % 5
      // The swimmer emoji faces left, so it only swims leftwards.
      if (kind === 4 && dir === 1) {
        kind = 0
      }
      const forward = swimmer(kind, HEADS[(h >>> 5) % HEADS.length] as string, tick + i)
      const pieces = dir === 1 ? forward : mirror(forward)
      const start = Math.floor((i * track) / count) + ((h >>> 9) % 5)
      let x = mod(start + dir * Math.floor(tick / period), track) - 6
      for (const p of pieces) {
        if (isWide(p.ch)) {
          putWide(cells, x, p.ch, { bg })
          x += 2
        } else {
          put(cells, x, { ch: p.ch, color: p.color, bg, bold: p.bold })
          x += 1
        }
      }
    }
  })

  // Lane ropes: red floats near the ends, yellow and white between; a wave runs along them.
  ;(['rope0', 'rope1'] as RowName[]).forEach((name, k) => {
    const cells = row(name)
    if (!cells) {
      return
    }
    const bg = laneBg(name)
    for (let x = 0; x < columns; x += 1) {
      const end = x < 4 || x >= columns - 4
      const color = end ? RED : x % 2 === 0 ? YELLOW : WHITE
      const wave = mod(x - Math.floor(tick / (night ? 4 : 1)) - k * 5, 9) < 2
      cells[x] = { ch: wave && !night ? '•' : '●', color, bg, dim: night }
    }
  })

  // Near edge: a ladder, kickboards and a forgotten towel.
  const edge = row('edge')
  if (edge) {
    for (let x = 1; x < columns; x += 4) {
      edge[x] = { ch: '┊', color: night ? NIGHT_SEAM : SEAM, bg: deck }
    }
    const ladder = Math.floor(columns * 0.25)
    put(edge, ladder, { ch: '╨', color: FRAME, bg: deck })
    put(edge, ladder + 2, { ch: '╨', color: FRAME, bg: deck })
    const boards = Math.floor(columns * 0.7)
    for (let k = 0; k < 3; k += 1) {
      put(edge, boards + k, { ch: '▰', color: k === 1 ? '#68b022' : BOARD, bg: deck })
    }
    for (let k = 0; k < 4; k += 1) {
      put(edge, boards + 6 + k, { ch: ' ', bg: k % 2 === 0 ? NOODLE : '#f2a6d4' })
    }
  }

  return rows.map((cells, r): BandRow => ({ key: names[r] as string, cells }))
}
