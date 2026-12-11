import { hash, put, putWide } from '../cells'
import type { Band, BandRow, Cell } from '../types'

// Halloween: a witch on her broom crosses a huge moon, a black cat sits on a
// fence below, stars twinkle and autumn leaves drift by. More context, more
// leaves on the ground.
//
// The big shapes (moon, witch, fence, cat, ground) are drawn on a grid of
// half cells, so each cell holds two of them: top and bottom ('▀').
// Stars, leaves, the cat's eyes and the broom sparkle go on top as glyphs.

// Night sky, top to horizon.
const SKY = ['#1b2138', '#20283f', '#262f4a', '#29324e', '#2c3653', '#303a58'] as const
const STAR = '#fff4c2'
const MOON = '#f4d27a'
const CRATER = '#e6bd5f'
// The sky lit by the moon, just around it.
const HALO = '#3a4468'
// The witch is a dark purple, so she stays apart from the black cat.
const WITCH = '#3d1f5c'
const CAT = '#0a0a0f'
const EYE = '#f2e13a'
const FENCE = '#5a4636'
const GROUND = '#161b2b'
const GRASS = '#2a3a2e'
const GOLD = '#e3b23c'
const LEAVES = ['#d9772b', '#b8452a', '#e3b23c', '#c8622a'] as const

// The witch, flying right: # is her, . is nothing. A pointed hat with a wide
// brim, and the broom's bristles fanned out at the back. `broom` is the row
// of the broom stick. Big, small, tiny, and mini (hat and broom only).
type Witch = { rows: readonly string[]; broom: number }
const WITCH_BIG: Witch = {
  rows: [
    '.........#......',
    '........##......',
    '.......###......',
    '.....#######....',
    '.......###......',
    '......#####.#...',
    '##...######.....',
    '################',
    '##......#.#.....',
  ],
  broom: 7,
}
const WITCH_SMALL: Witch = {
  rows: [
    '.......#....',
    '......##....',
    '....######..',
    '......###...',
    '##...####...',
    '############',
    '##.....#....',
  ],
  broom: 5,
}
const WITCH_TINY: Witch = {
  rows: ['.....#...', '....##...', '..######.', '##..##...', '#########'],
  broom: 4,
}
const WITCH_MINI: Witch = { rows: ['.....#...', '...#####.', '#########'], broom: 2 }

// Ground, fence and cat body heights in half cells, by band height. Chosen so
// the cat's head fills one whole cell row (its eyes go there) and, from 3
// rows up, its ears show above it.
const SPLITS: Record<number, [number, number, number]> = { 2: [1, 1, 0], 3: [1, 1, 0], 4: [2, 1, 1], 5: [2, 2, 2] }

const mod = (n: number, m: number): number => ((n % m) + m) % m

