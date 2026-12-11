import { fill, hash, put, putWide } from '../cells'
import type { Band, Cell, LocalTime } from '../types'

// Martini (11 Nov): a lantern walk through a small town at dusk. St. Martin
// rides ahead on his horse, children follow with glowing paper lanterns and
// sing; a church on the left, and on the right a house with the roast goose
// (Martinigansl) in its window. Outside the walk hours St. Martin rides alone.

// The night sky, top to horizon.
const SKY = ['#1b2138', '#20283f', '#262f4a', '#29324e', '#2c3653', '#303a58'] as const
const STAR = '#fff4c2'
const STREET = '#2a3045'
const COBBLE = '#4a5370'
const STONE = '#59607a'
const STONE_DARK = '#454b63'
const ROOF = '#a33a3a'
const CHURCH_ROOF = '#3d4560'
const WALL = '#7a4a2a'
const TIMBER = '#3a2212'
const DOOR = '#3a2212'
const LIGHT = '#ffd36b'
const GOLD = '#e3b23c'
const TRUNK = '#4a2c14'
const LEAVES = ['#c8641e', '#8a5a2b', '#e3b23c'] as const
// Paper lantern colours and shapes. The backdrop uses the same colours.
export const LANTERN_COLORS = ['#ff8c1a', '#e3b23c', '#d7263d', '#ffb347', '#c45ab3', '#9fd8ef'] as const
const LANTERN_SHAPES = ['●', '◓', '✶', '●', '◓'] as const
const KIDS = ['🧒', '👧', '👦'] as const

// More rows only add sky; past this it is enough.
const MAX_ROWS = 7
// The goose house is 14 cells wide, 2 cells from the right edge.
const HOUSE = 14
// Each column takes 2 ticks (1.5 s) to walk.
const PACE = 2

// The lantern walk is in the evening, 16:00 to 21:00. No clock counts as the evening.
export const walkOn = (local: LocalTime | null): boolean => local === null || (local.hour >= 16 && local.hour < 21)

// More children join the walk as the context fills: 3 to 8.
export const kidsFor = (full: number): number => 3 + Math.floor(Math.min(100, Math.max(0, full)) / 20)

// Where St. Martin (the head of the walk) is: it starts mid-band and loops.
export const headAt = (w: number, tick: number, kids: number): number => {
  const length = 4 + 3 * kids
  const span = w + length + 4

  return ((Math.floor(tick / PACE) + Math.floor(w / 2)) % span) - 2
}

