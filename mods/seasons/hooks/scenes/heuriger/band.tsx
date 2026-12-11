// The Heuriger band: a wine tavern garden on a summer day and evening. String lights
// over wooden tables, guests with wine, an accordion player, vineyards on the
// hill, the whitewashed house, and the Buschen hung over the gate.
// From midnight to 06:00 the Heuriger is closed: no guests, lights off.
import { fill, hash, put, putText, putWide } from '../cells'
import type { Band, BandRow, Cell, LocalTime } from '../types'

// Day: a summer blue, lighter at the horizon.
const DAY_SKY = ['#4a6b96', '#5274a0', '#5b7ea9', '#6488b2', '#6d91ba', '#779bc2'] as const
// Dusk: the night navy with a warm haze at the horizon.
const DUSK_SKY = ['#1f2442', '#28294a', '#332e50', '#3e3352', '#4a3852', '#553d50'] as const
const NIGHT_SKY = ['#1b2138', '#20283f', '#262f4a', '#29324e', '#2c3653', '#303a58'] as const

const STAR = '#fff4c2'
const MOON = '#fff4c2'
const CABLE = '#5a5068'
const BULBS = ['#ffd36b', '#ffb347', '#fff4c2'] as const
const OFF = '#4a4048'
const HILL = '#24402c'
const HILL_NIGHT = '#1c3326'
const VINE = '#3f7a3a'
const VINE_NIGHT = '#2e5a2c'
const GRAPE = '#7a3f8c'
const STAKE = '#6b4424'
const FAR = '#2a2c44'
const FAR_NIGHT = '#1e2438'
const CHURCH = '#4a4a66'
const CHURCH_NIGHT = '#363c56'
const GARDEN = '#2a3a2a'
const GRAVEL = '#6a6250'
const TABLE = '#8a5a32'
const BENCH = '#6b4424'
const FRAME = '#4a2c14'
const WALL = '#d8cdb0'
const WALL_NIGHT = '#a89c80'
const ROOF = '#a33a3a'
const WARM = '#ffd36b'
const DOOR = '#3a2212'
const GOLD = '#e3b23c'
const FIREFLY = '#e8f07a'

type Layer = 'sky' | 'far' | 'lights' | 'vines' | 'tables' | 'ground'
export type Time = 'day' | 'dusk' | 'night' | 'closed'

// Day from 06:00, dusk from 17:00, night from 21:00, closed from 00:00 to
// 05:59; without a clock dusk.
export const timeOf = (local: LocalTime | null): Time => {
  if (local === null) {
    return 'dusk'
  }
  if (local.hour < 6) {
    return 'closed'
  }

  return local.hour >= 21 ? 'night' : local.hour >= 17 ? 'dusk' : 'day'
}

// Day and dusk share the lighter colours of hills, church, vines and wall.
const isLight = (time: Time): boolean => time === 'day' || time === 'dusk'

// Which layers show for a given height, top to bottom.
const layersFor = (rows: number): Layer[] => {
  const base: Layer[][] = [
    ['tables'],
    ['lights', 'tables'],
    ['lights', 'tables', 'ground'],
    ['sky', 'lights', 'tables', 'ground'],
    ['sky', 'lights', 'vines', 'tables', 'ground'],
    ['sky', 'sky', 'lights', 'vines', 'tables', 'ground'],
    ['sky', 'sky', 'far', 'lights', 'vines', 'tables', 'ground'],
    ['sky', 'sky', 'far', 'lights', 'vines', 'vines', 'tables', 'ground'],
  ]

  return base[Math.min(rows, base.length) - 1] as Layer[]
}

// Seats fill up as the context fills: about a third at 0, all at 100.
export const seated = (seat: number, full: number): boolean => hash(seat * 13 + 5) % 100 < 30 + full * 0.7

// The accordion plays two minutes out of three.
export const playing = (tick: number, time: Time): boolean => time !== 'closed' && Math.floor(tick / 80) % 3 !== 2

// Each table clinks glasses for a few ticks now and then.
export const prost = (table: number, tick: number): boolean => (tick + table * 37) % 90 < 6

const GATE_X = 1
const GATE_W = 8
const TABLE_X = 11
const UNIT = 16
const HOUSE_W = 14
// Extra cells in the gap after the first table, for the accordion player.
const MUSIC = 3
const PLAYER = '🧓'
const GUESTS = ['🧑', '👩', '👨', '👵', '👴', '🧔'] as const
const FOOD = ['🧀', '🥨', '🍇', '🥖'] as const

