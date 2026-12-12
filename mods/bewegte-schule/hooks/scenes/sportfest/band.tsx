// Sportfest: a relay race on the track. Bunting over the sky, a crowd in the
// stands doing the wave, a podium with 2-1-3 on the right, the finish line
// with its ribbon. Each race: start call, three legs with baton handovers,
// the ribbon breaks, confetti, then the next race. At night the field is empty
// and only the trophy waits on the podium.
import { fill, hash, put, putText, putWide } from '../cells'
import { nightLight } from '../night'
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

type Layer = 'bunting' | 'sky2' | 'sky' | 'high' | 'low' | 'lane1' | 'lane2' | 'grass'

// Which rows show for a given height, top to bottom.
const LAYERS: Layer[][] = [
  ['lane1'],
  ['low', 'lane1'],
  ['high', 'low', 'lane1'],
  ['high', 'low', 'lane1', 'lane2'],
  ['sky', 'high', 'low', 'lane1', 'lane2'],
  ['bunting', 'sky', 'high', 'low', 'lane1', 'lane2'],
  ['bunting', 'sky', 'high', 'low', 'lane1', 'lane2', 'grass'],
  ['bunting', 'sky2', 'sky', 'high', 'low', 'lane1', 'lane2', 'grass'],
]

type Look = { sky: readonly string[]; stands: string; field: string; track: string; line: string }

const LOOKS: Record<Time, Look> = {
  day: { sky: ['#3d7fc0', '#4a8bc8', '#5897cf', '#66a3d6'], stands: '#3b4150', field: '#4f8a2e', track: '#b0472f', line: '#efe6dc' },
  evening: { sky: ['#2a2f5a', '#3d3863', '#5a446a', '#7a5068'], stands: '#30343f', field: '#3f6e28', track: '#8f3b2a', line: '#cfc4b8' },
  night: { sky: ['#0e1630', '#121b38', '#162040', '#1a2548'], stands: '#22262f', field: '#1f3a1a', track: '#4a2620', line: '#6e6660' },
}

// Brand colours: blue, green, yellow, red, magenta.
const BRAND = ['#0065ae', '#68b022', '#dedc00', '#c50c1f', '#B5007C'] as const
const BLUE = '#0065ae'
const GREEN = '#68b022'
const YELLOW = '#dedc00'
const GREY = '#4A4A4A'
const WHITE = '#ffffff'
const SUN = '#ffd36b'
const STAR = '#fff4c2'
const CLOUD = '#e3ecf5'
const CHECKER = '#1d1d1d'
// Podium blocks: gold (brand yellow), silver, bronze.
const GOLD_BLOCK = '#dedc00'
const SILVER = '#d4d9df'
const BRONZE = '#c8864a'

