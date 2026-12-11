import { fill, hash, put, putWide } from '../cells'
import type { Band, BandRow, Cell, LocalTime } from '../types'

// Perseids night: two people lie on a blanket in a summer meadow and watch
// shooting stars cross the milky way. Crickets chirp in the grass. By day the
// blanket is already laid out and the sky waits; at dusk the first stars come.

const NIGHT_SKY = ['#1b2138', '#20283f', '#262f4a', '#29324e', '#2c3653', '#303a58'] as const
const DUSK_SKY = ['#1f2442', '#28294a', '#332e50', '#3e3352', '#4a3852', '#553d50'] as const
const DAY_SKY = ['#1f2a48', '#243152', '#29375a', '#2e3d61', '#334367', '#38496d'] as const
// The milky way: the night sky a little lighter.
const MILKY = ['#232a45', '#283050', '#2d3655', '#30395a', '#333d5e', '#37415f'] as const

const STAR = '#fff4c2'
const DUST = '#8d96b8'
// A meteor's tail, brightest next to the head.
const TAIL = ['#fff4c2', '#d9dcf0', '#9ea6c8', '#6c7499', '#4c5478'] as const
const SUN = '#ffd36b'
const CLOUD = '#5a6488'
const FARM = '#ffd36b'
const CRICKET = '#9fbf8a'
const SKIN = '#e0b48a'
const SHIRTS = ['#9fd8ef', '#e3b23c'] as const
const LEGS = '#6a7ab0'
const BLANKET = ['#7a2f36', '#8a3a40'] as const

type Time = 'day' | 'dusk' | 'night'

// Night 21:00-04:59, dusk 20:00-20:59 and 05:00-05:59, else day. Without a clock: night.
export const timeOf = (local: LocalTime | null): Time => {
  if (local === null || local.hour >= 21 || local.hour < 5) {
    return 'night'
  }

  return local.hour === 20 || local.hour === 5 ? 'dusk' : 'day'
}

const SKIES = { night: NIGHT_SKY, dusk: DUSK_SKY, day: DAY_SKY }
const HILL = { night: '#111a15', dusk: '#1a1d2e', day: '#1f3a2a' }
const GROUND = { night: '#16241b', dusk: '#1b2a20', day: '#2a4f30' }
const BLADE = { night: '#2f4a35', dusk: '#34503a', day: '#4f8a4a' }

// Ticks between two meteors: one every 9 s when the context is empty, every 5 s when full.
export const meteorGap = (fill: number): number => 12 - Math.round(Math.min(Math.max(fill, 0), 100) / 20)
// How many ticks one meteor lasts.
const LIFE = 5

// stepped: the head went down a row this tick, so the tail bends up.
type Meteor = { x: number; y: number; dir: 1 | -1; age: number; stepped: boolean }

// The meteor in the sky at this tick, or null between two.
export const meteorAt = (tick: number, fill: number, columns: number, skyRows: number): Meteor | null => {
  const gap = meteorGap(fill)
  const k = Math.floor(tick / gap)
  const h = hash(k + 101)
  const age = tick - k * gap - (h % 3)

  if (age < 0 || age >= LIFE) {
    return null
  }
  // All meteors come from Perseus in the upper right and fly down to the left, as on the desktop.
  const dir = -1
  const start = Math.floor(columns * 0.3) + ((h >>> 5) % Math.max(1, Math.floor(columns * 0.65)))
  // Fast across, slowly down: one row every two ticks, from the top half.
  const y0 = (h >>> 17) % Math.max(1, Math.ceil(skyRows / 2))
  const y = y0 + Math.floor(age / 2)
  const stepped = age > 0 && age % 2 === 0 && y <= skyRows - 1

  return { x: start + dir * age * 4, y: Math.min(skyRows - 1, y), dir, age, stepped }
}

const skyIndex = (i: number, rows: number): number => (rows === 1 ? 2 : Math.round((i * 4) / (rows - 1)))

// One sky row: stars, the milky way at night, the sun and clouds by day.
const skyRow = (i: number, rows: number, columns: number, step: number, time: Time): Cell[] => {
  const idx = skyIndex(i, rows)
  const bg = SKIES[time][idx] as string
  const cells = fill(columns, { ch: ' ', bg })

  if (time === 'day') {
    // Two slow clouds; the sun high on the right.
    if (i === 0) {
      putWide(cells, Math.floor(columns * 0.82), '🌞', { bg })
    }
    for (let c = 0; c < 2; c += 1) {
      if (i === c % rows) {
        const x = ((Math.floor(columns * (0.2 + c * 0.35)) + step) % (columns + 8)) - 4

        Array.from('▄▆██▆▄').forEach((ch, j) => put(cells, x + j, { ch, color: CLOUD, bg }))
      }
    }

    return cells
  }

  // The milky way leans from upper right to lower left.
  const centre = columns * 0.7 - i * columns * 0.06
  const half = Math.max(3, Math.round(columns * 0.07))

  // Stars: fewer at dusk and only up high; one in five twinkles each step.
  const density = time === 'night' ? 11 : 29

  for (let x = 0; x < columns; x += 1) {
    const h = hash(i * 1000 + x + 17)
    const inMilky = time === 'night' && Math.abs(x - centre) <= half

    if (inMilky) {
      const mbg = MILKY[idx] as string

      if (h % 4 === 0) {
        cells[x] = { ch: '·', color: DUST, bg: mbg, dim: true }
      } else if (h % 7 === 1) {
        cells[x] = { ch: '░', color: '#3c4566', bg: mbg }
      } else {
        cells[x] = { ch: ' ', bg: mbg }
      }
    }
    if ((time === 'night' || i < Math.ceil(rows / 2)) && h % density === 3) {
      const ch = (h >>> 8) % 6 === 0 ? '✧' : (h >>> 8) % 3 === 0 ? '⋆' : '·'

      cells[x] = { ch, color: STAR, bg: cells[x]?.bg, dim: (h + step) % 5 !== 0, star: true }
    }
  }

  return cells
}

