import { fill, hash, isWide, put, putWide } from '../cells'
import type { Band, BandRow, Cell, LocalTime } from '../types'

// April showers: a sudden shower over a park. People walk under umbrellas,
// rain ripples the puddles; then the rain stops, the sun breaks through and
// a rainbow shows (at night: the moon and stars instead).

// Rain sky and clear sky, top to horizon. Both stay in the navy family.
const RAIN_SKY = ['#1c2236', '#212840', '#262e48', '#2a334f', '#2e3855', '#323c5a'] as const
const DAY_SKY = ['#1f2a48', '#243152', '#29375a', '#2e3d61', '#334367', '#38496d'] as const
const NIGHT_SKY = ['#1b2138', '#20283f', '#262f4a', '#29324e', '#2c3653', '#303a58'] as const
const CLOUD = '#3a4258'
const CLOUD_TOP = '#4a5370'
const RAIN = '#8fb0d8'
const STAR = '#fff4c2'
const GOLD = '#e3b23c'
const LAMP = '#ffd36b'
const POST = '#5b6478'
const LAWN = '#26402f'
const GRASS = '#2c4a34'
const BLADE = '#4f8a5a'
const LEAF = '#3f8f4f'
const BLOSSOM = '#e8a3c0'
const TRUNK = '#5a3a1f'
const WOOD = '#8b5a2b'
const GRAVEL = '#454a5a'
const PEBBLE = '#6b7080'
const PUDDLE = '#2e4a6b'
const RIPPLE = '#b8d4ee'
// Soft rainbow colours, outside to inside, mixed half into the sky so it stays calm.
const BOW = ['#7a4a5a', '#816155', '#83805f', '#467260', '#3f5f92', '#594f8c'] as const
const FLOWERS = ['#9a6ad0', '#e3b23c', '#e6eef5', '#c45ab3'] as const

type RowName = 'cloud' | 'sky' | 'sky2' | 'sky3' | 'trees' | 'park' | 'path' | 'grass'

// Which rows to draw for the height we get: sky and park always; then the
// path with puddles, the cloud bank, tree crowns, more sky and the lawn.
const LAYOUTS: RowName[][] = [
  ['sky', 'park'],
  ['sky', 'park', 'path'],
  ['cloud', 'sky', 'park', 'path'],
  ['cloud', 'sky', 'trees', 'park', 'path'],
  ['cloud', 'sky', 'sky2', 'trees', 'park', 'path'],
  ['cloud', 'sky', 'sky2', 'trees', 'park', 'path', 'grass'],
  ['cloud', 'sky', 'sky2', 'sky3', 'trees', 'park', 'path', 'grass'],
]
const layout = (maxRows: number): RowName[] => LAYOUTS[Math.min(Math.max(maxRows, 2), 8) - 2] as RowName[]

// The weather runs in a loop of 40 steps (2 minutes): a shower, then it clears.
export const CYCLE = 40
export const CLEAR_FROM = 28

// How hard it rains at this step, 0 (dry) to 1.
export const rainAt = (step: number): number => {
  const s = step % CYCLE

  if (s < 4) {
    return 0.15 + s * 0.12
  }
  if (s < 22) {
    return 0.6 + (hash(s) % 4) * 0.1
  }
  if (s < CLEAR_FROM) {
    return Math.max(0, 0.45 - (s - 22) * 0.08)
  }

  return 0
}

// Night from 20:00 to 05:59: no rainbow then, the moon comes out instead.
export const isNight = (local: LocalTime | null): boolean => local !== null && (local.hour >= 20 || local.hour < 6)

// Fixed things in the park, by x: trees, a bench, lamps.
type Thing = { x: number; kind: 'tree' | 'bench' | 'lamp' }
const things = (columns: number): Thing[] => {
  const out: Thing[] = []
  const kinds: Thing['kind'][] = ['tree', 'tree', 'lamp', 'tree', 'bench', 'tree', 'lamp', 'tree', 'tree', 'bench']
  let i = 0

  for (let x = 3 + (hash(columns) % 3); x < columns - 4; x += 9 + (hash(x + 17) % 6)) {
    out.push({ x, kind: kinds[i % kinds.length] as Thing['kind'] })
    i += 1
  }

  return out
}

// Puddles on the path: [start, width]. They grow as the context fills.
const puddles = (columns: number, fillPct: number): [number, number][] => {
  const out: [number, number][] = []
  const grow = Math.floor(fillPct / 25)

  for (let x = 2 + (hash(columns + 3) % 5); x < columns - 3; x += 12 + (hash(x + 5) % 8)) {
    out.push([x, Math.min(3 + (hash(x) % 3) + grow, columns - x)])
  }

  return out
}

