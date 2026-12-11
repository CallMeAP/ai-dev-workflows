import { fill, hash, put, putText, putWide } from '../cells'
import type { Band, BandRow, Cell, LocalTime } from '../types'

// Gütesiegel-Verleihung: a stage in the school hall. The presenter hands the
// Gütesiegel plaque (stars for the level) to a school delegation, confetti in
// the brand colours falls, the audience claps. Through the high windows the
// sky is day blue or night dark.

export const BLUE = '#0065ae'
export const GREEN = '#68b022'
export const YELLOW = '#dedc00'
export const RED = '#c50c1f'
export const MAGENTA = '#B5007C'
const GREY = '#4A4A4A'
const BRAND = [BLUE, GREEN, YELLOW, RED, MAGENTA] as const

// The hall: ceiling, back wall, stage wall behind the people.
const HALL = '#1c2740'
const WALL = '#22314f'
// Light pool of the spotlight on the stage wall.
export const SPOT = '#34507a'
const CURTAIN = '#8e0a18'
const FOLD = '#5e0610'
const STRING = '#7d8aa3'
export const BOARD = '#6b4423'
const BOARD_LINE = '#c08a52'
const SEATS = '#141c2e'
const HAIR = ['#3a2212', '#e3b23c', '#5e3a20', '#2a2a2a', '#9a5a2a'] as const
const WINDOW_DAY = '#8ec5ea'
const WINDOW_NIGHT = '#2c3653'
const WHITE = '#ffffff'

const PRESENTER = '🧑'
const DELEGATION = ['🧒', '👧', '🧑', '👦'] as const
const CLAP = '👏'
const CHEER = '🙌'
const PARTY = '🎉'
const CONFETTI = ['▪', '▴', '•', '◆', '▘', '▗'] as const
const MAX_ROWS = 7

// One hand-over takes 40 ticks (30 s): hold, carry, then the delegation has it.
export const CYCLE = 40
export type Moment = 'hold' | 'carry' | 'cheer'
export const momentOf = (tick: number): Moment => {
  const t = ((tick % CYCLE) + CYCLE) % CYCLE

  return t < 8 ? 'hold' : t < 22 ? 'carry' : 'cheer'
}

// Stars on the plaque: 1 to 3, a new level every hand-over.
export const levelOf = (tick: number): number => 1 + (Math.floor(tick / CYCLE) % 3)

// Night from 18:00 to 06:59: an evening gala. No clock reads as day.
export const isNight = (local: LocalTime | null): boolean => local !== null && (local.hour >= 18 || local.hour < 7)

