// The Krapfen bakery at Fasching: a striped awning, paper garlands in the
// shop window, trays of Krapfen with masks between them, and kids in costumes
// walking past. The trays empty over the day; closed from 19:00 to 6:00.
import { fill, hash, put, putText, putWide } from '../cells'
import type { Band, BandRow, Cell, LocalTime } from '../types'

const SKY = ['#1b2138', '#20283f', '#262f4a', '#29324e', '#2c3653', '#303a58']
const STAR = '#fff4c2'
const GOLD = '#e3b23c'
const WARM = '#ffd36b'
const BULBS = ['#d7263d', '#2e8b57', '#e3b23c', '#9fd8ef', '#c45ab3']
const WALL = '#7a4a2a'
const FRAME = '#4a2c14'
const DOOR = '#3a2212'
const AWNING = ['#a33a3a', '#e8d6a8']
const GLASS = '#f1c27a'
const GLASS_SHUT = '#3e3026'
const STRING = '#8a6a4a'
const CARD = '#e8d6a8'
const PAVE = '#3a4058'
const PAVE_LIT = '#55505e'

type Layer = 'sky' | 'sign' | 'awning' | 'garland' | 'top' | 'shelf' | 'street'

// Which layers show for a given height, top to bottom.
const LAYERS: Layer[][] = [
  ['shelf'],
  ['awning', 'shelf'],
  ['awning', 'shelf', 'street'],
  ['awning', 'garland', 'shelf', 'street'],
  ['sign', 'awning', 'garland', 'shelf', 'street'],
  ['sign', 'awning', 'garland', 'top', 'shelf', 'street'],
  ['sky', 'sign', 'awning', 'garland', 'top', 'shelf', 'street'],
  ['sky', 'sky', 'sign', 'awning', 'garland', 'top', 'shelf', 'street'],
]

// The shop is open from 6:00 to 19:00; with no clock it is open.
export const isOpen = (local: LocalTime | null): boolean => local === null || (local.hour >= 6 && local.hour < 19)

// Kids in costumes are out from 8:00 to 19:00.
export const kidsOut = (local: LocalTime | null): boolean => local === null || (local.hour >= 8 && local.hour < 19)

// Share of Krapfen still on the trays: full at 6:00, 40 % by 18:00, a few at night.
export const krapfenLeft = (local: LocalTime | null): number => {
  if (local === null) {
    return 1
  }

  return isOpen(local) ? 1 - (local.hour - 6) * 0.05 : 0.2
}

const KIDS = ['🦸', '👸', '🤡', '🧚', '🧙', '🤠', '🦄']

type Zone = 'pier' | 'glass' | 'frame' | 'door'

// What part of the shop front a column is: wall at the ends, a door, frames between panes.
const zoneOf = (x: number, columns: number, door: number): Zone => {
  if (x < 2 || x >= columns - 2) {
    return 'pier'
  }
  if (x === door || x === door + 6) {
    return 'frame'
  }
  if (x > door && x < door + 6) {
    return 'door'
  }

  return (x - 2) % 20 === 19 && Math.abs(x - door) > 3 && Math.abs(x - door - 6) > 3 ? 'frame' : 'glass'
}

type Ctx = { columns: number; tick: number; step: number; fill: number; open: boolean; left: number; door: number; zones: Zone[] }

const glassBg = (s: Ctx): string => (s.open ? GLASS : GLASS_SHUT)

// The plain look of a shop-front cell in a window row.
const frontCell = (zone: Zone, s: Ctx): Cell =>
  zone === 'pier' ? { ch: ' ', bg: WALL } : zone === 'frame' ? { ch: ' ', bg: FRAME } : zone === 'door' ? { ch: ' ', bg: DOOR } : { ch: ' ', bg: glassBg(s) }

