import { fill, hash, put, putWide } from '../cells'
import type { Band, BandRow, Cell, LocalTime } from '../types'

// Alpine hike: a trail climbs from the valley meadow on the right to a
// mountain hut with a red-white-red flag. Peaks on the left, the highest
// with a summit cross. Cows with bells graze below them. Hikers walk up;
// more come as the context fills. At night the hut glows and the cows sleep.

export type Time = 'day' | 'evening' | 'night'

// Night 21:00-05:59, evening 18:00-20:59, else (and without a clock) day.
export const timeOf = (local: LocalTime | null): Time => {
  if (local === null) {
    return 'day'
  }
  if (local.hour >= 21 || local.hour < 6) {
    return 'night'
  }

  return local.hour >= 18 ? 'evening' : 'day'
}

// How many hikers are on the trail.
export const hikerCount = (fillPct: number, time: Time): number =>
  time === 'night' ? 0 : time === 'evening' ? 1 : 1 + Math.floor(fillPct / 34)

type Look = {
  sky: readonly string[]
  // Ground by height: alm meadow, rock, snow on the tops.
  grass: string
  rock: string
  snow: string
  meadow: string
  blade: string
  path: string
  pine: string
}

// Sky top to horizon: a summer blue by day, the navy of the other scenes at night.
const LOOKS: Record<Time, Look> = {
  day: {
    sky: ['#4a6b96', '#5274a0', '#5b7ea9', '#6488b2', '#6d91ba', '#779bc2'],
    grass: '#3a6a3e',
    rock: '#66708e',
    snow: '#e6eef5',
    meadow: '#33603a',
    blade: '#4f8a4a',
    path: '#c9b48a',
    pine: '#1f5c3a',
  },
  // Alpenglow: the rock and snow turn pink.
  evening: {
    sky: ['#1f2442', '#28294a', '#332e50', '#3e3352', '#4a3852', '#553d50'],
    grass: '#30573a',
    rock: '#8a6078',
    snow: '#f2c3b0',
    meadow: '#2b5232',
    blade: '#3f7442',
    path: '#a8946e',
    pine: '#1c4a30',
  },
  night: {
    sky: ['#1b2138', '#20283f', '#262f4a', '#29324e', '#2c3653', '#303a58'],
    grass: '#1f3a26',
    rock: '#46506c',
    snow: '#7c86a4',
    meadow: '#1a3020',
    blade: '#2a4a2e',
    path: '#5e5a4e',
    pine: '#132a1c',
  },
}

const STAR = '#fff4c2'
const SUN = '#ffd36b'
const CLOUD = '#d6deea'
const GOLD = '#e3b23c'
// The summit cross at night, as on the desktop.
const GOLD_NIGHT = '#8a7a50'
const ROOF = '#a33a3a'
const WALL = '#7a4a2a'
const DOOR = '#3a2212'
const GLASS = '#2a2f3e'
const WARM = '#ffd36b'
const GERANIUM = '#d7263d'
const FLAG_RED = '#d7263d'
const FLAG_WHITE = '#f4f4f4'
const POLE = '#c8ccd4'
const FLOWERS = ['#e6eef5', '#e3b23c', '#c45ab3', '#9fd8ef'] as const

// Peaks on the left: centre (share of the width), rows below the top, rows lost per column.
// Gentle slopes, so the peaks overlap into one range.
const PEAKS = [
  { at: 0.04, drop: 1.6, slope: 0.45 },
  { at: 0.1, drop: 1, slope: 0.5 },
  { at: 0.16, drop: 0.5, slope: 0.45 },
  { at: 0.26, drop: 0, slope: 0.45 },
  { at: 0.32, drop: 0.9, slope: 0.45 },
  { at: 0.39, drop: 1.6, slope: 0.4 },
] as const
const SUMMIT = 3

// Quarter-cell blocks by which quarters are filled: top-left, top-right, bottom-left, bottom-right.
// The two diagonal ones never occur on a ridge line; they fall back to a half block.
const QUARTERS = [' ', '▗', '▖', '▄', '▝', '▐', '▄', '▟', '▘', '▄', '▌', '▙', '▀', '▜', '▛', '█'] as const

