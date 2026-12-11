import { fill, hash, put, putText, putWide } from '../cells'
import type { Band, Cell, LocalTime } from '../types'

// Palmsonntag: the village walks along the path to the church, each person
// carrying a Palmbuschen with coloured ribbons. The bells ring. At night the
// path is empty, the Palmbuschen lean beside the tower and the windows glow.

// The night sky, top to horizon.
const SKY = ['#1b2138', '#20283f', '#262f4a', '#29324e', '#2c3653', '#303a58'] as const
// The day sky, top to horizon (as the desktop's day sky).
const DAY_SKY = ['#4a6b96', '#5274a0', '#5b7ea9', '#6488b2', '#6d91ba', '#779bc2'] as const
const STAR = '#fff4c2'
const GOLD = '#e3b23c'
const FAR = '#2b4a3c'
const GRASS = '#3f8a4c'
const PATH = '#8a7456'
const WALL = '#e8e0cc'
const ROOF = '#a33a3a'
const DOME = '#4f9a7a'
const DOOR = '#3a2212'
const WINDOW_DAY = '#5b6a8a'
const WINDOW_NIGHT = '#ffd36b'
const CLOUD = '#4b5577'
const CATKIN = '#d9d4c7'
const STEM = '#7a4a2a'
const LEAF = '#2e8b57'
const RIBBON = ['#d7263d', '#e3b23c', '#9fd8ef', '#c45ab3', '#f4f8fb'] as const
const FLOWER = ['#e3b23c', '#f4f8fb', '#c45ab3'] as const

// Who walks, front to back. Each carries a Palmbuschen; the first carries the cross.
const PEOPLE = ['👨', '🧒', '👩', '👧', '👴', '👦', '👵', '👩', '🧒', '👨', '👧', '👵'] as const
// Cells from one walker to the next.
const GAP = 4
// More rows only make the sky taller; past this it is enough.
const MAX_ROWS = 7

// The procession walks from 7:00 until 19:00. No clock counts as day.
export const procession = (local: LocalTime | null): boolean => local === null || (local.hour >= 7 && local.hour < 19)

// The church's left edge (its tower) at band width w.
export const towerAt = (w: number): number => Math.round(w * 0.7)

