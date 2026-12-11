import { fill, hash, put, putWide } from '../cells'
import type { Band, Cell, LocalTime } from '../types'

// Late spring: a blooming meadow on a warm afternoon, bees around a straw
// hive, butterflies, far hills. At night the bees are home and fireflies glow.

// Afternoon sky (a little bluer than the night navy), top to horizon.
const DAY_SKY = ['#1f2a48', '#243152', '#29375a', '#2e3d61', '#334367', '#38496d'] as const
const NIGHT_SKY = ['#1b2138', '#20283f', '#262f4a', '#29324e', '#2c3653', '#303a58'] as const
// The horizon row takes on the warm light.
const DAY_HAZE = '#4a4767'
const EVENING_HAZE = '#54485e'
const SUN = '#ffd36b'
const MOON = '#e6eef5'
const STAR = '#fff4c2'
const CLOUD = '#56607e'
const HILL = '#4f7f52'
// Meadow rows, top to bottom.
const GRASS = ['#2f5d34', '#2a5430', '#254b2b'] as const
const NIGHT_GRASS = ['#1f3a26', '#1c3523', '#193020'] as const
const BLADE = '#4f9a4a'
const NIGHT_BLADE = '#30573a'
const HIVE = '#c8913a'
const NIGHT_HIVE = '#7a6038'
const RING = '#8a5d22'
const DOOR = '#3a2212'
const FIREFLY = '#f5e663'
// Small flowers: poppy, daisy, buttercup, clover, cornflower.
const PETALS = ['#d7263d', '#e6eef5', '#e3b23c', '#c45ab3', '#6fa8dc', '#e88bb5'] as const
const SMALL = ['✶', '∗', '•', '✶'] as const
const BLOOMS = ['🌼', '🌸', '🌻', '🌷', '🌼'] as const

// More rows only make the sky taller; past this it is enough.
const MAX_ROWS = 8

type Time = 'day' | 'evening' | 'night'

// Night 21:00-04:59, evening 18:00-20:59, else (and without a clock) afternoon.
export const timeOf = (local: LocalTime | null): Time => {
  if (local === null) {
    return 'day'
  }
  if (local.hour >= 21 || local.hour < 5) {
    return 'night'
  }

  return local.hour >= 18 ? 'evening' : 'day'
}

