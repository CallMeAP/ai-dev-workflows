import { fill, hash, put, putText, putWide } from '../cells'
import type { Band, BandRow, Cell } from '../types'

// Halloween: a crooked house on a hill under a full moon. Bats circle the
// moon, the windows flicker, the gate creaks open and shut, and now and then
// a friendly ghost drifts by. More context, more fog on the hill.

// Night sky, top to horizon.
const SKY = ['#1b2138', '#20283f', '#262f4a', '#29324e', '#2c3653', '#303a58'] as const
const STAR = '#fff4c2'
const ROOF = '#352a48'
const WALL = '#4b4163'
const PLANK = '#2e2642'
const DOOR = '#15111f'
const GOLD = '#e3b23c'
const HILL = '#232b2a'
const GRASS = '#1d2523'
const GRASS_TIP = '#3c4a3a'
const IRON = '#7a7f8c'
const STONE = '#8a8fa0'
const FOG = '#b9b4d0'
const FAR_BAT = '#0f1222'
const CREAK = '#aab4c0'
// Candle light in the windows: each window keeps its own colour.
const LIT = ['#ffb347', '#ffd36b', '#ff8c1a'] as const
const DARK = '#16121f'

const MOON = '🌕'
const BAT = '🦇'
const GHOST = '👻'
const PUMPKIN = '🎃'

// The house, one string per row. Legend:
// / \ roof edges, R roof, T tower wall, W wall, x loose plank,
// w window, D door, K door knob, C chimney, space = sky.
const BIG = [
  '  /\\                 ',
  ' /RR\\         C      ',
  ' TwwT /RRRRRRRCRRR\\  ',
  ' TTTT/RRRRRRRRRRRRR\\ ',
  ' TwwTWWwwWWWxWWWwwWW ',
  ' TTTTWWWxWWWDKWWWWWW ',
] as const
const MID = [
  ' /\\    /RRRRRCRR\\  ',
  ' TwT /RRRRRRRRRRR\\ ',
  ' TwTWWwwWWDDWWxwwW ',
] as const
const SMALL = [' /\\ /RRRRRRCR\\ ', ' TwTWwWWDDWxwW '] as const
// One row only: just the wall.
const WALLS = [SMALL[1]] as const

const mod = (n: number, m: number): number => ((n % m) + m) % m

