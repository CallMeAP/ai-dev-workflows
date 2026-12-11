import { fill, hash } from '../cells'
import { blink, flash, mirror, mod, rotor, smoke, sprite, stamp, tracer, widthOf } from '../fx'
import type { Grid, Ink } from '../fx'
import { blocOf, dayPart, FLASH, FLASH_HOT, mix, skyOf, SMOKE, STEEL, TRACK, TUNDRA } from '../palette'
import type { Bloc, DayPart } from '../palette'
import type { SceneBand } from '../scene'
import type { BandRow } from '../types'

// Tollgate 9, the slope road (road 8860) climbing from the lake to the heath:
// a supply convoy winds up the hairpin, supply trucks between two MRAPs.
// PAX runs Wagoner QM-6 trucks behind Shepherd MPV-6 escorts, GEC runs
// Oboz VS-6 trucks behind Hirte PW-6 escorts; the blocs take turns. Calm: the
// convoy grinds uphill in its own dust. Contact: shots from the far heath.
// Firefight: an ambush from the rocks above the road, the escort fires back.
// Heavy assault: a roadside blast, smoke and an escort helicopter. A finished
// turn makes the lead escort fire a burst or pop its smoke grenades.

const MAX_ROWS = 8
const ROAD = ['#8a7f68', '#7a705b', '#5e5647'] as const
const HILL = ['#4a5236', '#3f472f', '#353c29'] as const
const ROCK = ['#6b6a60', '#5a5a52', '#4b4b44'] as const
const SNOW = '#d9dcd6'
const PEAK = ['#5d6168', '#4c5056', '#6c7076'] as const
const GLASS = '#8fa3a8'
const RAIL = '#9a9c94'
const MARKER = '#9a7a4a'
const CANVAS = { pax: '#cdbb8a', gec: '#5f6b45' } as const

// Darker at night and warmer at dusk, so the ground follows the sky.
const shade = (color: string, part: DayPart): string =>
  part === 'night' ? mix(color, '#0b0c0e', 0.55) : part === 'dusk' ? mix(color, '#3a2a20', 0.25) : color

// Near vehicles, facing right, two rows: roof row, then body over wheels.
// PAX: slab-sided MRAP with a remote gun on the roof, flat-nosed truck.
// GEC: bonnet-forward MRAP with a roof hatch, tall-cab truck with a sleeper.
const NEAR: Record<Bloc, { escort: readonly string[]; truck: readonly string[] }> = {
  pax: {
    escort: [' ▗██┳█▙▖', ' ohhhhgo▘'],
    truck: ['▐cccc▌ ▄▄▖', 'ohhhhohhgo'],
  },
  gec: {
    escort: [' ▗█┳█▙▄▖', ' ohhhgho▘'],
    truck: ['▐cccc▌▗██▖', 'ohhhhohhgo'],
  },
}
// Middle level, one row, facing left.
const MID: Record<Bloc, { escort: string; truck: string }> = {
  pax: { escort: '▗▆┳▆▖', truck: '▗▆▆▄▄▄▄▖' },
  gec: { escort: '▗▆▆┳▖', truck: '▗▆▆▆▄▄▄▖' },
}
// The escort helicopter: rotor row, then cabin and tail boom, facing right.
const HELI = '╾━━━▟█w█▙▖'

const vehicleInk = (bloc: Bloc, part: DayPart, tick: number): Record<string, Ink> => {
  const { hull, accent } = blocOf(bloc)
  const s = (c: string): string => shade(c, part)

  return {
    '▗': { color: s(hull[0]) },
    '▄': { color: s(hull[0]) },
    '▖': { color: s(hull[1]) },
    '▐': { color: s(CANVAS[bloc]) },
    '▌': { color: s(CANVAS[bloc]) },
    '█': { color: s(hull[1]) },
    '▘': { color: s(hull[2]) },
    '▙': { color: s(hull[1]) },
    '▆': { color: s(hull[1]) },
    '┳': { color: s(STEEL[4]) },
    c: { ch: '█', color: s(CANVAS[bloc]) },
    h: { ch: '▀', color: s(hull[1]), bg: s(TRACK) },
    g: { ch: '▀', color: s(GLASS), bg: s(TRACK) },
    // Wheels turn: the hub mark moves every tick.
    o: { ch: '▀', color: s(hull[2]), bg: tick % 2 === 0 ? '#1c1d1a' : '#34352f' },
    m: { ch: '▔', color: accent },
  }
}

