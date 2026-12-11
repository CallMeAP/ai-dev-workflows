// Santa's workshop in the terminal band: elves at their benches, toys on a
// conveyor belt, a wrapping station, Santa checking the list, and the
// reindeer outside the open door. Snow on the window sill and the pile of
// finished presents grow with the context fill.
import { fill, hash, put, putText, putWide } from '../cells'
import type { Band, BandInput, Cell } from '../types'

const SKY = ['#1b2138', '#20283f', '#262f4a', '#29324e', '#2c3653', '#303a58']
const STAR = '#fff4c2'
const SNOW = '#e6eef5'
const PATH = '#aab4c0'
const GOLD = '#e3b23c'
const LAMP = '#ffd36b'
const BULBS = ['#d7263d', '#2e8b57', '#e3b23c', '#9fd8ef', '#c45ab3']
const PINE = '#2e8b57'

const BEAM = '#3a2212'
const WALL = '#4a3324'
const BENCH = '#55392a'
const BELT = '#2b2d38'
const FLOOR = '#5e3d26'
const FRAME = '#2a1a0e'
const STABLE = '#6a4529'
const ROOF = '#a33a3a'

const TOYS = ['🧸', '🚂', '🪀', '🪁', '🧩', '🎲', '🪆', '🤖', '🚗', '🏀']
const TOOLS = ['🔨', '🪚', '🔧', '🎨']
const NAMES = ['Anna', 'Ben', 'Lea', 'Max', 'Mia', 'Noah', 'Emma', 'Paul', 'Lena', 'Finn', 'Ida', 'Tom']

// Which rows to draw, top to bottom, for each height.
const LAYOUTS: readonly (readonly Kind[])[] = [
  ['bench'],
  ['bench', 'belt'],
  ['lights', 'bench', 'belt'],
  ['lights', 'wall', 'bench', 'belt'],
  ['lights', 'wall', 'bench', 'belt', 'floor'],
  ['lights', 'sign', 'wall', 'bench', 'belt', 'floor'],
]

type Kind = 'lights' | 'sign' | 'wall' | 'bench' | 'belt' | 'floor'

// Where each part of the room sits across the row.
type Plan = {
  columns: number
  list: number // width of Santa's desk at the left (0 = none)
  door: number // first column of the open door at the right
  wrap: number // column of the wrapping elf
  benches: number[] // column of each bench elf
}

const plan = (columns: number): Plan => {
  const doorWidth = columns >= 100 ? 16 : columns >= 60 ? 12 : 8
  const list = columns >= 70 ? 14 : columns >= 40 ? 7 : 0
  const door = columns - doorWidth
  const wrap = door - 10
  const room = wrap - list
  const count = Math.max(0, Math.floor(room / 11))
  const gap = count > 0 ? room / count : 0
  const benches = Array.from({ length: count }, (_, i) => list + Math.floor(i * gap + (gap - 8) / 2))

  return { columns, list, door, wrap, benches }
}

// The open door: a dark frame on both sides, the night outside in between.
const inDoor = (p: Plan, x: number): boolean => x > p.door && x < p.columns - 1
const isFrame = (p: Plan, x: number): boolean => x === p.door || x === p.columns - 1

// The window above Santa's desk.
const inWindow = (p: Plan, x: number): boolean => p.list > 0 && x >= 1 && x <= p.list - 2

// Falling snow outside: one flake per few cells, moving down one row a tick.
const flake = (x: number, row: number, tick: number): boolean => hash(x * 31 + ((row - tick) % 997 + 997) * 7) % 9 === 0

// The night outside the door or window, for one row (0 = highest).
const outside = (cells: Cell[], x: number, row: number, input: BandInput): void => {
  const bg = SKY[Math.min(row + 2, SKY.length - 1)] as string

  if (flake(x, row, input.tick)) {
    cells[x] = { ch: '·', color: SNOW, bg }
  } else if (hash(x * 13 + row) % 17 === 0) {
    cells[x] = { ch: '⋆', color: STAR, bg, dim: (hash(x) + input.step) % 4 !== 0 }
  } else {
    cells[x] = { ch: ' ', bg }
  }
}

