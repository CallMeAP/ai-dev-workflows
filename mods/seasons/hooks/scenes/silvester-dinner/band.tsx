// Silvester dinner: a table with fondue, raclette and Sekt, wax pouring,
// a window with fireworks and "Dinner for One" on the TV.
import { fill, hash, put, putAll, putText, putWide } from '../cells'
import type { Band, BandRow, Cell, LocalTime } from '../types'

const WALL = '#2b2236'
const STRIPE = '#3a2e47'
const CLOTH = '#6b1f2e'
const WOOD = '#4a2c14'
const FRAME = '#4a2c14'
const TV = '#15151b'
const SCREEN = '#3d434b'
const FILM = '#d8dde2'
const GOLD = '#e3b23c'
const LAMP = '#ffd36b'
const SNOW = '#e6eef5'
const STAR = '#fff4c2'
const NIGHT = ['#1b2138', '#20283f', '#262f4a', '#29324e', '#2c3653', '#303a58']
const DAY = ['#7f97b3', '#8ea5bf', '#9db2c9', '#aabdd2', '#b6c7da', '#c1d0e0']
const SPARKS = ['#d7263d', '#2e8b57', '#e3b23c', '#9fd8ef', '#c45ab3', '#ff8c1a']
const CONFETTI = ['#e3b23c', '#d7263d', '#9fd8ef', '#c45ab3', '#4fd1a0']

// Lines from the sketch, one every 12 s.
const LINES = [
  'Dinner for One',
  'The same procedure as last year, Miss Sophie?',
  'The same procedure as every year, James!',
  'Cheerio, Miss Sophie!',
  'Skol!',
  'Same procedure!',
  'Cheerio!',
  'I will do my very best.',
]

// Wax pouring: the spoon and the bowl of water stand together and take two places.
const POUR = '🥄🥣'

// What sits on the table, left to right.
const TABLE = ['🍾', '🥂', POUR, '🧀', '🥔', '🫕', '🥂', '🐷', '🍀']
const ROWS_MAX = 7

export const isDay = (local: LocalTime | null): boolean => local !== null && local.hour >= 8 && local.hour < 16

// Fireworks in the window: evening and night only.
export const isFireworks = (local: LocalTime | null): boolean => local === null || local.hour >= 18 || local.hour < 4

// "Prosit 2027": the coming year in December, this year in January.
export const banner = (local: LocalTime | null): string =>
  local === null ? 'Prosit Neujahr' : `Prosit ${local.month === 12 ? local.year + 1 : local.year}`

const pad = (n: number): string => String(n).padStart(2, '0')

