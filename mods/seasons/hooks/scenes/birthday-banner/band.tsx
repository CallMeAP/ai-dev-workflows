import { fill, hash, put, putWide } from '../cells'
import type { Band, BandRow, Cell } from '../types'

// Happy Birthday banner: a big banner hangs under a string of lights, with
// bunting between them; little sparkle fireworks pop in the sky round it.
// Confetti on the lawn grows the fuller the context gets.

// Night sky, top to horizon.
const SKY = ['#1b2138', '#20283f', '#262f4a', '#29324e', '#2c3653', '#303a58'] as const
export const BULBS = ['#d7263d', '#2e8b57', '#e3b23c', '#9fd8ef', '#c45ab3'] as const
const WIRE = '#55614f'
const GOLD = '#e3b23c'
const STAR = '#8a93b5'
// The banner: cream cloth, a red ribbon at its ends, letters in the bulb colours.
export const CLOTH = '#f6e7c8'
const RIBBON = '#d7263d'
const LETTERS = ['#c0392b', '#1f7a4a', '#b8860b', '#2a7fa8', '#9b3d8f'] as const
// The lawn and the confetti on it.
const LAWN = '#1f2f2a'
const CONFETTI = ['#ff4d5e', '#4fd1a0', '#e3b23c', '#9fd8ef', '#e07ad0'] as const
// Sparkle colours.
const SPARKS = ['#fff4c2', GOLD, '#e07ad0', '#9fd8ef', '#4fd1a0'] as const

export const TEXT = 'Happy Birthday'

type Kind = 'sky' | 'lights' | 'bunting' | 'top' | 'text' | 'bottom' | 'lawn'

// Rows that show night sky, so stars and sparkles may go there.
const OPEN = new Set<Kind>(['sky', 'text', 'top', 'bottom'])

// Which row is which, top to bottom, for a band of `rows` rows.
export const layout = (rows: number): Kind[] => {
  if (rows <= 1) {
    return ['text']
  }
  const tall = rows >= 6
  const below: Kind[] = [
    'lights',
    ...(rows >= 4 ? (['bunting'] as Kind[]) : []),
    ...(tall ? (['top', 'text', 'bottom'] as Kind[]) : (['text'] as Kind[])),
    ...(rows >= 7 ? (['lawn'] as Kind[]) : []),
  ]

  return [...Array.from({ length: rows - below.length }, () => 'sky' as Kind), ...below]
}

