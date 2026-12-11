// Klassenzimmer: a classroom seen from the side. The teacher walks in front
// of the green Tafel and writes on it in chalk; kids sit at their desks, some
// on Sitzbälle, and now and then one raises a hand. About every 40 s comes a
// Bewegungspause: everyone stands up, stretches the arms up, then sits down
// again. At night the room is empty and dark.
import { fill, hash, put, putText, putWide } from '../cells'
import { nightLight } from '../night'
import type { Band, Cell, LocalTime } from '../types'

// Brand colours: blue, green, yellow, red, magenta.
const BRAND = ['#0065ae', '#68b022', '#dedc00', '#c50c1f', '#B5007C'] as const
const DAY = { ceiling: '#ece7dc', wall: '#f1e6cc', low: '#e2d2ae', floor: '#b8895a' }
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
const CLOUD = '#ffffff'
const STAR = '#fff4c2'
const SILL = '#f4f4f4'
const LEGS = '#3a4a6a'

const KIDS = ['🧒', '👧', '👦'] as const
// Board text by lesson; a new lesson starts after each Bewegungspause.
const LESSONS = ['1+1=2', 'ABC', '3·4=12', 'Hallo!', 'Mathe', 'a b c'] as const
const SKETCH = ['△ ○ □', '★ ♥ ♪', '7 8 9', 'x + y'] as const
// The pause text, longest first; the first that fits the board is used.
const PAUSE_TEXTS = ['Bewegungspause!', 'Pause!', 'Auf!']

// One round: 53 ticks (about 40 s); the last 9 are the Bewegungspause.
export const ROUND = 53
const PAUSE_FROM = 44

export type Pose = 'sit' | 'stand' | 'stretch'

// What the kids do at this tick: sit, stand up (first and last pause tick) or stretch.
export const poseAt = (tick: number): Pose => {
  const p = tick % ROUND

  return p < PAUSE_FROM ? 'sit' : p === PAUSE_FROM || p === ROUND - 1 ? 'stand' : 'stretch'
}

// Night from 18:00 to 6:59; no clock reads as a school morning.
export const isNight = (local: LocalTime | null): boolean => local !== null && (local.hour >= 18 || local.hour < 7)

type Layer = 'ceiling' | 'wall' | 'heads' | 'seats' | 'floor'

