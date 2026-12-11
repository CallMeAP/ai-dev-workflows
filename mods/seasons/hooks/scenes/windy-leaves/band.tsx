import { fill, hash, put, putWide } from '../cells'
import type { Band, BandRow, Cell, LocalTime } from '../types'

// Windy autumn day in a park: leaves fly past on the wind, the trees lose
// their leaves, a walker leans into the wind with a red scarf blowing behind
// him, and kids run and jump into leaf piles.

// Grey day sky and night sky, top to horizon. Both stay in the navy family.
const DAY_SKY = ['#283050', '#2c3554', '#303a58', '#343f5d', '#384462', '#3c4966'] as const
const NIGHT_SKY = ['#1b2138', '#20283f', '#262f4a', '#29324e', '#2c3653', '#303a58'] as const
// Autumn leaf colours: gold, orange, rust, red, amber.
export const LEAVES = ['#e3b23c', '#d9822b', '#c4532d', '#a33a3a', '#e8a33d'] as const
const CLOUD_DAY = '#56617e'
const CLOUD_NIGHT = '#384260'
const TRUNK = '#4a2c14'
const WIND = '#a9b6cf'
export const SCARF = '#d7263d'
const LAMP = '#ffd36b'
const POLE = '#7d879c'
const BENCH = '#7a4a2a'
// The park at ground level, the lawn and the gravel path.
const PARK_DAY = '#33423f'
const PARK_NIGHT = '#252f36'
const LAWN_DAY = '#3a4632'
const LAWN_NIGHT = '#262e2b'
const PATH = '#4d4539'
const GRAVEL = '#6b6052'

// Kids by the leaf piles: running, in the air, in the pile.
const RUNNER = '🏃'
const HOP = '🤸'
const KIDS = ['🧒', '👧'] as const
const WALKER = '🚶'
const MOON = '🌙'
const BIG_LEAVES = ['🍂', '🍁'] as const
const SMALL_LEAVES = ['•', '∗', '°', '·'] as const
// Pile shape, by height: thin to full.
const HEAPS = ['▁', '▂', '▃', '▄', '▅', '▆'] as const

type RowName = 'clouds' | 'sky' | 'tops' | 'crowns' | 'air' | 'park' | 'lawn' | 'path'

// Which rows to draw for the height we get. Two rows: the air the kids jump
// into, and the park they stand in.
const LAYOUTS: RowName[][] = [
  ['park'],
  ['air', 'park'],
  ['air', 'park', 'lawn'],
  ['crowns', 'air', 'park', 'lawn'],
  ['sky', 'crowns', 'air', 'park', 'lawn'],
  ['clouds', 'sky', 'crowns', 'air', 'park', 'lawn'],
  ['clouds', 'sky', 'tops', 'crowns', 'air', 'park', 'lawn'],
  ['clouds', 'sky', 'tops', 'crowns', 'air', 'park', 'lawn', 'path'],
]
export const layout = (maxRows: number): RowName[] => LAYOUTS[Math.min(Math.max(maxRows, 1), LAYOUTS.length) - 1] as RowName[]

// The rows leaves fly through, with their sky colour (index into the sky).
const SKY_ROW: Partial<Record<RowName, number>> = { clouds: 0, sky: 1, tops: 2, crowns: 3, air: 4 }

// Dark from 18:00 to 06:59; with no clock we draw the day.
export const isNight = (local: LocalTime | null): boolean => local !== null && (local.hour >= 18 || local.hour < 7)

// Where the leaf piles lie: one in a narrow band, two from 60 columns.
export const pilesOf = (columns: number): number[] =>
  columns >= 60 ? [Math.floor(columns * 0.28), Math.floor(columns * 0.72)] : [Math.floor(columns * 0.42)]

// The park lamp and its bench, between the piles.
const lampOf = (columns: number): number => Math.floor(columns * 0.5)

// Tree trunks, about every 20 cells, kept clear of the piles and the lamp.
const treesOf = (columns: number): number[] => {
  const clear = [...pilesOf(columns), lampOf(columns) + 2]
  const out: number[] = []

  for (let k = 0, x = 3; x < columns - 2; k += 1) {
    const tx = x + (hash(k + 50) % 4)

    if (tx < columns - 2 && clear.every(c => Math.abs(tx - c) > 6)) {
      out.push(tx)
    }
    x += 17 + (hash(k + 90) % 6)
  }

  return out
}

