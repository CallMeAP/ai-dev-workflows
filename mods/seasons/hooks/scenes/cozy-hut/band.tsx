import { fill, hash, put, putWide } from '../cells'
import type { Band, BandRow, Cell } from '../types'

// Calm winter: a mountain hut in the evening, smoke from the chimney,
// warm windows, stars and a little falling snow. More context, more snow.

// Night sky, top to horizon.
const SKY = ['#1b2138', '#20283f', '#262f4a', '#29324e', '#2c3653', '#303a58'] as const
const STAR = '#fff4c2'
const SNOW = '#e6eef5'
// Snow lit by the windows and the lantern.
const SNOW_WARM = '#f3e3bd'
const PATH = '#aab4c0'
const ROOF = '#a33a3a'
const WALL = '#7a4a2a'
const LOG = '#5e3a20'
const DOOR = '#3a2212'
const GOLD = '#e3b23c'
const CHIMNEY = '#8d96a6'
const SMOKE = '#c7d0d8'
const PINE = '#2e8b57'
const PINE_TIP = '#3fa06a'
const FAR_PINE = '#1f5c3a'
const RIDGE = '#3a4560'
const WOOD_END = '#c08a52'
const WOOD_BG = '#5a3a1f'
// The window light: flickers a little with the fire inside.
const WARM = ['#ffd36b', '#ffc85a', '#ffdb80'] as const
const WINDOW_DARK = '#3a2a1a'

const MOON = '🌙'
// Smoke puffs by height above the chimney: small near it, bigger higher up.
const PUFF = ['·', '∘', '∘', '○', '○'] as const

// The hut, one string per row. Legend:
// / \ roof edges, S roof under snow, R roof, C chimney, W log wall,
// w window, L lantern, D door, K door knob, space = nothing.
const SMALL = ['/SSSSSSSSSCCSS\\', ' WwwWWLDDWWwwW '] as const
const BIG = [
  '  /SSSSSSSSSSSCCS\\  ',
  '/RRRRRRRRRRRRRRRRRR\\',
  ' WWwwWWWLDDWWWWwwWW ',
  ' WWwwWWWWDKWWWWwwWW ',
] as const
// One row only: just the log wall.
const WALLS = [SMALL[1]] as const

const mod = (n: number, m: number): number => ((n % m) + m) % m

// The background colour a new glyph should sit on at x.
const under = (cells: Cell[], x: number, fallback: string): string => {
  const cell = cells[x]

  return cell === undefined ? fallback : cell.ch === '█' ? (cell.color ?? fallback) : (cell.bg ?? fallback)
}

