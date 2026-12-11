import { hash, put, putText, putWide } from '../cells'
import type { Band, BandRow, Cell } from '../types'

// Osterfeuer: a big bonfire on a field at night. Flames flicker, sparks rise
// and drift with the wind, people stand round the fire in its warm light.
// The fuller the context, the further the fire has burnt down.

// Night sky, top to horizon.
const SKY = ['#1b2138', '#20283f', '#262f4a', '#29324e', '#2c3653', '#303a58'] as const
const FIELD = ['#1f291c', '#1a2318'] as const
const GRASS = '#3b5a33'
const GLOW = '#6a3a22'
const STAR = '#8a93b5'
const GOLD = '#e3b23c'
const WOODS = '#151b22'
const PERSON = '#120c0a'
const LOG = '#6b3f1f'
const CHARCOAL = '#2a160c'
// Flame colours from the hot core out to the tips.
const CORE = '#ffe08a'
const FLAME = ['#ffb347', '#ff8c1a', '#ff5a1f'] as const
const EMBER = '#ff8c1a'

const hex = (c: string): number[] => [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16))
// Colour a moved towards colour b by t (0 to 1).
const mix = (a: string, b: string, t: number): string => {
  const [x, y] = [hex(a), hex(b)]

  return `#${x.map((v, i) => Math.round(v + ((y[i] ?? v) - v) * t).toString(16).padStart(2, '0')).join('')}`
}

// A background lit by the fire, in 24 steps; the same colours come back
// every redraw, so they are kept.
const tints = new Map<string, string>()
const tint = (base: string, glow: number): string => {
  const level = Math.round(glow * 24)

  if (level <= 0) {
    return base
  }
  const key = `${base}${level}`
  const known = tints.get(key)

  if (known !== undefined) {
    return known
  }
  const color = mix(base, GLOW, level / 24)
  tints.set(key, color)

  return color
}

// How tall the flames stand: 1 with a fresh fire, down to 0.55 when the context is full.
export const flameScale = (full: number): number => 1 - Math.min(100, Math.max(0, full)) * 0.0045