// A gust now and then bends the crowns one cell with the wind.
const gust = (tick: number): number => (hash(Math.floor(tick / 3) + 7) % 3 === 0 ? 1 : 0)

// One kid's round at a pile: run in, jump, land in the leaves, climb out.
export const KID_PERIOD = 64
const RUN = 10
export type KidPose = { kind: 'run' | 'hop' | 'in' | 'out' | 'away'; x: number; age: number }
export const kidAt = (pile: number, k: number): KidPose => {
  if (k < RUN) {
    return { kind: 'run', x: pile + 3 + RUN - k, age: k }
  }
  if (k < RUN + 2) {
    return { kind: 'hop', x: k === RUN ? pile + 2 : pile, age: k - RUN }
  }
  if (k < RUN + 10) {
    return { kind: 'in', x: pile - 1, age: k - RUN - 2 }
  }
  if (k < RUN + 18) {
    return { kind: 'out', x: pile + 4, age: k - RUN - 10 }
  }

  return { kind: 'away', x: 0, age: 0 }
}
const kidTick = (tick: number, i: number): number => (tick + i * 29) % KID_PERIOD

// The walker comes in from the right, one cell every two ticks, into the wind.
export const walkerAt = (columns: number, tick: number): number | null => {
  const span = columns + 8
  const k = Math.floor(tick / 2) % (span + 20)

  return k < span ? columns - k : null
}

const isOpen = (cells: Cell[], x: number, bg: string): boolean => cells[x]?.ch === ' ' && cells[x]?.bg === bg

