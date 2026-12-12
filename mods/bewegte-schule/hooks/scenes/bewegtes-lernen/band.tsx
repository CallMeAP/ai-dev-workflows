import { fill, hash, put, putWide } from '../cells'
import type { Band, BandRow, Cell, LocalTime } from '../types'

// Bewegtes Lernen outdoors: a lesson on the school meadow. Kids hop along
// number fields 1 to 10, one balances on a wobble board, one bounces on a
// Sitzball, the teacher ticks things off on a clipboard. Clouds drift past
// the school. At night the meadow is empty and a hedgehog wanders the fields.

const BLUE = '#0065ae'
export const GREEN = '#68b022'
const YELLOW = '#dedc00'
const RED = '#c50c1f'
export const MAGENTA = '#B5007C'
const GREY = '#4A4A4A'
// Colours of the number fields, 1 to 10 round the brand colours.
export const FIELDS = [BLUE, GREEN, YELLOW, RED, MAGENTA] as const

const DAY_SKY = ['#5b9fd6', '#68a9dc', '#76b3e1', '#84bde6', '#93c7ea'] as const
const NIGHT_SKY = ['#1b2138', '#20283f', '#262f4a', '#29324e', '#2c3653'] as const
export const MEADOW = '#4f8f26'
const MEADOW_BACK = '#5d9e2e'
const NIGHT_MEADOW = '#24502c'
const NIGHT_BACK = '#2b5a32'
const CLOUD = '#f4f8fb'
const STAR = '#fff4c2'
const TREE = '#2e7d32'
const TREE_TIP = '#43a047'
const SCHOOL_WALL = '#efe6d0'
const WINDOW_LIT = '#ffd36b'
const ROOF = RED
const BOARD = '#c08a52'
const FLOWERS = ['#ffffff', YELLOW, '#f29ac0'] as const
const WHITE = '#ffffff'

const KIDS = ['🧒', '👧', '👦'] as const
export const TEACHER = '🧑'
export const CLIPBOARD = '📋'
const SUN = '🌞'
const MOON = '🌙'
const BIRD = '🐦'
export const HEDGEHOG = '🦔'
const MAX_ROWS = 7

// Night from 19:00 to 06:59; no clock reads as day.
export const isNight = (local: LocalTime | null): boolean => local !== null && (local.hour >= 19 || local.hour < 7)

// How many fields fit: all ten from 64 columns, fewer on a narrow band.
export const fieldCount = (w: number): number => Math.max(3, Math.min(10, Math.floor((w * 0.5) / 4)))

// Which field a hopper is on: one hop every 2 ticks, a short rest after field n.
export const hopOf = (tick: number, n: number, offset = 0): { field: number; air: boolean } => {
  const t = Math.floor(tick / 2) + offset
  const loop = n + 3
  const p = ((t % loop) + loop) % loop

  return { field: Math.min(p, n - 1), air: p < n && tick % 2 === 1 }
}

