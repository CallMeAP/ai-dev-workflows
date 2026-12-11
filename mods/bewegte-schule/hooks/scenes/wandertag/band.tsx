// Wandertag: the class hikes along a trail through green hills, the teacher
// in front with a yellow flag, every kid with a backpack. Far away a summit
// cross on the highest mountain, a yellow trail sign points the way. Down on
// the meadow another group has its Jause on a checkered blanket. At night a
// tent and a campfire stand on the meadow and the trail is empty.
import { fill, hash, put, putText, putWide } from '../cells'
import type { Band, BandRow, Cell, LocalTime } from '../types'

export type Time = 'day' | 'evening' | 'night'

// Night 21:00-05:59, evening 18:00-20:59, else (and without a clock) day.
export const timeOf = (local: LocalTime | null): Time => {
  if (local === null) {
    return 'day'
  }
  if (local.hour >= 21 || local.hour < 6) {
    return 'night'
  }

  return local.hour >= 18 ? 'evening' : 'day'
}

// How many kids walk behind the teacher: more as the context fills, as many as fit.
export const kidCount = (columns: number, fillPct: number): number =>
  Math.max(1, Math.min(4 + Math.floor(fillPct / 25), Math.floor((columns - 8) / 6)))

type Layer = 'sky2' | 'sky' | 'far' | 'hills2' | 'hills' | 'path' | 'meadow'

// Which rows show for a given height, top to bottom.
const LAYERS: Layer[][] = [
  ['path'],
  ['hills', 'path'],
  ['hills', 'path', 'meadow'],
  ['far', 'hills', 'path', 'meadow'],
  ['sky', 'far', 'hills', 'path', 'meadow'],
  ['sky', 'far', 'hills2', 'hills', 'path', 'meadow'],
  ['sky2', 'sky', 'far', 'hills2', 'hills', 'path', 'meadow'],
]

type Look = {
  sky: readonly string[]
  mountain: string
  snow: string
  back: string
  hill: string
  pine: string
  path: string
  gravel: string
  meadow: string
  blade: string
}

const LOOKS: Record<Time, Look> = {
  day: {
    sky: ['#4f8fcc', '#63a0d6', '#79b1df'],
    mountain: '#7f8fb0',
    snow: '#eef3f8',
    back: '#7fb35a',
    hill: '#5c9a35',
    pine: '#2c5e2a',
    path: '#a8915f',
    gravel: '#7d6a44',
    meadow: '#4f8a2e',
    blade: '#79b84a',
  },
  evening: {
    sky: ['#2a2f5a', '#5a446a', '#a0606a'],
    mountain: '#6a5a7a',
    snow: '#f2c3b0',
    back: '#557a44',
    hill: '#456e30',
    pine: '#1f4220',
    path: '#86744e',
    gravel: '#5e5038',
    meadow: '#3f6e28',
    blade: '#5f9440',
  },
  night: {
    sky: ['#0e1630', '#141d3c', '#1a2548'],
    mountain: '#2e3652',
    snow: '#6e7896',
    back: '#22381f',
    hill: '#1b3018',
    pine: '#102010',
    path: '#4a4234',
    gravel: '#3a3428',
    meadow: '#162b14',
    blade: '#24401f',
  },
}

const SUN = '#ffd36b'
const STAR = '#fff4c2'
const CLOUD = '#e3ecf5'
const CROSS = '#e3c25a'
const YELLOW = '#dedc00'
const GREY = '#4A4A4A'
const RED = '#c50c1f'
const CLOTH = '#f2efe8'
const POST = '#7a4a2a'
const FLOWERS = ['#dedc00', '#B5007C', '#ffffff', '#0065ae'] as const

// Lower blocks by eighths: 0 is empty, 8 is a full cell.
const EIGHTHS = [' ', '▁', '▂', '▃', '▄', '▅', '▆', '▇', '█'] as const

