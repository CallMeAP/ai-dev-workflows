import { hash, put, putText, putWide } from '../cells'
import type { Band, Cell, LocalTime } from '../types'

// Weinlese: the grape harvest in golden autumn light. Pickers in straw hats
// work along the vine rows with their baskets, a tractor pulls a trailer of
// grapes along the track, and a little board offers Sturm by the glass.
// Starlings fly over the hills. At night the harvest rests under the moon.

// Golden afternoon sky, top to horizon: dusky blue down to warm amber.
const GOLD_SKY = ['#1f2442', '#2a2747', '#3a2d4c', '#4e354b', '#633f47', '#7a4b40'] as const
// Early afternoon (before 16:00): deep blue with a little warm haze at the horizon.
const DAY_SKY = ['#1d2646', '#212c4c', '#263352', '#2e3a56', '#3a4258', '#4e4a52'] as const
const NIGHT_SKY = ['#1b2138', '#20283f', '#262f4a', '#29324e', '#2c3653', '#303a58'] as const
const STAR = '#fff4c2'
const SUN = '#ffd36b'
// Warm air around the sun.
const SUN_GLOW = '#8a5a3e'
const HILL = { gold: '#5a4636', night: '#232a2a' }
const FAR_VINES = { gold: '#6e5a3e', night: '#2a3029' }
// The leafy vine rows, near to far (each row a shade darker), and at night.
const VINE = { gold: ['#4b5622', '#434d20', '#3b431e'], night: ['#232b1c', '#20271a', '#1d2318'] } as const
// Autumn leaf colours on the vines: gold, rust, yellow green.
const LEAF = ['#c9a23a', '#b0502a', '#8a9a3a'] as const
const POST = '#4a2c14'
// The dry track along the bottom.
const TRACK = { gold: '#4a3b26', night: '#2a2419' }
const RUT = '#6a5638'
const BOARD = '#5a3a1a'
const WOOD = '#7a4a2a'
// At night: the board in lamp light, the warm air around it, and the trailer in the dark.
const BOARD_LIT = '#7a5024'
const LAMP_AIR = '#4a3220'
const WOOD_NIGHT = '#43291a'
const GRAPE = '#7a3a8a'
// Light enough to show against the dusky sky.
const BIRD = '#c99a7a'

// More rows only make the vineyard deeper; past this it is enough.
const MAX_ROWS = 8

export type Light = 'gold' | 'night'

// Night from 20:00 to 5:59; any other time, and no clock, is golden light.
export const lightOf = (local: LocalTime | null): Light => (local !== null && (local.hour >= 20 || local.hour < 6) ? 'night' : 'gold')

// How many of the trailer's 6 cells hold grapes: more as the context fills.
export const loadOf = (fill: number): number => 1 + Math.round((Math.max(0, Math.min(100, fill)) / 100) * 5)

