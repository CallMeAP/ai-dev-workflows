import { fill, hash, put, putText, putWide } from '../cells'
import type { Band, BandRow, Cell, LocalTime } from '../types'

// Ice skating: skaters glide over a frozen lake below a snowy shore with
// pines, lamps and a hot drink stand (Punsch). Calm winter, 7 Jan to Feb.

// Night sky, top to horizon.
const SKY = ['#1b2138', '#20283f', '#262f4a', '#29324e', '#2c3653', '#303a58'] as const
const STAR = '#fff4c2'
const SNOW = '#e6eef5'
const PINE = '#2e8b57'
const FAR_PINE = '#1f5c3a'
const GOLD = '#e3b23c'
const LAMP = '#ffd36b'
const POST = '#5b6478'
const ROOF = '#a33a3a'
const WALL = '#7a4a2a'
const SHUTTER = '#5a3a1f'
const WOOD = '#8b5a2b'
// Aurora: night navy with a little green in it.
const AURORA = ['#1d3340', '#1f3c42'] as const
// The ribbon's soft edge, halfway to the sky.
const AURORA_EDGE = '#1f2e40'
// Far mountains, some with snow.
const RIDGE = '#3b4663'
const CAP = '#7d8ba5'
// The ice: pale blue, smoother bright patches, hairline cracks, skate marks,
// and warm lamp light mirrored in it.
const POND = '#93c1d8'
const SHINE = '#a9d2e4'
const HAIRLINE = '#d4ebf6'
const MARK = '#f6fcff'
// Lamp light on the ice: a warm streak under the lamp, a faint tint beside it.
const GLOW = '#c8d2c0'
const GLOW_SIDE = '#a6c6cc'

type RowName = 'aurora' | 'sky' | 'hills' | 'roof' | 'shore' | 'ice' | 'ice2' | 'bank'

// Which rows to draw for the height we get: shore and ice always; then the
// stand's roof, a second skating lane, sky, mountains, aurora, the near bank.
const layout = (maxRows: number): RowName[] => {
  const all: RowName[][] = [
    ['shore', 'ice'],
    ['roof', 'shore', 'ice'],
    ['roof', 'shore', 'ice', 'ice2'],
    ['sky', 'roof', 'shore', 'ice', 'ice2'],
    ['sky', 'hills', 'roof', 'shore', 'ice', 'ice2'],
    ['aurora', 'sky', 'hills', 'roof', 'shore', 'ice', 'ice2'],
    ['aurora', 'sky', 'hills', 'roof', 'shore', 'ice', 'ice2', 'bank'],
  ]

  return all[Math.min(Math.max(maxRows, 2), 8) - 2] as RowName[]
}

// The stand closes late at night; then only a few skaters are left.
export const isLate = (local: LocalTime | null): boolean => local !== null && (local.hour >= 23 || local.hour < 6)

// What stands along the shore, left of the stand, one per slot.
type Thing = 'pine' | 'lamp' | 'pines' | 'watcher' | 'snowman'
const THINGS: Thing[] = ['pine', 'lamp', 'pines', 'watcher', 'pine', 'lamp', 'snowman', 'pines']
const STAND = 14

// Skaters, in groups that glide together (a child holds on to a penguin).
const LANE0 = [['🧑'], ['👫'], ['👩'], ['🧒'], ['👦'], ['👧'], ['🧓']]
const LANE1 = [['🐧', '🧒'], ['👦'], ['👩'], ['🧑'], ['👨']]

// Shore slots: x of each thing, kept clear of the moon's gap and the stand.
const slots = (columns: number): { x: number; thing: Thing }[] => {
  const standX = columns - STAND - 2
  const moonX = Math.floor(columns * 0.45)
  const out: { x: number; thing: Thing }[] = []
  let i = 0

  for (let x = 2; x + 3 < standX; x += 8 + (hash(x) % 4)) {
    if (x + 3 >= moonX - 1 && x <= moonX + 3) {
      continue
    }
    out.push({ x, thing: THINGS[i % THINGS.length] as Thing })
    i += 1
  }

  return out
}

// Night sky with stars that twinkle slowly.
const skyRow = (columns: number, r: number, bg: string, step: number): Cell[] => {
  const cells = fill(columns, { ch: ' ', bg })

  for (let x = 0; x < columns; x += 1) {
    const h = hash(r * 1000 + x + 5)

    if (h % 19 === 0) {
      cells[x] = { ch: h % 3 === 0 ? '⋆' : '·', color: STAR, bg, dim: (h + step) % 6 !== 0, star: true }
    }
  }

  return cells
}

// Falling snow over the sky rows; more of it as the context fills.
const snowfall = (rows: Cell[][], columns: number, tick: number, fillPct: number): void => {
  const height = rows.length
  if (height === 0) {
    return
  }
  const count = Math.floor(columns * (0.02 + (fillPct / 100) * 0.1))
  const fall = Math.floor(tick / 2)

  for (let k = 0; k < count; k += 1) {
    const offset = hash(k * 31 + 7)
    const y = (fall + offset) % height
    const round = Math.floor((fall + offset) / height)
    const x = hash(k * 7919 + round) % columns
    const row = rows[y] as Cell[]
    const bg = row[x]?.bg

    put(row, x, { ch: offset % 3 === 0 ? '❅' : '·', color: SNOW, bg })
  }
}

