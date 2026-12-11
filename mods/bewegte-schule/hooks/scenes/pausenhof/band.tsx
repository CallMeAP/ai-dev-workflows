import { fill, hash, put, putText, putWide } from '../cells'
import { nightLight } from '../night'
import type { Band, Cell, LocalTime } from '../types'

// Pausenhof: the big break. Kids play tag across the yard, pass a ball,
// skip rope and hop through a chalk Himmel-und-Hölle field. A tree on the
// left, the school with its bell on the right; the bell rings now and then.
// At night the yard is empty: the ball and the rope lie where they were left.
// More context, more chalk drawings on the ground.

const DAY_SKY = ['#2f7fc0', '#4a90cc', '#64a2d6', '#7db4e0', '#96c4e8'] as const
const NIGHT_SKY = ['#0b1a33', '#10223f', '#152a4a', '#1a3256', '#1f3a60'] as const
const STAR = '#fff4c2'
const CLOUD = '#f4f8fc'
const YARD = '#8a8f97'
const FLOOR = '#7b8088'
const NIGHT_YARD = '#454a52'
const NIGHT_FLOOR = '#3c4047'
// The chalk field is a little lighter than the ground.
const FIELD = '#959aa2'
const NIGHT_FIELD = '#4d525a'
const CRACK = '#6a6f77'
const CHALK = ['#f4f4ee', '#dedc00', '#f2a6d4', '#9fd0ff', '#b9f28a'] as const
const CROWN = '#68b022'
const CROWN_DARK = '#4f8a1a'
const TRUNK = '#6b4423'
const WALL = '#f1e6cf'
const ROOF = '#c50c1f'
const DOOR = '#0065ae'
const GLASS = '#bfe0f5'
const LIT = '#ffd36b'
const DARK_GLASS = '#2b3a55'
const SIGN = '#4A4A4A'
const ROPE = '#B5007C'
const BALL = '#ffffff'
const NOTE = '#dedc00'
// The four colours of the award ribbon on the school wall.
const RIBBON = ['#68b022', '#dedc00', '#c50c1f', '#B5007C'] as const

const MAX_ROWS = 7
const SCHOOL = 18
// Widths of the three games, in cells.
const ROPE_W = 11
const HOP_W = 17
const BALL_MIN = 12
const BALL_MAX = 22

// Night from 19:00 to 06:59; no clock reads as day.
export const isNight = (local: LocalTime | null): boolean => local !== null && (local.hour >= 19 || local.hour < 7)

// The bell rings for 3 s every 30 s.
export const ringing = (tick: number): boolean => tick % 40 < 4

type Game = { name: 'hop' | 'rope' | 'ball'; x: number; width: number }

