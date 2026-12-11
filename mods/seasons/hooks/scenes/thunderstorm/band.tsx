import { fill, hash, put } from '../cells'
import type { Band, BandRow, Cell } from '../types'

// Summer thunderstorm in the evening: dark clouds drift over green hills,
// rain falls in slanted curtains, lightning flashes now and then, and a house
// with warm windows sits on the hill. More context, heavier rain and bigger puddles.

// Night sky, top to horizon.
const SKY = ['#1b2138', '#20283f', '#262f4a', '#29324e', '#2c3653', '#303a58'] as const
// Storm clouds, dark to light, and lit by a flash.
const CLOUD = ['#2c3350', '#353d5b', '#3f4866'] as const
const CLOUD_LIT = ['#434d72', '#4e5980', '#5a658e'] as const
// All cloud shades, dark to bright: a flash lifts a cell a few steps up.
const SHADES = [...CLOUD, ...CLOUD_LIT] as const
const BOLT = '#fff4c2'
const RAIN = '#8a9cc0'
const HILL_FAR = '#1d3833'
const HILL = '#24503a'
const MEADOW = '#1e3d2d'
const GRASS = '#3f7a52'
const PUDDLE = '#2f4a63'
const RIPPLE = '#9fd8ef'
const ROOF = '#a33a3a'
const WALL = '#7a4a2a'
const DOOR = '#3a2212'
const GOLD = '#e3b23c'
const TREE = '#2e6b45'
const TRUNK = '#4a2c14'
// The window light; one colour per window, changing a little each step.
const WARM = ['#ffd36b', '#ffc85a', '#ffdb80'] as const
const WINDOW_DARK = '#3a2a1a'
// Meadow lit by the windows.
const MEADOW_WARM = '#34442c'

// The house, one string per row. Legend: / \ roof edges, R roof, C chimney,
// W wall, w window, D door, K door knob, L lamp, space = nothing.
// The chimney stands on the row above the roof, over the C.
const SMALL = ['/RRRRRRRRRRRR\\', ' WwwWLDDWWwwW '] as const
const BIG = [
  '   /RRRRRRRRRRCR\\  ',
  ' /RRRRRRRRRRRRRRRR\\',
  '  WwwWWWLDDWWWWwwW ',
  '  WwwWWWWDKWWWWwwW ',
] as const
const WALLS = [SMALL[1]] as const

// Lightning comes in cycles of 12 ticks (9 s); three cycles in four have a flash.
const CYCLE = 12

const mod = (n: number, m: number): number => ((n % m) + m) % m

// Whether this tick shows a bolt: 2 = bright, 1 = fading, 0 = none.
export const flashAt = (tick: number): number => {
  const cycle = Math.floor(tick / CYCLE)
  const h = hash(cycle * 13 + 7)

  if (h % 4 === 0) {
    return 0
  }
  const at = mod(tick, CYCLE) - (h % (CYCLE - 2))

  return at === 0 ? 2 : at === 1 ? 1 : 0
}

