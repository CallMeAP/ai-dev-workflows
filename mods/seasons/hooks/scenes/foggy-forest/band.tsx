import { fill, hash, isWide, put, putWide } from '../cells'
import type { Band, BandRow, Cell } from '../types'

// Misty autumn: a quiet forest in the mist. Tall dark trunks in front, pale
// ones far back, fog drifting slowly between them, a lantern on a post with
// a warm glow, leaves on the floor. More context, thicker fog.

// Night sky, top to horizon.
const SKY = ['#1b2138', '#20283f', '#262f4a', '#29324e', '#2c3653', '#303a58'] as const
const FOG = '#8f9ab0'
const FOG_NEAR = '#b4bdcc'
const FAR_TRUNK = '#3e4966'
const NEAR_TRUNK = '#1d1712'
const NEAR_BARK = '#2b2119'
const BRANCH = '#3a2c20'
const FLOOR = '#2a241e'
const POST = '#5a3a20'
const CAP = '#4a2c14'
const GLOW = '#d9b27a'
// The lantern light flickers a little.
const WARM = ['#ffd36b', '#ffc85a', '#ffdb80'] as const
const LEAVES = ['#b5651d', '#c98a2b', '#8b3a1f', '#a0522d'] as const

const OWL = '🦉'
const MUSHROOM = '🍄'

const mod = (n: number, m: number): number => ((n % m) + m) % m

const part = (c: string, i: number): number => parseInt(c.slice(1 + i * 2, 3 + i * 2), 16)

// Mixes two #rrggbb colours: t = 0 gives a, t = 1 gives b.
const mix = (a: string, b: string, t: number): string =>
  `#${[0, 1, 2].map(i => Math.round(part(a, i) + (part(b, i) - part(a, i)) * t).toString(16).padStart(2, '0')).join('')}`

// Rough brightness of a #rrggbb colour.
const light = (c: string): number => part(c, 0) + part(c, 1) + part(c, 2)

// Smooth fog density, 0..1, for cell x on row r at drift t. Long waves and a small
// shift per row, so the fog lies in soft horizontal banks, not diagonal blocks.
const haze = (x: number, r: number, t: number, seed: number): number =>
  (Math.sin((x + t) / 9.7 + r * 0.22 + seed) + Math.sin((x - t * 0.5) / 17.3 + r * 0.12 + seed * 2)) / 4 + 0.5

// The colour a cell shows behind a fog glyph.
const behind = (cell: Cell): string => (cell.ch === '█' ? (cell.color ?? SKY[0]) : (cell.bg ?? SKY[0]))

