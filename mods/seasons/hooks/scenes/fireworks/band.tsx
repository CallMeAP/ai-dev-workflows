import { fill, hash, put, putText, putWide } from '../cells'
import type { Band, BandRow, Cell, LocalTime } from '../types'

// New Year fireworks: rockets rise over the Vienna skyline and burst in
// colour; the new year stands in gold above the city. Smoke over the
// roofs grows thicker the fuller the context gets.

// Night sky, top to horizon.
const SKY = ['#1b2138', '#20283f', '#262f4a', '#29324e', '#2c3653', '#303a58'] as const
const GOLD = '#e3b23c'
const STARLIGHT = '#fff4c2'
const STAR = '#8a93b5'
const SMOKE = '#4a5270'
// The city: dark houses, warm windows, the river below.
const CITY = '#141a2e'
const WINDOW = '#ffd36b'
const RIVER = '#1a2236'
const WAVE = '#3b4a6b'
const ROCKET = '#ffd36b'
const TRAIL = '#8a6a3a'
// Burst colours.
export const SPARKS = ['#ff4d5e', '#4fd1a0', '#e3b23c', '#9fd8ef', '#e07ad0', '#ff8c1a', '#fff4c2'] as const
// Burst styles: the glyph of the outer ring and of the inner glitter.
const STYLES = [
  ['∗', '·'],
  ['✧', '˙'],
  ['•', '·'],
] as const

// Ticks a rocket climbs before it bursts, and frames of the burst.
const RISE = 3
const BURST = 6

// The year that starts: the next one in December, this one in January.
export const yearOf = (local: LocalTime | null): number | null =>
  local === null ? null : local.month === 12 ? local.year + 1 : local.year

// Midnight hour on New Year's Eve and the first hour of the year: more rockets.
export const isMidnight = (local: LocalTime | null): boolean =>
  local !== null && ((local.month === 12 && local.day === 31 && local.hour === 23) || (local.month === 1 && local.day === 1 && local.hour === 0))

// Small 3x5 digits, one string per pixel row.
const DIGITS: Record<string, readonly string[]> = {
  '0': ['###', '#.#', '#.#', '#.#', '###'],
  '1': ['.#.', '##.', '.#.', '.#.', '###'],
  '2': ['###', '..#', '###', '#..', '###'],
  '3': ['###', '..#', '.##', '..#', '###'],
  '4': ['#.#', '#.#', '###', '..#', '..#'],
  '5': ['###', '#..', '###', '..#', '###'],
  '6': ['###', '#..', '###', '#.#', '###'],
  '7': ['###', '..#', '.#.', '.#.', '.#.'],
  '8': ['###', '#.#', '###', '#.#', '###'],
  '9': ['###', '#.#', '###', '..#', '###'],
}

type Burst = { x: number; y: number; frame: number; color: string; style: number }