export const band: Band = input => {
  const { columns, maxRows, tick, step, fill: full, local } = input

  if (columns < 24) {
    return null
  }

  const time = timeOf(local)
  const look = LOOKS[time]
  const night = time === 'night'
  const layers = LAYERS[Math.min(Math.max(maxRows, 1), LAYERS.length) - 1] as Layer[]
  const has = (layer: Layer): boolean => layers.includes(layer)
  const skyBottom = look.sky[2] as string

  const rows = new Map<Layer, Cell[]>()
  const row = (layer: Layer): Cell[] | undefined => rows.get(layer)
  for (const layer of layers) {
    const bg =
      layer === 'sky2' ? look.sky[0] : layer === 'sky' ? look.sky[1] : layer === 'far' ? skyBottom
        : layer === 'hills2' ? look.mountain : layer === 'hills' ? (has('hills2') ? look.back : has('far') ? look.mountain : skyBottom)
          : layer === 'path' ? look.path : look.meadow
    rows.set(layer, fill(columns, { ch: ' ', bg: bg as string }))
  }

  // Sky: stars at night, drifting clouds and birds by day, the sun or moon.
  for (const layer of ['sky2', 'sky'] as const) {
    const cells = row(layer)
    if (cells === undefined) {
      continue
    }
    const bg = cells[0]?.bg as string
    if (night) {
      for (let x = 0; x < columns; x += 1) {
        const h = hash(x * 37 + layer.length * 613)
        if (h % 13 === 0) {
          cells[x] = { ch: h % 4 === 0 ? '✧' : '·', color: STAR, bg, dim: (h + step) % 7 !== 0 }
        }
      }
    } else {
      const clouds = columns >= 100 ? 2 : 1
      for (let i = 0; i < clouds; i += 1) {
        if ((i + layer.length) % 2 !== 0 && has('sky2')) {
          continue
        }
        const length = 5 + (hash(i + 31) % 4)
        const x = ((Math.floor(step / 3) + (hash(i + 8) % columns) + i * Math.floor(columns / 2)) % (columns + length)) - length
        for (let k = 0; k < length; k += 1) {
          put(cells, x + k, { ch: k === 0 || k === length - 1 ? '▄' : '█', color: time === 'day' ? CLOUD : '#c9a0a8', bg })
        }
      }
      if (time === 'day' && layer === 'sky') {
        const bx = Math.round(columns * 0.3) + Math.round(Math.sin(tick / 5) * Math.min(6, columns / 12))
        put(cells, bx, { ch: tick % 4 < 2 ? 'v' : '⌄', color: '#1d2a3a', bg })
        put(cells, bx + 3, { ch: tick % 4 < 2 ? '⌄' : 'v', color: '#1d2a3a', bg })
      }
    }
  }
  const skyTop = row('sky2') ?? row('sky')
  if (skyTop !== undefined) {
    const bg = skyTop[0]?.bg as string
    const sx = Math.round(columns * 0.12)
    if (night) {
      putWide(skyTop, sx, '🌙', { bg })
    } else {
      put(skyTop, sx, { ch: '●', color: time === 'day' ? SUN : '#ffb46b', bg, bold: true })
    }
  }

  // Far mountains, drawn in eighths; the summit cross stands on the highest peak.
  const peakX = Math.round(columns * 0.74)
  const far = row('far')
  if (far !== undefined) {
    const peaks = [
      { at: 0.5, top: 4, slope: 0.7 },
      { at: 0.62, top: 6, slope: 0.6 },
      { at: 0.74, top: 8, slope: 0.6 },
      { at: 0.88, top: 5, slope: 0.7 },
    ]
    const wide = Math.min(1, 80 / columns)
    for (let x = 0; x < columns; x += 1) {
      let level = 1 + Math.round(Math.sin(x * 0.4) * 0.6)
      let top = 0
      for (const peak of peaks) {
        const v = peak.top - Math.abs(x - Math.round(columns * peak.at)) * peak.slope * wide * 1.6
        if (v > level) {
          level = v
          top = peak.top
        }
      }
      const eighth = Math.max(0, Math.min(8, Math.round(level)))
      if (eighth > 0) {
        // Snow on the upper part of the two highest peaks.
        const color = top >= 6 && level >= top - 1.5 ? look.snow : look.mountain
        far[x] = { ch: EIGHTHS[eighth] as string, color, bg: skyBottom }
      }
    }
    const above = row('sky')
    if (above !== undefined) {
      put(above, peakX, { ch: '┼', color: night ? '#8a7a50' : CROSS, bg: above[peakX]?.bg ?? skyBottom, bold: !night })
    } else {
      put(far, peakX, { ch: '+', color: night ? '#8a7a50' : CROSS, bg: look.snow, bold: true })
    }
  }

  // Rolling hills: a lighter back range, then the front hills with pines.
  const hillRow = (layer: 'hills2' | 'hills', color: string, seed: number): void => {
    const cells = row(layer)
    if (cells === undefined) {
      return
    }
    for (let x = 0; x < columns; x += 1) {
      const level = 5 + Math.sin(x * 0.11 + seed) * 2 + Math.sin(x * 0.29 + seed * 2) * 1.2
      const eighth = Math.max(1, Math.min(8, Math.round(level)))
      const bg = cells[x]?.bg as string
      const h = hash(x * 19 + seed * 101)
      cells[x] =
        eighth >= 8 && h % 5 === 0
          ? { ch: '▲', color: night ? look.pine : layer === 'hills' ? look.pine : '#4a8a3a', bg: color }
          : { ch: EIGHTHS[eighth] as string, color, bg }
    }
  }
  hillRow('hills2', look.back, 3)
  hillRow('hills', look.hill, 7)

  // A yellow trail sign (Austrian trails are marked yellow), pointing the way.
  const hills = row('hills')
  const path = row('path') as Cell[]
  const text = ' Gipfel 2 h '
  const signX = Math.round(columns * 0.18)
  if (hills !== undefined && columns >= 60) {
    put(hills, signX, { ch: '◀', color: GREY, bg: night ? '#6e6c20' : YELLOW, bold: true })
    putText(hills, signX + 1, text, { color: GREY, bg: night ? '#6e6c20' : YELLOW, bold: !night })
  }

  // The trail: gravel dots and the sign post.
  for (let x = 0; x < columns; x += 1) {
    const h = hash(x * 23 + 5)
    path[x] = h % 4 === 0 ? { ch: h % 3 === 0 ? '∙' : '·', color: look.gravel, bg: look.path } : { ch: ' ', bg: look.path }
  }
  if (hills !== undefined && columns >= 60) {
    put(path, signX + Math.floor(text.length / 2), { ch: '┃', color: POST, bg: look.path })
  }

  // The class: the teacher in front with a flag, the kids with backpacks behind.
  // They walk left one cell every two ticks and shuffle a little.
  if (!night) {
    const kids = kidCount(columns, full)
    const length = 4 + kids * 6
    const head = columns - 1 - (Math.floor(tick / 2) % (columns + length))
    putWide(path, head, '🚶', { bg: look.path })
    if (hills !== undefined) {
      put(hills, head + 1, { ch: '⚑', color: YELLOW, bg: hills[head + 1]?.bg ?? look.hill, bold: true })
    }
    for (let k = 0; k < kids; k += 1) {
      const shuffle = (tick + k * 3) % 5 === 0 ? 1 : 0
      const x = head + 4 + k * 6 + shuffle
      putWide(path, x, '🧒', { bg: look.path })
      putWide(path, x + 2, '🎒', { bg: look.path })
    }
  } else if (columns >= 40) {
    // At night only a lantern by the sign post glows.
    put(path, Math.round(columns * 0.18) - 2, { ch: '¡', color: SUN, bg: look.path, bold: (step % 3) !== 0 })
  }

  // The meadow: flowers, cows, a butterfly, and the Jause on a checkered blanket.
  const meadow = row('meadow')
  if (meadow !== undefined) {
    for (let x = 0; x < columns; x += 1) {
      const h = hash(x * 13 + 77)
      if (h % 5 === 0) {
        meadow[x] = h % 3 === 0
          ? { ch: '∗', color: FLOWERS[h % FLOWERS.length] as string, bg: look.meadow, dim: night }
          : { ch: '·', color: look.blade, bg: look.meadow }
      }
    }
    const bw = columns >= 80 ? 14 : 10
    const bx = Math.round(columns * 0.62)
    if (night) {
      putWide(meadow, bx, '⛺', { bg: look.meadow })
      putWide(meadow, bx + 4, '🔥', { bg: look.meadow })
      if (step % 2 === 0) {
        put(meadow, bx + 7, { ch: '∙', color: '#ffb347', bg: look.meadow })
      }
    } else {
      for (let k = 0; k < bw; k += 1) {
        put(meadow, bx + k, { ch: ' ', bg: k % 2 === 0 ? RED : CLOTH })
      }
      // Kids sit at both ends; one takes a bite now and then.
      const bite = step % 4 === 0
      putWide(meadow, bx - 2, bite ? '😋' : '🧒', { bg: look.meadow })
      putWide(meadow, bx + bw, '🧒', { bg: look.meadow })
      // Food on the blanket: the apple goes and comes back.
      putWide(meadow, bx + 1, '🥨', { bg: RED })
      if (step % 6 < 4) {
        putWide(meadow, bx + 4, '🍎', { bg: CLOTH })
      }
      if (bw >= 14) {
        putWide(meadow, bx + 7, '🧀', { bg: RED })
        putWide(meadow, bx + 10, '🥤', { bg: CLOTH })
      } else {
        putWide(meadow, bx + 7, '🥤', { bg: RED })
      }
      // A butterfly flutters over the left meadow.
      const span = Math.max(4, bx - 6)
      const p = Math.floor(tick / 2) % (2 * span)
      putWide(meadow, 1 + (p < span ? p : 2 * span - 1 - p), '🦋', { bg: look.meadow })
      if (columns >= 60) {
        putWide(meadow, columns - 6 - ((step >> 3) % 2), '🐄', { bg: look.meadow })
      }
    }
  }

  return layers.map((layer): BandRow => ({ key: `wt-${layer}`, cells: rows.get(layer) as Cell[] }))
}
