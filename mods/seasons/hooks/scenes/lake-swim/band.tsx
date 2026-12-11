import { fill, hash, put, putText, putWide } from '../cells'
import type { Band, BandRow, Cell, LocalTime } from '../types'

// Lake swimming: an Austrian lake on a hot afternoon. Mountains behind, a
// wooden jetty someone jumps from, swimmers, a pedal boat, ducks, and the
// meadow with towels and an ice cream kiosk. At night the lake is still.

// Sky by day: a summer blue, lighter at the horizon.
const DAY_SKY = ['#4a6b96', '#5274a0', '#5b7ea9', '#6488b2', '#6d91ba', '#779bc2'] as const
// Evening: warm haze near the mountains.
const EVENING_SKY = ['#1f2442', '#28294a', '#332e50', '#3e3352', '#4a3852', '#553d50'] as const
const NIGHT_SKY = ['#1b2138', '#20283f', '#262f4a', '#29324e', '#2c3653', '#303a58'] as const

const STAR = '#fff4c2'
const SUN = '#ffd36b'
const CLOUD = '#5a6488'
// Clouds on the blue day sky.
const DAY_CLOUD = '#d6deea'
const GLIDER = '#d7263d'
const ROCK = ['#55607e', '#4a5470'] as const
const CAP = '#dfe6ee'
// Forest slopes on the far shore.
const FOREST = '#2a5238'
const PINE = '#1d3f2a'
const WATER = '#2c6a86'
const WATER2 = '#275e78'
const WAVE = '#6fb3cc'
const GLINT = '#fff4c2'
const PLANK = '#8b5a2b'
const SEAM = '#5a3a1f'
const POST = '#4a2c14'
const BOAT = '#d7263d'
const GRASS = '#33603a'
const BLADE = '#4f8a4a'
const WALL = '#7a4a2a'
const GOLD = '#e3b23c'
const SNOW = '#e6eef5'
const TOWELS = [
  ['#d7263d', '#e6eef5'],
  ['#2e6fb0', '#e3b23c'],
  ['#c45ab3', '#e6eef5'],
] as const

// Night shades of the same things.
const NIGHT_FOREST = '#1c3326'
const NIGHT_WATER = '#1d3550'
const NIGHT_WATER2 = '#1a3048'
const NIGHT_GRASS = '#1f3a26'
const NIGHT_ROCK = '#363f58'

type Time = 'day' | 'evening' | 'night'

// Night 21:00-05:59, evening 18:00-20:59, else (and without a clock) a hot afternoon.
export const timeOf = (local: LocalTime | null): Time => {
  if (local === null) {
    return 'day'
  }
  if (local.hour >= 21 || local.hour < 6) {
    return 'night'
  }

  return local.hour >= 18 ? 'evening' : 'day'
}

type RowName = 'top' | 'high' | 'sky' | 'peaks' | 'shore' | 'lake' | 'lake2' | 'meadow'

// Which rows to draw for the height we get: the lake, the mountains, then the far shore, a second water row, sky, the meadow, more sky.
const layout = (maxRows: number): RowName[] => {
  const all: RowName[][] = [
    ['lake'],
    ['peaks', 'lake'],
    ['peaks', 'shore', 'lake'],
    ['peaks', 'shore', 'lake', 'lake2'],
    ['sky', 'peaks', 'shore', 'lake', 'lake2'],
    ['sky', 'peaks', 'shore', 'lake', 'lake2', 'meadow'],
    ['high', 'sky', 'peaks', 'shore', 'lake', 'lake2', 'meadow'],
    ['top', 'high', 'sky', 'peaks', 'shore', 'lake', 'lake2', 'meadow'],
  ]

  return all[Math.min(Math.max(maxRows, 1), 8) - 1] as RowName[]
}

// The jetty: from the left edge into the lake.
const JETTY_X = 1
const jettyLength = (columns: number): number => Math.min(14, Math.max(8, Math.floor(columns / 7)))

// How many swimmers: more come as the context fills (it gets hotter).
export const swimmerCount = (columns: number, fillPct: number, time: Time): number => {
  if (time === 'night') {
    return 0
  }
  if (time === 'evening') {
    return 1
  }

  return 1 + Math.floor(columns / 50) + Math.floor(fillPct / 34)
}

