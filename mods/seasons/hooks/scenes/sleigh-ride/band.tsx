import { fill, hash, put, putWide } from '../cells'
import type { Band, BandRow, Cell } from '../types'

// Scene 5: Santa's sleigh with nine reindeer flies over a snowy town at night,
// drops presents into the chimneys, and an aurora glows above.

// Night sky, top to horizon.
const SKY = ['#1b2138', '#20283f', '#262f4a', '#29324e', '#2c3653', '#303a58'] as const
const HORIZON = '#303a58'
const SNOW = '#e6eef5'
const PATH = '#aab4c0'
const STAR = '#fff4c2'
const GOLD = '#e3b23c'
const WINDOW = '#ffd36b'
const DARK_WINDOW = '#3a2a1f'
const DOOR = '#3a2212'
const CHIMNEY = '#8c3b2e'
const SMOKE = '#c7d0d8'
const PINE = '#2f7a4a'
const NOSE_ON = '#ff3b3b'
const NOSE_OFF = '#6a2a30'
const REIN = '#c08a4a'
// Aurora greens, and the violet at its edge.
const AURORA = ['#4fd1a0', '#3fb38a', '#7fe0c0', '#8a7be0'] as const
const ROOFS = ['#a33a3a', '#3d5a80', '#2f5d50', '#7a4a2a'] as const
const WALLS = ['#7a4a2a', '#8a5a34', '#6b3f26'] as const

// The rows the scene can show, top to bottom, and which ones come first
// when the band has little room.
type Layer = 'aurora' | 'aurora2' | 'stars' | 'flight' | 'drop' | 'roofs' | 'walls' | 'street'
const ORDER: Layer[] = ['aurora', 'aurora2', 'stars', 'flight', 'drop', 'roofs', 'walls', 'street']
const PRIORITY: Layer[] = ['flight', 'roofs', 'aurora', 'drop', 'walls', 'aurora2', 'street', 'stars']

// The team, flying right to left: Rudolph's nose, nine reindeer, reins, sleigh, Santa.
const DEER = 9
const SANTA_AT = 1 + DEER * 2 + 1 + 2
const TEAM = SANTA_AT + 2
// Cells of empty sky between two passes.
const PAUSE = 14

type House = { x: number; w: number; chimney: number; roof: string; wall: string; seed: number }

// The houses along the street, the same for the same width.
const houses = (columns: number): House[] => {
  const out: House[] = []
  let x = 1 + (hash(columns) % 3)

  for (let i = 0; x < columns; i += 1) {
    const h = hash(i * 7 + 3)
    const w = 6 + (h % 5)

    out.push({
      x,
      w,
      chimney: x + 1 + ((h >>> 8) % (w - 3)),
      roof: ROOFS[(h >>> 12) % ROOFS.length] as string,
      wall: WALLS[(h >>> 16) % WALLS.length] as string,
      seed: h,
    })
    x += w + 2 + ((h >>> 20) % 3)
  }

  return out
}

// A falling flake or nothing; more snow as the context fills.
const flake = (x: number, y: number, step: number, full: number, bg: string): Cell | null => {
  const every = Math.round(70 - full * 0.5)
  const h = hash(x * 31 + (y - step) * 977)

  return h % every === 0 ? { ch: h % 3 === 0 ? '∗' : '·', color: SNOW, bg, dim: h % 2 === 0 } : null
}

const auroraRow = (columns: number, step: number, lower: boolean, bg: string): Cell[] => {
  const cells = fill(columns, { ch: ' ', bg })

  for (let x = 0; x < columns; x += 1) {
    // Two slow waves make the curtain; some columns stay dark, like rays.
    const v = Math.sin(x * 0.11 + step * 0.15) + 0.7 * Math.sin(x * 0.037 - step * 0.09) - (lower ? 0.6 : 0)
    const ray = hash(x * 7 + (lower ? 2 : 1)) % 4 !== 0
    const violet = !lower && Math.sin(x * 0.05 + step * 0.04) > 0.8

    // The aurora is a light of the night sky: marked like the stars, so the day sky takes it away.
    if (ray && v > 1.2) {
      cells[x] = { ch: lower ? '░' : '▒', color: AURORA[violet ? 3 : 2], bg, star: true }
    } else if (ray && v > 0.6) {
      cells[x] = { ch: '░', color: AURORA[violet ? 3 : 0], bg, star: true }
    } else if (ray && v > 0.2) {
      cells[x] = { ch: '░', color: AURORA[1], bg, dim: true, star: true }
    } else if (hash(x * 13 + (lower ? 5 : 1)) % 23 === 0) {
      cells[x] = { ch: '⋆', color: STAR, bg, dim: (hash(x) + step) % 4 !== 0, star: true }
    }
  }

  return cells
}

