// The Fasching parade band: colourful town houses, streamers and falling
// confetti, a brass band and costumes marching across the square, and a
// Krapfen stand at the side. From 22:00 to 06:00 the square is quiet:
// confetti on the cobbles, the stand shut, one sweeper about.
import { fill, hash, put, putText, putWide } from '../cells'
import type { Band, BandRow, Cell, LocalTime } from '../types'

const SKY = ['#1b2138', '#20283f', '#262f4a', '#29324e', '#2c3653', '#303a58']
const STAR = '#fff4c2'
const GOLD = '#e3b23c'
const WARM = '#ffd36b'
const DARK_WINDOW = '#3a3550'
const ALLEY = '#1f2438'
const COBBLE = '#4a4f63'
const STONE = '#6a7084'
const CONFETTI = ['#d7263d', '#e3b23c', '#2e8b57', '#9fd8ef', '#c45ab3', '#ff8c1a']
// Pastel house walls with their roof colours.
const HOUSES = [
  { wall: '#c97b63', roof: '#7a3a2a' },
  { wall: '#d9b26a', roof: '#a33a3a' },
  { wall: '#8fae8b', roof: '#5a3a2a' },
  { wall: '#b37da6', roof: '#7a3a2a' },
  { wall: '#7fa3c4', roof: '#a33a3a' },
]
const AWNING = ['#d7263d', '#f4ead8']
const COUNTER = '#7a4a2a'
const SHUTTER = '#5e3a20'

type Layer = 'sky' | 'streamers' | 'roof' | 'facade' | 'parade' | 'ground'

// Which layers show for a given height, top to bottom. Two rows: houses and the parade.
const layersFor = (rows: number): Layer[] => {
  const base: Layer[][] = [
    ['parade'],
    ['facade', 'parade'],
    ['roof', 'facade', 'parade'],
    ['streamers', 'roof', 'facade', 'parade'],
    ['streamers', 'roof', 'facade', 'parade', 'ground'],
    ['sky', 'streamers', 'roof', 'facade', 'parade', 'ground'],
    ['sky', 'sky', 'streamers', 'roof', 'facade', 'parade', 'ground'],
    ['sky', 'sky', 'sky', 'streamers', 'roof', 'facade', 'parade', 'ground'],
  ]

  return base[Math.min(rows, base.length) - 1] as Layer[]
}

// The parade marches from 06:00 to 22:00; with no clock it marches.
export const isParade = (local: LocalTime | null): boolean => local === null || (local.hour >= 6 && local.hour < 22)

// The parade from front (right) to back: the brass band leads, costumes follow.
// Each entry is a glyph and the gap after it; the whole line repeats.
export const MARCHERS: [string, number][] = [
  ['🎺', 0],
  ['🥁', 0],
  ['🎷', 0],
  ['🎺', 3],
  ['🤡', 2],
  ['👸', 2],
  ['🦁', 2],
  ['🧙', 2],
  ['🤠', 2],
  ['🦄', 2],
  ['🎭', 2],
  ['🐉', 2],
  ['🎈', 5],
]
const PARADE_LENGTH = MARCHERS.reduce((sum, [, gap]) => sum + 2 + gap, 0)

// The stand is 12 wide, flush with the right edge.
const STAND_W = 12
const standX = (columns: number): number => columns - STAND_W

type Ctx = { tick: number; step: number; fill: number; parade: boolean; columns: number }

// Houses side by side: width 9 to 12, one dark alley between them.
const houses = (columns: number): { x: number; w: number; look: (typeof HOUSES)[number] }[] => {
  const list = []
  let x = 0

  for (let i = 0; x < columns; i += 1) {
    const w = 9 + (hash(i * 11 + 3) % 4)

    list.push({ x, w, look: HOUSES[i % HOUSES.length] as (typeof HOUSES)[number] })
    x += w + 1
  }

  return list
}