// Which layers show for a given height, top to bottom.
const layersFor = (rows: number): Layer[] => {
  const base: Layer[][] = [
    ['seats'],
    ['heads', 'seats'],
    ['heads', 'seats', 'floor'],
    ['wall', 'heads', 'seats', 'floor'],
    ['ceiling', 'wall', 'heads', 'seats', 'floor'],
    ['ceiling', 'wall', 'wall', 'heads', 'seats', 'floor'],
  ]

  return base[Math.min(rows, base.length) - 1] as Layer[]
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
  const look = night ? NIGHT : DAY
  const layers = layersFor(maxRows)
  const bgOf = (layer: Layer): string =>
    layer === 'ceiling' ? look.ceiling : layer === 'wall' || layer === 'heads' ? look.wall : layer === 'seats' ? look.low : look.floor
  const rows: Cell[][] = layers.map(layer => fill(columns, { ch: ' ', bg: bgOf(layer) }))
  const rowOf = (layer: Layer): Cell[] | undefined => rows[layers.indexOf(layer)]
  const wide = (row: Cell[] | undefined, x: number, ch: string): void => {
    if (row !== undefined) {
      putWide(row, x, ch, { bg: row[x]?.bg ?? look.wall })
    }
  }

  const pose: Pose = night ? 'sit' : poseAt(tick)
  const round = Math.floor(tick / ROUND)
  const inRound = tick % ROUND

  // The Tafel: on the wall rows and the heads row; in one row, on the seats row.
  const tafelX = 1
  const tafelW = Math.max(10, Math.min(30, Math.round(columns * 0.24)))
  const tafelEnd = tafelX + tafelW - 1
  const boardRows = layers
    .map((layer, r) => ({ layer, r }))
    .filter(({ layer }) => layer === 'wall' || layer === 'heads' || (layers.length === 1 && layer === 'seats'))
  const board = night ? TAFEL_NIGHT : TAFEL
  boardRows.forEach(({ r }, i) => {
    const row = rows[r] as Cell[]
    put(row, tafelX, { ch: ' ', bg: FRAME })
    put(row, tafelEnd, { ch: ' ', bg: FRAME })
    for (let x = tafelX + 1; x < tafelEnd; x += 1) {
      // The lowest board row carries the chalk tray along its bottom.
      const tray = i === boardRows.length - 1 && boardRows.length > 1
      put(row, x, tray ? { ch: '▁', color: FRAME, bg: board } : { ch: ' ', bg: board })
    }
  })
  // Chalk: the lesson is written letter by letter; in the pause the board says so.
  const room = tafelW - 4
  const lesson = night ? (['Bis morgen!', 'Ciao!'].find(t => t.length <= room) ?? '') : pose === 'sit' ? (LESSONS[round % LESSONS.length] as string) : (PAUSE_TEXTS.find(t => t.length <= room) ?? 'Auf!')
  const written = night || pose !== 'sit' ? lesson.length : Math.min(lesson.length, Math.floor(inRound / 2))
  const line = Array.from(lesson).slice(0, Math.min(written, room)).join('')
  const textRow = boardRows[0]
  if (textRow !== undefined) {
    putText(rows[textRow.r] as Cell[], tafelX + 2, line, { color: CHALK, bg: board, bold: pose !== 'sit' && !night, dim: night })
  }
  // A second board row (not the tray row) gets a little sketch once the text is done.
  if (boardRows.length >= 3 && !night && written >= lesson.length && pose === 'sit') {
    const sketch = (SKETCH[round % SKETCH.length] as string).slice(0, room)
    putText(rows[(boardRows[1] as { r: number }).r] as Cell[], tafelX + 2, sketch, { color: CHALK, bg: board, dim: true })
  }

  // The ceiling: lamps, and bunting in the brand colours.
  const ceiling = rowOf('ceiling')
  if (ceiling !== undefined) {
    for (let x = 0; x < columns; x += 1) {
      if (x % 12 === 6) {
        ceiling[x] = { ch: '▄', color: night ? LAMP_OFF : LAMP, bg: look.ceiling }
      } else if (x % 3 === 1) {
        ceiling[x] = { ch: '▼', color: BRAND[Math.floor(x / 3) % BRAND.length] as string, bg: look.ceiling, dim: night }
      } else {
        ceiling[x] = { ch: '‿', color: '#9a9a9a', bg: look.ceiling, dim: true }
      }
    }
  }

  // The window, right on the wall rows: sky by day, stars at night.
  const wallRows = layers.map((layer, r) => ({ layer, r })).filter(({ layer }) => layer === 'wall')
  const winW = columns >= 60 ? 10 : 7
  const winX = columns - winW - 1
  wallRows.forEach(({ r }, i) => {
    const row = rows[r] as Cell[]
    const pane = night ? PANE_NIGHT : PANE_DAY
    for (let x = winX; x < winX + winW; x += 1) {
      const edge = x === winX || x === winX + winW - 1 || x === winX + Math.floor(winW / 2)
      if (edge) {
        put(row, x, { ch: ' ', bg: SILL })
        continue
      }
      const h = hash(x * 13 + i * 7)
      if (night && h % 4 === 0) {
        put(row, x, { ch: '⋆', color: STAR, bg: pane, view: true, star: true, dim: (h + step) % 3 !== 0 })
      } else if (!night && i === 0 && (x - winX + Math.floor(step / 2)) % winW < 2) {
        // A cloud passes the window.
        put(row, x, { ch: '▄', color: CLOUD, bg: pane, view: true })
      } else {
        put(row, x, { ch: ' ', bg: pane, view: true })
      }
    }
  })

  // The clock and two posters on the first wall row.
  const firstWall = wallRows[0]
  if (firstWall !== undefined) {
    const row = rows[firstWall.r] as Cell[]
    const mid = Math.round((tafelEnd + winX) / 2)
    wide(row, mid, clockFace(local))
    const space = winX - tafelEnd
    if (space >= 24) {
      for (const [k, px] of [tafelEnd + 4, winX - 7].entries()) {
        for (let j = 0; j < 3; j += 1) {
          put(row, px + j, { ch: j === 1 ? '✿' : ' ', color: '#ffffff', bg: BRAND[(k * 2 + j) % BRAND.length] as string, dim: night })
        }
      }
    }
  }

  // The teacher's desk below the Tafel, with books on it.
  const seats = rowOf('seats') as Cell[]
  const floor = rowOf('floor')
  const pultX = layers.length === 1 ? -1 : tafelX + 1
  if (pultX >= 0) {
    for (let x = pultX; x < pultX + 5; x += 1) {
      put(seats, x, { ch: '▄', color: WOOD, bg: look.low })
    }
    wide(seats, pultX + 1, '📚')
    if (floor !== undefined) {
      put(floor, pultX, { ch: '▌', color: WOOD, bg: look.floor })
      put(floor, pultX + 4, { ch: '▐', color: WOOD, bg: look.floor })
    }
  }

  // The desks: one every eight cells right of the Tafel, a kid behind each, facing the board.
  const deskFrom = tafelEnd + (layers.length === 1 ? 6 : 8)
  const desks: number[] = []
  for (let x = deskFrom; x + 6 <= columns - 1; x += 8) {
    desks.push(x)
  }
  const heads = rowOf('heads')
  // The fuller the context, the more kids sit on a Sitzball.
  const ballShare = 20 + Math.round(full * 0.6)
  // Now and then one kid raises a hand (not in the pause).
  const asking = hash(step * 3 + 1) % 3 === 0 ? hash(step) % Math.max(1, desks.length) : -1

  desks.forEach((dx, i) => {
    for (let x = dx; x < dx + 3; x += 1) {
      put(seats, x, { ch: '▄', color: WOOD, bg: look.low })
    }
    const ball = (hash(i * 41 + 7) >>> 8) % 100 < ballShare
    const kx = dx + 3
    if (floor !== undefined) {
      put(floor, dx, { ch: '▌', color: WOOD, bg: look.floor })
      put(floor, dx + 2, { ch: '▐', color: WOOD, bg: look.floor })
      if (ball) {
        // A kid on a Sitzball bounces: the ball squashes every other tick.
        const color = BRAND[hash(i * 5 + 3) % BRAND.length] as string
        const squash = !night && pose === 'sit' && (tick + i) % 2 === 0
        put(floor, kx, { ch: squash ? '▄' : '◖', color, bg: look.floor })
        put(floor, kx + 1, { ch: squash ? '▄' : '◗', color, bg: look.floor })
      } else {
        put(floor, kx, { ch: '╨', color: CHAIR, bg: look.floor })
        put(floor, kx + 1, { ch: '╨', color: CHAIR, bg: look.floor })
      }
    }
    if (night) {
      return
    }
    const kid = KIDS[(hash(i * 17 + 2) >>> 4) % KIDS.length] as string
    if (pose === 'sit') {
      wide(seats, kx, i === asking ? '🙋' : kid)
      return
    }
    // Bewegungspause: stand up (legs on the seats row), arms up on the heads row.
    const stretchCh = (tick + i) % 2 === 0 ? '🙆' : '🙌'
    const body = pose === 'stand' ? '🧍' : stretchCh
    if (heads !== undefined) {
      wide(heads, kx, body)
      put(seats, kx, { ch: '▐', color: LEGS, bg: look.low })
      put(seats, kx + 1, { ch: '▌', color: LEGS, bg: look.low })
    } else {
      wide(seats, kx, body)
    }
  })

  // The teacher walks along the Tafel; in the pause she stretches too.
  if (!night) {
    const span = Math.max(1, (layers.length === 1 ? 4 : tafelW - 8))
    const walk = step % (span * 2)
    const offset = walk < span ? walk : span * 2 - 1 - walk
    const tx = layers.length === 1 ? tafelEnd + 1 + Math.min(offset, deskFrom - tafelEnd - 3) : tafelX + 7 + offset
    const teacher = pose === 'sit' ? '👩' : pose === 'stand' ? '🧍' : '🙆'
    wide(seats, tx, teacher)
  }

  if (night) {
    nightLight(rows[0], step)
  }
  return rows.map((cells, r) => ({ key: `klasse-${layers[r]}-${r}`, cells }))
}