// One plain sky row, with stars at night when it is clear.
const skyRow = (columns: number, r: number, bg: string, starry: boolean, step: number): Cell[] => {
  const cells = fill(columns, { ch: ' ', bg })

  if (starry) {
    for (let x = 0; x < columns; x += 1) {
      const h = hash(r * 1000 + x + 9)

      if (h % 17 === 0) {
        cells[x] = { ch: h % 3 === 0 ? '⋆' : '·', color: STAR, bg, dim: (h + step) % 5 !== 0 }
      }
    }
  }

  return cells
}

// Rain streaks fall down and to the left, one row per redraw.
const rainOn = (cells: Cell[], y: number, tick: number, amount: number): void => {
  if (amount <= 0) {
    return
  }
  for (let x = 0; x < cells.length; x += 1) {
    const cell = cells[x] as Cell

    // Open sky only: not into glyphs or tree crowns.
    if (cell.ch !== ' ' || cell.bg === LEAF) {
      continue
    }
    const line = x + y
    const h = hash(line * 131 + ((((y - tick) % 9) + 9) % 9))

    if (h % 100 < amount * 22) {
      cells[x] = { ch: '╱', color: RAIN, bg: cell.bg, dim: h % 3 !== 0, bold: h % 7 === 0 }
    }
  }
}

// The cloud bank: thick while it rains, a few torn puffs when it clears.
// Two hashes on different run sizes make runs of uneven length.
const cloudRow = (columns: number, bg: string, rain: number, step: number): Cell[] => {
  const cells = fill(columns, { ch: ' ', bg })
  const drift = Math.floor(step / 2)
  const a = (p: number): number => hash(Math.floor(p / 3) * 7 + 3)
  const b = (p: number): number => hash(Math.floor((p + 2) / 5) * 11 + 5)
  const thick = (x: number): boolean => {
    const p = x + drift

    return rain > 0 ? a(p) % 6 !== 0 && b(p) % 7 !== 0 : a(p) % 3 === 0 && b(p) % 2 === 0
  }

  for (let x = 0; x < columns; x += 1) {
    if (!thick(x)) {
      continue
    }
    const left = !thick(x - 1)
    const right = !thick(x + 1)
    const h = hash(x + drift * 3 + 61)

    if (rain > 0) {
      // Round lower corners at the ends, a light top and a few dents inside.
      cells[x] = left && right ? { ch: '▀', color: CLOUD, bg }
        : left ? { ch: '▜', color: CLOUD, bg }
        : right ? { ch: '▛', color: CLOUD, bg }
        : h % 7 === 0 ? { ch: '▀', color: CLOUD, bg }
        : h % 3 === 0 ? { ch: '▀', color: CLOUD_TOP, bg: CLOUD }
        : { ch: ' ', bg: CLOUD }
    } else {
      cells[x] = left && right ? { ch: '▄', color: CLOUD, bg } : left ? { ch: '▗', color: CLOUD, bg } : right ? { ch: '▖', color: CLOUD, bg } : { ch: '▄', color: CLOUD, bg }
    }
  }

  return cells
}

// Rainbow arc in half-cells over the given rows. Each cell is split into an
// upper and lower half; a half on the arc gets a rainbow colour.
const rainbow = (rows: Cell[][], skies: string[], columns: number): void => {
  const halves = rows.length * 2
  const outer = halves + 4
  const cy = outer + 1
  // About columns * 0.2 to each side, at most 22, so it stays a small accent.
  const k = Math.max(1.5, Math.min(columns * 0.2, 22) / Math.sqrt(outer * outer - 25))
  const cx = Math.floor(columns * 0.6)
  const bandAt = (x: number, y: number): string | undefined => {
    const d = Math.sqrt(((x - cx) / k) ** 2 + (y + 0.5 - cy) ** 2)
    const i = Math.floor(outer - d)

    return i >= 0 && i < BOW.length ? BOW[i] : undefined
  }

  rows.forEach((cells, r) => {
    const sky = skies[r] as string

    for (let x = 0; x < columns; x += 1) {
      const cell = cells[x] as Cell

      // Only on open sky: clouds and trees stay in front.
      if (cell.bg !== sky) {
        continue
      }
      const up = bandAt(x + 0.5, r * 2)
      const down = bandAt(x + 0.5, r * 2 + 1)

      // A one-cell glyph (a lamp) keeps its shape and takes the rainbow colour behind it.
      if (cell.ch !== ' ') {
        if ((up || down) && cell.ch !== '' && !isWide(cell.ch)) {
          cells[x] = { ...cell, bg: down ?? up }
        }
        continue
      }
      if (up || down) {
        cells[x] = { ch: '▀', color: up ?? sky, bg: down ?? sky }
      }
    }
  })
}