export const band: Band = input => {
  const { columns: w, tick, step, local } = input

  if (w < 24) {
    return null
  }

  const time = timeOf(local)
  const night = time === 'night'
  const rows = Math.min(input.maxRows, MAX_ROWS)
  const meadow = rows <= 3 ? 1 : rows <= 5 ? 2 : 3
  const skyRows = rows - meadow
  const palette = night ? NIGHT_SKY : DAY_SKY
  const sky = (r: number): string => {
    if (r === skyRows - 1 && skyRows > 1 && !night) {
      return time === 'evening' ? EVENING_HAZE : DAY_HAZE
    }

    return palette[Math.round((r * (palette.length - 1)) / Math.max(1, skyRows - 1))] as string
  }
  const grass = (m: number): string => ((night ? NIGHT_GRASS : GRASS)[meadow === 1 ? 0 : Math.min(2, m)] as string)

  const grid: Cell[][] = []

  for (let r = 0; r < rows; r += 1) {
    grid.push(fill(w, { ch: ' ', bg: r < skyRows ? sky(r) : grass(r - skyRows) }))
  }

  const at = (r: number, x: number, cell: Cell): void => {
    const row = grid[r]

    if (row !== undefined) {
      put(row, x, cell)
    }
  }
  const bgAt = (r: number, x: number): string | undefined => grid[r]?.[x]?.bg

  // Far rolling hills along the horizon: a taller block where the wave is higher.
  const ridge = ['▁', '▂', '▃', '▄', '▅'] as const

  if (skyRows >= 2) {
    const r = skyRows - 1

    for (let x = 0; x < w; x += 1) {
      const v = Math.sin(x * 0.11) + 0.6 * Math.sin(x * 0.31 + 2)
      const k = Math.max(0, Math.min(4, Math.floor(((v + 1.6) / 3.2) * 5)))

      at(r, x, { ch: ridge[k] as string, color: night ? NIGHT_GRASS[2] : HILL, bg: sky(r) })
    }
  }

  // Stars at night; slow clouds by day.
  if (night) {
    for (let r = 0; r < Math.max(1, skyRows - 1); r += 1) {
      for (let x = 0; x < w; x += 1) {
        const h = hash(x * 41 + r * 1009)

        if (h % 23 === 0) {
          at(r, x, { ch: (h >>> 5) % 3 === 0 ? '⋆' : '·', color: STAR, dim: (h + step) % 7 === 0, bg: sky(r) })
        }
      }
    }
  } else if (skyRows >= 2) {
    for (let i = 0; i < Math.max(1, Math.floor(w / 60)); i += 1) {
      const span = w + 12
      const x = ((hash(i * 17 + 3) % span) + Math.floor(step / 3)) % span - 6
      const r = i % Math.max(1, skyRows - 1)

      ;['▗', '▄', '█', '█', '▄', '▖'].forEach((ch, k) => at(r, x + k, { ch, color: CLOUD, bg: sky(r) }))
    }
  }

  // The sun (or the moon) high on the right.
  const sunX = Math.round(w * 0.84)
  const glow = night ? MOON : SUN

  at(0, sunX, { ch: '●', color: glow, bold: true, bg: sky(0) })

  // The meadow: grass blades that sway in a slow wave, and flowers. More flowers
  // are open the fuller the context gets.
  const sway = ['│', '╱', '│', '╲'] as const
  const open = 35 + 0.65 * Math.min(100, Math.max(0, input.fill))

  for (let m = 0; m < meadow; m += 1) {
    const r = skyRows + m
    let x = 0

    while (x < w) {
      const h = hash(x * 7 + m * 977 + 5)
      const bg = grass(m)

      if (h % 7 === 0) {
        const bloom = h % 100 < open
        const kind = (h >>> 8) % BLOOMS.length

        if (bloom && !night && x + 1 < w && (m > 0 || meadow === 1)) {
          putWide(grid[r] as Cell[], x, BLOOMS[kind] as string, { bg })
          x += 2
          continue
        }
        at(r, x, { ch: SMALL[(h >>> 4) % SMALL.length] as string, color: PETALS[(h >>> 12) % PETALS.length], dim: night || !bloom, bg })
      } else if (h % 4 === 0) {
        at(r, x, { ch: sway[(((Math.floor((x - step) / 5) % 4) + 4) % 4)] as string, color: night ? NIGHT_BLADE : BLADE, bg })
      }
      x += 1
    }
  }

  // The straw hive (a skep) on the left, standing in the grass.
  const hiveX = Math.max(1, Math.round(w * 0.07))
  const hiveCells = new Set<string>()
  const hiveCell = (r: number, x: number, cell: Cell): void => {
    at(r, x, cell)
    hiveCells.add(`${r},${x}`)
  }

  const straw = night ? NIGHT_HIVE : HIVE

  if (rows >= 4) {
    const top = rows - 2

    // A dome on top, the rings and the door below.
    ;['▗', '▆', '█', '▆', '▖'].forEach((ch, k) => hiveCell(top, hiveX + k, { ch, color: straw, bg: bgAt(top, hiveX + k) }))
    ;['─', '─', '●', '─', '─'].forEach((ch, k) => hiveCell(rows - 1, hiveX + k, { ch, color: k === 2 ? DOOR : RING, bg: straw }))
  } else {
    const r = rows - 1

    hiveCell(r, hiveX, { ch: '▐', color: straw, bg: bgAt(r, hiveX) })
    ;['─', '●', '─'].forEach((ch, k) => hiveCell(r, hiveX + 1 + k, { ch, color: k === 1 ? DOOR : RING, bg: straw }))
    hiveCell(r, hiveX + 4, { ch: '▌', color: straw, bg: bgAt(r, hiveX + 4) })
  }

  // A wide glyph flying over the scene, keeping the colour behind it and
  // never over the hive.
  const fly = (r: number, x: number, ch: string): void => {
    const row = grid[r]

    if (row === undefined || x < 0 || x + 1 >= w || hiveCells.has(`${r},${x}`) || hiveCells.has(`${r},${x + 1}`)) {
      return
    }
    putWide(row, x, ch, { bg: bgAt(r, x) })
  }
  const clampRow = (v: number): number => Math.max(0, Math.min(rows - 1, Math.round(v)))
  // A height that swings from `low` rows above the meadow down to the bottom row.
  const swing = (low: number, a: number): number => skyRows - low + (meadow - 1 + low) * 0.5 * (1 + Math.sin(a))

  if (night) {
    // Fireflies blink low over the grass.
    const count = Math.max(3, Math.floor(w / 9))

    for (let i = 0; i < count; i += 1) {
      const h = hash(i * 131 + 7)

      if ((h + tick + i) % 6 < 3) {
        const x = ((h % w) + Math.floor(step / 2) * ((i % 2) * 2 - 1) + w * 4) % w
        const r = Math.max(0, rows - 1 - ((h >>> 9) % meadow))

        if (!hiveCells.has(`${r},${x}`)) {
          at(r, x, { ch: '·', color: FIREFLY, bold: true, bg: bgAt(r, x) })
        }
      }
    }
  } else {
    // Bees forage around a flower each; every third one flies to and from the hive.
    const bees = Math.max(2, Math.round(w / (time === 'evening' ? 40 : 20)))
    const home = hiveX + 2

    for (let i = 0; i < bees; i += 1) {
      const h = hash(i * 97 + 11)
      // Bees stay over the meadow, at most one row above it.
      const y = swing(1, tick * 0.17 + i * 2.3)

      if (i % 3 === 2) {
        // Back and forth between the hive and a far flower.
        const far = home + 8 + (h % Math.max(1, w - home - 12))
        const span = 2 * (far - home)
        const t = (tick + (h >>> 10)) % span
        const x = home + (t < far - home ? t : span - t)

        fly(clampRow(y), x - 1, '🐝')
      } else {
        const cx = ((h % w) + Math.floor(step / 2) * (i % 2 === 0 ? 1 : -1) + w * 8) % w
        const x = cx + Math.round(5 * Math.sin(tick * 0.23 + i * 1.7))

        fly(clampRow(y), x, '🐝')
      }
    }

    // Butterflies drift slowly across, up and down.
    const flies = w >= 100 ? 2 : 1

    for (let i = 0; i < flies; i += 1) {
      const span = w + 4
      const x = ((hash(i * 59 + 1) % span) + Math.floor(tick / 2)) % span - 2
      const y = swing(2, tick * 0.11 + i * 3)

      fly(clampRow(y), x, '🦋')
    }
  }

  return grid.map((cells, r) => ({ key: `meadow-${r}`, cells }))
}