export const band: Band = input => {
  const { columns, maxRows, tick, step, fill: full, local } = input

  if (columns < 24) {
    return null
  }

  const total = Math.min(maxRows, 9)
  const H = total * 2
  // Ground, fence and cat body heights, in half cells. Chosen so the cat's
  // head always fills one whole cell row (its eyes go there).
  const [g, f, b] = SPLITS[total] ?? [2, 4, 2]
  const groundTop = H - g
  const fenceTop = groundTop - f
  const bodyTop = fenceTop - b
  const headTop = bodyTop - 2

  // Sky colour of a cell row, lighter towards the horizon.
  const skyRows = Math.max(1, Math.ceil(groundTop / 2))
  const skyOf = (r: number): string => SKY[skyRows <= 1 ? 5 : Math.min(5, Math.round((r * 5) / (skyRows - 1)))] as string

  // The half-cell grid: one colour per half.
  const px: string[][] = Array.from({ length: H }, (_, h) => Array.from({ length: columns }, () => skyOf(h >> 1)))
  const dot = (x: number, h: number, color: string): void => {
    if (x >= 0 && x < columns && h >= 0 && h < H) {
      ;(px[h] as string[])[x] = color
    }
  }

  // The moon: huge, right of the middle, with a soft halo and a few craters.
  // In a low band it is rising: a dome cut by the horizon. Else a whole disc
  // with one half row of sky above it.
  const rising = groundTop < 8
  const R = rising ? groundTop - 0.3 : Math.min(Math.round(groundTop * 0.45), (groundTop - 2) / 2)
  const mx = Math.round(columns * 0.64)
  const my = rising ? groundTop : groundTop / 2
  for (let h = 0; h < groundTop; h += 1) {
    for (let x = Math.floor(mx - R - 3); x <= mx + R + 3; x += 1) {
      const d = Math.hypot(x - mx, h + 0.5 - my)
      if (d <= R) {
        dot(x, h, MOON)
      } else if (d <= R + 1.6 && R >= 4) {
        dot(x, h, HALO)
      }
    }
  }
  // Craters: a few fixed spots on a big moon.
  if (!rising && R >= 5) {
    const spots: [number, number, number, number][] = [[-0.35, -0.3, 2, 2], [0.3, 0.2, 2, 1], [-0.1, 0.5, 2, 1]]
    spots.forEach(([dx, dy, w, t]) => {
      const x0 = Math.round(mx + dx * R)
      const h0 = Math.round(my + dy * R)
      for (let h = h0; h < h0 + t; h += 1) {
        for (let x = x0; x < x0 + w; x += 1) {
          dot(x, h, CRATER)
        }
      }
    })
  }

  // The witch: across the band at moon height, bobbing a little.
  const shape = groundTop >= 10 ? WITCH_BIG : groundTop >= 8 ? WITCH_SMALL : groundTop >= 5 ? WITCH_TINY : WITCH_MINI
  const tall = shape.rows.length
  const ww = (shape.rows[0] as string).length
  const wx = mod(tick, columns + ww + 8) - ww - 4
  const bob = [0, 0, 1, 1][mod(Math.floor(tick / 3), 4)] as number
  const middle = rising ? groundTop / 2 : my
  let wy = Math.max(0, Math.min(groundTop - tall, Math.round(middle) - Math.ceil(tall / 2) - 1 + bob))
  // Keep her above the cat's ears, with a gap, when the band has room.
  const highest = headTop - 2 - tall
  if (highest >= 0) {
    wy = Math.min(wy, highest)
  }
  shape.rows.forEach((line, i) => {
    Array.from(line).forEach((c, j) => c === '#' && dot(wx + j, wy + i, WITCH))
  })
  // The row of her broom, for the sparkle behind it.
  const broomH = wy + shape.broom

  // The fence on the left: pickets every third cell, rails between them.
  const fx0 = Math.round(columns * 0.05)
  const fx1 = Math.round(columns * 0.4)
  for (let x = fx0; x <= fx1; x += 1) {
    const picket = (x - fx0) % 3 === 0
    for (let h = fenceTop; h < groundTop; h += 1) {
      // A rail is the bottom half row, or two rails on a tall fence.
      const rail = h === groundTop - 1 || (f === 4 && h === fenceTop + 1)
      if (picket || rail) {
        dot(x, h, FENCE)
      }
    }
  }

  // The cat, sitting on the fence: ears, head, body, a tail hanging down that sways.
  const cx = Math.round(columns * 0.22)
  const late = local !== null && local.hour < 5
  const cat: [number, number][] = [[cx, headTop - 1], [cx + 2, headTop - 1]]
  for (let x = cx; x <= cx + 2; x += 1) {
    cat.push([x, headTop], [x, headTop + 1])
  }
  for (let h = bodyTop; h < fenceTop; h += 1) {
    for (let x = cx - 1; x <= cx + 3; x += 1) {
      cat.push([x, h])
    }
  }
  if (b > 0) {
    const sway = mod(step, 4) === 0 ? 1 : 0
    cat.push([cx + 4, fenceTop - 1])
    for (let k = 0; k < Math.min(3, f); k += 1) {
      cat.push([cx + 4 + (k >= 1 ? sway : 0), fenceTop + k])
    }
  }
  // When the witch flies past the cat, a thin line of sky keeps the two apart.
  cat.forEach(([x, h]) => {
    for (let dy = -1; dy <= 1; dy += 1) {
      for (let dx = -1; dx <= 1; dx += 1) {
        if (px[h + dy]?.[x + dx] === WITCH) {
          dot(x + dx, h + dy, skyOf((h + dy) >> 1))
        }
      }
    }
  })
  cat.forEach(([x, h]) => dot(x, h, CAT))

  // The ground.
  for (let h = groundTop; h < H; h += 1) {
    for (let x = 0; x < columns; x += 1) {
      dot(x, h, GROUND)
    }
  }

  // Half cells to cells: one colour fills the cell, two make a '▀'.
  const sky = new Set<string>([...SKY, HALO])
  const rows: Cell[][] = Array.from({ length: total }, (_, r) =>
    Array.from({ length: columns }, (_, x) => {
      const top = (px[r * 2] as string[])[x] as string
      const low = (px[r * 2 + 1] as string[])[x] as string

      return top === low ? { ch: ' ', bg: top } : { ch: '▀', color: top, bg: low }
    }),
  )
  // Whether a cell is plain open sky (or halo), free for a glyph.
  const open = (r: number, x: number): boolean => {
    const cell = rows[r]?.[x]

    return cell !== undefined && cell.ch === ' ' && sky.has(cell.bg ?? '')
  }

  // Stars, the same each redraw; a few twinkle each step.
  rows.forEach((cells, r) => {
    if (r * 2 + 1 >= groundTop - 1) {
      return
    }
    for (let x = 0; x < columns; x += 1) {
      const h = hash(hash(r + 31) + x)
      if (h % 19 === 0 && open(r, x) && cells[x]?.bg !== HALO) {
        const ch = h % 5 === 0 ? '✧' : h % 3 === 0 ? '⋆' : '·'
        cells[x] = { ch, color: STAR, bg: cells[x]?.bg, dim: (h + step) % 6 !== 0, star: true }
      }
    }
  })

  // Sparkle trail behind the broom, fading.
  const br = broomH >> 1
  const trail = ['✧', '·', '˙', '·']
  trail.forEach((ch, k) => {
    const x = wx - 2 - k * 2 - mod(tick, 2)
    if (open(br, x)) {
      ;(rows[br] as Cell[])[x] = { ch, color: GOLD, bg: rows[br]?.[x]?.bg, dim: k >= 2 }
    }
  })

  // The cat's eyes; asleep late at night, blinking now and then for one tick.
  const eyes = rows[headTop >> 1] as Cell[]
  const shut = late || hash(tick * 3 + 1) % 24 === 0
  put(eyes, cx, { ch: shut ? '‿' : '•', color: EYE, bg: CAT, bold: !shut, dim: late })
  put(eyes, cx + 2, { ch: shut ? '‿' : '•', color: EYE, bg: CAT, bold: !shut, dim: late })

  // Leaves drifting down and left on the wind, over open sky.
  const flying = Math.max(2, Math.round((columns * total) / 70))
  for (let k = 0; k < flying; k += 1) {
    const h = hash(k * 7 + 5)
    const x = mod((h % columns) - Math.floor((tick + (h % 9)) / 2), columns)
    const r = mod(((h >>> 8) % total) + Math.floor((tick + (h % 5)) / 5), Math.max(1, total - (g === 2 ? 1 : 0)))
    if (open(r, x)) {
      const cell = (rows[r] as Cell[])[x] as Cell
      ;(rows[r] as Cell[])[x] = { ch: mod(tick + k, 4) < 2 ? '❦' : '•', color: LEAVES[k % 4] as string, bg: cell.bg }
    }
  }

  // The ground row: grass tufts, and fallen leaves that pile up as the context fills.
  if (g === 2) {
    const low = rows[total - 1] as Cell[]
    for (let x = 0; x < columns; x += 1) {
      const h = hash(x * 29 + 17)
      if (low[x]?.ch !== ' ') {
        continue
      }
      if (h % 100 < 4 + full * 0.3) {
        low[x] = { ch: h % 3 === 0 ? '❦' : '•', color: LEAVES[h % 4] as string, bg: GROUND }
      } else if (h % 13 === 0) {
        low[x] = { ch: h % 2 === 0 ? ',' : '"', color: GRASS, bg: GROUND }
      }
    }
    // A big fallen leaf or two when the context is fuller.
    if (full >= 50) {
      putWide(low, Math.round(columns * 0.82), '🍂', { bg: GROUND })
    }
    if (full >= 80) {
      putWide(low, Math.round(columns * 0.5), '🍁', { bg: GROUND })
    }
  }

  return rows.map((cells, r): BandRow => ({ key: `witch${r}`, cells }))
}