// The ceiling beam with a garland of bulbs that glow in turn.
const lightsRow = (p: Plan, input: BandInput): Cell[] => {
  const cells = fill(p.columns, { ch: '─', color: '#1f5c3a', bg: BEAM })

  for (let x = 1; x < p.columns; x += 4) {
    const i = (x - 1) / 4
    const lit = (i + input.step + input.phase) % 3 !== 0

    cells[x] = { ch: '●', color: BULBS[i % BULBS.length] as string, bg: BEAM, dim: !lit }
  }

  return cells
}

// The upper wall: the title, lamps, and the top of the window and door.
const signRow = (p: Plan, input: BandInput, row: number): Cell[] => {
  const cells = fill(p.columns, { ch: ' ', bg: WALL })
  const title = "✶ SANTA'S WORKSHOP ✶"
  const from = p.list + 1
  const span = p.wrap + 6 - from

  if (span >= title.length + 2) {
    putText(cells, from + Math.floor((span - title.length) / 2), title, { color: GOLD, bg: WALL, bold: true })
  }
  for (let x = from + 2; x < p.wrap + 6; x += 22) {
    if (cells[x]?.ch === ' ' && cells[x + 1]?.ch === ' ') {
      cells[x] = { ch: '●', color: LAMP, bg: WALL, dim: (input.step + x) % 7 === 0 }
    }
  }
  room(cells, p, input, row)

  return cells
}

// The lower wall: shelves of finished toys, the window sill with snow.
const wallRow = (p: Plan, input: BandInput, row: number): Cell[] => {
  const cells = fill(p.columns, { ch: '▁', color: '#7a4a2a', bg: WALL })

  for (let x = p.list + 3; x + 1 < p.wrap + 6; x += 6) {
    if (hash(x) % 3 !== 0) {
      putWide(cells, x, TOYS[hash(x) % TOYS.length] as string, { bg: WALL })
    }
  }
  room(cells, p, input, row)
  stableRoof(cells, p)

  // Snow drifts onto the sill as the context fills.
  if (p.list > 0) {
    const inner = p.list - 2
    const deep = Math.round((Math.min(100, Math.max(0, input.fill)) / 100) * inner)

    for (let x = 1; x <= deep; x += 1) {
      cells[x] = { ch: '▄', color: SNOW, bg: cells[x]?.bg ?? SKY[3] }
    }
  }

  return cells
}

// Window, window frame and door on the wall rows.
const room = (cells: Cell[], p: Plan, input: BandInput, row: number): void => {
  for (let x = 0; x < p.columns; x += 1) {
    if (inDoor(p, x) || inWindow(p, x)) {
      outside(cells, x, row, input)
    } else if (isFrame(p, x) || (p.list > 0 && (x === 0 || x === p.list - 1))) {
      cells[x] = { ch: ' ', bg: FRAME }
    }
  }
}

