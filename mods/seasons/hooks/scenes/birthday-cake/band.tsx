import { fill, hash, put, putText, putWide } from '../cells'
import type { Band, Cell } from '../types'

// Birthday: a cake with candles on a table, in a room with a night window,
// bunting and balloons. The candles flicker; now and then a breath blows them
// out from left to right, smoke rises, then a match lights them again.
// More context, more candles. Late in the evening a slice is cut out.

const SKY = ['#1b2138', '#20283f', '#262f4a', '#29324e', '#2c3653', '#303a58'] as const
const STAR = '#fff4c2'
const GOLD = '#e3b23c'
const FRAME = '#4a2c14'
// Room wall, top to bottom.
const WALL = ['#2f2236', '#34263b', '#3a2a40'] as const
const TABLE = '#5e3a20'
const PLATE = '#e6eef5'
const ICING = '#fff1dc'
const SPONGE = '#d9779c'
const CHOC = '#7a4a2a'
const CANDLES = ['#9fd8ef', '#f7c6d9', '#fff4c2', '#b6e3b0', '#c9b6f2'] as const
const FLAME = ['#ffd36b', '#ffb347', '#ff8c1a'] as const
const SMOKE = '#aab4c0'
const BREATH = '#cfe3f0'
const BULBS = ['#d7263d', '#2e8b57', '#e3b23c', '#9fd8ef', '#c45ab3'] as const

// The blow-out cycle, in ticks (0.75 s each): 48 ticks = 36 s.
const CYCLE = 48
// Lit until BLOW; the breath sweeps until OUT; dark until LIGHT; the match until the end.
const BLOW = 34
const OUT = 38
const LIGHT = 44

export type CandleState = 'lit' | 'out'

// Where the cycle is at this tick, and whether candle i of n burns.
export const candleState = (tick: number, i: number, n: number): CandleState => {
  const c = ((tick % CYCLE) + CYCLE) % CYCLE
  if (c < BLOW) {
    return 'lit'
  }
  if (c < OUT) {
    // The breath reaches candle i a little later than candle i - 1.
    return i < ((c - BLOW + 1) * n) / (OUT - BLOW) ? 'out' : 'lit'
  }
  if (c < LIGHT) {
    return 'out'
  }

  return i < ((c - LIGHT + 1) * n) / (CYCLE - LIGHT) ? 'lit' : 'out'
}

// How many candles: 3 with an empty context, up to 11 when it is full.
// From 50 columns the cake stays between the two windows.
export const candleCount = (fill: number, columns: number): number =>
  Math.max(2, Math.min(
    3 + Math.floor(Math.max(0, Math.min(100, fill)) / 12),
    columns >= 50 ? Math.floor((columns - 34) / 2) - 1 : Math.floor((columns - 12) / 2),
  ))