export const band: Band = input => {
  const { columns, maxRows, tick, step, fill: full, local } = input

  if (columns < 24) {
    return null
  }

  const h = Math.max(1, Math.min(maxRows, ROWS_MAX))
  const cloth = h >= 2 ? h - 1 : -1
  const table = h >= 2 ? h - 2 : 0
  const top = h >= 4 ? 0 : -1
  const rows: Cell[][] = Array.from({ length: h }, (_, r) => {
    if (r === cloth) {
      return fill(columns, { ch: ' ', bg: CLOTH })
    }

    // Wallpaper with faint stripes.
    return Array.from({ length: columns }, (_, x) => (x % 6 === 3 ? { ch: '│', color: STRIPE, bg: WALL } : { ch: ' ', bg: WALL }))
  })

  // Window on the left, TV on the right.
  const winW = columns >= 50 ? Math.max(8, Math.min(20, Math.round(columns * 0.14))) : 0
  const winX = 2
  const tvW = columns >= 40 ? Math.max(14, Math.min(32, Math.round(columns * 0.24))) : 0
  const tvX = columns - tvW - 2
  const left = winW > 0 ? winX + winW + 2 : 1
  const right = tvW > 0 ? tvX - 2 : columns - 1
  const wallTop = top === 0 ? 1 : 0

  // Paper garland and the banner on the top row.
  if (top === 0) {
    for (let x = 0; x < columns; x += 1) {
      put(rows[0] as Cell[], x, { ch: x % 2 === 0 ? '▾' : '⌒', color: CONFETTI[Math.floor(x / 2) % CONFETTI.length], bg: WALL })
    }
    const text = ` ${banner(local)} `
    const mid = Math.floor((left + right - text.length) / 2)

    if (right - left >= text.length) {
      putText(rows[0] as Cell[], mid, text, { color: GOLD, bg: '#3a2212', bold: true })
    }
  }

  // Wall clock, when there is room and a time.
  if (h >= 5 && local !== null) {
    const text = ` ${pad(local.hour)}:${pad(local.minute)} `

    putText(rows[1] as Cell[], left + Math.floor((right - left) / 4), text, { color: LAMP, bg: '#3a2212' })
  }

  // The window: sky, a mullion, stars or fireworks, snow on the sill.
  if (winW > 0) {
    const sky = isDay(local) ? DAY : NIGHT
    const last = Math.max(wallTop, table)
    const burst = Math.floor(tick / 8)
    const age = tick % 8
    const inner = winW - 2
    const bx = winX + 1 + 1 + (hash(burst) % Math.max(1, inner - 2))
    // The lowest sky row the sill snow does not cover.
    const low = last > wallTop ? last - 1 : last
    const by = wallTop + (hash(burst + 99) % Math.max(1, low - wallTop + 1))
    const color = SPARKS[hash(burst + 7) % SPARKS.length]

    for (let r = wallTop; r <= last; r += 1) {
      const row = rows[r] as Cell[]
      const bg = sky[Math.min(sky.length - 1, r - wallTop)] as string

      put(row, winX, { ch: ' ', bg: FRAME })
      put(row, winX + winW - 1, { ch: ' ', bg: FRAME })
      for (let x = winX + 1; x < winX + winW - 1; x += 1) {
        const s = hash(r * 977 + x)
        const star = !isDay(local) && s % 9 === 0

        put(row, x, star ? { ch: '·', color: STAR, bg, dim: (s + step) % 4 !== 0, star: true } : { ch: ' ', bg })
      }
      put(row, winX + Math.floor(winW / 2), { ch: '│', color: FRAME, bg })

      // A burst: a rising spark, then a star, then a fading ring.
      if (isFireworks(local) && !isDay(local) && burst % 3 !== 2) {
        const glow = { color, bg, bold: age < 5, dim: age >= 6 }

        if (age < 2 && r === low) {
          put(row, bx, { ch: '·', color: LAMP, bg })
        } else if (age >= 2 && r === by) {
          put(row, bx, { ch: age === 2 ? '✶' : '∗', ...glow })
          if (age >= 3) {
            put(row, bx - 2, { ch: '·', ...glow })
            put(row, bx + 2, { ch: '·', ...glow })
          }
        } else if (age >= 3 && Math.abs(r - by) === 1) {
          put(row, bx - 1, { ch: r < by ? '˙' : '·', ...glow })
          put(row, bx + 1, { ch: r < by ? '˙' : '·', ...glow })
        }
      }
    }

    // Snow on the sill grows with the context fill; a one-row window has no sill.
    if (last > wallTop) {
      const snow = Math.round((Math.min(100, Math.max(0, full)) / 100) * inner)
      const sill = rows[last] as Cell[]

      for (let i = 0; i < snow; i += 1) {
        put(sill, winX + 1 + i, { ch: '▄', color: SNOW, bg: sky[Math.min(sky.length - 1, last - wallTop)] })
      }
    }
  }

  // The TV, standing on a sideboard: frame, black-and-white picture.
  if (tvW > 0) {
    const first = wallTop
    const last = Math.max(wallTop, table)
    const tall = last - first + 1 >= 5
    const s0 = tall ? first + 1 : first
    const s1 = tall ? last - 1 : last
    const inX = tvX + 1
    const inW = tvW - 2

    for (let r = first; r <= last; r += 1) {
      const row = rows[r] as Cell[]
      const screen = r >= s0 && r <= s1

      for (let x = tvX; x < tvX + tvW; x += 1) {
        put(row, x, { ch: ' ', bg: screen && x >= inX && x < inX + inW ? SCREEN : TV })
      }
    }
    if (tall) {
      put(rows[last] as Cell[], tvX + tvW - 3, { ch: '•', color: '#d7263d', bg: TV })
    }

    // Bottom line of the picture: James walks to Miss Sophie and trips
    // over the tiger's head.
    const floor = rows[s1] as Cell[]
    const tiger = inX + Math.floor(inW * 0.4)
    // He stops one cell before the table and moves every second tick.
    const span = inW - 5
    const walk = Math.floor(tick / 2) % (span + 6)
    const james = inX + 1 + Math.min(walk, span)
    const trips = james >= tiger - 1 && james <= tiger + 2

    put(floor, inX + inW - 2, { ch: 'Ω', color: FILM, bg: SCREEN })
    put(floor, inX + inW - 3, { ch: '┬', color: FILM, bg: SCREEN })
    putWide(floor, tiger, '🐯', { bg: SCREEN })
    // On the tiger's head he stumbles just before it.
    const at = james >= tiger && james <= tiger + 1 ? tiger - 1 : james

    put(floor, at, { ch: trips ? '⅄' : 'λ', color: FILM, bg: SCREEN, bold: true })

    // Subtitles above, when the picture has two lines or more.
    if (s1 > s0) {
      // Only lines that fit; 'Skol!' always does.
      const lines = LINES.filter(line => line.length <= inW - 2)
      const text = lines[Math.floor(step / 4) % lines.length] as string

      putText(rows[s0] as Cell[], inX + Math.floor((inW - text.length) / 2), text, { color: FILM, bg: SCREEN })
    }

    // The sideboard below, with the title on it.
    if (cloth >= 0) {
      const row = rows[cloth] as Cell[]
      // Drawer knobs when the screen has subtitles, else the title when it fits.
      const title = s1 > s0 ? '◦   ◦' : tvW - 2 >= 14 ? 'Dinner for One' : ''

      for (let x = tvX - 1; x < tvX + tvW + 1; x += 1) {
        put(row, x, { ch: ' ', bg: WOOD })
      }
      putText(row, tvX + Math.floor((tvW - title.length) / 2), title, { color: GOLD, bg: WOOD, dim: true })
    }
  }

  // The table: dishes spread evenly over the free space.
  const row = rows[table] as Cell[]
  const bg = h >= 2 ? WALL : CLOTH
  const room = right - left
  const count = Math.max(1, Math.min(TABLE.length, Math.floor(room / 4)))
  const gap = room / count
  const spots: Record<string, number> = {}
  let slot = 0

  // Plain wall behind the dishes, no stripes.
  for (let x = left; x <= right; x += 1) {
    put(row, x, { ch: ' ', bg })
  }
  for (const dish of TABLE) {
    const n = dish === POUR ? 2 : 1

    if (slot + n > count) {
      break
    }
    const x = left + Math.floor(gap * slot + (gap * n - 2 * n) / 2)

    if (x >= left && x + 2 * n - 1 <= right) {
      if (dish === POUR) {
        putWide(row, x, '🥄', { bg })
        putWide(row, x + 2, '🥣', { bg })
        spots['🥣'] = x + 2
      } else {
        putWide(row, x, dish, { bg })
        spots[dish] = x
      }
    }
    slot += n
  }

  // Above the table: Sekt bubbles, fondue steam, a falling wax drop.
  const above = table - 1

  if (above >= wallTop && above >= 0) {
    const r = rows[above] as Cell[]
    const glass = spots['🥂']

    if (glass !== undefined) {
      put(r, glass + (step % 2), { ch: ['°', '∘', '·'][step % 3] as string, color: STAR, bg: WALL, dim: true })
    }
    const pot = spots['🫕']

    if (pot !== undefined) {
      put(r, pot + ((step % 2) === 0 ? 0 : 1), { ch: '~', color: '#aab4c0', bg: WALL, dim: true })
    }
    const bowl = spots['🥣']

    if (bowl !== undefined) {
      const drip = tick % 6

      put(r, bowl + 1, drip < 3 ? { ch: '•', color: LAMP, bg: WALL, bold: drip === 0 } : { ch: ' ', bg: WALL })
    }
  }

  // A lamp over the table, when there is room above the dishes.
  if (above - 1 > wallTop) {
    const mid = Math.floor((left + right) / 2)

    for (let r = wallTop; r < above - 1; r += 1) {
      put(rows[r] as Cell[], mid, { ch: '│', color: '#aab4c0', bg: WALL })
    }
    putAll(rows[above - 1] as Cell[], mid - 1, [
      { ch: '▟', color: '#a33a3a', bg: WALL },
      { ch: '▀', color: '#a33a3a', bg: LAMP },
      { ch: '▙', color: '#a33a3a', bg: WALL },
    ])
  }

  // Confetti on the cloth.
  if (cloth >= 0) {
    const c = rows[cloth] as Cell[]

    for (let x = 0; x < columns; x += 1) {
      const s = hash(x * 31 + 5)

      if (c[x]?.bg === CLOTH && s % 7 === 0) {
        put(c, x, { ch: s % 2 === 0 ? '·' : '∗', color: CONFETTI[s % CONFETTI.length], bg: CLOTH })
      }
    }
  }

  return rows.map((cells, r): BandRow => ({ key: `dinner${r}`, cells }))
}
