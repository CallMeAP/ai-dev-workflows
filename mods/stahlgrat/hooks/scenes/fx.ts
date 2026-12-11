// Drawing helpers for STAHLGRAT scenes: sky, sprites, smoke, tracers, flashes, rotors.
// Shared by all scenes: add helpers only when two scenes need them. All are pure:
// the same input draws the same cells.
import { fill, hash, put } from './cells'
import { FIRE, FLASH, FLASH_HOT, mix, skyOf, SMOKE } from './palette'
import type { DayPart } from './palette'
import type { Cell } from './types'

// The band as rows of cells, top to bottom.
export type Grid = Cell[][]

// How a sprite glyph looks. Leave `bg` out to keep what is behind; leave `ch` out
// to draw the legend key itself.
export type Ink = { ch?: string; color?: string; bg?: string; bold?: boolean; dim?: boolean }

export const mod = (n: number, m: number): number => ((n % m) + m) % m

// `rows` rows of sky, lighter towards the horizon.
export const skyGrid = (columns: number, rows: number, part: DayPart): Grid =>
  Array.from({ length: rows }, (_, r) => fill(columns, { ch: ' ', bg: skyOf(part, r, rows) }))

// The colour seen behind cell (x, y): its bg, or its colour under a full block.
export const behind = (grid: Grid, x: number, y: number): string => {
  const cell = grid[y]?.[x]

  return cell === undefined ? '#000000' : cell.ch === '█' ? (cell.color ?? '#000000') : (cell.bg ?? '#000000')
}

// One glyph at (x, y) that keeps the colour behind it unless `ink.bg` is given.
// Outside the grid it draws nothing.
export const stamp = (grid: Grid, x: number, y: number, ch: string, ink: Ink = {}): void => {
  const row = grid[y]

  if (row === undefined || x < 0 || x >= row.length) {
    return
  }
  const bg = ink.bg ?? behind(grid, x, y)
  const cell: Cell = { ch: ink.ch ?? ch, bg }

  if (ink.color !== undefined) cell.color = ink.color
  if (ink.bold === true) cell.bold = true
  if (ink.dim === true) cell.dim = true
  put(row, x, cell)
}

// A sprite: one string per row, its top-left at (x, y). A space is see-through;
// every other glyph is looked up in `legend` (a missing key draws the glyph plainly).
// Parts outside the grid are cut off, so a sprite can drive in and out of view.
export const sprite = (grid: Grid, x: number, y: number, lines: readonly string[], legend: Readonly<Record<string, Ink>>): void => {
  lines.forEach((line, r) => {
    Array.from(line).forEach((ch, c) => {
      if (ch !== ' ') {
        stamp(grid, x + c, y + r, ch, legend[ch] ?? {})
      }
    })
  })
}

// The widest row of a sprite, in cells.
export const widthOf = (lines: readonly string[]): number => Math.max(0, ...lines.map(line => Array.from(line).length))

// Glyph pairs that swap when a sprite faces the other way.
const MIRROR: Record<string, string> = {
  '◢': '◣', '◣': '◢', '◤': '◥', '◥': '◤', '▌': '▐', '▐': '▌', '▛': '▜', '▜': '▛', '▙': '▟', '▟': '▙',
  '▘': '▝', '▝': '▘', '▖': '▗', '▗': '▖', '/': '\\', '\\': '/', '╱': '╲', '╲': '╱', '(': ')', ')': '(',
  '<': '>', '>': '<', '◀': '▶', '▶': '◀', '◖': '◗', '◗': '◖', '╼': '╾', '╾': '╼', '┌': '┐', '┐': '┌',
  '└': '┘', '┘': '└', '╭': '╮', '╮': '╭', '╰': '╯', '╯': '╰', '▏': '▕', '▕': '▏', '◜': '◝', '◝': '◜',
}

// The same sprite facing the other way. Rows are padded to one width first.
export const mirror = (lines: readonly string[]): string[] => {
  const width = widthOf(lines)

  return lines.map(line =>
    Array.from(line.padEnd(width))
      .reverse()
      .map(ch => MIRROR[ch] ?? ch)
      .join(''),
  )
}

// Whether something that happens every `every` ticks is on at `tick`; `seed`
// shifts it so that several of them do not fire together.
export const blink = (tick: number, every: number, seed = 0, length = 1): boolean => mod(tick + hash(seed) % every, every) < length

