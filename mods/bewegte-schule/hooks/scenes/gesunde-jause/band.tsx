// Gesunde Jause: the school buffet seen from the side. Behind the green
// counter lie apples, carrots, bread and more; water bottles stand on the
// shelf. Kids queue on the right, put up a hand, get a snack and walk off
// with it, and the queue moves up. The fuller the context, the longer the
// queue. At night the shutter is down and nobody is there.
import { fill, hash, put, putText, putWide } from '../cells'
import { nightLight } from '../night'
import type { Band, Cell, LocalTime } from '../types'

// Brand colours: blue, green, yellow, red, magenta.
const BRAND = ['#0065ae', '#68b022', '#dedc00', '#c50c1f', '#B5007C'] as const
const GREEN = '#68b022'
const DAY = { ceiling: '#ece7dc', wall: '#f6ecd6', low: '#eadfc4', floor: '#d8d2c4', tile: '#cbc4b4', top: '#e4f1f7' }
const NIGHT = { ceiling: '#2c2c38', wall: '#363444', low: '#302e3c', floor: '#3a3844', tile: '#34323e', top: '#3c4450' }
const SHELF = '#9a6a3a'
const BOTTLE = '#8fd0f5'
const SHUTTER = '#6a6a72'
const LAMP = '#fff1b8'
const LAMP_OFF = '#5a5a66'
const PANE_DAY = '#8ec5ea'
const PANE_NIGHT = '#1b2138'
const SILL = '#f4f4f4'
const CLOUD = '#ffffff'
const STAR = '#fff4c2'
const LEGS = '#3a4a6a'
const WHITE = '#ffffff'

const KIDS = ['🧒', '👧', '👦'] as const
// The snacks on the counter.
export const SNACKS = ['🍎', '🥕', '🍞', '🍌', '🥒', '🍐', '🥨', '🧀'] as const
const COOK = '🧑'
const HAND = '🙋'

// One serve: 8 ticks (6 s). The queue moves up at its start.
export const SERVE = 8

// Night from 18:00 to 6:59; no clock reads as a school morning.
export const isNight = (local: LocalTime | null): boolean => local !== null && (local.hour >= 18 || local.hour < 7)

type Layer = 'ceiling' | 'wall' | 'top' | 'front' | 'floor'

// Which layers show for a given height, top to bottom.
const layersFor = (rows: number): Layer[] => {
  const base: Layer[][] = [
    ['top'],
    ['top', 'front'],
    ['wall', 'top', 'front'],
    ['wall', 'top', 'front', 'floor'],
    ['ceiling', 'wall', 'top', 'front', 'floor'],
    ['ceiling', 'wall', 'wall', 'top', 'front', 'floor'],
  ]

  return base[Math.min(rows, base.length) - 1] as Layer[]
}

const kidOf = (id: number): string => KIDS[(hash(id * 17 + 2) >>> 4) % KIDS.length] as string

// The snack kid number `id` gets.
const snackOf = (id: number, slots: number): number => hash(id * 7 + 3) % Math.max(1, slots)

// The snack shown in display slot j.
export const snackAt = (j: number): string => SNACKS[(j + hash(j * 31)) % SNACKS.length] as string

// The clock face for the hour (U+1F550 is one o'clock).
const clockFace = (local: LocalTime | null): string => {
  const h12 = local === null ? 10 : local.hour % 12 === 0 ? 12 : local.hour % 12

  return String.fromCodePoint(0x1f550 + h12 - 1)
}