// The workbenches: elves at work, Santa with the list, the wrapping elf and
// the reindeer outside.
const benchRow = (p: Plan, input: BandInput, row: number): Cell[] => {
  const { tick, step } = input
  const cells = fill(p.columns, { ch: ' ', bg: WALL })

  // Santa checks one name after another.
  if (p.list > 0) {
    putWide(cells, 1, '🎅', { bg: WALL })
    putWide(cells, 3, '📜', { bg: WALL })
    const name = NAMES[step % NAMES.length] as string
    const checked = tick % 4 >= 2

    if (p.list >= 14) {
      putText(cells, 6, name, { color: '#f4e4c1', bg: WALL })
      putText(cells, 6 + name.length + 1, checked ? '✓' : '?', { color: checked ? PINE : PATH, bg: WALL, bold: checked })
    } else {
      putText(cells, 5, checked ? '✓' : '·', { color: PINE, bg: WALL, bold: true })
    }
  }

  // Too narrow for a desk: Santa stands at the left edge.
  if (p.list === 0 && (p.benches[0] ?? p.wrap) >= 3) {
    putWide(cells, 0, '🎅', { bg: WALL })
  }

  // Each elf works on a toy; the tool and a spark take turns.
  p.benches.forEach((x, i) => {
    const hit = (tick + i) % 2 === 0
    const toy = TOYS[(hash(i) + Math.floor(step / 3)) % TOYS.length] as string

    putWide(cells, x, '🧝', { bg: WALL })
    putWide(cells, x + 2, TOOLS[i % TOOLS.length] as string, { bg: WALL })
    put(cells, x + 4, { ch: hit ? '✶' : '·', color: hit ? GOLD : PATH, bg: WALL, dim: !hit })
    putWide(cells, x + 5, toy, { bg: WALL })
  })

  // The wrapping elf, with ribbon and a roll of paper.
  if (p.wrap >= 0) {
    putWide(cells, p.wrap, '🧝', { bg: WALL })
    putWide(cells, p.wrap + 2, '🎀', { bg: WALL })
    put(cells, p.wrap + 4, { ch: '▒', color: tick % 2 === 0 ? '#d7263d' : PINE, bg: WALL })
  }

  // Outside the door: reindeer in the stable, one gets a carrot now and then.
  for (let x = 0; x < p.columns; x += 1) {
    if (inDoor(p, x)) {
      outside(cells, x, row, input)
    } else if (isFrame(p, x)) {
      cells[x] = { ch: ' ', bg: FRAME }
    }
  }
  const inside = p.door + 1

  for (let x = inside; x < inside + stableWidth(p); x += 1) {
    cells[x] = { ch: ' ', bg: STABLE }
  }

  putWide(cells, inside + 1, '🦌', { bg: STABLE })
  if (stableWidth(p) >= 11) {
    putWide(cells, inside + 6, '🦌', { bg: STABLE })
    if (step % 4 < 2) {
      putWide(cells, inside + 4, '🥕', { bg: STABLE })
    }
    putWide(cells, inside + 9, '🌾', { bg: STABLE })
  } else if (stableWidth(p) >= 6) {
    putWide(cells, inside + 4, step % 4 < 2 ? '🥕' : '🌾', { bg: STABLE })
  }

  return cells
}

// The stable outside the door leaves a strip of night sky beside it.
const stableWidth = (p: Plan): number => Math.min(p.columns - 2 - p.door - 3, 12)

// The stable roof outside, above the reindeer, with snow on it.
const stableRoof = (cells: Cell[], p: Plan): void => {
  const inside = p.door + 1
  const width = stableWidth(p)

  for (let x = inside; x < inside + width; x += 1) {
    const edge = x === inside ? '◢' : x === inside + width - 1 ? '◣' : ''

    cells[x] = edge ? { ch: edge, color: ROOF, bg: cells[x]?.bg ?? SKY[3] } : { ch: '▄', color: ROOF, bg: SNOW }
  }
}