type Ctx = { tick: number; step: number; full: number; time: Time; columns: number; house: number; tables: number[]; musician: number }

const lit = (s: Ctx): boolean => s.time !== 'closed'
// The string lights and windows glow from dusk on.
const glows = (s: Ctx): boolean => s.time === 'dusk' || s.time === 'night'

// Where the house starts, or -1 when the band is too narrow for it.
const houseAt = (columns: number): number => (columns >= 70 ? columns - HOUSE_W - 1 : -1)

// Table units fit between the gate and the house. With two or more tables the gap after
// the first one is wider and holds the accordion player. Spare cells are spread over the gaps.
export const layout = (columns: number, house: number): { tables: number[]; musician: number } => {
  const room = (house < 0 ? columns : house) - TABLE_X - 3
  const withMusic = Math.floor((room - MUSIC) / UNIT)
  const music = withMusic >= 2
  const count = music ? withMusic : Math.max(0, Math.floor(room / UNIT))
  const spare = Math.max(0, room - count * UNIT - (music ? MUSIC : 0))
  const tables = Array.from(
    { length: count },
    (_, t) => TABLE_X + t * UNIT + (music && t >= 1 ? MUSIC : 0) + Math.floor((spare * (t + 1)) / (count + 1)),
  )

  return { tables, musician: music ? (tables[0] as number) + 14 : -1 }
}

const skyRow = (columns: number, bg: string, r: number, s: Ctx, top: boolean): Cell[] => {
  const row = fill(columns, { ch: ' ', bg })
  const rate = s.time === 'dusk' ? 41 : 23

  for (let x = 0; x < columns; x += 1) {
    const h = hash(r * 1000 + x + 29)

    if (s.time !== 'day' && h % rate === 0) {
      row[x] = { ch: h % 3 === 0 ? '⋆' : '·', color: STAR, bg, dim: (h + s.step) % 6 !== 0 }
    }
  }
  if (top && !isLight(s.time)) {
    putWide(row, Math.floor(columns * 0.7), '🌙', { bg })
  }

  return row
}

const farHeight = (x: number): number => Math.sin(x / 9) + Math.sin(x / 4.3) * 0.5

// The church stands on the full hill nearest to 42 % of the width: steeple, then nave.
export const churchAt = (columns: number): number => {
  const want = Math.floor(columns * 0.42)
  let best = -1

  for (let x = 0; x < columns - 1; x += 1) {
    if (farHeight(x) > 0.6 && farHeight(x + 1) > 0.6 && (best < 0 || Math.abs(x - want) < Math.abs(best - want))) {
      best = x
    }
  }

  return best
}

// Far hills against the sky, with a village church on one of them.
const farRow = (columns: number, bg: string, s: Ctx): Cell[] => {
  const hill = isLight(s.time) ? FAR : FAR_NIGHT
  const church = churchAt(columns)
  const look = isLight(s.time) ? CHURCH : CHURCH_NIGHT

  return Array.from({ length: columns }, (_, x) => {
    const height = farHeight(x)

    if (church >= 0 && x === church) {
      return { ch: '▲', color: look, bg: hill }
    }
    if (church >= 0 && x === church + 1) {
      return { ch: '▄', color: look, bg: hill }
    }

    return height > 0.6 ? { ch: ' ', bg: hill } : height > 0 ? { ch: '▄', color: hill, bg } : { ch: ' ', bg }
  })
}

// The string of lights, with a little sag every few bulbs.
const lightsRow = (columns: number, bg: string, s: Ctx): Cell[] =>
  Array.from({ length: columns }, (_, x) => {
    if (x % 3 === 1) {
      const h = hash(x * 7 + Math.floor(s.step / 2))
      const color = glows(s) ? (BULBS[h % BULBS.length] as string) : OFF

      return { ch: '●', color, bg, bold: glows(s) && h % 4 === 0 }
    }

    return { ch: x % 12 < 6 ? '─' : '‿', color: CABLE, bg }
  })

// Vine rows on the hill, with grapes; fireflies blink between them.
const vinesRow = (columns: number, r: number, s: Ctx): Cell[] => {
  const night = !isLight(s.time)
  const bg = night ? HILL_NIGHT : HILL
  const row = fill(columns, { ch: ' ', bg })

  for (let x = 0; x < columns; x += 1) {
    const h = hash(x * 11 + r * 101)

    // Each vine row has a stake every 8 cells and grapes here and there.
    if ((x + r * 3) % 8 === 0) {
      row[x] = { ch: '╽', color: STAKE, bg }
    } else if ((h + s.tick) % 41 === 0) {
      row[x] = { ch: '·', color: FIREFLY, bg, bold: true }
    } else {
      row[x] = h % 9 === 0 ? { ch: '•', color: GRAPE, bg: night ? VINE_NIGHT : VINE } : { ch: '▄', color: night ? VINE_NIGHT : VINE, bg }
    }
  }

  return row
}

