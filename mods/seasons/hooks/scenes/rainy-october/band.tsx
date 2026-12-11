import { fill, hash, put, putText, putWide } from '../cells'
import type { Band, BandRow, Cell, LocalTime } from '../types'

// Rainy October day: a city street in the rain. Old houses with lit windows
// and shop fronts, people under umbrellas, a red tram that rolls past now and
// then, and the lights shine back from the wet cobblestones.

// Rain sky by day and by night, top to horizon. Both stay in the navy family.
const DAY_SKY = ['#272e45', '#2b334b', '#2f3851', '#333d57', '#37425d', '#3b4763'] as const
const NIGHT_SKY = ['#1b2138', '#20283f', '#262f4a', '#29324e', '#2c3653', '#303a58'] as const
const CLOUD = '#3a4258'
const RAIN = '#8fb0d8'
const SPIRE = '#222a40'
const WALLS = ['#4e4658', '#54493c', '#3f4a5c', '#56443f', '#45503f', '#4a4f63'] as const
const ROOFS = ['#5a3434', '#363d52', '#4a3a30'] as const
const CHIMNEY = '#2a2430'
const DARK_WINDOW = '#2a2f40'
const LIT = '#ffd36b'
const LIT_WARM = '#ffb347'
const SHOP = '#b5833a'
const SHOP_DAY = '#8a7a5a'
const SIGN_BG = '#2a2230'
const GOLD = '#e3b23c'
const DOOR = '#3a2212'
const LAMP = '#ffd36b'
const WIRE = '#5a6278'
const SPARK = '#9fd8ef'
const PAVEMENT = '#2b3142'
const COBBLE = '#252b3a'
const STONE = '#4a5266'
const PUDDLE = '#2e4a6b'
const RIPPLE = '#b8d4ee'
const TRAM_RED = '#b8262f'
const TRAM_CREAM = '#e8e0c8'
const TRAM_GLASS_DAY = '#8fa3b8'
const TRAM_GLASS_NIGHT = '#f0d48a'
const TRAM_SIGN = '#1a1a22'
const HEADLIGHT = '#fff4c2'
const SIGNS = ['CAFE', 'BUCH', 'TABAK', 'BAR', 'BLUMEN'] as const

type RowName = 'sky2' | 'sky' | 'roofs' | 'upper' | 'facade' | 'shop' | 'street' | 'cobble' | 'cobble2'

// Which rows to draw for the height we get: the shop fronts and the street
// always; then the cobbles, the houses, the roofs and the sky.
const LAYOUTS: RowName[][] = [
  ['shop', 'street'],
  ['shop', 'street', 'cobble'],
  ['facade', 'shop', 'street', 'cobble'],
  ['roofs', 'facade', 'shop', 'street', 'cobble'],
  ['sky', 'roofs', 'facade', 'shop', 'street', 'cobble'],
  ['sky', 'roofs', 'upper', 'facade', 'shop', 'street', 'cobble'],
  ['sky', 'roofs', 'upper', 'facade', 'shop', 'street', 'cobble', 'cobble2'],
  ['sky2', 'sky', 'roofs', 'upper', 'facade', 'shop', 'street', 'cobble', 'cobble2'],
]
const layout = (maxRows: number): RowName[] => LAYOUTS[Math.min(Math.max(maxRows, 2), 9) - 2] as RowName[]

// Dark from 18:00 to 06:59; with no clock we draw the evening.
export const isNight = (local: LocalTime | null): boolean => local === null || local.hour >= 18 || local.hour < 7

// The houses along the street, left to right, the same at every width.
type House = { x: number; w: number; wall: string; roof: string; gable: boolean; sign: string | null }
const houses = (columns: number): House[] => {
  const out: House[] = []

  for (let i = 0, x = 0; x < columns; i += 1) {
    const h = hash(i + 300)
    const w = 8 + (h % 6)

    out.push({
      x,
      w,
      wall: WALLS[(h >>> 4) % WALLS.length] as string,
      roof: ROOFS[(h >>> 8) % ROOFS.length] as string,
      gable: (h >>> 12) % 3 === 0,
      sign: i % 2 === 1 ? (SIGNS[(i >> 1) % SIGNS.length] as string) : null,
    })
    x += w
  }

  return out
}