export const band: Band = input => {
  const { columns, maxRows, tick, step, fill: full, local } = input

  if (columns < 24) {
    return null
  }

  const total = Math.min(maxRows, 9)
  const ground = total >= 2 ? 1 : 0
  const forest = total - ground
  const night = local === null || local.hour >= 17 || local.hour < 7
  const thick = full / 100

  // Sky colour per forest row, lighter towards the floor.
  const bgOf = (r: number): string => SKY[forest <= 1 ? 4 : Math.round(1 + (r * 4) / (forest - 1))] as string
  const rows: Cell[][] = Array.from({ length: forest }, (_, r) => fill(columns, { ch: ' ', bg: bgOf(r) }))
  const floor = fill(columns, { ch: ' ', bg: FLOOR })

  // The lantern stands a little left of the middle.
  const lampX = Math.round(columns * 0.3)
  const lampRow = forest >= 2 ? forest - 2 : forest - 1

  // Near trunks: two cells wide, never on the lantern.
  const near: number[] = []
  for (let x = 2 + (hash(columns) % 4); x < columns - 1; x += 10 + (hash(x * 13 + 7) % 8)) {
    if (Math.abs(x - lampX) > 4) {
      near.push(x)
    }
  }
  const isNear = (x: number): boolean => near.some(n => x === n || x === n + 1)

  // Far trunks: thin, pale, fading into the fog lower down.
  for (let x = 1 + (hash(columns + 3) % 3); x < columns; x += 3 + (hash(x * 7 + 1) % 4)) {
    if (isNear(x) || isNear(x - 1) || isNear(x + 1) || Math.abs(x - lampX) <= 1) {
      continue
    }
    rows.forEach((cells, r) => {
      put(cells, x, { ch: '█', color: mix(FAR_TRUNK, bgOf(r), 0.2 + (0.5 * r) / Math.max(1, forest)) })
    })
  }

  // Fog only tints a cell towards the fog colour, in small steps, so bank edges stay soft.
  const drawFog = (cells: Cell[], x: number, value: number, color: string): void => {
    const cell = cells[x] as Cell
    const t = Math.round(Math.min(0.45, Math.max(0, (value - 0.5) * 0.9)) / 0.05) * 0.05
    if (t <= 0 || cell.ch === '' || isWide(cell.ch)) {
      return
    }
    if (cell.ch === '█') {
      cells[x] = { ...cell, color: mix(cell.color ?? SKY[0], color, t) }
    } else {
      cells[x] = { ...cell, bg: mix(cell.bg ?? SKY[0], color, t) }
    }
  }
  const back = Math.floor(tick / 3)
  rows.forEach((cells, r) => {
    const depth = forest <= 1 ? 0.6 : r / (forest - 1)
    for (let x = 0; x < columns; x += 1) {
      drawFog(cells, x, haze(x, r, back, 1) + depth * 0.18 + thick * 0.22 - 0.08, FOG)
    }
  })

  // Near trunks with a few bare branches.
  near.forEach(x => {
    rows.forEach((cells, r) => {
      put(cells, x, { ch: '█', color: NEAR_TRUNK })
      put(cells, x + 1, { ch: '█', color: NEAR_BARK })
      if (r < forest - 1 && hash(x * 31 + r) % 4 === 0) {
        put(cells, x - 1, { ch: '╲', color: BRANCH, bg: behind(cells[x - 1] ?? { ch: ' ' }) })
      }
      if (r < forest - 1 && hash(x * 37 + r) % 4 === 1) {
        put(cells, x + 2, { ch: '╱', color: BRANCH, bg: behind(cells[x + 2] ?? { ch: ' ' }) })
      }
    })
  })

  // At night an owl sits on a branch of the tree nearest the right third.
  const owlTree = near.reduce<number | undefined>(
    (best, x) => (x > lampX + 6 && (best === undefined || Math.abs(x - columns * 0.72) < Math.abs(best - columns * 0.72)) ? x : best),
    undefined,
  )
  if (night && forest >= 4 && owlTree !== undefined && owlTree + 5 < columns) {
    const r = 1
    const owlRow = rows[r] as Cell[]
    putWide(owlRow, owlTree + 2, OWL, { bg: behind(owlRow[owlTree + 2] as Cell) })
    const perch = rows[r + 1] as Cell[]
    for (let x = owlTree + 2; x <= owlTree + 4; x += 1) {
      put(perch, x, { ch: '▀', color: BRANCH, bg: behind(perch[x] as Cell) })
    }
  }

  // A few leaves drift down, slowly, between the trees.
  if (forest >= 2) {
    const count = Math.max(2, Math.round(columns / 22))
    for (let k = 0; k < count; k += 1) {
      const h = hash(k * 11 + 5)
      const fall = Math.floor((tick + (h % 9)) / 3)
      const r = mod((h >>> 6) % forest + fall, forest)
      const x = mod((h % columns) + Math.round(Math.sin((fall + k) / 2) * 1.5), columns)
      const cell = (rows[r] as Cell[])[x] as Cell
      if (cell.ch === ' ') {
        put(rows[r] as Cell[], x, { ch: k % 3 === 0 ? '•' : '·', color: LEAVES[h % 4] as string, bg: behind(cell) })
      }
    }
  }

  // Thin fog in front, low down, over the near trunks too.
  const front = Math.floor(tick / 2)
  rows.forEach((cells, r) => {
    if (r < forest - 2) {
      return
    }
    for (let x = 0; x < columns; x += 1) {
      drawFog(cells, x, haze(x, r, -front, 4) - 0.18 + thick * 0.2, FOG_NEAR)
    }
  })

  // The forest floor: fallen leaves, a mushroom, mist lying on the ground.
  if (ground === 1) {
    for (let x = 0; x < columns; x += 1) {
      const h = hash(x * 17 + 3)
      if (h % 100 < 30) {
        floor[x] = { ch: h % 3 === 0 ? '•' : '·', color: LEAVES[(h >>> 4) % 4] as string, bg: FLOOR }
      }
    }
    near.forEach(x => {
      put(floor, x, { ch: '▀', color: NEAR_TRUNK, bg: FLOOR })
      put(floor, x + 1, { ch: '▀', color: NEAR_BARK, bg: FLOOR })
    })
    for (let x = 0; x < columns; x += 1) {
      drawFog(floor, x, haze(x, 9, -front, 7) - 0.3 + thick * 0.24, FOG_NEAR)
    }
    // The mushroom goes in after the mist, on the mist colour of its spot.
    const shroom = near.find(x => x > lampX + 3 && x + 4 < columns)
    if (columns >= 60 && shroom !== undefined) {
      putWide(floor, shroom + 2, MUSHROOM, { bg: behind(floor[shroom + 2] as Cell) })
    }
  }

  // The lantern: a warm light on a post, with a soft glow around it. The glow only ever brightens.
  const lit = WARM[hash(step * 7 + 1) % 3] as string
  const glowAt = (cells: Cell[], x: number, s: number): void => {
    const cell = cells[x]
    if (cell === undefined || s <= 0 || cell.ch === '' || isWide(cell.ch) || cell.ch === '█') {
      return
    }
    const old = cell.bg ?? FLOOR
    const bg = mix(old, GLOW, s * (night ? 0.35 : 0.2))
    if (light(bg) > light(old)) {
      cells[x] = { ...cell, bg }
    }
  }
  const all = ground === 1 ? [...rows, floor] : rows
  all.forEach((cells, r) => {
    const dy = Math.abs(r - lampRow)
    for (let dx = -5; dx <= 5; dx += 1) {
      glowAt(cells, lampX + dx, 1 - Math.hypot(dx, dy * 2.2) / 6)
    }
  })
  const lampCells = rows[lampRow] as Cell[]
  put(lampCells, lampX, { ch: '●', color: lit, bg: mix(behind(lampCells[lampX] ?? { ch: ' ' }), GLOW, night ? 0.45 : 0.3), bold: night, dim: !night })
  if (lampRow >= 1) {
    const above = rows[lampRow - 1] as Cell[]
    put(above, lampX, { ch: '▄', color: CAP, bg: above[lampX]?.bg ?? bgOf(lampRow - 1) })
  }
  for (let r = lampRow + 1; r < all.length; r += 1) {
    const cells = all[r] as Cell[]
    put(cells, lampX, { ch: '│', color: POST, bg: cells[lampX]?.bg ?? FLOOR })
  }

  const result: BandRow[] = rows.map((cells, r) => ({ key: `fog${r}`, cells }))
  if (ground === 1) {
    result.push({ key: 'floor', cells: floor })
  }

  return result
}
