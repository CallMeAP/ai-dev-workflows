import { fill, hash, put, putWide } from '../cells'
import type { Band, Cell, LocalTime } from '../types'

// Turnsaal: the gym hall. A kid climbs the Sprossenwand, another the rope
// from the ceiling; one balances on the long bench, one tumbles on the mats,
// two pass a ball and one shoots at the basket. Coloured balls bounce all
// over the hall. High windows show the day outside or the night; at night
// the lamps glow brighter (the evening club is training). More context, more balls.

const CEILING = '#8e98a3'
const BEAM = '#6f7883'
const WALL = '#ece6d8'
// The padded lower wall behind the kids, in brand blue.
const PAD = '#0065ae'
const PAD_SEAM = '#0b5a96'
const FLOOR = '#d2a467'
const FLOOR_GRAIN = '#bf8f52'
const DAY_GLASS = '#a8d4f0'
const NIGHT_GLASS = '#16233d'
const LAMP = '#fff2a8'
const WOOD = '#b07a3c'
const ROPE = '#8b5a2b'
const BENCH = '#c8955a'
const MAT = '#2f5f9e'
const MAT_EDGE = '#244c80'
const BOARD = '#ffffff'
const RIM = '#c50c1f'
const STAR = '#fff4c2'
// Brand colours: court lines, pennants and the bouncing balls.
const BRAND = ['#68b022', '#dedc00', '#c50c1f', '#B5007C', '#0065ae'] as const

const MAX_ROWS = 7
const BARS = 7
// Widths of the things in the middle of the hall, in cells.
const PASS_MIN = 12
const PASS_MAX = 20
const BENCH_W = 10
const MAT_W = 12
const ROPE_W = 3

// Night from 19:00 to 06:59; no clock reads as day.
export const isNight = (local: LocalTime | null): boolean => local !== null && (local.hour >= 19 || local.hour < 7)

// Going up and down: 0, 1, .., top, .., 1, 0, 0, 1, ..
const bounce = (t: number, top: number): number => {
  if (top <= 0) {
    return 0
  }
  const p = ((t % (2 * top)) + 2 * top) % (2 * top)

  return p <= top ? p : 2 * top - p
}

type Spot = { name: 'pass' | 'bench' | 'rope' | 'mat'; x: number; width: number }

// What fits between `from` and `to`, and where. The ball game first, then
// the bench, the rope and the mats (mats need a floor row).
export const spots = (from: number, to: number, hasFloor: boolean): Spot[] => {
  const room = to - from
  const picked: { name: Spot['name']; width: number }[] = []
  let used = 0
  const gap = (): number => (picked.length > 0 ? 3 : 0)
  const add = (name: Spot['name'], width: number): void => {
    if (used + gap() + width <= room) {
      used += gap() + width
      picked.push({ name, width })
    }
  }

  const pass = Math.min(PASS_MAX, room - gap())
  if (pass >= PASS_MIN) {
    add('pass', pass)
  }
  add('bench', BENCH_W)
  add('rope', ROPE_W)
  if (hasFloor) {
    add('mat', MAT_W)
  }

  // Left to right: rope, mats, bench, ball game; spare room spread evenly.
  const order: Spot['name'][] = ['rope', 'mat', 'bench', 'pass']
  const sorted = order.flatMap(name => picked.filter(s => s.name === name))
  const extra = Math.floor((room - used) / (sorted.length + 1))
  let x = from + extra

  return sorted.map(s => {
    const spot = { ...s, x }
    x += s.width + 3 + extra

    return spot
  })
}

