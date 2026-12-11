import { fill, hash, isWide, put, putWide } from '../cells'
import type { Band, BandRow, Cell } from '../types'

// Birthday presents: a row of wrapped presents in a warm room with night
// windows. One at a time a present wiggles, its bow pops, the lid flies off,
// paper scraps fly, and the gift inside shows. When all are open the round
// starts again. More context, more paper on the floor. After midnight the
// party is over: all presents stay open and nothing moves.

const SKY = ['#1b2138', '#20283f', '#262f4a', '#29324e', '#2c3653', '#303a58'] as const
const STAR = '#fff4c2'
const WALL = '#4b3326'
const PANEL = '#5a3e2e'
const FRAME = '#2a180c'
const FLOOR = '#6b4a2e'
const SEAM = '#5a3c24'
// The inside of an open box.
const INSIDE = '#2a1610'
const GOLD = '#e3b23c'
const RED = '#d7263d'

// Wrapping paper: main colour, pattern colour, ribbon colour.
const PAPERS: [string, string, string][] = [
  ['#d7263d', '#f07a88', GOLD],
  ['#2e8b57', '#6fc493', GOLD],
  ['#3b6fd1', '#9fd8ef', '#fff4c2'],
  ['#c45ab3', '#e9a6de', GOLD],
  ['#e3b23c', '#fff4c2', RED],
  ['#1f8a8a', '#7fd6cf', '#f07a88'],
]
// What is inside, one wide glyph each.
const GIFTS = ['🧸', '🎮', '📚', '🎸', '🪁', '🎨', '🚂', '🧩', '🔭', '🎧', '🎲', '🛼'] as const
const SCRAPS = ['▘', '▝', '▖', '▗', '∗', '~'] as const

// Ticks per present (0.75 s each), and the rest with all presents open.
export const PER = 12
export const REST = 12

type Present = { x: number; w: number; paper: [string, string, string]; gift: string }

// Presents spread evenly over the width, each in the middle of its slot.
const layout = (columns: number): Present[] => {
  const count = Math.max(2, Math.min(9, Math.floor(columns / 14)))
  const slot = columns / count

  return Array.from({ length: count }, (_, i) => {
    const w = hash(i * 31 + 7) % 3 === 0 ? 8 : 6
    const x = Math.round(slot * i + slot / 2 - w / 2)

    const paper = PAPERS[(i + 2 * (hash(i + 3) % 2)) % PAPERS.length] as [string, string, string]
    const gift = GIFTS[(i * 5 + 3) % GIFTS.length] as string

    return { x, w, paper, gift }
  })
}

// Which present is opening and how far along (stage), for a tick. The ones
// before it are open. `count` (all) means every present is open.
export const progress = (tick: number, count: number, late: boolean): { current: number; stage: number } => {
  if (late) {
    return { current: count, stage: 0 }
  }
  const t = tick % (count * PER + REST)

  return { current: Math.floor(t / PER), stage: t % PER }
}