type Point = { x: number; y: number; level: 0 | 1 | 2 | 9 }

export const band: SceneBand = input => {
  const { columns: W, maxRows, tick, step, phase, intensity, burst, local } = input
  const H = Math.max(1, Math.min(maxRows, MAX_ROWS))
  const part = dayPart(local)
  const night = part === 'night'
  const s = (c: string): string => shade(c, part)

  // Road levels from the bottom: near (two-row vehicles) and, when tall, the
  // middle level above the hairpin (one-row vehicles).
  const near = H - 1
  const mid = H >= 6 ? H - 4 : -1
  const top = mid >= 0 ? mid : near
  const right = W - Math.max(4, Math.round(W * 0.08))
  // The hillside starts one row above the highest road; sky and peaks above that.
  const hillTop = H >= 3 ? top - 1 : near
  const skyRows = H >= 3 ? Math.max(0, hillTop) : H - 1

  const grid: Grid = Array.from({ length: H }, (_, r) =>
    r < skyRows ? fill(W, { ch: ' ', bg: skyOf(part, r, Math.max(1, skyRows)) }) : fill(W, { ch: ' ', bg: s(HILL[1]) }),
  )
  // The hillside in low-poly facets.
  for (let r = skyRows; r < H; r += 1) {
    const row = grid[r]!
    for (let x = 0; x < W; x += 1) {
      const facet = Math.floor((x + r * 4 + (hash(Math.floor(x / 9) + r) % 5)) / 9) % 3
      row[x] = { ch: ' ', bg: s(HILL[facet]!) }
    }
  }

  // Far peaks with snow when there is sky for them: a height in eighths of a
  // row, drawn with lower blocks over up to two rows.
  const EIGHTHS = ' ▁▂▃▄▅▆▇█'
  const ridgeLine = (row: number, height: (x: number) => number, color: (x: number, top: boolean) => string): void => {
    for (let x = 0; x < W; x += 1) {
      const h = height(x)
      const low = Math.max(0, Math.min(8, h))
      const high = Math.max(0, Math.min(8, h - 8))
      if (low > 0) stamp(grid, x, row, EIGHTHS[low] as string, { color: color(x, high === 0) })
      if (high > 0 && row >= 1) stamp(grid, x, row - 1, EIGHTHS[high] as string, { color: color(x, true) })
    }
  }
  if (skyRows >= 1) {
    const peaks = Array.from({ length: Math.ceil(W / 18) + 1 }, (_, k) => ({ x: k * 18 + (hash(k * 5 + 1) % 10), h: 8 + (hash(k * 7 + 3) % 8) }))
    // Height and the nearest peak's height for each column, worked out once.
    const heights: number[] = []
    const tops: number[] = []
    for (let x = 0; x < W; x += 1) {
      let h = 2
      let near = peaks[0]!
      for (const p of peaks) {
        h = Math.max(h, p.h - Math.abs(x - p.x) * 1.1)
        if (Math.abs(x - p.x) < Math.abs(x - near.x)) near = p
      }
      heights.push(h | 0)
      tops.push(near.h)
    }
    ridgeLine(skyRows - 1, x => (skyRows >= 2 ? heights[x]! : Math.min(8, heights[x]! >> 1)), (x, top) =>
      top && heights[x]! >= tops[x]! - 3 && tops[x]! >= 13 ? s(SNOW) : s(PEAK[Math.floor(x / 6) % 3]!),
    )
  }
  // The rolling top of the hillside.
  if (hillTop >= 1 && H >= 3) {
    for (let x = 0; x < W; x += 1) {
      const h = Math.round(3 + 2 * Math.sin(x * 0.21) + 1.5 * Math.sin(x * 0.53 + 1))
      stamp(grid, x, hillTop - 1, EIGHTHS[Math.max(1, Math.min(8, h))] as string, { color: s(HILL[0]) })
    }
  }

  // Rocks and birches on the hillside between the roads.
  for (let r = top; r < near; r += 1) {
    if (r === mid) continue
    for (let x = 0; x < W; x += 1) {
      const h = hash(x * 31 + r * 7 + 2)
      if (h % 11 === 0) stamp(grid, x, r, '▴', { color: s(ROCK[h % 3]!) })
      else if (h % 17 === 0) stamp(grid, x, r, '♣', { color: s(TUNDRA[0]) })
    }
  }

  // The road: the near level, the hairpin ramp and the middle level.
  const path: Point[] = []
  for (let x = -12; x <= (mid >= 0 ? right : W + 12); x += 1) path.push({ x, y: near, level: 0 })
  if (mid >= 0) {
    path.push({ x: right - 1, y: near - 1, level: 9 }, { x: right - 2, y: near - 1, level: 9 })
    path.push({ x: right - 3, y: near - 2, level: 9 }, { x: right - 4, y: near - 2, level: 9 })
    for (let x = right - 5; x >= -10; x -= 1) path.push({ x, y: mid, level: 1 })
  }
  for (const p of path) {
    if (p.x < 0 || p.x >= W) continue
    const rut = mod(p.x * 5 + 1, 7) === 0
    stamp(grid, p.x, p.y, rut && p.level !== 9 ? '─' : ' ', { color: s(ROAD[2]), bg: s(ROAD[p.level === 0 ? 0 : 1]) })
  }
  // Guard-rail posts round the hairpin, and marker posts along the near road.
  if (mid >= 0) {
    for (let x = right + 1; x < W; x += 2) stamp(grid, x, near, '╻', { color: s(RAIL) })
    for (let r = mid + 1; r < near; r += 1) stamp(grid, right + 1 - (near - r) * 2, r, '╻', { color: s(RAIL) })
  }
  if (H >= 3) {
    for (let x = 4; x < (mid >= 0 ? right - 4 : W); x += 12) stamp(grid, x, near - 1, '╷', { color: s(MARKER) })
  }

  // The convoy: escort, trucks, escort. Each lap the other bloc drives.
  const kinds: ('escort' | 'truck')[] = W >= 60 ? ['escort', 'truck', 'truck', 'truck', 'escort'] : ['escort', 'truck', 'truck', 'escort']
  const gap = 13
  const slow = intensity >= 2 ? 1 : 2
  // The next lap's lead shows its nose as the last vehicle drives out, so the road is never empty.
  const enter = 13
  const exit = mid >= 0 ? 6 : H >= 2 ? 4 : 9
  const period = path.length - enter - exit + (kinds.length - 1) * gap
  const lap = Math.floor(Math.floor(tick / slow) / period)
  const bloc: Bloc = lap % 2 === 0 ? 'pax' : 'gec'
  const enemy = blocOf(bloc === 'pax' ? 'gec' : 'pax')
  const own = blocOf(bloc)
  const ink = vehicleInk(bloc, part, tick)
  const head = mod(Math.floor(tick / slow), period)
  let lead: { x: number; y: number } | null = null
  const nearSpots: number[] = []

  kinds.forEach((kind, k) => {
    const at = head - k * gap + enter
    const p = path[at]
    if (p === undefined) return
    if (p.level === 0) {
      const lines = H >= 2 ? NEAR[bloc][kind] : mirror([MID[bloc][kind]])
      const w = widthOf(lines)
      const x = p.x - w + 1
      // Dust behind it.
      if (H >= 2) smoke(grid, x - 1, near, tick, { puffs: 2, life: 4, rise: 0.25, drift: -0.7, seed: k })
      sprite(grid, x, near - lines.length + 1, lines, ink)
      if (H >= 2) stamp(grid, x + (kind === 'escort' ? 4 : 2), near - 1, '▔', { color: own.accent, bg: s(own.hull[0]) })
      // Headlights at night.
      if (night) stamp(grid, p.x + 1, near, '·', { color: '#ffd36b', bold: true })
      nearSpots.push(x + Math.floor(w / 2))
      if (k === 0) lead = { x: x + (kind === 'escort' ? 5 : 3), y: near - (H >= 2 ? 1 : 0) }
    } else if (p.level === 1) {
      const line = MID[bloc][kind]
      sprite(grid, p.x, p.y, [line], ink)
      smoke(grid, p.x + widthOf([line]), p.y, tick, { puffs: 1, life: 3, rise: 0, drift: 0.6, seed: k })
      if (k === 0) lead = { x: p.x + 2, y: p.y }
    } else {
      stamp(grid, p.x, p.y, p.level === 9 ? '▆' : '▪', { color: s(own.hull[1]) })
      if (night) stamp(grid, p.x + (p.level === 2 ? 1 : -1), p.y, '·', { color: '#ffd36b' })
    }
  })

  // Birds over the heath when it is calm.
  if (intensity === 0 && skyRows >= 2) {
    for (let g = 0; g < 2; g += 1) {
      const x = mod(Math.round(W * (0.3 + g * 0.3)) + Math.floor(tick / 3), W)
      stamp(grid, x, g % Math.max(1, skyRows - 1), mod(tick + g, 2) === 0 ? 'ˇ' : '˘', { color: s('#2e3328') })
    }
  }

  // Contact: shots from the far heath at the convoy, a few cells long.
  if (intensity >= 1) {
    const every = intensity === 1 ? 9 : 6
    const t = mod(tick, every)
    const round = Math.floor(tick / every)
    const fromX = Math.round(W * (0.55 + (hash(round) % 30) / 100))
    const fromY = Math.max(0, skyRows - 1)
    const toX = nearSpots[hash(round + 3) % Math.max(1, nearSpots.length)] ?? Math.round(W * 0.4)
    if (t < 2 && H >= 3) tracer(grid, fromX, fromY, toX, near - 1, (t + 1) / 3, enemy.tracer, 2)
    if (t === 0) stamp(grid, fromX, fromY, '·', { color: FLASH, bold: true })
  }

  // The ambush from the rocks above the road, from a firefight on.
  const nest = { x: Math.round(W * 0.42), y: H >= 3 ? near - 2 : 0 }
  if (intensity >= 2) {
    stamp(grid, nest.x - 1, nest.y, '▟', { color: s(ROCK[0]) })
    stamp(grid, nest.x + 1, nest.y, '▙', { color: s(ROCK[1]) })
    const every = intensity === 3 ? 9 : 13
    const t = mod(tick + 2, every)
    const round = Math.floor((tick + 2) / every)
    const aim = (nearSpots[round % Math.max(1, nearSpots.length)] ?? nest.x + 6) + ((hash(round) % 5) - 2)
    if (t === 0) flash(grid, nest.x, nest.y, 0)
    if (t >= 1 && t <= 2) tracer(grid, nest.x, nest.y, aim, near, t / 2, FLASH_HOT, 3)
    if (t >= 3 && t <= 5) flash(grid, aim, near, t - 3, H >= 4 ? 2 : 1)
    if (t >= 5 && t < 10 && H >= 2) smoke(grid, aim, near - 1, tick, { puffs: 3, life: 5, rise: 0.4, drift: 0.4, seed: round })
    // The escort fires back at the rocks.
    const escortX = nearSpots[0]
    if (escortX !== undefined && mod(tick, 4) < 2) {
      tracer(grid, escortX, near - 1, nest.x, nest.y, (mod(tick, 4) + 1) / 2, own.tracer, 3)
      if (mod(tick, 4) === 1) stamp(grid, nest.x, nest.y, '✷', { color: FLASH_HOT, bold: true })
    }
  }

  // Heavy assault: a roadside blast that leaves a smoke column, and an escort helicopter.
  if (intensity === 3) {
    const every = 15
    const t = mod(tick + 7, every)
    const round = Math.floor((tick + 7) / every)
    const x = Math.round(W * (0.15 + (hash(round * 3) % 55) / 100))
    if (t < 3) flash(grid, x, near, t, H >= 3 ? 2 : 1)
    if (H >= 3) smoke(grid, x, near - 1, tick, { puffs: 4, life: 8, rise: 0.5, drift: 0.3, seed: round + 40 })
    if (skyRows >= 2 && W >= 40) {
      const hp = W + 24
      const hx = mod(Math.floor(tick * 1.5), hp) - 12
      const hy = Math.max(0, skyRows - 2)
      sprite(grid, hx + 2, hy, [rotor(tick, 9)], { '━': { color: s(STEEL[4]) }, '─': { color: s(STEEL[4]) }, '╍': { color: s(STEEL[4]) } })
      stamp(grid, hx + 6, hy, '┬', { color: s(STEEL[4]) })
      sprite(grid, hx, hy + 1, [HELI], {
        '╾': { color: s(own.hull[2]) },
        '━': { color: s(own.hull[1]) },
        '▟': { color: s(own.hull[1]) },
        '█': { color: s(own.hull[1]) },
        w: { ch: '▀', color: own.accent, bg: s(own.hull[1]) },
        '▙': { color: s(own.hull[1]) },
        '▖': { color: s(own.hull[2]) },
      })
      if (blink(tick, 5, 2, 2) && hx > 0) tracer(grid, hx + 8, hy + 1, nest.x, nest.y, mod(tick, 5) / 2, own.tracer, 3)
    }
  }

  // The burst after a finished turn: the lead escort's remote gun fires up the
  // slope, or it pops its smoke grenades over the column.
  if (burst !== null) {
    const seen = lead ?? { x: Math.round(W * 0.3), y: near }
    // Keep it on screen while the column drives in or out.
    const from = { x: Math.max(4, Math.min(W - 5, seen.x)), y: seen.y }
    if (phase % 2 === 0) {
      if (burst <= 3) {
        flash(grid, from.x, from.y, Math.min(burst, 1))
        for (let k = 0; k < 3; k += 1) {
          tracer(grid, from.x, from.y, nest.x + k * 3 - 3, Math.max(0, nest.y - 1), Math.min(1, (burst + 1 + k * 0.3) / 3), FLASH, 3)
        }
      }
    } else {
      const y = Math.max(0, from.y - 1)
      if (burst === 0) {
        flash(grid, from.x - 2, from.y, 0)
        flash(grid, from.x + 2, from.y, 0)
      } else if (burst === 1) {
        stamp(grid, from.x - 3, y, '•', { color: FLASH, bold: true })
        stamp(grid, from.x + 3, y, '•', { color: FLASH, bold: true })
        stamp(grid, from.x, from.y, '✷', { color: FLASH_HOT, bold: true })
      } else {
        const spread = burst + 1
        for (let dx = -spread * 2; dx <= spread * 2; dx += 1) {
          const d = Math.abs(dx) / (spread * 2)
          stamp(grid, from.x + dx, y + 1, d < 0.35 ? '▓' : d < 0.7 ? '▒' : '░', { color: s(SMOKE[4]) })
          if (d < 0.75 && hash(dx * 3 + burst) % 4 !== 0) stamp(grid, from.x + dx, y, d < 0.3 ? '▒' : '░', { color: s(SMOKE[4]) })
        }
      }
    }
  }

  // Slow cloud shadows sliding over the hillside (step: +1 every 3 s).
  if (H >= 4) {
    for (let x = 0; x < W; x += 1) {
      if (mod(x - step, 23) < 5) {
        const r = Math.max(0, top)
        const cell = grid[r]![x]!
        if (cell.ch !== '█') grid[r]![x] = { ...cell, bg: mix(cell.bg ?? '#000000', '#000000', 0.12) }
      }
    }
  }

  return grid.map((cells, r): BandRow => ({ key: `cv${r}`, cells }))
}