export const band: Band = input => {
  const { columns, maxRows, tick, step } = input

  if (columns < 24) {
    return null
  }

  const shown = PRIORITY.slice(0, Math.min(maxRows, PRIORITY.length))
  const layers = ORDER.filter(layer => shown.includes(layer))
  const skyRows = layers.indexOf('roofs')
  const flightRow = layers.indexOf('flight')
  const gap = skyRows - flightRow - 1
  // A present stays two redraws in each drop row.
  const fall = gap * 2
  const town = houses(columns)

  const rows: Cell[][] = layers.map((layer, r) => {
    const bg = r < skyRows ? (SKY[Math.round((r * 5) / skyRows)] as string) : HORIZON

    if (layer === 'aurora' || layer === 'aurora2') {
      return auroraRow(columns, step, layer === 'aurora2', bg)
    }
    if (layer === 'street') {
      const cells = fill(columns, { ch: ' ', bg: SNOW })

      for (let x = 0; x < columns; x += 1) {
        if (hash(x * 5 + 2) % 9 === 0) {
          cells[x] = { ch: '·', color: PATH, bg: SNOW }
        }
      }

      return cells
    }
    if (layer === 'roofs' || layer === 'walls') {
      // Snow banks and little pines between the houses.
      const cells = fill(columns, layer === 'walls' ? { ch: '▄', color: SNOW, bg } : { ch: ' ', bg })

      if (layer === 'walls') {
        for (let x = 0; x < columns; x += 1) {
          if (hash(x * 3 + 11) % 5 === 0) {
            cells[x] = { ch: '▲', color: PINE, bg }
          }
        }
      }

      return cells
    }

    // Sky: stars and falling snow.
    const cells = fill(columns, { ch: ' ', bg })

    for (let x = 0; x < columns; x += 1) {
      const h = hash(r * 1000 + x)

      cells[x] = flake(x, r, step, input.fill, bg) ?? (h % 29 === 0 ? { ch: '⋆', color: STAR, bg, dim: (h + step) % 5 !== 0, star: true } : (cells[x] as Cell))
    }

    return cells
  })

  // The houses: snowy roofs, chimneys with smoke, warm windows.
  // With one row there is only the sky, so no houses.
  const roofs = rows[skyRows]
  const above = rows[skyRows - 1] as Cell[]
  const walls = rows[layers.indexOf('walls')]

  for (const house of roofs ? town : []) {
    for (let i = 0; i < house.w; i += 1) {
      const x = house.x + i
      const edge = i === 0 ? '◢' : i === house.w - 1 ? '◣' : ''

      put(roofs as Cell[], x, edge ? { ch: edge, color: house.roof, bg: HORIZON } : { ch: '▀', color: SNOW, bg: house.roof })
      if (walls) {
        const lit = hash(house.seed + i) % 4 !== 0
        const door = i === Math.floor(house.w / 2)
        const window = i % 2 === 1 && i < house.w - 1 && !door

        put(walls, x, door ? { ch: '▌', color: DOOR, bg: house.wall } : window ? { ch: '▪', color: lit ? WINDOW : DARK_WINDOW, bg: house.wall } : { ch: ' ', bg: house.wall })
      }
    }
    put(roofs as Cell[], house.chimney, { ch: '█', color: CHIMNEY, bg: house.roof })
    put(above, house.chimney, { ch: step % 2 === 0 ? '°' : '∘', color: SMOKE, bg: above[house.chimney]?.bg, dim: true })
  }

  // The moon, top right, after the smoke so no smoke cell cuts it.
  const top = rows[0] as Cell[]
  putWide(top, columns - 7, '🌕', { bg: top[columns - 7]?.bg })

  // The team flies in from the right and off to the left, then comes round again.
  const flight = rows[flightRow] as Cell[]
  const period = columns + TEAM + PAUSE
  const t = tick % period
  const front = columns - t
  const sky = (x: number) => flight[x]?.bg ?? HORIZON

  put(flight, front, { ch: '●', color: tick % 2 === 0 ? NOSE_ON : NOSE_OFF, bg: sky(front), bold: true })
  for (let i = 0; i < DEER; i += 1) {
    putWide(flight, front + 1 + i * 2, '🦌', { bg: sky(front + 1 + i * 2) })
  }
  put(flight, front + 1 + DEER * 2, { ch: '~', color: REIN, bg: sky(front + 1 + DEER * 2) })
  putWide(flight, front + SANTA_AT - 2, '🛷', { bg: sky(front + SANTA_AT - 2) })
  putWide(flight, front + SANTA_AT, '🎅', { bg: sky(front + SANTA_AT) })
  ;['✧', '⋆', '·'].forEach((ch, i) => {
    const x = front + TEAM + i
    put(flight, x, { ch, color: GOLD, bg: sky(x), dim: i > 0 })
  })

  // A present for each chimney Santa passes: it falls, then the chimney glows.
  for (const house of roofs ? town : []) {
    const dt = t - (columns + SANTA_AT - house.chimney)

    if (dt >= 1 && dt <= fall) {
      const row = rows[flightRow + Math.ceil(dt / 2)] as Cell[]
      putWide(row, house.chimney, '🎁', { bg: row[house.chimney]?.bg })
    }
    if (dt > fall && dt <= fall + 3) {
      put(roofs as Cell[], house.chimney, { ch: '▀', color: GOLD, bg: CHIMNEY, bold: true })
    }
    // No sparkle on the flight row, so the trail stays whole.
    if (dt === fall + 2 && gap > 0) {
      putWide(above, house.chimney, '✨', { bg: above[house.chimney]?.bg })
    }
  }

  return layers.map((layer, r): BandRow => ({ key: `sleigh-${layer}`, cells: rows[r] as Cell[] }))
}