export const band: Band = input => {
  const { columns, maxRows, tick, step, fill: full, local } = input

  if (columns < 24) {
    return null
  }

  const total = Math.min(maxRows, 9)
  const ground = total >= 3 ? 1 : 0
  const hut = total >= 6 ? BIG : total >= 2 ? SMALL : WALLS
  const sky = total - ground - hut.length
  const above = sky + hut.length
  const width = hut[0].length
  const hutX = Math.max(1, Math.min(columns - width - 1, Math.round(columns * 0.62 - width / 2)))
  const hutTop = sky
  const bottom = above - 1
  const late = local !== null && local.hour < 6

  // Sky colour per row above the ground, lighter towards the horizon.
  const bgOf = (r: number): string => SKY[above <= 1 ? 5 : Math.round((r * 5) / (above - 1))] as string
  const rows: Cell[][] = Array.from({ length: above }, (_, r) => fill(columns, { ch: ' ', bg: bgOf(r) }))

  // Far mountains sit on this row, just above the tall pines.
  const ridgeRow = bottom - 2
  // Stars, the same each redraw; a few twinkle each step. Only above the mountains.
  rows.forEach((cells, r) => {
    if (r >= (ridgeRow >= 1 ? ridgeRow : bottom - 1)) {
      return
    }
    for (let x = 0; x < columns; x += 1) {
      const h = hash(hash(r + 5) + x)

      if (h % 17 === 0) {
        const ch = h % 5 === 0 ? '✧' : h % 3 === 0 ? '·' : '⋆'

        cells[x] = { ch, color: STAR, bg: bgOf(r), dim: (h + step) % 7 !== 0, star: true }
      }
    }
  })

  // The moon, top left, when there is open sky.
  if (sky >= 1) {
    putWide(rows[0] as Cell[], Math.max(1, Math.round(columns * 0.12)), MOON, { bg: bgOf(0) })
  }

  // Pines and the hut take this span.
  const hutFrom = hutX - 2
  const hutTo = hutX + width + 2

  // Far mountains: low peaks, left out behind the hut.
  if (ridgeRow >= 1) {
    const peaks = Math.ceil(columns / 9)
    const height = (x: number): number => {
      let best = 0
      for (let p = 0; p < peaks; p += 1) {
        const h = hash(p * 41 + 3)
        const c = ((p + (h % 100) / 100) * columns) / peaks
        best = Math.max(best, 0.8 + (h % 7) / 14 - Math.abs(x - c) / 1.6)
      }

      return best
    }
    const cells = rows[ridgeRow] as Cell[]
    const high = (x: number): boolean => (x < hutFrom || x > hutTo) && x < columns && height(x) >= 0.3

    // Each run of high cells becomes whole peaks (◢◣); a lone cell is left out.
    let x = 0
    while (x < columns) {
      if (high(x) && high(x + 1)) {
        cells[x] = { ch: '◢', color: RIDGE, bg: bgOf(ridgeRow) }
        cells[x + 1] = { ch: '◣', color: RIDGE, bg: bgOf(ridgeRow) }
        x += 2
      } else {
        x += 1
      }
    }
  }

  // Pines left and right of the hut; some are two rows tall.
  for (let x = 1 + (hash(columns) % 3); x < columns - 1; x += 3 + (hash(x * 7 + 1) % 6)) {
    if (x + 1 >= hutFrom && x <= hutTo) {
      continue
    }
    const h = hash(x * 19 + 11)
    const tall = h % 3 !== 0 && bottom >= 1
    const low = rows[bottom] as Cell[]

    put(low, x, { ch: '◢', color: tall ? PINE : FAR_PINE, bg: bgOf(bottom) })
    put(low, x + 1, { ch: '◣', color: tall ? PINE : FAR_PINE, bg: bgOf(bottom) })
    if (tall) {
      const up = rows[bottom - 1] as Cell[]
      put(up, x, { ch: '◢', color: PINE_TIP, bg: bgOf(bottom - 1) })
      put(up, x + 1, { ch: '◣', color: PINE_TIP, bg: bgOf(bottom - 1) })
    }
  }

  // The hut.
  const windows: number[] = []
  hut.forEach((line, i) => {
    const r = hutTop + i
    const cells = rows[r] as Cell[]
    const bg = bgOf(r)
    const look: Record<string, Cell> = {
      '/': { ch: '◢', color: ROOF, bg },
      '\\': { ch: '◣', color: ROOF, bg },
      S: { ch: '▀', color: SNOW, bg: ROOF },
      R: { ch: '█', color: ROOF },
      C: { ch: '█', color: CHIMNEY },
      W: { ch: '─', color: LOG, bg: WALL },
      L: { ch: '¡', color: GOLD, bg: WALL, bold: true },
      D: { ch: ' ', bg: DOOR },
      K: { ch: '·', color: GOLD, bg: DOOR },
    }

    Array.from(line).forEach((ch, j) => {
      const x = hutX + j
      if (ch === 'w') {
        // Late at night only the right window still glows, a little dimmer.
        // One colour per window, so it flickers as a whole.
        const right = j > width / 2
        const lit = !late || right
        const color = lit ? (WARM[hash(step * 7 + (right ? 1 : 0)) % 3] as string) : WINDOW_DARK

        put(cells, x, { ch: '█', color, dim: late && lit })
        if (i === hut.length - 1) {
          windows.push(x)
        }
      } else if (look[ch] !== undefined) {
        put(cells, x, look[ch] as Cell)
      }
    })
  })

  // The chimney stack rises into the sky row above the big hut.
  const chimneyAt = hut[0].indexOf('C')
  const chimneyX = hutX + chimneyAt
  if (hut === BIG) {
    put(rows[hutTop - 1] as Cell[], chimneyX, { ch: '▄', color: CHIMNEY, bg: bgOf(hutTop - 1) })
    put(rows[hutTop - 1] as Cell[], chimneyX + 1, { ch: '▄', color: CHIMNEY, bg: bgOf(hutTop - 1) })
  }

  // Firewood stacked by the left wall.
  const low = rows[bottom] as Cell[]
  put(low, hutX - 2, { ch: '●', color: WOOD_END, bg: WOOD_BG })
  put(low, hutX - 1, { ch: '●', color: WOOD_END, bg: WOOD_BG })

  // Snow drifts against the hut and the trees: deeper as the context fills.
  for (let x = 0; x < columns; x += 1) {
    const cell = low[x] as Cell
    if (cell.ch === ' ' && cell.bg === bgOf(bottom) && hash(x * 31 + 5) % 100 < 8 + full * 0.6) {
      low[x] = { ch: '▄', color: SNOW, bg: cell.bg }
    }
  }

  // Smoke from the chimney, drifting right as it rises.
  const smokeFrom = hut === BIG ? hutTop - 1 : hutTop
  const rise = Math.floor(tick / 2)
  if (smokeFrom >= 1) {
    for (let k = 1; k <= Math.min(smokeFrom, 5); k += 1) {
      const r = smokeFrom - k
      const cells = rows[r] as Cell[]
      const x = chimneyX + Math.floor(k * 1.5) + (mod(rise + k, 3) === 0 ? 1 : 0)
      const ch = PUFF[k - 1] as string

      put(cells, x, { ch, color: SMOKE, bg: under(cells, x, bgOf(r)), dim: k >= 3 })
      if (k >= 2 && mod(rise + k, 2) === 0) {
        put(cells, x + 1, { ch: '~', color: SMOKE, bg: under(cells, x + 1, bgOf(r)), dim: true })
      }
    }
  } else if (smokeFrom === 0 && hut === BIG) {
    // The chimney cap is on the top row: the smoke drifts out right after it.
    const cells = rows[0] as Cell[]
    const x = chimneyX + 2 + mod(rise, 2)
    put(cells, x, { ch: '∘', color: SMOKE, bg: bgOf(0) })
    put(cells, x + 1, { ch: rise % 2 === 0 ? '~' : '○', color: SMOKE, bg: bgOf(0), dim: true })
  } else if (chimneyAt >= 0) {
    // No sky above the roof: the smoke drifts out beside it.
    const cells = rows[hutTop] as Cell[]
    for (let k = 0; k < 3; k += 1) {
      const x = hutX + width + 1 + k + mod(rise, 2)
      put(cells, x, { ch: PUFF[k * 2] as string, color: SMOKE, bg: bgOf(hutTop), dim: k >= 1 })
    }
  }

  // Falling snow on open sky; heavier as the context fills.
  const flakes = Math.round(columns * above * (0.003 + full * 0.00025))
  for (let k = 0; k < flakes; k += 1) {
    const h = hash(k * 3 + 1)
    const x = mod((h % columns) + Math.floor((tick + (h % 8)) / 6), columns)
    const r = mod((h >>> 8) % above + Math.floor((tick + (h % 5)) / 2), above)
    const cells = rows[r] as Cell[]
    const cell = cells[x] as Cell

    if (cell.ch === ' ' && cell.bg === bgOf(r)) {
      cells[x] = k % 5 === 0 ? { ch: '❅', color: SNOW, bg: cell.bg, dim: true } : { ch: '·', color: SNOW, bg: cell.bg }
    }
  }

  const result: BandRow[] = rows.map((cells, r) => ({ key: `hut${r}`, cells }))

  // The snow in front: a trodden path from the door, footprints, warm light under the windows.
  if (ground === 1) {
    const cells = fill(columns, { ch: ' ', bg: SNOW })
    windows.forEach(x => {
      for (let d = -1; d <= 1; d += 1) {
        put(cells, x + d, { ch: ' ', bg: late && x < hutX + width / 2 ? SNOW : SNOW_WARM })
      }
    })
    const door = hutX + (hut[hut.length - 1] ?? '').indexOf('D')
    put(cells, door, { ch: '░', color: PATH, bg: SNOW_WARM })
    put(cells, door + 1, { ch: '░', color: PATH, bg: SNOW_WARM })
    // Footprints from the door: pairs at a steady spacing.
    for (let x = door + 3; x < columns; x += 5) {
      put(cells, x, { ch: '·', color: PATH, bg: cells[x]?.bg })
      put(cells, x + 2, { ch: '·', color: PATH, bg: cells[x + 2]?.bg })
    }
    result.push({ key: 'snow', cells })
  }

  return result
}