export const band: Band = input => {
  const { columns: w, tick, step, fill: full, local } = input

  if (w < 24) {
    return null
  }

  const rows = Math.min(input.maxRows, MAX_ROWS)
  const day = procession(local)
  // The row people walk in (on the path); a meadow below from 4 rows.
  const walk = rows >= 4 ? rows - 2 : rows - 1
  const sky = (r: number): string => (day ? DAY_SKY : SKY)[Math.round((r * (SKY.length - 1)) / Math.max(1, rows - 1))] as string

  const grid: Cell[][] = Array.from({ length: rows }, (_, r) =>
    fill(w, r === walk ? { ch: ' ', bg: PATH } : r > walk ? { ch: ' ', bg: GRASS } : { ch: ' ', bg: sky(r) }),
  )
  const at = (r: number, x: number, cell: Cell): void => {
    const row = grid[r]

    if (row !== undefined) {
      put(row, x, cell)
    }
  }
  const bgAt = (r: number, x: number): string => {
    const cell = grid[r]?.[x]

    // Behind an emoji on a half-filled cell, the lower half wins.
    return cell?.ch === '▄' ? (cell.color ?? sky(r)) : (cell?.bg ?? sky(r))
  }
  const wide = (r: number, x: number, ch: string): void => {
    const row = grid[r]

    if (row !== undefined && x >= 0) {
      putWide(row, x, ch, { bg: bgAt(r, x) })
    }
  }
  const blank = (r: number, x: number): boolean => grid[r]?.[x]?.ch === ' '

  // Stars at night.
  if (!day) {
    for (let r = 0; r < walk; r += 1) {
      for (let x = 0; x < w; x += 1) {
        const h = hash(r * 997 + x * 31 + 5)

        if (h % 17 === 0) {
          at(r, x, { ch: h % 3 === 0 ? '·' : '⋆', color: STAR, bg: sky(r), dim: (h + step) % 6 !== 0 })
        }
      }
    }
  }

  // Far green hills just above the path, from 3 rows.
  if (walk >= 2) {
    const r = walk - 1

    for (let x = 0; x < w; x += 1) {
      if (Math.sin(x * 0.11 + 1) + Math.sin(x * 0.037) * 0.8 > 0.1) {
        at(r, x, { ch: '▄', color: FAR, bg: sky(r) })
      }
    }
  }

  // Slow clouds by day, from 4 rows.
  if (day && rows >= 4) {
    for (let k = 0; k < Math.max(2, Math.round(w / 40)); k += 1) {
      const h = hash(k * 53 + 11)
      const len = 5 + (h % 6)
      const r = (h >>> 5) % Math.max(1, walk - 2)
      const loop = w + len + 6
      const x0 = ((((h >>> 9) % loop) + step) % loop) - len - 3

      for (let i = 0; i < len; i += 1) {
        const x = x0 + i

        if (x >= 0 && x < w && blank(r, x)) {
          at(r, x, i === 0 ? { ch: '▐', color: CLOUD, bg: sky(r) } : i === len - 1 ? { ch: '▌', color: CLOUD, bg: sky(r) } : { ch: ' ', bg: CLOUD })
        }
      }
    }
  }

  // Sun or moon, top middle, from 3 rows.
  if (rows >= 3) {
    wide(0, Math.round(w * 0.42), day ? '🌤' : '🌙')
  }

  // The church: a tower with an onion dome on the left, the nave to the right.
  const tx = towerAt(w)
  const naveW = Math.max(2, Math.min(14, w - tx - 5))
  const nx = tx + 3
  const window = day ? WINDOW_DAY : WINDOW_NIGHT
  // Tower shaft from the walk row up to the dome; a cross above the dome from 5 rows.
  const domeRow = walk >= 3 ? 1 : 0

  for (let r = domeRow + 1; r <= walk; r += 1) {
    for (let i = 0; i < 3; i += 1) {
      at(r, tx + i, { ch: ' ', bg: WALL })
    }
  }
  // Door at the foot, a clock and the bell window higher up.
  at(walk, tx + 1, { ch: '▄', color: day ? DOOR : WINDOW_NIGHT, bg: WALL })
  if (walk - domeRow >= 3) {
    at(domeRow + 2, tx + 1, { ch: '○', color: GOLD, bg: WALL, bold: true })
  }
  if (walk - domeRow >= 2) {
    at(domeRow + 1, tx + 1, { ch: ' ', bg: day ? DOOR : WINDOW_NIGHT })
  }
  // Onion dome and cross.
  at(domeRow, tx, { ch: '◢', color: DOME, bg: bgAt(domeRow, tx) })
  at(domeRow, tx + 1, { ch: '●', color: GOLD, bg: DOME })
  at(domeRow, tx + 2, { ch: '◣', color: DOME, bg: bgAt(domeRow, tx + 2) })
  if (domeRow >= 1) {
    at(domeRow - 1, tx + 1, { ch: '┼', color: GOLD, bg: bgAt(domeRow - 1, tx + 1), bold: true })
  }
  // Nave: walls in the walk row (and the one above from 5 rows), a red roof on top.
  const wallTop = rows >= 5 ? walk - 1 : walk
  const roofRow = wallTop - 1

  for (let i = 0; i < naveW; i += 1) {
    const x = nx + i

    for (let r = wallTop; r <= walk; r += 1) {
      at(r, x, i % 3 === 1 && (r < walk || wallTop === walk) ? { ch: '▪', color: window, bg: WALL } : { ch: ' ', bg: WALL })
    }
    if (roofRow >= 0) {
      at(roofRow, x, i === naveW - 1 ? { ch: '◣', color: ROOF, bg: bgAt(roofRow, x) } : { ch: ' ', bg: ROOF })
    }
  }

  // The bells ring by day: notes drift up beside the tower.
  if (day && domeRow + 1 <= walk - 1) {
    const r = domeRow + 1 + (step % Math.max(1, walk - domeRow - 1))

    at(r, tx - 2, { ch: step % 2 === 0 ? '♪' : '♫', color: GOLD, bg: bgAt(r, tx - 2) })
    if (roofRow - 1 >= 0) {
      at(roofRow - 1, nx + 1, { ch: step % 2 === 0 ? '♫' : '♪', color: GOLD, bg: bgAt(roofRow - 1, nx + 1), dim: true })
    }
  }

  // Meadow below the path: flowers and willow catkins (Palmkätzchen).
  for (let r = walk + 1; r < rows; r += 1) {
    for (let x = 0; x < w; x += 1) {
      const h = hash(r * 4099 + x * 17 + 3)

      if (h % 9 === 0) {
        at(r, x, { ch: h % 2 === 0 ? '*' : '.', color: FLOWER[(h >>> 4) % FLOWER.length], bg: GRASS })
      } else if (h % 23 === 1) {
        at(r, x, { ch: '°', color: CATKIN, bg: GRASS })
      }
    }
  }
  // A willow bush with catkins (Palmkätzchen) right of the church, from 4 rows.
  const bx = nx + naveW + 2

  if (walk >= 3 && bx + 2 < w) {
    // Twigs spread from the foot, a catkin at each tip.
    const twigs = ['╲', '│', '╱']

    twigs.forEach((ch, i) => {
      at(walk - 1, bx + i, { ch, color: STEM, bg: bgAt(walk - 1, bx + i) })
      at(walk - 2, bx + i, { ch: '°', color: CATKIN, bg: bgAt(walk - 2, bx + i), bold: true })
    })
    at(walk, bx + 1, { ch: '│', color: STEM, bg: PATH })
  }

  // Boxwood leaves dropped on the path: more as the context fills.
  for (let x = 0; x < tx - 1; x += 1) {
    const h = hash(x * 131 + 9)

    if (h % 100 < full * 0.3) {
      at(walk, x, { ch: h % 3 === 0 ? '∗' : '·', color: LEAF, bg: PATH })
    }
  }

  const carry = walk - 1

  if (day) {
    // The procession: one cell every two ticks, into the church door.
    const loop = tx + PEOPLE.length * GAP + 6
    const head = Math.floor(tick / 2) % loop

    PEOPLE.forEach((who, i) => {
      const x = head - i * GAP

      if (x < 0 || x + 1 >= tx) {
        return
      }
      wide(walk, x, who)
      if (carry < 0) {
        return
      }
      if (i === 0) {
        // The cross at the front.
        at(carry, x + 1, { ch: '┼', color: GOLD, bg: bgAt(carry, x + 1), bold: true })
        return
      }
      // The Palmbuschen, with ribbons fluttering behind it.
      wide(carry, x, '🌿')
      const rx = x - 1

      for (let k = 0; k < 2; k += 1) {
        if (rx - k >= 0 && [' ', '▄'].includes(grid[carry]?.[rx - k]?.ch ?? '')) {
          at(carry, rx - k, { ch: (step + i + k) % 2 === 0 ? '~' : '-', color: RIBBON[(i + k * 2) % RIBBON.length], bg: bgAt(carry, rx - k), bold: true })
        }
      }
    })
  } else {
    // Night: the Palmbuschen lean on the wall left of the tower.
    for (const dx of [-3, -6]) {
      const x = tx + dx

      if (x >= 0) {
        at(walk, x, { ch: '│', color: STEM, bg: PATH })
        if (carry >= 0) {
          wide(carry, x, '🌿')
        } else {
          at(walk, x + 1, { ch: '°', color: CATKIN, bg: PATH })
        }
      }
    }
  }

  // At 2 rows the scene still says what it is.
  if (rows === 2 && w >= 60 && !day) {
    putText(grid[0] as Cell[], 2, 'Palmsonntag', { color: GOLD, bg: sky(0), dim: true })
  }

  return grid.map((cells, r) => ({ key: `palm${r}`, cells }))
}
