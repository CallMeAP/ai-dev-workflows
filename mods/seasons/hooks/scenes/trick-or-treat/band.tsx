import { fill, hash, put, putWide } from '../cells'
import type { Band, Cell, LocalTime } from '../types'

// Halloween: a street of houses at night. Three children in costumes (a
// vampire, a witch and a ghost with a lantern) walk from door to door; at
// each door it opens and a sweet is handed out. Late at night and by day
// the street is empty and a black cat walks it.

// The night sky, top to horizon.
const SKY = ['#1b2138', '#20283f', '#262f4a', '#29324e', '#2c3653', '#303a58'] as const
const STAR = '#fff4c2'
const WALL = '#4b3b5c'
const ROOF = '#2b2340'
const DOOR = '#3a2212'
const LIGHT = '#ffd36b'
const WINDOW = '#ffb347'
const FRAME = '#3a2a1a'
const STREET = '#2f3449'
const CURB = '#596079'
const FENCE = '#6b6f80'
const LEAVES = ['#c8641e', '#8a5a2b', '#e3b23c'] as const

// More rows only add sky; past this it is enough.
const MAX_ROWS = 7
// A house is 11 cells wide; houses stand 4 cells apart.
const HOUSE = 11
const GAP = 4
// The door sits 4 cells into a house and is 2 cells wide.
const DOOR_AT = 4
// Each column takes 2 ticks to walk; at a door the children wait this many ticks.
const PACE = 2
const WAIT = 10

// Children are out from 17:00 until 22:00. No clock counts as the evening.
export const kidsOut = (local: LocalTime | null): boolean => local === null || (local.hour >= 17 && local.hour < 22)

// From 23:00 to 06:00 most windows are dark.
export const lateNight = (local: LocalTime | null): boolean => local !== null && (local.hour >= 23 || local.hour < 6)

// The left edge of each house that fits, with room for the moon on the right.
export const housesFor = (w: number): number[] => {
  const xs: number[] = []

  for (let x = 2; x + HOUSE <= w - 6; x += HOUSE + GAP) {
    xs.push(x)
  }

  return xs
}

// Where the ghost (the lead child) is at this tick, and the door it waits at, if any.
// The group walks in from the left, stops at each door, and walks out to the right.
export const walk = (w: number, tick: number): { x: number; door: number | null; wait: number } => {
  const doors = housesFor(w).map(x => x + DOOR_AT)
  const start = -4
  const end = w + 10
  const total = PACE * (end - start) + WAIT * doors.length
  let t = tick % total
  let x = start

  for (const door of [...doors, end]) {
    // The ghost stops one cell left of the door, so its lantern lights the doorway.
    const stop = door === end ? end : door - 1
    const cost = PACE * (stop - x)

    if (t < cost) {
      return { x: x + Math.floor(t / PACE), door: null, wait: 0 }
    }
    t -= cost
    x = stop
    if (door === end) {
      break
    }
    if (t < WAIT) {
      return { x, door, wait: t }
    }
    t -= WAIT
  }

  return { x: end, door: null, wait: 0 }
}