// Ripples in the puddles while it rains; a calm sheen when it has stopped.
const puddleRow = (cells: Cell[], spots: [number, number][], tick: number, rain: number, night: boolean): void => {
  spots.forEach(([start, width], p) => {
    for (let j = 0; j < width; j += 1) {
      const x = start + j
      const h = hash(x * 37 + p)

      if (x >= cells.length) {
        continue
      }
      let cell: Cell = { ch: ' ', bg: PUDDLE }

      if (rain > 0 && h % 100 < 30 + rain * 50) {
        const ring = ['·', '∘', '○', ' '][(tick + h) % 4] as string
        cell = { ch: ring, color: RIPPLE, bg: PUDDLE, dim: ring === '○' }
      } else if (rain === 0 && j === 1) {
        cell = { ch: '~', color: night ? STAR : (BOW[p % BOW.length] as string), bg: PUDDLE, dim: true }
      }
      put(cells, x, cell)
    }
  })
}

// Walkers: who and where. They take two cells each and stroll slowly.
const WALKERS = ['🚶', '👫', '🚶', '🧒', '🚶', '👭'] as const
// Park things a walker passes behind.
const THINGS = ['│', '▟', '▙', '▖', '▄', '▗', '█']
// Open sky: blank or rain, not a tree crown.
const open = (c: Cell | undefined): boolean => c !== undefined && (c.ch === ' ' || c.ch === '╱') && c.bg !== LEAF
// A two-cell glyph, only where both cells are open sky.
const putInSky = (row: Cell[], x: number, ch: string): void => {
  if (open(row[x]) && open(row[x + 1])) {
    putWide(row, x, ch, { bg: row[x]?.bg })
  }
}

