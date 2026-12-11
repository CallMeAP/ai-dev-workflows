// Rooftop party on New Year's Eve: a terrace over the Vienna skyline, with
// Wunderkerzen, lucky charms (pig, clover, chimney sweep), confetti and
// fireworks over the city.
import { fill, hash, put, putAll, putText, putWide } from '../cells'
import type { Band, BandRow, Cell, LocalTime } from '../types'

// Sky, top to horizon (the village's navy).
const SKY = ['#1b2138', '#20283f', '#262f4a', '#29324e', '#2c3653', '#303a58']
const TERRACE = '#2b2433'
const CITY = '#141a2e'
const WINDOW = '#ffd36b'
const STAR = '#fff4c2'
const GOLD = '#e3b23c'
const BRICK = '#a33a3a'
const COLORS = ['#d7263d', '#2e8b57', '#e3b23c', '#9fd8ef', '#c45ab3', '#4fd1a0']
// Fireworks: one cycle is 14 ticks (about 10 s), most of it quiet.
const CYCLE = 14
const SLOT = 26

// The year that starts at this party's midnight.
export const newYear = (local: LocalTime | null): number =>
  local === null ? 2027 : local.month === 12 ? local.year + 1 : local.year

// Before midnight the banner wishes a good slide, after it a happy new year.
export const banner = (local: LocalTime | null): string =>
  local !== null && local.month === 12 ? 'Guten Rutsch!' : `Prosit ${newYear(local)}!`

// Where the Stephansdom stands, clear of the chimney sweep.
const domAt = (columns: number): number => Math.floor(columns * 0.45)

// Draws a cell only on open sky, so nothing covers the city or the party.
const sky = (row: Cell[] | undefined, x: number, cell: Omit<Cell, 'bg'>): void => {
  const at = row?.[x]

  if (row !== undefined && at !== undefined && at.ch === ' ' && at.bg !== CITY) {
    row[x] = { ...cell, bg: at.bg }
  }
}

// The Vienna skyline along the horizon: houses, the Stephansdom spire and the Riesenrad.
const skyline = (row: Cell[], above: Cell[] | undefined, columns: number, step: number): void => {
  const bg = row[0]?.bg
  for (let x = 0; x < columns; x += 1) {
    const h = hash(Math.floor(x / 4) * 7 + 3)
    const kind = h % 5

    if (kind <= 1) {
      // A tall house with lit windows.
      const lit = hash(x * 13 + Math.floor(step / 5)) % 9 === 0
      row[x] = lit ? { ch: '·', color: WINDOW, bg: CITY } : { ch: ' ', bg: CITY }
    } else if (kind === 2) {
      row[x] = { ch: '▄', color: CITY, bg }
    }
  }

  // Stephansdom, left of the middle: a steep roof and the spire above it.
  const dom = domAt(columns)
  putText(row, dom - 2, '▟█', { color: CITY, bg })
  put(row, dom, { ch: ' ', bg: CITY })
  putText(row, dom + 1, '█▙', { color: CITY, bg })
  if (above !== undefined) {
    put(above, dom, { ch: '▴', color: CITY, bg: above[dom]?.bg })
  }

  // The Riesenrad, two thirds in, with one gondola lit in turn.
  const wheel = Math.floor((columns * 2) / 3)
  const lit = step % 3
  putAll(row, wheel - 1, ['(', '┼', ')'].map((ch, i) => ({ ch, color: i === lit ? GOLD : '#4a5578', bg })))
}

// One firework per slot of the sky: it rises, bursts, spreads and fades.
const fireworks = (rows: Cell[][], horizon: number, columns: number, tick: number): void => {
  const top = Math.max(0, horizon - 1)
  const slots = Math.max(1, Math.floor(columns / SLOT))

  for (let k = 0; k < slots; k += 1) {
    const t = tick + (hash(k * 5 + 1) % CYCLE)
    const age = t % CYCLE
    const round = Math.floor(t / CYCLE)
    const h = hash(k * 31 + round * 101)
    const x = k * SLOT + 4 + (h % (SLOT - 8))
    const y = horizon >= 2 ? (h >>> 8) % top : 0
    const color = COLORS[(h >>> 4) % COLORS.length] as string
    const ring = (radius: number, ch: string, dim: boolean): void => {
      for (let a = 0; a < 8; a += 1) {
        const angle = (a * Math.PI) / 4
        const dx = Math.round(Math.cos(angle) * radius * 2)
        const dy = Math.round(Math.sin(angle) * radius)
        // Diagonal points are smaller, so the ring reads round.
        sky(rows[y + dy], x + dx, { ch: a % 2 === 0 ? ch : '·', color, dim })
      }
    }

    if (age < 2 && horizon >= 2) {
      // The rocket on its way up.
      sky(rows[Math.min(horizon, y + 2 - age)], x, { ch: '|', color: GOLD, dim: true })
    } else if (age === 2) {
      sky(rows[y], x, { ch: '✶', color, bold: true })
      sky(rows[y], x - 1, { ch: '·', color })
      sky(rows[y], x + 1, { ch: '·', color })
    } else if (age === 3) {
      sky(rows[y], x, { ch: '✧', color: STAR })
      ring(1, '∗', false)
    } else if (age === 4) {
      ring(2, '·', false)
      ring(1, '˙', true)
    } else if (age === 5) {
      ring(2, '˙', true)
    }
  }
}

