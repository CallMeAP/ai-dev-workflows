// Schulweg: a morning street. Kids with backpacks walk and ride scooters
// past the houses to the school; a crossing guard holds up the stop sign at
// the zebra crossing while a car waits; the sun rises. At night the street
// is empty and the windows glow.
import { fill, hash, isWide, put, putText, putWide } from '../cells'
import { nightLight } from '../night'
import type { Band, Cell, LocalTime } from '../types'

// Sky, top to horizon, by time of day.
const DAWN_SKY = ['#3c5a8a', '#5a6f9e', '#8a7fa6', '#c98f8f', '#eaa66e', '#f4c27a'] as const
const DAY_SKY = ['#3f7fc0', '#4a8bca', '#5797d2', '#64a2d9', '#72ade0', '#80b8e6'] as const
const NIGHT_SKY = ['#1b2138', '#20283f', '#262f4a', '#29324e', '#2c3653', '#303a58'] as const
const SUN = '#ffd36b'
const RAY = '#fff1b8'
const STAR = '#fff4c2'
const CLOUD = '#f3f6fa'
const WALK = '#c9c3b8'
const WALK_NIGHT = '#5a5a66'
const KERB = '#9a948a'
const ROAD = '#4A4A4A'
const ROAD_NIGHT = '#33333b'
const ZEBRA = '#f4f4f4'
const WINDOW_DAY = '#9fd0ee'
const WARM = '#ffd36b'
const DARK = '#3a3a48'
const DOOR = '#5e3a20'
// Brand colours: blue, green, yellow, red, magenta.
const BLUE = '#0065ae'
const GREEN = '#68b022'
const YELLOW = '#dedc00'
const RED = '#c50c1f'
const MAGENTA = '#B5007C'
const SCHOOL_WALL = '#f2eee4'
const HOUSES = [
  { wall: '#e8d6a8', roof: '#a33a3a' },
  { wall: '#d9e4ec', roof: '#6a4a3a' },
  { wall: '#f0c9a8', roof: '#8a3a2a' },
  { wall: '#e4ecd6', roof: '#7a4a5a' },
] as const

const KIDS = ['🧒', '👧', '👦'] as const
const CARS = ['🚗', '🚌', '🚙'] as const
// The car's round: drives in, waits at the stop sign, drives on.
const CAR_LOOP = 40
const CAR_STOP = 14
const CAR_GO = 26

type Layer = 'sky' | 'roof' | 'front' | 'walk' | 'road'

// Which layers show for a given height, top to bottom.
const layersFor = (rows: number): Layer[] => {
  const top: Layer[] = ['roof', 'front', 'walk', 'road']
  const base: Layer[][] = [['walk'], ['front', 'walk'], ['roof', 'front', 'walk'], top]
  if (rows <= base.length) {
    return base[rows - 1] as Layer[]
  }

  return [...Array.from({ length: Math.min(rows, 8) - top.length }, (): Layer => 'sky'), ...top]
}

// Night from 18:00 to 5:59; no clock reads as morning.
export const isNight = (local: LocalTime | null): boolean => local !== null && (local.hour >= 18 || local.hour < 6)
// Dawn colours until 8:59, then a day sky.
const isDawn = (local: LocalTime | null): boolean => local === null || (local.hour >= 6 && local.hour < 9)

// Whether the guard holds the stop sign up at this tick.
export const stopping = (tick: number): boolean => {
  const p = tick % CAR_LOOP

  return p >= CAR_STOP - 2 && p < CAR_GO + 2
}

// Where the car is: it comes in from the right, stops right of the zebra, then drives on to the left.
const carAt = (tick: number, columns: number, stopX: number): number => {
  const p = tick % CAR_LOOP

  if (p < CAR_STOP) {
    return Math.round(stopX + ((columns + 2 - stopX) * (CAR_STOP - p)) / CAR_STOP)
  }
  if (p < CAR_GO) {
    return stopX
  }

  return Math.round(stopX - ((stopX + 4) * (p - CAR_GO)) / (CAR_LOOP - CAR_GO))
}

type Building = { x: number; w: number; kind: 'house' | 'school' | 'tree'; look: number }