export const band: Band = input => {
  const { columns, maxRows, tick, step, fill: full, local } = input

  if (columns < 24) {
    return null
  }

  const time = timeOf(local)
  const look = LOOKS[time]
  const total = Math.min(Math.max(maxRows, 2), 8)
  // Rows: open sky on top, mountain rows, the meadow at the bottom.
  const skyRows = total >= 7 ? 2 : total >= 4 ? 1 : 0
  const high = total - 1 - skyRows
  const above = total - 1
  // Row index (top = 0) of mountain level j (0 = just above the meadow).
  const rowOf = (j: number): number => above - 1 - j

  const hutW = columns >= 90 ? 10 : 8
  const hutX = Math.round(columns * 0.5 - hutW / 2)
  const flat = high >= 3 ? Math.floor(high * 0.5) : 0
  const flatFrom = hutX - 2
  const flatTo = hutX + hutW + 3

  // Ground at x: height in rows above the meadow, and the top of the peak
  // that forms it (-1 on the alm, where no snow lies).
  const groundAt = (x: number): { h: number; top: number } => {
    if (x >= flatFrom && x <= flatTo) {
      return { h: flat, top: -1 }
    }
    // The flat falls away slowly to the right (the trail climbs there) and faster to the left;
    // a low alm ridge joins the peaks.
    let h = flat - (x > flatTo ? (x - flatTo) * 0.12 : (flatFrom - x) * 0.3)
    let top = -1

    if (x < flatFrom && high >= 3) {
      h = Math.max(h, high * 0.3 + Math.sin(x * 0.35) * 0.2)
    }
    // Wider bands spread the peaks apart: flatter slopes keep them one range.
    const wide = Math.min(1, 80 / columns)
    for (const peak of PEAKS) {
      const c = Math.round(columns * peak.at) + 0.5
      const peakTop = Math.min(high, Math.max(0.9, high - peak.drop * (high / 5)))
      const v = peakTop - Math.abs(x - c) * peak.slope * wide

      if (v > h) {
        h = v
        top = peakTop
      }
    }

    return { h: Math.max(0, Math.min(high, h)), top }
  }
  // The band asks for quarter cells again and again: keep each answer for this redraw.
  const known: ({ h: number; top: number } | undefined)[] = []
  const ground = (x: number): { h: number; top: number } => {
    const k = x * 4

    return Number.isInteger(k) && k >= 0 ? (known[k] ??= groundAt(x)) : groundAt(x)
  }
  const height = (x: number): number => ground(x).h

  // Sky colour per row, lightest at the horizon.
  const bgOf = (r: number): string => look.sky[Math.max(0, 5 - (above - 1 - r))] as string
  // What covers level j at column x: snow on the upper part of each peak, 'cap' where the
  // snow line runs through the cell (snow on top, rock below), grass low down, rock between.
  const kindAt = (x: number, j: number): 'snow' | 'cap' | 'grass' | 'rock' => {
    const { top } = ground(x + 0.5)
    // Summer: only small caps, about the top fifth of each peak; with one mountain row, the upper half of it.
    const line = top - (high <= 1 ? 0.5 : Math.max(0.6, top * 0.2))

    if (top > 0 && j >= line) {
      return 'snow'
    }
    if (top > 0 && j + 1 > line + 0.25) {
      return 'cap'
    }

    // The alm is all grass; the peaks rise from it as rock.
    return high >= 3 && (top < 0 || j + 0.5 < high * 0.45) ? 'grass' : 'rock'
  }
  const toneAt = (x: number, j: number): string => {
    const kind = kindAt(x, j)

    return kind === 'snow' ? look.snow : kind === 'grass' ? look.grass : look.rock
  }

  const rows: Cell[][] = Array.from({ length: above }, (_, r) => fill(columns, { ch: ' ', bg: bgOf(r) }))
  const meadow = fill(columns, { ch: ' ', bg: look.meadow })

  // Stars at night, the same each redraw; a few twinkle. Only above the hut, not among the pines.
  if (time === 'night') {
    rows.forEach((cells, r) => {
      if (r >= rowOf(flat)) {
        return
      }
      for (let x = 0; x < columns; x += 1) {
        const h = hash(r * 977 + x + 3)

        if (h % 13 === 0) {
          cells[x] = { ch: h % 4 === 0 ? '✧' : h % 3 === 0 ? '·' : '⋆', color: STAR, bg: bgOf(r), dim: (h + step) % 7 !== 0 }
        }
      }
    })
  }

  // Sun or moon and drifting clouds, top right.
  const top = rows[0] as Cell[]
  const sunX = Math.round(columns * 0.84)
  if (time === 'night') {
    putWide(top, sunX, '🌙', { bg: bgOf(0) })
  } else {
    put(top, sunX, { ch: '●', color: time === 'day' ? SUN : '#ffb46b', bg: bgOf(0), bold: true })
    // Clouds only with open sky, so they never cross the pines or the sign.
    if (time === 'day' && skyRows >= 1) {
      const clouds = columns >= 100 ? 2 : 1
      for (let i = 0; i < clouds; i += 1) {
        const r = skyRows >= 2 ? i % 2 : 0
        const length = 4 + (hash(i + 11) % 4)
        // Clouds drift right over the valley, clear of the peaks.
        const from = flatTo + 4
        const span = Math.max(1, columns - from)
        const x = from + ((Math.floor(step / 3) + Math.floor((span * i) / clouds) + (hash(i) % 9)) % span)
        const cells = rows[r] as Cell[]

        for (let k = 0; k < length; k += 1) {
          if (cells[x + k]?.ch === ' ') {
            put(cells, x + k, { ch: k === 0 || k === length - 1 ? '▄' : '█', color: CLOUD, bg: bgOf(r) })
          }
        }
      }
    }
  }

  // An eagle circles above the peaks when there is open sky.
  if (skyRows >= 1 && time === 'day') {
    const r = skyRows - 1
    const ex = Math.round(columns * 0.2) + Math.round(Math.sin(tick / 6) * Math.min(8, columns / 10))

    put(rows[r] as Cell[], ex, { ch: tick % 4 < 2 ? 'v' : '⌄', color: '#141a2c', bg: bgOf(r) })
  }

  // The mountains, drawn in quarter cells so the slopes run smoothly.
  for (let j = 0; j < high; j += 1) {
    const r = rowOf(j)
    const cells = rows[r] as Cell[]

    for (let x = 0; x < columns; x += 1) {
      const left = height(x + 0.25) - j
      const right = height(x + 0.75) - j
      const bits = (left >= 0.75 ? 8 : 0) + (right >= 0.75 ? 4 : 0) + (left >= 0.25 ? 2 : 0) + (right >= 0.25 ? 1 : 0)
      if (bits === 0) {
        continue
      }
      const kind = kindAt(x, j)
      const tone = toneAt(x, j)

      if (bits === 15) {
        const h = hash(x * 31 + j * 7 + 5)

        // Snow over rock where the snow line crosses; grass with a few pines and blades on the alm.
        cells[x] =
          kind === 'cap'
            ? { ch: '▀', color: look.snow, bg: look.rock }
            : kind === 'grass' && h % 11 === 0
              ? { ch: '▲', color: look.pine, bg: tone }
              : kind === 'grass' && h % 9 === 0
                ? { ch: '·', color: look.blade, bg: tone }
                : { ch: ' ', bg: tone }
      } else {
        cells[x] = { ch: QUARTERS[bits] as string, color: tone, bg: cells[x]?.bg ?? bgOf(r) }
      }
    }
  }

  // The summit cross above the highest peak (on it when there is no sky row).
  const summitX = Math.round(columns * (PEAKS[SUMMIT] as { at: number }).at)
  const crossRow = rowOf(high)
  const crossColor = time === 'night' ? GOLD_NIGHT : GOLD
  if (crossRow >= 0) {
    put(rows[crossRow] as Cell[], summitX, { ch: '┼', color: crossColor, bg: bgOf(crossRow), bold: true })
  } else {
    put(rows[rowOf(high - 1)] as Cell[], summitX, { ch: '┼', color: crossColor, bg: look.rock, bold: true })
  }

  // The hut on its flat: roof and wall, or one row with the roof as half cells.
  const lit = time !== 'day'
  const wallCells = (roofOnTop: boolean): Cell[] =>
    Array.from({ length: hutW }, (_, k) => {
      const door = k === Math.floor(hutW / 2)
      const glass = k === 1 || k === 2 || k === hutW - 2 || k === hutW - 3
      const bg = door ? DOOR : glass ? (lit ? WARM : GLASS) : WALL

      if (roofOnTop) {
        return { ch: '▀', color: ROOF, bg }
      }

      // Windows have a box of red geraniums below them.
      return glass ? { ch: '▄', color: GERANIUM, bg } : { ch: door && hutW >= 10 ? '▖' : ' ', color: GOLD, bg }
    })
  const wallRow = rowOf(flat)
  const wall = rows[wallRow] as Cell[]
  const roofRow = wallRow - 1
  if (roofRow >= 0) {
    const roof = rows[roofRow] as Cell[]
    const bg = bgOf(roofRow)

    put(roof, hutX - 1, { ch: '▟', color: ROOF, bg })
    for (let k = 0; k < hutW; k += 1) {
      put(roof, hutX + k, { ch: ' ', bg: ROOF })
    }
    put(roof, hutX + hutW, { ch: '▙', color: ROOF, bg })
    put(wall, hutX - 1, { ch: ' ', bg: wall[hutX - 2]?.bg ?? bgOf(wallRow) })
    wallCells(false).forEach((cell, k) => put(wall, hutX + k, cell))
    // Smoke from the stove in the evening and at night.
    if (lit && roofRow >= 1) {
      const sr = roofRow - 1
      put(rows[sr] as Cell[], hutX + 2 + (step % 2), { ch: step % 3 === 0 ? '○' : '∘', color: '#c7d0d8', bg: bgOf(sr), dim: true })
    }
  } else {
    put(wall, hutX - 1, { ch: '▗', color: ROOF, bg: bgOf(wallRow) })
    wallCells(true).forEach((cell, k) => put(wall, hutX + k, cell))
    put(wall, hutX + hutW, { ch: '▖', color: ROOF, bg: bgOf(wallRow) })
  }

  // The flag on its pole, right of the hut; it flutters a little.
  const poleX = hutX + hutW + 2
  const flagRow = Math.max(0, wallRow - 2)
  for (let r = flagRow + 1; r <= wallRow; r += 1) {
    put(rows[r] as Cell[], poleX, { ch: '│', color: POLE, bg: (rows[r] as Cell[])[poleX]?.bg ?? bgOf(r) })
  }
  const flutter = tick % 6 < 3
  const flagCells = rows[flagRow] as Cell[]
  if (flagRow === wallRow) {
    put(flagCells, poleX, { ch: '━', color: FLAG_WHITE, bg: FLAG_RED })
  } else {
    put(flagCells, poleX, { ch: '│', color: POLE, bg: bgOf(flagRow) })
    put(flagCells, poleX + 1, { ch: '━', color: FLAG_WHITE, bg: FLAG_RED })
    put(flagCells, poleX + 2, flutter ? { ch: '━', color: FLAG_WHITE, bg: FLAG_RED } : { ch: '▀', color: FLAG_RED, bg: bgOf(flagRow) })
  }

  // The trail: along the meadow from the right edge, then up the slope to the hut.
  // Each point is [x, mountain level], level -1 being the meadow row.
  const trail: [number, number][] = []
  for (let x = columns - 1; x > flatTo; x -= 1) {
    // On the highest full cell of the slope, or the meadow.
    trail.push([x, Math.floor(height(x + 0.5) - 0.75)])
  }
  for (let x = flatTo; x >= hutX + hutW + 1; x -= 1) {
    trail.push([x, flat - 1])
  }
  const cellAt = (j: number): Cell[] => (j < 0 ? meadow : (rows[rowOf(j)] as Cell[]))
  trail.forEach(([x, j], i) => {
    const next = trail[i + 1]
    const climbs = next !== undefined && next[1] > j
    const cells = cellAt(j)

    put(cells, x, { ch: climbs ? '╲' : '─', color: look.path, bg: j < 0 ? look.meadow : toneAt(x, j) })
  })

  // Pines in the valley behind the trail, and a yellow trail sign where it starts.
  const valley = rows[rowOf(0)] as Cell[]
  for (let x = flatTo + 6; x < columns - 1; x += 1) {
    const h = hash(x * 5 + 77)

    if (h % 6 === 0 && valley[x]?.ch === ' ' && valley[x + 1]?.ch === ' ') {
      put(valley, x, { ch: '▲', color: look.pine, bg: valley[x]?.bg })
      if (h % 4 === 0) {
        put(valley, x + 1, { ch: '▲', color: look.pine, bg: valley[x]?.bg })
      }
    }
  }
  const signX = columns - 6
  const sign = time === 'night' ? '#8a6a24' : GOLD
  put(valley, signX, { ch: '<', color: DOOR, bg: sign, bold: true })
  put(valley, signX + 1, { ch: '─', color: DOOR, bg: sign })
  // The post stands on the trail: '┴' keeps the trail line whole.
  put(meadow, signX, { ch: meadow[signX]?.ch === '─' ? '┴' : '│', color: WALL, bg: look.meadow })

  // Flowers in the meadow, left of the trail.
  for (let x = 0; x < columns; x += 1) {
    const h = hash(x * 13 + 401)

    if (meadow[x]?.ch === ' ' && h % 5 === 0) {
      meadow[x] = h % 3 === 0 ? { ch: '∗', color: FLOWERS[h % 4] as string, bg: look.meadow, dim: time === 'night' } : { ch: '·', color: look.blade, bg: look.meadow }
    }
  }

  // Cows below the peaks; they graze a step left or right now and then. Bells ring except at night.
  const cows = columns >= 110 ? 4 : columns >= 60 ? 3 : 2
  const cowSpan = Math.max(6, Math.round(columns * 0.4))
  for (let i = 0; i < cows; i += 1) {
    const wander = time === 'night' ? 0 : [0, 1, 2, 1][Math.floor((step + i * 5) / 8) % 4] as number
    const x = 1 + Math.floor(((i + 0.3) * cowSpan) / cows) + wander

    putWide(meadow, x, '🐄', { bg: look.meadow })
    const r = rowOf(0)
    const cells = rows[r] as Cell[]
    // A note only on plain sky or grass, never over a peak's edge.
    if (time !== 'night' && (tick + i * 5) % 10 < 3 && cells[x + 1]?.ch === ' ' && cells[x + 1]?.bg !== look.rock && cells[x + 1]?.bg !== look.snow) {
      put(cells, x + 1, { ch: (tick + i) % 2 === 0 ? '♪' : '♫', color: GOLD, bg: cells[x + 1]?.bg ?? bgOf(r) })
    }
  }

  // Hikers walk up the trail, one cell every two redraws, spread out along it.
  const hikers = hikerCount(full, time)
  const length = trail.length
  for (let i = 0; i < hikers && length > 4; i += 1) {
    const at = (Math.floor(tick / 2) + Math.floor((i * length) / hikers)) % (length - 2)
    const [x, j] = trail[at] as [number, number]
    const cells = cellAt(j)

    putWide(cells, x - 1, '🚶', { bg: j < 0 ? look.meadow : toneAt(x, j) })
  }

  const out: BandRow[] = rows.map((cells, r) => ({ key: `alp${r}`, cells }))
  out.push({ key: 'meadow', cells: meadow })

  // With room for one row only, the meadow with cows and hikers.
  return out.slice(-Math.min(Math.max(maxRows, 1), out.length))
}
