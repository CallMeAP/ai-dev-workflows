// Scene 2, the cozy living room: window with snow, fireplace with stockings,
// a decorated tree, and Santa's visit late at night.
import { fill, hash, put, putWide } from '../cells'
import type { Band, BandRow, Cell } from '../types'
import { visitAt } from './visit'

const SKY = ['#1b2138', '#20283f', '#262f4a', '#29324e', '#2c3653', '#303a58']
const SNOW = '#e6eef5'
const STAR = '#fff4c2'
const GOLD = '#e3b23c'
const BULBS = ['#d7263d', '#2e8b57', '#e3b23c', '#9fd8ef', '#c45ab3'] as const
const PINE = '#2e8b57'
const DARK_PINE = '#246f46'
const FIRE = ['#ff8c1a', '#ff5a1f', '#ffb347'] as const
const EMBER = ['#a8321a', '#d7461f', '#7a2412'] as const
const WALL = ['#3b2519', '#412a1d'] as const
const FRAME = '#6b4423'
const BRICK = '#7a3a2a'
const MORTAR = '#9a6a55'
const MANTEL = '#5a3418'
const FIREBOX = '#140b07'
const HEARTH = '#5e5650'
const FLOOR = ['#5a3a22', '#55361f'] as const
const SEAM = '#3e2716'
const LOG = '#4a2a14'
// The picture's sky is one step off the window's colours, so the real sky and weather leave it alone.
const PICTURE = ['#2b3552', '#e6eef5'] as const
const TRUNK = '#3a2212'
const PLATE = '#e8e1d0'
const CRUMB = '#a8743c'
const GLASS = '#8d96a6'
const MILK = '#f6f4ee'
const SOOT = '#1c1714'

const clamp = (n: number, lo: number, hi: number): number => Math.max(lo, Math.min(hi, n))