const skyRow = (r: number, bg: string, s: Ctx): Cell[] => {
  const row = fill(s.columns, { ch: ' ', bg })

  for (let x = 0; x < s.columns; x += 1) {
    const h = hash(r * 1000 + x + 41)

    if (h % 31 === 0) {
      row[x] = { ch: '⋆', color: STAR, bg, dim: (h + s.step) % 5 !== 0, star: true }
    }
    // Confetti drifts down past the stars.
    const c = hash(x * 53 + 9)
    if (c % 13 === 0 && (Math.floor(s.tick / 3) + (c >>> 8)) % 6 === r) {
      row[x] = { ch: '•', color: BULBS[(c >>> 4) % BULBS.length] as string, bg }
    }
  }

  return row
}

// The facade with the shop sign over the left window.
const signRow = (s: Ctx): Cell[] => {
  const row = fill(s.columns, { ch: ' ', bg: WALL })
  const text = s.columns >= 50 ? ' Bäckerei · Krapfen ' : ' Bäckerei '
  const at = Math.max(3, Math.floor((s.door - text.length) / 2))

  putText(row, at, text, { color: s.open ? GOLD : '#9a8050', bg: FRAME, bold: true })
  if (at >= 6) {
    putWide(row, at - 3, '🎭', { bg: WALL })
    putWide(row, at + text.length + 1, '🎭', { bg: WALL })
  }
  // A lamp over the door.
  put(row, s.door + 3, { ch: '●', color: s.open ? WARM : '#8a7a5a', bg: WALL })

  return row
}

const awningRow = (s: Ctx): Cell[] =>
  s.zones.map((zone, x): Cell => (zone === 'pier' ? { ch: ' ', bg: WALL } : { ch: ' ', bg: AWNING[Math.floor(x / 2) % 2] as string }))

// Paper pennants on a string across the top of the window.
const garlandRow = (s: Ctx): Cell[] =>
  s.zones.map((zone, x): Cell => {
    if (zone !== 'glass') {
      return frontCell(zone, s)
    }
    const color = BULBS[Math.floor(x / 3) % BULBS.length] as string

    // Only whole pennants: both halves must sit on glass.
    if (x % 3 === 0 && s.zones[x + 1] === 'glass') {
      return { ch: '◥', color, bg: glassBg(s) }
    }
    if (x % 3 === 1 && s.zones[x - 1] === 'glass') {
      return { ch: '◤', color, bg: glassBg(s) }
    }

    return { ch: '─', color: STRING, bg: glassBg(s) }
  })

// The door's sign: OFFEN or ZU on a cream card.
const doorSign = (row: Cell[], s: Ctx): void => {
  const text = s.open ? 'OFFEN' : ' ZU  '

  putText(row, s.door + 1, text, { color: s.open ? '#2e8b57' : '#a33a3a', bg: CARD, bold: true })
}

// The upper shelf: masks, balloons and streamers.
const topRow = (s: Ctx): Cell[] => {
  const row = s.zones.map(zone => frontCell(zone, s))

  for (let x = 2; x < s.columns - 3; x += 1) {
    if (s.zones[x] !== 'glass' || s.zones[x + 1] !== 'glass') {
      continue
    }
    const slot = x % 8
    if (slot === 2) {
      putWide(row, x, hash(x) % 3 === 0 ? '🎈' : '🎭', { bg: glassBg(s) })
    } else if (slot === 5 || slot === 6) {
      // Streamers wave a little every 3 s.
      put(row, x, { ch: (s.step + x) % 2 === 0 ? '~' : '⌒', color: BULBS[(x >> 3) % BULBS.length] as string, bg: glassBg(s) })
    }
  }
  doorSign(row, s)

  return row
}

