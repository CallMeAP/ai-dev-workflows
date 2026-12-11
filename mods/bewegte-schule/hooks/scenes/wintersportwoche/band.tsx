import { fill, hash, isWide, put, putText, putWide } from '../cells'
import type { Band, BandRow, Cell, LocalTime } from '../types'

// Wintersportwoche: the school ski course. Mountains behind, the slope in
// front. A line of kids in the snowplough follows the ski instructor down in
// wide turns, a T-bar lift pulls more kids up on the right, and at the
// bottom wait the lift hut, a snowman and the course sign. Snow keeps falling,
// harder as the context fills. At night the slope is empty and the hut glows.

const DAY_SKY = ['#3f8fd2', '#5aa2dc', '#78b6e6'] as const
const NIGHT_SKY = ['#0b1a33', '#10223f', '#152a4a'] as const
const SUN = '#ffe27a'
const CLOUD = '#f4f8fc'
const STAR = '#fff4c2'
const CAP = '#eef3f8'
const ROCK = '#7d8aa0'
const NIGHT_CAP = '#8c99b0'
const NIGHT_ROCK = '#4a5570'
// The slope, a little darker towards the front.
const SNOW = ['#f4f8fc', '#eef3f9', '#e8eff7', '#e2eaf4'] as const
const NIGHT_SNOW = ['#a9b6c8', '#9fadc0', '#95a4b8', '#8c9bb0'] as const
const BASE = '#dbe5f0'
const NIGHT_BASE = '#85939f'
const FLAKE = '#ffffff'
const FLAKE_ON_SNOW = '#8fa6bf'
const TRACK = '#b9c8d8'
const NIGHT_TRACK = '#7d8ca0'
const PINE = '#2e6b3f'
const NIGHT_PINE = '#1f4a2c'
const CABLE = '#4A4A4A'
const BAR = '#4A4A4A'
const FENCE = '#f28c28'
const HUT = '#7a4a2a'
const HUT_ROOF = '#c50c1f'
const LIT = '#ffd36b'
const DARK_GLASS = '#3a2a1a'
const SIGN = '#0065ae'
const RED = '#c50c1f'
// Ski tips of the kids, in the brand colours.
const SKIS = ['#0065ae', '#68b022', '#dedc00', '#B5007C'] as const
const HEADS = ['👧', '👦', '🧒'] as const

type RowName = 'sky2' | 'sky' | 'peaks' | 'slope0' | 'slope1' | 'slope2' | 'slope3' | 'base'

// Which rows to draw for the height we get: the slope first, then the mountains, the foot of the slope, the sky.
export const layout = (maxRows: number): RowName[] => {
  const all: RowName[][] = [
    ['slope0'],
    ['peaks', 'slope0'],
    ['peaks', 'slope0', 'slope1'],
    ['sky', 'peaks', 'slope0', 'slope1'],
    ['sky', 'peaks', 'slope0', 'slope1', 'base'],
    ['sky', 'peaks', 'slope0', 'slope1', 'slope2', 'base'],
    ['sky2', 'sky', 'peaks', 'slope0', 'slope1', 'slope2', 'base'],
    ['sky2', 'sky', 'peaks', 'slope0', 'slope1', 'slope2', 'slope3', 'base'],
  ]

  return all[Math.min(Math.max(maxRows, 1), all.length) - 1] as RowName[]
}

// Night from 18:00 to 06:59 (a December evening is dark); no clock reads as a morning on the slope.
export const isNight = (local: LocalTime | null): boolean => local !== null && (local.hour >= 18 || local.hour < 7)

// How many kids follow the instructor: more on wide bands and as the context fills.
export const followers = (columns: number, fillPct: number): number => 2 + Math.floor(columns / 40) + Math.floor(fillPct / 50)

// Kids keep this many cells apart in the line.
export const GAP = 4

const mod = (n: number, m: number): number => ((n % m) + m) % m

// A point on the serpentine: `q` cells along it, `width` cells per row.
// Even rows run right, odd rows run left, so each row is one turn of the line.
export const along = (q: number, width: number, rows: number): { row: number; x: number; dir: 1 | -1 } => {
  const m = mod(q, width * rows)
  const row = Math.floor(m / width)
  const off = m % width
  const dir = row % 2 === 0 ? 1 : -1

  return { row, x: dir === 1 ? off : width - 1 - off, dir }
}