// The street from left to right: houses and trees, the school at about three quarters.
const layout = (columns: number): { parts: Building[]; school: Building; zebra: number } => {
  const sw = columns >= 60 ? 16 : 12
  const sx = Math.max(10, Math.min(columns - sw - 1, Math.round(columns * 0.74 - sw / 2)))
  const school: Building = { x: sx, w: sw, kind: 'school', look: 0 }
  // The zebra sits just left of the school.
  const zebra = sx - 7
  const parts: Building[] = [school]
  let x = 1 + (hash(columns) % 3)
  let i = 0

  while (x < columns) {
    const h = hash(i * 31 + 7)
    const tree = h % 3 === 0
    const w = tree ? 2 : 7 + (h % 3)
    const clear = (a: number, b: number): boolean => b < zebra - 1 || a > zebra + 4

    if (x + w <= sx - 1 && clear(x, x + w)) {
      parts.push({ x, w, kind: tree ? 'tree' : 'house', look: i % HOUSES.length })
    } else if (x > sx + sw && x + w <= columns - 1) {
      parts.push({ x, w, kind: tree ? 'tree' : 'house', look: i % HOUSES.length })
    }
    x += w + 2 + (h >>> 5) % 3
    i += 1
  }

  return { parts, school, zebra }
}

export const band: Band = input => {
  const { columns, maxRows, tick, step, fill: full, local } = input

  if (columns < 24) {
    return null
  }

  const night = isNight(local)
  const layers = layersFor(maxRows)
  const skies = layers.filter(l => l === 'sky').length
  const palette = night ? NIGHT_SKY : isDawn(local) ? DAWN_SKY : DAY_SKY
  // Sky colour of a row; the house rows sit on the horizon colour.
  const skyBg = (r: number): string => palette[Math.max(0, 5 - (skies - r))] as string
  const horizon = palette[5] as string
  const walkBg = night ? WALK_NIGHT : WALK
  const roadBg = night ? ROAD_NIGHT : ROAD

  const bgOf = (layer: Layer, r: number): string =>
    layer === 'sky' ? skyBg(r) : layer === 'roof' || layer === 'front' ? horizon : layer === 'walk' ? walkBg : roadBg
  const rows: Cell[][] = layers.map((layer, r) => fill(columns, { ch: ' ', bg: bgOf(layer, r) }))
  const rowOf = (layer: Layer): Cell[] | undefined => rows[layers.indexOf(layer)]
  // A thing drawn over the scene keeps the colour behind it.
  const over = (row: Cell[] | undefined, x: number, cell: Cell): void => {
    if (row !== undefined) {
      const back = row[x]
      put(row, x, { ...cell, bg: back?.bg ?? (back?.ch === '█' ? back.color : horizon) })
    }
  }
  const wide = (row: Cell[] | undefined, x: number, ch: string): void => {
    if (row !== undefined) {
      const back = row[x]
      putWide(row, x, ch, { bg: back?.bg ?? (back?.ch === '█' ? back.color : horizon) })
    }
  }

  const { parts, school, zebra } = layout(columns)

  // The sky: stars at night; by day a rising sun, a few clouds and birds.
  layers.forEach((layer, r) => {
    if (layer !== 'sky') {
      return
    }
    const row = rows[r] as Cell[]
    for (let x = 0; x < columns; x += 1) {
      const h = hash(r * 977 + x * 13 + 5)
      if (night && h % 19 === 0) {
        row[x] = { ch: h % 3 === 0 ? '⋆' : '·', color: STAR, bg: skyBg(r), dim: ((h >>> 4) + step) % 6 !== 0, star: true }
      }
    }
  })
  if (skies >= 1) {
    const sunX = Math.max(2, Math.round(columns * 0.16))
    if (night) {
      wide(rows[0], sunX, '🌙')
    } else {
      // The sun climbs one sky row every half hour from 6:00; with no clock, slowly over minutes.
      const since = local === null ? step % (skies * 10) : Math.max(0, (local.hour - 6) * 60 + local.minute)
      const climb = local === null ? Math.floor(since / 10) : Math.floor(since / 30)
      const r = Math.max(0, skies - 1 - climb)
      const row = rows[r] as Cell[]
      over(row, sunX, { ch: '●', color: SUN, bold: true })
      // Rays flicker on either side.
      const ray = tick % 2 === 0 ? '·' : '∙'
      over(row, sunX - 2, { ch: ray, color: RAY })
      over(row, sunX + 2, { ch: ray, color: RAY })
      if (r + 1 < skies) {
        over(rows[r + 1], sunX, { ch: tick % 4 < 2 ? '╵' : '¦', color: RAY, dim: true })
      }
      // Clouds drift right, one cell every 6 s.
      const clouds = Math.max(1, Math.floor(columns / 50))
      for (let i = 0; i < clouds; i += 1) {
        const h = hash(i * 53 + 11)
        const cr = (h >>> 6) % skies
        const cx = ((h % columns) + Math.floor(step / 2)) % (columns + 8) - 5
        ;['▗', '▄', '▄', '▄', '▖'].forEach((ch, j) => over(rows[cr], cx + j, { ch, color: CLOUD }))
      }
      // Two birds flap across the top.
      for (let b = 0; b < 2; b += 1) {
        const bx = (Math.floor(tick / 2) + b * 4 + Math.round(columns * 0.4)) % (columns + 6) - 3
        over(rows[0], bx, { ch: (tick + b) % 2 === 0 ? 'v' : '⌄', color: night ? STAR : '#3a3a48' })
      }
    }
  }

  // The buildings: roofs, then walls with windows and doors.
  const roof = rowOf('roof')
  const front = rowOf('front')
  const flagRow = layers.indexOf('roof') - 1
  for (const part of parts) {
    if (part.kind === 'tree') {
      if (front !== undefined) {
        wide(front, part.x, '🌳')
      }
      if (roof !== undefined) {
        over(roof, part.x, { ch: '▄', color: '#3f8a3a' })
        over(roof, part.x + 1, { ch: '▄', color: '#3f8a3a' })
      }
      continue
    }
    const last = part.x + part.w - 1
    if (part.kind === 'house') {
      const look = HOUSES[part.look] as (typeof HOUSES)[number]
      if (roof !== undefined) {
        over(roof, part.x, { ch: '◢', color: look.roof })
        for (let x = part.x + 1; x < last; x += 1) {
          put(roof, x, { ch: ' ', bg: look.roof })
        }
        over(roof, last, { ch: '◣', color: look.roof })
      }
      if (front !== undefined) {
        for (let x = part.x + 1; x < last; x += 1) {
          const j = x - part.x
          const door = j === part.w - 3
          const win = j % 2 === 1 && !door
          // At night most windows are lit, each its own way.
          const lit = night && hash(part.x * 7 + j) % 4 !== 0
          put(front, x, door ? { ch: '▌', color: DOOR, bg: look.wall } : win ? { ch: '█', color: lit ? WARM : night ? DARK : WINDOW_DAY } : { ch: ' ', bg: look.wall })
        }
      }
      continue
    }

    // The school: blue roof with its name, a flag in brand colours, wide windows, a green door.
    const mid = part.x + Math.floor(part.w / 2)
    if (roof !== undefined) {
      over(roof, part.x, { ch: '◢', color: BLUE })
      for (let x = part.x + 1; x < last; x += 1) {
        put(roof, x, { ch: ' ', bg: BLUE })
      }
      over(roof, last, { ch: '◣', color: BLUE })
      const name = 'SCHULE'
      putText(roof, mid - name.length / 2, name, { color: '#ffffff', bg: BLUE, bold: true })
    }
    if (flagRow >= 0) {
      const sky = rows[flagRow] as Cell[]
      over(sky, mid - 1, { ch: '│', color: '#8a8a8a' })
      // The flag waves: green, yellow and red stripes, flapping each tick.
      const wave = tick % 2 === 0
      over(sky, mid, { ch: wave ? '▀' : '▄', color: GREEN })
      over(sky, mid + 1, { ch: wave ? '▄' : '▀', color: YELLOW })
      over(sky, mid + 2, { ch: wave ? '▀' : '▄', color: RED })
    }
    if (front !== undefined) {
      for (let x = part.x; x <= last; x += 1) {
        const j = x - part.x
        const door = x === mid - 1 || x === mid
        // School windows: bright by day, dark at night.
        const win = !door && j % 3 !== 0 && j > 0 && j < part.w - 1
        put(front, x, door ? { ch: ' ', bg: GREEN } : win ? { ch: '█', color: night ? DARK : WINDOW_DAY } : { ch: ' ', bg: SCHOOL_WALL })
      }
      // A little Gütesiegel badge beside the door.
      if (!night) {
        over(front, mid + 2, { ch: '✿', color: MAGENTA, bold: true })
      }
    } else {
      // One row: the school is a sign at the end of the walk.
      wide(rowOf('walk'), Math.min(columns - 2, part.x + Math.floor(part.w / 2)), '🏫')
    }
  }

  // The walk: kerb dots, the zebra (on the road, or on the walk when there is no road).
  const walk = rowOf('walk') as Cell[]
  for (let x = 0; x < columns; x += 1) {
    if (hash(x * 11 + 3) % 7 === 0 && walk[x]?.ch === ' ') {
      walk[x] = { ch: '·', color: KERB, bg: walkBg }
    }
  }
  const road = rowOf('road')
  const stripes = road ?? walk
  for (let j = 0; j < 6; j += 1) {
    put(stripes, zebra + j, j % 2 === 0 ? { ch: '█', color: ZEBRA } : { ch: ' ', bg: road === undefined ? walkBg : roadBg })
  }
  if (road !== undefined) {
    for (let x = 0; x < columns; x += 1) {
      if ((x < zebra - 1 || x > zebra + 6) && x % 6 < 3) {
        road[x] = { ch: '─', color: night ? '#8a8a6a' : YELLOW, bg: roadBg, dim: true }
      }
    }
  }

  // The car: waits right of the zebra while the stop sign is up.
  const guardX = zebra + 1
  if (road !== undefined) {
    const loops = Math.floor(tick / CAR_LOOP)
    const car = CARS[hash(loops) % CARS.length] as string
    const cx = night ? (columns + 2 - (Math.floor(tick / 2) % (columns + 6))) : carAt(tick, columns, zebra + 8)
    wide(road, cx, car)
  }

  if (!night) {
    // The crossing guard: on the zebra, with the stop sign up while the car waits.
    const guardRow = road ?? walk
    const up = stopping(tick)
    wide(guardRow, guardX, '🧍')
    if (up) {
      wide(guardRow, guardX + 2, '🛑')
    }

    // Kids walk to the school door: some on foot with backpacks, some on scooters.
    // The fuller the context, the more kids are on the way.
    const door = school.x + Math.floor(school.w / 2) - 1
    const loop = door + 6
    const count = Math.max(2, Math.round((door / 14) * (0.6 + full / 100)))
    const guardRowIsWalk = road === undefined
    for (let k = 0; k < count; k += 1) {
      const h = hash(k * 97 + 13)
      const scooter = h % 4 === 0
      const speed = scooter ? tick : Math.floor(tick / 2)
      const x = ((h % loop) + speed) % loop - 4
      const kid = KIDS[(h >>> 7) % KIDS.length] as string
      const end = x + 4
      // At the door the kid goes in; kids never overlap the guard or each other.
      if (end > door + 2 || x < 0 || end > columns) {
        continue
      }
      if (guardRowIsWalk && end > guardX - 1 && x < guardX + 4) {
        continue
      }
      if ([x, x + 1, x + 2, x + 3].some(c => walk[c]?.ch === '' || isWide(walk[c]?.ch ?? ' '))) {
        continue
      }
      if (scooter) {
        wide(walk, x, kid)
        wide(walk, x + 2, '🛴')
      } else {
        // The backpack rides behind the kid.
        wide(walk, x, '🎒')
        wide(walk, x + 2, kid)
      }
    }
  } else if (road === undefined) {
    // Night, one or two rows: a street lamp by the zebra.
    over(walk, guardX, { ch: '¡', color: WARM, bold: true })
  }

  if (night) {
    nightLight(rows[0], step)
  }
  return rows.map((cells, r) => ({ key: `weg-${layers[r]}-${r}`, cells }))
}