export const band: Band = input => {
  const { columns: W, maxRows, tick, step, phase, fill: full, local } = input

  if (W < 24) {
    return null
  }

  const H = clamp(maxRows, 1, 8)
  const visit = visitAt(local)
  const floorRow = H - 1
  const grid: Cell[][] = Array.from({ length: H }, (_, r) => {
    if (r === floorRow) {
      // Floor boards, a seam now and then.
      return Array.from({ length: W }, (_, x): Cell => {
        const plank = Math.floor((x + (hash(x >> 3) % 3)) / 9)
        const bg = FLOOR[plank % 2] as string

        return x % 9 === 0 ? { ch: '▏', color: SEAM, bg } : { ch: ' ', bg }
      })
    }

    // Warm striped wallpaper.
    return Array.from({ length: W }, (_, x): Cell => ({ ch: ' ', bg: WALL[Math.floor(x / 3) % 2] as string }))
  })
  const row = (r: number): Cell[] => grid[r] as Cell[]
  const bgAt = (r: number, x: number): string => row(r)[x]?.bg ?? (WALL[0] as string)

  // A garland under the ceiling when there is room; its bulbs chase with each prompt.
  if (H >= 6) {
    for (let x = 0; x < W; x += 1) {
      const bg = bgAt(0, x)
      const dip = x % 6

      if (dip === 3) {
        put(row(0), x, { ch: '•', color: BULBS[(Math.floor(x / 6) + phase) % BULBS.length], bg, bold: true })
      } else {
        put(row(0), x, { ch: dip < 3 ? '╲' : '╱', color: DARK_PINE, bg })
      }
    }
  }

  // Where things stand, left to right: window, plate on the floor, fireplace,
  // Santa's path, tree. Narrow bands drop the big tree first, then the window, then the plate.
  const treeTop = H >= 6 ? 1 : 0
  const halfOf = (k: number): number => 1 + Math.floor((k - 1) * 1.6) + (k > 1 ? 1 : 0)
  const fireW = clamp(Math.floor(W * 0.18), 10, 24)
  const plans = [
    { window: true, plate: true, big: true },
    { window: true, plate: true, big: false },
    { window: false, plate: true, big: false },
    { window: false, plate: false, big: false },
  ].map(p => {
    const winX = p.window ? (W >= 60 ? 3 : 1) : -1
    const winW = p.window ? clamp(Math.floor(W * 0.14), 6, 18) : 0
    // The plate (9 cells) and a spot for Santa (2 cells) fit left of the fireplace.
    const fireX = p.window ? Math.max(winX + winW + clamp(Math.floor(W * 0.07), 2, 12), 12) : p.plate ? 12 : 1
    const big = p.big && H >= 4
    const half = big ? halfOf(floorRow - treeTop - 1) : 1
    // Santa stands 8 cells left of the trunk, clear of the gifts (treeX-5 to treeX+4).
    const lo = fireX + fireW + Math.max(half, 8)
    const hi = W - 1 - Math.max(half, 4)

    return { ...p, winX, winW, fireX, big, lo, hi, treeX: clamp(Math.floor(W * 0.78), lo, hi) }
  })
  const plan = plans.find(p => p.lo <= p.hi) ?? (plans[3] as (typeof plans)[number])
  const { winX, winW, fireX, treeX } = plan
  const plateX = plan.plate ? fireX - 11 : -1

  // The window: night sky, falling snow, and snow piling up outside as the context fills.
  if (H >= 2 && plan.window) {
    const top = H >= 6 ? 1 : 0
    const sill = H >= 6 ? H - 3 : H >= 3 ? H - 2 : -1
    const bottom = sill >= 0 ? sill - 1 : 0
    const panes = bottom - top + 1
    const glassL = winX + 1
    const glassR = winX + winW - 2
    const middle = Math.floor((glassL + glassR) / 2)

    for (let r = top; r <= bottom; r += 1) {
      const sky = SKY[clamp(SKY.length - 1 - (bottom - r), 0, SKY.length - 1)] as string

      put(row(r), winX, { ch: '▐', color: FRAME, bg: bgAt(r, winX) })
      put(row(r), winX + winW - 1, { ch: '▌', color: FRAME, bg: bgAt(r, winX + winW - 1) })
      for (let x = glassL; x <= glassR; x += 1) {
        if (x === middle) {
          put(row(r), x, { ch: '│', color: FRAME, bg: sky })
          continue
        }
        // Flakes drift down one row per tick, a little sideways.
        const h = hash(x * 131 + (r - tick) * 977)

        if (h % 9 === 0) {
          put(row(r), x, { ch: h % 4 === 0 ? '❅' : h % 4 === 1 ? '∗' : '·', color: SNOW, bg: sky, dim: h % 3 === 0 })
        } else if (h % 61 === 1 && r === top) {
          put(row(r), x, { ch: '⋆', color: STAR, bg: sky, dim: (h + step) % 4 !== 0 })
        } else {
          put(row(r), x, { ch: ' ', bg: sky })
        }
      }
    }

    // Snow on the outside sill: eighths of a cell, from the bottom pane row up.
    const LEVELS = ['', '▁', '▂', '▃', '▄', '▅', '▆', '▇']
    const room = Math.min(panes, 2) * 8 - 2

    for (let x = glassL; x <= glassR; x += 1) {
      if (x === middle) continue
      const bump = (hash(x * 7 + 3) % 3) - 1
      let depth = full <= 0 ? 0 : clamp(Math.round((full / 100) * room) + bump, 0, room)

      for (let r = bottom; r >= top && depth > 0; r -= 1, depth -= 8) {
        const sky = row(r)[x]?.bg ?? (SKY[0] as string)

        put(row(r), x, depth >= 8 ? { ch: '█', color: SNOW, bg: SNOW } : { ch: LEVELS[depth] as string, color: SNOW, bg: sky })
      }
    }

    if (sill >= 0) {
      for (let x = winX - 1; x <= winX + winW; x += 1) {
        put(row(sill), x, { ch: '▀', color: FRAME, bg: bgAt(sill, x) })
      }
    }
  }

  // The fireplace: mantel with greenery, stockings, brick, and the fire (embers late at night).
  const fireH = Math.min(H, 5)
  const fireTop = H - fireH
  const boxL = fireX + 3
  const boxR = fireX + fireW - 4
  // Each column has its own steady flame height; colours and tips change only every 3 s.
  const flames = (r: number, x: number, depth: number): Cell => {
    const h = hash(x * 53 + r * 17 + step * 7)
    const tall = clamp((hash(x * 31 + 5) % 3) - (h % 4 === 0 ? 1 : 0), 0, 2)

    if (visit.embers) {
      // Glowing logs, and now and then a spark.
      const glow = EMBER[(h >>> 3) % EMBER.length] as string

      return depth === 0
        ? { ch: '▄', color: LOG, bg: glow }
        : depth === 1 && h % 11 === 0
          ? { ch: '˙', color: glow, bg: FIREBOX }
          : { ch: ' ', bg: FIREBOX }
    }

    const flame = FIRE[(h >>> 4) % FIRE.length] as string

    if (depth === 0) {
      // Logs, with the flames behind them.
      return { ch: '▄', color: LOG, bg: flame }
    }
    if (depth === 1) {
      // Flame tips: full, half or none.
      return tall === 2 ? { ch: ' ', bg: flame } : tall === 1 ? { ch: '▄', color: flame, bg: FIREBOX } : { ch: ' ', bg: FIREBOX }
    }

    // Higher up: a spark now and then.
    return h % 7 === 0 ? { ch: '˙', color: FIRE[2], bg: FIREBOX } : { ch: ' ', bg: FIREBOX }
  }

  for (let r = fireTop; r <= floorRow; r += 1) {
    const cells = row(r)

    if (r === fireTop && fireH >= 2) {
      // The mantel, with a green garland and a candle at each end.
      for (let x = fireX - 1; x <= fireX + fireW; x += 1) {
        const end = x === fireX || x === fireX + fireW - 1

        put(cells, x, end ? { ch: '¡', color: GOLD, bg: MANTEL, bold: (step + x) % 3 === 0 } : { ch: (x & 1) === 0 ? '~' : '⌒', color: PINE, bg: MANTEL })
      }
      if (fireH === 2) {
        // Only two rows: the stockings hang on the mantel itself.
        putWide(cells, fireX + 2, '🧦', { bg: MANTEL })
        putWide(cells, fireX + fireW - 4, '🧦', { bg: MANTEL })
      }
      continue
    }

    for (let x = fireX; x < fireX + fireW; x += 1) {
      const inBox = x >= boxL && x <= boxR && r > fireTop + (fireH >= 4 ? 1 : 0)

      if (inBox) {
        put(cells, x, flames(r, x, floorRow - r))
      } else if (r === floorRow) {
        put(cells, x, { ch: ' ', bg: HEARTH })
      } else {
        // Brick, with mortar lines that shift every other row.
        put(cells, x, (x + r * 2) % 4 === 0 ? { ch: '▏', color: MORTAR, bg: BRICK } : { ch: ' ', bg: BRICK })
      }
    }
    if (fireH >= 4 && r === fireTop + 1) {
      // The arch over the fire: the stockings hang here, in front of the brick.
      putWide(cells, fireX + 1, '🧦', { bg: BRICK })
      putWide(cells, Math.floor((boxL + boxR) / 2), '🧦', { bg: BRICK })
      putWide(cells, fireX + fireW - 3, '🧦', { bg: BRICK })
    } else if (fireH === 3 && r === fireTop + 1) {
      putWide(cells, fireX + 1, '🧦', { bg: BRICK })
      putWide(cells, fireX + fireW - 3, '🧦', { bg: BRICK })
    }
    if (!visit.embers && r === floorRow - 1 && fireH >= 3) {
      putWide(cells, Math.floor((boxL + boxR) / 2), '🔥', { bg: FIREBOX })
    } else if (!visit.embers && fireH <= 2 && r === floorRow) {
      putWide(cells, Math.floor((boxL + boxR) / 2), '🔥', { bg: FIREBOX })
    }
  }

  // A framed winter picture on the wall between the fireplace and the tree, when there is room.
  const picTop = H >= 6 ? 2 : 1
  const picL = fireX + fireW + 2
  const picR = treeX - (plan.big ? halfOf(picTop + 1 - treeTop) : 1) - 2
  const picW = Math.min(12, Math.floor((picR - picL + 1) * 0.6))

  if (H >= 5 && picW >= 6) {
    const picX = Math.floor((picL + picR + 1) / 2 - picW / 2)

    for (let r = picTop; r < picTop + 2; r += 1) {
      for (let x = picX; x < picX + picW; x += 1) {
        const side = x === picX ? '▐' : x === picX + picW - 1 ? '▌' : ''

        if (side) {
          put(row(r), x, { ch: side, color: FRAME, bg: bgAt(r, x) })
        } else if (r === picTop) {
          // A night sky with a small moon.
          const at = x - picX

          put(row(r), x, at === picW - 3 ? { ch: '●', color: STAR, bg: PICTURE[0] } : { ch: at % 3 === 1 ? '·' : ' ', color: STAR, bg: PICTURE[0] })
        } else {
          // Two small pines in the snow.
          const pine = x - picX === 1 || x - picX === picW - 3 ? '◢' : x - picX === 2 || x - picX === picW - 2 ? '◣' : ' '

          put(row(r), x, { ch: pine, color: '#1f5c3a', bg: PICTURE[1] })
        }
      }
    }
  }

  // The tree: a star, layers of green with twinkling bulbs, a trunk on the floor.
  if (plan.big) {
    const top = treeTop
    const layers = floorRow - top - 1

    putWide(row(top), treeX - 1, '⭐', { bg: bgAt(top, treeX - 1) })
    for (let k = 1; k <= layers; k += 1) {
      const r = top + k
      const half = halfOf(k)

      for (let x = treeX - half; x <= treeX + half; x += 1) {
        const edge = x === treeX - half ? '◢' : x === treeX + half ? '◣' : ''

        if (edge) {
          put(row(r), x, { ch: edge, color: PINE, bg: bgAt(r, x) })
          continue
        }
        const h = hash(x * 29 + r * 311)

        if (h % 4 === 0) {
          put(row(r), x, { ch: '●', color: BULBS[(h >>> 5) % BULBS.length], bg: PINE, dim: (h + step) % 5 === 0, bold: true })
        } else if ((x + r) % 5 === 0) {
          put(row(r), x, { ch: '~', color: GOLD, bg: PINE, dim: true })
        } else {
          put(row(r), x, { ch: ' ', bg: (x + k) % 7 === 0 ? DARK_PINE : PINE })
        }
      }
    }
    put(row(floorRow), treeX, { ch: '█', color: TRUNK, bg: TRUNK })
  } else if (floorRow >= 1) {
    // Small bands: an emoji tree just above the floor, a sparkle over it.
    putWide(row(floorRow - 1), treeX - 1, '🎄', { bg: bgAt(floorRow - 1, treeX - 1) })
    if (floorRow >= 2) {
      putWide(row(floorRow - 2), treeX - 1, step % 2 === 0 ? '✨' : '⭐', { bg: bgAt(floorRow - 2, treeX - 1) })
    }
  }

  // Santa eats by the plate, walks past the hearth to the tree, and stands clear of the gifts.
  const pathL = fireX + fireW
  const pathR = treeX - 8
  const snackX = plan.plate ? plateX + 9 : pathL
  const santaX =
    visit.stage === 'arrive'
      ? Math.floor((boxL + boxR) / 2) - 1
      : visit.stage === 'snack'
        ? snackX
        : visit.stage === 'walk'
          ? Math.round(snackX + visit.progress * (pathR - snackX))
          : visit.stage === 'gifts'
            ? pathR
            : -1

  // Sooty boot prints from the fireplace to the tree, as far as he has walked.
  const printsTo = visit.stage === 'after' || visit.stage === 'gifts' ? pathR : visit.stage === 'walk' ? santaX - 1 : -1

  for (let x = pathL; x < printsTo && x < W; x += 2) {
    const cell = row(floorRow)[x] as Cell

    put(row(floorRow), x, { ch: (x >> 1) % 2 === 0 ? '▖' : '▗', color: SOOT, bg: cell.bg })
  }

  // Milk and cookies on a plate: the glass empties and the cookies go as he eats.
  if (visit.plate && plan.plate) {
    const levels = [' ', '▂', '▅', '▇']

    put(row(floorRow), plateX, { ch: levels[visit.milk] as string, color: MILK, bg: GLASS })
    put(row(floorRow), plateX + 1, { ch: ' ', bg: PLATE })
    for (let i = 0; i < 3; i += 1) {
      const x = plateX + 2 + i * 2

      if (i < visit.cookies) {
        putWide(row(floorRow), x, '🍪', { bg: PLATE })
      } else {
        put(row(floorRow), x, { ch: '·', color: CRUMB, bg: PLATE })
        put(row(floorRow), x + 1, { ch: (i & 1) === 0 ? '˙' : ' ', color: CRUMB, bg: PLATE })
      }
    }
    put(row(floorRow), plateX + 8, { ch: ' ', bg: PLATE })
  }

  // Presents under the tree, after he has been.
  const giftAt = [treeX - 3, treeX + 1, treeX - 5, treeX + 3]

  for (let i = 0; i < visit.gifts; i += 1) {
    putWide(row(floorRow), giftAt[i] as number, '🎁', { bg: bgAt(floorRow, giftAt[i] as number) })
  }

  if (santaX >= 0) {
    putWide(row(floorRow), santaX, '🎅', { bg: visit.stage === 'arrive' ? FIREBOX : bgAt(floorRow, santaX) })
  }

  return grid.map((cells, r): BandRow => ({ key: r === floorRow ? 'floor' : `wall${r}`, cells }))
}