export const band: Band = input => {
  const { columns: w, tick, step, local } = input

  if (w < 24) {
    return null
  }

  const night = isNight(local)
  const total = Math.max(1, Math.min(input.maxRows, MAX_ROWS))
  const floorRow = total >= 3 ? total - 1 : -1
  const playRow = total >= 3 ? total - 2 : total - 1
  // Rows above the kids: the ceiling (with windows) on top when there is room, then wall.
  const ceiling = playRow >= 2 ? 0 : -1
  const wallTop = ceiling + 1
  const glass = night ? NIGHT_GLASS : DAY_GLASS

  const grid: Cell[][] = Array.from({ length: total }, (_, r) =>
    fill(w, { ch: ' ', bg: r === floorRow ? FLOOR : r === playRow ? PAD : r === ceiling ? CEILING : WALL }),
  )

  const bgAt = (r: number, x: number): string | undefined => {
    const cell = grid[r]?.[x]

    return cell?.bg ?? (cell?.ch === '█' ? cell.color : undefined)
  }
  const at = (r: number, x: number, cell: Cell): void => {
    const row = grid[r]

    if (row !== undefined) {
      put(row, x, cell)
    }
  }
  const over = (r: number, x: number, cell: Cell): void => at(r, x, { ...cell, bg: bgAt(r, x) })
  const wide = (r: number, x: number, ch: string): void => {
    const row = grid[r]

    if (row !== undefined) {
      putWide(row, x, ch, { bg: bgAt(r, x) })
    }
  }
  // A small thing that never cuts a wide glyph in half (the bouncing balls).
  const soft = (r: number, x: number, cell: Cell): void => {
    const here = grid[r]?.[x]

    if (here !== undefined && here.ch !== '' && grid[r]?.[x + 1]?.ch !== '') {
      over(r, x, cell)
    }
  }

  // The ceiling: beams, high windows and lamps between them.
  if (ceiling >= 0) {
    for (let x = 0; x < w; x += 1) {
      const k = x % 16

      if (k >= 2 && k <= 9) {
        // A window: glass with a frame in the middle; stars at night, a cloud by day.
        const h = hash(x * 13 + 7)
        const look: Cell =
          k === 5 || k === 6
            ? { ch: '│', color: BEAM, bg: glass }
            : night && h % 5 === 0
              ? { ch: '·', color: STAR, bg: glass, dim: (h + step) % 4 !== 0, view: true }
              : !night && (x + Math.floor(step / 4)) % 23 < 2
                ? { ch: '▄', color: '#ffffff', bg: glass, view: true }
                : { ch: ' ', bg: glass, view: true }

        at(ceiling, x, look)
      } else if (k === 12) {
        at(ceiling, x, { ch: '◓', color: LAMP, bg: CEILING, bold: night, dim: !night })
      } else {
        at(ceiling, x, { ch: k % 2 === 0 ? '╤' : '═', color: BEAM, bg: CEILING })
      }
    }
  }

  // Pennants in the brand colours along the top of the wall.
  if (playRow - wallTop >= 2) {
    for (let x = 1; x < w; x += 2) {
      over(wallTop, x, { ch: '▼', color: BRAND[Math.floor(x / 2) % BRAND.length] as string })
    }
  }

  // The padded wall: a seam every few cells.
  for (let x = 0; x < w; x += 1) {
    if (x % 6 === 5) {
      at(playRow, x, { ch: '│', color: PAD_SEAM, bg: PAD })
    }
  }

  // The floor: parquet grain and court lines in the brand colours.
  if (floorRow >= 0) {
    for (let x = 0; x < w; x += 1) {
      if (x % 24 === 12) {
        at(floorRow, x, { ch: '┃', color: BRAND[Math.floor(x / 24) % 4] as string, bg: FLOOR, bold: true })
      } else if (hash(x * 7 + 1) % 5 === 0) {
        at(floorRow, x, { ch: '─', color: FLOOR_GRAIN, bg: FLOOR })
      }
    }
  }

  // The Sprossenwand on the left, from the floor up to the ceiling.
  const climbRows = playRow - wallTop + 1
  for (let r = wallTop; r <= playRow; r += 1) {
    for (let j = 0; j < BARS; j += 1) {
      const ch = j === 0 ? '╟' : j === BARS - 1 ? '╢' : j % 3 === 0 ? '╫' : '─'

      over(r, 1 + j, { ch, color: WOOD, bold: true })
    }
  }
  // A kid climbs up and down it, one rung every 3 s.
  const climber = playRow - bounce(step, climbRows - 1)
  wide(climber, 2 + (step % 2) * 3, '🧗')

  // The basket on the right wall, from two rows above the kids.
  const hoopRow = playRow >= 2 ? Math.max(wallTop, playRow - 2) : -1
  const rimX = w - 6
  const hasHoop = hoopRow >= 0 && w >= 40
  // A kid shoots from the right side of the hall when it is wide enough.
  const shooter = hasHoop && w >= 60 ? w - 22 : -1

  // Where the things in the middle go.
  const from = BARS + 3
  const to = shooter >= 0 ? shooter - 3 : hasHoop ? w - 8 : w - 1
  const placed = spots(from, to, floorRow >= 0)
  const find = (name: Spot['name']): Spot | undefined => placed.find(s => s.name === name)

  // The climbing rope from the ceiling, a kid going up and down it.
  const rope = find('rope')
  if (rope !== undefined) {
    const x = rope.x + 1
    const top = ceiling >= 0 ? ceiling : 0

    if (ceiling >= 0) {
      at(ceiling, x, { ch: '┬', color: ROPE, bg: CEILING })
    }
    for (let r = ceiling >= 0 ? ceiling + 1 : 0; r <= playRow; r += 1) {
      over(r, x, { ch: '│', color: ROPE, bold: true })
    }
    const kidRow = playRow - bounce(Math.floor(tick / 3), playRow - top - (ceiling >= 0 ? 1 : 0))
    wide(kidRow, x, '🧒')
  }

  // The mats on the floor, a kid tumbling along them.
  const mat = find('mat')
  if (mat !== undefined && floorRow >= 0) {
    for (let j = 0; j < mat.width; j += 1) {
      at(floorRow, mat.x + j, j % 4 === 3 ? { ch: '▏', color: MAT_EDGE, bg: MAT } : { ch: ' ', bg: MAT })
    }
    wide(playRow, mat.x + bounce(Math.floor(tick / 2), mat.width - 2), tick % 4 < 2 ? '🤸' : '🧒')
  }

  // The long bench, a kid balancing along it.
  const bench = find('bench')
  if (bench !== undefined) {
    for (let j = 0; j < bench.width; j += 1) {
      over(playRow, bench.x + j, { ch: '▄', color: BENCH })
    }
    if (floorRow >= 0) {
      over(floorRow, bench.x + 1, { ch: '▀', color: WOOD })
      over(floorRow, bench.x + bench.width - 2, { ch: '▀', color: WOOD })
    }
    wide(playRow, bench.x + bounce(Math.floor(tick / 3), bench.width - 2), '👧')
  }

  // Two kids throw a ball to each other, high in the middle.
  const pass = find('pass')
  if (pass !== undefined) {
    const length = pass.width - 5
    const p = bounce(tick, length)
    const high = Math.min(playRow - wallTop, 2)
    const lift = Math.round(high * Math.sin((Math.PI * p) / length))

    wide(playRow, pass.x, '👦')
    wide(playRow, pass.x + pass.width - 2, '👧')
    over(playRow - lift, pass.x + 2 + p, { ch: '●', color: '#c50c1f', bold: true })
  }

  // The basket: board, red rim and net; the shooter throws, the ball drops through.
  if (hasHoop) {
    at(hoopRow, w - 3, { ch: '█', color: BOARD })
    if (hoopRow - 1 >= wallTop) {
      at(hoopRow - 1, w - 3, { ch: '█', color: BOARD })
    }
    at(hoopRow, w - 4, { ch: '┤', color: '#9aa3ad', bg: WALL })
    at(hoopRow, rimX, { ch: '═', color: RIM, bg: WALL, bold: true })
    at(hoopRow, rimX + 1, { ch: '═', color: RIM, bg: WALL, bold: true })
    const t = tick % 16
    const swish = t === 10 || t === 11
    at(hoopRow + 1, rimX, { ch: '▽', color: swish ? '#dedc00' : '#ffffff', bg: bgAt(hoopRow + 1, rimX), bold: swish })

    if (shooter >= 0) {
      wide(playRow, shooter, t < 2 ? '🙌' : '🧒')
      let bx = shooter
      let br = playRow
      if (t >= 1 && t <= 9) {
        // In flight: from the shooter's hands up over the rim.
        const f = (t - 1) / 8
        bx = Math.round(shooter + 2 + f * (rimX - shooter - 2))
        br = Math.round(playRow - (playRow - hoopRow) * f - 2 * Math.sin(Math.PI * f))
      } else if (t >= 10) {
        // Through the net and down to the floor, then back to the shooter.
        bx = rimX
        br = Math.min(playRow, hoopRow + (t - 9))
      }
      br = Math.max(wallTop, br)
      if (t !== 0) {
        const row = grid[br]
        if (row !== undefined && bx >= 0 && bx < w - 1 && row[bx + 1]?.bg !== undefined) {
          putWide(row, bx, '🏀', { bg: bgAt(br, bx) })
        }
      }
    }
  }

  // Coloured balls bounce around the hall; more as the context fills.
  const balls = 1 + Math.round(input.fill / 25)
  for (let i = 0; i < balls; i += 1) {
    const h = hash(i * 53 + 17)
    const drift = Math.floor(tick / 2) % w
    const x = ((h % w) + (i % 2 === 0 ? drift : w - drift)) % w
    const top = Math.min(playRow - wallTop, 1 + (i % 3))
    const up = bounce(tick + i, top)
    const color = BRAND[i % 4] as string

    soft(playRow - up, x, { ch: total === 1 && tick % 2 === 1 ? '•' : '●', color, bold: true })
  }

  return grid.map((cells, r) => ({ key: `halle${r}`, cells }))
}