// A column of smoke rising from (x, y): `puffs` puffs, each living `life` ticks,
// moving `rise` rows and `drift` cells (negative: left) per tick. Smoke never
// covers a full block, so it stays behind hulls and buildings.
export const smoke = (
  grid: Grid,
  x: number,
  y: number,
  tick: number,
  opts: { puffs?: number; life?: number; rise?: number; drift?: number; seed?: number } = {},
): void => {
  const { puffs = 3, life = 8, rise = 0.5, drift = 0.4, seed = 0 } = opts
  const GLYPHS = ['▓', '▒', '▒', '░', '░', '·', '·', '˙']

  for (let k = 0; k < puffs; k += 1) {
    const age = mod(tick + Math.floor((k * life) / puffs) + (hash(seed) % life), life)
    const px = x + Math.round(age * drift + ((hash(seed + k * 7) % 3) - 1) * (age > 2 ? 1 : 0))
    const py = y - Math.floor(age * rise)
    const at = Math.min(GLYPHS.length - 1, Math.floor((age * GLYPHS.length) / life))
    const target = grid[py]?.[px]

    if (target !== undefined && target.ch !== '█') {
      stamp(grid, px, py, GLYPHS[at] as string, { color: SMOKE[Math.min(SMOKE.length - 1, at)] as string })
    }
  }
}

// The glyph of a line segment going (dx, dy) in cells; cells are about twice as tall as wide.
const slant = (dx: number, dy: number): string => {
  if (Math.abs(dy) * 4 < Math.abs(dx)) return '─'
  if (Math.abs(dx) < Math.abs(dy) * 0.6) return '│'

  return dx * dy > 0 ? '╲' : '╱'
}

// A tracer from (x0, y0) towards (x1, y1), `progress` 0 to 1 along the way, its
// head `length` cells long. Bold, so it stays readable over any sky.
export const tracer = (grid: Grid, x0: number, y0: number, x1: number, y1: number, progress: number, color: string, length = 3): void => {
  const dx = x1 - x0
  const dy = y1 - y0
  const steps = Math.max(1, Math.abs(dx), Math.abs(dy))
  const head = Math.round(Math.max(0, Math.min(1, progress)) * steps)
  const ch = slant(dx, dy)

  for (let i = 0; i < length; i += 1) {
    const s = head - i

    if (s >= 0) {
      const x = Math.round(x0 + (dx * s) / steps)
      const y = Math.round(y0 + (dy * s) / steps)

      stamp(grid, x, y, ch, { color: color, bold: i === 0, dim: i === length - 1 && length > 2 })
    }
  }
}

// A stylised flash at (x, y) that fades over three ticks of `age` (0, 1, 2).
// size 1 is a muzzle or a small hit; size 2 adds a ring for a heavy shell.
export const flash = (grid: Grid, x: number, y: number, age: number, size: 1 | 2 = 1): void => {
  if (age < 0 || age > 2) {
    return
  }
  const glow = (cx: number, cy: number, color: string, amount: number): string => mix(behind(grid, cx, cy), color, amount)

  if (age === 0) {
    stamp(grid, x - 1, y, '─', { color: FLASH_HOT, bg: glow(x - 1, y, FLASH_HOT, 0.35) })
    stamp(grid, x + 1, y, '─', { color: FLASH_HOT, bg: glow(x + 1, y, FLASH_HOT, 0.35) })
    if (size === 2) {
      stamp(grid, x - 2, y, '·', { color: FLASH_HOT, bg: glow(x - 2, y, FLASH_HOT, 0.2) })
      stamp(grid, x + 2, y, '·', { color: FLASH_HOT, bg: glow(x + 2, y, FLASH_HOT, 0.2) })
      stamp(grid, x - 1, y - 1, '╲', { color: FLASH, bg: glow(x - 1, y - 1, FLASH_HOT, 0.25) })
      stamp(grid, x + 1, y - 1, '╱', { color: FLASH, bg: glow(x + 1, y - 1, FLASH_HOT, 0.25) })
      stamp(grid, x, y - 1, '│', { color: FLASH, bg: glow(x, y - 1, FLASH_HOT, 0.3) })
    }
    stamp(grid, x, y, '✶', { color: FLASH, bg: glow(x, y, FIRE, 0.6), bold: true })

    return
  }
  if (age === 1) {
    stamp(grid, x, y, '✷', { color: FLASH_HOT, bg: glow(x, y, FIRE, 0.35), bold: true })
    if (size === 2) {
      stamp(grid, x - 1, y, '·', { color: FIRE })
      stamp(grid, x + 1, y, '·', { color: FIRE })
      stamp(grid, x, y - 1, '░', { color: SMOKE[2] })
    }

    return
  }
  stamp(grid, x, y, '░', { color: SMOKE[3] })
  if (size === 2) {
    stamp(grid, x, y - 1, '▒', { color: SMOKE[1] })
  }
}

// Rotor blades `width` cells wide at `tick`: they shimmer between thick and thin.
export const rotor = (tick: number, width: number): string => {
  const frame = mod(tick, 3)
  const ch = frame === 0 ? '━' : frame === 1 ? '─' : '╍'

  return ch.repeat(Math.max(0, width))
}

// x for something that crosses the band from left to right every `period` ticks,
// starting `width` cells before the edge and leaving the same distance past it.
export const crossing = (tick: number, columns: number, width: number, period: number, seed = 0): number => {
  const span = columns + 2 * width

  return -width + Math.floor((mod(tick + (hash(seed) % period), period) * span) / period)
}