export const band: Band = input => {
  const { columns: w, tick, step, fill: full, local } = input

  if (w < 24) {
    return null
  }

  const total = Math.min(input.maxRows, MAX_ROWS)
  const night = isNight(local)
  const moment = momentOf(tick)
  const level = levelOf(tick)

  // Rows from the bottom: audience (5+), stage boards (3+), stage, banner (2+), hall above.
  const hasAudience = total >= 5
  const hasBoards = total >= 3
  const hasBanner = total >= 2
  const hall = total - 1 - (hasAudience ? 1 : 0) - (hasBoards ? 1 : 0) - (hasBanner ? 1 : 0)
  const bannerRow = hasBanner ? hall : -1
  const stageRow = hall + (hasBanner ? 1 : 0)
  const boardsRow = hasBoards ? stageRow + 1 : -1
  const audienceRow = hasAudience ? stageRow + 2 : -1

  const bgOf = (r: number): string =>
    r === audienceRow ? SEATS : r === boardsRow ? BOARD : r === stageRow || r === bannerRow ? WALL : HALL
  const grid: Cell[][] = Array.from({ length: total }, (_, r) => fill(w, { ch: ' ', bg: bgOf(r) }))

  const bgAt = (r: number, x: number): string => {
    const cell = grid[r]?.[x]

    return cell?.bg ?? (cell?.ch === '█' ? (cell.color ?? HALL) : HALL)
  }
  const at = (r: number, x: number, cell: Cell): void => {
    const row = grid[r]
    if (row !== undefined) {
      put(row, x, cell)
    }
  }
  const over = (r: number, x: number, cell: Omit<Cell, 'bg'>): void => at(r, x, { ...cell, bg: bgAt(r, x) })
  const wide = (r: number, x: number, ch: string): void => {
    const row = grid[r]
    if (row !== undefined) {
      putWide(row, x, ch, { bg: bgAt(r, x) })
    }
  }

  // Where the people stand: presenter left of the middle, delegation right of it.
  const members = w >= 80 ? 4 : w >= 40 ? 3 : 2
  const px = Math.round(w * (w >= 60 ? 0.3 : 0.22))
  const dx = Math.round(w * (w >= 60 ? 0.56 : 0.5))
  const plaqueWidth = level + 2

  // A spotlight pool on the stage wall that follows the plaque, swaying a little.
  const from = moment === 'cheer' ? dx - 3 : px - 3
  const to = moment === 'hold' ? px + plaqueWidth + 6 : dx + members * 3 + 2
  const sway = (step % 4 < 2 ? 0 : 1)
  for (const r of [stageRow, bannerRow]) {
    if (r < 0) {
      continue
    }
    for (let x = from + sway; x <= to + sway; x += 1) {
      at(r, x, { ch: ' ', bg: SPOT })
    }
  }

  // Curtains on both sides of the stage, folds every other cell.
  const curtain = Math.max(2, Math.round(w * 0.05))
  for (let r = Math.max(0, bannerRow); r <= stageRow; r += 1) {
    for (let k = 0; k < curtain; k += 1) {
      const look: Cell = k % 2 === 0 ? { ch: '▌', color: CURTAIN, bg: FOLD } : { ch: '█', color: CURTAIN }
      at(r, k, look)
      at(r, w - 1 - k, look)
    }
  }

  // Bunting across the top row of the hall, and two high windows below it.
  if (hall >= 1) {
    for (let x = 0; x < w; x += 1) {
      over(0, x, x % 3 === 1 ? { ch: '▼', color: BRAND[Math.floor(x / 3) % BRAND.length] as string } : { ch: '─', color: STRING, dim: true })
    }
    const wr = 1
    for (const cx of hall >= 2 ? [Math.round(w * 0.1), Math.round(w * 0.9) - 4] : []) {
      for (let k = 0; k < 4; k += 1) {
        at(wr, cx + k, k === 2 ? { ch: '│', color: GREY, bg: night ? WINDOW_NIGHT : WINDOW_DAY } : { ch: night && hash(cx + k) % 3 === 0 ? '·' : ' ', color: '#fff4c2', bg: night ? WINDOW_NIGHT : WINDOW_DAY })
      }
    }
  }

  // The banner on the back wall.
  let bannerText = ''
  if (hasBanner) {
    // Centred between the left curtain and the delegation, so the raised plaque stays clear of it.
    const left = curtain + 1
    const span = dx - 2 - left
    const text = [' Gütesiegel-Verleihung · Bewegte Schule ', ' Gütesiegel-Verleihung ', ' Gütesiegel ', ' ★ '].find(t => t.length + 2 <= span) ?? ' ★ '
    const x0 = left + 1 + Math.floor((span - 2 - text.length) / 2)
    putText(grid[bannerRow] as Cell[], x0, text, { color: WHITE, bg: BLUE, bold: true })
    bannerText = text
    // Small brand dots at the banner's ends.
    at(bannerRow, x0 - 1, { ch: '●', color: GREEN, bg: BLUE })
    at(bannerRow, x0 + text.length, { ch: '●', color: RED, bg: BLUE })
  }

  // The banner lacks the school's name: it stands on the stage wall left of the presenter, where it fits.
  if (!bannerText.includes('Bewegte Schule') && px - curtain - 6 >= 'Bewegte Schule'.length) {
    putText(grid[stageRow] as Cell[], curtain + 2, 'Bewegte Schule', { color: WHITE, bg: WALL, bold: true })
  }

  // The plaque: green with yellow stars, framed in white.
  const plaque = (r: number, x: number): void => {
    at(r, x, { ch: '▐', color: WHITE, bg: bgAt(r, x) })
    for (let k = 0; k < level; k += 1) {
      at(r, x + 1 + k, { ch: '★', color: YELLOW, bg: GREEN, bold: true })
    }
    at(r, x + 1 + level, { ch: '▌', color: WHITE, bg: bgAt(r, x + 1 + level) })
  }

  // The people on stage.
  wide(stageRow, px, PRESENTER)
  for (let i = 0; i < members; i += 1) {
    // In the cheer the delegation bounces: every other one a cell to the side.
    const bounce = moment === 'cheer' && (tick + i) % 2 === 0 ? 1 : 0
    wide(stageRow, dx + i * 3 + bounce, DELEGATION[i] as string)
  }

  // Where the plaque is: by the presenter, carried across, or held up by the delegation.
  const t = ((tick % CYCLE) + CYCLE) % CYCLE
  const start = px + 2
  const end = dx - plaqueWidth
  const carried = moment === 'hold' ? start : moment === 'carry' ? start + Math.round(((end - start) * (t - 8)) / 13) : end
  if (moment === 'cheer' && hasBanner) {
    // Held up high, in front of the banner, above the lead kid.
    plaque(bannerRow, dx - 1)
  } else {
    plaque(stageRow, Math.max(start, Math.min(end, carried)))
  }

  // Applause: hands pop up in the audience; more in the cheer.
  if (hasAudience) {
    for (let x = 0; x < w; x += 2) {
      over(audienceRow, x, { ch: '●', color: HAIR[hash(x * 13 + 7) % HAIR.length] as string })
    }
    const claps = moment === 'cheer' ? Math.max(2, Math.floor(w / 12)) : Math.max(1, Math.floor(w / 30))
    for (let k = 0; k < claps; k += 1) {
      const h = hash(k * 31 + Math.floor(tick / 2) * 7)
      const x = (h % Math.max(1, w - 2)) & ~1
      wide(audienceRow, x, h % 5 === 0 && moment === 'cheer' ? CHEER : CLAP)
    }
  } else if (moment === 'cheer' && hall >= 1) {
    // No audience row: the clapping shows above the stage.
    wide(hall - 1, dx + members * 3 + 1, CLAP)
  }

  // The stage boards: planks, a lit edge, footlights that chase in the cheer.
  if (hasBoards) {
    for (let x = 0; x < w; x += 1) {
      const light = x % 8 === 4
      const on = moment === 'cheer' ? (Math.floor(x / 8) + tick) % 2 === 0 : true
      at(boardsRow, x, light ? { ch: '◆', color: on ? YELLOW : BOARD_LINE, bg: BOARD, dim: !on } : { ch: x % 8 === 0 ? '│' : '▔', color: BOARD_LINE, bg: BOARD, dim: x % 8 === 0 })
    }
  }

  // Confetti falls in the hall and in front of the wall; a burst in the cheer,
  // a little more the fuller the context.
  const air = stageRow
  if (air >= 1 || total === 1) {
    const rowsOfAir = Math.max(1, air)
    const burst = moment === 'cheer' ? 0.05 : 0.015
    const pieces = Math.round(w * rowsOfAir * (burst + full * 0.0002))
    for (let k = 0; k < pieces; k += 1) {
      const h = hash(k * 7 + 3)
      const r = ((h >>> 8) % rowsOfAir + Math.floor((tick + (h % 3)) / 2)) % rowsOfAir
      const x = ((h % w) + (Math.floor(tick / 3) + k) % 3) % w
      const cell = grid[r]?.[x]

      if (cell !== undefined && cell.ch === ' ' && (cell.bg === HALL || cell.bg === WALL || cell.bg === SPOT)) {
        at(r, x, { ch: CONFETTI[(h >>> 4) % CONFETTI.length] as string, color: BRAND[(h >>> 12) % BRAND.length] as string, bg: cell.bg })
      }
    }
  }

  // A party popper beside the delegation as the plaque arrives.
  if (moment === 'cheer' && t < 26) {
    wide(stageRow, Math.min(w - curtain - 2, dx + members * 3 + 1), PARTY)
  }

  const names = new Map<number, string>([
    [bannerRow, 'banner'],
    [stageRow, 'stage'],
    [boardsRow, 'boards'],
    [audienceRow, 'audience'],
  ])
  const result: BandRow[] = grid.map((cells, r) => ({ key: names.get(r) ?? `hall${r}`, cells }))

  return result
}