export const band: Band = input => {
  const { columns: w, tick, step, fill: full, local } = input

  if (w < 24) {
    return null
  }

  const night = isNight(local)
  const total = Math.min(input.maxRows, MAX_ROWS)
  // Rows from the bottom: the meadow with the fields, the people (2+), the horizon (3+), sky above.
  const ground = total - 1
  const people = total >= 2 ? total - 2 : -1
  const horizon = total >= 3 ? total - 3 : -1
  const skyRows = Math.max(0, total - 3)
  const sky = night ? NIGHT_SKY : DAY_SKY
  const skyOf = (r: number): string => sky[Math.min(sky.length - 1, Math.round((r * (sky.length - 1)) / Math.max(1, total - 3)))] as string
  const meadow = night ? NIGHT_MEADOW : MEADOW
  const back = night ? NIGHT_BACK : MEADOW_BACK
  const bgOf = (r: number): string => (r === ground ? meadow : r === people ? back : skyOf(r))

  const grid: Cell[][] = Array.from({ length: total }, (_, r) => fill(w, { ch: ' ', bg: bgOf(r) }))
  const bgAt = (r: number, x: number): string => {
    const cell = grid[r]?.[x]

    return cell?.bg ?? (cell?.ch === '█' ? (cell.color ?? meadow) : meadow)
  }
  const at = (r: number, x: number, cell: Cell): void => {
    const row = grid[r]
    if (row !== undefined) {
      put(row, x, cell)
    }
  }
  const over = (r: number, x: number, cell: Omit<Cell, 'bg'>): void => at(r, x, { ...cell, bg: bgAt(r, x) })
  const wide = (r: number, x: number, ch: string): void => {
    const row = grid[r]
    if (row !== undefined && x >= 0) {
      putWide(row, x, ch, { bg: bgAt(r, x) })
    }
  }

  // Sky: stars at night, drifting clouds by day, sun or moon on the right.
  for (let r = 0; r < skyRows; r += 1) {
    for (let x = 0; x < w; x += 1) {
      const h = hash(r * 977 + x * 17 + 3)
      if (night && h % 14 === 0) {
        over(r, x, { ch: h % 3 === 0 ? '⋆' : '·', color: STAR, dim: ((h >>> 5) + step) % 6 !== 0, star: true })
      }
    }
  }
  if (skyRows >= 1) {
    wide(0, Math.round(w * 0.82), night ? MOON : SUN)
    if (!night) {
      const clouds = Math.max(1, Math.floor(w / 40))
      for (let i = 0; i < clouds; i += 1) {
        const h = hash(i * 53 + 11)
        const r = (h >>> 7) % skyRows
        // One cell every 6 s, across and round again.
        const x0 = (((h % w) + Math.floor(step / 2)) % (w + 8)) - 6
        ;['▄', '█', '█', '█', '▄'].forEach((ch, j) => over(r, x0 + j, ch === '█' ? { ch: '▆', color: CLOUD } : { ch: '▄', color: CLOUD }))
      }
      // A bird flaps across the sky.
      const bx = w - 2 - (Math.floor(tick / 2) % (w + 4))
      wide(skyRows >= 2 ? 1 : 0, bx, BIRD)
    }
  }

  // The horizon: the school on the left, trees along the edge of the meadow.
  const schoolX = Math.max(1, Math.round(w * 0.03))
  const schoolW = w >= 80 ? 14 : 9
  if (horizon >= 0) {
    for (let x = 0; x < w; x += 1) {
      if (x >= schoolX - 1 && x <= schoolX + schoolW) {
        continue
      }
      const h = hash(x * 29 + 7)
      if (h % 4 !== 0) {
        over(horizon, x, { ch: h % 3 === 0 ? '▟' : h % 3 === 1 ? '▙' : '▆', color: h % 2 === 0 ? TREE : TREE_TIP })
      }
    }
    for (let k = 0; k < schoolW; k += 1) {
      // Windows every other cell; at night one is still lit.
      const pane = k % 2 === 1 && k !== Math.floor(schoolW / 2)
      const door = k === Math.floor(schoolW / 2)
      const lit = night ? k === 3 : true
      at(horizon, schoolX + k, door ? { ch: '▐', color: BLUE, bg: SCHOOL_WALL } : pane ? { ch: '▪', color: night ? (lit ? WINDOW_LIT : GREY) : BLUE, bg: SCHOOL_WALL } : { ch: ' ', bg: SCHOOL_WALL })
    }
    if (horizon >= 1) {
      for (let k = -1; k <= schoolW; k += 1) {
        over(horizon - 1, schoolX + k, { ch: k === -1 ? '◢' : k === schoolW ? '◣' : '▄', color: ROOF })
      }
      // A little flag in the brand green on the roof.
      if (horizon >= 2) {
        over(horizon - 2, schoolX + schoolW - 2, { ch: '⚑', color: GREEN })
      }
    }
  }

  // The number fields on the meadow, left of the middle.
  const n = fieldCount(w)
  const fieldsX = Math.max(1, Math.round(w * 0.06))
  const fieldX = (i: number): number => fieldsX + i * 4
  for (let i = 0; i < n; i += 1) {
    const color = FIELDS[i % FIELDS.length] as string
    const label = i === 9 ? '10' : ` ${i + 1}`
    for (let k = 0; k < 4; k += 1) {
      const ch = k === 1 || k === 2 ? (label[k - 1] as string) : ' '
      at(ground, fieldX(i) + k, { ch, color: color === YELLOW ? GREY : WHITE, bg: color, bold: true })
    }
  }

  // Grass tufts and flowers where the meadow is free; more flowers with a fuller context.
  for (let x = 0; x < w; x += 1) {
    const h = hash(x * 41 + 13)
    const cell = grid[ground]?.[x]
    if (cell?.ch === ' ' && cell.bg === meadow) {
      if (h % 100 < 4 + full * 0.12) {
        at(ground, x, { ch: '✿', color: night ? '#9aa6b8' : (FLOWERS[(h >>> 6) % FLOWERS.length] as string), bg: meadow, dim: night })
      } else if (h % 9 === 0) {
        at(ground, x, { ch: h % 2 === 0 ? '"' : ',', color: TREE_TIP, bg: meadow })
      }
    }
  }

  // Where the stations are.
  const boardX = Math.round(w * (w >= 60 ? 0.64 : 0.7))
  const ballX = Math.round(w * (w >= 60 ? 0.75 : 0.84))
  const teacherX = Math.round(w * (w >= 60 ? 0.88 : 0.93)) - 1
  const room = w >= 40

  // The wobble board tilts left and right; the kid on it leans with it.
  const tilt = tick % 4 < 2
  if (room) {
    ;(tilt ? ['▄', '▃', '▂', '▁'] : ['▁', '▂', '▃', '▄']).forEach((ch, k) => at(ground, boardX - 1 + k, { ch, color: BOARD, bg: meadow }))
  }
  // The Sitzball: round, squashed as the kid lands on it.
  const squash = tick % 2 === 0
  if (w >= 60) {
    at(ground, ballX, { ch: squash ? '▄' : '▟', color: MAGENTA, bg: meadow })
    at(ground, ballX + 1, { ch: squash ? '▄' : '▙', color: MAGENTA, bg: meadow })
  }

  if (night) {
    // Nobody at school: a hedgehog wanders over the fields, slowly.
    const p = Math.floor(tick / 3) % (n * 4 + 8)
    const hx = fieldsX - 4 + p
    wide(people >= 0 ? people : ground, hx, HEDGEHOG)
  } else {
    // Hoppers on the number fields: one, or two from 80 columns.
    const hoppers = w >= 80 ? 2 : 1
    for (let k = 0; k < hoppers; k += 1) {
      const hop = hopOf(tick, n, k * 5)
      const x = fieldX(hop.field) + 1
      if (people < 0) {
        // One row: the kid stands right on the field.
        const row = grid[ground] as Cell[]
        putWide(row, x, KIDS[k] as string, { bg: row[x]?.bg ?? meadow })
      } else {
        // In the air a row higher when there is one (not in front of the school).
        const r = hop.air && horizon >= 0 && grid[horizon]?.[x]?.bg !== SCHOOL_WALL ? horizon : people
        wide(r, x, KIDS[k] as string)
        if (!hop.air) {
          // The field under the kid shows its number in bold field colour (no white flash).
          const color = FIELDS[hop.field % FIELDS.length] as string
          for (let c = 0; c < 4; c += 1) {
            const f = grid[ground]?.[fieldX(hop.field) + c]
            if (f !== undefined) {
              at(ground, fieldX(hop.field) + c, { ...f, color, bold: true })
            }
          }
        }
      }
    }

    const r = people >= 0 ? people : ground
    if (room) {
      wide(r, boardX + (tilt ? 0 : 1), KIDS[2] as string)
    }
    if (w >= 60) {
      // On the ball the kid bobs: up a row on every other tick when there is room.
      const up = !squash && horizon >= 0 && people >= 0
      // One row: the kid stands beside the ball, so the ball still shows.
      wide(up ? horizon : r, people >= 0 ? ballX : ballX - 2, KIDS[1] as string)
    }
    // The teacher with the clipboard; a tick appears above every few seconds.
    wide(r, teacherX, TEACHER)
    if (teacherX + 2 < w - 1) {
      wide(r, teacherX + 2, CLIPBOARD)
    } else {
      wide(r, teacherX - 2, CLIPBOARD)
    }
    if (horizon >= 0 && step % 3 !== 0) {
      over(horizon, teacherX + 2, { ch: '✓', color: GREEN, bold: true })
    }
  }

  const result: BandRow[] = grid.map((cells, r) => ({
    key: r === ground ? 'meadow' : r === people ? 'people' : r === horizon ? 'horizon' : `sky${r}`,
    cells,
  }))

  return result
}