export const band: Band = input => {
  const { columns: w, tick, step, fill: full, local } = input

  if (w < 24) {
    return null
  }

  const rows = Math.min(input.maxRows, MAX_ROWS)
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
  // The background under a cell, so a lantern keeps what it passes in front of.
  const bgAt = (r: number, x: number): string => grid[r]?.[x]?.bg ?? sky(r)

  // Rows from the bottom: the street, the walls (1 or 2), the roofs, then sky.
  const street = rows - 1
  const walls = rows >= 5 ? 2 : 1
  const lower = street - 1
  const upper = street - walls
  const roof = rows >= 3 ? upper - 1 : -1

  // Stars above the roofs, twinkling slowly.
  for (let r = 0; r < Math.max(0, roof); r += 1) {
    for (let x = 0; x < w; x += 1) {
      const h = hash(r * 977 + x * 37 + 11)

      if (h % 23 === 0) {
        at(r, x, { ch: h % 3 === 0 ? '·' : '⋆', color: STAR, bg: sky(r), dim: (h + step) % 7 !== 0, star: true })
      }
    }
  }

  // A crescent moon high up, when there is open sky.
  if (roof >= 1) {
    wide(0, w - 26, '🌙', sky(0))
  }

  // The street: wet cobbles with a few fallen leaves.
  for (let x = 0; x < w; x += 1) {
    const h = hash(x * 13 + 5)

    at(
      street,
      x,
      h % 17 === 0
        ? { ch: '•', color: LEAVES[h % LEAVES.length], bg: STREET, dim: true }
        : h % 5 === 0
          ? { ch: '·', color: COBBLE, bg: STREET }
          : { ch: ' ', bg: STREET },
    )
  }

  // The church on the left: a stone nave with a lit window and a door,
  // a tower with a golden cross.
  const nave = Math.min(10, Math.floor(w / 4))
  for (let r = Math.max(0, upper); r <= lower; r += 1) {
    for (let x = 0; x < nave; x += 1) {
      at(r, x, { ch: ' ', bg: STONE })
    }
  }
  at(lower, 2, { ch: '▐', color: DOOR, bg: STONE })
  at(lower, 3, { ch: '▌', color: DOOR, bg: STONE })
  at(lower, 5, { ch: '▀', color: LIGHT, bg: STONE, dim: true })
  if (walls === 2) {
    at(upper, 2, { ch: '▀', color: LIGHT, bg: STONE, dim: true })
    at(upper, 5, { ch: '▀', color: LIGHT, bg: STONE, dim: true })
  }
  if (roof >= 0) {
    // The nave roof slopes up at the left end and meets the tower.
    at(roof, 0, { ch: '◢', color: CHURCH_ROOF, bg: sky(roof) })
    for (let x = 1; x < nave - 3; x += 1) {
      at(roof, x, { ch: ' ', bg: CHURCH_ROOF })
    }
    // The tower stands at the right end of the nave and rises above the roof.
    const tower = nave - 3
    const top = Math.max(0, roof - 1)

    for (let r = top; r <= lower; r += 1) {
      for (let x = tower; x < tower + 3; x += 1) {
        at(r, x, { ch: ' ', bg: STONE_DARK })
      }
    }
    // The clock face and a lit belfry.
    at(top, tower + 1, { ch: '○', color: GOLD, bg: STONE_DARK })
    if (top - 1 >= 0) {
      at(top - 1, tower, { ch: '◢', color: STONE_DARK, bg: sky(top - 1) })
      at(top - 1, tower + 1, { ch: '┼', color: GOLD, bg: STONE_DARK, bold: true })
      at(top - 1, tower + 2, { ch: '◣', color: STONE_DARK, bg: sky(top - 1) })
    }
  }

  // Bare autumn trees along the street, between the church and the house.
  const house = w - HOUSE - 2
  // Only with room for a crown (3 rows or more).
  for (let x = nave + 6; roof >= 0 && x < house - 4; x += 19) {
    const crown = lower - 1

    at(lower, x, { ch: '│', color: TRUNK, bg: sky(lower), bold: true })
    at(crown, x - 1, { ch: '╲', color: TRUNK, bg: sky(crown) })
    at(crown, x, { ch: '│', color: TRUNK, bg: sky(crown) })
    at(crown, x + 1, { ch: '╱', color: TRUNK, bg: sky(crown) })
    at(crown, x + 2, { ch: '•', color: LEAVES[x % LEAVES.length], bg: sky(crown) })
  }

  // The goose house on the right: a timbered wall, a red roof, and a big
  // lit window with the Martinigansl on the table.
  if (house > nave + 2) {
    for (let r = Math.max(0, upper); r <= lower; r += 1) {
      for (let x = house; x < house + HOUSE; x += 1) {
        at(r, x, { ch: ' ', bg: WALL })
      }
      at(r, house, { ch: '▌', color: TIMBER, bg: WALL })
      at(r, house + HOUSE - 1, { ch: '▐', color: TIMBER, bg: WALL })
    }
    if (roof >= 0) {
      at(roof, house - 1, { ch: '◢', color: ROOF, bg: sky(roof) })
      for (let x = house; x < house + HOUSE; x += 1) {
        at(roof, x, { ch: ' ', bg: ROOF })
      }
      at(roof, house + HOUSE, { ch: '◣', color: ROOF, bg: sky(roof) })
      at(roof, house + 10, { ch: '▐', color: TIMBER, bg: ROOF })
    }
    if (walls === 2) {
      at(upper, house + 3, { ch: '┼', color: TIMBER, bg: LIGHT })
      at(upper, house + 10, { ch: '┼', color: TIMBER, bg: LIGHT })
    }
    // The goose window: five warm cells with the roast in the middle.
    for (let x = house + 2; x < house + 7; x += 1) {
      at(lower, x, { ch: ' ', bg: LIGHT })
    }
    wide(lower, house + 3, '🍗', LIGHT)
    at(lower, house + 5, { ch: '∘', color: '#8a5a2b', bg: LIGHT })
    at(lower, house + 9, { ch: '▐', color: DOOR, bg: WALL })
    at(lower, house + 10, { ch: '▌', color: DOOR, bg: WALL })
    at(lower, house + 12, { ch: '┼', color: TIMBER, bg: LIGHT })
  }

  // The walk: St. Martin ahead, the children behind him with lanterns
  // swinging on the row above and songs rising.
  const kids = walkOn(local) ? kidsFor(full) : 0
  const head = headAt(w, tick, kids)

  for (let i = 0; i < kids; i += 1) {
    const x = head - 4 - 3 * i
    const h = hash(i * 71 + 3)

    wide(street, x, KIDS[h % KIDS.length] as string, STREET)
    // The lantern hangs above the child's hand and swings a little.
    const lx = x + 1 + ((Math.floor(tick / 2) + i) % 3 === 0 ? 1 : 0)

    if (lower >= 0 && lx >= 0 && lx < w) {
      at(lower, lx, {
        ch: LANTERN_SHAPES[i % LANTERN_SHAPES.length] as string,
        color: LANTERN_COLORS[h % LANTERN_COLORS.length],
        bg: bgAt(lower, lx),
        // A soft flicker: the flame dips now and then but keeps its colour.
        bold: (step + i) % 5 !== 0,
      })
    }
    // A note of the lantern song now and then, in open sky.
    const nr = lower - 1 - ((step + i) % 2)
    const nx = x + ((step + i) % 3)

    if (nr >= 0 && (step + i * 2) % 4 === 0 && grid[nr]?.[nx]?.ch === ' ' && grid[nr]?.[nx]?.bg === sky(nr)) {
      at(nr, nx, { ch: i % 2 === 0 ? '♪' : '♫', color: STAR, bg: sky(nr), dim: true })
    }
  }

  // St. Martin on his horse. Without the walk he rides alone, at a slower pace.
  // 🏇 is the only horse rider glyph; fonts draw it as a small jockey.
  const mx = kids > 0 ? head : headAt(w, Math.floor(tick / 2), 0)

  wide(street, mx, '🏇', STREET)

  return grid.map((cells, r) => ({ key: `martini${r}`, cells }))
}
