import { fill, hash, isWide, put, putWide } from '../cells'
import type { Band, Cell, LocalTime } from '../types'

// Halloween: a pumpkin patch at dusk. Carved pumpkins glow in the field,
// a scarecrow stands guard with a crow on his hat, crows fly past the
// harvest moon and mist drifts low over the field.

// The night sky, top to horizon.
const SKY = ['#1b2138', '#20283f', '#262f4a', '#29324e', '#2c3653', '#303a58'] as const
const STAR = '#fff4c2'
// The field: far soil a little lighter than the near soil.
const SOIL_FAR = '#2f2725'
const SOIL = '#27201d'
const VINE = '#4f7a3a'
const FAR_PUMPKIN = '#d9731a'
// Warm light around a lit pumpkin; brighter when it flickers up.
const GLOW = '#4a301d'
const GLOW_UP = '#62391a'
// Just a shade off the soil, so the glow fades out.
const GLOW_SIDE = '#2e231c'
// Mist over the sky and over the soil, thin at the edges of a bank.
const MIST_SKY = '#3a4362'
const MIST_SKY_THIN = '#353e5d'
const MIST_SOIL = '#38343a'
const MIST_SOIL_THIN = '#2f2a2b'
const CROW = '#0b0b12'
const STRAW = '#e3b23c'
// The head is pale burlap, so it does not read as one more pumpkin.
const HEAD = '#d9b77a'
const HAT = '#3a2212'
const SHIRT = '#a33a3a'
const POST = '#7a4a2a'

// More rows only make the field deeper; past this it is enough.
const MAX_ROWS = 8

// The pumpkins are lit from 17:00 until 7:00. No clock counts as dusk.
export const lit = (local: LocalTime | null): boolean => local === null || local.hour >= 17 || local.hour < 7