// Position on a looping track from `from` to `to`, moving one cell every `period` ticks.
const along = (from: number, to: number, start: number, tick: number, period: number, dir: 1 | -1): number => {
  const track = Math.max(1, to - from)
  const moved = dir * Math.floor(tick / period)

  return from + ((((start + moved) % track) + track) % track)
}

// Sky cells, with slowly twinkling stars at night.
const skyRow = (columns: number, r: number, bg: string, step: number, night: boolean): Cell[] => {
  const cells = fill(columns, { ch: ' ', bg })

  if (night) {
    for (let x = 0; x < columns; x += 1) {
      const h = hash(r * 1000 + x + 17)

      if (h % 17 === 0) {
        cells[x] = { ch: h % 3 === 0 ? '⋆' : '·', color: STAR, bg, dim: (h + step) % 6 !== 0 }
      }
    }
  }

  return cells
}

// The mountains: groups of peaks, some grey rock, some with snow, sky between them.
const drawPeaks = (cells: Cell[], columns: number, bg: string, night: boolean, keepClear: number): void => {
  for (let x = 0; x < columns; ) {
    const peaks = 1 + (hash(x + 41) % 3)

    if (x + peaks * 2 > keepClear - 2 && x < keepClear + 3) {
      x += 1
      continue
    }
    for (let k = 0; k < peaks; k += 1) {
      const snowy = hash(x * 7 + k) % 3 !== 0
      const tone = night ? (snowy ? '#5a6480' : NIGHT_ROCK) : snowy ? CAP : (ROCK[k % 2] as string)

      put(cells, x + k * 2, { ch: '◢', color: tone, bg })
      put(cells, x + k * 2 + 1, { ch: '◣', color: tone, bg })
    }
    x += peaks * 2 + (hash(x + 9) % 3)
  }
}

// The far shore: forest with pines, a chapel and a few houses.
const shoreRow = (columns: number, night: boolean): Cell[] => {
  const bg = night ? NIGHT_FOREST : FOREST
  const cells = fill(columns, { ch: ' ', bg })

  for (let x = 0; x < columns; x += 1) {
    if (hash(x + 501) % 3 === 0) {
      cells[x] = { ch: '▲', color: PINE, bg }
    }
  }
  putWide(cells, Math.floor(columns * 0.55), '⛪', { bg })
  putWide(cells, Math.floor(columns * 0.55) + 3, '🏠', { bg })
  if (columns >= 70) {
    putWide(cells, Math.floor(columns * 0.32), '🏠', { bg })
  }
  if (night) {
    // A few lit windows across the water.
    put(cells, Math.floor(columns * 0.42), { ch: '•', color: SUN, bg })
    put(cells, Math.floor(columns * 0.71), { ch: '•', color: SUN, bg })
  }

  return cells
}

// Water with small waves that shift slowly, and the glitter of the sun or the moon.
const waterRow = (columns: number, seed: number, bg: string, step: number, glitterX: number, glint: string, tick: number): Cell[] => {
  const cells = fill(columns, { ch: ' ', bg })

  for (let x = 0; x < columns; x += 1) {
    const h = hash(seed * 811 + x + step * 3)

    if (Math.abs(x - glitterX) <= 2 && hash(x + tick * 7 + seed) % 3 === 0) {
      cells[x] = { ch: hash(x + tick) % 2 === 0 ? '✧' : '·', color: glint, bg }
    } else if (h % 11 === 0) {
      cells[x] = { ch: '~', color: WAVE, bg, dim: true }
    }
  }

  return cells
}