export const band: Band = input => {
  const { columns, maxRows, tick, step, fill: full, local } = input

  if (columns < 24) {
    return null
  }

  const night = isNight(local)
  const names = layout(maxRows)
  const slopes = names.filter(n => n.startsWith('slope'))
  const S = slopes.length
  const sky = night ? NIGHT_SKY : DAY_SKY
  const snow = night ? NIGHT_SNOW : SNOW
  const bgOf = (name: RowName): string => {
    if (name === 'sky2') {
      return sky[0]
    }
    if (name === 'sky') {
      return names.includes('sky2') ? sky[1] : sky[0]
    }
    if (name === 'peaks') {
      return sky[2]
    }
    if (name === 'base') {
      return night ? NIGHT_BASE : BASE
    }

    return snow[slopes.indexOf(name)] as string
  }
  const rows: Cell[][] = names.map(name => fill(columns, { ch: ' ', bg: bgOf(name) }))
  const row = (name: RowName): Cell[] | undefined => rows[names.indexOf(name)]
  const slopeRow = (i: number): Cell[] => row(slopes[i] as RowName) as Cell[]

  // Stars at night in the open sky.
  const skyNames: RowName[] = ['sky2', 'sky']
  if (night) {
    skyNames.forEach((name, k) => {
      const cells = row(name)
      if (!cells) {
        return
      }
      for (let x = 0; x < columns; x += 1) {
        const h = hash(k * 1000 + x + 23)
        if (h % 15 === 0) {
          cells[x] = { ch: h % 3 === 0 ? '⋆' : '·', color: STAR, bg: bgOf(name), dim: (h + step) % 6 !== 0, star: true }
        }
      }
    })
  }

  // The sun or the moon, top right, and clouds drifting by day.
  const topSky = row('sky2') ?? row('sky') ?? row('peaks')
  const topName: RowName | undefined = names.find(n => n === 'sky2' || n === 'sky' || n === 'peaks')
  const sunX = Math.floor(columns * 0.82)
  if (topSky && topName !== undefined && topName !== 'peaks') {
    if (night) {
      putWide(topSky, sunX, '🌙', { bg: bgOf(topName) })
    } else {
      put(topSky, sunX, { ch: '●', color: SUN, bg: bgOf(topName), bold: true })
      skyNames.forEach((name, k) => {
        const cells = row(name)
        if (!cells) {
          return
        }
        const bg = bgOf(name)
        const cx = mod(Math.floor(step / (2 + k)) + (hash(k + 3) % columns), columns + 10) - 5
        for (let j = 0; j < 6; j += 1) {
          if (Math.abs(cx + j - sunX) > 1) {
            put(cells, cx + j, j === 0 || j === 5 ? { ch: '▄', color: CLOUD, bg } : { ch: ' ', bg: CLOUD })
          }
        }
      })
    }
  }

  // The mountains: groups of snowy peaks with rock between.
  const peaks = row('peaks')
  if (peaks) {
    const bg = bgOf('peaks')
    for (let x = 0; x < columns; ) {
      const n = 1 + (hash(x + 61) % 3)
      for (let k = 0; k < n; k += 1) {
        const snowy = hash(x * 5 + k) % 4 !== 0
        const tone = night ? (snowy ? NIGHT_CAP : NIGHT_ROCK) : snowy ? CAP : ROCK
        put(peaks, x + k * 2, { ch: '◢', color: tone, bg })
        put(peaks, x + k * 2 + 1, { ch: '◣', color: tone, bg })
      }
      x += n * 2 + (hash(x + 13) % 3)
    }
    if (topName === 'peaks') {
      // No sky row: the sun sits between two peaks.
      put(peaks, sunX, night ? { ch: '◗', color: STAR, bg } : { ch: '●', color: SUN, bg, bold: true })
    }
  }

  // The T-bar lift on the right, when the band is wide enough.
  const hasLift = columns >= 48
  const liftWidth = S * 2 + 6
  const liftFrom = hasLift ? columns - liftWidth - 1 : columns
  // The cable's cell in slope row i: the foot bottom left, the top up right.
  const cableX = (i: number): number => liftFrom + 2 + (S - 1 - i) * 2
  // The ski course keeps left of the lift; one row of pines between.
  const pathTo = hasLift ? liftFrom - 2 : columns - 1
  // Skiers sit in cells 3 to pathTo - 3, so the head and the ski tips always fit.
  const width = Math.max(4, pathTo - 5)

  // Groomed lines in the snow and pines along the course.
  slopes.forEach((name, i) => {
    const cells = slopeRow(i)
    const bg = bgOf(name)
    for (let x = 0; x < columns; x += 1) {
      if (hash(i * 733 + x + 5) % 23 === 0) {
        cells[x] = { ch: '-', color: night ? NIGHT_TRACK : TRACK, bg, dim: true }
      }
    }
    if (hasLift) {
      put(cells, pathTo, { ch: '▲', color: night ? NIGHT_PINE : PINE, bg })
      if (hash(i + 9) % 2 === 0) {
        put(cells, columns - 1, { ch: '▲', color: night ? NIGHT_PINE : PINE, bg })
      }
    }
  })

  if (hasLift && S > 0) {
    slopes.forEach((name, i) => {
      put(slopeRow(i), cableX(i), { ch: '╱', color: CABLE, bg: bgOf(name) })
    })
    // Riders go up one row every 3 s; the lift stands still at night.
    if (!night) {
      for (let j = 0; j < Math.ceil((S + 1) / 2); j += 1) {
        const up = mod(step + j * 2, S + 1)
        if (up < S) {
          const i = S - 1 - up
          const cells = slopeRow(i)
          const bg = bgOf(slopes[i] as RowName)
          put(cells, cableX(i) + 1, { ch: 'T', color: BAR, bg, bold: true })
          putWide(cells, cableX(i) + 2, HEADS[hash(j + Math.floor((step + j * 2) / (S + 1)) * 7) % HEADS.length] as string, { bg })
        }
      }
    }
  }

  // The ski course: the instructor in front, the kids behind in the snowplough.
  if (!night && S > 0) {
    const n = Math.max(1, Math.min(followers(columns, full), Math.floor((width * S) / GAP) - 2))
    const lead = tick
    // Tracks in the snow behind the last kid.
    for (let k = 1; k <= 10; k += 1) {
      const p = along(lead - n * GAP - 2 - k, width, S)
      const cells = slopeRow(p.row)
      const x = 3 + p.x
      const cell = cells[x]
      if (cell !== undefined && cell.ch === ' ') {
        cells[x] = { ch: '·', color: TRACK, bg: cell.bg }
      }
    }
    for (let k = n; k >= 0; k -= 1) {
      const p = along(lead - k * GAP, width, S)
      const cells = slopeRow(p.row)
      const bg = bgOf(slopes[p.row] as RowName)
      const x = 3 + p.x
      const head = k === 0 ? '🧑' : (HEADS[hash(k * 11 + 1) % HEADS.length] as string)
      const tips: Cell = { ch: '∧', color: k === 0 ? RED : (SKIS[k % SKIS.length] as string), bg, bold: true }
      if (p.dir === 1) {
        putWide(cells, x - 2, head, { bg })
        put(cells, x, tips)
      } else {
        put(cells, x, tips)
        putWide(cells, x + 1, head, { bg })
      }
    }
  }

  // The foot of the slope: fence, snowman, the course sign, the lift hut.
  const base = row('base')
  if (base) {
    const bg = bgOf('base')
    for (let x = 0; x < Math.min(columns, 9); x += 1) {
      put(base, x, { ch: x % 2 === 0 ? '┼' : '─', color: FENCE, bg, dim: night })
    }
    putWide(base, 11, '⛄', { bg })
    const label = ' Skikurs '
    const signX = Math.floor(columns * 0.35)
    if (signX > 14 && signX + label.length < liftFrom - 1) {
      putText(base, signX, label, { color: '#ffffff', bg: SIGN, bold: true })
      // Slalom poles beside the sign.
      put(base, signX + label.length + 2, { ch: '▌', color: RED, bg })
      put(base, signX + label.length + 5, { ch: '▌', color: SIGN, bg })
    }
    if (hasLift) {
      const hx = Math.max(0, cableX(S - 1) - 2)
      put(base, hx, { ch: '◢', color: HUT_ROOF, bg })
      put(base, hx + 1, { ch: ' ', bg: HUT })
      put(base, hx + 2, { ch: '█', color: night ? LIT : DARK_GLASS })
      put(base, hx + 3, { ch: ' ', bg: HUT })
      put(base, hx + 4, { ch: '◣', color: HUT_ROOF, bg })
    } else {
      put(base, columns - 3, { ch: '▲', color: night ? NIGHT_PINE : PINE, bg })
    }
    if (columns >= 100) {
      putWide(base, Math.floor(columns * 0.6), '🎿', { bg })
    }
  }

  // Falling snow over everything open; more as the context fills.
  const total = names.length
  const flakes = Math.round(columns * total * (0.006 + full * 0.0003))
  for (let k = 0; k < flakes; k += 1) {
    const h = hash(k * 5 + 2)
    const x = mod((h % columns) - Math.floor((tick + (h % 8)) / 5), columns)
    const r = mod(((h >>> 8) % total) + Math.floor((tick + (h % 5)) / 2), total)
    const cells = rows[r] as Cell[]
    const cell = cells[x] as Cell
    const name = names[r] as RowName
    const onSnow = name.startsWith('slope') || name === 'base'

    if (cell.ch === ' ' && cell.bg === bgOf(name) && !isWide(cells[x - 1]?.ch ?? ' ')) {
      cells[x] = { ch: k % 4 === 0 ? '❅' : '·', color: onSnow ? FLAKE_ON_SNOW : FLAKE, bg: cell.bg, dim: onSnow }
    }
  }

  return rows.map((cells, r): BandRow => ({ key: names[r] as string, cells }))
}