export const band: Band = input => {
  const { columns, maxRows, tick, step, fill: full, local } = input

  if (columns < 24) {
    return null
  }

  const total = Math.min(maxRows, 9)
  const ground = total >= 3 ? 1 : 0
  const above = total - ground
  const house = above >= 6 ? BIG : above >= 3 ? MID : above >= 2 ? SMALL : WALLS
  const top = above - house.length
  const bottom = above - 1
  const width = house[0].length
  const houseX = Math.max(1, Math.min(columns - width - 1, Math.round(columns * 0.6 - width / 2)))
  const houseEnd = houseX + width
  // The witching hour: the ghost comes out every time.
  const witching = local !== null && local.hour < 3

  // Sky colour per row, lighter towards the horizon.
  const bgOf = (r: number): string => SKY[above <= 1 ? 5 : Math.round((r * 5) / (above - 1))] as string
  const rows: Cell[][] = Array.from({ length: above }, (_, r) => fill(columns, { ch: ' ', bg: bgOf(r) }))
  // Open sky: blank or a star, so bats and the ghost may fly over stars.
  const sky = (r: number, x: number): boolean => {
    const cell = rows[r]?.[x]
    return cell !== undefined && cell.bg === bgOf(r) && (cell.ch === ' ' || cell.ch === '·' || cell.ch === '⋆')
  }

  // A few stars, the same each redraw; one in a while twinkles.
  rows.forEach((cells, r) => {
    for (let x = 0; x < columns; x += 1) {
      const h = hash(hash(r + 13) + x)
      if (h % 29 === 0) {
        cells[x] = { ch: h % 3 === 0 ? '·' : '⋆', color: STAR, bg: bgOf(r), dim: (h + step) % 6 !== 0, star: true }
      }
    }
  })

  // The hill: a slope up to the house on its bottom row.
  if (above >= 2) {
    const cells = rows[bottom] as Cell[]
    const bg = bgOf(bottom)
    const from = Math.max(0, houseX - 5)
    const to = Math.min(columns - 1, houseEnd + 4)
    for (let x = from; x <= to; x += 1) {
      cells[x] = x === from ? { ch: '◢', color: HILL, bg } : x === to ? { ch: '◣', color: HILL, bg } : { ch: ' ', bg: HILL }
    }
  }

  // The house.
  house.forEach((line, i) => {
    const r = top + i
    const cells = rows[r] as Cell[]
    const bg = bgOf(r)
    const look: Record<string, Cell> = {
      '/': { ch: '◢', color: ROOF, bg },
      '\\': { ch: '◣', color: ROOF, bg },
      R: { ch: '█', color: ROOF },
      C: { ch: '█', color: PLANK },
      T: { ch: '│', color: PLANK, bg: WALL },
      W: { ch: ' ', bg: WALL },
      x: { ch: '╱', color: PLANK, bg: WALL },
      D: { ch: ' ', bg: DOOR },
      K: { ch: '·', color: GOLD, bg: DOOR },
    }

    Array.from(line).forEach((ch, j) => {
      const x = houseX + j
      if (ch === 'w') {
        // Both cells of one window share a colour; each window flickers on its own.
        const pane = i * 100 + (line[j - 1] === 'w' ? j - 1 : j)
        const flicker = hash(pane * 17 + tick) % 9 === 0
        // Now and then a candle goes out for a while.
        const off = hash(pane * 31 + step) % 23 === 0
        put(cells, x, off ? { ch: '▒', color: PLANK, bg: DARK } : { ch: '█', color: LIT[(hash(pane) >>> 3) % 3] as string, dim: flicker })
      } else if (ch === ' ' && i === house.length - 1 && above >= 2) {
        // Below the house the hill goes on.
        put(cells, x, { ch: ' ', bg: HILL })
      } else if (look[ch] !== undefined) {
        put(cells, x, look[ch] as Cell)
      }
    })
  })
  const door = houseX + (house[house.length - 1] ?? '').indexOf('D')

  // The full moon, top left, with bats circling it.
  const moonX = Math.max(1, Math.round(columns * 0.14))
  const moonRow = above >= 6 ? 2 : above >= 4 ? 1 : 0
  putWide(rows[moonRow] as Cell[], moonX, MOON, { bg: bgOf(moonRow) })
  const reach = Math.max(3, Math.min(10, houseX - moonX - 4))
  const bats = above >= 4 ? 3 : 2
  for (let k = 0; k < bats; k += 1) {
    const angle = tick * 0.35 + (k * Math.PI * 2) / bats
    const x = moonX + Math.round(Math.cos(angle) * reach)
    // Round the moon's row; with the moon on top they dip one row below it.
    const r = moonRow > 0 ? moonRow + Math.round(Math.sin(angle) * moonRow) : Math.round((Math.min(bottom, 1) * (1 + Math.sin(angle))) / 2)
    if (sky(r, x) && sky(r, x + 1)) {
      putWide(rows[r] as Cell[], x, BAT, { bg: bgOf(r) })
    }
  }
  // Far bats over the roof, flapping.
  for (let k = 0; k < (columns >= 70 ? 3 : 1); k += 1) {
    const r = top >= 1 ? mod(k, top) : 0
    const x = houseX + 3 + k * 4 + mod(Math.floor((tick + k * 3) / 2), 6)
    if (sky(r, x)) {
      put(rows[r] as Cell[], x, { ch: (tick + k) % 2 === 0 ? 'v' : '⌒', color: FAR_BAT, bg: bgOf(r) })
    }
  }

  // The friendly ghost: now and then it rises from behind the house and drifts away.
  const cycle = Math.floor(tick / 40)
  const t = mod(tick, 40)
  if (t < 16 && (witching || hash(cycle * 7 + 3) % 3 !== 0)) {
    const room = columns - houseEnd - 2
    const drift = Math.floor(t / 3)
    const x = room >= 6 ? houseEnd + 1 + Math.min(drift, room - 3) : Math.max(0, houseX - 3 - drift)
    const rise = Math.floor(t / 4)
    const bob = t % 4 === 3 ? 1 : 0
    const r = Math.max(0, Math.min(bottom, bottom - 1 - rise + bob))
    if (sky(r, x) && sky(r, x + 1)) {
      putWide(rows[r] as Cell[], x, GHOST, { bg: bgOf(r) })
    }
  }

  // Fog creeping over the hill: more as the context fills. Only on blank
  // cells of the given colours, so never on the house.
  const misty = (cells: Cell[], r: number, open: string[]): void => {
    for (let x = 0; x < columns; x += 1) {
      const cell = cells[x] as Cell
      const h = hash(x * 41 + r * 7)
      if (cell.ch === ' ' && open.includes(cell.bg ?? '') && h % 100 < full * 0.5 && mod(x + Math.floor(step / 2), 9) < 5) {
        cells[x] = { ch: '~', color: FOG, bg: cell.bg, dim: true }
      }
    }
  }
  if (above >= 2) {
    misty(rows[bottom] as Cell[], bottom, [HILL, bgOf(bottom)])
  }

  const result: BandRow[] = rows.map((cells, r) => ({ key: `house${r}`, cells }))

  // The yard: grass, gravestones, a fence with a creaking gate below the door and a pumpkin.
  if (ground === 1) {
    const cells = fill(columns, { ch: ' ', bg: GRASS })
    for (let x = 0; x < columns; x += 1) {
      const h = hash(x * 53 + 9)
      if (h % 7 === 0) {
        cells[x] = { ch: '"', color: GRASS_TIP, bg: GRASS }
      } else if (h % 23 === 1 && (x < houseX - 6 || x > houseEnd + 6)) {
        cells[x] = { ch: 'Π', color: STONE, bg: GRASS }
      }
    }
    misty(cells, above, [GRASS])
    // The fence, with the gate in the middle.
    for (let x = door - 6; x <= door + 7; x += 1) {
      put(cells, x, { ch: mod(x - door, 2) === 0 ? '┼' : '─', color: IRON, bg: GRASS })
    }
    // Gate: shut most of the time, swinging open and back now and then.
    const swing = mod(tick, 24)
    const leaves = swing === 9 || swing === 13 ? ['╲', '╱'] : swing >= 10 && swing <= 12 ? [' ', ' '] : ['╫', '╫']
    put(cells, door - 1, { ch: '║', color: IRON, bg: GRASS })
    put(cells, door, { ch: leaves[0] as string, color: IRON, bg: GRASS })
    put(cells, door + 1, { ch: leaves[1] as string, color: IRON, bg: GRASS })
    put(cells, door + 2, { ch: '║', color: IRON, bg: GRASS })
    if (swing >= 9 && swing <= 13 && door + 14 < columns) {
      putText(cells, door + 9, 'creak', { color: CREAK, bg: GRASS, dim: true })
    }
    // The pumpkin sits on the grass just left of the fence.
    putWide(cells, door - 9, PUMPKIN, { bg: GRASS })
    result.push({ key: 'yard', cells })
  }

  return result
}
