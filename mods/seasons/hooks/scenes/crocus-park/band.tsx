import { fill, hash, put, putWide } from '../cells'
import type { Band, BandRow, Cell, LocalTime } from '../types'

// Crocuses in the park: the first crocuses in a city park in soft morning
// light. Blossom trees, a bench with someone feeding a sparrow, birds flying
// back home, a walker with a dog, the city roofs behind. More crocuses open as
// the context fills. At night the crocuses close, the lamps glow and a
// hedgehog comes out.

export type Light = 'morning' | 'day' | 'night'

// Night 20:00-05:59, morning 06:00-10:59, day after. No clock: morning.
export const lightOf = (local: LocalTime | null): Light => {
  if (local === null) {
    return 'morning'
  }
  if (local.hour >= 20 || local.hour < 6) {
    return 'night'
  }

  return local.hour < 11 ? 'morning' : 'day'
}

// Sky, top to horizon: navy at night, day blue by day, a softer blue in the morning.
const SKIES: Record<Light, readonly string[]> = {
  night: ['#1b2138', '#20283f', '#262f4a', '#29324e', '#2c3653', '#303a58'],
  morning: ['#41597f', '#4a6289', '#546c92', '#5e769b', '#6a7fa2', '#7788a8'],
  day: ['#4a6b96', '#5274a0', '#5b7ea9', '#6488b2', '#6d91ba', '#779bc2'],
}
const STAR = '#fff4c2'
const SUN = '#ffd9a0'
const GLOW = '#6a4e60'
const GLOW_SOFT = '#5a4760'
const BIRD = '#c9cbd8'
const CITY = '#232a42'
const CITY_EDGE = '#2a3250'
const LAMP = '#ffd36b'
const POST = '#5b6478'
const BLOSSOM_BG = '#8a5f7a'
const BLOSSOM = '#f3c6d8'
const PETAL = '#e8a3c0'
const TRUNK = '#5a3a1f'
const LAWN = '#2a4630'
const BED = '#2c4a34'
const SHOOT = '#5f9a5f'
const SPARROW = '#8a6a48'
const WOOD = '#8b5a2b'
const GRAVEL = '#454a5a'
const PEBBLE = '#6b7080'
export const CROCUS = ['#9a6ad0', '#c3a3e8', '#e6eef5', '#e3b23c'] as const

type RowName = 'sky' | 'sky2' | 'sky3' | 'city' | 'trees' | 'lawn' | 'path' | 'beds'

// Which rows for the height we get: sky and lawn always; then tree crowns,
// the crocus bed, the path, the city roofs and more sky.
const LAYOUTS: RowName[][] = [
  ['sky', 'lawn'],
  ['sky', 'trees', 'lawn'],
  ['sky', 'trees', 'lawn', 'beds'],
  ['sky', 'trees', 'lawn', 'path', 'beds'],
  ['sky', 'city', 'trees', 'lawn', 'path', 'beds'],
  ['sky', 'sky2', 'city', 'trees', 'lawn', 'path', 'beds'],
  ['sky', 'sky2', 'sky3', 'city', 'trees', 'lawn', 'path', 'beds'],
]
const layout = (maxRows: number): RowName[] => LAYOUTS[Math.min(Math.max(maxRows, 2), 8) - 2] as RowName[]

// One crocus spot: open in light, a closed bud at night, a green shoot when
// it has not bloomed yet. The fuller the context, the more have bloomed.
const crocus = (seed: number, fillPct: number, light: Light, bg: string): Cell => {
  const h = hash(seed)
  const color = CROCUS[h % CROCUS.length] as string

  if ((h >>> 8) % 100 >= 25 + fillPct * 0.7) {
    return { ch: h % 2 === 0 ? ',' : "'", color: SHOOT, bg }
  }

  return light === 'night' ? { ch: '◓', color, bg, dim: true } : { ch: 'Y', color, bg, bold: true }
}

// Whether x is clear of the bench, the person and the sparrow (bench-3 to bench+13).
const offBench = (x: number, bench: number): boolean => Math.abs(x - bench - 5) > 8

// Trees and lamps along the lawn, by x. The bench sits in a gap between them.
const treesAt = (columns: number, bench: number): number[] => {
  const out: number[] = []

  for (let x = 4 + (hash(columns) % 4); x < columns - 3; x += 14 + (hash(x + 5) % 8)) {
    if (offBench(x, bench)) {
      out.push(x)
    }
  }

  return out
}