export const band: Band = input => {
  const { columns, maxRows, tick, step, local } = input

  if (columns < 24) {
    return null
  }

  const names = layout(maxRows)
  const rain = rainAt(step)
  const clear = rain === 0
  const night = isNight(local)
  const palette = rain > 0 ? RAIN_SKY : night ? NIGHT_SKY : DAY_SKY
  const parkAt = names.indexOf('park')
  const skyBg = (r: number): string => palette[Math.max(0, palette.length - parkAt + r)] ?? palette[0]
  const spots = puddles(columns, input.fill)
  const park = things(columns)
  const hasTrees = names.includes('trees')
  const hasPath = names.includes('path')

  const rows: Cell[][] = names.map((name, r) => {
    if (name === 'cloud') {
      return cloudRow(columns, skyBg(r), rain, step)
    }
    if (name === 'park') {
      return fill(columns, { ch: ' ', bg: LAWN })
    }
    if (name === 'path') {
      const cells = fill(columns, { ch: ' ', bg: GRAVEL })

      cells.forEach((_, x) => hash(x + 71) % 6 === 0 && (cells[x] = { ch: '·', color: PEBBLE, bg: GRAVEL }))

      return cells
    }
    if (name === 'grass') {
      const cells = fill(columns, { ch: ' ', bg: GRASS })

      cells.forEach((_, x) => {
        const h = hash(x + 211)

        if (h % 9 === 0) {
          cells[x] = { ch: '•', color: FLOWERS[(h >>> 4) % FLOWERS.length] as string, bg: GRASS }
        } else if (h % 4 === 0) {
          cells[x] = { ch: h % 8 === 0 ? ',' : "'", color: BLADE, bg: GRASS }
        }
      })

      return cells
    }

    return skyRow(columns, r, skyBg(r), clear && night, step)
  })

  const rowOf = (name: RowName): Cell[] | undefined => rows[names.indexOf(name)]
  const parkRow = rows[parkAt] as Cell[]

  // Puddles, on the path or on the lawn; drawn first so the park things stay whole.
  puddleRow(hasPath ? (rowOf('path') as Cell[]) : parkRow, spots, tick, rain, night)

  // Trees, lamps and benches.
  for (const { x, kind } of park) {
    const above = rows[parkAt - 1] as Cell[]
    const bgAbove = above[x]?.bg

    if (kind === 'tree') {
      if (hasTrees) {
        const crown = rowOf('trees') as Cell[]

        for (let j = -2; j <= 2; j += 1) {
          const edge = Math.abs(j) === 2
          const sky = crown[x + j]?.bg ?? palette[0]
          put(crown, x + j, edge ? { ch: '▄', color: LEAF, bg: sky } : { ch: hash(x + j) % 2 === 0 ? '∗' : ' ', color: BLOSSOM, bg: LEAF, dim: true })
        }
        put(parkRow, x, { ch: '█', color: TRUNK })
      } else {
        put(parkRow, x, { ch: '▟', color: LEAF, bg: LAWN })
        put(parkRow, x + 1, { ch: '▙', color: LEAF, bg: LAWN })
      }
    }
    if (kind === 'lamp') {
      put(parkRow, x, { ch: '│', color: POST, bg: LAWN })
      put(above, x, { ch: '●', color: LAMP, bg: bgAbove, bold: night || rain > 0.5, dim: !night && rain <= 0.5 })
    }
    if (kind === 'bench') {
      put(parkRow, x, { ch: '▖', color: WOOD, bg: LAWN })
      put(parkRow, x + 1, { ch: '▄', color: WOOD, bg: LAWN })
      put(parkRow, x + 2, { ch: '▗', color: WOOD, bg: LAWN })
    }
  }

  // Rain in the open sky rows.
  names.forEach((name, r) => {
    if (name.startsWith('sky') || name === 'trees') {
      rainOn(rows[r] as Cell[], r, tick, rain)
    }
  })

  // Sun or moon once it clears; a rain cloud or a small rainbow when there is little room.
  const top = rows[0] as Cell[]
  const topBg = skyBg(0)
  if (clear) {
    putWide(top, 2, night ? '🌙' : '🌞', { bg: topBg })
    const treesAt = names.indexOf('trees')

    if (!night && treesAt >= 2) {
      rainbow(rows.slice(0, treesAt + 1), rows.slice(0, treesAt + 1).map((_, r) => skyBg(r)), columns)
    } else if (!night) {
      putInSky(top, Math.floor(columns * 0.6), '🌈')
    }
  } else if (!names.includes('cloud')) {
    putInSky(top, Math.floor(columns * 0.3), '🌧')
    putInSky(top, Math.floor(columns * 0.75), '🌧')
  } else if (rain > 0.5) {
    // Only inside a thick part of the cloud bank.
    for (let x = Math.floor(columns * 0.45); x < columns - 1; x += 1) {
      if (top[x]?.bg === CLOUD && top[x + 1]?.bg === CLOUD) {
        putWide(top, x, '🌧', { bg: CLOUD })
        break
      }
    }
  }

  // Walkers stroll right to left, one cell every two redraws, under umbrellas while it rains.
  const count = Math.max(2, Math.floor(columns / 26))
  const track = columns + 6
  const moved = Math.floor(tick / 2)

  for (let i = 0; i < count; i += 1) {
    const who = WALKERS[i % WALKERS.length] as string
    const base = Math.floor((i * track) / count) + (hash(i + 40) % 4)
    const x = ((((base - moved) % track) + track) % track) - 3

    // Walkers pass behind trees, lamps and benches.
    if (THINGS.includes(parkRow[x]?.ch ?? ' ') || THINGS.includes(parkRow[x + 1]?.ch ?? ' ')) {
      continue
    }
    putWide(parkRow, x, who, { bg: LAWN })
    const above = rows[parkAt - 1] as Cell[]

    if (rain > 0) {
      // No umbrella over a lamp, a cloud or a tree crown.
      putInSky(above, x, '☔')
    } else if (who === '🧒' && hasPath) {
      // The child jumps in the puddles once the rain stops.
      const path = rowOf('path') as Cell[]
      const splash = tick % 2 === 0 ? '˙' : '·'
      ;[x - 1, x + 2].forEach(sx => path[sx]?.bg === PUDDLE && put(path, sx, { ch: splash, color: RIPPLE, bg: PUDDLE }))
    }
  }

  // A golden glint on the wet lawn when the sun is out.
  if (clear && !night) {
    parkRow.forEach((cell, x) => cell.ch === ' ' && cell.bg === LAWN && hash(x + step * 13) % 23 === 0 && (parkRow[x] = { ch: '·', color: GOLD, bg: LAWN, dim: true }))
  }

  // With room for one row only, the park row stays.
  return rows.map((cells, r) => ({ key: names[r] as string, cells })).slice(Math.max(0, rows.length - maxRows)) satisfies BandRow[]
}