// The conveyor belt: toys travel right; past the wrapping elf they are presents.
const beltRow = (p: Plan, input: BandInput, pile: boolean): Cell[] => {
  const { tick, step } = input
  const cells = fill(p.columns, { ch: ' ', bg: BENCH })
  const start = p.list
  const end = p.door - 1
  const length = end - start

  for (let x = start; x < end; x += 1) {
    cells[x] = { ch: (((x - tick) % 3) + 3) % 3 === 0 ? '·' : '─', color: '#6b6f80', bg: BELT }
  }
  if (length > 4) {
    // Toys about 9 cells apart, spread evenly so the last never runs onto the first.
    const count = Math.max(1, Math.floor(length / 9))

    for (let k = 0; k < count; k += 1) {
      const travelled = Math.round((k * length) / count) + tick
      const x = start + (travelled % length)
      const lap = Math.floor(travelled / length)

      if (x + 1 < end) {
        const glyph = x >= p.wrap + 2 ? '🎁' : (TOYS[hash(k * 101 + lap) % TOYS.length] as string)

        putWide(cells, x, glyph, { bg: BELT })
      }
    }
  }

  // Santa's desk with the long list rolling out.
  if (p.list > 0) {
    const out = 1 + (step % (p.list - 3))

    for (let x = 1; x < p.list - 1; x += 1) {
      cells[x] = x <= out ? { ch: '≡', color: '#8a7a5a', bg: '#f4e4c1' } : { ch: ' ', bg: BENCH }
    }
  }

  // Without a floor row the finished presents pile up at the end of the belt.
  if (pile) {
    presents(cells, p, input.fill, BELT)
  }
  snowGround(cells, p, true)

  return cells
}

// The floor: sawdust, an elf carrying presents out, the pile by the door.
const floorRow = (p: Plan, input: BandInput): Cell[] => {
  const cells = fill(p.columns, { ch: ' ', bg: FLOOR })

  for (let x = 0; x < p.door; x += 1) {
    if (hash(x * 7 + 3) % 11 === 0) {
      cells[x] = { ch: '·', color: '#c9a36b', bg: FLOOR }
    }
  }
  // An elf walks a present from below the belt to the pile, then starts again.
  const from = Math.max(0, p.wrap - 6)
  const to = p.door - 4 - 2 * pileCount(input.fill)
  const at = from + (input.tick % Math.max(1, to - from + 1))

  if (at >= 0) {
    putWide(cells, at, '🧝', { bg: FLOOR })
    putWide(cells, at + 2, '🎁', { bg: FLOOR })
  }
  presents(cells, p, input.fill, FLOOR)
  snowGround(cells, p, false)

  return cells
}

// More finished presents by the door as the context fills.
const pileCount = (fillLevel: number): number => Math.round((Math.min(100, Math.max(0, fillLevel)) / 100) * 3)

const presents = (cells: Cell[], p: Plan, fillLevel: number, bg: string): void => {
  for (let i = 0; i < pileCount(fillLevel); i += 1) {
    putWide(cells, p.door - 2 - i * 2, '🎁', { bg })
  }
}

// Snow on the ground outside the door, with hoof prints.
const snowGround = (cells: Cell[], p: Plan, tree: boolean): void => {
  for (let x = 0; x < p.columns; x += 1) {
    if (inDoor(p, x)) {
      cells[x] = hash(x * 5 + 1) % 5 === 0 ? { ch: '∘', color: PATH, bg: SNOW } : { ch: ' ', bg: SNOW }
    } else if (isFrame(p, x)) {
      cells[x] = { ch: ' ', bg: FRAME }
    }
  }
  if (tree && p.columns - 2 - p.door >= 14) {
    putWide(cells, p.columns - 4, '🌲', { bg: SNOW })
  }
}

export const band: Band = input => {
  const { columns, maxRows } = input

  if (columns < 24) {
    return null
  }
  const p = plan(columns)
  const kinds = LAYOUTS[Math.min(Math.max(1, maxRows), LAYOUTS.length) - 1] as readonly Kind[]
  const hasFloor = kinds.includes('floor')

  return kinds.map((kind, row) => {
    const cells =
      kind === 'lights'
        ? lightsRow(p, input)
        : kind === 'sign'
          ? signRow(p, input, row)
          : kind === 'wall'
            ? wallRow(p, input, row)
            : kind === 'bench'
              ? benchRow(p, input, row)
              : kind === 'belt'
                ? beltRow(p, input, !hasFloor)
                : floorRow(p, input)

    return { key: `workshop-${kind}`, cells }
  })
}
