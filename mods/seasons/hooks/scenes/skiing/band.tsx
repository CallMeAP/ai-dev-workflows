import { fill, hash, put, putWide } from '../cells'
import type { Band, Cell } from '../types'
import { modeAt } from './mode'

// Calm winter: a ski slope at night, a chair lift and a hut in the valley.

// The night sky, top to horizon.
const SKY = ['#1b2138', '#20283f', '#262f4a', '#29324e', '#2c3653', '#303a58'] as const
const STAR = '#fff4c2'
const SNOW = '#e6eef5'
// Snow under a floodlight.
const LIT_SNOW = '#f2eedd'
const TRACK = '#b3bfce'
// The far mountains behind the slope, and their snowy edge.
const RIDGE = '#343e5a'
const RIDGE_TOP = '#56617e'
const PINE = '#2e8b57'
const CABLE = '#8d96a6'
const STATION = '#5a6478'
const CHAIR = '#d7263d'
const LAMP = '#ffd36b'
const ROOF = '#a33a3a'
const WALL = '#7a4a2a'
const DOOR = '#3a2212'
// The hut windows glow a little warmer now and then.
const WINDOW = ['#ffd36b', '#ffc24a', '#ffd36b', '#ffe08a'] as const
const CHIMNEY = '#8c3b2e'
const SMOKE = '#c7d0d8'

// More rows only make the slope taller; past this it is enough.
const MAX_ROWS = 8
const HUT = 7
// Columns between two chairs on the cable.
const CHAIR_GAP = 6