// The tram: how long it is, and where its front is at this tick (it drives
// right to left, then the street is empty for a while).
export const tramLength = (columns: number): number => Math.min(22, Math.max(12, Math.floor(columns / 4)))
export const tramFront = (columns: number, tick: number): number => {
  const period = columns + tramLength(columns) + 40

  return columns - (tick % period)
}

// Puddles on the lowest row: [start, width]. They grow as the context fills.
const puddles = (columns: number, fillPct: number): [number, number][] => {
  const out: [number, number][] = []
  const grow = Math.floor(fillPct / 25)

  for (let x = 3 + (hash(columns + 7) % 5); x < columns - 3; x += 11 + (hash(x + 9) % 8)) {
    out.push([x, Math.min(2 + (hash(x) % 3) + grow, columns - x)])
  }

  return out
}

// Rain streaks fall a little to the left, one row per redraw, on open sky only.
const rainOn = (cells: Cell[], sky: string, y: number, tick: number): void => {
  cells.forEach((cell, x) => {
    if (cell.ch !== ' ' || cell.bg !== sky) {
      return
    }
    const h = hash((x + y) * 131 + ((((y - tick) % 7) + 7) % 7))

    if (h % 100 < 16) {
      cells[x] = { ch: h % 4 === 0 ? '╱' : '│', color: RAIN, bg: sky, dim: h % 3 !== 0 }
    }
  })
}

// One wall row of a house: windows every third cell, lit or dark.
const windows = (cells: Cell[], house: House, r: number, night: boolean): void => {
  for (let x = house.x; x < house.x + house.w && x < cells.length; x += 1) {
    const inner = x - house.x

    if (inner === 0 || inner === house.w - 1 || inner % 3 === 0) {
      continue
    }
    const h = hash(x * 53 + r * 7 + 11)
    const lit = h % 100 < (night ? 55 : 15)

    cells[x] = { ch: '▀', color: lit ? (h % 4 === 0 ? LIT_WARM : LIT) : DARK_WINDOW, bg: house.wall, dim: lit && h % 5 === 0 }
  }
}

