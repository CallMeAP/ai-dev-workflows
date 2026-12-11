// Lehrerzimmer bei Nacht: the dark school building under the stars. One window
// is still lit: someone works at a laptop, with a cup of tea, and now and then
// stands up to stretch. Envelopes fly in to the window and the inbox counter on
// the ground ticks up. An owl sits in the tree, the street lamp flickers, a
// shooting star crosses the sky, a cat walks past. The school clock shows the Vienna hour.
import { fill, hash, put, putText, putWide } from '../cells'
import type { Band, BandRow, Cell, LocalTime } from '../types'

// Night sky from brand blue, top to the horizon; dusk is a little lighter.
const NIGHT_SKY = ['#08142b', '#0b1a36', '#0e2142', '#11284e', '#142f59'] as const
const DUSK_SKY = ['#0c1f45', '#12306a', '#1a4180', '#235596', '#2d68a8'] as const
const STAR = '#fff4c2'
const MOON = '🌙'
const CLOUD = '#2a3a5c'
const METEOR = '#e8ecff'

// The building: walls from brand grey, roof from brand red.
const WALL = '#33353d'
const WALL_EDGE = '#2a2c33'
const ROOF = '#7a1420'
const PANE = '#1a2238'
const PANE_BAR = '#2c3654'
const PANE_STANDBY = '#2a3d66'
const DOOR = '#23180f'
const GOLD = '#dedc00'
const GREEN = '#68b022'
const PLAQUE = '#B5007C'
const LETTERS = '#c9c7a0'
// The lit window: warm light that shifts a little with the laptop screen.
const WARM = ['#ffd56b', '#ffcf5c', '#ffdb7d'] as const
const CURSOR = '#5a4a20'

// Ground and the things on it.
const GRASS = '#13221a'
const TUFT = '#2f5a2a'
const PATH = '#4c5260'
const POOL = '#3a3a24'
const LAMP = '#ffe9a0'
const POLE = '#8a8f9a'
const TREE = '#1d3b24'
const TRUNK = '#4a3320'
const COUNT = '#e6e6e6'

// The inbox counter starts here.
const BASE = 7
// An envelope may arrive once per PERIOD ticks; its flight takes FLY ticks.
export const PERIOD = 24
export const FLY = 6
// The person at the laptop stretches for STRETCH ticks every REST ticks.
const REST = 40
const STRETCH = 4

const mod = (n: number, m: number): number => ((n % m) + m) % m

// When the envelope of period k lands, or null when that period brings none.
const arrivalOf = (k: number): number | null => (hash(k * 13 + 5) % 4 === 0 ? null : k * PERIOD + 10 + (hash(k * 7 + 3) % 12))

// How many envelopes have arrived by this tick: it only goes up.
export const countAt = (tick: number): number => {
  let count = BASE
  for (let k = 0; k <= Math.floor(tick / PERIOD); k += 1) {
    const at = arrivalOf(k)
    if (at !== null && at <= tick) {
      count += 1
    }
  }

  return count
}

// The flying envelope at this tick: how far along its flight (0 to FLY-1), or null.
export const envelopeAt = (tick: number): number | null => {
  for (const k of [Math.floor(tick / PERIOD), Math.floor(tick / PERIOD) + 1]) {
    const at = arrivalOf(k)
    if (at !== null && tick >= at - FLY && tick < at) {
      return tick - (at - FLY)
    }
  }

  return null
}

// Ticks since the last envelope landed (a large number when long ago).
const sinceArrival = (tick: number): number => {
  for (let k = Math.floor(tick / PERIOD); k >= Math.max(0, Math.floor(tick / PERIOD) - 1); k -= 1) {
    const at = arrivalOf(k)
    if (at !== null && at <= tick) {
      return tick - at
    }
  }

  return 99
}

// Whether the person at the laptop is standing up to stretch.
export const stretchingAt = (tick: number): boolean => mod(tick, REST) >= REST - STRETCH

// Dusk around 17-18 h and 6 h; otherwise night. Without a clock: night.
export const isDusk = (local: LocalTime | null): boolean => local !== null && (local.hour === 17 || local.hour === 18 || local.hour === 6)

// The clock face for the hour (half hours have their own faces); 10 o'clock without a clock.
export const clockOf = (local: LocalTime | null): string => {
  const hour = local === null ? 10 : ((local.hour + 11) % 12) + 1
  const half = local !== null && local.minute >= 30

  return String.fromCodePoint((half ? 0x1f55c : 0x1f550) + hour - 1)
}

type Layer = 'sky' | 'roof' | 'upper' | 'windows' | 'door' | 'ground'