export const band: Band = input => {
  const { columns, maxRows, tick, step, fill: full, local } = input

  if (columns < 24) {
    return null
  }

  const total = Math.min(maxRows, 8)
  const ground = total >= 3 ? 1 : 0
  const house = total >= 6 ? BIG : total >= 2 ? SMALL : WALLS
  const above = total - ground
  const houseTop = above - house.length
  const cloudRows = total >= 7 ? 2 : total >= 4 ? 1 : 0
  const hillRows = total >= 6 ? 2 : 1
  const width = house[0].length
  const houseX = Math.max(1, Math.min(columns - width - 1, Math.round(columns * 0.68 - width / 2)))
  const late = local !== null && local.hour < 5
  const flash = flashAt(tick)
  const drift = Math.floor(tick / 8)

  // Sky colour per row, lighter towards the horizon.
  const bgOf = (r: number): string => SKY[above <= 1 ? 5 : Math.round((r * 5) / (above - 1))] as string
  const rows: Cell[][] = Array.from({ length: above }, (_, r) => fill(columns, { ch: ' ', bg: bgOf(r) }))

  // Where a bolt may strike: away from the house and its trees.
  const lefts = houseX - 10 >= 2 ? houseX - 10 - 2 : -1
  const rights = columns - 3 - (houseX + width + 8)
  const bh = hash(Math.floor(tick / CYCLE) * 31 + 5)
  const boltX = (): number => {
    if (flash === 0) {
      return -1
    }
    // Mostly on the left; on the right when the left has no room.
    if (lefts >= 0 && (rights < 0 || bh % 3 !== 0)) {
      return 2 + (bh % (lefts + 1))
    }
    if (rights >= 0) {
      return houseX + width + 8 + (bh % (rights + 1))
    }

    return -1
  }
  const bolt = boltX()

  // Cloud thickness at x, 0 to 1, drifting left slowly.
  const cloud = (x: number, r: number): number => {
    const u = x + drift

    return 0.5 + 0.3 * Math.sin(u * 0.17 + r) + 0.2 * Math.sin(u * 0.41 + r * 2)
  }
  // How lit a cloud cell is by the bolt: 0 none, 1 to 3 closer.
  const litAt = (x: number): number => (bolt < 0 ? 0 : Math.max(0, 3 - Math.floor(Math.abs(x - bolt) / (flash === 2 ? 3 : 6))))

  // Full cloud rows at the top.
  for (let r = 0; r < cloudRows; r += 1) {
    const cells = rows[r] as Cell[]
    for (let x = 0; x < columns; x += 1) {
      const n = cloud(x, r)
      const tone = n > 0.65 ? 2 : n > 0.4 ? 1 : 0
      const lit = litAt(x)

      // Lit cells keep the cloud's own light and dark parts.
      cells[x] = { ch: ' ', bg: SHADES[Math.min(5, tone + lit)] as string }
    }
  }

  // The ragged underside of the clouds; none over the house and its trees
  // when that row is also the roof row.
  const edge = cloudRows
  if (edge < above - 1) {
    const cells = rows[edge] as Cell[]
    for (let x = 0; x < columns; x += 1) {
      const nearHouse = edge >= houseTop && x >= houseX - 6 && x <= houseX + width + 5
      if (!nearHouse && cloud(x, edge) > (cloudRows > 0 ? 0.55 : 0.7)) {
        const lit = litAt(x)
        cells[x] = { ch: '▀', color: SHADES[lit] as string, bg: bgOf(edge) }
      }
    }
  }

  // Hills: the far ridge, then the near hill in front of it.
  const level = (x: number, seed: number): number =>
    Math.round(1 + 0.8 * Math.sin(x * 0.09 + seed) + 0.5 * Math.sin(x * 0.23 + seed * 2))
  const near = above - 1
  const far = hillRows === 2 ? above - 2 : -1
  for (let x = 0; x < columns; x += 1) {
    const farLevel = far >= 0 ? level(x, 4.1) : 0
    if (far >= 0 && farLevel >= 1) {
      const cells = rows[far] as Cell[]
      cells[x] = farLevel >= 2 ? { ch: '█', color: HILL_FAR } : { ch: '▄', color: HILL_FAR, bg: bgOf(far) }
    }
    const behind = far >= 0 && farLevel >= 1 ? HILL_FAR : bgOf(near)
    // With no meadow row the hill always reaches the band floor.
    const nearLevel = ground === 0 ? Math.max(1, level(x, 1.3)) : level(x, 1.3)
    const cells = rows[near] as Cell[]
    cells[x] =
      nearLevel >= 2 ? { ch: '█', color: HILL } : nearLevel === 1 ? { ch: '▄', color: HILL, bg: behind } : { ch: ' ', bg: behind }
  }

  // The bolt: a zigzag from the clouds down until it hits the hill.
  // Always bold and pale yellow, a look the rain never has.
  // The bolt's column in each row, or -1.
  const boltAt = rows.map(() => -1)
  if (bolt >= 0) {
    let x = bolt
    let down = hash(bh) % 2 === 0
    for (let r = cloudRows; r < above; r += 1) {
      const cells = rows[r] as Cell[]
      const cell = cells[x]
      if (cell === undefined) {
        break
      }
      const ch = down ? '╲' : '╱'
      // On a full hill cell the bolt strikes into the hill.
      const bg = cell.ch === '█' ? (cell.color ?? HILL) : (cell.bg ?? bgOf(r))

      put(cells, x, { ch, color: BOLT, bg, bold: true })
      boltAt[r] = x
      // The bolt stops where it meets the hill.
      if (cell.ch === '█' || cell.ch === '▄') {
        break
      }
      // Keep going the same way, or turn: the next glyph must join this one.
      const turn = hash(bh + r * 17) % 3 === 0
      if (down) {
        x = turn ? x : x + 1
      } else {
        x = turn ? x : x - 1
      }
      down = turn ? !down : down
    }
  }

  // A round tree left of the house, and one right of it when there is room.
  const tree = (x: number): void => {
    if (house === WALLS) {
      put(rows[near] as Cell[], x + 1, { ch: '●', color: TREE, bg: rows[near]?.[x + 1]?.bg ?? MEADOW })

      return
    }
    const crown = house === BIG ? ['▄██▄', '▀██▀'] : ['▟██▙']
    crown.forEach((line, i) => {
      const r = near - crown.length + i
      const cells = rows[r] as Cell[]
      Array.from(line).forEach((ch, j) => {
        const bg = cells[x + j]?.bg ?? HILL
        put(cells, x + j, ch === '█' ? { ch, color: TREE } : { ch, color: TREE, bg })
      })
    })
    const cells = rows[near] as Cell[]
    put(cells, x + 1, { ch: '▐', color: TRUNK, bg: cells[x + 1]?.bg ?? HILL })
    put(cells, x + 2, { ch: '▌', color: TRUNK, bg: cells[x + 2]?.bg ?? HILL })
  }
  tree(houseX - 5)
  if (houseX + width + 6 < columns) {
    tree(houseX + width + 1)
  }

  // The house.
  const windows: number[] = []
  house.forEach((line, i) => {
    const r = houseTop + i
    const cells = rows[r] as Cell[]
    const bg = bgOf(r)
    const look: Record<string, Cell> = {
      '/': { ch: '◢', color: ROOF, bg },
      '\\': { ch: '◣', color: ROOF, bg },
      R: { ch: '█', color: ROOF },
      C: { ch: '█', color: ROOF },
      W: { ch: ' ', bg: WALL },
      L: { ch: '¡', color: GOLD, bg: WALL, bold: true },
      D: { ch: ' ', bg: DOOR },
      K: { ch: '·', color: GOLD, bg: DOOR },
    }

    Array.from(line).forEach((ch, j) => {
      const x = houseX + j
      if (ch === 'w') {
        // Late at night only the right window still glows.
        const right = j > width / 2
        const lit = !late || right
        put(cells, x, { ch: '█', color: lit ? (WARM[hash(step * 7 + (right ? 1 : 0)) % 3] as string) : WINDOW_DARK })
        if (i === house.length - 1) {
          windows.push(x)
        }
      } else if (look[ch] !== undefined) {
        put(cells, x, look[ch] as Cell)
      }
      // The chimney, only where there is open sky above the roof.
      if (ch === 'C' && i === 0 && r - 1 >= cloudRows) {
        put(rows[r - 1] as Cell[], x, { ch: '▐', color: '#8d96a6', bg: bgOf(r - 1) })
      }
    })
  })

  // Rain: slanted drops falling left, thicker in curtains that drift along.
  // A drop at (x, r) moves to (x - 1, r + 1) each tick.
  const rainy = new Set<string>([...SKY, HILL_FAR])
  const base = 0.05 + full * 0.0015
  rows.forEach((cells, r) => {
    for (let x = 0; x < columns; x += 1) {
      const cell = cells[x] as Cell
      // No rain right next to the bolt, so the bolt stands out.
      const byBolt = boltAt[r] === x - 1 || boltAt[r] === x + 1
      if (cell.ch !== ' ' || !rainy.has(cell.bg ?? '') || byBolt) {
        continue
      }
      // u and r - tick stay the same while a drop falls, so a drop keeps its look.
      const u = x + r
      const curtain = 0.5 + 0.5 * Math.sin((u + drift) * 0.13)
      const drop = hash(u * 131 + (r - tick) * 977)
      if (drop % 1000 < 1000 * base * (0.3 + 1.4 * curtain)) {
        cells[x] = { ch: '╱', color: RAIN, bg: cell.bg, dim: (drop >>> 10) % 3 !== 0 }
      }
    }
  })

  const result: BandRow[] = rows.map((cells, r) => ({ key: `storm${r}`, cells }))

  // The wet meadow: grass, puddles with ripples, splashes, and warm light under the windows.
  if (ground === 1) {
    const cells = fill(columns, { ch: ' ', bg: MEADOW })
    for (let x = 0; x < columns; x += 1) {
      const h = hash(x * 41 + 3)
      if (h % 7 === 0) {
        cells[x] = { ch: h % 2 === 0 ? ',' : '"', color: GRASS, bg: MEADOW }
      }
    }
    windows.forEach(x => {
      for (let d = -1; d <= 1; d += 1) {
        put(cells, x + d, { ch: ' ', bg: MEADOW_WARM })
      }
    })
    const door = houseX + (house[house.length - 1] ?? '').indexOf('D')
    put(cells, door, { ch: '░', color: '#aab4c0', bg: MEADOW_WARM })
    put(cells, door + 1, { ch: '░', color: '#aab4c0', bg: MEADOW_WARM })

    // Puddles, away from the house; wider as the context fills.
    const size = 2 + Math.floor(full / 25)
    for (let p = 0; p < Math.ceil(columns / 20); p += 1) {
      const x = hash(p * 53 + 11) % (columns - size)
      if (x + size >= houseX - 1 && x <= houseX + width) {
        continue
      }
      for (let d = 0; d < size; d += 1) {
        const ripple = mod(tick + d + p, 4)
        put(cells, x + d, { ch: ripple === 0 ? '∘' : ripple === 2 ? '~' : ' ', color: RIPPLE, bg: PUDDLE, dim: ripple !== 0 })
      }
    }

    // Splashes where drops land.
    for (let x = 0; x < columns; x += 1) {
      const cell = cells[x] as Cell
      if (cell.ch === ' ' && cell.bg === MEADOW && hash(x * 7 + tick * 131) % 1000 < 400 * base) {
        cells[x] = { ch: '˙', color: RAIN, bg: MEADOW }
      }
    }
    result.push({ key: 'meadow', cells })
  }

  return result
}