export const band: Band = input => {
  const { columns, maxRows, tick, step, local } = input

  if (columns < 24) {
    return null
  }

  const time = timeOf(local)
  const night = time === 'night'
  const names = layout(maxRows)
  const peaksAt = names.indexOf('peaks')
  const palette = night ? NIGHT_SKY : time === 'evening' ? EVENING_SKY : DAY_SKY
  // Sky colours run to the lightest one at the mountains.
  const sky = (r: number): string => palette[palette.length - 1 - (peaksAt - r)] ?? (palette[0] as string)
  const sunX = Math.floor(columns * 0.78)
  const jetty = jettyLength(columns)
  const jettyEnd = JETTY_X + jetty
  const waterBg = night ? NIGHT_WATER : WATER
  const water2Bg = night ? NIGHT_WATER2 : WATER2
  const glint = night ? SNOW : GLINT

  const rows: Cell[][] = names.map((name, r) => {
    if (name === 'shore') {
      return shoreRow(columns, night)
    }
    if (name === 'lake') {
      return waterRow(columns, 1, waterBg, step, sunX, glint, tick)
    }
    if (name === 'lake2') {
      return waterRow(columns, 2, water2Bg, step, sunX, glint, tick + 3)
    }
    if (name === 'meadow') {
      return fill(columns, { ch: ' ', bg: night ? NIGHT_GRASS : GRASS })
    }

    return skyRow(columns, r, sky(r), step, night)
  })

  const row = (name: RowName): Cell[] | undefined => rows[names.indexOf(name)]

  // The sun (or the moon) in the top row, kept clear of the mountains.
  // With one row there is only the lake, and no sky for them.
  const top = rows[0] as Cell[]
  if (peaksAt >= 0) {
    drawPeaks(rows[peaksAt] as Cell[], columns, sky(peaksAt), night, peaksAt === 0 ? sunX : -99)
  }
  if (peaksAt >= 0 && night) {
    putWide(top, sunX, '🌙', { bg: sky(0) })
  } else if (peaksAt >= 0) {
    put(top, sunX, { ch: '●', color: SUN, bg: sky(0), bold: true })
  }

  // Clouds and a paraglider drift by day, in the sky rows above the mountains.
  if (!night) {
    for (let r = 0; r < peaksAt; r += 1) {
      const cells = rows[r] as Cell[]
      const bg = sky(r)
      const cloud = time === 'day' ? DAY_CLOUD : CLOUD
      const cx = along(-6, columns + 6, hash(r + 7) % columns, step, 2, 1)

      for (let k = 0; k < 5; k += 1) {
        if (Math.abs(cx + k - sunX) > 1) {
          put(cells, cx + k, k === 0 || k === 4 ? { ch: '▄', color: cloud, bg } : { ch: ' ', bg: cloud })
        }
      }
      if (r === peaksAt - 1) {
        const gx = along(0, columns, Math.floor(columns * 0.3), tick, 3, -1)
        put(cells, gx, { ch: '⌒', color: GLIDER, bg, bold: true })
      }
    }
  }

  // The meadow: towels, a ball, a melon and the ice cream kiosk (shut at night).
  const meadow = row('meadow')
  if (meadow) {
    const bg = night ? NIGHT_GRASS : GRASS

    for (let x = 0; x < columns; x += 1) {
      if (hash(x + 77) % 7 === 0) {
        meadow[x] = { ch: hash(x) % 2 === 0 ? ',' : "'", color: BLADE, bg }
      }
    }
    if (!night) {
      for (let i = 0, x = jettyEnd + 4; x + 8 < columns - 12; i += 1, x += 11 + (hash(x) % 6)) {
        const [a, b] = TOWELS[i % TOWELS.length] as readonly [string, string]

        for (let k = 0; k < 4; k += 1) {
          put(meadow, x + k, { ch: ' ', bg: k % 2 === 0 ? a : b })
        }
        putWide(meadow, x + 5, ['🍉', '🏐', '👒', '🧴'][i % 4] as string, { bg })
      }
    }
    const kx = columns - 10
    put(meadow, kx, { ch: '▐', color: WALL, bg })
    putText(meadow, kx + 1, ' EIS ', { color: GOLD, bg: WALL, bold: !night, dim: night })
    if (night) {
      putText(meadow, kx + 6, '▒▒', { color: SEAM, bg: WALL })
    } else {
      putWide(meadow, kx + 6, '🍦', { bg: WALL })
    }
    put(meadow, kx + 8, { ch: '▌', color: WALL, bg })
  }

  // The jetty on the lake row, its posts in the water below.
  const lake = row('lake') as Cell[]
  for (let x = JETTY_X; x < jettyEnd; x += 1) {
    put(lake, x, (x - JETTY_X) % 4 === 3 ? { ch: '│', color: SEAM, bg: PLANK } : { ch: ' ', bg: PLANK })
  }
  const lake2 = row('lake2')
  if (lake2) {
    for (let x = JETTY_X + 1; x < jettyEnd; x += 4) {
      put(lake2, x, { ch: '│', color: POST, bg: water2Bg })
    }
    put(lake2, jettyEnd - 1, { ch: '│', color: POST, bg: water2Bg })
  }

  // Cells on the lake row that swimmers must keep clear of (jumper, boat).
  const busy: [number, number][] = []

  if (night) {
    // The pedal boat tied up at the end of the jetty, no one on it.
    // The hull is wider on top: ▜ and ▛ at the ends.
    put(lake, jettyEnd, { ch: '▜', color: BOAT, bg: waterBg })
    putText(lake, jettyEnd + 1, '  ', { bg: BOAT })
    put(lake, jettyEnd + 3, { ch: '▛', color: BOAT, bg: waterBg })
  } else {
    // Someone sits on the jetty with their feet in the water.
    putWide(lake, JETTY_X + 2, '🧒', { bg: PLANK })
    // A jumper: stands at the end, jumps, splashes, the ripples fade. 16 ticks (12 s).
    // The flight and the splash stay on the lake row, just past the jetty.
    const j = tick % 16

    busy.push([jettyEnd + 1, jettyEnd + 2])
    if (j < 8) {
      putWide(lake, jettyEnd - 2, '🧍', { bg: PLANK })
    } else if (j < 10) {
      putWide(lake, jettyEnd + 1, '🤸', { bg: waterBg })
    } else if (j < 12) {
      put(lake, jettyEnd + 1, { ch: '∗', color: SNOW, bg: waterBg, bold: true })
      put(lake, jettyEnd + 2, { ch: '°', color: SNOW, bg: waterBg })
    } else {
      put(lake, jettyEnd + 1, { ch: j < 14 ? '○' : '∘', color: WAVE, bg: waterBg })
    }

    // The pedal boat: red hull with two people, slowly across the lake.
    const from = jettyEnd + 5
    const bx = along(from, columns, Math.floor(columns / 3), tick, 4, 1)
    if (bx + 6 < columns) {
      busy.push([bx - 1, bx + 5])
      put(lake, bx - 1, { ch: '~', color: SNOW, bg: waterBg, dim: true })
      put(lake, bx, { ch: '▜', color: BOAT, bg: waterBg })
      putWide(lake, bx + 1, '🧑', { bg: BOAT })
      putWide(lake, bx + 3, '👧', { bg: BOAT })
      put(lake, bx + 5, { ch: '▛', color: BOAT, bg: waterBg })
    }
  }

  // Swimmers (and ducks) in the lower water row, or with the boat on one row.
  const swim = lake2 ?? lake
  const swimBg = lake2 ? water2Bg : waterBg
  const from = jettyEnd + 3
  const count = swimmerCount(columns, input.fill, time)
  const span = columns - from

  for (let i = 0; i < count; i += 1) {
    const dir: 1 | -1 = i % 2 === 0 ? 1 : -1
    const x = along(from, columns - 2, Math.floor((i * span) / Math.max(1, count)) + (hash(i) % 5), tick, 3, dir)
    // The swimmer and its wake behind it.
    const wake = dir === 1 ? x - 1 : x + 2
    const [lo, hi] = [Math.min(x, wake), Math.max(x + 1, wake)]

    // Keep clear of the jumper and the boat when sharing their row.
    if (swim === lake && busy.some(([a, b]) => lo <= b && hi >= a)) {
      continue
    }
    put(swim, wake, { ch: '~', color: SNOW, bg: swimBg, dim: true })
    putWide(swim, x, '🏊', { bg: swimBg })
  }
  if (lake2) {
    // Two ducks paddle along, and a swim ring bobs by the jetty.
    const dx = along(from, columns - 4, Math.floor(span * 0.6), tick, 6, -1)
    putWide(lake2, dx, '🦆', { bg: swimBg })
    putWide(lake2, dx + 2, '🦆', { bg: swimBg })
    if (!night) {
      putWide(lake2, jettyEnd + 1 + (step % 2), '🛟', { bg: swimBg })
    }
  }

  return rows.map((cells, r) => ({ key: names[r] as string, cells })) satisfies BandRow[]
}