export const band: Band = input => {
  const { columns: w, tick, step, fill: full, local } = input

  if (w < 24) {
    return null
  }

  const rows = Math.min(input.maxRows, MAX_ROWS)
  const out = kidsOut(local)
  const sky = (r: number): string => SKY[Math.round((r * (SKY.length - 1)) / Math.max(1, rows - 1))] as string
  const grid: Cell[][] = Array.from({ length: rows }, (_, r) => fill(w, { ch: ' ', bg: sky(r) }))
  const at = (r: number, x: number, cell: Cell): void => {
    const row = grid[r]

    if (row !== undefined) {
      put(row, x, cell)
    }
  }
  const wide = (r: number, x: number, ch: string, bg: string): void => {
    const row = grid[r]

    if (row !== undefined) {
      putWide(row, x, ch, { bg })
    }
  }

  // Rows from the bottom: the street, the house walls (1 or 2), the roofs, then sky.
  const street = rows - 1
  const walls = rows >= 5 ? 2 : 1
  const lower = street - 1
  const upper = street - walls
  const roof = rows >= 3 ? upper - 1 : -1
  const houses = housesFor(w)
  const late = lateNight(local)
  const lit = (n: number): boolean => !late || hash(n) % 4 === 0
  const glass = (r: number, x: number, n: number): void =>
    lit(n) ? at(r, x, { ch: '┼', color: FRAME, bg: WINDOW, dim: (hash(n) + step) % 9 === 0 }) : at(r, x, { ch: '┼', color: FENCE, bg: '#1e1a2a' })

  // Stars in the open sky.
  for (let r = 0; r < Math.max(0, roof); r += 1) {
    for (let x = 0; x < w; x += 1) {
      const h = hash(r * 997 + x * 31 + 9)

      if (h % 19 === 0) {
        at(r, x, { ch: h % 3 === 0 ? '·' : '⋆', color: STAR, bg: sky(r), dim: (h + step) % 6 !== 0, star: true })
      }
    }
  }

  // The street: a curb line on top of a dark pavement.
  for (let x = 0; x < w; x += 1) {
    at(street, x, hash(x * 7 + 1) % 11 === 0 ? { ch: '·', color: CURB, bg: STREET } : { ch: ' ', bg: STREET })
  }

  // A low fence in the gaps between the houses.
  for (let x = 0; x < w; x += 1) {
    if (!houses.some(h => x >= h && x < h + HOUSE) && x < w - 6) {
      at(lower, x, { ch: x % 2 === 0 ? '┼' : '─', color: FENCE, bg: sky(lower) })
    }
  }

  const visit = out ? walk(w, tick) : null

  houses.forEach((hx, i) => {
    // Roof: a slope on each side, dark tiles between.
    if (roof >= 0) {
      at(roof, hx, { ch: '◢', color: ROOF, bg: sky(roof) })
      for (let x = hx + 1; x < hx + HOUSE - 1; x += 1) {
        at(roof, x, { ch: ' ', bg: ROOF })
      }
      at(roof, hx + HOUSE - 1, { ch: '◣', color: ROOF, bg: sky(roof) })
      // A round attic window in every other house.
      if (i % 2 === 0) {
        at(roof, hx + 5, { ch: '●', color: lit(i * 5 + 1) ? WINDOW : FENCE, bg: ROOF })
      }
    }
    for (let r = upper; r <= lower; r += 1) {
      for (let x = hx; x < hx + HOUSE; x += 1) {
        at(r, x, { ch: ' ', bg: WALL })
      }
    }
    // Upper floor: two windows.
    if (walls === 2) {
      glass(upper, hx + 1, i * 5 + 2)
      glass(upper, hx + 9, i * 5 + 3)
    }
    // Ground floor: a window, the door, a pumpkin by the door, a window.
    glass(lower, hx + 1, i * 5 + 4)
    glass(lower, hx + 9, i * 5 + 5)

    const door = hx + DOOR_AT
    const open = visit !== null && visit.door === door && visit.wait >= 2

    if (open) {
      // The open door: warm light and a sweet held out.
      if (visit.wait < WAIT - 2) {
        wide(lower, door, '🍬', LIGHT)
      } else {
        at(lower, door, { ch: ' ', bg: LIGHT })
        at(lower, door + 1, { ch: ' ', bg: LIGHT })
      }
    } else {
      at(lower, door, { ch: '▐', color: DOOR, bg: WALL })
      at(lower, door + 1, { ch: '▌', color: DOOR, bg: WALL })
    }
    wide(lower, hx + 6, '🎃', WALL)
  })

  // The moon, top right, clear of the houses (only above the roofs).
  if (roof >= 0) {
    wide(0, w - 4, '🌕', sky(0))
  }

  // A bat crosses the sky now and then (from 4 rows, where there is open sky).
  if (roof >= 1) {
    const span = w + 40
    const bx = w - (Math.floor(tick / 2) % span)
    // One row for each crossing.
    const br = Math.floor(tick / 2 / span) % 2 === 0 ? 0 : Math.min(1, roof - 1)

    if (bx < w - 6) {
      wide(br, bx, '🦇', sky(br))
    }
  }

  // Leaves drift down the sky: more as the context fills.
  for (let x = 0; x < w; x += 1) {
    const h = hash(x * 131 + 41)

    if (h % 100 < 2 + full / 10) {
      const r = (Math.floor(tick / 3) + (h >>> 8)) % Math.max(1, roof + 1)
      const cell = grid[r]?.[x]

      if (cell !== undefined && cell.ch === ' ' && cell.bg === sky(r)) {
        at(r, x, { ch: '•', color: LEAVES[h % LEAVES.length], bg: sky(r), dim: true })
      }
    }
  }

  if (visit !== null) {
    // From the left: the vampire, the witch, the ghost and its lantern, one cell apart.
    const x = visit.x

    wide(street, x - 6, '🧛', STREET)
    wide(street, x - 3, '🧙', STREET)
    wide(street, x, '👻', STREET)
    wide(street, x + 2, '🏮', STREET)
  } else {
    // An empty street: a black cat walks along it.
    const span = w + 4
    const cx = Math.floor(tick / 3) % span - 2

    wide(street, cx, '🐈', STREET)
  }

  return grid.map((cells, r) => ({ key: `trick${r}`, cells }))
}