// The start call, then the run, then the cheering after the finish (in ticks).
const START = 6
const HOLD = 12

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

  // Podium on the right from 40 columns; the finish line just left of it.
  const showPodium = columns >= 40
  const pw = columns >= 80 ? 5 : 4
  const px = columns - 3 * pw - 2
  const fx = showPodium ? px - 6 : columns - 5
  const standEnd = showPodium ? px - 3 : columns

  // The race clock: race n, and c ticks since the start shot (negative while the call runs).
  const run = fx - 2
  const period = START + run + HOLD
  const n = Math.floor(tick / period)
  const c = (tick % period) - START
  const finished = c >= run
  const winner = hash(n + 5) % 2
  const slow = 0.8 + (hash(n + 9) % 12) / 100
  const xOf = (lane: number): number => {
    const v = lane === winner ? 1 : slow

    return Math.min(columns - 3, 2 + Math.max(0, Math.floor(c * v)))
  }

  const skyBg = (layer: Layer): string =>
    (layer === 'bunting' ? look.sky[0] : layer === 'sky2' ? look.sky[1] : layer === 'sky' ? look.sky[2] : look.sky[3]) as string

  const rows = new Map<Layer, Cell[]>()
  for (const layer of layers) {
    const bg =
      layer === 'lane1' || layer === 'lane2'
        ? look.track
        : layer === 'low' || layer === 'grass'
          ? look.field
          : skyBg(layer)
    rows.set(layer, fill(columns, { ch: ' ', bg }))
  }
  const row = (layer: Layer): Cell[] | undefined => rows.get(layer)

  // Sky rows: stars at night, clouds by day, the sun or moon.
  for (const layer of ['bunting', 'sky2', 'sky'] as const) {
    const cells = row(layer)
    if (cells === undefined) {
      continue
    }
    const bg = skyBg(layer)
    if (night) {
      for (let x = 0; x < columns; x += 1) {
        const h = hash(x * 41 + layer.length * 977)
        if (h % 15 === 0) {
          cells[x] = { ch: h % 3 === 0 ? '✧' : '·', color: STAR, bg, dim: (h + step) % 6 !== 0 }
        }
      }
    } else if (layer !== 'bunting' && time === 'day') {
      // Two clouds drift slowly right.
      for (let i = 0; i < 2; i += 1) {
        const length = 4 + (hash(i + 21) % 4)
        const x = (Math.floor(step / 2) + hash(i + 3) % columns + i * Math.floor(columns / 2)) % (columns + length) - length
        if ((i + layer.length) % 2 === 0) {
          for (let k = 0; k < length; k += 1) {
            put(cells, x + k, { ch: k === 0 || k === length - 1 ? '▄' : '█', color: CLOUD, bg })
          }
        }
      }
    }
  }
  const top = row(layers[0] as Layer)
  if (top !== undefined && ['bunting', 'sky2', 'sky'].includes(layers[0] as Layer)) {
    const sx = Math.round(columns * 0.88)
    if (night) {
      putWide(top, sx, '🌙', { bg: skyBg(layers[0] as Layer) })
    } else {
      put(top, sx, { ch: '●', color: time === 'day' ? SUN : '#ffb46b', bg: skyBg(layers[0] as Layer), bold: true })
    }
  }

  // Bunting: pennants in the brand colours on a string; they flutter in turn.
  const bunting = row('bunting')
  if (bunting !== undefined) {
    const bg = skyBg('bunting')
    for (let x = 1; x < columns - 2; x += 1) {
      if (bunting[x]?.ch !== ' ' && bunting[x]?.ch !== '·' && bunting[x]?.ch !== '✧') {
        continue
      }
      if (x % 3 === 0) {
        const flutter = (x / 3 + Math.floor(tick / 2)) % 7 === 0
        put(bunting, x, { ch: flutter ? '▾' : '▼', color: BRAND[(x / 3) % BRAND.length] as string, bg, dim: night })
      } else {
        put(bunting, x, { ch: '─', color: '#d8dde3', bg, dim: true })
      }
    }
    putWide(bunting, 0, '🚩', { bg })
  }

  // Balloons bob slowly through the sky by day.
  const sky = row('sky') ?? row('sky2')
  if (sky !== undefined && !night) {
    const bg = sky[0]?.bg ?? skyBg('sky')
    const span = Math.max(4, standEnd - 4)
    for (let i = 0; i < (columns >= 80 ? 2 : 1); i += 1) {
      const x = 2 + ((Math.floor(step / 2) + hash(i + 40) % span) % span)
      putWide(sky, x, '🎈', { bg })
    }
  }

  // The stands: a crowd that does the wave, and cheers all at once after the finish.
  const high = row('high')
  if (high !== undefined) {
    const density = 50 + Math.round(full / 2)
    const wave = ((tick * 2) % (standEnd + 24)) - 12
    for (let x = 0; x < standEnd; x += 1) {
      put(high, x, { ch: night ? '▁' : ' ', color: '#4a505e', bg: look.stands, dim: true })
    }
    for (let k = 0; 1 + k * 4 + 2 < standEnd; k += 1) {
      const x = 1 + k * 4
      if (night || hash(k * 17 + 3) % 100 >= density) {
        continue
      }
      const color = BRAND[hash(k + 7) % BRAND.length] as string
      const cheer = (finished && c < run + HOLD) || Math.abs(x + 1 - wave) < 4
      put(high, x, { ch: cheer ? '\\' : ' ', color, bg: look.stands, bold: true })
      put(high, x + 1, { ch: 'o', color, bg: look.stands, bold: true })
      put(high, x + 2, { ch: cheer ? '/' : ' ', color, bg: look.stands, bold: true })
    }
  }

  // In front of the stands: a fence with the Sportfest banner and the starter's call.
  const low = row('low')
  if (low !== undefined) {
    for (let x = 0; x < standEnd; x += 1) {
      put(low, x, { ch: x % 4 === 0 ? '┼' : '─', color: '#d8dde3', bg: look.field, dim: night })
    }
    const text = ' Sportfest '
    const from = 10 + Math.floor((standEnd - 10 - text.length) / 2)
    const banner = standEnd - 10 >= text.length
    if (banner) {
      putText(low, from, text, { color: WHITE, bg: night ? '#163a5c' : BLUE, bold: !night })
    }
    if (!night && c < 0) {
      const call = c < -4 ? 'Achtung' : c < -2 ? 'Fertig' : 'Los!'
      putText(low, 1, ` ${call} `, { color: YELLOW, bg: look.field, bold: true })
    }
    // The teacher with the megaphone stands by the finish line, clear of the banner.
    if (!night && fx - 4 >= (banner ? from + text.length : 0)) {
      putWide(low, fx - 4, '📣', { bg: look.field })
    }
  }

  // The podium: 2, 1, 3. Kids on the blocks by day, the trophy waits at night.
  if (showPodium) {
    const blocks = [
      { x: px, place: 2, color: SILVER },
      { x: px + pw, place: 1, color: GOLD_BLOCK },
      { x: px + 2 * pw, place: 3, color: BRONZE },
    ]
    const mid = (x: number): number => x + Math.floor((pw - 2) / 2)
    if (low !== undefined) {
      for (const block of blocks) {
        for (let k = 0; k < pw; k += 1) {
          put(low, block.x + k, { ch: ' ', bg: block.color })
        }
        put(low, block.x + Math.floor(pw / 2), { ch: String(block.place), color: GREY, bg: block.color, bold: true })
      }
    }
    const one = blocks[1] as { x: number; color: string }
    if (high !== undefined) {
      for (let k = 0; k < pw; k += 1) {
        put(high, one.x + k, { ch: ' ', bg: one.color })
      }
      putWide(high, mid(one.x), night ? '🏆' : '🥇', { bg: one.color })
      if (!night) {
        putWide(high, mid(px), '🧒', { bg: skyBg('high') })
        putWide(high, mid(px + 2 * pw), '🧒', { bg: skyBg('high') })
      }
    }
    const above = row('sky')
    if (above !== undefined && !night) {
      putWide(above, mid(one.x), '🧒', { bg: skyBg('sky') })
    }
  }

  // Confetti over everything above the stands after the finish.
  if (finished && !night) {
    for (const layer of ['bunting', 'sky2', 'sky'] as const) {
      const cells = row(layer)
      if (cells === undefined) {
        continue
      }
      for (let x = 0; x < columns; x += 1) {
        // New confetti every step (3 s), half as dense as before.
        const h = hash(x * 7 + layer.length * 131 + step * 3)
        if (cells[x]?.ch === ' ' && h % 18 === 0) {
          cells[x] = { ch: h % 2 === 0 ? '•' : '▪', color: BRAND[h % BRAND.length] as string, bg: skyBg(layer) }
        }
      }
    }
  }

  // The track: lane lines, lane numbers, the checkered finish line and the ribbon.
  const lanes = (['lane1', 'lane2'] as const).filter(has)
  lanes.forEach((layer, i) => {
    const cells = row(layer) as Cell[]
    for (let x = 0; x < columns; x += 1) {
      cells[x] = { ch: '▔', color: look.line, bg: look.track, dim: true }
    }
    put(cells, 0, { ch: String(i + 1), color: WHITE, bg: look.track, bold: true })
    put(cells, 1, { ch: '▏', color: look.line, bg: look.track })
    put(cells, fx, { ch: '▚', color: WHITE, bg: CHECKER })
    const broken = finished && !night
    put(cells, fx + 1, broken ? { ch: i === 0 ? '╲' : '╱', color: YELLOW, bg: look.track, dim: true } : { ch: '┃', color: YELLOW, bg: look.track, bold: true })
  })
  if (!has('lane2') && !showPodium) {
    // One lane and no podium: the trophy waits past the finish.
    putWide(row('lane1') as Cell[], columns - 2, '🏆', { bg: look.track })
  }

  // The relay: two teams, three legs each. Next runners wait at the handovers;
  // a runner who handed over stands aside for a moment.
  if (!night) {
    const handovers = [2 + Math.round(run / 3), 2 + Math.round((2 * run) / 3)]
    lanes.forEach((layer, lane) => {
      const cells = row(layer) as Cell[]
      const x = xOf(lane)
      for (const h of handovers) {
        if (x < h - 1) {
          putWide(cells, h, '🧍', { bg: look.track })
        } else if (x - h < 8 && h - 3 > 1) {
          putWide(cells, h - 3, '🧍', { bg: look.track })
        }
      }
      if (c >= 0 && !finished) {
        put(cells, x - 1, { ch: '━', color: lane === 0 ? BLUE : GREEN, bg: look.track, bold: true })
      }
      putWide(cells, x, '🏃', { bg: look.track })
    })
  }

  // The infield: grass, flowers, a ball rolling and a drinks table.
  const grass = row('grass')
  if (grass !== undefined) {
    for (let x = 0; x < columns; x += 1) {
      const h = hash(x * 13 + 401)
      if (h % 5 === 0) {
        grass[x] = h % 3 === 0 ? { ch: '∗', color: h % 2 === 0 ? YELLOW : '#B5007C', bg: look.field, dim: night } : { ch: '·', color: '#79b84a', bg: look.field }
      }
    }
    if (!night) {
      const span = Math.max(2, Math.floor(columns / 2))
      const p = Math.floor(tick / 2) % (2 * span)
      putWide(grass, 2 + (p < span ? p : 2 * span - 1 - p), '🏐', { bg: look.field })
      if (columns >= 60) {
        const tx = columns - 8
        putWide(grass, tx, '🥤', { bg: look.field })
        putWide(grass, tx + 2, '🍎', { bg: look.field })
      }
    }
  }

  const out: BandRow[] = layers.map(layer => ({ key: `sf-${layer}`, cells: rows.get(layer) as Cell[] }))
  if (night) {
    nightLight(out[0]?.cells, step, ' ▔')
  }

  return out
}