// One skating lane: groups glide at one speed, so they never bump into each other.
const lane = (cells: Cell[], columns: number, tick: number, groups: string[][], dir: 1 | -1, period: number, late: boolean): void => {
  const count = late ? 1 : Math.max(2, Math.floor(columns / 18))
  const track = columns + 8
  const moved = dir * Math.floor(tick / period)

  for (let i = 0; i < count; i += 1) {
    const group = groups[(i * 3 + (dir > 0 ? 0 : 1)) % groups.length] as string[]
    const base = Math.floor((i * track) / count) + (hash(i + period) % 3)
    const x = ((((base + moved) % track) + track) % track) - 4

    // Skate marks behind the last one in the group.
    const tail = x - dir * group.length * 2 + (dir > 0 ? 1 : 0)
    put(cells, tail, { ch: '~', color: MARK, bg: cells[tail]?.bg ?? POND, dim: true })
    put(cells, tail - dir, { ch: '·', color: MARK, bg: cells[tail - dir]?.bg ?? POND, dim: true })
    group.forEach((glyph, j) => putWide(cells, x - dir * j * 2, glyph, { bg: POND }))
  }
}

// The ice: smooth patches, hairline cracks, lamp light, a little snow dust.
const iceRow = (columns: number, seed: number, lamps: number[], fillPct: number): Cell[] => {
  const cells = fill(columns, { ch: ' ', bg: POND })

  for (let x = 0; x < columns; x += 1) {
    const h = hash(seed * 977 + x)
    const bg = lamps.includes(x) ? GLOW : lamps.some(l => Math.abs(l - x) === 1) ? GLOW_SIDE : h % 7 === 0 ? SHINE : POND

    cells[x] = { ch: ' ', bg }
    if (lamps.includes(x)) {
      cells[x] = { ch: '╎', color: LAMP, bg }
    } else if (h % 29 === 1) {
      cells[x] = { ch: h % 2 === 0 ? '‿' : '⌒', color: HAIRLINE, bg }
    } else if ((h >>> 8) % 100 < fillPct / 8) {
      cells[x] = { ch: '·', color: MARK, bg }
    }
  }

  return cells
}

export const band: Band = input => {
  const { columns, maxRows, tick, step, local } = input

  if (columns < 24) {
    return null
  }

  const names = layout(maxRows)
  const late = isLate(local)
  const shoreAt = names.indexOf('shore')
  const standX = columns - STAND - 2
  const moonX = Math.floor(columns * 0.45)
  const things = slots(columns)
  const lampXs = things.filter(t => t.thing === 'lamp').map(t => t.x)

  // Sky colours run to the lightest one just behind the shore.
  const skyBg = (r: number): string => SKY[SKY.length - 1 - (shoreAt - r)] ?? SKY[0]

  const rows: Cell[][] = names.map((name, r) => {
    if (name === 'ice' || name === 'ice2') {
      return iceRow(columns, r, name === 'ice' ? lampXs : [], input.fill)
    }
    if (name === 'bank') {
      return fill(columns, { ch: ' ', bg: SNOW })
    }
    if (name === 'shore') {
      return fill(columns, { ch: ' ', bg: SNOW })
    }

    return skyRow(columns, r, skyBg(r), step)
  })

  snowfall(rows.slice(0, shoreAt), columns, tick, input.fill)

  names.forEach((name, r) => {
    const cells = rows[r] as Cell[]
    const bg = name === 'shore' ? SNOW : skyBg(r)

    if (name === 'aurora') {
      // One or two long faint green ribbons with soft edges, drifting one cell every 3 s.
      const ribbons = columns < 100 ? 1 : 2

      for (let k = 0; k < ribbons; k += 1) {
        const len = 12 + (hash(k + 11) % 9)
        const track = columns + len
        const start = ((Math.floor((k * track) / ribbons) + hash(k + 5) % 10 + step) % track) - len

        for (let j = 0; j < len; j += 1) {
          const cell = cells[start + j]
          const edge = j < 2 || j >= len - 2

          if (cell && cell.ch !== '' && cell.ch !== '🌙') {
            cells[start + j] = { ...cell, bg: edge ? AURORA_EDGE : AURORA[k % 2] }
          }
        }
      }
    }
    if (name === 'hills') {
      // Far mountains: little groups of peaks, some with snow.
      for (let x = 1; x < columns; ) {
        const peaks = 1 + (hash(x + 99) % 3)
        const tone = hash(x + 7) % 3 === 0 ? CAP : RIDGE

        if (hash(x + 3) % 4 !== 0) {
          for (let k = 0; k < peaks; k += 1) {
            put(cells, x + k * 2, { ch: '◢', color: tone, bg })
            put(cells, x + k * 2 + 1, { ch: '◣', color: tone, bg })
          }
        }
        x += peaks * 2 + 2 + (hash(x) % 6)
      }
    }
    // The moon, in the highest sky row with room for it.
    if (r === 0 && name !== 'shore') {
      putWide(cells, moonX, '🌙', { bg })
    }
    if (name === 'roof' || name === 'shore') {
      drawShore(cells, name, r === 0, bg, things, standX, late)
    }
    if (name === 'ice') {
      lane(cells, columns, tick, LANE0, 1, 2, late)
    }
    if (name === 'ice2') {
      lane(cells, columns, tick, LANE1, -1, 3, late)
    }
    if (name === 'bank') {
      // A low wooden fence on the near bank, open in the middle.
      const gapFrom = Math.floor(columns / 2) - 3

      for (let x = 0; x < columns; x += 1) {
        if (x >= gapFrom && x < gapFrom + 6) {
          cells[x] = { ch: x % 2 === 0 ? '·' : ' ', color: '#aab4c0', bg: SNOW }
        } else {
          cells[x] = { ch: x % 4 === 0 ? '┼' : '─', color: WOOD, bg: SNOW }
        }
      }
    }
  })

  // The mountains go on below their peaks, behind the shore's tree tips.
  const roofAt = names.indexOf('roof')
  const hills = rows[names.indexOf('hills')]
  if (hills && roofAt > 0) {
    const roofRow = rows[roofAt] as Cell[]
    const sky = skyBg(roofAt)

    hills.forEach((cell, x) => {
      const under = roofRow[x]
      const stand = x >= standX && x < standX + STAND

      if ((cell.ch === '◢' || cell.ch === '◣') && under && under.bg === sky && !stand) {
        roofRow[x] = { ...under, bg: RIDGE }
      }
    })
  }

  // Steam rising from the stand, above its roof, or on the awning when the roof is the top row.
  if (!late && roofAt === 0) {
    const roofRow = rows[0] as Cell[]

    put(roofRow, standX + 9, { ch: ['∘', '°', ' ', ' '][tick % 4] as string, color: SNOW, bg: ROOF, dim: true })
  }
  if (!late && roofAt > 0) {
    const above = rows[roofAt - 1] as Cell[]
    const bg = skyBg(roofAt - 1)
    const puffs = ['∘', '°', '·', ' ']

    put(above, standX + 9, { ch: puffs[tick % 4] as string, color: SNOW, bg, dim: true })
    put(above, standX + 10, { ch: puffs[(tick + 2) % 4] as string, color: SNOW, bg, dim: true })
  }

  return rows.map((cells, r) => ({ key: names[r] as string, cells })) satisfies BandRow[]
}