const drawHouses = (row: Cell[], layer: Layer, s: Ctx, roofBg = ALLEY): void => {
  for (const [i, { x, w, look }] of houses(s.columns).entries()) {
    const last = x + w - 1

    if (layer === 'roof') {
      put(row, x, { ch: '◢', color: look.roof, bg: roofBg })
      put(row, last, { ch: '◣', color: look.roof, bg: roofBg })
      for (let c = x + 1; c < last; c += 1) {
        put(row, c, { ch: ' ', bg: look.roof })
      }
      // A little flag on every other roof.
      if (i % 2 === 0) {
        put(row, x + Math.floor(w / 2), { ch: '▌', color: CONFETTI[(i + s.step) % CONFETTI.length] as string, bg: look.roof, bold: true })
      }
    } else if (layer === 'facade') {
      put(row, x + w, { ch: ' ', bg: ALLEY })
      for (let c = x; c <= last; c += 1) {
        const pane = (c - x) % 3 === 1
        // At night only some windows stay lit.
        const lit = s.parade || hash(c * 5 + i) % 3 === 0

        put(row, c, pane ? { ch: '▐', color: lit ? WARM : DARK_WINDOW, bg: look.wall } : { ch: ' ', bg: look.wall })
      }
    }
  }
}

// A string of streamers swinging across the street, with a pennant now and then.
const streamerRow = (row: Cell[], s: Ctx): void => {
  const swing = s.step % 2

  for (let x = 0; x < row.length; x += 1) {
    const color = CONFETTI[Math.floor(x / 6) % CONFETTI.length] as string
    const bg = row[x]?.bg as string

    if (x % 6 === 3) {
      put(row, x, { ch: '●', color, bg, bold: true })
    } else {
      put(row, x, { ch: (x + swing) % 2 === 0 ? '⌒' : '‿', color, bg })
    }
  }
}

// Confetti falling through the sky rows: each piece drifts down one row every few ticks.
const confetti = (row: Cell[], r: number, skyRows: number, s: Ctx): void => {
  if (!s.parade) {
    return
  }
  const count = Math.ceil(s.columns / 5)
  const fall = skyRows + 3

  for (let i = 0; i < count; i += 1) {
    const h = hash(i * 31 + 7)
    const y = (Math.floor(s.tick / 2) + (h % fall)) % fall

    if (y === r) {
      // A small sway left and right while it falls.
      const x = ((h >>> 8) % s.columns) + ((s.tick >> 2) % 2)

      if (x >= 0 && x < s.columns) {
        put(row, x, { ch: (h >>> 4) % 2 ? '∗' : '•', color: CONFETTI[(h >>> 12) % CONFETTI.length] as string, bg: row[x]?.bg as string })
      }
    }
  }
}

const skyRow = (columns: number, bg: string, r: number, s: Ctx): Cell[] => {
  const row = fill(columns, { ch: ' ', bg })

  for (let x = 0; x < columns; x += 1) {
    const h = hash(r * 1000 + x + 23)

    if (h % 31 === 0) {
      row[x] = { ch: '⋆', color: STAR, bg, dim: (h + s.step) % 5 !== 0, star: true }
    }
  }

  return row
}

// The cobbled square, with confetti lying about: more of it as the context fills.
const cobbles = (columns: number, r: number, s: Ctx): Cell[] => {
  const row = fill(columns, { ch: ' ', bg: COBBLE })
  const share = 8 + Math.round(s.fill * 0.5) + (s.parade ? 0 : 15)

  for (let x = 0; x < columns; x += 1) {
    const h = hash(x * 7 + r * 101 + 5)

    if (h % 100 < share) {
      row[x] = { ch: '·', color: CONFETTI[(h >>> 9) % CONFETTI.length] as string, bg: COBBLE, bold: true }
    } else if (h % 5 === 0) {
      row[x] = { ch: '·', color: STONE, bg: COBBLE }
    }
  }

  return row
}

