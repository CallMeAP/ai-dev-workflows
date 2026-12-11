import { fill, hash, put, putWide } from '../cells'
import type { Band, Cell, LocalTime } from '../types'

// Windy spring day: two children fly kites from a green hill, clouds race
// by, blossom petals blow across and the cherry trees bend in the gusts.
// At night the hill is empty and the moon is out.

// The night sky, top to horizon.
const SKY = ['#1b2138', '#20283f', '#262f4a', '#29324e', '#2c3653', '#303a58'] as const
// The day sky, top to horizon (as the desktop's day sky).
const DAY_SKY = ['#4a6b96', '#5274a0', '#5b7ea9', '#6488b2', '#6d91ba', '#779bc2'] as const
const STAR = '#fff4c2'
const GRASS = '#3f8a4c'
const FAR = '#2b4a3c'
const CLOUD_DAY = '#4b5577'
const CLOUD_NIGHT = '#363f5c'
const BLOSSOM = '#f2b6c8'
const BLOSSOM_DEEP = '#e58fb0'
const PETAL = '#f7c6d9'
const TRUNK = '#7a4a2a'
const STRING = '#c9d1dc'
const TAIL = ['#d7263d', '#e3b23c', '#9fd8ef'] as const
const FLOWER = ['#e3b23c', '#f4f8fb', '#c45ab3'] as const

// More rows only make the sky taller; past this it is enough.
const MAX_ROWS = 7

// Children are out from 7:00 until 20:00. No clock counts as day.
export const kidsOut = (local: LocalTime | null): boolean => local === null || (local.hour >= 7 && local.hour < 20)

// A gust blows in about one of three 3-second steps: the trees bend and more petals fly.
export const gustAt = (step: number): boolean => hash(step * 7 + 1) % 3 === 0

// A small sway for a kite: left, middle, right and back.
const SWAY = [0, 1, 1, 0, -1, -1] as const

