// Countdown on the town square: the big clock on the town hall, the cathedral
// spire with the Pummerin bell, houses round the square and the crowd below.
// At midnight the bell rings, Donauwalzer notes float up and the crowd cheers.
import { fill, hash, put, putText, putWide } from '../cells'
import type { Band, BandRow, Cell } from '../types'
import { clockText, momentAt, wishText } from './clock'

// The night sky, top to horizon.
const SKY = ['#1b2138', '#20283f', '#262f4a', '#29324e', '#2c3653', '#303a58']
const SKY_SET = new Set(SKY)
const STAR = '#fff4c2'
const GOLD = '#e3b23c'
const WINDOW = '#ffd36b'
const EARTH = '#262e45'
// The town hall, its copper roof and the dark clock face.
const HALL = '#4a4f6a'
const COPPER = '#4f8f7a'
const FACE = '#141a2c'
// The cathedral spire.
const SPIRE = '#5a6380'
// House fronts round the square.
const HOUSES = ['#3b3350', '#40364a', '#353d55', '#3d3a4f']
// Bobble hats in the crowd, and the dark coats between them.
const HATS = ['#d7263d', '#2e8b57', '#e3b23c', '#9fd8ef', '#c45ab3', '#e6eef5']
const COATS = ['#2a2f45', '#33283a', '#2a2c3e', '#2e2a40']
const SPARK = ['#fff4c2', '#ffb347']
// Top and bottom pixel of a big digit cell.
const HALF = [' ', '▄', '▀', '█'] as const
// Digits five pixels tall, three wide, '#' lit.
const FONT: Record<string, string[]> = {
  '0': ['###', '# #', '# #', '# #', '###'],
  '1': [' # ', '## ', ' # ', ' # ', '###'],
  '2': ['###', '  #', '###', '#  ', '###'],
  '3': ['###', '  #', '###', '  #', '###'],
  '4': ['# #', '# #', '###', '  #', '  #'],
  '5': ['###', '#  ', '###', '  #', '###'],
  '6': ['###', '#  ', '###', '# #', '###'],
  '7': ['###', '  #', '  #', '  #', '  #'],
  '8': ['###', '# #', '###', '# #', '###'],
  '9': ['###', '# #', '###', '  #', '###'],
  ':': [' ', '#', ' ', '#', ' '],
}
const skyOf = (r: number, rows: number): string => SKY[Math.max(0, SKY.length - (rows - r))] as string

// Big digits, three rows tall, drawn from (x, top).
const putBig = (grid: Cell[][], x: number, top: number, text: string, look: { color: string; bg: string }): void => {
  let at = x

  for (const ch of text) {
    const glyph = FONT[ch] ?? FONT['0'] as string[]
    const wide = glyph[0]?.length ?? 0

    for (let r = 0; r < 3; r += 1) {
      for (let c = 0; c < wide; c += 1) {
        const up = glyph[r * 2]?.[c] === '#' ? 2 : 0
        const down = glyph[r * 2 + 1]?.[c] === '#' ? 1 : 0
        const row = grid[top + r]

        if (row !== undefined) {
          put(row, at + c, { ch: HALF[up + down] as string, color: look.color, bg: look.bg, bold: true })
        }
      }
    }
    at += wide + 1
  }
}

const bigWidth = (text: string): number => Array.from(text).reduce((sum, ch) => sum + (ch === ':' ? 2 : 4), -1)