// The Krapfen stand: striped awning with its sign above, the counter of Krapfen below.
const drawStand = (row: Cell[], layer: Layer, s: Ctx, hasRoofRow: boolean): void => {
  const x0 = standX(s.columns)
  const awning = layer === 'facade'
  const counter = layer === 'parade'
  if (layer === 'roof') {
    // The sign plank covers the whole stand.
    for (let c = 0; c < STAND_W; c += 1) {
      put(row, x0 + c, { ch: ' ', bg: '#4a2c14' })
    }
    putText(row, x0 + 2, 'KRAPFEN', { color: GOLD, bg: '#4a2c14', bold: true })
  } else if (awning) {
    for (let c = 0; c < STAND_W; c += 1) {
      put(row, x0 + c, { ch: '▀', color: AWNING[Math.floor(c / 2) % 2] as string, bg: s.parade ? WARM : SHUTTER })
    }
    if (!hasRoofRow) {
      putText(row, x0 + 2, 'Krapfen', { color: '#4a2c14', bg: s.parade ? WARM : SHUTTER, bold: true })
    }
  } else if (counter) {
    for (let c = 0; c < STAND_W; c += 1) {
      put(row, x0 + c, s.parade ? { ch: ' ', bg: COUNTER } : { ch: '─', color: '#4a2c14', bg: SHUTTER })
    }
    if (s.parade) {
      for (let c = 1; c + 1 < STAND_W; c += 3) {
        putWide(row, x0 + c, '🍩', { bg: COUNTER })
      }
    }
  }
}

// The marchers on the square. They walk right and leave the stand free.
const drawParade = (row: Cell[], s: Ctx): number[] => {
  const blockedFrom = standX(s.columns) - 1
  const bandAt: number[] = []

  if (!s.parade) {
    // One sweeper crosses the empty square slowly.
    const span = s.columns + 4
    const x = (Math.floor(s.tick / 4) % span) - 2

    if (x + 1 < blockedFrom) {
      putWide(row, x, '🧹', { bg: row[x]?.bg ?? COBBLE })
    }

    return bandAt
  }

  // A whole number of laps, so the laps line up and never overlap.
  const span = Math.ceil((s.columns + 4) / PARADE_LENGTH) * PARADE_LENGTH
  const shift = Math.floor(s.tick / 2)

  for (let lap = 0; lap * PARADE_LENGTH < span; lap += 1) {
    let offset = lap * PARADE_LENGTH

    for (const [i, [ch, gap]] of MARCHERS.entries()) {
      const x = ((((span - offset + shift) % span) + span) % span) - 2
      if (x >= 0 && x + 1 < blockedFrom) {
        putWide(row, x, ch, { bg: row[x]?.bg ?? COBBLE })
        if (i < 4) {
          bandAt.push(x)
        }
      }
      offset += 2 + gap
    }
  }

  return bandAt
}

export const band: Band = input => {
  const { columns, maxRows, tick, step, fill: full, local } = input

  if (columns < 24) {
    return null
  }

  const s: Ctx = { tick, step, fill: full, parade: isParade(local), columns }
  const layers = layersFor(maxRows)
  const skyRows = layers.filter(l => l === 'sky' || l === 'streamers' || l === 'roof').length
  const hasRoofRow = layers.includes('roof')
  const rows: Cell[][] = []
  // Draw the parade first, so the notes above can follow the band.
  const paradeRow = cobbles(columns, 0, s)
  const bandAt = drawParade(paradeRow, s)
  drawStand(paradeRow, 'parade', s, hasRoofRow)

  layers.forEach((layer, r) => {
    const bg = SKY[Math.max(0, 6 - skyRows + r)] as string
    let row: Cell[]

    if (layer === 'parade') {
      row = paradeRow
    } else if (layer === 'ground') {
      row = cobbles(columns, 1, s)
    } else if (layer === 'facade') {
      row = fill(columns, { ch: ' ', bg: ALLEY })
      drawHouses(row, layer, s)
      // Music notes rise in front of the houses above the band.
      if (s.parade) {
        bandAt.forEach((x, i) => {
          if ((tick + i) % 3 !== 0) {
            const nx = x + ((tick + i) % 2)

            put(row, nx, { ch: (tick + i) % 2 ? '♪' : '♫', color: GOLD, bg: row[nx]?.bg ?? ALLEY, bold: true })
          }
        })
      }
      drawStand(row, layer, s, hasRoofRow)
    } else {
      row = skyRow(columns, bg, r, s)
      if (layer === 'streamers') {
        streamerRow(row, s)
      }
      if (layer === 'roof') {
        drawHouses(row, layer, s, bg)
      }
      confetti(row, r, skyRows, s)
      if (layer === 'roof') {
        drawStand(row, layer, s, hasRoofRow)
      }
    }
    rows.push(row)
  })

  return rows.map((cells, r): BandRow => ({ key: `fasching-parade-${layers[r]}-${r}`, cells }))
}
