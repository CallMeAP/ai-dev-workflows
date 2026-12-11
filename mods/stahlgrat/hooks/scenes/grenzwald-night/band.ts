import { fill, hash } from '../cells'
import { behind, blink, flash, mirror, mod, smoke, sprite, stamp, tracer } from '../fx'
import type { Grid, Ink } from '../fx'
import { BARREL, blocOf, CONCRETE, dayPart, FLASH, FLASH_HOT, LAMP, mix, SAND, skyOf, STEEL } from '../palette'
import type { Bloc } from '../palette'
import type { SceneBand } from '../scene'
import type { BandRow, Cell } from '../types'

// Grenzwald at night (GDD maps v5): the border wall seen from the PAX side.
// Bottom up: the patrol road with a PAX Fieldguard IFV-3, the cleared strip
// with the steel fence on its footing, the forest beyond, the ridge with the
// fire tower and the old casemate hill, then stars and the moon. A goggle view
// (NVG green) slowly scans the treeline. Calm: a flare now and then. Busier:
// muzzle flashes between the trees, tracers both ways, more flares, a GEC
// Riegel BKM-4 at the forest edge, mortar hits on the strip, a helicopter whose
// IR strobe only the goggles see. A finished turn fires a star shell or the
// IFV's cannon.

const MAX_ROWS = 8
const FOREST = ['#0d130c', '#121b11', '#1a2618'] as const
const PINE = '#22311f'
const PINE_LIT = '#2c3f28'
const TRUNK = '#17120e'
const ROAD = '#1b1c1a'
const STRIP = mix(SAND[2], '#0b0c0e', 0.72)
const RIDGE = '#0f1310'
const MOON = '#e8e4cc'
const FLARE_LIGHT = '#d6caa0'
const NVG_DARK = '#010a02'
const NVG_BRIGHT = '#b4f2a4'
const IR = '#e4ffdc'

// Fieldguard IFV-3 facing right: turret with the cannon, then hull over tracks.
const IFV = ['  ▗▄▟m▙━━━', '▐hhhhhhhh▌'] as const
const IFV_LOW = ['▄▟m▙▄━━'] as const
// Riegel BKM-4, low in the trees, facing left.
const RIEGEL = mirror(['▄▄▟m▙▄━━'])
// Helicopter silhouette facing right, rotor drawn separately.
const HELI = '╾━━━▄▟█▙▖'

const night = (color: string, amount = 0.62): string => mix(color, '#07080a', amount)

const hullInk = (bloc: Bloc, tick: number): Record<string, Ink> => {
  const { accent, hull } = blocOf(bloc)

  return {
    '▗': { color: night(hull[0]) },
    '▄': { color: night(hull[1]) },
    '▟': { color: night(hull[0]) },
    '▙': { color: night(hull[0]) },
    m: { ch: '▆', color: mix(accent, '#07080a', 0.35) },
    '━': { color: night(BARREL, 0.4) },
    '▐': { color: night(hull[1]) },
    '▌': { color: night(hull[1]) },
    h: { ch: '▀', color: night(hull[1]), bg: tick % 2 === 0 ? '#151614' : '#20211e' },
  }
}

// Luminance of a #rrggbb colour, 0 to 1.
const lum = (hex: string): number => {
  const n = Number.parseInt(hex.slice(1), 16)

  return (0.3 * ((n >> 16) & 255) + 0.59 * ((n >> 8) & 255) + 0.11 * (n & 255)) / 255
}

// A colour as the goggles show it: green, much brighter, `edge` darker at the rim.
// Kept in a cache: the lens asks for the same few colours every frame.
const NVG_CACHE = new Map<string, string>()
const nvg = (hex: string, edge: number): string => {
  const key = hex + edge
  let out = NVG_CACHE.get(key)
  if (out === undefined) {
    out = mix(mix(NVG_DARK, NVG_BRIGHT, Math.min(1, 0.02 + lum(hex) ** 0.8 * 1.7)), '#000000', edge)
    if (NVG_CACHE.size < 4096) NVG_CACHE.set(key, out)
  }

  return out
}