export const band: Band = ({ columns, maxRows, tick, step, fill: full }) => {
  if (columns < 24) {
    return null
  }
  const rows = Math.min(maxRows, 10)
  // Ground rows at the bottom, sky above; the fire stands on the first ground row.
  const ground = rows >= 5 ? 2 : 1
  const hz = rows - ground
  // Keep at least one sky row free above the flames for the sparks.
  const flameRows = hz >= 2 ? Math.max(1, Math.min(hz - 1, Math.ceil(hz * 0.55))) : 1
  const width = Math.max(6, Math.min(20, flameRows * 3 + 3, Math.floor(columns / 3)))
  const cx = Math.round(columns * 0.5)
  const half = width / 2
  // The warm light round the fire, a little stronger every other 3 s.
  const reach = width * 1.7
  const glowAt = (y: number, x: number): number => {
    const d = Math.hypot((x - cx) / reach, ((hz - y) * 2.2) / reach)

    return Math.max(0, 1 - d) * (step % 2 === 0 ? 0.62 : 0.55)
  }
  const baseBg = (y: number): string =>
    y >= hz ? FIELD[Math.min(y - hz, 1)] ?? FIELD[0] : SKY[hz <= 1 ? 3 : Math.round((y * (SKY.length - 1)) / (hz - 1))] ?? SKY[0]
  // Each cell's background, worked out once per redraw.
  const bgs = Array.from({ length: rows }, (_, y) => Array.from({ length: columns }, (_, x) => tint(baseBg(y), glowAt(y, x))))
  const bgAt = (y: number, x: number): string => bgs[y]?.[x] ?? SKY[0]
  const grid: Cell[][] = bgs.map(row => row.map(bg => ({ ch: ' ', bg })))
  const at = (y: number, x: number, ch: string, color: string, look: Omit<Cell, 'ch' | 'color' | 'bg'> = {}): void => {
    const row = grid[y]

    if (row !== undefined && x >= 0 && x < columns) {
      put(row, x, { ch, color, bg: bgAt(y, x), ...look })
    }
  }

  // Stars, away from the fire's light; some twinkle slowly.
  for (let y = 0; y < Math.max(1, hz - 1); y += 1) {
    for (let x = 0; x < columns; x += 1) {
      const h = hash(x * 31 + y * 977 + 5)

      if (h % 19 === 0 && glowAt(y, x) < 0.15) {
        at(y, x, hash(h + step) % 5 === 0 ? '˙' : h % 7 === 0 ? '⋆' : '·', STAR, { dim: h % 3 !== 0, star: true })
      }
    }
  }

  // The Easter moon, high on the left; the sky layer swaps in the real phase.
  if (hz >= 2) {
    putWide(grid[0] ?? [], Math.floor(columns * 0.12), '🌕', { bg: grid[0]?.[Math.floor(columns * 0.12)]?.bg })
  }

  // Where the people stand round the fire, left and right.
  const spots = (side: number): number[] => {
    const xs: number[] = []
    let x = side < 0 ? Math.floor(cx - half) - 3 : Math.ceil(cx + half) + 3
    const most = Math.max(2, Math.min(5, Math.floor(columns / 30)))

    for (let n = 0; n < most && x >= 1 && x <= columns - 2; n += 1) {
      xs.push(x)
      x += side * (2 + (hash((n * 2 + (side < 0 ? 0 : 1)) * 29 + 1) % 3))
    }

    return xs
  }
  const left = hz >= 1 ? spots(-1) : []
  const right = hz >= 1 ? spots(1) : []
  const taken = new Set([...left, ...right])

  // Far woods along the horizon, and a small church on the left with a lit window.
  // Both keep clear of the fire's light and of the people.
  if (hz >= 3) {
    for (let x = 0; x < columns; x += 1) {
      if (hash(Math.floor(x / 3) * 41 + 7) % 3 !== 0 && glowAt(hz - 1, x) <= 0.3 && !taken.has(x)) {
        at(hz - 1, x, '▄', WOODS)
      }
    }
    const church = Math.floor(columns * 0.22)

    if (Math.min(...left, columns) - (church + 3) >= 3) {
      at(hz - 2, church, '┼', WOODS, { bold: true })
      putText(grid[hz - 1] ?? [], church + 1, '▄▄▄', { color: WOODS, bg: bgAt(hz - 1, church + 1) })
      put(grid[hz - 1] ?? [], church, { ch: '▖', color: '#ffd36b', bg: WOODS, dim: true })
    }
  }

  // The flames, in half cells: each column has its own height that flickers
  // with the tick, hottest at the bottom and in the middle.
  const top = flameRows * 2 * flameScale(full)
  // The flames lean a little to the right, with the wind.
  const lean = half * 0.15
  const flame = new Set<number>()

  for (let x = Math.ceil(cx - half); x <= Math.floor(cx + half); x += 1) {
    const dx = Math.abs(x - cx - lean) / half
    const wave = Math.sin(tick * 0.9 + x * 0.7) * 0.15 + ((hash(x * 7 + tick * 131) % 24) - 12) / 100
    // A few columns shoot up a tall tongue now and then.
    const tongue = (hash(x * 13 + Math.floor(tick / 2) * 17) % 4) * 0.7 + (hash(x * 37 + Math.floor(tick / 3) * 5) % 6 === 0 ? 1.5 : 0)
    // The top drawn row only holds tips, so no column is cut flat.
    const h = Math.min(flameRows * 2 - 1, Math.max(dx < 0.85 ? 1 : 0, top * (1 - Math.pow(Math.min(dx, 1), 1.2)) * (0.85 + wave) + (dx < 0.85 ? tongue : 0)))
    const colorAt = (k: number): string | null => {
      if (k >= h) {
        return null
      }
      const up = k / h

      return up < 0.45 * (1 - dx / 0.35) ? CORE : up < 0.4 ? FLAME[0] : up < 0.8 ? FLAME[1] : FLAME[2]
    }

    for (let r = 0; r < flameRows; r += 1) {
      const y = hz - 1 - r
      const low = colorAt(r * 2)
      const high = colorAt(r * 2 + 1)

      if (low !== null) {
        flame.add(y * 1000 + x)
        const row = grid[y]

        if (row !== undefined) {
          put(row, x, { ch: '▄', color: low, bg: high ?? bgAt(y, x) })
        }
      }
    }
  }

  // Sparks: they leave the flame tips, rise a row per tick and drift right with the wind.
  const start = Math.max(0, hz - flameRows)
  const count = Math.max(5, Math.floor(width * 0.7)) + (rows >= 6 ? 3 : 0)

  for (let s = 0; s < count; s += 1) {
    // Each spark fades out at its own height.
    const life = start + 1 - (hash(s * 11 + 5) % Math.max(1, Math.ceil((start + 1) / 2)))
    const cycle = life + 1 + (hash(s * 5 + 3) % 4)
    const t0 = tick + (hash(s * 13 + 1) % cycle)
    const round = Math.floor(t0 / cycle)
    const age = t0 % cycle

    if (age >= life) {
      continue
    }
    const seed = hash(s * 7 + round * 31)
    const drift = 0.4 + (seed % 4) * 0.25
    const x = Math.round(cx + ((seed >>> 8) % width) * 0.6 - half * 0.6 + age * drift)
    const y = start - age

    if (y >= 0 && y < hz && !flame.has(y * 1000 + x)) {
      const old = age / life
      const [ch, color] = old < 0.25 ? ['∗', CORE] : old < 0.5 ? ['•', FLAME[0]] : old < 0.75 ? ['·', FLAME[1]] : ['˙', FLAME[2]]

      at(y, x, ch, color, { bold: old < 0.25, dim: old >= 0.75 })
    }
  }

  // The pile of wood under the fire, with embers that glow on and off.
  // A fire burnt further down shows more embers.
  const embers = 3 + Math.round(full / 20)

  for (let x = Math.floor(cx - half) - 1; x <= Math.ceil(cx + half) + 1; x += 1) {
    const row = grid[hz]

    if (row !== undefined && x >= 0 && x < columns) {
      const hot = hash(x * 17 + step * 5) % 20 < embers

      put(row, x, hot ? { ch: '•', color: EMBER, bg: CHARCOAL } : { ch: x % 2 === 0 ? '╱' : '╲', color: LOG, bg: CHARCOAL, bold: true })
    }
  }

  // Grass on the field, lit warm near the fire.
  for (let y = hz; y < rows; y += 1) {
    for (let x = 0; x < columns; x += 1) {
      if (grid[y]?.[x]?.ch === ' ' && hash(x * 59 + y * 211) % 6 === 0) {
        at(y, x, hash(x + y) % 2 === 0 ? ',' : '"', mix(GRASS, '#c98a4a', glowAt(y, x)), { dim: true })
      }
    }
  }

  // People round the fire, dark against its light. In a tall band they are
  // three rows high and some are children; now and then someone waves.
  const tall = rows >= 6
  const people = (side: number, xs: number[]): void => {
    xs.forEach((x, n) => {
      const id = n * 2 + (side < 0 ? 0 : 1)
      const child = tall && hash(id * 19 + 3) % 4 === 0
      const head = child || !tall ? hz - 1 : hz - 2

      at(head, x, '●', PERSON)
      for (let y = head + 1; y <= hz; y += 1) {
        at(y, x, '█', PERSON)
      }
      if (hash(id * 23 + Math.floor(step / 2)) % 9 === 0) {
        at(head, x - side, side < 0 ? '╱' : '╲', PERSON, { bold: true })
      }
    })
  }

  people(-1, left)
  people(1, right)

  // A quiet greeting at the top right, when there is room.
  if (hz >= 3 && columns >= 60) {
    const text = 'Frohe Ostern'

    putText(grid[0] ?? [], columns - text.length - 3, text, { color: GOLD, bg: bgAt(0, columns - 4) })
  }

  return grid.map((cells, y): BandRow => ({ key: `osterfeuer-${y}`, cells }))
}