// Which games fit between `from` and `to`, and where each one stands.
// Rope first, then the ball game, then the chalk field (needs a ground row).
export const games = (from: number, to: number, hasFloor: boolean): Game[] => {
  const room = to - from
  const picked: { name: Game['name']; width: number }[] = []
  let used = 0
  const add = (name: Game['name'], width: number): void => {
    const gap = picked.length > 0 ? 3 : 0

    if (width > 0 && used + gap + width <= room) {
      picked.push({ name, width })
      used += gap + width
    }
  }

  add('rope', ROPE_W)
  const ballWidth = Math.min(BALL_MAX, room - used - (picked.length > 0 ? 3 : 0))
  if (ballWidth >= BALL_MIN) {
    add('ball', ballWidth)
  }
  if (hasFloor) {
    add('hop', HOP_W)
  }

  // Left to right: chalk field, rope, ball game; spare room spread evenly.
  const order: Game['name'][] = ['hop', 'rope', 'ball']
  const sorted = order.flatMap(name => picked.filter(g => g.name === name))
  const extra = Math.floor((room - used) / (sorted.length + 1))
  let x = from + extra

  return sorted.map(g => {
    const game = { ...g, x }
    x += g.width + 3 + extra

    return game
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
  // Rows above the kids: sky, tree and school. `air` is the one right above them.
  const sky = playRow
  const air = sky - 1
  const palette = night ? NIGHT_SKY : DAY_SKY
  const skyBg = (r: number): string => palette[sky <= 1 ? palette.length - 1 : Math.round((r * (palette.length - 1)) / (sky - 1))] as string
  const yard = night ? NIGHT_YARD : YARD
  const floor = night ? NIGHT_FLOOR : FLOOR
  const big = sky >= 3

  const grid: Cell[][] = Array.from({ length: total }, (_, r) =>
    fill(w, { ch: ' ', bg: r === floorRow ? floor : r === playRow ? yard : skyBg(r) }),
  )

  // The colour behind cell (r, x); a full block counts as its own colour.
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
  // Whether (r, x) is still plain, untouched sky.
  const open = (r: number, x: number): boolean => grid[r]?.[x]?.ch === ' ' && grid[r]?.[x]?.bg === skyBg(r)

  // Stars at night, clouds by day; never in the row right above the kids.
  for (let r = 0; r < air; r += 1) {
    for (let x = 0; x < w; x += 1) {
      const h = hash(r * 997 + x * 13 + 5)

      if (night && h % 17 === 0) {
        over(r, x, { ch: h % 3 === 0 ? '⋆' : '·', color: STAR, dim: ((h >>> 4) + step) % 6 !== 0, star: true })
      }
    }
  }
  if (!night && air >= 1) {
    const clouds = Math.max(1, Math.floor(w / 50))

    for (let i = 0; i < clouds; i += 1) {
      const h = hash(i * 41 + 9)
      const r = (h >>> 6) % air
      // One cell every 9 s.
      const x0 = (((h % w) + Math.floor(step / 3)) % (w + 8)) - 6

      ;['▟', '█', '█', '█', '▙'].forEach((ch, j) => {
        if (open(r, x0 + j)) {
          over(r, x0 + j, ch === '█' ? { ch: ' ', bg: CLOUD } : { ch, color: CLOUD })
        }
      })
    }
  }

  // The sun by day, the moon at night, in the top row.
  const sunX = Math.round(w * 0.5)
  if (sky >= 1) {
    wide(0, sunX, night ? '🌙' : '🌞')
  }

  // A bird flies across the top row by day, now and then.
  if (!night && sky >= 2) {
    const bx = w + 6 - (tick % (w + 60))

    if (bx >= 0 && bx < w - 1 && Math.abs(bx - sunX) > 2) {
      wide(0, bx, '🐦')
    }
  }

  // The tree on the left: a round crown and a trunk, or a small tree emoji.
  const tx = 1
  if (big) {
    const crown = Math.min(3, air)

    for (let i = 0; i < crown; i += 1) {
      const r = air - crown + i

      if (i === 0 && crown >= 2) {
        for (let j = 1; j <= 5; j += 1) {
          over(r, tx + j, { ch: '▄', color: CROWN })
        }
      } else {
        for (let j = 0; j <= 6; j += 1) {
          // The leaves rustle: the dots move a little every step.
          const h = hash(r * 31 + j * 7 + (step % 2))

          at(r, tx + j, h % 3 === 0 ? { ch: '•', color: CROWN_DARK, bg: CROWN } : { ch: ' ', bg: CROWN })
        }
      }
    }
    at(air, tx + 3, { ch: '█', color: TRUNK })
    at(playRow, tx + 3, { ch: '█', color: TRUNK })
  } else {
    wide(Math.max(0, air), tx, '🌳')
  }

  // The school on the right with its bell, or a small school emoji.
  const ring = !night && ringing(tick)
  let bellX = w - 6
  let bellRow = Math.max(0, air)
  if (big) {
    const sx = w - SCHOOL - 1
    const height = Math.min(4, sky)
    const roof = sky - height

    over(roof, sx, { ch: '◢', color: ROOF })
    for (let j = 1; j < SCHOOL - 1; j += 1) {
      at(roof, sx + j, { ch: '█', color: ROOF })
    }
    over(roof, sx + SCHOOL - 1, { ch: '◣', color: ROOF })

    for (let r = roof + 1; r <= air; r += 1) {
      for (let j = 1; j < SCHOOL - 1; j += 1) {
        at(r, sx + j, { ch: ' ', bg: WALL })
      }
      if (r === roof + 1) {
        putText(grid[r] as Cell[], sx + 6, 'SCHULE', { color: SIGN, bg: WALL, bold: true })
        RIBBON.forEach((color, k) => at(r, sx + 13 + k, { ch: '●', color, bg: WALL }))
      } else {
        for (const j of [2, 6, 10, 14]) {
          if (r === air && j === 6) {
            continue
          }
          // At night only a few windows are still lit.
          const lit = night && hash(r * 7 + j) % 3 === 0
          const color = night ? (lit ? LIT : DARK_GLASS) : GLASS

          at(r, sx + j, { ch: '█', color })
          at(r, sx + j + 1, { ch: '█', color })
        }
      }
      if (r === air) {
        at(r, sx + 8, { ch: ' ', bg: DOOR })
        at(r, sx + 9, { ch: '·', color: NOTE, bg: DOOR })
      }
    }
    bellX = sx + 2
    bellRow = roof + 1
  } else {
    wide(Math.max(0, air), w - 3, '🏫')
  }

  // The bell: shown on the wall (big) or beside the school while it rings,
  // swinging one cell; notes rise beside it.
  if (big || ring) {
    wide(bellRow, bellX - (ring && tick % 2 === 1 ? 1 : 0), '🔔')
  }
  if (ring) {
    for (let k = 0; k < 3; k += 1) {
      const r = bellRow - k + ((tick + k) % 2)
      const x = bellX - 3 - k * 3

      if (r >= 0 && r < sky && grid[r]?.[x]?.ch === ' ') {
        over(r, x, { ch: k % 2 === 0 ? '♪' : '♫', color: NOTE, bold: true })
      }
    }
  }

  // The ground: a few cracks in the asphalt.
  if (floorRow >= 0) {
    for (let x = 0; x < w; x += 1) {
      if (hash(x * 17 + 3) % 11 === 0) {
        over(floorRow, x, { ch: hash(x) % 2 === 0 ? '·' : '‿', color: CRACK })
      }
    }
  }

  // Where the games are.
  const from = big ? 10 : 4
  const to = sky === 0 ? w - 7 : w - 1
  const placed = games(from, to, floorRow >= 0)
  const find = (name: Game['name']): Game | undefined => placed.find(g => g.name === name)

  // Himmel und Hölle: eight chalk squares on the ground.
  const hop = find('hop')
  if (hop !== undefined && floorRow >= 0) {
    // The kid hops 1 to 8 and back, one square every 1.5 s.
    const seq = Math.floor(tick / 2) % 16
    const square = seq < 8 ? seq : 15 - seq
    const stone = hash(Math.floor(tick / 32) + 3) % 8

    for (let i = 0; i <= 8; i += 1) {
      at(floorRow, hop.x + 2 * i, { ch: '│', color: CHALK[0], bg: night ? NIGHT_FIELD : FIELD, dim: night })
    }
    for (let i = 0; i < 8; i += 1) {
      const here = !night && i === square
      const look = { bg: here ? CHALK[0] : night ? NIGHT_FIELD : FIELD, dim: night }

      if (i === stone && !here) {
        at(floorRow, hop.x + 2 * i + 1, { ch: '◆', color: '#d8d8d8', ...look })
      } else {
        at(floorRow, hop.x + 2 * i + 1, { ch: String(i + 1), color: here ? SIGN : CHALK[1 + (i % 4)], bold: true, ...look })
      }
    }
    if (!night) {
      const up = tick % 2 === 1 && air >= 0
      wide(up ? air : playRow, hop.x + 2 * square + 1, '👧')
    }
  }

  // Chalk drawings on the free ground; more as the context fills.
  if (floorRow >= 0) {
    for (let x = 0; x < w; x += 1) {
      const h = hash(x * 29 + 11)
      const cell = grid[floorRow]?.[x]

      if (cell?.ch === ' ' && cell.bg === floor && h % 100 < input.fill / 4) {
        over(floorRow, x, { ch: ['☆', '♥', '○', '✿', '~'][(h >>> 7) % 5] as string, color: CHALK[(h >>> 3) % CHALK.length], dim: night })
      }
    }
  }

  // Skipping rope: two kids turn it, one jumps. Rope over the head, then
  // under the feet while the jumper is up.
  const rope = find('rope')
  if (rope !== undefined) {
    const span = Array.from({ length: 7 }, (_, i) => rope.x + 2 + i)

    if (night) {
      const r = floorRow >= 0 ? floorRow : playRow
      span.forEach(x => over(r, x, { ch: '~', color: ROPE, dim: true }))
    } else {
      const overhead = tick % 2 === 0
      const jumperUp = !overhead && air >= 0

      wide(playRow, rope.x, '🧒')
      wide(playRow, rope.x + 9, '👧')
      if (overhead) {
        if (air >= 0) {
          span.forEach((x, i) => over(air, x, { ch: i === 0 ? '╭' : i === 6 ? '╮' : '─', color: ROPE, bold: true }))
        }
        wide(playRow, rope.x + 4, '👦')
      } else {
        const r = floorRow >= 0 ? floorRow : playRow

        span.forEach((x, i) => {
          if (r !== playRow || !(x === rope.x + 4 || x === rope.x + 5) || jumperUp) {
            over(r, x, { ch: i === 0 ? '╰' : i === 6 ? '╯' : '─', color: ROPE, bold: true })
          }
        })
        wide(jumperUp ? air : playRow, rope.x + 4, '👦')
      }
    }
  }

  // The ball game: two kids pass a ball, high in the middle of each pass.
  const game = find('ball')
  if (game !== undefined) {
    const length = game.width - 5

    if (night) {
      over(playRow, game.x + Math.floor(game.width / 2), { ch: '●', color: BALL, dim: true })
    } else {
      const t = tick % (2 * length)
      const p = t <= length ? t : 2 * length - t
      const high = air >= 0 && p > length / 4 && p < (3 * length) / 4

      wide(playRow, game.x, '👦')
      wide(playRow, game.x + game.width - 2, '👧')
      over(high ? air : playRow, game.x + 2 + p, { ch: '●', color: BALL, bold: true })
    }
  }

  // Tag: one kid runs, another chases, right to left across the whole yard.
  if (!night) {
    const loop = w + 24
    const rx = w + 4 - ((tick + 7) % loop)
    const cx = rx + 5 - (step % 3)

    for (const [x, kid] of [[rx, '🏃'], [cx, '🧒']] as const) {
      if (x >= 0 && x < w - 1) {
        wide(playRow, x, kid)
        if (floorRow < 0 && grid[playRow]?.[x + 2]?.ch === ' ') {
          over(playRow, x + 2, { ch: '·', color: CHALK[0], dim: true })
        }
      }
    }
  }

  // In one row the tree, the school and the bell stand in the kids' row: drawn last, in front.
  if (sky === 0) {
    wide(0, tx, '🌳')
    wide(0, w - 3, '🏫')
    if (ring) {
      wide(0, bellX - (tick % 2), '🔔')
    }
  }

  if (night) {
    nightLight(grid[0], step)
  }
  return grid.map((cells, r) => ({ key: `hof${r}`, cells }))
}