export const band: Band = input => {
  const { columns, maxRows, tick, fill: full, local } = input

  if (columns < 24) {
    return null
  }

  const night = isNight(local)
  const sky = night ? NIGHT_SKY : DAY_SKY
  const names = layout(maxRows)
  const has = (name: RowName) => names.includes(name)
  const parkBg = night ? PARK_NIGHT : PARK_DAY
  const lawnBg = night ? LAWN_NIGHT : LAWN_DAY
  const bgOf = (name: RowName): string =>
    name === 'park' ? parkBg : name === 'lawn' ? lawnBg : name === 'path' ? PATH : (sky[SKY_ROW[name] ?? 0] as string)
  const rows = new Map<RowName, Cell[]>(names.map(name => [name, fill(columns, { ch: ' ', bg: bgOf(name) })]))
  const row = (name: RowName) => rows.get(name)
  const piles = pilesOf(columns)
  const trees = treesOf(columns)
  const lamp = lampOf(columns)
  // The fuller the context, the barer the trees and the more leaves on the lawn.
  const bare = full * 0.6

  // Clouds race over the sky; at night the moon sits behind them.
  const clouds = row('clouds')
  if (clouds) {
    const bg = sky[0] as string

    if (night) {
      putWide(clouds, Math.floor(columns * 0.82), MOON, { bg })
    }
    for (let i = 0; i < Math.ceil(columns / 22); i += 1) {
      const h = hash(i * 41 + 5)
      const w = 6 + (h % 6)
      const span = columns + w
      const x0 = ((h >>> 5) % span + Math.floor(tick / 2)) % span - w

      for (let j = 0; j < w; j += 1) {
        // A flat cloud with one round hump in the middle.
        const a = Math.floor(w / 3)
        const b = w - 1 - a
        const ch = j === 0 ? '▗' : j === w - 1 ? '▖' : j === a ? '▟' : j === b ? '▙' : j > a && j < b ? '█' : '▄'

        put(clouds, x0 + j, { ch, color: night ? CLOUD_NIGHT : CLOUD_DAY, bg })
      }
    }
  }

  // Wind streaks, fast, in the open sky.
  const windRows = names.filter(n => n === 'clouds' || n === 'sky' || n === 'air')
  for (let i = 0; i < Math.ceil(columns / 26); i += 1) {
    const name = windRows[i % Math.max(1, windRows.length)]
    const cells = name ? row(name) : undefined

    if (!cells || !name) {
      continue
    }
    const h = hash(i * 23 + 3)
    const span = columns + 12
    const x0 = ((h >>> 4) % span + tick * 3) % span - 6
    const bg = bgOf(name)

    for (let j = 0; j < 4; j += 1) {
      if (isOpen(cells, x0 + j, bg)) {
        cells[x0 + j] = { ch: j === 3 ? '~' : '─', color: WIND, bg, dim: true }
      }
    }
  }

  // The trees: a round crown that bends in the gusts, a trunk and two branches.
  const bend = gust(tick)
  for (const tx of trees) {
    // Each tree has one main leaf colour, with speckles of another.
    const color = LEAVES[hash(tx * 7 + 100) % LEAVES.length] as string
    const tops = row('tops')
    const crowns = row('crowns')

    if (tops) {
      for (let i = -2; i <= 2; i += 1) {
        const x = tx + i + bend
        const h = hash(tx * 13 + i + 400)

        if (h % 100 >= bare) {
          put(tops, x, { ch: i === -2 ? '▗' : i === 2 ? '▖' : '▄', color: h % 3 === 0 ? LEAVES[h % LEAVES.length] : color, bg: bgOf('tops') })
        }
      }
    }
    if (crowns) {
      for (let i = -3; i <= 3; i += 1) {
        // The whole crown moves with the gust, so it keeps its shape.
        const x = tx + i + bend
        const h = hash(tx * 7 + i + 100)

        if (h % 100 >= bare || i === 0) {
          // Half blocks round off the edges; a few speckles in another leaf colour.
          put(crowns, x, i === -3 ? { ch: '▐', color, bg: bgOf('crowns') }
            : i === 3 ? { ch: '▌', color, bg: bgOf('crowns') }
            : h % 3 === 0 ? { ch: '▓', color: LEAVES[(h >>> 4) % LEAVES.length], bg: color }
            : { ch: '█', color, bg: color })
        } else {
          put(crowns, x, { ch: i < 0 ? '╲' : '╱', color: TRUNK, bg: bgOf('crowns') })
        }
      }
      const air = row('air')
      if (air) {
        put(air, tx - 1, { ch: '╲', color: TRUNK, bg: bgOf('air') })
        put(air, tx, { ch: '█', color: TRUNK, bg: bgOf('air') })
        put(air, tx + 1, { ch: '╱', color: TRUNK, bg: bgOf('air') })
      }
      const park = row('park')
      if (park) {
        put(park, tx, { ch: '█', color: TRUNK, bg: parkBg })
      }
    }
  }

  // The lamp and the bench beside it.
  const park = row('park')
  const air = row('air')
  if (park) {
    // With no air row above, the lamp is left out (a bare pole looks like a stick).
    if (air) {
      put(park, lamp, { ch: '│', color: POLE, bg: parkBg })
      put(air, lamp, night ? { ch: '●', color: LAMP, bg: bgOf('air'), bold: true } : { ch: '○', color: POLE, bg: bgOf('air') })
    }
    put(park, lamp + 2, { ch: '╓', color: BENCH, bg: parkBg })
    put(park, lamp + 3, { ch: '─', color: BENCH, bg: parkBg, bold: true })
    put(park, lamp + 4, { ch: '─', color: BENCH, bg: parkBg, bold: true })
    put(park, lamp + 5, { ch: '╖', color: BENCH, bg: parkBg })
  }

  // The leaf piles grow as the context fills; a jump flattens one a while.
  piles.forEach((p, i) => {
    if (!park) {
      return
    }
    const pose = kidAt(p, kidTick(tick, i))
    const half = 2 + Math.floor(full / 40)
    const flat = pose.kind === 'in' || pose.kind === 'out' ? 2 : 0

    for (let d = -half; d <= half; d += 1) {
      const height = Math.max(0, HEAPS.length - 1 - Math.abs(d) - flat - (half < 4 ? 1 : 0))
      const h = hash(p * 11 + d + 700)

      put(park, p + d, { ch: HEAPS[height] as string, color: LEAVES[h % LEAVES.length], bg: parkBg })
    }
  })

  // Flying leaves: they ride the wind to the right and hop between rows.
  const flyRows = names.filter(n => SKY_ROW[n] !== undefined)
  if (flyRows.length > 0) {
    const count = Math.max(3, Math.floor(columns / 7))

    for (let i = 0; i < count; i += 1) {
      const h = hash(i * 31 + 7)
      const speed = 1 + (h % 2)
      const span = columns + 8
      const x = ((h >>> 3) % span + tick * speed) % span - 4
      const name = flyRows[((h >>> 9) + Math.floor((x + 8 + (h % 13)) / 9)) % flyRows.length] as RowName
      const cells = row(name) as Cell[]
      const bg = bgOf(name)
      const color = LEAVES[(h >>> 13) % LEAVES.length]

      // A few big leaves, high up only, so they do not look as big as the kids.
      if (i % 9 === 0 && (name === 'clouds' || name === 'sky')) {
        if (isOpen(cells, x, bg) && isOpen(cells, x + 1, bg)) {
          putWide(cells, x, BIG_LEAVES[(i / 9) % 2] as string, { bg })
        }
      } else if (isOpen(cells, x, bg)) {
        cells[x] = { ch: SMALL_LEAVES[(i + tick) % SMALL_LEAVES.length] as string, color, bg, bold: true }
      }
    }
  }

  // The walker leans into the wind; his scarf streams out behind him. Drawn
  // before the kids, so a kid he passes stays in front of him.
  const w = walkerAt(columns, tick)
  if (park && w !== null) {
    putWide(park, w, WALKER, { bg: parkBg })
    const wave = tick % 2 === 0 ? ['~', '⌒', '~'] : ['⌒', '~', '⌒']

    wave.forEach((ch, j) => put(park, w + 2 + j, { ch, color: SCARF, bg: parkBg, bold: true }))
  }

  // In a one-row band the wind blows a few leaves along the park.
  if (park && !air) {
    for (let i = 0; i < 3; i += 1) {
      const h = hash(i * 37 + 19)
      const x = ((h % columns) + tick * (1 + (h % 2))) % columns

      if (isOpen(park, x, parkBg)) {
        park[x] = { ch: SMALL_LEAVES[(i + tick) % SMALL_LEAVES.length] as string, color: LEAVES[(h >>> 7) % LEAVES.length], bg: parkBg, bold: true }
      }
    }
  }

  // The kids: one per pile, each on its own round.
  piles.forEach((p, i) => {
    if (!park) {
      return
    }
    const pose = kidAt(p, kidTick(tick, i))
    const kid = KIDS[i % KIDS.length] as string

    if (pose.kind === 'run') {
      putWide(park, pose.x, RUNNER, { bg: parkBg })
    } else if (pose.kind === 'hop') {
      putWide(air ?? park, pose.x, HOP, { bg: air ? bgOf('air') : parkBg })
    } else if (pose.kind === 'in') {
      putWide(park, pose.x, kid, { bg: parkBg })
      // Leaves burst out of the pile and fly up and away.
      const spread = pose.age + 2
      const up = names[names.indexOf('air') - 1]
      const burst: [Cell[] | undefined, number, string][] = [
        [air, p - spread, bgOf('air')],
        [air, p + 1 + spread, bgOf('air')],
        [up ? row(up) : undefined, p + 2 + spread * 2, up ? bgOf(up) : ''],
      ]

      burst.forEach(([cells, x, bg], j) => {
        if (cells && pose.age < 6 && isOpen(cells, x, bg)) {
          cells[x] = { ch: SMALL_LEAVES[j] as string, color: LEAVES[(i + j + pose.age) % LEAVES.length], bg, bold: true }
        }
      })
    } else if (pose.kind === 'out') {
      putWide(park, pose.x, kid, { bg: parkBg })
    }
  })

  // The lawn: fallen leaves, more as the context fills, and some tumble along.
  const lawn = row('lawn')
  if (lawn) {
    const share = 8 + full * 0.35

    for (let x = 0; x < columns; x += 1) {
      const h = hash(x * 17 + 3)

      if (h % 100 < share) {
        lawn[x] = { ch: h % 3 === 0 ? '·' : '•', color: LEAVES[(h >>> 5) % LEAVES.length], bg: lawnBg, dim: h % 4 === 0 }
      }
    }
    for (const tx of has('crowns') ? trees : []) {
      put(lawn, tx, { ch: '▀', color: TRUNK, bg: lawnBg })
    }
    for (let i = 0; i < Math.ceil(columns / 20); i += 1) {
      const h = hash(i * 59 + 11)
      const x = ((h % columns) + Math.floor(tick / 2)) % columns

      put(lawn, x, { ch: tick % 2 === 0 ? '•' : '∗', color: LEAVES[i % LEAVES.length], bg: lawnBg, bold: true })
    }
  }

  // The gravel path, with a few leaves on it.
  const path = row('path')
  if (path) {
    for (let x = 0; x < columns; x += 1) {
      const h = hash(x * 29 + 13)

      path[x] = h % 9 === 0
        ? { ch: '•', color: LEAVES[(h >>> 4) % LEAVES.length], bg: PATH, dim: true }
        : { ch: h % 2 === 0 ? '░' : ' ', color: GRAVEL, bg: PATH }
    }
  }

  return names.map((name): BandRow => ({ key: name, cells: row(name) as Cell[] }))
}
