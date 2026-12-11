import { fill, hash, put, putWide } from '../cells'
import type { Band, Cell, LocalTime } from '../types'

// Easter egg hunt: the Osterhase hops across the garden and hides coloured
// eggs in the grass; the kids follow with baskets and pick them up. At night
// the kids are in bed and the bunny hides the eggs alone, by moonlight.

// Day sky (as the desktop's day sky), and the village's night sky.
const DAY_SKY = ['#4a6b96', '#5274a0', '#5b7ea9', '#6488b2', '#6d91ba', '#779bc2'] as const
const NIGHT_SKY = ['#1b2138', '#20283f', '#262f4a', '#29324e', '#2c3653', '#303a58'] as const
const STAR = '#fff4c2'
const CLOUD = '#4a5a82'
const GRASS = '#2f6b35'
const NIGHT_GRASS = '#24502c'
const TUFT = '#5fa35a'
const HEDGE = '#245c32'
const FENCE = '#dfe6ee'
const BLOSSOM = '#e8a3c0'
const PETAL = '#fff4f8'
const TRUNK = '#5a3a22'
const ROOF = '#a33a3a'
const WALL = '#7a4a2a'
const DOOR = '#3a2212'
const WINDOW = '#ffd36b'
// Egg colours: the bulb colours plus two spring pastels.
const EGGS = ['#d7263d', '#e3b23c', '#9fd8ef', '#c45ab3', '#f29ac0', '#7fd36b'] as const
const KIDS = ['👧', '🧒', '👦'] as const
// Columns between two kids.
const KID_GAP = 9
const MAX_ROWS = 7
const SHED = 7

// Night from 21:00 to 05:59; no clock reads as day.
export const isNight = (local: LocalTime | null): boolean => local !== null && (local.hour >= 21 || local.hour < 6)

// Where the hunt is. Everyone walks along one endless track; the column is
// the track position modulo the loop, so each one leaves on the right and
// comes back in from the left. `bunnyAt` and `kidsAt` are track positions,
// `bunny` and `kids` columns (lead kid first), `lap` the bunny's lap, which
// picks new hiding places each time round.
export const hunt = (
  w: number,
  tick: number,
): { loop: number; bunnyAt: number; kidsAt: number[]; bunny: number; kids: number[]; lap: number } => {
  const lead = Math.max(14, Math.round(w * 0.35))
  const loop = w + 3 * KID_GAP + 6
  // One cell every 1.5 s; the start puts everyone in the garden at tick 0.
  const u = Math.floor(tick / 2) + Math.round(w * 0.25) + 10
  const bunnyAt = u + lead
  const kidsAt = KIDS.map((_, k) => u - 2 - k * KID_GAP)
  const col = (t: number): number => (t % loop) - 2

  return { loop, bunnyAt, kidsAt, bunny: col(bunnyAt), kids: kidsAt.map(col), lap: Math.floor(bunnyAt / loop) }
}

// Where on the track an egg of this lap lies.
export const eggAt = (loop: number, lap: number, x: number): number => lap * loop + x + 2

// The eggs of this lap: column, colour and which kid picks it up.
// The fuller the context, the more eggs are hidden.
export const eggsOf = (w: number, lap: number, fillPct: number): { x: number; color: string; kid: number }[] => {
  const every = 7 - Math.round((Math.min(100, Math.max(0, fillPct)) / 100) * 4)
  const eggs: { x: number; color: string; kid: number }[] = []

  for (let x = 1; x < w - 1; x += 1) {
    const h = hash(x * 7 + lap * 131 + 5)

    if (h % every === 0 && eggs.at(-1)?.x !== x - 1) {
      eggs.push({ x, color: EGGS[(h >>> 5) % EGGS.length] as string, kid: eggs.length % KIDS.length })
    }
  }

  return eggs
}