export const band: Band = input => {
  const { columns, maxRows, tick, step, local } = input

  if (columns < 24) {
    return null
  }

  const names = layout(maxRows)
  const light = lightOf(local)
  const palette = SKIES[light]
  const lawnAt = names.indexOf('lawn')
  const skyBg = (r: number): string => palette[Math.max(0, palette.length - lawnAt + r)] ?? (palette[0] as string)
  const bench = Math.floor(columns * 0.58)
  const trees = treesAt(columns, bench)
  const lamps = trees.filter((_, i) => i % 2 === 1).map(x => x + 6).filter(x => x < columns - 1 && offBench(x, bench))

  const rows: Cell[][] = names.map((name, r) => {
    if (name === 'lawn') {
      const cells = fill(columns, { ch: ' ', bg: LAWN })

      // A few crocuses on the lawn as well.
      cells.forEach((_, x) => hash(x + 97) % 9 === 0 && (cells[x] = crocus(x * 7 + 1, input.fill, light, LAWN)))

      return cells
    }
    if (name === 'path') {
      const cells = fill(columns, { ch: ' ', bg: GRAVEL })

      cells.forEach((_, x) => hash(x + 71) % 6 === 0 && (cells[x] = { ch: '·', color: PEBBLE, bg: GRAVEL }))

      return cells
    }
    if (name === 'beds') {
      const cells = fill(columns, { ch: ' ', bg: BED })

      cells.forEach((_, x) => {
        const h = hash(x + 301)

        if (h % 3 === 0) {
          cells[x] = crocus(x * 13 + 2, input.fill, light, BED)
        } else if (h % 5 === 0) {
          cells[x] = { ch: h % 2 === 0 ? ',' : "'", color: SHOOT, bg: BED, dim: true }
        }
      })

      return cells
    }

    const bg = skyBg(r)
    const cells = fill(columns, { ch: ' ', bg })

    if (name === 'city') {
      // Roofs of the city behind the park, blocks of 3 to 6 cells.
      for (let x = 0; x < columns; ) {
        const h = hash(x + 503)
        const w = 3 + (h % 4)
        const tall = h % 3 !== 0

        for (let j = 0; j < w && x + j < columns; j += 1) {
          const lit = tall && light !== 'day' && hash(x + j + 77) % 5 === 0
          cells[x + j] = tall ? { ch: lit ? '·' : ' ', color: LAMP, bg: CITY, dim: light === 'morning' } : { ch: '▄', color: CITY_EDGE, bg }
        }
        x += w
      }
    } else if (light === 'night') {
      cells.forEach((_, x) => {
        const h = hash(r * 1000 + x + 9)

        if (h % 17 === 0) {
          cells[x] = { ch: h % 3 === 0 ? '⋆' : '·', color: STAR, bg, dim: (h + step) % 5 !== 0 }
        }
      })
    }

    return cells
  })

  const lawn = rows[lawnAt] as Cell[]
  const above = rows[lawnAt - 1] as Cell[]
  const top = rows[0] as Cell[]
  const skyRows = names.flatMap((name, r) => (name.startsWith('sky') ? [r] : []))
  const lowSky = skyRows[skyRows.length - 1] as number

  // Blossom tree crowns just above the lawn; trunks on the lawn. From 5 rows
  // up the crown gets a round top in the row above.
  const crownTop = maxRows >= 5 ? rows[lawnAt - 2] : undefined

  for (const x of trees) {
    for (let j = -3; j <= 3; j += 1) {
      const bg = above[x + j]?.bg ?? skyBg(lawnAt - 1)
      const edge = Math.abs(j) === 3
      const h = hash(x * 31 + j) % 5

      put(above, x + j, edge ? { ch: j < 0 ? '▐' : '▌', color: BLOSSOM_BG, bg } : { ch: h < 2 ? '•' : h === 2 ? '˙' : ' ', color: BLOSSOM, bg: BLOSSOM_BG, dim: light === 'night' })
    }
    if (crownTop) {
      for (let j = -2; j <= 2; j += 1) {
        put(crownTop, x + j, { ch: '▗▟█▙▖'[j + 2] as string, color: BLOSSOM_BG, bg: crownTop[x + j]?.bg })
      }
    }
    put(lawn, x, { ch: '█', color: TRUNK })
  }

  // Lamps: a post on the lawn, the light above; it glows at night and at dawn.
  for (const x of lamps) {
    put(lawn, x, { ch: '│', color: POST, bg: LAWN })
    put(above, x, { ch: '●', color: LAMP, bg: above[x]?.bg, bold: light === 'night', dim: light === 'day' })
  }

  // Sun low in the morning, high by day; the moon at night. Drawn after the
  // crowns and lamps, in the nearest free sky cell, so it always shows.
  const sky = (row: Cell[], x: number): boolean => row[x] !== undefined && row[x]?.bg !== BLOSSOM_BG && [' ', '·', '⋆'].includes(row[x]?.ch ?? '')
  const near = (row: Cell[], x0: number, width: number): number => {
    for (let d = 0; d < columns; d += 1) {
      for (const x of [x0 - d, x0 + d]) {
        if (sky(row, x) && (width === 1 || sky(row, x + 1))) {
          return x
        }
      }
    }

    return -1
  }

  if (light === 'morning') {
    const row = rows[lowSky] as Cell[]
    const x = near(row, Math.max(2, Math.floor(columns * 0.12)), 1)

    for (let j = -3; j <= 3; j += 1) {
      if (x >= 0 && j !== 0 && sky(row, x + j)) {
        put(row, x + j, { ch: ' ', bg: Math.abs(j) < 2 ? GLOW : GLOW_SOFT })
      }
    }
    put(row, x, { ch: '●', color: SUN, bg: GLOW, bold: true })
  } else {
    putWide(top, near(top, columns - 6, 2), light === 'day' ? '🌞' : '🌙', { bg: skyBg(0) })
  }

  // The bench; by day someone sits on it and feeds a sparrow.
  for (let j = 0; j <= 5; j += 1) {
    put(lawn, bench + j, { ch: j === 0 ? '▛' : j === 5 ? '▜' : '▀', color: WOOD, bg: LAWN })
  }
  if (light !== 'night') {
    putWide(lawn, bench + 2, '🧓', { bg: LAWN })
    const hop = bench + 8 + (hash(step) % 3)
    put(lawn, hop, { ch: '•', color: SPARROW, bg: LAWN, bold: true })
    put(lawn, hop - 1, { ch: '·', color: '#d8c8a0', bg: LAWN })
  } else {
    // A hedgehog wanders slowly right to left over the lawn at night
    // (emoji fonts draw it facing left).
    const track = columns + 4
    putWide(lawn, columns + 2 - (Math.floor(tick / 4) % track), '🦔', { bg: LAWN })
  }

  // Birds fly back home across the sky, wings up and down.
  if (light !== 'night') {
    skyRows.forEach((r, k) => {
      const row = rows[r] as Cell[]
      const track = columns + 16
      const lead = ((tick + k * 23 + hash(columns + k) % 9) % track) - 6

      ;[0, -3, -5, -8].forEach((dx, i) => {
        const x = lead + dx
        if (sky(row, x) && row[x]?.ch === ' ' && row[x]?.bg !== GLOW && row[x]?.bg !== GLOW_SOFT) {
          put(row, x, { ch: (tick + i) % 2 === 0 ? 'v' : '⌒', color: BIRD, bg: row[x]?.bg, dim: k > 0 })
        }
      })
    })
  }

  // A few blossom petals drift down near the trees.
  skyRows.forEach(r => {
    const row = rows[r] as Cell[]

    trees.forEach((tx, i) => {
      const x = tx + ((step + i * 3 + r) % 7) - 1

      if (hash(i + r * 11 + step) % 3 === 0 && row[x]?.ch === ' ' && row[x]?.bg !== BLOSSOM_BG) {
        put(row, x, { ch: '∘', color: PETAL, bg: row[x]?.bg, dim: true })
      }
    })
  })

  // A walker with a dog on the path, in daylight, right to left (emoji fonts
  // draw both facing left). The dog leads.
  if (names.includes('path') && light !== 'night') {
    const path = rows[names.indexOf('path')] as Cell[]
    const track = columns + 10
    const x = columns + 5 - (Math.floor(tick / 3) % track)

    putWide(path, x, '🚶', { bg: GRAVEL })
    putWide(path, x - 3, '🐕', { bg: GRAVEL })
  }

  // With room for one row only, the lawn stays.
  return rows.map((cells, r) => ({ key: names[r] as string, cells })).slice(Math.max(0, rows.length - maxRows)) satisfies BandRow[]
}