// The shore: pines, lamps, watchers, a snowman and the drink stand. On the
// roof row the tops (pine tips, lamp heads, the striped awning); on the
// shore row the rest. `top` says the row has nothing above it.
const drawShore = (cells: Cell[], name: 'roof' | 'shore', top: boolean, bg: string, things: { x: number; thing: Thing }[], standX: number, late: boolean): void => {
  const roof = name === 'roof'
  // With no roof row, the shore row shows lamp heads itself.
  const alone = !roof && top

  for (const { x, thing } of things) {
    if (thing === 'pine' || thing === 'pines') {
      put(cells, x, { ch: '◢', color: PINE, bg })
      put(cells, x + 1, { ch: '◣', color: PINE, bg })
      if (thing === 'pines' && !roof) {
        put(cells, x + 2, { ch: '◢', color: FAR_PINE, bg })
        put(cells, x + 3, { ch: '◣', color: FAR_PINE, bg })
      }
    }
    if (thing === 'lamp') {
      if (roof) {
        put(cells, x, { ch: '●', color: LAMP, bg, bold: true })
      } else {
        put(cells, x, alone ? { ch: '¡', color: LAMP, bg, bold: true } : { ch: '│', color: POST, bg })
      }
    }
    if (thing === 'watcher' && !roof) {
      putWide(cells, x, '🧍', { bg })
    }
    if (thing === 'snowman' && !roof) {
      putWide(cells, x, '⛄', { bg })
    }
  }

  if (roof) {
    // Red and white striped awning.
    put(cells, standX, { ch: '◢', color: ROOF, bg })
    for (let k = 1; k < STAND - 1; k += 1) {
      put(cells, standX + k, { ch: ' ', bg: k % 2 === 0 ? SNOW : ROOF })
    }
    put(cells, standX + STAND - 1, { ch: '◣', color: ROOF, bg })

    return
  }

  // The counter: sign, a steaming cup and the vendor; shut late at night.
  put(cells, standX, { ch: '▐', color: WALL, bg })
  put(cells, standX + 1, { ch: ' ', bg: WALL })
  putText(cells, standX + 2, 'PUNSCH', { color: GOLD, bg: WALL, bold: !late, dim: late })
  put(cells, standX + 8, { ch: ' ', bg: WALL })
  if (late) {
    for (let k = 9; k < STAND - 1; k += 1) {
      put(cells, standX + k, { ch: '▒', color: SHUTTER, bg: WALL })
    }
  } else {
    putWide(cells, standX + 9, '☕', { bg: WALL })
    putWide(cells, standX + 11, '🧑', { bg: WALL })
  }
  put(cells, standX + STAND - 1, { ch: '▌', color: WALL, bg })
}