const tablesRow = (s: Ctx): Cell[] => fill(s.columns, { ch: ' ', bg: GARDEN })

const groundRow = (s: Ctx): Cell[] =>
  Array.from({ length: s.columns }, (_, x) => (hash(x * 5 + 3) % 6 === 0 ? { ch: '·', color: GRAVEL, bg: GARDEN } : { ch: ' ', bg: GARDEN }))

// One table with two guests: guest, table top with wine and food, guest.
const drawTable = (row: Cell[], layer: Layer, x0: number, t: number, s: Ctx): void => {
  const left = seated(t * 2, s.full) && lit(s)
  const right = seated(t * 2 + 1, s.full) && lit(s)

  if (layer === 'tables') {
    if (left) {
      putWide(row, x0, GUESTS[hash(t * 2 + 1) % GUESTS.length] as string, { bg: GARDEN })
    }
    for (let x = x0 + 2; x < x0 + 11; x += 1) {
      put(row, x, { ch: ' ', bg: TABLE })
    }
    if (lit(s)) {
      const glass = prost(t, s.tick) ? '🥂' : '🍷'

      if (left) {
        putWide(row, x0 + 2, glass, { bg: TABLE })
      }
      putWide(row, x0 + 5, FOOD[t % FOOD.length] as string, { bg: TABLE })
      if (right) {
        putWide(row, x0 + 8, glass, { bg: TABLE })
      }
    }
    if (right) {
      putWide(row, x0 + 11, GUESTS[hash(t * 2 + 2) % GUESTS.length] as string, { bg: GARDEN })
    }
  } else if (layer === 'ground') {
    putText(row, x0, '▀▀', { color: BENCH, bg: GARDEN })
    put(row, x0 + 3, { ch: '▌', color: TABLE, bg: GARDEN })
    put(row, x0 + 9, { ch: '▐', color: TABLE, bg: GARDEN })
    putText(row, x0 + 11, '▀▀', { color: BENCH, bg: GARDEN })
  }
}

// The gate: two posts, a crossbar with a lantern, the Buschen hanging under it.
const drawGate = (row: Cell[], r: number, layers: Layer[]): void => {
  const layer = layers[r]
  const last = GATE_X + GATE_W - 1
  const barLayer: Layer = layers.includes('lights') ? 'lights' : 'tables'
  // With one row the Buschen hangs on the bar; else in the row under it.
  const hangOnBar = barLayer === 'tables'

  if (layer === barLayer) {
    for (let x = GATE_X; x <= last; x += 1) {
      put(row, x, { ch: '▄', color: FRAME, bg: row[x]?.bg ?? GARDEN })
    }
    putWide(row, GATE_X + 1, '🏮', { bg: row[GATE_X + 1]?.bg ?? GARDEN })
    if (hangOnBar) {
      putWide(row, GATE_X + 4, '🌿', { bg: row[GATE_X + 4]?.bg ?? GARDEN })
    }
  } else if (r > layers.indexOf(barLayer)) {
    const bg = row[GATE_X + 1]?.bg ?? GARDEN

    put(row, GATE_X, { ch: '█', color: FRAME })
    put(row, last, { ch: '█', color: FRAME })
    for (let x = GATE_X + 1; x < last; x += 1) {
      put(row, x, { ch: ' ', bg })
    }
    if (!hangOnBar && r === layers.indexOf(barLayer) + 1) {
      putWide(row, GATE_X + 3, '🌿', { bg })
    }
  }
}