export const band: Band = ({ columns, maxRows, tick, step, phase, fill: full }) => {
  if (columns < 24) {
    return null
  }
  const kinds = layout(Math.min(maxRows, 10))
  const n = kinds.length
  const skyBg = (r: number): string => SKY[Math.max(0, SKY.length - (n - r))] as string
  const grid: Cell[][] = kinds.map((kind, r) => fill(columns, { ch: ' ', bg: kind === 'lawn' ? LAWN : skyBg(r) }))

  // The banner: the text, with a party popper on each side when there is room.
  const party = columns >= 40
  const inner = TEXT.length + (party ? 8 : 2)
  const left = Math.floor((columns - inner) / 2)
  const right = left + inner
  const onBanner = (x: number): boolean => x >= left - 1 && x <= right
  // Sparkles keep two cells clear of the banner.
  const nearBanner = (x: number): boolean => x >= left - 3 && x <= right + 2

  // Faint stars that twinkle slowly.
  kinds.forEach((kind, r) => {
    if (!OPEN.has(kind)) {
      return
    }
    for (let x = 0; x < columns; x += 1) {
      const h = hash(x * 31 + r * 977)

      if (h % 19 === 0 && !onBanner(x)) {
        put(grid[r] as Cell[], x, { ch: hash(h + step) % 5 === 0 ? '˙' : '·', color: STAR, bg: skyBg(r), dim: true, star: true })
      }
    }
  })

  // Sparkle fireworks: each slot pops again and again, at its own pace.
  // No sparkles when the text row is the only sky.
  const sparkRows = kinds.flatMap((kind, r) => (OPEN.has(kind) ? [r] : []))
  const slots = sparkRows.length > 1 ? Math.max(2, Math.floor(columns / 16)) : 0
  const lane = columns / slots

  for (let s = 0; s < slots; s += 1) {
    const cycle = 9 + (hash(s * 5 + 3) % 6)
    const t = tick + (hash(s * 11 + 1) % cycle)
    const round = Math.floor(t / cycle)
    const frame = t % cycle
    const seed = hash(s * 1013 + round * 7919)
    // Keep each burst inside its own lane, so neighbours never overlap.
    const x = Math.floor(s * lane + 4 + (seed % Math.max(1, Math.floor(lane) - 8)))
    const y = sparkRows[(seed >>> 8) % Math.max(1, sparkRows.length)]

    if (y === undefined || nearBanner(x) || frame > 3) {
      continue
    }
    const color = SPARKS[(seed >>> 4) % SPARKS.length] as string
    const dot = (dy: number, dx: number, ch: string, dim = false): void => {
      const row = grid[y + dy]

      if (row !== undefined && sparkRows.includes(y + dy) && !nearBanner(x + dx) && row[x + dx]?.ch !== '') {
        // Marked as stars: the day sky takes the sparkles away, as on the desktop.
        put(row, x + dx, { ch, color, bg: skyBg(y + dy), dim, bold: !dim, star: true })
      }
    }

    if (frame === 0) {
      dot(0, 0, '⋆')
    } else if (frame === 1) {
      dot(0, -2, '·')
      dot(0, 2, '·')
      dot(-1, 0, '˙')
      dot(1, 0, '·')
      dot(0, 0, '✶')
    } else if (frame === 2) {
      dot(0, -3, '∗')
      dot(0, 3, '∗')
      dot(-1, -1, '·')
      dot(-1, 2, '·')
      dot(1, -1, '·')
      dot(1, 2, '·')
      dot(0, 0, '✧')
    } else {
      dot(0, -4, '˙', true)
      dot(0, 4, '˙', true)
      dot(1, -2, '˙', true)
      dot(1, 2, '˙', true)
    }
  }

  kinds.forEach((kind, r) => {
    const row = grid[r] as Cell[]
    const bg = row[0]?.bg as string

    if (kind === 'lights') {
      // The wire across the band, a bulb every third cell, chasing with each turn.
      for (let x = 0; x < columns; x += 1) {
        const i = Math.floor(x / 3)

        if (x % 3 === 1) {
          const lit = (i + phase + Math.floor(step / 2)) % 4 !== 0
          put(row, x, { ch: '●', color: BULBS[i % BULBS.length], bg, dim: !lit, bold: lit })
        } else {
          put(row, x, { ch: '─', color: WIRE, bg })
        }
      }
    } else if (kind === 'bunting') {
      // Little pennants under the wire, one between each two bulbs; now and then one turns in the wind and looks darker.
      for (let x = 2; x + 1 < columns; x += 3) {
        const i = Math.floor(x / 3)
        const color = CONFETTI[(i * 2) % CONFETTI.length]
        const flap = hash(i * 17 + step) % 9 === 0

        put(row, x, { ch: '◥', color, bg, dim: flap })
        put(row, x + 1, { ch: '◤', color, bg, dim: flap })
      }
    } else if (kind === 'top' || kind === 'bottom') {
      // The banner's upper and lower hem.
      for (let x = left; x < right; x += 1) {
        put(row, x, { ch: kind === 'top' ? '▄' : '▀', color: CLOTH, bg })
      }
      put(row, left - 1, { ch: kind === 'top' ? '▗' : '▝', color: RIBBON, bg })
      put(row, right, { ch: kind === 'top' ? '▖' : '▘', color: RIBBON, bg })
    } else if (kind === 'text') {
      // The banner itself, with ribbon ends.
      for (let x = left; x < right; x += 1) {
        put(row, x, { ch: ' ', bg: CLOTH })
      }
      put(row, left - 1, { ch: '▐', color: RIBBON, bg })
      put(row, right, { ch: '▌', color: RIBBON, bg })
      const start = left + Math.floor((inner - TEXT.length) / 2)

      Array.from(TEXT).forEach((ch, i) => {
        put(row, start + i, { ch, color: LETTERS[i % LETTERS.length], bg: CLOTH, bold: true })
      })
      if (party) {
        putWide(row, left + 1, '🎉', { bg: CLOTH })
        putWide(row, right - 3, '🎂', { bg: CLOTH })
      }
    } else if (kind === 'lawn') {
      // Confetti on the lawn: more of it the fuller the context.
      for (let x = 0; x < columns; x += 1) {
        const h = hash(x * 131 + 7)

        if (h % 100 < 4 + full * 0.3) {
          put(row, x, { ch: h % 3 === 0 ? '∘' : h % 3 === 1 ? '·' : '•', color: CONFETTI[(h >>> 7) % CONFETTI.length], bg: LAWN })
        } else if (h % 9 === 0) {
          put(row, x, { ch: '"', color: '#2f4a3c', bg: LAWN })
        }
      }
    }
  })

  return grid.map((cells, r): BandRow => ({ key: `${kinds[r]}${r}`, cells }))
}