export const band: Band = input => {
  const { columns, maxRows, tick, step, local } = input

  if (columns < 24) {
    return null
  }

  const names = layout(maxRows)
  const night = isNight(local)
  const palette = night ? NIGHT_SKY : DAY_SKY
  const street = houses(columns)
  const at = (name: RowName): number => names.indexOf(name)
  const skyBg = (r: number): string => palette[Math.max(0, palette.length - at('roofs') - 1 + r)] ?? palette[0]
  const wallAt = (x: number): House => street.find(h => x >= h.x && x < h.x + h.w) ?? (street[0] as House)
  const lowest = names[names.length - 1] as RowName

  const rows: Cell[][] = names.map((name, r) => {
    if (name === 'sky' || name === 'sky2') {
      const bg = skyBg(r)
      const cells = fill(columns, { ch: ' ', bg })

      // Low clouds drift slowly in the top row.
      if (r === 0) {
        const drift = Math.floor(step / 3)
        cells.forEach((_, x) => hash(Math.floor((x + drift) / 5) + 41) % 3 === 0 && (cells[x] = { ch: '▀', color: CLOUD, bg }))
      }

      return cells
    }
    if (name === 'roofs') {
      const bg = skyBg(r)
      const cells = fill(columns, { ch: ' ', bg })

      for (const house of street) {
        for (let j = 0; j < house.w; j += 1) {
          const edge = j === 0 ? '◢' : j === house.w - 1 ? '◣' : null

          put(cells, house.x + j, house.gable && edge ? { ch: edge, color: house.roof, bg } : { ch: '▄', color: house.roof, bg })
        }
        // A chimney on the flat roofs.
        if (!house.gable) {
          put(cells, house.x + 2 + (hash(house.x) % Math.max(1, house.w - 4)), { ch: '▐', color: CHIMNEY, bg })
        }
      }

      return cells
    }
    if (name === 'upper' || name === 'facade') {
      const cells = Array.from({ length: columns }, (_, x): Cell => ({ ch: ' ', bg: wallAt(x).wall }))

      street.forEach(house => windows(cells, house, r, night))
      // Shop signs and wall lamps just above the ground floor.
      if (name === 'facade') {
        street.forEach(house => {
          // The sign must fit the house and the band, or the house gets a lamp.
          if (house.sign && house.w >= house.sign.length + 2 && house.x + house.sign.length + 1 <= columns) {
            putText(cells, house.x + 1, house.sign, { color: GOLD, bg: SIGN_BG, bold: night })
          } else {
            put(cells, house.x + house.w - 2, { ch: '●', color: LAMP, bg: house.wall, bold: night, dim: !night })
          }
        })
      }

      return cells
    }
    if (name === 'shop') {
      const cells = Array.from({ length: columns }, (_, x): Cell => ({ ch: ' ', bg: wallAt(x).wall }))

      street.forEach(house => {
        // A door, then a wide shop window: lit at night, except about one shop in three.
        put(cells, house.x + 1, { ch: '▐', color: DOOR, bg: house.wall })
        const bg = night ? (hash(house.x) % 3 === 0 ? DARK_WINDOW : SHOP) : SHOP_DAY
        for (let x = house.x + 3; x < house.x + house.w - 1; x += 1) {
          put(cells, x, (x - house.x) % 3 === 2 ? { ch: '│', color: house.wall, bg } : { ch: ' ', bg })
        }
      })

      return cells
    }
    if (name === 'street') {
      return fill(columns, { ch: ' ', bg: PAVEMENT })
    }

    // Wet cobblestones.
    const cells = fill(columns, { ch: ' ', bg: COBBLE })
    cells.forEach((_, x) => hash(x * 7 + r + 70) % 4 === 0 && (cells[x] = { ch: '∘', color: STONE, bg: COBBLE, dim: true }))

    return cells
  })

  const row = (name: RowName): Cell[] | undefined => rows[at(name)]
  const shopRow = row('shop') as Cell[]
  const streetRow = row('street') as Cell[]

  // Rain in the sky rows.
  names.forEach((name, r) => {
    if (name === 'sky' || name === 'sky2' || name === 'roofs') {
      rainOn(rows[r] as Cell[], skyBg(r), r, tick)
    }
  })

  // A church spire far away, in the sky row over the roofs.
  const skyRow = row('sky')
  if (skyRow) {
    const sx = Math.floor(columns * 0.68)
    put(skyRow, sx, { ch: '◢', color: SPIRE, bg: skyBg(at('sky')) })
    put(skyRow, sx + 1, { ch: '◣', color: SPIRE, bg: skyBg(at('sky')) })
  }

  // The overhead wire for the tram, in front of the houses.
  const wireRow = row('facade')
  if (wireRow) {
    wireRow.forEach((cell, x) => cell.ch === ' ' && (wireRow[x] = { ch: '─', color: WIRE, bg: cell.bg, dim: true }))
  }

  // The tram: windows above, red body with a cream stripe below.
  const length = tramLength(columns)
  const front = tramFront(columns, tick)
  for (let i = 0; i < length; i += 1) {
    const x = front + i
    const top = shopRow[x]

    if (!top) {
      continue
    }
    if (i === 0 || i === length - 1) {
      put(shopRow, x, { ch: i === 0 ? '◢' : '◣', color: TRAM_RED, bg: top.bg })
    } else if (i === 1) {
      put(shopRow, x, { ch: 'D', color: GOLD, bg: TRAM_SIGN, bold: true })
    } else {
      put(shopRow, x, { ch: ' ', bg: (i - 2) % 3 === 2 ? TRAM_RED : night ? TRAM_GLASS_NIGHT : TRAM_GLASS_DAY })
    }
    put(streetRow, x, i === 0 ? { ch: '●', color: HEADLIGHT, bg: TRAM_RED, bold: true } : { ch: '▀', color: TRAM_CREAM, bg: TRAM_RED })
  }
  // The pantograph on the wire, with a small spark now and then. It never
  // covers a shop sign.
  if (wireRow) {
    const px = front + Math.floor(length / 2)
    const onWire = (x: number, ch: string, color: string, bold = false): void => {
      const bg = wireRow[x]?.bg

      if (bg && bg !== SIGN_BG) {
        put(wireRow, x, { ch, color, bg, bold })
      }
    }
    onWire(px, '╱', STONE)
    onWire(px + 1, '╲', STONE)
    if (tick % 9 === 0) {
      onWire(px + 3, '✶', SPARK, true)
    }
  }

  // Walkers stroll right to left under umbrellas, at two speeds.
  const count = Math.max(2, Math.floor(columns / 22))
  const track = columns + 6
  for (let i = 0; i < count; i += 1) {
    const moved = Math.floor(tick / (2 + (i % 2)))
    const base = Math.floor((i * track) / count) + (hash(i + 60) % 5)
    const x = ((((base - moved) % track) + track) % track) - 3

    // A walker behind the tram is hidden by it.
    if (x + 1 >= front && x < front + length) {
      continue
    }
    putWide(streetRow, x, i % 3 === 2 ? '👫' : '🚶', { bg: streetRow[x]?.bg ?? PAVEMENT })
    putWide(shopRow, x, '☔', { bg: shopRow[x]?.bg ?? PAVEMENT })
  }

  // Rain splashes on the pavement.
  streetRow.forEach((cell, x) => {
    if (cell.ch === ' ' && cell.bg === PAVEMENT && hash(x * 17 + tick * 5) % 13 === 0) {
      streetRow[x] = { ch: tick % 2 === 0 ? '˙' : ',', color: RAIN, bg: PAVEMENT, dim: true }
    }
  })

  // Reflections: what glows above shines back from the wet cobbles.
  ;(['cobble', 'cobble2'] as RowName[]).forEach((name, depth) => {
    const cells = row(name)

    if (!cells) {
      return
    }
    cells.forEach((cell, x) => {
      const above = streetRow[x] as Cell
      const shop = shopRow[x] as Cell
      const glow = above.bg === TRAM_RED ? TRAM_RED : shop.bg === SHOP ? SHOP : shop.bg === TRAM_GLASS_NIGHT ? LIT : null
      const h = hash(x * 29 + tick * 3 + depth)

      if (glow && h % (depth + 2) === 0) {
        cells[x] = { ch: h % 3 === 0 ? '~' : '│', color: glow, bg: cell.bg, dim: true }
      }
    })
  })

  // Puddles on the lowest row, with rings from the drops.
  const pool = rows[rows.length - 1] as Cell[]
  puddles(columns, input.fill).forEach(([start, width], p) => {
    for (let j = 0; j < width; j += 1) {
      const x = start + j
      const cell = pool[x]

      if (!cell || cell.ch === '' || (lowest === 'street' && (cell.bg !== PAVEMENT || !' ˙,'.includes(cell.ch)))) {
        continue
      }
      const h = hash(x * 37 + p)
      const ring = ['·', '∘', '○', ' '][(tick + h) % 4] as string
      put(pool, x, h % 100 < 45 ? { ch: ring, color: RIPPLE, bg: PUDDLE, dim: ring === '○' } : { ch: cell.ch === '│' || cell.ch === '~' ? cell.ch : ' ', color: cell.color, bg: PUDDLE, dim: true })
    }
  })

  return rows.map((cells, r) => ({ key: names[r] as string, cells })).slice(Math.max(0, rows.length - maxRows)) satisfies BandRow[]
}