export const band: Band = input => {
  const { columns: w, tick, step, local } = input

  if (w < 24) {
    return null
  }

  const night = isNight(local)
  const rows = Math.min(input.maxRows, MAX_ROWS)
  const ground = rows - 1
  // From three rows on, a row of its own for the fence; in two rows the
  // fence is the lower half of the sky row.
  const fenceRow = rows >= 3 ? rows - 2 : -1
  const palette = night ? NIGHT_SKY : DAY_SKY
  const sky = (r: number): string => palette[Math.round((r * (palette.length - 1)) / Math.max(1, rows - 2))] as string
  const grass = night ? NIGHT_GRASS : GRASS

  const grid: Cell[][] = []

  for (let r = 0; r < rows; r += 1) {
    grid.push(fill(w, { ch: ' ', bg: r === ground ? grass : r === fenceRow ? HEDGE : sky(r) }))
  }

  // The colour behind cell (r, x); a full block counts as its own colour.
  const bgAt = (r: number, x: number): string | undefined => {
    const cell = grid[r]?.[x]

    return cell?.bg ?? (cell?.ch === '█' ? cell.color : undefined)
  }
  const at = (r: number, x: number, cell: Cell): void => {
    const row = grid[r]

    if (row !== undefined) {
      put(row, x, cell)
    }
  }
  // A thing drawn over the scene keeps the colour behind it.
  const over = (r: number, x: number, cell: Cell): void => at(r, x, { ...cell, bg: bgAt(r, x) })
  const wide = (r: number, x: number, ch: string): void => {
    const row = grid[r]

    if (row !== undefined) {
      putWide(row, x, ch, { bg: bgAt(r, x) })
    }
  }

  // Stars at night, a few drifting clouds by day, in the open sky rows.
  const skyRows = rows >= 3 ? fenceRow - 1 : 0
  for (let r = 0; r < skyRows; r += 1) {
    for (let x = 0; x < w; x += 1) {
      const h = hash(r * 997 + x * 13)

      if (night && h % 15 === 0) {
        over(r, x, { ch: h % 3 === 0 ? '⋆' : '·', color: STAR, dim: ((h >>> 4) + step) % 6 !== 0 })
      }
    }
  }
  if (!night && skyRows >= 1) {
    const clouds = Math.max(1, Math.floor(w / 45))

    for (let i = 0; i < clouds; i += 1) {
      const h = hash(i * 41 + 9)
      const r = (h >>> 6) % skyRows
      // One cell every 12 s.
      const x0 = ((h % w) + Math.floor(step / 4)) % (w + 8) - 6

      // Two sky rows give a puffy cloud over two half rows; one row a low hump.
      if (skyRows >= 2) {
        const top = r % (skyRows - 1)

        ;['▗', '▄', '▄', '▖'].forEach((ch, j) => over(top, x0 + 1 + j, { ch, color: CLOUD }))
        ;['▀', '▀', '▀', '▀', '▀', '▀'].forEach((ch, j) => over(top + 1, x0 + j, { ch, color: CLOUD }))
      } else {
        ;['▟', '█', '█', '▙'].forEach((ch, j) => over(r, x0 + 1 + j, { ch, color: CLOUD }))
      }
    }
  }

  // The fence: white pickets on a rail in front of the hedge, tips above.
  const tipsRow = rows >= 3 ? fenceRow - 1 : 0
  for (let x = 0; x < w; x += 1) {
    if (rows >= 3) {
      at(fenceRow, x, x % 3 === 0 ? { ch: '█', color: FENCE } : { ch: '─', color: FENCE, bg: HEDGE, dim: true })
      over(tipsRow, x, x % 3 === 0 ? { ch: '▄', color: FENCE } : hash(x * 19) % 3 === 0 ? { ch: '▄', color: HEDGE } : { ch: ' ' })
    } else {
      // Two rows: the hedge and the picket tips line the bottom of the sky.
      over(0, x, { ch: '▄', color: x % 3 === 0 ? FENCE : HEDGE })
    }
  }

  // A blossoming tree on the left, from four rows on: a round crown with
  // white blossoms, the trunk in the fence row. In three rows it would not
  // read as a tree, so it is left out.
  const tx = Math.max(1, Math.round(w * 0.05))
  if (rows >= 4) {
    const crown = Math.min(3, fenceRow)

    for (let i = 0; i < crown; i += 1) {
      const r = fenceRow - 1 - i
      const top = i === crown - 1
      const bottom = i === 0 && crown >= 2

      for (let j = 0; j < 7; j += 1) {
        const edge = j === 0 || j === 6
        const x = tx + j

        // The top and bottom rows are narrower, so the crown looks round.
        if ((top || bottom) && edge) {
          continue
        }
        if (top) {
          over(r, x, { ch: j === 1 ? '▗' : j === 5 ? '▖' : '▄', color: BLOSSOM })
        } else if (bottom && (j === 1 || j === 5)) {
          over(r, x, { ch: j === 1 ? '▝' : '▘', color: BLOSSOM })
        } else if (edge) {
          over(r, x, { ch: j === 0 ? '▐' : '▌', color: BLOSSOM })
        } else {
          at(r, x, hash(r * 31 + j * 7) % 2 === 0 ? { ch: '•', color: PETAL, bg: BLOSSOM } : { ch: ' ', bg: BLOSSOM })
        }
      }
    }
    at(fenceRow, tx + 3, { ch: '█', color: TRUNK })
  }

  // A garden shed on the right, from three rows on: roof, wall, door, window.
  const shedX = w - SHED - 2
  if (rows >= 3) {
    over(fenceRow - 1, shedX, { ch: '◢', color: ROOF })
    for (let i = 1; i < SHED - 1; i += 1) {
      at(fenceRow - 1, shedX + i, { ch: '█', color: ROOF })
    }
    over(fenceRow - 1, shedX + SHED - 1, { ch: '◣', color: ROOF })
    for (let i = 1; i < SHED - 1; i += 1) {
      at(fenceRow, shedX + i, { ch: ' ', bg: WALL })
    }
    at(fenceRow, shedX + 2, { ch: '▐', color: DOOR, bg: WALL })
    at(fenceRow, shedX + 4, { ch: '█', color: WINDOW })
  }

  // The sun by day, the moon at night, high on the right.
  // Kept left of the shed roof at narrow widths.
  const sunX = Math.min(Math.round(w * 0.72), shedX - 3)
  wide(0, sunX, night ? '🌙' : '🌞')

  // A butterfly flutters along the sky row above the fence by day.
  if (!night && rows >= 3) {
    const bx = (Math.floor(tick / 3) + Math.round(w * 0.3)) % w
    const r = Math.max(0, fenceRow - 1 - ((tick >> 1) % 2))
    // Not over the sun, the shed or the tree, so it never takes their colour.
    const clear = Math.abs(bx - sunX) > 2 && (bx < shedX - 1 || bx > shedX + SHED) && (bx < tx - 1 || bx > tx + 7)

    if (clear) {
      wide(r, bx, '🦋')
    }
  }

  // The lawn: grass tufts, a few flowers.
  for (let x = 0; x < w; x += 1) {
    const h = hash(x * 17 + 3)

    if (h % 4 === 0) {
      over(ground, x, { ch: h % 2 === 0 ? ',' : '"', color: TUFT, dim: night })
    }
  }
  const flowers = new Set<number>()
  for (let x = 2; x < w - 2; x += 1) {
    if (hash(x * 1013 + 71) % 13 === 0 && !flowers.has(x - 1) && !flowers.has(x - 2)) {
      flowers.add(x)
      wide(ground, x, hash(x) % 2 === 0 ? '🌷' : '🌼')
    }
  }

  // The eggs: hidden where the bunny has been in its last loop, gone once
  // their kid has come by. Last lap's eggs lie right of the bunny until it
  // passes them again.
  const { loop, bunnyAt, kidsAt, bunny, kids, lap } = hunt(w, tick)
  for (const l of [lap - 1, lap]) {
    for (const egg of eggsOf(w, l, input.fill)) {
      const t = eggAt(loop, l, egg.x)
      const picked = !night && (kidsAt[egg.kid] ?? 0) >= t
      const near = [...flowers].some(f => egg.x === f || egg.x === f + 1)

      if (t < bunnyAt && t > bunnyAt - loop && !picked && !near) {
        over(ground, egg.x, { ch: hash(egg.x) % 3 === 0 ? '◓' : '●', color: egg.color, bold: true })
      }
    }
  }

  // The kids, each with a basket, behind the bunny; a kid and basket show
  // only when both fit.
  if (!night) {
    kids.forEach((x, k) => {
      if (x >= 0 && x + 4 <= w) {
        wide(ground, x, KIDS[k] as string)
        wide(ground, x + 2, '🧺')
      }
    })
  }

  // The Osterhase: a little hop up every few ticks, onto the hedge (or the
  // sky in two rows), never onto a picket's colour.
  const hop = tick % 4 === 0 && rows >= 2
  const hopRow = grid[ground - 1]
  if (hop && hopRow !== undefined) {
    putWide(hopRow, bunny, '🐇', { bg: rows >= 3 ? HEDGE : sky(0) })
  } else {
    wide(ground, bunny, '🐇')
  }

  return grid.map((cells, r) => ({ key: `egg${r}`, cells }))
}