export const band: Band = input => {
  const { columns, maxRows, tick, step, fill: full, local } = input

  if (columns < 24) {
    return null
  }

  const total = Math.min(maxRows, 8)
  const late = local !== null && (local.hour >= 21 || local.hour < 5)
  const n = candleCount(full, columns)
  const slice = late && total >= 3 ? 3 : 0
  const cakeW = 2 * n + 3 + slice
  const cakeX = Math.round((columns - cakeW) / 2)
  const cakeEnd = cakeX + cakeW - 1
  const candleX = (i: number): number => cakeX + 2 + 2 * i
  const states = Array.from({ length: n }, (_, i) => candleState(tick, i, n))
  const c = ((tick % CYCLE) + CYCLE) % CYCLE

  // Rows: wall rows, flames, candles on the icing, cake body, table.
  const table = total >= 4 ? 1 : 0
  const body = total >= 6 ? 2 : total >= 3 ? 1 : 0
  const flameRow = total >= 2 ? total - table - body - 2 : -1
  const candleRow = total - table - body - 1
  const wallRows = Math.max(0, flameRow)

  // The wall colour of row r, a little lighter lower down.
  const bgOf = (r: number): string => WALL[wallRows <= 1 ? 2 : Math.min(2, Math.round((r * 2) / Math.max(1, candleRow)))] as string
  const rows: Cell[][] = Array.from({ length: total }, (_, r) =>
    Array.from({ length: columns }, () => ({ ch: ' ', bg: r === total - 1 && table ? TABLE : bgOf(r) })),
  )
  const row = (r: number): Cell[] => rows[r] as Cell[]

  // The greeting, over the cake, when there is a free wall row for it.
  const text = columns >= 40 ? 'Happy Birthday!' : 'Happy B-day!'
  const textRow = wallRows >= 3 ? 1 : -1
  const tx = Math.round((columns - text.length) / 2)

  // Windows on the sides show the night sky, from the top down to the candle row.
  // A window that would touch the cake or the greeting is left out.
  const winW = columns >= 70 ? 12 : 8
  const left = Math.min(cakeX, textRow >= 0 ? tx : cakeX)
  const right = Math.max(cakeEnd, textRow >= 0 ? tx + text.length - 1 : cakeEnd)
  const windows = (columns >= 50 ? [2, columns - winW - 2] : [1])
    .filter(wx => wx + winW + 1 < left - 3 || wx - 2 > right + 3)
  const winRows = candleRow + 1
  const skyOf = (r: number): string => SKY[winRows <= 1 ? 5 : Math.round((r * 5) / (winRows - 1))] as string
  windows.forEach((wx, w) => {
    for (let r = 0; r < winRows; r += 1) {
      const cells = row(r)
      for (let x = wx; x < wx + winW; x += 1) {
        const edge = x === wx || x === wx + winW - 1
        const mid = x === wx + Math.floor(winW / 2)
        const h = hash(hash(r * 31 + w) + x)
        if (edge) {
          cells[x] = { ch: '█', color: FRAME }
        } else if (mid) {
          cells[x] = { ch: '│', color: FRAME, bg: skyOf(r) }
        } else if (h % 7 === 0) {
          cells[x] = { ch: h % 3 === 0 ? '✧' : '·', color: STAR, bg: skyOf(r), dim: (h + step) % 5 !== 0, star: true }
        } else {
          cells[x] = { ch: ' ', bg: skyOf(r) }
        }
      }
    }
    // The moon in the left window when it is two rows tall.
    if (w === 0 && winRows >= 2) {
      putWide(row(0), wx + 2, '🌙', { bg: skyOf(0) })
    }
  })
  const inWindow = (x: number): boolean => windows.some(wx => x >= wx - 1 && x <= wx + winW)

  // Bunting along the top: little coloured flags on a string, between the windows.
  const buntFrom = Math.max(0, ...windows.filter(wx => wx < columns / 2).map(wx => wx + winW + 1))
  const buntTo = Math.min(columns - 1, ...windows.filter(wx => wx >= columns / 2).map(wx => wx - 2))
  if (wallRows >= 1) {
    for (let x = buntFrom; x <= buntTo; x += 1) {
      if (!inWindow(x)) {
        put(row(0), x, (x - buntFrom) % 3 === 2
          ? { ch: '‿', color: '#8a7a6a', bg: bgOf(0) }
          : { ch: '▀', color: BULBS[Math.floor((x - buntFrom) / 3) % BULBS.length], bg: bgOf(0) })
      }
    }
  }

  if (textRow >= 0) {
    putText(row(textRow), tx, text, { color: GOLD, bold: true, bg: bgOf(textRow) })
  }

  // Balloons between the windows and the cake, bobbing slowly on the wall rows.
  const free = (r: number, x: number): boolean => r >= 0 && row(r)[x]?.ch === ' ' && row(r)[x + 1]?.ch === ' ' && !inWindow(x) && !inWindow(x + 1)
  const spots = [0.27, 0.73, 0.36, 0.64]
  spots.forEach((at, i) => {
    // In one row a balloon would sit on the table, so none then.
    if (total < 2 || (columns < 60 && i >= 2)) {
      return
    }
    const x = Math.round(columns * at) + (i % 2 === 0 ? -1 : 0)
    if (x + 1 >= cakeX - 2 && x <= cakeEnd + 2) {
      return
    }
    const top = wallRows >= 2 ? 1 : 0
    const span = Math.max(1, candleRow - top)
    // Neighbours on each side bob in turn.
    const r = top + ((step + i + (i >> 1)) % 2 === 0 ? 0 : Math.min(1, span - 1))
    if (free(r, x)) {
      putWide(row(r), x, '🎈', { bg: bgOf(r) })
      for (let s = r + 1; s <= candleRow; s += 1) {
        if (row(s)[x]?.ch === ' ') {
          put(row(s), x, { ch: '│', color: '#8a7a6a', bg: bgOf(s), dim: true })
        }
      }
    }
  })

  // Confetti drifts down while the candles are out.
  if (c >= OUT && c < CYCLE && wallRows >= 2) {
    for (let k = 0; k < Math.ceil(columns / 6); k += 1) {
      const h = hash(k * 13 + 7)
      const x = h % columns
      const r = 1 + ((h >>> 8) + tick) % (wallRows - 1)
      const onText = r === textRow && x >= tx - 1 && x <= tx + text.length
      if (row(r)[x]?.ch === ' ' && !inWindow(x) && !onText) {
        put(row(r), x, { ch: (h >>> 4) % 3 === 0 ? '✶' : (h >>> 4) % 3 === 1 ? '∗' : '·', color: BULBS[h % BULBS.length], bg: bgOf(r) })
      }
    }
  }

  // The flames, or smoke where a candle is out.
  if (flameRow >= 0) {
    states.forEach((state, i) => {
      const x = candleX(i)
      const h = hash(i * 7 + tick * 3)
      if (state === 'lit') {
        put(row(flameRow), x, { ch: h % 4 === 0 ? '•' : '●', color: FLAME[h % 3], bg: bgOf(flameRow), bold: true })
      } else {
        put(row(flameRow), x, { ch: '˙', color: SMOKE, bg: bgOf(flameRow) })
        // A curl of smoke drifts up one row higher.
        const up = flameRow - 1
        const sx = x + ((tick + i) % 3 === 0 ? 1 : 0)
        if (up >= 1 && row(up)[sx]?.ch === ' ') {
          put(row(up), sx, { ch: '∘', color: SMOKE, bg: bgOf(up), dim: true })
        } else if (up < 1 && (tick + i) % 2 === 0) {
          // No room above: the smoke drifts to the side instead.
          put(row(flameRow), x + 1, { ch: '∘', color: SMOKE, bg: bgOf(flameRow) })
        }
      }
    })
    // The breath, sweeping from the left across the flames.
    if (c >= BLOW && c < OUT) {
      const bx = cakeX - 3 + Math.round(((c - BLOW + 1) * (cakeW + 2)) / (OUT - BLOW))
      putText(row(flameRow), bx - 2, '~~', { color: BREATH, bg: bgOf(flameRow) })
    }
    // The match, lighting them again.
    if (c >= LIGHT) {
      const lit = states.filter(s => s === 'lit').length
      const mx = candleX(Math.min(n - 1, lit)) + 1
      put(row(flameRow), mx, { ch: '✶', color: GOLD, bg: bgOf(flameRow), bold: true })
    }
  }

  // The candle row: candles standing in the icing. With two rows or fewer
  // the cake shows below the icing in the same row.
  const cr = row(candleRow)
  const half = body === 0
  for (let x = cakeX; x <= cakeEnd - slice; x += 1) {
    const i = (x - cakeX - 2) / 2
    const isCandle = Number.isInteger(i) && i >= 0 && i < n
    const color = isCandle ? CANDLES[i % CANDLES.length] : ICING
    if (flameRow < 0) {
      // One row: the flames sit right on the candles.
      cr[x] = isCandle && states[i] === 'lit'
        ? { ch: '●', color: FLAME[hash(i + tick) % 3], bg: color }
        : { ch: '▀', color: ICING, bg: SPONGE }
    } else if (half) {
      // A candle that is out looks dimmer.
      cr[x] = { ch: '▀', color, bg: SPONGE, dim: isCandle && states[i] === 'out' }
    } else {
      cr[x] = isCandle ? { ch: '█', color, dim: states[i] === 'out' } : { ch: '▄', color: ICING, bg: bgOf(candleRow) }
    }
  }

  // The cake body: icing drips over the sponge, sprinkles, a chocolate layer.
  for (let b = 0; b < body; b += 1) {
    const r = candleRow + 1 + b
    for (let x = cakeX; x <= cakeEnd - slice; x += 1) {
      const h = hash(x * 17 + b)
      if (b === 0) {
        row(r)[x] = h % 3 !== 0
          ? { ch: '▀', color: ICING, bg: SPONGE }
          : { ch: '•', color: BULBS[h % BULBS.length], bg: SPONGE }
      } else {
        row(r)[x] = { ch: '▄', color: CHOC, bg: SPONGE }
      }
    }
    // The cut slice: the cake ends in a clean edge, the slice lies beside it.
    if (slice && b === body - 1) {
      put(row(r), cakeEnd - 1, { ch: '◢', color: SPONGE, bg: bgOf(r) })
      put(row(r), cakeEnd, { ch: '█', color: SPONGE })
    }
  }

  // The table: a plate under the cake, presents beside it.
  if (table) {
    const tr = row(total - 1)
    for (let x = cakeX - 1; x <= cakeEnd + 1; x += 1) {
      put(tr, x, { ch: '▀', color: PLATE, bg: TABLE })
    }
    for (let x = 0; x < columns; x += 1) {
      if (tr[x]?.ch === ' ' && hash(x * 5 + 3) % 9 === 0) {
        tr[x] = { ch: '─', color: '#7a4a2a', bg: TABLE }
      }
    }
  }
  const gifts = [cakeX - 5, cakeEnd + 4]
  if (columns >= 100) {
    gifts.push(cakeX - 9, cakeEnd + 8)
  }
  const giftRow = total - 1
  gifts.forEach(x => {
    if (x >= 0 && x + 1 < columns && !inWindow(x) && !inWindow(x + 1) && row(giftRow)[x]?.ch !== '▀') {
      putWide(row(giftRow), x, '🎁', { bg: row(giftRow)[x]?.bg ?? TABLE })
    }
  })

  return rows.map((cells, r) => ({ key: `cake-${r}`, cells }))
}