export const band: Band = input => {
  const { columns: w, tick, step, local } = input

  if (w < 24) {
    return null
  }

  const light = lightOf(local)
  const night = light === 'night'
  const rows = Math.min(input.maxRows, MAX_ROWS)
  const lane = rows - 1
  const vineCount = rows <= 2 ? 0 : rows <= 4 ? 1 : rows <= 6 ? 2 : 3
  const skyCount = rows - 1 - vineCount
  // The hills sit on the lowest sky row.
  const hillRow = skyCount - 1
  const high = local !== null && local.hour < 16
  const palette = night ? NIGHT_SKY : high ? DAY_SKY : GOLD_SKY
  const sky = (r: number): string =>
    palette[r >= hillRow ? palette.length - 1 : Math.round((r * (palette.length - 2)) / Math.max(1, hillRow))] as string
  const vineBg = (r: number): string => (night ? VINE.night : VINE.gold)[Math.min(2, lane - 1 - r)] as string
  const track = night ? TRACK.night : TRACK.gold
  const bgOf = (r: number): string => (r === lane ? track : r >= skyCount ? vineBg(r) : sky(r))

  const grid: Cell[][] = Array.from({ length: rows }, (_, r) => Array.from({ length: w }, (__, x) => ({ ch: ' ', bg: bgOf(r) })))
  const at = (r: number, x: number, cell: Omit<Cell, 'bg'> & { bg?: string }): void => {
    const row = grid[r]

    if (row !== undefined) {
      put(row, x, { bg: row[x]?.bg ?? bgOf(r), ...cell })
    }
  }
  const wide = (r: number, x: number, ch: string, bg?: string): void => {
    // A wide glyph takes the look of the cell under it.
    const row = grid[r]

    if (row !== undefined) {
      putWide(row, x, ch, { bg: bg ?? row[x]?.bg ?? bgOf(r) })
    }
  }
  // A bird may cross open sky only, not the hills.
  const open = (r: number, x: number): boolean => grid[r]?.[x]?.ch === ' ' && (palette as readonly string[]).includes(grid[r]?.[x]?.bg ?? '')

  // Stars at night, high in the sky.
  if (night) {
    for (let r = 0; r < hillRow || (r === 0 && hillRow === 0); r += 1) {
      for (let x = 0; x < w; x += 1) {
        const h = hash(r * 977 + x * 37 + 11)

        if (h % 17 === 0) {
          at(r, x, { ch: h % 3 === 0 ? '⋆' : '·', color: STAR, dim: (h + step) % 5 !== 0 })
        }
      }
    }
  }

  // The sun, low over the hills (higher before 16:00); or the moon at night.
  const sunRow = night || high || hillRow === 0 ? 0 : hillRow - 1
  const sunX = w - 12

  // Rolling hills on the lowest sky row: full hill, or a hill top (▄).
  const hill = night ? HILL.night : HILL.gold
  const hillRowCells = grid[hillRow]

  if (hillRowCells !== undefined) {
    for (let x = 0; x < w; x += 1) {
      const height = Math.sin(x * 0.11 + 1) + 0.6 * Math.sin(x * 0.047 + 2)
      // Keep the sun clear only when it sits in the hill row itself.
      const sunGap = !night && sunRow === hillRow && x >= sunX - 2 && x <= sunX + 2

      if (height > 0.35 && !sunGap) {
        // Far vine rows on the hill, as fine stripes.
        hillRowCells[x] = x % 3 === 0 ? { ch: '░', color: night ? FAR_VINES.night : FAR_VINES.gold, bg: hill } : { ch: ' ', bg: hill }
      } else if (height > -0.25) {
        hillRowCells[x] = { ch: '▄', color: hill, bg: sky(hillRow) }
      }
    }
  }

  if (night) {
    wide(0, sunX, '🌙', sky(0))
  } else {
    // A low sun warms the air around it, breathing slowly.
    // In the hill row itself (short bands) no glow box: the sky stays.
    const glow = (high && hillRow > 0) || sunRow === hillRow ? sky(sunRow) : step % 6 < 3 ? SUN_GLOW : '#7e5240'

    at(sunRow, sunX - 1, { ch: ' ', bg: glow })
    at(sunRow, sunX + 1, { ch: ' ', bg: glow })
    at(sunRow, sunX, { ch: '●', color: SUN, bold: true, bg: glow })
  }

  // A small flock of starlings flies right to left by day.
  if (!night) {
    const flyRows = Math.max(1, hillRow)
    const span = w + 30
    const pos = Math.floor(tick / 2)
    const x0 = w - 1 - (pos % span)
    const r0 = Math.floor(pos / span) % flyRows
    const flock: [number, number][] = [[0, 0], [2, 0], [3, 1], [5, 0], [6, 1], [8, 0], [4, -1]]

    flock.forEach(([dx, dr], i) => {
      const r = Math.min(flyRows - 1, Math.max(0, r0 + dr))
      const x = x0 + dx

      if (open(r, x)) {
        at(r, x, { ch: (tick + i) % 3 === 0 ? '~' : 'v', color: BIRD, bold: true })
      }
    })
  }

  // The vine rows: leaves, a few light leaf specks, posts and grapes.
  for (let r = skyCount; r < lane; r += 1) {
    for (let x = 0; x < w; x += 1) {
      const h = hash(r * 499 + x * 53 + 7)

      if (x % 14 === 4) {
        at(r, x, { ch: '│', color: POST })
      } else if (h % 7 === 0) {
        // A few leaf specks, most of them dim.
        at(r, x, { ch: h % 2 === 0 ? '▒' : '░', color: LEAF[(h >>> 5) % 3], dim: night || h % 3 !== 0 })
      }
    }
  }
  // Grape bunches, kept off the posts.
  for (let r = skyCount; r < lane; r += 1) {
    const gap = r === skyCount && vineCount > 1 ? 12 : 10

    for (let x = (r * 3) % gap; x < w - 1; x += gap) {
      const h = hash(r * 131 + x * 17 + 3)
      const gx = x + (h % 2)

      if (h % 5 !== 0 && grid[r]?.[gx]?.ch !== '│' && grid[r]?.[gx + 1]?.ch !== '│') {
        wide(r, gx, '🍇')
      }
    }
  }

  // Wheel ruts on the track, drawn first so pickers and baskets stand on them.
  for (let x = 0; x < w; x += 1) {
    if (hash(x * 29 + 3) % 5 === 0) {
      at(lane, x, { ch: '·', color: RUT })
    }
  }

  // Pickers in straw hats with their baskets, in the nearest vine row (or on
  // the track when there is no vine row). They move slowly to and fro.
  const pickRow = vineCount > 0 ? lane - 1 : lane
  // Night places: a basket, the parked tractor and trailer (9 cells), a basket; none overlap.
  const basketA = Math.max(10, Math.round(w * 0.25))
  const parkX = Math.max(basketA + 3, Math.round(w * 0.45))
  const basketB = Math.min(w - 2, Math.max(parkX + 10, Math.round(w * 0.8)))

  if (!night) {
    const t = Math.floor(step / 5) % 8
    const off = t < 4 ? t : 8 - t

    for (const [i, at0] of [0.3, 0.62, 0.86].entries()) {
      // Keep clear of the Sturm board; show a picker always or never, so none blinks.
      const rest = Math.max(15, Math.round(w * at0))
      const x = rest + (i % 2 === 0 ? off : -off)

      if (rest + 4 + 5 < w) {
        wide(pickRow, x, '👒')
        wide(pickRow, x + 2, '🧺')
      }
    }
  } else {
    // At night the full baskets wait by the posts.
    wide(pickRow, basketA, '🧺')
    wide(pickRow, basketB, '🧺')
  }

  // The track: the Sturm board and glass at the left.
  putText(grid[lane] as Cell[], 1, 'Sturm', { color: SUN, bg: night ? BOARD_LIT : BOARD, bold: true })
  if (night) {
    // A lamp lights the board: warm air around it and the glass.
    at(lane, 0, { ch: ' ', bg: LAMP_AIR })
    at(lane, 6, { ch: ' ', bg: LAMP_AIR })
    wide(lane, 7, '🥂', LAMP_AIR)
  } else {
    wide(lane, 7, '🥂')
    wide(lane, 10, '🍇')
  }

  // The tractor pulls its trailer of grapes along the track, right to left;
  // it is parked at night. The load grows as the context fills.
  const trainLen = 9
  const span = w + trainLen + 4
  const tx = night ? parkX : w - (Math.floor(tick / 3) % span)
  const load = loadOf(input.fill)

  wide(lane, tx, '🚜', track)
  const wood = night ? WOOD_NIGHT : WOOD

  at(lane, tx + 2, { ch: '─', color: wood, bg: track })
  for (let k = 0; k < 6; k += 1) {
    at(lane, tx + 3 + k, k < load ? { ch: '●', color: GRAPE, bold: !night, bg: wood } : { ch: ' ', bg: wood })
  }

  return grid.map((cells, r) => ({ key: `weinlese${r}`, cells }))
}