export const band: Band = ({ columns, maxRows, tick, step, fill: full, local }) => {
  if (columns < 24) {
    return null
  }
  const rows = Math.min(maxRows, 10)
  const river = rows >= 6 ? 1 : 0
  const city = rows >= 4 ? 2 : rows >= 2 ? 1 : 0
  const sky = rows - city - river
  const skyBg = (y: number): string => SKY[sky <= 1 ? 2 : Math.round((y * (SKY.length - 1)) / (sky - 1))] ?? SKY[0]
  const grid: Cell[][] = Array.from({ length: sky }, (_, y) => fill(columns, { ch: ' ', bg: skyBg(y) }))
  const at = (y: number, x: number, ch: string, color: string, look: Omit<Cell, 'ch' | 'color' | 'bg'> = {}): void => {
    const row = grid[y]

    if (row !== undefined) {
      put(row, x, { ch, color, bg: skyBg(y), ...look })
    }
  }
  // Where the big year goes, when there is room for it.
  const year = yearOf(local)
  const big = year !== null && sky >= 5 && columns >= 50
  const digits = String(year)
  const width = digits.length * 4 - 1
  const left = Math.floor((columns - width) / 2)
  const top = 1
  // Whether a cell lies in the clear patch of sky round the big year.
  const inPatch = (y: number, x: number): boolean => big && y <= top + 3 && x >= left - 2 && x < left + width + 2

  // Faint stars that twinkle slowly.
  for (let y = 0; y < sky; y += 1) {
    for (let x = 0; x < columns; x += 1) {
      const h = hash(x * 31 + y * 977)

      if (h % 23 === 0) {
        at(y, x, hash(h + step) % 5 === 0 ? '˙' : '·', STAR, { dim: true, star: true })
      }
    }
  }

  // Smoke drifting in short clouds just over the roofs, thicker with a fuller context.
  for (let y = Math.max(0, sky - 2); y < sky; y += 1) {
    const chance = y === sky - 1 ? full * 0.4 : full * 0.2

    for (let x = 0; x < columns; x += 1) {
      const cloud = Math.floor((x + Math.floor(step / 3)) / 4)

      if (hash(cloud * 13 + y * 7919) % 100 < chance) {
        at(y, x, '░', SMOKE)
      }
    }
  }

  // Rockets: each slot fires again and again, at its own pace.
  const slots = Math.max(2, Math.floor(columns / (isMidnight(local) ? 6 : 10)))
  const lane = columns / slots
  const bursts: Burst[] = []

  for (let s = 0; s < slots; s += 1) {
    const cycle = 10 + (hash(s * 3 + 1) % 6)
    const t = tick + (hash(s * 7 + 5) % cycle)
    const round = Math.floor(t / cycle)
    const f = t % cycle
    const seed = hash(s * 1013 + round * 7919)
    const x = Math.floor(s * lane + (seed % Math.max(1, Math.floor(lane))))
    const y = sky <= 1 ? 0 : seed % Math.max(1, Math.ceil(sky / 2))

    if (f < RISE && sky >= 2) {
      // The rocket climbs from the roofs to where it bursts.
      const head = sky - 1 - Math.round(((f + 1) * (sky - 1 - y)) / (RISE + 1))

      at(head, x, '•', ROCKET)
      at(head + 1, x, '│', TRAIL, { dim: true })
    } else if (f >= RISE && f < RISE + BURST) {
      bursts.push({
        x,
        y,
        frame: f - RISE,
        color: SPARKS[(seed >>> 8) % SPARKS.length] ?? GOLD,
        style: (seed >>> 16) % STYLES.length,
      })
    }
  }

  // Bursts: a bright core, then a ring that grows, fades and falls.
  for (const b of bursts) {
    const [ring, glitter] = STYLES[b.style] ?? STYLES[0]
    // A low sky gets smaller rings with fewer points, so they stay clean.
    const small = sky <= 2
    const angles = small ? 8 : 12
    const points = (radius: number, ch: string, look: Omit<Cell, 'ch' | 'color' | 'bg'>, drop = 0): void => {
      const r = small ? Math.min(radius, 2) : radius

      for (let a = 0; a < angles; a += 1) {
        const angle = (a * 2 * Math.PI) / angles

        at(b.y + drop + Math.round(Math.sin(angle) * r), b.x + Math.round(Math.cos(angle) * r * 2), ch, b.color, look)
      }
    }

    if (b.frame === 0) {
      at(b.y, b.x, '✶', STARLIGHT, { bold: true })
    } else if (b.frame === 1) {
      points(1, ring, { bold: true })
      at(b.y, b.x, '✶', b.color, { bold: true })
    } else if (b.frame === 2) {
      points(1, glitter, {})
      points(2, ring, { bold: true })
    } else if (b.frame === 3) {
      points(2, glitter, { dim: true })
      points(3, ring, {})
    } else if (b.frame === 4) {
      points(3, glitter, {})
    } else {
      points(3, glitter, { dim: true }, 1)
    }
  }

  // The year in gold: big sparkle digits when there is room, a line of text otherwise.
  const shine = step % 2 === 0 ? GOLD : STARLIGHT

  if (big) {
    // A clear patch of sky round the digits, so they stay readable.
    for (let y = top - 1; y <= top + 3; y += 1) {
      const row = grid[y]

      for (let x = left - 2; x < left + width + 2; x += 1) {
        if (row !== undefined) {
          put(row, x, { ch: ' ', bg: skyBg(y) })
        }
      }
    }
    Array.from(digits).forEach((digit, i) => {
      const pixels = DIGITS[digit] ?? DIGITS['0'] ?? []

      for (let r = 0; r < 3; r += 1) {
        for (let c = 0; c < 3; c += 1) {
          const upper = pixels[r * 2]?.[c] === '#'
          const lower = pixels[r * 2 + 1]?.[c] === '#'
          const ch = upper && lower ? '█' : upper ? '▀' : lower ? '▄' : ' '

          at(top + r, left + i * 4 + c, ch, shine, { bold: true })
        }
      }
    })
    label(grid[top + 3], columns, 'Prosit Neujahr', shine, skyBg(top + 3))
  } else if (sky >= 1) {
    label(grid[0], columns, year === null ? 'Prosit Neujahr' : `Prosit ${year}`, shine, skyBg(0))
  }

  // The skyline: houses with lit windows and the Stephansdom, whose needle
  // rises two rows over the roofs.
  const spire = Math.floor(columns * 0.7)
  const heights = skyline(columns, city, spire)

  if (sky >= 3 && city > 0) {
    at(sky - 1, spire, '┃', CITY, { bold: true })
    at(sky - 2, spire, '▲', CITY, { bold: true })
  }
  const cityRows: BandRow[] = Array.from({ length: city }, (_, j) => {
    const level = city - 1 - j
    const bg = SKY[SKY.length - 1] ?? SKY[0]
    const cells = Array.from({ length: columns }, (_, x): Cell => {
      const h = heights[x] ?? 0

      if (h >= 2 * level + 2) {
        const lit = hash(x * 53 + j * 11 + Math.floor(step / 20) * 3) % 4 === 0

        return lit ? { ch: '▘', color: WINDOW, bg: CITY } : { ch: ' ', bg: CITY }
      }

      return h === 2 * level + 1 ? { ch: '▄', color: CITY, bg } : { ch: ' ', bg }
    })

    return { key: `fireworks-city-${j}`, cells }
  })

  // The Danube mirrors the bursts above it.
  const riverRows: BandRow[] = []

  if (river > 0) {
    const cells = Array.from({ length: columns }, (_, x): Cell => ({
      ch: hash(x * 17 + step) % 3 === 0 ? '≈' : '~',
      color: WAVE,
      bg: RIVER,
      dim: true,
    }))

    // Bursts hidden behind the big year are not mirrored.
    for (const b of bursts.filter(b => !inPatch(b.y, b.x))) {
      for (let x = b.x - 3; x <= b.x + 3; x += 1) {
        if (x >= 0 && x < columns) {
          cells[x] = { ch: '~', color: b.color, bg: RIVER, dim: b.frame >= 3 }
        }
      }
    }
    riverRows.push({ key: 'fireworks-river', cells })
  }

  return [...grid.map((cells, y) => ({ key: `fireworks-sky-${y}`, cells })), ...cityRows, ...riverRows]
}

// A short line of gold text with a sparkle at each end, centred.
const label = (row: Cell[] | undefined, columns: number, text: string, color: string, bg: string): void => {
  if (row === undefined) {
    return
  }
  const inner = ` ${text} `
  const width = inner.length + 4
  const left = Math.max(0, Math.floor((columns - width) / 2))

  if (width <= columns) {
    putWide(row, left, '✨', { bg })
    putText(row, left + 2, inner, { color, bg, bold: true })
    putWide(row, left + 2 + inner.length, '✨', { bg })
  } else {
    putText(row, left, text.slice(0, columns), { color, bg, bold: true })
  }
}

// Building heights in half cells per column, the same for the same width.
const skyline = (columns: number, rows: number, spire: number): number[] => {
  const top = rows * 2
  const heights: number[] = []
  let x = 0
  let n = 0

  while (x < columns) {
    const wide = 3 + (hash(n * 97 + 3) % 5)
    const tall = 1 + (hash(n * 61 + 9) % top)

    for (let i = 0; i < wide && x < columns; i += 1, x += 1) {
      heights.push(tall)
    }
    n += 1
  }
  // The Stephansdom: two columns of full height.
  heights[spire] = top
  heights[spire + 1] = top

  return heights
}