export const band: Band = input => {
  const { columns: w, tick, step, local } = input

  if (w < 24) {
    return null
  }

  const rows = Math.min(input.maxRows, MAX_ROWS)
  const mode = modeAt(local)
  const running = mode !== 'closed'
  // Heights are counted in half cells from the top: a cell has a top and a bottom half.
  const bottom = 2 * rows - 1
  const peakX = Math.round(w * 0.1)
  const valleyX = Math.round(w * 0.68)
  const hutX = valleyX + Math.floor((w - valleyX - HUT) / 2)
  const baseX = hutX - 2
  const sky = (r: number): string => SKY[Math.round((r * (SKY.length - 1)) / Math.max(1, rows - 1))] as string

  // Where the snow starts at column x: steep in the middle, gentle at both ends.
  const surface = (x: number): number => {
    if (x <= peakX) {
      return Math.min(bottom, 1 + Math.floor((peakX - x) / 3))
    }
    if (x >= valleyX) {
      return bottom
    }

    const t = (x - peakX) / (valleyX - peakX)

    return 1 + Math.round(((t + t * t * (3 - 2 * t)) / 2) * (bottom - 1))
  }
  const top = (x: number): number => Math.floor(surface(x) / 2)
  // The far mountains: two slow waves, only when the band is tall enough to show them.
  const ridge = (x: number): number =>
    rows < 5 ? bottom + 1 : Math.max(1, Math.round(bottom - rows * 0.7 - rows * 0.5 * (Math.sin(x * 0.09) + 0.5 * Math.sin(x * 0.23 + 1))))

  // Floodlights along the slope, in the evening only.
  const lampGap = Math.max(9, Math.round((valleyX - peakX) / 4))
  const lamps: number[] = []

  if (mode === 'evening') {
    for (let x = peakX + Math.round(lampGap * 0.7); x < valleyX - 2; x += lampGap) {
      if (top(x) >= 1) {
        lamps.push(x)
      }
    }
  }

  const half = (x: number, y: number): string => {
    const s = surface(x)

    if (y >= s) {
      return y === s && lamps.some(l => Math.abs(l - x) <= 1) ? LIT_SNOW : SNOW
    }

    const r = ridge(x)

    if (y >= r) {
      return y === r ? RIDGE_TOP : RIDGE
    }

    return sky(Math.floor(y / 2))
  }

  // The land: each cell is its two halves, drawn with ▄ where they differ.
  const grid: Cell[][] = []
  const open: boolean[][] = []

  for (let r = 0; r < rows; r += 1) {
    const cells = fill(w, { ch: ' ', bg: sky(r) })
    const clear: boolean[] = []

    for (let x = 0; x < w; x += 1) {
      const up = half(x, 2 * r)
      const down = half(x, 2 * r + 1)

      cells[x] = up === down ? { ch: ' ', bg: up } : { ch: '▄', color: down, bg: up }
      clear.push(up === sky(r) && down === sky(r))
      // Ski tracks on the slope.
      if (up === SNOW && down === SNOW && x > peakX && x < valleyX && hash(x * 31 + r * 7) % 9 === 0) {
        cells[x] = { ch: '╲', color: TRACK, bg: SNOW }
      }
    }
    grid.push(cells)
    open.push(clear)
  }

  // The colour behind cell (r, x) as the land drew it, so things drawn on top keep it.
  const behind = (r: number, x: number): string | undefined => grid[r]?.[x]?.bg
  // A thing drawn over the land keeps the colour behind it.
  const over = (r: number, x: number, cell: Cell): void => {
    at(r, x, { ...cell, bg: behind(r, x) })
  }
  // The row where something can stand on the snow at x: a cell that is all snow,
  // or the half-snow bottom row, then on the colour of its top half.
  const stand = (x: number): { r: number; bg: string } => {
    const s = surface(x)
    const r = s % 2 === 0 ? s / 2 : (s + 1) / 2 < rows ? (s + 1) / 2 : (s - 1) / 2

    return { r, bg: half(x, 2 * r) }
  }
  const at = (r: number, x: number, cell: Cell): void => {
    const row = grid[r]

    if (row !== undefined) {
      put(row, x, cell)
    }
  }
  const wide = (r: number, x: number, ch: string, look: Omit<Cell, 'ch'>): void => {
    const row = grid[r]

    if (row !== undefined) {
      putWide(row, x, ch, look)
    }
  }

  // Stars in the clear sky, one in six twinkling at a time.
  for (let r = 0; r < rows; r += 1) {
    for (let x = 0; x < w; x += 1) {
      const h = hash(r * 997 + x * 13)

      if (open[r]?.[x] === true && h % 17 === 0) {
        at(r, x, { ch: h % 3 === 0 ? '⋆' : '·', color: STAR, bg: sky(r), dim: ((h >>> 4) + step) % 6 !== 0, star: true })
      }
    }
  }

  // Falling snow: one row down every 3 s. The fuller the context, the more snow.
  const flakes = 1 + Math.round((input.fill / 100) * (w / 6))

  for (let i = 0; i < flakes; i += 1) {
    const h = hash(i * 7 + 3)
    const x = (h % w) + Math.floor(step / 2)
    const r = (((h >>> 8) % rows) + step) % rows

    if (open[r]?.[x % w] === true) {
      at(r, x % w, { ch: h % 4 === 0 ? '❅' : '·', color: SNOW, bg: sky(r) })
    }
  }

  // Small pines where the snow line is level for two columns.
  for (let x = peakX + 2; x < w - 1; x += 1) {
    const s = surface(x)
    const r = s / 2 - 1
    const nearHut = x >= baseX - 2 && x <= hutX + HUT + 2
    const nearLamp = lamps.some(l => Math.abs(l - x) <= 2)

    if (s % 2 === 0 && surface(x + 1) === s && r >= 0 && !nearHut && !nearLamp && hash(x * 53) % 5 === 0) {
      over(r, x, { ch: '◢', color: PINE })
      over(r, x + 1, { ch: '◣', color: PINE })
      x += 2
    }
  }

  // The chair lift: a cable one row above the snow, from the valley station up the slope.
  let topX = peakX + 1

  while (top(topX) < 1 && topX < baseX) {
    topX += 1
  }
  for (let x = topX; x <= baseX; x += 1) {
    const r = top(x) - 1
    const moving = running ? tick : 0

    if (x === topX || x === baseX) {
      over(r, x, { ch: '█', color: STATION })
    } else if (top(x) > top(x - 1)) {
      // Where the cable drops a row, a slanted piece links the two rows.
      for (let rr = top(x - 1); rr <= r; rr += 1) {
        over(rr, x, { ch: '╲', color: CABLE })
      }
    } else if ((x + moving) % CHAIR_GAP === 0) {
      over(r, x, { ch: '╤', color: CHAIR, bold: true })
    } else {
      over(r, x, { ch: '─', color: CABLE })
    }
  }

  // Lamp posts stand in front of the cable.
  for (const x of lamps) {
    over(top(x) - 1, x, { ch: '¡', color: LAMP, bold: true })
  }

  // The hut in the valley: snow on the roof, a chimney, warm windows.
  const wall = rows - 1
  const glow = WINDOW[step % WINDOW.length] as string

  over(wall - 1, hutX, { ch: '◢', color: ROOF })
  for (let i = 1; i < HUT - 1; i += 1) {
    at(wall - 1, hutX + i, { ch: '█', color: ROOF, bg: ROOF })
  }
  over(wall - 1, hutX + HUT - 1, { ch: '◣', color: ROOF })
  at(wall, hutX + 1, { ch: ' ', bg: WALL })
  at(wall, hutX + 2, { ch: '█', color: glow, bg: WALL })
  at(wall, hutX + 3, { ch: '▐', color: DOOR, bg: WALL })
  at(wall, hutX + 4, { ch: '█', color: glow, bg: WALL })
  at(wall, hutX + 5, { ch: ' ', bg: WALL })
  if (rows >= 3) {
    for (let i = 1; i < HUT - 1; i += 1) {
      over(wall - 2, hutX + i, { ch: '▄', color: SNOW })
    }
    over(wall - 2, hutX + 4, { ch: '▐', color: CHIMNEY })
    over(wall - 3, hutX + 4 + (step % 3 === 2 ? 1 : 0), { ch: step % 2 === 0 ? '°' : '∘', color: SMOKE, dim: true })
    // Skis leaning by the door while the lift runs.
    if (running && hutX + HUT + 2 < w) {
      wide(wall, hutX + HUT, '🎿', { bg: half(hutX + HUT, 2 * wall) })
    }
  }

  // Snowboarders ride down while the lift runs; at night the groomer climbs the slope.
  const run = valleyX - topX

  if (running) {
    const riders = Math.min(3, Math.max(2, Math.floor(w / 40)))
    const loop = run + 4

    for (let i = 0; i < riders; i += 1) {
      const pos = (tick + Math.floor((i * loop) / riders)) % loop

      if (pos <= run) {
        const x = topX + 1 + pos

        const spot = stand(x)

        wide(spot.r, x, '🏂', { bg: spot.bg })
      }
    }
  } else {
    const pos = run - (step % (run + 10))

    if (pos >= 0) {
      const x = topX + 2 + pos

      const spot = stand(x)

      wide(spot.r, x, '🚜', { bg: spot.bg })
      at(spot.r, x - 1, { ch: '•', color: LAMP, bg: half(x - 1, 2 * spot.r), bold: true })
    }
  }

  // The moon, top right, where the hut leaves room.
  if (rows >= 3 || hutX + HUT <= w - 3) {
    wide(0, w - 3, '🌙', { bg: behind(0, w - 3) })
  }

  return grid.map((cells, r) => ({ key: `ski${r}`, cells }))
}