// The whitewashed house: roof, wall with lit windows and the sign, door.
const drawHouse = (row: Cell[], r: number, layers: Layer[], s: Ctx): void => {
  const layer = layers[r]
  const x0 = s.house
  const last = x0 + HOUSE_W - 1
  const tablesAt = layers.indexOf('tables')
  const height = layers.indexOf('ground') >= 0 ? 3 : 2
  const top = tablesAt - height + 1
  const wall = isLight(s.time) ? WALL : WALL_NIGHT
  const window = glows(s) ? WARM : '#4a4038'

  if (layer === 'ground' || r < top || r > tablesAt) {
    return
  }
  if (r === top) {
    const bg = row[x0]?.bg ?? HILL

    put(row, x0, { ch: '◢', color: ROOF, bg })
    put(row, last, { ch: '◣', color: ROOF, bg })
    for (let x = x0 + 1; x < last; x += 1) {
      put(row, x, { ch: ' ', bg: ROOF })
    }
    put(row, x0 + 10, { ch: '▄', color: '#7a2a2a', bg: ROOF })
  } else if (r === tablesAt) {
    for (let x = x0; x <= last; x += 1) {
      put(row, x, { ch: ' ', bg: wall })
    }
    put(row, x0 + 2, { ch: '▐', color: window, bg: wall })
    put(row, x0 + 3, { ch: '▌', color: window, bg: wall })
    putText(row, x0 + 6, '  ', { bg: DOOR })
    put(row, x0 + 10, { ch: '▐', color: window, bg: wall })
    put(row, x0 + 11, { ch: '▌', color: window, bg: wall })
  } else {
    for (let x = x0; x <= last; x += 1) {
      put(row, x, { ch: ' ', bg: wall })
    }
    putText(row, x0 + 2, 'Heuriger', { color: '#5a3418', bg: wall, bold: true })
  }
}

// The accordion player in the wide gap after the first table, with notes rising above.
// While open he stays in his gap; the accordion and the notes show while he plays.
const drawMusician = (row: Cell[], r: number, layers: Layer[], s: Ctx): void => {
  if (s.musician < 0 || !lit(s)) {
    return
  }
  const x = s.musician
  const tablesAt = layers.indexOf('tables')
  const on = playing(s.tick, s.time)

  if (r === tablesAt) {
    putWide(row, x, PLAYER, { bg: GARDEN })
    if (on) {
      putWide(row, x + 2, '🪗', { bg: GARDEN })
    }
  } else if (r === tablesAt - 1 && on) {
    const nx = x + 2 + ((Math.floor(s.tick / 2) % 3) - 1)

    put(row, nx, { ch: s.tick % 4 < 2 ? '♪' : '♫', color: GOLD, bg: row[nx]?.bg ?? GARDEN, bold: true })
  }
}

// A cat strolls through the garden, slowly.
const drawCat = (row: Cell[], s: Ctx): void => {
  const span = s.columns + 8
  const x = span - 4 - (Math.floor(s.tick / 3) % span)

  putWide(row, x, '🐈', { bg: row[x]?.bg ?? GARDEN })
}

export const band: Band = input => {
  const { columns, maxRows, tick, step, fill: full, local } = input

  if (columns < 24) {
    return null
  }

  const time = timeOf(local)
  const layers = layersFor(maxRows)
  const house = layers.includes('vines') ? houseAt(columns) : -1
  const s: Ctx = { tick, step, full, time, columns, house, ...layout(columns, house) }
  const sky = time === 'day' ? DAY_SKY : time === 'dusk' ? DUSK_SKY : NIGHT_SKY
  const upper = layers.filter(l => l === 'sky' || l === 'far' || l === 'lights').length
  // Under the far hills the lights hang in front of the hills, not the sky.
  const farHill = layers.includes('far') ? (isLight(time) ? FAR : FAR_NIGHT) : null
  const rows: Cell[][] = []
  let skyIndex = 0

  layers.forEach((layer, r) => {
    let row: Cell[]

    if (layer === 'sky' || layer === 'far' || layer === 'lights') {
      const bg = layer === 'lights' && farHill !== null ? farHill : (sky[Math.max(0, 6 - upper + skyIndex)] as string)

      skyIndex += 1
      row = layer === 'lights' ? lightsRow(columns, bg, s) : layer === 'far' ? farRow(columns, bg, s) : skyRow(columns, bg, r, s, r === 0)
    } else if (layer === 'vines') {
      row = vinesRow(columns, r, s)
    } else if (layer === 'tables') {
      row = tablesRow(s)
    } else {
      row = groundRow(s)
    }

    s.tables.forEach((x0, t) => drawTable(row, layer, x0, t, s))
    if (house >= 0) {
      drawHouse(row, r, layers, s)
    }
    drawMusician(row, r, layers, s)
    if (layer === 'ground') {
      drawCat(row, s)
    }
    drawGate(row, r, layers)
    rows.push(row)
  })

  return rows.map((cells, r): BandRow => ({ key: `heuriger-${layers[r]}-${r}`, cells }))
}
