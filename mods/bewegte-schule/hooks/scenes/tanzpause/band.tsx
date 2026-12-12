// Tanzpause: a Bewegungspause in the classroom. The desks are pushed to the
// walls with the chairs stacked on them, a radio plays and music notes float
// through the room. The kids dance in the middle: some sway, some wave their
// arms, some jump. Every 24 s the music stops for a moment (Stopptanz) and
// everyone freezes. Light spots in the brand colours wander over the floor.
// At night the room is empty and dark.
import { fill, hash, put, putText, putWide } from '../cells'
import { nightLight } from '../night'
import type { Band, Cell, LocalTime } from '../types'

// Brand colours: blue, green, yellow, red, magenta.
const BRAND = ['#0065ae', '#68b022', '#dedc00', '#c50c1f', '#B5007C'] as const
// The same colours, light, for the spots on the floor.
const SPOTS = ['#bcd6ec', '#d4eabd', '#f2f1a8', '#ecbcc3', '#e6b8d6'] as const
const DAY = { ceiling: '#ece7dc', wall: '#f1e6cc', low: '#e2d2ae', floor: '#c49a68' }
const NIGHT = { ceiling: '#2c2c38', wall: '#363444', low: '#302e3c', floor: '#4a3a2c' }
const TAFEL = '#2f5d3a'
const TAFEL_NIGHT = '#22402b'
const CHALK = '#f4f4f4'
const FRAME = '#7a4a2a'
const WOOD = '#9a6a3a'
const CHAIR = '#6a6a72'
const LAMP = '#fff1b8'
const LAMP_OFF = '#5a5a66'
const PANE_DAY = '#8ec5ea'
const PANE_NIGHT = '#1b2138'
const SILL = '#f4f4f4'
const CLOUD = '#ffffff'
const STAR = '#fff4c2'
const LEGS = '#3a4a6a'

const NOTES = ['♪', '♫', '♬'] as const
const RADIO = '📻'
const TEACHER = '👩'
const STILL = '🧍'

// One song: 32 ticks (24 s); in the last 5 the music stops and everyone freezes.
export const SONG = 32
const STOP_FROM = 27

// Whether the music is off at this tick (Stopptanz).
export const isFrozen = (tick: number): boolean => tick % SONG >= STOP_FROM

// Night from 18:00 to 6:59; no clock reads as a school morning.
export const isNight = (local: LocalTime | null): boolean => local !== null && (local.hour >= 18 || local.hour < 7)

type Layer = 'ceiling' | 'wall' | 'air' | 'dance' | 'floor'

// Which layers show for a given height, top to bottom.
const layersFor = (rows: number): Layer[] => {
  const base: Layer[][] = [
    ['dance'],
    ['air', 'dance'],
    ['air', 'dance', 'floor'],
    ['wall', 'air', 'dance', 'floor'],
    ['ceiling', 'wall', 'air', 'dance', 'floor'],
    ['ceiling', 'wall', 'wall', 'air', 'dance', 'floor'],
  ]

  return base[Math.min(rows, base.length) - 1] as Layer[]
}

type Move = 'sway' | 'arms' | 'jump' | 'spin'

// How kid i dances, and the glyphs it uses.
const moveOf = (i: number): Move => (['sway', 'arms', 'jump', 'sway', 'spin', 'arms'] as const)[hash(i * 11 + 5) % 6] as Move
const KIDS = ['🧒', '👧', '👦'] as const

// The kid's glyph for this tick.
const glyphOf = (i: number, move: Move, tick: number): string => {
  const kid = KIDS[(hash(i * 17 + 2) >>> 4) % KIDS.length] as string
  const beat = (tick + i) % 2 === 0
  switch (move) {
    case 'sway':
      return hash(i * 3) % 2 === 0 ? '💃' : '🕺'
    case 'arms':
      return beat ? '🙆' : '🙌'
    case 'spin':
      return (tick + i) % 6 === 0 ? '🤸' : kid
    default:
      return kid
  }
}

// The clock face for the hour (U+1F550 is one o'clock).
const clockFace = (local: LocalTime | null): string => {
  const h12 = local === null ? 10 : local.hour % 12 === 0 ? 12 : local.hour % 12

  return String.fromCodePoint(0x1f550 + h12 - 1)
}