export const band: SceneBand = input => {
  const { columns: W, maxRows, tick, step, phase, intensity, burst, local } = input
  const H = Math.max(1, Math.min(maxRows, MAX_ROWS))
  const part = dayPart(local)

  // Rows from the bottom: road, strip with the fence, forest, ridge, sky.
  const road = H - 1
  const strip = H >= 2 ? H - 2 : -1
  const ft = H >= 6 ? 3 : H >= 4 ? 2 : H >= 3 ? 1 : 0
  const forestTop = strip - ft
  const forestBottom = strip - 1
  const ridge = H >= 5 ? forestTop - 1 : -1
  const skyRows = Math.max(0, ridge >= 0 ? ridge : forestTop)
  const grid: Grid = []

  // The sky, and a last glow on the horizon when it is really dusk outside.
  for (let r = 0; r < H; r += 1) {
    let bg = skyOf('night', Math.min(r, Math.max(1, skyRows + 1) - 1), Math.max(1, skyRows + 1))
    if (part === 'dusk' && r === skyRows) bg = mix(bg, '#3c2a26', 0.5)
    grid.push(fill(W, { ch: ' ', bg }))
  }

  // Stars that twinkle, and the moon.
  for (let r = 0; r < skyRows; r += 1) {
    for (let x = 0; x < W; x += 1) {
      const h = hash(x * 131 + r * 977)
      if (h % 11 === 0) {
        const on = hash(h + Math.floor(tick / 3)) % 5 !== 0
        stamp(grid, x, r, h % 4 === 0 ? '·' : '˙', { color: on ? '#c9ccc6' : '#5d5f57', dim: !on })
      }
    }
  }
  if (skyRows >= 1) {
    const mx = Math.round(W * (0.78 + 0.1 * Math.sin(((local?.hour ?? 2) / 24) * Math.PI * 2)))
    stamp(grid, mx, 0, '●', { color: MOON, bg: mix(behind(grid, mx, 0), MOON, 0.12) })
    stamp(grid, mx - 1, 0, ' ', { bg: mix(behind(grid, mx - 1, 0), MOON, 0.06) })
    stamp(grid, mx + 1, 0, ' ', { bg: mix(behind(grid, mx + 1, 0), MOON, 0.06) })
  }

  // The ridge: the casemate hill on the right, the fire tower on the left.
  if (ridge >= 0) {
    for (let x = 0; x < W; x += 1) {
      const level = hash(Math.floor(x / 4) * 29 + 7) % 3
      stamp(grid, x, ridge, ' ▂▃'[level] as string, { color: RIDGE })
    }
    const hx = Math.round(W * 0.68)
    const hill = ['▁▂▄▆██▆▄▂▁']
    sprite(grid, hx, ridge, hill, { '▁': { color: RIDGE }, '▂': { color: RIDGE }, '▄': { color: RIDGE }, '▆': { color: RIDGE }, '█': { color: RIDGE } })
    stamp(grid, hx + 4, ridge, '▬', { color: '#2a2d28', bg: RIDGE })
    const tx = Math.round(W * 0.27)
    stamp(grid, tx, ridge, '╱', { color: '#2a2d28' })
    stamp(grid, tx + 1, ridge, '╲', { color: '#2a2d28' })
    if (ridge >= 1) {
      stamp(grid, tx, ridge - 1, '▟', { color: '#2a2d28' })
      stamp(grid, tx + 1, ridge - 1, '▙', { color: '#2a2d28' })
    }
  }

  // The forest: pointed tops against the sky, dark layers below, trunks at the edge.
  for (let r = forestTop; r <= forestBottom; r += 1) {
    if (r < 0) continue
    const depth = r - forestTop
    for (let x = 0; x < W; x += 1) {
      const h = hash(x * 37 + r * 101)
      if (depth === 0) {
        if (h % 3 !== 0) stamp(grid, x, r, h % 5 === 0 ? '◢' : h % 5 === 1 ? '◣' : '▲', { color: FOREST[2] })
        else stamp(grid, x, r, ' ', { bg: mix(behind(grid, x, r), FOREST[0], 0.4) })
      } else {
        const bg = FOREST[depth % 2 === 1 ? 1 : 0] as string
        const bottom = r === forestBottom
        stamp(grid, x, r, bottom && h % 4 === 0 ? '┃' : h % 4 === 1 ? '▲' : ' ', { color: bottom && h % 4 === 0 ? TRUNK : PINE, bg })
      }
    }
  }

  // The strip: sand, the fence on its footing, a drifting ground mist.
  if (strip >= 0) {
    for (let x = 0; x < W; x += 1) {
      const post = mod(x, 6) === 0
      stamp(grid, x, strip, post ? '╫' : '┼', { color: post ? night(CONCRETE[0], 0.45) : night(STEEL[4], 0.35), bg: STRIP, dim: !post })
    }
    for (let x = 0; x < W; x += 1) {
      const u = x - Math.floor(step / 2)
      if (Math.sin(u * 0.21) + Math.sin(u * 0.07 + 1) > 1.1) stamp(grid, x, strip, '░', { color: '#3a3f3c' })
    }
  }

  // The patrol road.
  for (let x = 0; x < W; x += 1) {
    stamp(grid, x, road, hash(x * 7 + 3) % 7 === 0 ? '▁' : ' ', { color: '#262724', bg: ROAD })
  }

  // Flares: born high, drifting down on the wind, lighting what is under them.
  type Flare = { x: number; y: number; power: number }
  const flares: Flare[] = []
  const flareRows = skyRows + Math.max(0, ft - 1)
  if (H >= 3) {
    const count = [1, 1, 2, 3][intensity] as number
    const period = [56, 32, 26, 20][intensity] as number
    const life = Math.min(period, 22)
    for (let k = 0; k < count; k += 1) {
      const t = tick + (hash(k * 13 + 1) % period)
      const age = mod(t, period)
      const cycle = Math.floor(t / period)
      if (age < life) {
        const x = Math.round(W * (0.15 + 0.7 * ((hash(cycle * 31 + k) % 1000) / 1000))) + Math.floor(age * 0.3)
        const y = Math.min(flareRows, Math.floor((age * (flareRows + 1)) / life))
        flares.push({ x, y, power: age > life - 5 ? (life - age) / 5 : 1 })
      }
    }
  }

  // The burst's star shell makes a flare of its own, bright from the start.
  const shell = burst !== null && phase % 2 === 0 && H >= 3
  const clear = (x: number): boolean => !flares.some(f => Math.abs(f.x - x) < 3 && f.y <= 1)
  const shellX = clear(Math.round(W * 0.58)) ? Math.round(W * 0.58) : Math.round(W * 0.4)
  if (shell && (burst ?? 0) >= 2) flares.push({ x: shellX + (burst ?? 0), y: Math.min(flareRows, Math.floor((burst ?? 0) / 2)), power: 1.2 })

  // Fire from the far forest (GEC) and back from the road (PAX).
  const fireRow = forestBottom >= 0 ? forestBottom : road
  const shooters = Math.min([1, 4, 8, 12][intensity] as number, Math.max(1, Math.floor(W / 8)))
  const every = [40, 13, 8, 6][intensity] as number
  for (let k = 0; k < shooters; k += 1) {
    const sx = Math.round(W * (0.3 + 0.66 * ((hash(k * 7 + 1) % 1000) / 1000)))
    const t = mod(tick + (hash(k * 17 + 3) % every), every)
    const target = Math.max(1, sx - 6 - (hash(Math.floor((tick + k) / every) * 11 + k) % Math.max(4, Math.round(W * 0.2))))
    if (t === 0) flash(grid, sx, fireRow, 0)
    else if (t === 1) stamp(grid, sx, fireRow, '✷', { color: FLASH_HOT, bold: true })
    else if (t === 2) stamp(grid, sx, fireRow, '*', { color: FLASH_HOT })
    if (t < 2 && road > fireRow) tracer(grid, sx, fireRow, target, road, (t + 1) / 2, blocOf('gec').tracer, 2)
  }
  const returns = [0, 1, 3, 5][intensity] as number
  for (let k = 0; k < returns && road > fireRow; k += 1) {
    const from = Math.round(W * (0.2 + 0.5 * ((hash(k * 23 + 9) % 1000) / 1000)))
    const t = mod(tick + k * 3, 7)
    const to = Math.min(W - 2, from + 4 + (hash(Math.floor(tick / 7) * 5 + k) % 12))
    if (t === 0) stamp(grid, from, road, '✶', { color: FLASH, bold: true })
    if (t < 2) tracer(grid, from, road, to, fireRow, (t + 1) / 2, blocOf('pax').tracer, 2)
  }

  // A GEC Riegel creeping along the forest edge from a firefight on.
  if (intensity >= 2 && fireRow !== road && W >= 40) {
    const span = Math.round(W * 0.25)
    const x = W - 10 - Math.abs(mod(Math.floor(tick / 2), span * 2) - span)
    sprite(grid, x, fireRow, RIEGEL, hullInk('gec', tick))
    if (mod(tick, 9) < 2) {
      flash(grid, x - 1, fireRow, mod(tick, 9))
      tracer(grid, x - 1, fireRow, Math.round(W * 0.15), road, (mod(tick, 9) + 1) / 2, blocOf('gec').tracer, 3)
    }
  }

  // Mortar hits on the strip and a tank gun deep in the trees under heavy assault.
  if (intensity >= 3 && strip >= 0) {
    const t = mod(tick, 9)
    const mx = Math.round(W * (0.2 + 0.6 * ((hash(Math.floor(tick / 9) * 3) % 1000) / 1000)))
    if (t < 3) flash(grid, mx, strip, t, 2)
    else if (strip >= 1) smoke(grid, mx, strip - 1, tick, { puffs: 3, life: 6, rise: 0.5, drift: 0.3, seed: Math.floor(tick / 9) })
    if (forestTop >= 0 && mod(tick + 4, 13) < 2) flash(grid, Math.round(W * 0.86), Math.max(forestTop, fireRow - 1), mod(tick + 4, 13), 2)
  }

  // A helicopter crossing high, dark: only the goggles see its IR strobe.
  let strobe: { x: number; y: number } | null = null
  if (intensity >= 3 && skyRows >= 2) {
    const x = mod(tick, W + 14) - 10
    sprite(grid, x + 2, 0, ['━━━━━━━'], { '━': { color: '#2a2d28' } })
    sprite(grid, x, 1, [HELI], { '╾': { color: '#1f221e' }, '━': { color: '#1f221e' }, '▄': { color: '#262923' }, '▟': { color: '#262923' }, '█': { color: '#262923' }, '▙': { color: '#262923' }, '▖': { color: '#262923' } })
    if (blink(tick, 3, 4, 1)) strobe = { x: x + 5, y: 1 }
  }

  // The PAX IFV on the road, its blackout light and exhaust.
  const low = H <= 2
  const shape = low ? IFV_LOW : IFV
  const ix = Math.round(W * 0.06)
  const top = road - shape.length + 1
  sprite(grid, ix, top, shape, hullInk('pax', step))
  stamp(grid, ix + (low ? 6 : 9), road, '▪', { color: '#8a6a30', dim: true })
  if (top >= 1) smoke(grid, ix, top - 1, tick, { puffs: 2, life: 6, rise: 0.3, drift: -0.4, seed: 5 })
  const muzzle = { x: ix + (low ? 7 : 10), y: top }

  // From a firefight on, the IFV's cannon works the treeline.
  if (intensity >= 2) {
    const t = mod(tick + 2, 10)
    if (t < 2) {
      if (t === 0) flash(grid, muzzle.x, muzzle.y, 0)
      tracer(grid, muzzle.x, muzzle.y, Math.round(W * 0.5), fireRow, (t + 1) / 2, blocOf('pax').tracer, 3)
    }
  }

  // The burst: a star shell over the trees, or a volley from the IFV's cannon.
  if (burst !== null) {
    if (shell) {
      if (burst <= 1) flash(grid, shellX, 0, burst, 2)
      if (burst >= 1) stamp(grid, shellX + burst, Math.min(flareRows, Math.floor(burst / 2)), '●', { color: FLASH, bold: true })
    } else {
      const aims = [0.45, 0.62, 0.8].map(a => Math.round(W * a))
      if (burst === 0) flash(grid, muzzle.x, muzzle.y, 0, H >= 3 ? 2 : 1)
      aims.forEach((aim, k) => {
        if (burst <= 1) tracer(grid, muzzle.x, muzzle.y, aim, fireRow, (burst + 1) / 2 - k * 0.1, FLASH, 4)
        else if (burst <= 4) flash(grid, aim, fireRow, burst - 2)
      })
      if (burst <= 1) stamp(grid, muzzle.x + 1, muzzle.y, '✷', { color: FLASH_HOT, bold: true })
    }
  }

  // Flares light the world under them, then shine themselves.
  for (const f of flares) {
    const reach = 13
    for (let y = Math.max(0, f.y - 3); y < H && y <= f.y + 4; y += 1) {
      const row = grid[y] as Cell[]
      for (let x = Math.max(0, f.x - reach); x < W && x <= f.x + reach; x += 1) {
        const d = Math.hypot((x - f.x) / 2.2, y - f.y)
        const a = Math.max(0, 1 - d / 5) ** 2 * 0.4 * Math.min(1, f.power)
        const cell = row[x] as Cell
        if (a > 0.02) {
          const lit: Cell = { ...cell }
          if (cell.bg !== undefined) lit.bg = mix(cell.bg, FLARE_LIGHT, a)
          if (cell.color !== undefined) lit.color = mix(cell.color, '#fff4d0', a)
          row[x] = lit
        }
      }
    }
    if (f.y < H) {
      stamp(grid, f.x, f.y, f.power > 0.5 ? '●' : '•', { color: FLASH, bold: true })
      if (f.y >= 1) stamp(grid, f.x - 1, f.y - 1, '·', { color: '#8f9188' })
    }
  }

  // The goggle view: a lens that slowly scans the treeline and turns all it sees green.
  const hw = Math.max(5, Math.round(W * 0.1))
  const lx = Math.round(W * 0.5 + (W * 0.5 - hw - 1) * Math.sin(step * 0.06))
  for (let y = 0; y < H; y += 1) {
    const row = grid[y] as Cell[]
    for (let x = Math.max(0, lx - hw); x < W && x <= lx + hw; x += 1) {
      const rim = Math.abs(x - lx)
      const edge = rim >= hw ? 0.75 : rim >= hw - 1 ? 0.45 : rim >= hw - 2 ? 0.2 : 0
      const cell = row[x] as Cell
      const next: Cell = { ...cell }
      const full = cell.ch === '█'
      if (cell.bg !== undefined) next.bg = nvg(cell.bg, edge)
      if (cell.color !== undefined) next.color = nvg(cell.color, full ? edge : edge * 0.6)
      if (cell.ch === ' ' && hash(x * 31 + y * 17 + tick * 7) % 29 === 0 && edge < 0.4) {
        next.ch = '·'
        next.color = nvg('#404040', 0)
      }
      row[x] = next
    }
  }

  // IR lasers and the strobe show only inside the goggles.
  const inLens = (x: number): boolean => Math.abs(x - lx) < hw - 1
  if (intensity >= 1 && road > fireRow) {
    const beams = intensity
    for (let k = 0; k < beams; k += 1) {
      const from = Math.round(W * (0.22 + 0.18 * k)) + Math.round(3 * Math.sin(step * 0.4 + k))
      const to = from + 5 + (hash(k * 5 + Math.floor(step / 3)) % 8)
      const steps = Math.max(1, Math.abs(to - from))
      for (let i = 1; i <= steps; i += 1) {
        const x = from + Math.round(((to - from) * i) / steps)
        const y = road - Math.round(((road - fireRow) * i) / steps)
        if (inLens(x) && grid[y]?.[x]?.ch !== '█') stamp(grid, x, y, '╱', { color: IR, dim: true })
      }
    }
  }
  if (strobe !== null && inLens(strobe.x)) stamp(grid, strobe.x, strobe.y, '✶', { color: IR, bold: true })

  // The lens rim.
  if (lx - hw - 1 >= 0) for (let y = 0; y < H; y += 1) stamp(grid, lx - hw - 1, y, '▐', { color: '#000000' })
  if (lx + hw + 1 < W) for (let y = 0; y < H; y += 1) stamp(grid, lx + hw + 1, y, '▌', { color: '#000000' })

  // A lamp in the far casemate only the old guard still lights.
  if (ridge >= 0 && !inLens(Math.round(W * 0.68) + 4) && blink(tick, 8, 2, 6)) {
    stamp(grid, Math.round(W * 0.68) + 4, ridge, '▬', { color: LAMP, dim: true, bg: RIDGE })
  }

  return grid.map((cells, r): BandRow => ({ key: `gw${r}`, cells }))
}