export const band: Band = input => {
  const { columns: w, tick, step, fill: full, local } = input

  if (w < 24) {
    return null
  }

  const rows = Math.min(input.maxRows, MAX_ROWS)
  const ground = rows <= 3 ? 1 : Math.round(rows * 0.45)
  // The first row of the field.
  const field = rows - ground
  const sky = (r: number): string =>
    SKY[r >= field - 1 ? SKY.length - 1 : Math.round((r * (SKY.length - 2)) / Math.max(1, field - 2))] as string
  const soil = (r: number): string => (r === field && ground > 1 ? SOIL_FAR : SOIL)
  const bgOf = (r: number): string => (r >= field ? soil(r) : sky(r))
  const on = lit(local)

  const grid: Cell[][] = Array.from({ length: rows }, (_, r) => fill(w, { ch: ' ', bg: bgOf(r) }))
  const at = (r: number, x: number, cell: Omit<Cell, 'bg'> & { bg?: string }): void => {
    const row = grid[r]

    if (row !== undefined) {
      put(row, x, { bg: bgOf(r), ...cell })
    }
  }
  // A flying crow may cross empty sky and stars, nothing else.
  const open = (r: number, x: number): boolean => [' ', '·', '⋆'].includes(grid[r]?.[x]?.ch ?? '')

  const moonRow = 0
  const moonX = w - 8

  // Stars that twinkle slowly, high in the sky.
  for (let r = 0; r < field - 1; r += 1) {
    for (let x = 0; x < w; x += 1) {
      const h = hash(r * 977 + x * 37 + 11)

      // No stars right next to the moon.
      if (h % 19 === 0 && !(r === moonRow && Math.abs(x - moonX) <= 2)) {
        at(r, x, { ch: h % 3 === 0 ? '⋆' : '·', color: STAR, dim: (h + step) % 5 !== 0, star: true })
      }
    }
  }

  // Furrows and vines in the soil.
  for (let r = field; r < rows; r += 1) {
    for (let x = 0; x < w; x += 1) {
      const h = hash(r * 499 + x * 53 + 7)

      if (h % 7 === 0) {
        at(r, x, { ch: h % 2 === 0 ? '‿' : '~', color: VINE, dim: true })
      }
    }
  }

  // The harvest moon, top right.
  const moonRowCells = grid[moonRow]

  if (moonRowCells !== undefined) {
    putWide(moonRowCells, moonX, '🌕', { bg: sky(moonRow) })
  }

  // The scarecrow: hat, then head and arms, then the post in the field.
  const sx = Math.round(w * 0.2)
  const headRow = field - 1

  at(field, sx, { ch: '│', color: POST, bg: soil(field) })
  at(headRow, sx - 2, { ch: '*', color: STRAW })
  at(headRow, sx - 1, { ch: '─', color: SHIRT, bold: true })
  at(headRow, sx, { ch: headRow >= 1 ? '◍' : '◓', color: HEAD })
  at(headRow, sx + 1, { ch: '─', color: SHIRT, bold: true })
  at(headRow, sx + 2, { ch: '*', color: STRAW })
  if (headRow >= 1) {
    at(headRow - 1, sx - 1, { ch: '▄', color: HAT })
    at(headRow - 1, sx, { ch: '█', color: HAT })
    at(headRow - 1, sx + 1, { ch: '▄', color: HAT })
    // A crow sits on the hat brim and looks about, now and then.
    at(headRow - 1, sx + 2, { ch: step % 4 === 3 ? '◣' : '◢', color: CROW })
  } else {
    // No room above: the crow sits on the arm.
    at(headRow, sx + 2, { ch: '◢', color: CROW })
  }

  // Crows fly slowly from right to left across the upper sky, flapping.
  const flyRows = Math.max(1, field - 1)

  for (let i = 0; i < 2; i += 1) {
    const span = w + 24
    const pos = Math.floor(tick / 2) + i * 37
    const x = w - 1 - (pos % span)
    // Each pass across the sky takes the next row.
    const r = (i + Math.floor(pos / span)) % flyRows

    if (open(r, x)) {
      at(r, x, { ch: (tick + i) % 3 === 0 ? '~' : 'v', color: CROW, bold: true })
    }
  }

  // The pumpkins. The far row of a deep field gets small unlit ones.
  for (let r = field; r < rows; r += 1) {
    const far = ground > 1 && r === field
    const gap = far ? 5 : 7
    const start = (r * 3) % gap

    for (let x = start; x < w - 2; x += gap) {
      const h = hash(r * 131 + x * 17 + 3)
      const px = x + (h % 3)

      // Room for the scarecrow's post, and some gaps in the field.
      // A lit pumpkin needs both its cells inside the band.
      if (Math.abs(px - sx) < 3 || h % 4 === 0 || px + 1 >= w) {
        continue
      }
      if (far) {
        at(r, px, { ch: '●', color: FAR_PUMPKIN, dim: (h >>> 4) % 2 === 0 })
        continue
      }

      // A lit pumpkin warms the soil around it and flickers up now and then.
      const up = on && (hash(px * 7 + step) % 6 === 0)
      const glow = on ? (up ? GLOW_UP : GLOW) : soil(r)
      const row = grid[r]

      if (row !== undefined) {
        const side = on ? GLOW_SIDE : soil(r)

        at(r, px - 1, { ch: ' ', bg: side })
        putWide(row, px, '🎃', { bg: glow })
        at(r, px + 2, { ch: ' ', bg: side })
      }
    }
  }

  // Mist drifts slowly to the right, low over the field: it tints the cells
  // it passes over, and there are more banks as the context fills.
  const banks = 2 + Math.round(full / 20)
  const mistRows = [field - 1, field].filter(r => r >= 0 && r < rows)

  for (let i = 0; i < banks; i += 1) {
    const h = hash(i * 211 + 19)
    const r = mistRows[i % mistRows.length] as number
    const len = 6 + (h % 9)
    const x0 = ((h >>> 8) % w) + step
    const thin = r < field ? MIST_SKY_THIN : MIST_SOIL_THIN
    const thick = r < field ? MIST_SKY : MIST_SOIL

    for (let k = 0; k < len; k += 1) {
      const x = (x0 + k) % w
      const row = grid[r]
      const cell = row?.[x]

      // Keep a pumpkin's glow and whole wide glyphs; tint everything else.
      const keep = cell === undefined || cell.ch === '' || isWide(cell.ch) || [GLOW, GLOW_UP, GLOW_SIDE].includes(cell.bg ?? '')

      if (row !== undefined && cell !== undefined && !keep) {
        row[x] = { ...cell, bg: k < 2 || k >= len - 2 ? thin : thick }
      }
    }
  }

  return grid.map((cells, r) => ({ key: `patch${r}`, cells }))
}