// Confetti drifting down the sky, one row every three ticks.
const confetti = (rows: Cell[][], horizon: number, columns: number, tick: number): void => {
  const count = Math.floor(columns / 12)

  for (let i = 0; i < count; i += 1) {
    const h = hash(i * 17 + 9)
    const fall = Math.floor((tick + (h % 60)) / 3)
    const y = fall % (horizon + 1)
    const x = (h >>> 6) % columns + (fall % 2)
    sky(rows[y], x, { ch: i % 3 === 0 ? '•' : '·', color: COLORS[i % COLORS.length] as string })
  }
}

// The terrace: guests with sparklers, lucky charms, a chimney with the sweep
// climbing out, champagne, the banner, string lights and confetti on the floor.
const terrace = (row: Cell[], above: Cell[] | undefined, input: Parameters<Band>[0]): void => {
  const { columns, tick, step, fill: full, local } = input

  // String lights and, as the context fills, more confetti on the floor.
  for (let x = 0; x < columns; x += 1) {
    if (x % 4 === 1) {
      const color = COLORS[(Math.floor(x / 4) + step) % 5] as string
      row[x] = { ch: '•', color, bg: TERRACE, dim: (x + step) % 3 === 0 }
    } else if (hash(x * 29 + 5) % 100 < full * 0.4) {
      row[x] = { ch: hash(x) % 2 === 0 ? '·' : ',', color: COLORS[hash(x * 3) % 5] as string, bg: TERRACE, dim: true }
    }
  }

  const text = columns >= 56 ? ` ${banner(local)} ` : ''
  const textAt = Math.floor((columns - text.length) / 2)
  const busy = (x: number, width: number): boolean => text !== '' && x + width > textAt - 1 && x < textAt + text.length + 1

  // Where each thing stands, as a share of the width.
  const things: [number, string][] = [
    [0.04, '🥳'], [0.09, '🎇'], [0.16, '🐷'], [0.22, '🍀'], [0.3, 'chimney'],
    [0.6, '🍾'], [0.66, '🥂'], [0.7, '🥳'], [0.75, '🎇'], [0.82, '🍄'], [0.88, '🐞'], [0.94, '🎇'],
  ]
  let free = 0

  for (const [share, what] of things) {
    const x = Math.floor(share * columns)
    const width = what === 'chimney' ? 3 : 2

    if (x < free || x + width > columns || busy(x, width)) {
      continue
    }
    free = x + width + 1
    if (what === 'chimney') {
      putText(row, x, '▐█▌', { color: BRICK, bg: TERRACE })
      // The chimney sweep's top hat peeks out of the chimney, unless the dom is there.
      const dom = domAt(columns)
      if (above !== undefined && (x + 2 < dom - 2 || x + 1 > dom + 2)) {
        putWide(above, x + 1, '🎩', { bg: above[x + 1]?.bg })
      }
      continue
    }
    putWide(row, x, what, { bg: TERRACE })
    if (what === '🎇' && above !== undefined) {
      // Sparks fly off the Wunderkerze.
      for (let s = 0; s < 2; s += 1) {
        const h = hash(tick * 13 + x * 7 + s)
        const sx = x - 1 + (h % 4)
        sky(above, sx, { ch: ['✧', '·', '✶', '˙'][h % 4] as string, color: s === 0 ? GOLD : STAR })
      }
    }
  }
  if (text !== '') {
    putText(row, textAt, text, { color: GOLD, bg: TERRACE, bold: true })
  }
}

export const band: Band = input => {
  const { columns, maxRows, tick, step } = input

  if (columns < 24) {
    return null
  }

  const height = Math.min(maxRows, 6)
  const horizon = height - 2
  const rows: Cell[][] = Array.from({ length: height }, (_, r) =>
    fill(columns, { ch: ' ', bg: r === height - 1 ? TERRACE : SKY[Math.round((r * (SKY.length - 1)) / Math.max(1, horizon))] }),
  )

  // Stars above the city, twinkling slowly.
  for (let r = 0; r < horizon; r += 1) {
    for (let x = 0; x < columns; x += 1) {
      const h = hash(r * 1000 + x + 77)
      if (h % 29 === 0) {
        rows[r]![x] = { ch: '⋆', color: STAR, bg: rows[r]![x]!.bg, dim: (h + step) % 5 !== 0, star: true }
      }
    }
  }

  if (horizon >= 0) {
    skyline(rows[horizon]!, rows[horizon - 1], columns, step)
    fireworks(rows, horizon, columns, tick)
    confetti(rows, horizon, columns, tick)
  }
  terrace(rows[height - 1]!, rows[horizon], input)

  return rows.map((cells, r): BandRow => ({ key: r === height - 1 ? 'terrace' : `sky${r}`, cells }))
}