export const band: Band = input => {
  const { columns, maxRows, tick, step, fill: full, local } = input

  if (columns < 24) {
    return null
  }

  const night = isNight(local)
  const frozen = !night && isFrozen(tick)
  const look = night ? NIGHT : DAY
  const layers = layersFor(maxRows)
  const bgOf = (layer: Layer): string =>
    layer === 'ceiling' ? look.ceiling : layer === 'wall' || layer === 'air' ? look.wall : layer === 'dance' ? look.low : look.floor
  const rows: Cell[][] = layers.map(layer => fill(columns, { ch: ' ', bg: bgOf(layer) }))
  const rowOf = (layer: Layer): Cell[] | undefined => rows[layers.indexOf(layer)]
  const wide = (row: Cell[] | undefined, x: number, ch: string): void => {
    if (row !== undefined) {
      putWide(row, x, ch, { bg: row[x]?.bg ?? look.wall })
    }
  }
  const dance = rowOf('dance') as Cell[]
  const air = rowOf('air')
  const floor = rowOf('floor')
  const wallRows = layers.map((layer, r) => ({ layer, r })).filter(({ layer }) => layer === 'wall').map(({ r }) => rows[r] as Cell[])

  // The floor: wooden boards, with light spots wandering over them while the music plays.
  if (floor !== undefined) {
    for (let x = 0; x < columns; x += 1) {
      floor[x] = { ch: x % 7 === 0 ? '▏' : ' ', color: '#a87e50', bg: look.floor, dim: night }
    }
    if (!night && !frozen) {
      for (let s = 0; s < 3; s += 1) {
        const dir = s % 2 === 0 ? 1 : -1
        // One cell per step (3 s), one colour per spot: slow enough not to pull the eye.
        const sx = (((hash(s * 7 + 1) % columns) + dir * step) % columns + columns) % columns
        const bg = SPOTS[s % SPOTS.length] as string
        for (let k = 0; k < 4; k += 1) {
          put(floor, (sx + k) % columns, { ch: ' ', bg })
        }
      }
    }
  }

  // The ceiling: lamps that change colour on the beat, and bunting.
  const ceiling = rowOf('ceiling')
  if (ceiling !== undefined) {
    for (let x = 0; x < columns; x += 1) {
      if (x % 12 === 6) {
        // Lamps stay steady; the colour switching on every beat was too restless.
        ceiling[x] = { ch: '▄', color: night ? LAMP_OFF : LAMP, bg: look.ceiling }
      } else if (x % 3 === 1) {
        ceiling[x] = { ch: '▼', color: BRAND[Math.floor(x / 3) % BRAND.length] as string, bg: look.ceiling, dim: night }
      } else {
        ceiling[x] = { ch: '‿', color: '#9a9a9a', bg: look.ceiling, dim: true }
      }
    }
  }

  // The Tafel on the wall rows, left; it names the game.
  const tafelX = 7
  const tafelW = Math.max(15, Math.min(26, Math.round(columns * 0.2)))
  const board = night ? TAFEL_NIGHT : TAFEL
  wallRows.forEach((row, i) => {
    put(row, tafelX, { ch: ' ', bg: FRAME })
    put(row, tafelX + tafelW - 1, { ch: ' ', bg: FRAME })
    for (let x = tafelX + 1; x < tafelX + tafelW - 1; x += 1) {
      put(row, x, { ch: ' ', bg: board })
    }
    if (i === 0) {
      const text = night ? 'Bis morgen!' : frozen ? 'Stopp!' : 'Tanzpause ♪'
      putText(row, tafelX + 2, text.slice(0, tafelW - 4), { color: CHALK, bg: board, bold: frozen, dim: night })
    }
  })

  // The window, right, and the clock between Tafel and window.
  const winW = columns >= 60 ? 10 : 7
  const winX = columns - winW - 1
  const hasWindow = winX > tafelX + tafelW + 4
  wallRows.forEach((row, i) => {
    if (!hasWindow) {
      return
    }
    const pane = night ? PANE_NIGHT : PANE_DAY
    for (let x = winX; x < winX + winW; x += 1) {
      if (x === winX || x === winX + winW - 1 || x === winX + Math.floor(winW / 2)) {
        put(row, x, { ch: ' ', bg: SILL })
        continue
      }
      const h = hash(x * 13 + i * 7)
      if (night && h % 4 === 0) {
        put(row, x, { ch: '⋆', color: STAR, bg: pane, view: true, star: true, dim: (h + step) % 3 !== 0 })
      } else if (!night && i === 0 && (x - winX + Math.floor(step / 2)) % winW < 2) {
        put(row, x, { ch: '▄', color: CLOUD, bg: pane, view: true })
      } else {
        put(row, x, { ch: ' ', bg: pane, view: true })
      }
    }
  })
  const firstWall = wallRows[0]
  if (firstWall !== undefined && hasWindow && winX - (tafelX + tafelW) >= 14) {
    wide(firstWall, Math.round((tafelX + tafelW + winX) / 2), clockFace(local))
  }

  // The desks, pushed to both walls, with the chairs stacked on them.
  const stacks = [1, columns - 5]
  for (const sx of stacks) {
    for (let x = sx; x < sx + 4; x += 1) {
      put(dance, x, { ch: '▄', color: WOOD, bg: look.low })
      if (air !== undefined) {
        put(air, x, { ch: x === sx || x === sx + 3 ? '╥' : '▄', color: x === sx || x === sx + 3 ? CHAIR : WOOD, bg: look.wall })
      }
    }
    if (floor !== undefined) {
      put(floor, sx, { ch: '▌', color: WOOD, bg: floor[sx]?.bg })
      put(floor, sx + 3, { ch: '▐', color: WOOD, bg: floor[sx + 3]?.bg })
    }
  }

  // The radio on the left desk stack (on the desk itself in one row).
  const radioRow = layers.length >= 4 ? (wallRows[wallRows.length - 1] as Cell[]) : air ?? dance
  const radioX = 2
  wide(radioRow, radioX, RADIO)

  // Music notes float from the radio across the room, more when the context is fuller.
  const upper = layers
    .map((layer, r) => ({ layer, r }))
    .filter(({ layer }) => layer === 'ceiling' || layer === 'wall' || layer === 'air')
    .map(({ r }) => rows[r] as Cell[])
  const lanes = upper.length > 0 ? upper : [dance]
  if (!night) {
    const every = full >= 60 ? 2 : 3
    const newest = Math.floor(tick / every)
    for (let n = newest; n > newest - 40 && n >= 0; n -= 1) {
      // A note born at tick n*every, frozen notes stop where they are.
      const age = (frozen ? tick - (tick % SONG) + STOP_FROM : tick) - n * every
      if (age < 0 || (isFrozen(n * every) && !frozen)) {
        continue
      }
      const x = radioX + 3 + age * 2 + (hash(n * 5) % 3)
      if (x >= columns) {
        continue
      }
      const span = lanes.length - 1
      const wave = span === 0 ? 0 : (Math.floor(age / 2) + (hash(n) % (span * 2))) % (span * 2)
      const lane = lanes[span === 0 ? 0 : span - (wave <= span ? wave : span * 2 - wave)] as Cell[]
      const here = lane[x]
      if (here !== undefined && here.ch === ' ' && here.view !== true && here.bg !== board && here.bg !== FRAME) {
        put(lane, x, { ch: NOTES[hash(n * 3 + 1) % NOTES.length] as string, color: BRAND[hash(n * 7) % BRAND.length] as string, bg: here.bg, bold: true })
      }
    }
  }

  if (night) {
    nightLight(rows[0], step)
    return rows.map((cells, r) => ({ key: `tanz-${layers[r]}-${r}`, cells }))
  }

  // The teacher dances beside the radio on wide screens.
  const x0 = columns >= 60 ? 12 : 7
  if (columns >= 60) {
    const tRow = air ?? dance
    wide(tRow, 7 + (frozen ? 0 : [0, 1, 0, -1][tick % 4] as number), frozen ? STILL : tick % 2 === 0 ? TEACHER : '🙌')
    if (air !== undefined) {
      put(dance, 8, { ch: '▐', color: LEGS, bg: look.low })
      put(dance, 9, { ch: '▌', color: LEGS, bg: look.low })
    }
  }

  // The kids, every six cells between the desk stacks.
  const x1 = columns - 9
  for (let i = 0, bx = x0; bx + 2 <= x1; i += 1, bx += 6) {
    const move = moveOf(i)
    const sway = frozen ? 0 : move === 'sway' || move === 'spin' ? ([0, 1, 0, -1][(tick + i) % 4] as number) : 0
    const x = bx + 1 + sway
    const glyph = frozen ? STILL : glyphOf(i, move, tick)
    const up = !frozen && move === 'jump' && (tick + i) % 4 < 2
    if (air === undefined) {
      wide(dance, x, glyph)
      continue
    }
    const legs = frozen ? ['▐', '▌'] : (tick + i) % 2 === 0 ? ['╱', '╲'] : ['▐', '▌']
    if (up && wallRows.length >= 2) {
      // A jump: the kid is one row higher, the dance row stays empty. Needs a wall row free of the Tafel.
      const top = wallRows[wallRows.length - 1] as Cell[]
      wide(top, x, glyph)
      put(air, x, { ch: '╱', color: LEGS, bg: look.wall })
      put(air, x + 1, { ch: '╲', color: LEGS, bg: look.wall })
    } else {
      wide(air, x, glyph)
      put(dance, x, { ch: up ? '▝' : (legs[0] as string), color: LEGS, bg: look.low })
      put(dance, x + 1, { ch: up ? '▘' : (legs[1] as string), color: LEGS, bg: look.low })
    }
  }

  return rows.map((cells, r) => ({ key: `tanz-${layers[r]}-${r}`, cells }))
}