// The trays: Krapfen side by side, now and then a mask or a pretzel.
const shelfRow = (s: Ctx, withSign: boolean): Cell[] => {
  const row = s.zones.map(zone => frontCell(zone, s))

  for (let x = 2; x < s.columns - 3; x += 2) {
    if (s.zones[x] !== 'glass' || s.zones[x + 1] !== 'glass') {
      continue
    }
    const slot = x >> 1
    const bg = glassBg(s)

    if (slot % 9 === 4) {
      putWide(row, x, '🎭', { bg })
    } else if (slot % 13 === 7) {
      putWide(row, x, '🥨', { bg })
    } else if (hash(slot * 7 + 3) % 100 < s.left * 100) {
      putWide(row, x, '🍩', { bg })
    } else {
      // Sugar crumbs where a Krapfen was sold.
      put(row, x, { ch: '·', color: '#fff8e8', bg })
    }
  }
  if (withSign) {
    doorSign(row, s)
  } else {
    put(row, s.door + 4, { ch: '•', color: GOLD, bg: DOOR })
  }

  return row
}

// The pavement: lit in front of the window while open, confetti growing with the context.
const streetRow = (s: Ctx): Cell[] =>
  s.zones.map((_, x): Cell => {
    const bg = s.open && x >= 2 && x < s.columns - 2 ? PAVE_LIT : PAVE
    const h = hash(x * 7 + 3)

    return h % 100 < s.fill * 0.4 ? { ch: h % 2 === 0 ? '•' : '·', color: BULBS[(h >>> 7) % BULBS.length] as string, bg } : { ch: ' ', bg }
  })

// Kids in costumes, in pairs, walking both ways; some carry a balloon.
// When the row holds the door sign, they are not drawn over the door.
const drawKids = (row: Cell[], s: Ctx, hasSign: boolean): void => {
  const walk = (x: number, glyph: string): void => {
    if (hasSign && [s.zones[x], s.zones[x + 1]].some(z => z === 'door' || z === 'frame')) {
      return
    }
    putWide(row, x, glyph, { bg: row[x]?.bg ?? PAVE })
  }

  const span = s.columns + 10
  const groups = Math.max(1, Math.floor(s.columns / 28))

  for (let i = 0; i < groups; i += 1) {
    const dir = i % 2 === 0 ? 1 : -1
    const start = hash(i * 101 + 5) % span
    const x = ((((start + dir * Math.floor(s.tick / 2)) % span) + span) % span) - 5
    const kids = [KIDS[hash(i * 3) % KIDS.length], KIDS[hash(i * 3 + 1) % KIDS.length]] as string[]

    kids.forEach((kid, k) => walk(x + k * 3, kid))
    // Even groups walk right; the balloon goes in front.
    if (i % 2 === 0) {
      walk(x + 6, '🎈')
    }
  }
}

export const band: Band = input => {
  const { columns, maxRows, tick, step, fill: full, local } = input

  if (columns < 24) {
    return null
  }

  const door = Math.floor(columns * 0.62)
  const open = isOpen(local)
  const s: Ctx = {
    columns,
    tick,
    step,
    fill: full,
    open,
    left: krapfenLeft(local),
    door,
    zones: Array.from({ length: columns }, (_, x) => zoneOf(x, columns, door)),
  }
  const layers = LAYERS[Math.min(maxRows, LAYERS.length) - 1] as Layer[]
  const skies = layers.filter(l => l === 'sky').length
  const rows = layers.map((layer, r): Cell[] => {
    switch (layer) {
      case 'sky':
        return skyRow(r, SKY[6 - skies + r] as string, s)
      case 'sign':
        return signRow(s)
      case 'awning':
        return awningRow(s)
      case 'garland':
        return garlandRow(s)
      case 'top':
        return topRow(s)
      case 'shelf':
        return shelfRow(s, !layers.includes('top'))
      case 'street':
        return streetRow(s)
    }
  })

  if (kidsOut(local)) {
    drawKids(rows[rows.length - 1] as Cell[], s, !layers.includes('street'))
  }

  return rows.map((cells, r): BandRow => ({ key: `krapfen-${layers[r]}-${r}`, cells }))
}