export const band: Band = input => {
  const { columns, maxRows, tick, step, fill: full, local } = input

  if (columns < 24) {
    return null
  }

  const rows = Math.min(maxRows, 8)
  const crowdRows = rows >= 4 ? 2 : 1
  const big = rows >= 6
  const ground = rows - crowdRows
  // Top row of the clock face (big: three rows).
  const clockTop = ground - 1 - (big ? 2 : 0)
  const grid: Cell[][] = Array.from({ length: rows }, (_, r) => fill(columns, { ch: ' ', bg: skyOf(r, rows) }))
  const moment = momentAt(tick, local)
  const party = moment.since >= 0

  // Stars, a few twinkling.
  for (let r = 0; r < Math.min(ground, 3); r += 1) {
    for (let x = 0; x < columns; x += 1) {
      const h = hash(r * 977 + x * 13 + 5)

      if (h % 19 === 0) {
        put(grid[r] as Cell[], x, { ch: h % 3 === 0 ? '·' : '⋆', color: STAR, bg: skyOf(r, rows), dim: (h + step) % 5 !== 0, star: true })
      }
    }
  }

  // The clock face and the town hall round it.
  const text = clockText(moment)
  const faceWidth = big ? bigWidth(text) + 4 : text.length + 4
  const faceX = Math.floor((columns - faceWidth) / 2)
  const hallX = faceX - 2
  const hallWidth = faceWidth + 4
  // The clock tower above the hall: narrow, with a pointed copper cap.
  const tower = Math.max(4, Math.floor(faceWidth / 3))
  const tx = Math.floor((columns - tower) / 2)

  for (let r = 0; r < ground; r += 1) {
    const row = grid[r] as Cell[]

    if (r < clockTop - 1) {
      if (r === 0) {
        const cap = tower % 2 === 0 ? 4 : 3
        const cx = tx + Math.floor((tower - cap) / 2)

        put(row, cx, { ch: '◢', color: COPPER, bg: skyOf(r, rows) })
        for (let c = 1; c < cap - 1; c += 1) {
          put(row, cx + c, { ch: '█', color: COPPER, bg: COPPER })
        }
        put(row, cx + cap - 1, { ch: '◣', color: COPPER, bg: skyOf(r, rows) })
      } else {
        for (let c = 0; c < tower; c += 1) {
          put(row, tx + c, { ch: ' ', bg: HALL })
        }
        if (r === 1 && tower >= 6) {
          // A lit window in the belfry.
          put(row, tx + Math.floor(tower / 2), { ch: '▄', color: WINDOW, bg: HALL })
        }
      }
    } else if (r === clockTop - 1) {
      // The hall's roof line.
      put(row, hallX, { ch: '◢', color: COPPER, bg: skyOf(r, rows) })
      for (let c = 1; c < hallWidth - 1; c += 1) {
        put(row, hallX + c, { ch: '█', color: COPPER, bg: COPPER })
      }
      put(row, hallX + hallWidth - 1, { ch: '◣', color: COPPER, bg: skyOf(r, rows) })
    } else {
      for (let c = 0; c < hallWidth; c += 1) {
        put(row, hallX + c, { ch: ' ', bg: HALL })
      }
      put(row, faceX, { ch: '▐', color: GOLD, bg: HALL })
      for (let c = 1; c < faceWidth - 1; c += 1) {
        put(row, faceX + c, { ch: ' ', bg: FACE })
      }
      put(row, faceX + faceWidth - 1, { ch: '▌', color: GOLD, bg: HALL })
    }
  }

  // The time: the colon blinks each tick while the real minute shows.
  const shown = moment.second === null && tick % 2 === 1 ? text.replace(':', ' ') : text
  const ink = party ? STAR : moment.left <= 10 ? '#ff8c1a' : GOLD

  if (big) {
    putBig(grid, faceX + 2, clockTop, text, { color: ink, bg: FACE })
    if (shown !== text) {
      // Blank the colon cells on the off tick.
      const colon = faceX + 2 + 8

      for (let r = clockTop; r < clockTop + 3; r += 1) {
        put(grid[r] as Cell[], colon, { ch: ' ', bg: FACE })
      }
    }
  } else {
    putText(grid[clockTop] as Cell[], faceX + 2, shown, { color: ink, bg: FACE, bold: true })
  }

  // The wish beside the clock: right of the hall, else left of it, else in the
  // top row beside the tower; a shorter wish when the long one fits nowhere.
  const wishLook = { color: party ? GOLD : moment.left <= 10 ? '#ffb347' : STAR, bold: party || moment.left <= 10 }
  const spotFor = (len: number): [number, number] | null => {
    const row = big ? clockTop + 1 : clockTop
    const tries: [number, number][] = [[row, hallX + hallWidth + 2], [row, hallX - 2 - len]]

    if (clockTop - 1 > 0) {
      tries.push([0, tx + tower + 2], [0, tx - 2 - len])
    }

    return tries.find(([, x]) => x >= 0 && x + len <= columns) ?? null
  }
  const long = wishText(moment, step)
  const wish = spotFor(Array.from(long).length) !== null ? long : wishText(moment, step, true)
  const wishLen = Array.from(wish).length
  const [wishRow, wishX] = spotFor(wishLen) ?? [-1, -1]
  // Cells next to the wish stay clear of notes and sparklers.
  const nearWish = (r: number, x: number): boolean => r === wishRow && x >= wishX - 1 && x <= wishX + wishLen

  // The cathedral spire on the left, wider each row down; the bell hangs in it.
  const spireX = Math.max(2, Math.floor(columns * 0.14))
  const showSpire = hallX - spireX >= 8

  // Houses round the square in the rows just above the crowd.
  const houseTop = Math.max(0, ground - (rows >= 5 ? 2 : 1))

  if (rows >= 3) {
    for (let x = 0; x < columns; x += 1) {
      const lot = Math.floor(x / 7)
      const h = hash(lot * 31 + 3)
      const top = houseTop + (h % 2 === 0 && ground - houseTop > 1 ? 1 : 0)
      const inHall = x >= hallX - 1 && x <= hallX + hallWidth

      if (inHall || (showSpire && Math.abs(x - spireX) <= 3)) {
        continue
      }
      for (let r = top; r < ground; r += 1) {
        const bg = HOUSES[lot % HOUSES.length] as string
        const lit = x % 7 !== 0 && x % 2 === 1 && hash(x * 7 + r) % 3 !== 0

        put(grid[r] as Cell[], x, lit ? { ch: '▄', color: WINDOW, bg, dim: hash(x + r + 99) % 4 === 0 } : { ch: ' ', bg })
      }
    }
  }

  if (showSpire) {
    const spireRows = ground
    let bellRow = -1

    for (let r = 0; r < spireRows; r += 1) {
      const row = grid[r] as Cell[]
      const bg = skyOf(r, rows)

      if (r === 0) {
        // The thin tip; a full peak when the band is low.
        put(row, spireX, { ch: ground <= 2 ? '▲' : '▄', color: SPIRE, bg })
        continue
      }

      // Wider every second row: a slope where it widens, straight sides between.
      const half = 1 + Math.floor((r - 1) / 2)
      const widens = (r - 1) % 2 === 0

      put(row, spireX - half, { ch: widens ? '◢' : '▐', color: SPIRE, bg })
      for (let c = -half + 1; c < half; c += 1) {
        put(row, spireX + c, { ch: '█', color: SPIRE, bg: SPIRE })
      }
      put(row, spireX + half, { ch: widens ? '◣' : '▌', color: SPIRE, bg })
      if (half >= 2 && bellRow < 0 && r >= spireRows - 2) {
        bellRow = r
      }
    }

    // The Pummerin: in the spire where it is wide enough, else in the sky beside it.
    // After midnight it rings in bursts of 40 ticks (30 s) every 160 ticks; the demo loop rings all through.
    const ring = party && (moment.real ? tick % 160 : moment.since) < 40
    const bellAt = bellRow >= 0 ? { r: bellRow, x: spireX - 1 } : { r: 0, x: spireX + 2 }
    const bellLine = grid[bellAt.r] as Cell[]

    putWide(bellLine, bellAt.x, '🔔', { bg: bellRow >= 0 ? FACE : skyOf(bellAt.r, rows), dim: !party })
    if (ring) {
      // Sound rings either side of the spire, on whatever is behind.
      const width = 1 + Math.floor(bellAt.r / 2) + 2
      const wave = (x: number, ch: string): void => put(bellLine, x, { ch, color: GOLD, bg: bellLine[x]?.bg ?? skyOf(bellAt.r, rows) })

      if (bellRow >= 0) {
        wave(spireX - width, tick % 2 === 0 ? '(' : '‹')
        wave(spireX + width, tick % 2 === 0 ? ')' : '›')
      } else {
        wave(spireX + 4, tick % 2 === 0 ? ')' : '›')
      }
    }
  }

  if (wishRow >= 0) {
    const row = grid[wishRow] as Cell[]

    Array.from(wish).forEach((ch, i) => {
      const bg = row[wishX + i]?.bg ?? skyOf(wishRow, rows)

      put(row, wishX + i, { ch, bg, ...wishLook })
    })
  }

  // Donauwalzer notes drift up and to the right in three-four time.
  if (party) {
    const notes = Math.max(3, Math.floor(columns / 9))

    for (let i = 0; i < notes; i += 1) {
      const h = hash(i * 53 + 11)
      const climb = Math.floor((tick + (h % 12)) / 3)
      const r = ground - 1 - (climb % Math.max(1, ground))
      const x = (h % columns) + Math.floor((tick + i) / 2) % 6
      const row = grid[r]
      const cell = row?.[x]

      if (row !== undefined && cell !== undefined && cell.ch === ' ' && SKY_SET.has(cell.bg ?? '') && !nearWish(r, x)) {
        put(row, x, { ch: i % 3 === 0 ? '♫' : '♪', color: i % 2 === 0 ? GOLD : STAR, bg: cell.bg, bold: true })
      }
    }
  }

  // The crowd: the square fills up as the context does.
  const density = 0.35 + Math.min(100, Math.max(0, full)) / 160

  for (let k = 0; k < crowdRows; k += 1) {
    const r = ground + k
    const row = grid[r] as Cell[]
    const front = k === crowdRows - 1

    for (let x = 0; x < columns; x += 1) {
      const h = hash(r * 4099 + x * 17)
      const here = (h % 1000) / 1000 < density && x % 2 === k % 2
      const coat = COATS[(h >>> 10) % COATS.length] as string
      const bg = front ? coat : row[x]?.bg ?? EARTH

      if (!front && !here) {
        // Behind the front row: shoulders, or the houses showing between heads.
        if (hash(x * 3 + 1) % 2 === 0) {
          put(row, x, { ch: '▄', color: coat, bg: row[x]?.bg ?? EARTH })
        }
        continue
      }
      if (!here) {
        // Keep a raised arm drawn by the head to the left.
        if (row[x]?.ch !== '╱') {
          put(row, x, { ch: ' ', bg })
        }
        continue
      }

      const hat = HATS[(h >>> 4) % HATS.length] as string

      put(row, x, { ch: '●', color: hat, bg, dim: !front })
      // After midnight some in the front row raise both arms; some in the back row hold a sparkler up.
      if (front && party && (h + Math.floor(tick / 2)) % 3 === 0) {
        if (row[x - 1]?.ch === ' ') {
          put(row, x - 1, { ch: '╲', color: '#c7d0d8', bg: row[x - 1]?.bg ?? bg })
        }
        if (row[x + 1]?.ch === ' ') {
          put(row, x + 1, { ch: '╱', color: '#c7d0d8', bg })
        }
      } else if (!front && (h >>> 7) % 9 === 0 && r - 1 >= 0) {
        const above = grid[r - 1] as Cell[]
        const cell = above[x]

        if (cell !== undefined && cell.ch === ' ' && !nearWish(r - 1, x)) {
          put(above, x, { ch: '✶', color: SPARK[(tick + x) % 2] as string, bg: cell.bg ?? EARTH, bold: true })
        }
      }
    }
  }

  // At midnight some raise a glass.
  if (party) {
    const front = grid[rows - 1] as Cell[]

    for (let x = 3; x < columns - 2; x += 11) {
      if ((hash(x) + Math.floor(tick / 4)) % 2 === 0) {
        putWide(front, x, '🥂', { bg: front[x]?.bg ?? EARTH })
      }
    }
  }

  return grid.map((cells, r): BandRow => ({ key: `countdown${r}`, cells }))
}