// A meteor: a bright head and a fading tail behind it.
const drawMeteor = (sky: Cell[][], m: Meteor): void => {
  const row = sky[m.y]

  if (row === undefined) {
    return
  }
  const fading = m.age === LIFE - 1
  put(row, m.x, { ch: fading ? '•' : '✶', color: STAR, bg: row[m.x]?.bg, bold: !fading })
  const length = fading ? 3 : Math.min(TAIL.length, 2 + m.age * 2)
  for (let j = 1; j <= length; j += 1) {
    const x = m.x - m.dir * j
    // Right after the head stepped down, the far tail is still one row up.
    const back = m.stepped && j > 2 ? sky[m.y - 1] : row
    if (back !== undefined) {
      put(back, x, { ch: j === 1 ? '━' : '─', color: TAIL[j - 1] as string, bg: back[x]?.bg })
    }
  }
}

// Rolling hills on the horizon, in eighth blocks, with a farm light.
const horizonRow = (columns: number, time: Time): Cell[] => {
  const bg = SKIES[time][5] as string
  const color = HILL[time]
  const cells = fill(columns, { ch: ' ', bg })
  const blocks = ' ▁▂▃▄▅▆▇█'

  for (let x = 0; x < columns; x += 1) {
    const height = Math.round(5 + 2.5 * Math.sin(x / 9 + 1) + 1.5 * Math.sin(x / 23 + 4))
    const ch = blocks[Math.min(8, Math.max(1, height))] as string

    cells[x] = { ch, color, bg }
  }
  // A farm on a hilltop after dusk: three full cells, the middle one a lit window.
  // By day there is no farm, as on the desktop.
  if (time !== 'day') {
    const farm = Math.floor(columns * 0.86)
    for (let x = farm - 1; x <= farm + 1; x += 1) {
      put(cells, x, { ch: ' ', bg: color })
    }
    put(cells, farm, { ch: '▪', color: FARM, bg: color })
  }

  return cells
}

// The meadow: grass, the blanket with two people lying head to head, a
// basket, and crickets chirping at night.
const blanketAt = (columns: number): number => Math.floor(columns * 0.22)

const meadowRow = (columns: number, step: number, time: Time): Cell[] => {
  const bg = GROUND[time]
  const cells = fill(columns, { ch: ' ', bg })

  for (let x = 0; x < columns; x += 1) {
    const h = hash(x + 5000)

    if (h % 3 === 0) {
      cells[x] = { ch: [',', "'", '"', 'ˌ'][(h >>> 4) % 4] as string, color: BLADE[time], bg }
    }
  }

  const bx = blanketAt(columns)
  // Legs, body, head | head, body, legs.
  const people: [string, string][] = [
    ['─', LEGS], ['─', LEGS], ['━', SHIRTS[0]], ['━', SHIRTS[0]], ['━', SHIRTS[0]], ['●', SKIN],
    ['●', SKIN], ['━', SHIRTS[1]], ['━', SHIRTS[1]], ['━', SHIRTS[1]], ['─', LEGS], ['─', LEGS],
  ]
  people.forEach(([ch, color], j) => put(cells, bx + j, { ch, color, bg: BLANKET[Math.floor(j / 2) % 2] as string }))
  putWide(cells, bx + 13, '🧺', { bg })

  if (time !== 'day') {
    for (let c = 0; c < 3; c += 1) {
      const h = hash(step * 3 + c + 900)
      const x = h % columns

      if ((h >>> 9) % 2 === 0 && (x < bx - 1 || x > bx + 15)) {
        put(cells, x, { ch: (h >>> 12) % 2 === 0 ? '♪' : '♫', color: CRICKET, bg, dim: true })
      }
    }
  }

  return cells
}

export const band: Band = ({ columns, maxRows, tick, step, fill: context, local }) => {
  if (columns < 24) {
    return null
  }
  const time = timeOf(local)
  const rows = Math.min(Math.max(maxRows, 1), 8)
  // Rows from the bottom: the meadow, then the hills, the rest is sky.
  const hasMeadow = rows >= 2
  const hasHills = rows >= 3
  const skyRows = rows - (hasMeadow ? 1 : 0) - (hasHills ? 1 : 0)
  const sky = Array.from({ length: skyRows }, (_, i) => skyRow(i, skyRows, columns, step, time))

  // Meteors at night; at dusk only every second one.
  const m = time === 'day' ? null : meteorAt(tick, context, columns, skyRows)
  if (m !== null && (time === 'night' || Math.floor(tick / meteorGap(context)) % 2 === 0)) {
    drawMeteor(sky, m)
  }

  const out: BandRow[] = sky.map((cells, i) => ({ key: `sky${i}`, cells }))
  if (hasHills) {
    out.push({ key: 'hills', cells: horizonRow(columns, time) })
  }
  if (hasMeadow) {
    out.push({ key: 'meadow', cells: meadowRow(columns, step, time) })
  }

  return out
}