export const band: Band = input => {
  const { columns, maxRows, tick, step, fill: full, local } = input

  // One row is too little for a present.
  if (columns < 24 || maxRows < 2) {
    return null
  }

  const total = Math.max(2, Math.min(maxRows, 8))
  // Rows from the bottom: floor, box body, lid, bow, then wall with windows.
  const floorRow = total >= 4 ? total - 1 : -1
  const bodyBottom = floorRow >= 0 ? total - 2 : total - 1
  const bodyH = total >= 6 ? 2 : 1
  const bodyTop = bodyBottom - bodyH + 1
  const lidRow = total >= 3 ? bodyTop - 1 : -1
  const bowRow = (lidRow >= 0 ? lidRow : bodyTop) - 1
  // The open gift sits here, just above the open box.
  const giftRow = lidRow >= 0 ? lidRow : bowRow
  const late = local !== null && local.hour < 6
  // Late at night nothing moves.
  const s = late ? 0 : step

  const presents = layout(columns)
  const { current, stage } = progress(tick, presents.length, late)
  const isOpen = (i: number): boolean => i < current || (i === current && stage >= 4)

  // Wall rows and windows. The glass ends one row above the bows, where a
  // sill runs; with only one wall row the glass takes that row.
  const glassEnd = bowRow >= 1 ? bowRow - 1 : bowRow
  const skyOf = (r: number): string => SKY[Math.min(5, glassEnd <= 0 ? 4 : Math.round((r * 5) / glassEnd))] as string
  const windows: [number, number][] = [
    [Math.round(columns * 0.14), Math.round(columns * 0.36)],
    [Math.round(columns * 0.64), Math.round(columns * 0.86)],
  ]
  const inWindow = (x: number): boolean => windows.some(([a, b]) => x > a && x < b)
  const frame = (x: number): boolean => windows.some(([a, b]) => x === a || x === b || x === Math.round((a + b) / 2))
  const onSill = (x: number): boolean => windows.some(([a, b]) => x >= a - 1 && x <= b + 1)

  const rows: Cell[][] = Array.from({ length: total }, (_, r) => {
    if (r === floorRow) {
      return Array.from({ length: columns }, (_, x) => (hash(x * 3 + 1) % 9 === 0 ? { ch: '╌', color: SEAM, bg: FLOOR } : { ch: ' ', bg: FLOOR }))
    }
    if (r > bowRow) {
      return fill(columns, { ch: ' ', bg: WALL })
    }

    return Array.from({ length: columns }, (_, x) => {
      if (r > glassEnd) {
        return onSill(x) ? { ch: '▀', color: '#7a5232', bg: WALL } : { ch: ' ', bg: WALL }
      }
      if (frame(x)) {
        return { ch: '│', color: '#7a5232', bg: FRAME }
      }
      if (inWindow(x)) {
        const h = hash(hash(r + 11) + x)
        if (h % 13 === 0) {
          return { ch: h % 4 === 0 ? '✧' : h % 3 === 0 ? '⋆' : '·', color: STAR, bg: skyOf(r), dim: (h + s) % 6 !== 0, star: true }
        }

        return { ch: ' ', bg: skyOf(r) }
      }

      return { ch: x % 6 === 0 && r < bowRow ? '│' : ' ', color: PANEL, bg: WALL }
    })
  })
  const bgAt = (r: number, x: number): string => rows[r]?.[x]?.bg ?? WALL

  // The moon in the right window, when there are wall rows.
  if (bowRow >= 1) {
    const [a, b] = windows[1] as [number, number]
    const mx = a + Math.max(2, Math.round((b - a) * 0.7))
    putWide(rows[0] as Cell[], mx, '🌙', { bg: bgAt(0, mx) })
  }

  // Balloons on the wall between the windows, bobbing a little.
  if (bowRow >= 2) {
    const spots = [Math.round(columns * 0.05), Math.round(columns * 0.47), Math.round(columns * 0.92)]
    spots.forEach((bx, i) => {
      const r = (s + i) % 4 === 0 ? 1 : 0
      putWide(rows[r] as Cell[], bx, '🎈', { bg: WALL })
      if (r + 1 <= glassEnd) {
        put(rows[r + 1] as Cell[], bx, { ch: '│', color: '#c7d0d8', bg: WALL, dim: true })
      }
    })
  }

  // Paper on the floor: some for each open present, more as the context fills.
  if (floorRow >= 0) {
    const floor = rows[floorRow] as Cell[]
    const scrap = (n: number, x: number, color: string) => put(floor, x, { ch: SCRAPS[n % 4] as string, color, bg: FLOOR })
    presents.forEach((p, i) => {
      if (i < current) {
        scrap(i, p.x - 2, p.paper[0])
        scrap(i + 1, p.x + p.w + 1, p.paper[2])
      }
    })
    const extra = Math.round((full / 100) * columns * 0.15)
    for (let n = 0; n < extra; n += 1) {
      const h = hash(n * 17 + 5)
      const p = presents[h % presents.length] as Present
      scrap(h >>> 3, h % columns, p.paper[(h >>> 7) % 3] as string)
    }
  }

  presents.forEach((p, i) => {
    const [main, pattern, ribbon] = p.paper
    const cx = p.x + Math.floor(p.w / 2)
    const open = isOpen(i)
    const opening = i === current

    // Box body: paper with a pattern, the ribbon down the middle while wrapped.
    for (let r = bodyTop; r <= bodyBottom; r += 1) {
      for (let x = p.x; x < p.x + p.w; x += 1) {
        const onRibbon = !open && (x === cx - 1 || x === cx)
        const cell: Cell = onRibbon ? { ch: ' ', bg: ribbon } : { ch: (x + r + i) % 3 === 0 ? (i % 2 === 0 ? '·' : '╱') : ' ', color: pattern, bg: main }
        put(rows[r] as Cell[], x, cell)
      }
    }

    // An open box shows its dark opening on the lid row, around the gift.
    if (open && lidRow >= 0) {
      for (let x = p.x; x < p.x + p.w; x += 1) {
        if (x !== cx - 1 && x !== cx) {
          put(rows[lidRow] as Cell[], x, { ch: '▄', color: INSIDE, bg: bgAt(lidRow, x) })
        }
      }
    }

    // Lid and bow while wrapped; the bow wiggles just before it opens.
    if (!open) {
      if (lidRow >= 0) {
        for (let x = p.x - 1; x <= p.x + p.w; x += 1) {
          put(rows[lidRow] as Cell[], x, { ch: ' ', bg: x === cx - 1 || x === cx ? ribbon : main })
        }
      }
      const popped = opening && stage === 3
      if (!popped) {
        const wiggle = opening && (stage === 1 || stage === 2) && (tick + stage) % 2 === 0
        put(rows[bowRow] as Cell[], cx - 1, { ch: wiggle ? '◢' : '◣', color: ribbon, bg: bgAt(bowRow, cx - 1) })
        put(rows[bowRow] as Cell[], cx, { ch: wiggle ? '◣' : '◢', color: ribbon, bg: bgAt(bowRow, cx) })
      } else {
        // The bow pops: ribbon curls spring out to both sides.
        put(rows[bowRow] as Cell[], cx - 3, { ch: '~', color: ribbon, bg: bgAt(bowRow, cx - 3), bold: true })
        put(rows[bowRow] as Cell[], cx + 2, { ch: '~', color: ribbon, bg: bgAt(bowRow, cx + 2), bold: true })
        if (bowRow >= 1) {
          put(rows[bowRow - 1] as Cell[], cx - 1, { ch: '⌒', color: ribbon, bg: bgAt(bowRow - 1, cx - 1) })
        }
      }
    }

    // The gift inside an open box.
    if (open) {
      putWide(rows[giftRow] as Cell[], cx - 1, p.gift, { bg: bgAt(giftRow, cx - 1) })
    }

    if (!opening || !open) {
      return
    }

    // Opening: the lid flies up and to the right, out of the band.
    const k = stage - 3
    const lidAt = giftRow - k
    if (lidRow >= 0 && lidAt >= 0 && k <= 3) {
      for (let x = p.x - 1 + k * 2; x <= p.x + p.w + k * 2; x += 1) {
        const tilt = k >= 2 && x === p.x - 1 + k * 2
        put(rows[lidAt] as Cell[], x, { ch: tilt ? '▗' : '▄', color: main, bg: bgAt(lidAt, x) })
      }
    }

    // Paper scraps and ribbon bits fly up, then fall back.
    if (k <= 6) {
      const height = Math.round((k * (7 - k)) / 3)
      for (let n = 0; n < 6; n += 1) {
        const h = hash(n * 13 + i * 101)
        const dir = n % 2 === 0 ? -1 : 1
        const x = cx + dir * (1 + k * (1 + (h % 3))) + (h % 2)
        const r = bodyTop - 1 - Math.min(bodyTop - 1, height + (h % 2))
        // Never over a wide glyph (a gift, the moon), so no gift drops out.
        const under = rows[r]?.[x]?.ch ?? ''
        if (r >= 0 && r < bodyTop && !(r === giftRow && (x === cx - 1 || x === cx)) && under !== '' && !isWide(under)) {
          put(rows[r] as Cell[], x, { ch: SCRAPS[(h >>> 4) % SCRAPS.length] as string, color: n % 3 === 0 ? ribbon : n % 3 === 1 ? main : pattern, bg: bgAt(r, x), bold: true })
        }
      }
    }

    // A sparkle by the new gift.
    if (k >= 1 && k <= 4) {
      const sx = k % 2 === 0 ? cx + 2 : cx - 4
      const sr = giftRow >= 1 && k % 2 === 0 ? giftRow - 1 : giftRow
      putWide(rows[sr] as Cell[], sx, '✨', { bg: bgAt(sr, sx) })
    }
  })

  return rows.map((cells, r): BandRow => ({ key: `birthday-presents-${r}`, cells }))
}