export const band: Band = input => {
  const { columns: w, tick, step, fill: full, local } = input

  if (w < 24) {
    return null
  }

  const rows = Math.min(input.maxRows, MAX_ROWS)
  const day = kidsOut(local)
  const gust = gustAt(step)
  // Heights in half cells from the top: a cell has a top and a bottom half.
  const flat = 2 * rows - 2
  // An even peak, so the hill top is whole grass cells and the children stand on it.
  // From 3 rows the top is at least 2 rows down, so the kites fly a row above the children.
  const peak = Math.min(flat, Math.max(rows >= 3 ? 4 : 2, 2 * Math.round(flat * 0.225)))
  const hillX = Math.round(w * 0.24)
  const half = Math.max(7, Math.round(w * 0.17))
  const sky = (r: number): string => (day ? DAY_SKY : SKY)[Math.round((r * (SKY.length - 1)) / Math.max(1, rows - 1))] as string

  // Where the grass starts at column x: one round hill with a flat top on a flat meadow.
  const surface = (x: number): number => {
    const d = Math.max(0, (Math.abs(x - hillX) / half - 0.35) / 0.65)

    return d >= 1 ? flat : Math.round(flat - ((flat - peak) * (1 + Math.cos(Math.PI * d))) / 2)
  }
  // Far hills behind, from 3 rows.
  const far = (x: number): number =>
    rows < 3 ? flat : flat - 1 - Math.round(((1 + Math.sin(x * 0.09 + 1)) / 2) * (rows >= 5 ? 2 : 1))
  // The colour of half cell h (from the top) at column x.
  const halfColor = (h: number, x: number): string => {
    if (h >= surface(x)) {
      return GRASS
    }

    return h >= far(x) ? FAR : sky(Math.floor(h / 2))
  }
  const isSky = (r: number, x: number): boolean => 2 * r + 1 < Math.min(surface(x), far(x))
  // Behind a figure: the colour of the lower half of its cell.
  const behind = (r: number, x: number): string => halfColor(2 * r + 1, x)
  // The row a figure stands in: the first cell at column x that holds grass.
  const top = (x: number): number => Math.min(rows - 1, Math.floor(surface(Math.max(0, Math.min(w - 1, x))) / 2))

  const grid: Cell[][] = Array.from({ length: rows }, (_, r) => {
    const cells = fill(w, { ch: ' ', bg: sky(r) })

    for (let x = 0; x < w; x += 1) {
      const upper = halfColor(2 * r, x)
      const lower = halfColor(2 * r + 1, x)

      cells[x] = upper === lower ? { ch: ' ', bg: upper } : { ch: '▄', color: lower, bg: upper }
    }

    return cells
  })
  const at = (r: number, x: number, cell: Cell): void => {
    const row = grid[r]

    if (row !== undefined) {
      put(row, x, cell)
    }
  }
  // The colour under a figure drawn on cell (r, x): the lower half of a '▄' cell, else its bg.
  const under = (r: number, x: number): string | undefined => {
    const cell = grid[r]?.[x]

    return cell?.ch === '▄' ? cell.color : cell?.bg
  }
  const wide = (r: number, x: number, ch: string): void => {
    const row = grid[r]

    if (row !== undefined && x >= 0) {
      putWide(row, x, ch, { bg: under(r, x) })
    }
  }
  // A cell nothing has been drawn on yet.
  const blank = (r: number, x: number): boolean => grid[r]?.[x]?.ch === ' '

  // Stars at night only.
  if (!day) {
    for (let r = 0; r < rows - 1; r += 1) {
      for (let x = 0; x < w; x += 1) {
        const h = hash(r * 997 + x * 31 + 5)

        if (h % 19 === 0 && isSky(r, x)) {
          at(r, x, { ch: h % 3 === 0 ? '·' : '⋆', color: STAR, bg: sky(r), dim: (h + step) % 6 !== 0 })
        }
      }
    }
  }

  // Clouds race to the right, one column a tick.
  const cloud = day ? CLOUD_DAY : CLOUD_NIGHT
  const cloudRows = Math.max(1, Math.min(3, rows - 2))

  const clouds = Math.max(2, Math.round(w / 28))
  const loop = w + 18
  // Whether cell (r, x) is already part of a cloud.
  const isCloud = (r: number, x: number): boolean => grid[r]?.[x]?.bg === cloud

  for (let k = 0; k < clouds; k += 1) {
    const h = hash(k * 53 + 11)
    const len = 6 + (h % 7)
    const r = (h >>> 5) % cloudRows
    // Spread evenly along the loop, so clouds keep apart as they move.
    const x0 = ((Math.floor((k * loop) / clouds) + ((h >>> 9) % 4) + tick) % loop) - 15

    for (let i = 0; i < len; i += 1) {
      const x = x0 + i

      if (x < 0 || x >= w) {
        continue
      }
      if (isSky(r, x)) {
        const end = i === 0 ? '▐' : i === len - 1 ? '▌' : ''

        if (end === '') {
          at(r, x, { ch: ' ', bg: cloud })
        } else if (!isCloud(r, x)) {
          at(r, x, { ch: end, color: cloud, bg: sky(r) })
        }
      }
      // A rounded top on longer clouds.
      if (len >= 9 && r >= 1 && i >= 2 && i < len - 2 && isSky(r - 1, x) && !isCloud(r - 1, x)) {
        at(r - 1, x, { ch: '▄', color: cloud, bg: sky(r - 1) })
      }
    }
  }

  // The sun by day, the moon at night, top right.
  wide(0, w - 4, day ? '🌞' : '🌙')

  // Flowers in the meadow, on cells that are grass all through.
  for (let r = 0; r < rows; r += 1) {
    for (let x = 0; x < w; x += 1) {
      const h = hash(r * 4099 + x * 17 + 3)

      if (2 * r >= surface(x) && h % 11 === 0) {
        at(r, x, { ch: h % 2 === 0 ? '*' : '.', color: FLOWER[(h >>> 4) % FLOWER.length], bg: GRASS })
      }
    }
  }
  // A few tulips on the flat ground.
  for (let x = hillX + half + 2; x < w - 2; x += 1) {
    if (hash(x * 29 + 5) % 17 === 0 && blank(rows - 1, x) && blank(rows - 1, x + 1)) {
      wide(rows - 1, x, '🌷')
      x += 2
    }
  }
  // Fallen petals cover more of the grass as the context fills.
  for (let x = 0; x < w; x += 1) {
    const h = hash(x * 131 + 9)

    if (h % 100 < full * 0.35 && blank(rows - 1, x) && 2 * (rows - 1) >= surface(x)) {
      at(rows - 1, x, { ch: h % 3 === 0 ? '❀' : '∗', color: PETAL, bg: GRASS })
    }
  }

  // Cherry trees on the right; in a gust the crown leans to the right.
  const trees = w >= 60 ? [Math.round(w * 0.72), Math.round(w * 0.84)] : [Math.round(w * 0.74)]
  const lean = gust ? 1 : 0

  for (const tx of trees) {
    const g = top(tx)
    const trunkRows = rows >= 5 ? 2 : 1
    const crown = g - trunkRows

    if (crown < 0) {
      continue
    }
    for (let i = 0; i < trunkRows; i += 1) {
      const r = g - i
      const upperPart = i === trunkRows - 1

      at(r, tx + (upperPart && trunkRows === 2 ? lean : 0), { ch: upperPart && gust ? '╱' : '│', color: TRUNK, bg: behind(r, tx) })
    }

    const cx = tx + lean * (trunkRows === 2 ? 2 : 1)

    // At 2 rows a small crown of blossoms on the sky, no box.
    if (rows < 3) {
      for (let i = -1; i <= 1; i += 1) {
        at(crown, cx + i, { ch: i === 0 ? '❀' : '✿', color: BLOSSOM, bg: under(crown, cx + i) })
      }
      continue
    }
    at(crown, cx - 2, { ch: '▐', color: BLOSSOM, bg: under(crown, cx - 2) })
    for (let i = -1; i <= 1; i += 1) {
      // Blossoms at both sides, sometimes one in the middle too.
      const bloom = i !== 0 || hash(tx * 7 + step) % 2 === 0

      at(crown, cx + i, { ch: bloom ? '∗' : ' ', color: BLOSSOM_DEEP, bg: BLOSSOM })
    }
    at(crown, cx + 2, { ch: '▌', color: BLOSSOM, bg: under(crown, cx + 2) })
    // A rounded top when there is room.
    if (crown >= 1) {
      for (let i = -1; i <= 1; i += 1) {
        at(crown - 1, cx + i + lean, { ch: '▄', color: BLOSSOM, bg: under(crown - 1, cx + i + lean) })
      }
    }
  }

  // Two children on the hill top fly kites downwind, to the right. From 3 rows
  // the girl stands beside the boy; her string stays low until it passes his kite.
  // At 2 rows there is no room above, so she stands after his kite, if it fits.
  if (day) {
    // The children stand on the flat hill top, in the sky row just above the grass.
    const kr = Math.max(0, peak / 2 - 1)
    // The last column a kite may take, so its tail stays clear of the first tree.
    const lastKite = (trees[0] as number) - 8
    const boy = { x: hillX - 3, ch: '🧒', reach: Math.max(6, Math.round(w * 0.17)), lift: 0, off: 0 }
    const boyKite = boy.x + boy.reach
    const girlX = kr >= 1 ? hillX + 1 : boyKite + 7
    const girl = { x: girlX, ch: '👧', reach: Math.max(13, Math.round(w * 0.3)) - (girlX - hillX - 1), lift: 1, off: 3 }
    const kids = kr >= 1 || girlX + 6 <= lastKite ? [boy, girl] : [boy]
    // Where the girl's string may start to rise: past the boy's kite and tail.
    const clear = boyKite + 6

    for (const [n, kid] of kids.entries()) {
      const dip = rows >= 4 && (step + kid.off) % 4 === 0 ? 1 : 0
      const kr2 = Math.max(0, Math.min(kr - 1, kid.lift + dip))
      const kx = Math.min(lastKite, kid.x + kid.reach) + (SWAY[(tick + kid.off) % SWAY.length] as number)
      // The string leaves the hand going up, or (the girl's) runs low until clear.
      const low = n === 1 && kr >= 1 ? Math.min(kx - 2, clear) : kid.x + 2
      const r0 = n === 0 ? Math.max(0, kr - 1) : kr
      let last = kr

      for (let x = kid.x + 2; x < kx; x += 1) {
        const t = x < low ? 0 : (x - low + 1) / Math.max(1, kx - low)
        const r = x < low ? kr : Math.round(r0 + (kr2 - r0) * Math.sqrt(t))

        if (2 * r + 1 < surface(x) && blank(r, x)) {
          at(r, x, { ch: r < last ? '╱' : '╌', color: STRING, bg: under(r, x) })
        }
        last = r
      }
      // The tail flutters behind the kite.
      for (let i = 0; i < 3; i += 1) {
        const x = kx + 2 + i
        const r = kr2 + (i === 2 && kr2 + 1 < kr ? 1 : 0)

        if (x < w && isSky(r, x) && blank(r, x)) {
          at(r, x, { ch: (tick + i) % 2 === 0 ? '~' : '-', color: TAIL[(i + n) % TAIL.length], bg: under(r, x), bold: true })
        }
      }
      wide(kr2, kx, '🪁')
      wide(kr, kid.x, kid.ch)
    }
  }

  // Petals blow across, two or three columns a tick; more in a gust.
  const many = Math.round(w / 7)

  for (let i = 0; i < many * 2; i += 1) {
    if (i >= many && !gust) {
      break
    }

    const h = hash(i * 131 + 7)
    const x = ((h >>> 3) + tick * (2 + (h % 2))) % w
    const r = ((h >>> 12) + Math.floor((tick + i) / 5)) % rows

    if (!blank(r, x) || !(isSky(r, x) || r === rows - 1)) {
      continue
    }
    if (i % 9 === 0 && blank(r, x + 1)) {
      wide(r, x, '🌸')
    } else {
      at(r, x, { ch: h % 3 === 0 ? '∗' : h % 3 === 1 ? '•' : '·', color: PETAL, bg: grid[r]?.[x]?.bg ?? sky(r) })
    }
  }

  return grid.map((cells, r) => ({ key: `spring${r}`, cells }))
}