export const band: Band = input => {
  const { columns, maxRows, tick, step, fill: full, local } = input

  if (columns < 24) {
    return null
  }

  const night = isNight(local)
  const look = night ? NIGHT : DAY
  const layers = layersFor(maxRows)
  const bgOf = (layer: Layer): string =>
    layer === 'ceiling' ? look.ceiling : layer === 'wall' || layer === 'top' ? look.wall : layer === 'front' ? look.low : look.floor
  const rows: Cell[][] = layers.map(layer => fill(columns, { ch: ' ', bg: bgOf(layer) }))
  const rowOf = (layer: Layer): Cell[] | undefined => rows[layers.indexOf(layer)]
  const wide = (row: Cell[] | undefined, x: number, ch: string): void => {
    if (row !== undefined) {
      putWide(row, x, ch, { bg: row[x]?.bg ?? look.wall })
    }
  }
  const top = rowOf('top') as Cell[]
  const front = rowOf('front')
  const floor = rowOf('floor')
  const wallRows = layers.map((layer, r) => ({ layer, r })).filter(({ layer }) => layer === 'wall').map(({ r }) => rows[r] as Cell[])
  // The wall row right above the counter: shelf, cook and the snack a kid gets.
  const shelf = wallRows[wallRows.length - 1]

  // The counter: left, a bit under half the width.
  const cx0 = 1
  const cw = Math.max(14, Math.min(64, Math.round(columns * 0.45)))
  const cx1 = cx0 + cw - 1
  const slotX: number[] = []
  for (let x = cx0 + 1; x + 1 <= cx1 - 3; x += 3) {
    slotX.push(x)
  }
  const serve = Math.floor(tick / SERVE)
  const p = tick % SERVE
  const taking = snackOf(serve, slotX.length)

  // The floor: tiles.
  if (floor !== undefined) {
    for (let x = 0; x < columns; x += 1) {
      floor[x] = { ch: ' ', bg: Math.floor(x / 3) % 2 === 0 ? look.floor : look.tile }
    }
  }

  // The ceiling: lamps, and a garland in the brand colours.
  const ceiling = rowOf('ceiling')
  if (ceiling !== undefined) {
    for (let x = 0; x < columns; x += 1) {
      if (x % 14 === 7) {
        ceiling[x] = { ch: '▄', color: night ? LAMP_OFF : LAMP, bg: look.ceiling }
      } else if (x % 3 === 0) {
        // The garland sways a little.
        const lift = (x + step) % 6 < 3
        ceiling[x] = { ch: lift ? '•' : '●', color: BRAND[Math.floor(x / 3) % BRAND.length] as string, bg: look.ceiling, dim: night }
      } else {
        ceiling[x] = { ch: '‿', color: '#9a9a9a', bg: look.ceiling, dim: true }
      }
    }
  }

  // The window and the clock on the wall, right of the counter.
  const winW = columns >= 60 ? 10 : 7
  const winX = columns - winW - 1
  const hasWindow = winX > cx1 + 4
  wallRows.forEach((row, i) => {
    if (!hasWindow) {
      return
    }
    const pane = night ? PANE_NIGHT : PANE_DAY
    for (let x = winX; x < winX + winW; x += 1) {
      if (x === winX || x === winX + winW - 1 || x === winX + Math.floor(winW / 2)) {
        put(row, x, { ch: ' ', bg: SILL })
        continue
      }
      const h = hash(x * 13 + i * 7)
      if (night && h % 4 === 0) {
        put(row, x, { ch: '⋆', color: STAR, bg: pane, view: true, star: true, dim: (h + step) % 3 !== 0 })
      } else if (!night && i === 0 && (x - winX + Math.floor(step / 2)) % winW < 2) {
        put(row, x, { ch: '▄', color: CLOUD, bg: pane, view: true })
      } else {
        put(row, x, { ch: ' ', bg: pane, view: true })
      }
    }
  })
  const firstWall = wallRows[0]
  if (firstWall !== undefined && columns >= 50) {
    const right = hasWindow ? winX : columns
    const mid = Math.round((cx1 + right) / 2)
    wide(firstWall, mid, clockFace(local))
    // Two posters: an apple and a water drop.
    if (right - cx1 >= 30) {
      for (const [k, px] of [cx1 + 5, right - 9].entries()) {
        for (let j = 0; j < 4; j += 1) {
          put(firstWall, px + j, { ch: ' ', bg: BRAND[k === 0 ? 3 : 0] as string })
        }
        putWide(firstWall, px + 1, k === 0 ? '🍎' : '💧', { bg: BRAND[k === 0 ? 3 : 0] as string })
      }
    }
  }
  // With two wall rows, a menu board over the counter.
  if (wallRows.length >= 2 && firstWall !== undefined) {
    const text = night ? 'Bis morgen!' : 'Heute: Obst'
    const w = Math.min(cw - 2, text.length + 2)
    for (let x = cx0 + 1; x < cx0 + 1 + w; x += 1) {
      put(firstWall, x, { ch: ' ', bg: '#2f5d3a' })
    }
    putText(firstWall, cx0 + 2, text.slice(0, w - 2), { color: '#f4f4f4', bg: '#2f5d3a', dim: night })
  }

  // The shelf behind the counter with water bottles; one catches the light.
  if (shelf !== undefined) {
    const shine = step % 9
    for (let x = cx0; x <= cx1; x += 1) {
      const k = x - cx0
      if (k % 9 >= 5 && k % 9 <= 7) {
        put(shelf, x, { ch: '▮', color: k % 9 === 6 && shine === Math.floor(k / 9) % 9 && !night ? WHITE : BOTTLE, bg: look.wall, dim: night })
      } else if (k % 9 === 4 || k % 9 === 8) {
        put(shelf, x, { ch: '▁', color: SHELF, bg: look.wall })
      }
    }
  }

  // The counter top: a glass display with the snacks, or the shutter at night.
  for (let x = cx0; x <= cx1; x += 1) {
    put(top, x, night ? { ch: '▤', color: SHUTTER, bg: look.top } : { ch: ' ', bg: look.top })
  }
  if (night) {
    const sign = ' Geschlossen '
    if (cw >= sign.length + 2) {
      putText(top, cx0 + Math.floor((cw - sign.length) / 2), sign, { color: '#c8c8d0', bg: SHUTTER })
    }
  } else {
    slotX.forEach((x, j) => {
      // The snack just handed out is gone until the next serve.
      if (!(j === taking && p >= 5)) {
        wide(top, x, snackAt(j))
      }
    })
    // Water bottles at the right end of the display.
    put(top, cx1 - 1, { ch: '▮', color: BOTTLE, bg: look.top })
    put(top, cx1, { ch: '▮', color: BOTTLE, bg: look.top })
  }

  // The counter front: green, with its name.
  if (front !== undefined) {
    for (let x = cx0; x <= cx1; x += 1) {
      put(front, x, { ch: ' ', bg: GREEN })
    }
    const name = cw >= 18 ? ' Gesunde Jause ' : ' Jause '
    const sx = cx0 + Math.floor((cw - name.length) / 2)
    putText(front, sx, name, { color: WHITE, bg: GREEN, bold: true, dim: night })
    put(front, cx0, { ch: '▐', color: BRAND[0], bg: GREEN })
    put(front, cx1, { ch: '▌', color: BRAND[0], bg: GREEN })
  }
  if (floor !== undefined) {
    put(floor, cx0, { ch: '▀', color: '#4a6a2a', bg: floor[cx0]?.bg })
    put(floor, cx1, { ch: '▀', color: '#4a6a2a', bg: floor[cx1]?.bg })
  }

  if (night) {
    nightLight(rows[0], step)
    return rows.map((cells, r) => ({ key: `jause-${layers[r]}-${r}`, cells }))
  }

  // The cook behind the counter walks to the snack and hands it over.
  if (shelf !== undefined) {
    const rest = cx0 + 1
    const at = slotX[taking] ?? rest
    const cx = p >= 3 && p <= 6 ? at : rest
    wide(shelf, cx, COOK)
    // The snack held up over the counter.
    if (p >= 5) {
      wide(shelf, Math.min(cx1 - 1, cx + 2), snackAt(taking))
    }
  }

  // The queue: kids stand right of the counter, the first one gets a snack. Longer on wider bands.
  const qx0 = cx1 + 2
  const want = 3 + Math.round(full / 10) + Math.floor(columns / 20)
  const queue: number[] = []
  for (let s = 0; s < want; s += 1) {
    const x = qx0 + s * 4
    if (x + 1 > columns - 1) {
      break
    }
    queue.push(x)
  }
  queue.forEach((base, s) => {
    const id = serve + s
    // At the start of a serve everyone steps up one place.
    const x = p === 0 && base + 3 <= columns - 1 ? base + 2 : base
    const glyph = s === 0 && p >= 3 && p <= 5 ? HAND : kidOf(id)
    wide(top, x, glyph)
    if (front !== undefined) {
      const walk = p === 0 && (tick + s) % 2 === 0
      put(front, x, { ch: walk ? '╱' : '▐', color: LEGS, bg: look.low })
      put(front, x + 1, { ch: walk ? '╲' : '▌', color: LEGS, bg: look.low })
    }
  })

  // Kids who got their snack walk off along the floor with it.
  if (floor !== undefined) {
    for (let back = 1; back <= 6; back += 1) {
      const id = serve - back
      if (id < 0) {
        break
      }
      const x = qx0 + 1 + ((back - 1) * SERVE + p) * 2
      if (x + 3 > columns - 1) {
        break
      }
      wide(floor, x, kidOf(id))
      wide(floor, x + 2, snackAt(snackOf(id, slotX.length)))
    }
  }

  return rows.map((cells, r) => ({ key: `jause-${layers[r]}-${r}`, cells }))
}