// The layers for a band of this many rows, top to bottom.
const LAYERS: Layer[][] = [
  ['windows'],
  ['sky', 'windows'],
  ['sky', 'windows', 'ground'],
  ['sky', 'roof', 'windows', 'ground'],
  ['sky', 'roof', 'windows', 'door', 'ground'],
  ['sky', 'sky', 'roof', 'windows', 'door', 'ground'],
  ['sky', 'sky', 'sky', 'roof', 'windows', 'door', 'ground'],
  ['sky', 'sky', 'sky', 'roof', 'upper', 'windows', 'door', 'ground'],
]

// Width of the lit window, in cells.
const LIT = 8

export const band: Band = input => {
  const { columns, maxRows, tick, step, fill: full, local } = input

  if (columns < 24) {
    return null
  }

  const layers = LAYERS[Math.min(maxRows, LAYERS.length) - 1] as Layer[]
  const hasGround = layers[layers.length - 1] === 'ground'
  const above = hasGround ? layers.length - 1 : layers.length
  const palette = isDusk(local) ? DUSK_SKY : NIGHT_SKY
  const bgOf = (r: number): string => palette[above <= 1 ? 3 : Math.round((r * 4) / (above - 1))] as string

  // The building sits right of the middle; the left keeps the tree, lamp and counter.
  const bw = Math.max(16, Math.min(64, Math.round(columns * 0.5)))
  const bx = Math.max(7, Math.min(columns - bw - 1, Math.round(columns * 0.6 - bw / 2)))
  const inside = (x: number): boolean => x >= bx && x < bx + bw
  const lx = bx + 2
  const doorX = bx + Math.floor(bw / 2) + 1
  const rowOf = (layer: Layer): number => layers.indexOf(layer)
  const windowsRow = rowOf('windows')

  const rows: Cell[][] = Array.from({ length: above }, (_, r) => fill(columns, { ch: ' ', bg: bgOf(r) }))

  // Stars on open sky; a few twinkle each step.
  rows.forEach((cells, r) => {
    for (let x = 0; x < columns; x += 1) {
      const h = hash(hash(r * 7 + 3) + x)
      if (h % 19 === 0) {
        const ch = h % 5 === 0 ? '✧' : h % 3 === 0 ? '⋆' : '·'
        cells[x] = { ch, color: STAR, bg: bgOf(r), dim: (h + step) % 6 !== 0, star: true }
      }
    }
  })

  // A thin cloud drifting left on the top sky row.
  if (layers[0] === 'sky') {
    const cells = rows[0] as Cell[]
    const x0 = columns - mod(step + Math.floor(columns / 3), columns + 8)
    Array.from('▂▃▃▂').forEach((ch, j) => put(cells, x0 + j, { ch, color: CLOUD, bg: bgOf(0) }))
  }

  // The moon wanders over the left sky through the night.
  if (layers[0] === 'sky') {
    const share = local === null ? 0.3 : mod(local.hour + 6, 24) / 24
    const x = Math.min(bx - 4, Math.round(columns * 0.04 + share * columns * 0.4))
    if (x >= 1) {
      putWide(rows[0] as Cell[], x, MOON, { bg: bgOf(0) })
    }
  }

  // Now and then a shooting star crosses the top sky rows, right to left.
  const skyRows = layers.filter(l => l === 'sky').length
  const meteorK = Math.floor(tick / 43)
  const meteorAge = tick - meteorK * 43 - (hash(meteorK + 77) % 20)
  if (skyRows >= 1 && meteorAge >= 0 && meteorAge < 4) {
    const h = hash(meteorK + 19)
    const r = (h >>> 9) % skyRows
    const head = Math.floor(columns * 0.2) + (h % Math.max(1, Math.floor(columns * 0.6))) - meteorAge * 3
    const cells = rows[r] as Cell[]
    for (let j = 0; j < 4; j += 1) {
      const x = head + j
      if (x >= 0 && x < columns && (cells[x]?.ch === ' ' || cells[x]?.star === true)) {
        cells[x] = { ch: j === 0 ? '✦' : '─', color: METEOR, bg: bgOf(r), dim: j >= 2 }
      }
    }
  }

  // The gable with the school clock, on the sky row right above the roof.
  const roofRow = rowOf('roof')
  const clockX = bx + Math.floor(bw / 2) - 1
  if (roofRow >= 1) {
    const cells = rows[roofRow - 1] as Cell[]
    put(cells, clockX - 3, { ch: '◢', color: ROOF, bg: bgOf(roofRow - 1) })
    for (let x = clockX - 2; x <= clockX + 3; x += 1) {
      put(cells, x, { ch: '█', color: ROOF })
    }
    put(cells, clockX + 4, { ch: '◣', color: ROOF, bg: bgOf(roofRow - 1) })
    putWide(cells, clockX, clockOf(local), { bg: ROOF })
  }

  // The roof: a red band with the word SCHULE when there is room.
  if (roofRow >= 0) {
    const cells = rows[roofRow] as Cell[]
    for (let x = bx - 1; x <= bx + bw; x += 1) {
      put(cells, x, { ch: '▄', color: ROOF, bg: x === bx - 1 || x === bx + bw ? bgOf(roofRow) : ROOF })
    }
    if (bw >= 26) {
      putText(cells, bx + 2, 'SCHULE', { color: LETTERS, bg: ROOF, bold: true })
    }
  }

  // A row of plain windows, three cells each, skipping the span [skipFrom, skipTo).
  const windowRow = (r: number, from: number, skipFrom: number, skipTo: number, standby: number): void => {
    const cells = rows[r] as Cell[]
    let n = 0
    for (let x = from; x + 3 <= bx + bw - 1; x += 5) {
      if (x + 3 > skipFrom && x < skipTo) {
        continue
      }
      const glow = n % 3 === 1 && Math.floor(n / 3) < standby
      const bg = glow ? PANE_STANDBY : PANE
      put(cells, x, { ch: ' ', bg })
      put(cells, x + 1, { ch: '│', color: PANE_BAR, bg })
      put(cells, x + 2, { ch: ' ', bg })
      n += 1
    }
  }

  // Walls on every building row.
  for (const layer of ['upper', 'windows', 'door'] as const) {
    const r = rowOf(layer)
    if (r < 0) {
      continue
    }
    const cells = rows[r] as Cell[]
    for (let x = bx; x < bx + bw; x += 1) {
      cells[x] = { ch: ' ', bg: x === bx || x === bx + bw - 1 ? WALL_EDGE : WALL }
    }
  }

  // The fuller the context, the more computers sleep with a blue glow.
  const standby = Math.floor(full / 34)

  const upperRow = rowOf('upper')
  if (upperRow >= 0) {
    windowRow(upperRow, bx + 2, -1, -1, 0)
  }

  // The lit floor: the Lehrerzimmer window first, then dark classrooms.
  const lit = rows[windowsRow] as Cell[]
  windowRow(windowsRow, lx + LIT + 2, -1, -1, standby)
  const warm = WARM[hash(tick * 3 + 1) % WARM.length] as string
  for (let x = lx; x < lx + LIT; x += 1) {
    put(lit, x, { ch: ' ', bg: warm })
  }
  putWide(lit, lx + 1, stretchingAt(tick) ? '🙆' : '🧑', { bg: warm })
  putWide(lit, lx + 3, '💻', { bg: warm })
  putWide(lit, lx + 5, '☕', { bg: warm })
  if (!stretchingAt(tick) && tick % 2 === 0) {
    put(lit, lx + 7, { ch: '▏', color: CURSOR, bg: warm })
  }

  // The door floor: the door in the middle, the green exit light, the Gütesiegel plaque.
  const doorRow = rowOf('door')
  if (doorRow >= 0) {
    const cells = rows[doorRow] as Cell[]
    windowRow(doorRow, bx + 2, doorX - 1, doorX + 6, 0)
    for (let x = doorX; x < doorX + 4; x += 1) {
      put(cells, x, { ch: ' ', bg: DOOR })
    }
    put(cells, doorX + 3, { ch: '·', color: GOLD, bg: DOOR, bold: true })
    if (inside(doorX + 5) && cells[doorX + 5]?.bg === WALL) {
      put(cells, doorX + 5, { ch: '◉', color: PLAQUE, bg: WALL })
    }
    const over = rows[doorRow - 1] as Cell[]
    for (const x of [doorX + 1, doorX + 2]) {
      if (over[x]?.bg === WALL && over[x]?.ch === ' ') {
        put(over, x, { ch: '▬', color: GREEN, bg: WALL })
      }
    }
  }

  // The inbox counter: bottom left; bright for a moment after an envelope lands.
  const count = countAt(tick)
  const landed = sinceArrival(tick)
  const fresh = landed <= 2

  // The envelope flies from the left to the lit window.
  const flight = envelopeAt(tick)
  const counterText = ` ${count}`
  const counterRow = hasGround ? -1 : windowsRow
  const startX = counterRow === windowsRow ? 3 + counterText.length : 1
  // Drawn last, so it flies in front of the lamp and the tree.
  const drawEnvelope = (): void => {
    if (flight !== null) {
      const endX = lx - 2
      const x = Math.min(endX, Math.round(startX + ((endX - startX) * (flight + 1)) / FLY))
      const cell = lit[x]
      const under = cell?.ch === '█' ? (cell.color ?? WALL) : (cell?.bg ?? bgOf(windowsRow))
      putWide(lit, x, '📩', { bg: under })
    }
  }

  // A sparkle over the window when an envelope lands.
  if (fresh && windowsRow >= 1) {
    const cells = rows[windowsRow - 1] as Cell[]
    const x = lx + 3
    putWide(cells, x, '✨', { bg: cells[x]?.ch === '█' ? ROOF : (cells[x]?.bg ?? bgOf(windowsRow - 1)) })
  }

  const drawCounter = (cells: Cell[], bg: string): void => {
    putWide(cells, 0, '📥', { bg })
    putText(cells, 2, counterText, { color: fresh ? GOLD : COUNT, bg, bold: fresh })
  }

  const result: BandRow[] = rows.map((cells, r) => ({ key: `night${r}`, cells }))

  if (!hasGround) {
    drawEnvelope()
    drawCounter(lit, bgOf(windowsRow))

    return result
  }

  const g = above
  const ground = fill(columns, { ch: ' ', bg: GRASS })
  // Tufts of grass, the same each redraw.
  for (let x = 0; x < columns; x += 1) {
    const h = hash(x * 17 + 9)
    if (h % 9 === 0) {
      ground[x] = { ch: h % 2 === 0 ? ',' : '"', color: TUFT, bg: GRASS }
    }
  }
  // The path from the door.
  for (let x = doorX; x < doorX + 4; x += 1) {
    put(ground, x, { ch: '░', color: PATH, bg: GRASS })
  }

  // The street lamp left of the building: head, pole, a pool of light. It flickers now and then.
  const lampX = bx - 3
  const flicker = hash(tick * 11 + 2) % 13 === 0
  if (lampX >= 8) {
    for (let x = lampX - 2; x <= lampX + 2; x += 1) {
      put(ground, x, { ch: ' ', bg: flicker ? GRASS : POOL })
    }
    put(ground, lampX, { ch: '┴', color: POLE, bg: flicker ? GRASS : POOL })
    if (g >= 2) {
      const head = rows[g - 2] as Cell[]
      put(head, lampX, { ch: '◓', color: LAMP, bg: bgOf(g - 2), dim: flicker, bold: !flicker })
      put(rows[g - 1] as Cell[], lampX, { ch: '│', color: POLE, bg: bgOf(g - 1) })
    } else {
      put(rows[g - 1] as Cell[], lampX, { ch: '◓', color: LAMP, bg: bgOf(g - 1), dim: flicker, bold: !flicker })
    }
  }

  // The tree with the owl, between the counter and the lamp.
  const treeX = Math.floor((8 + lampX) / 2) - 2
  if (g >= 2 && lampX >= 8 && treeX >= 8 && treeX + 4 <= lampX - 1) {
    const top = rows[g - 2] as Cell[]
    const low = rows[g - 1] as Cell[]
    put(top, treeX, { ch: '◢', color: TREE, bg: bgOf(g - 2) })
    put(top, treeX + 1, { ch: '█', color: TREE })
    put(top, treeX + 2, { ch: '█', color: TREE })
    put(top, treeX + 3, { ch: '◣', color: TREE, bg: bgOf(g - 2) })
    putWide(top, treeX + 1, '🦉', { bg: TREE })
    put(low, treeX, { ch: '◥', color: TREE, bg: bgOf(g - 1) })
    put(low, treeX + 1, { ch: '█', color: TREE })
    put(low, treeX + 2, { ch: '█', color: TREE })
    put(low, treeX + 3, { ch: '◤', color: TREE, bg: bgOf(g - 1) })
    put(ground, treeX + 1, { ch: '▐', color: TRUNK, bg: GRASS })
    put(ground, treeX + 2, { ch: '▌', color: TRUNK, bg: GRASS })
  }

  // A cat strolls along the ground, right to left.
  const catX = columns - 2 - mod(Math.floor(tick / 2) + 11, columns + 6)
  if (catX > 3 + counterText.length && catX + 1 < columns) {
    putWide(ground, catX, '🐈', { bg: ground[catX]?.bg ?? GRASS })
  }

  drawEnvelope()
  drawCounter(ground, GRASS)
  result.push({ key: 'ground', cells: ground })

  return result
}
