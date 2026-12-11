import { fill, hash, putText } from '../cells'
import { blink, flash, mod, rotor, smoke, sprite, stamp, tracer, widthOf } from '../fx'
import type { Grid, Ink } from '../fx'
import { BARREL, blocOf, CONCRETE, dayPart, FIRE, FLASH, FLASH_HOT, LAMP, mix, skyOf, SMOKE, STEEL, TRACER_GEC, TRACER_PAX, TRACK, WATER } from '../palette'
import type { Bloc, DayPart } from '../palette'
import type { SceneBand } from '../scene'
import type { BandRow } from '../types'

// Tollgate 9 (map layout v5): the customs square on Route 9 in the first snow.
// Left to right: the lake shore and Lynghaug chapel, the PAX sandbags, the canopy
// lanes with the booth and the barrier boom, the GEC sandbag nest, the fuel station
// and the spruce forest. A PAX squad pushes up the barrier lane under GEC tracer fire.
// Calm: a parked utility and a sentry, a lone shot now and then. Busier: the squad
// advances, an IFV follows, smoke, flares, mortar hits and a helicopter.

const MAX_ROWS = 8
const SNOW = ['#e6eaec', '#cbd2d6', '#a7b0b6'] as const
const SPRUCE = ['#2f4a3a', '#25392e', '#1c2b23'] as const
const SANDBAG = ['#9a8a66', '#7d6f52'] as const
const BOOM = '#a8443a'
const FIGURE = '#2b2f29'
const CLOUD = ['#9aa2a8', '#868e95'] as const

// Darker at night and warmer at dusk, so the ground follows the sky.
const shade = (color: string, part: DayPart): string =>
  part === 'night' ? mix(color, '#0b0c0e', 0.6) : part === 'dusk' ? mix(color, '#3a2a20', 0.28) : color

// Fieldguard IFV-3 facing right: tall box hull, turret with the launcher box, skirts.
const IFV = [' ▗▄▆m▆▖━━', '▐hhhhhhh▌'] as const
const IFV_LOW = ['▄▆m▆▄━━'] as const
// Trekker light utility facing right.
const LUV = ['  ▗▄▟w▙▄▖', '▄▀o▀▀▀o▀▀'] as const
const LUV_LOW = ['▗▄▟▙▄▖'] as const
// Riegel BKM-4 facing left: low long hull, pointed nose, small turret.
const RIEGEL = ['━━▗▆m▆▄▄▄▖'] as const
// Sturmfalke TK-7 facing left: body; coaxial rotors drawn above it.
const HELI = '▗▙█w█▛━━━╼'

const ink = (bloc: Bloc, tick: number, part: DayPart): Record<string, Ink> => {
  const { accent, hull } = blocOf(bloc)
  const h = hull.map(c => shade(c, part))
  return {
    '▗': { color: h[0] }, '▆': { color: h[0] }, '▖': { color: h[0] }, '▄': { color: h[1] }, '▟': { color: h[0] }, '▙': { color: h[0] },
    '▀': { color: h[1] }, '▐': { color: h[1] }, '▌': { color: h[1] }, '◢': { color: h[1] }, '━': { color: BARREL },
    m: { ch: '▆', color: accent }, w: { ch: '▀', color: accent },
    o: { ch: '●', color: TRACK },
    h: { ch: '▀', color: h[1], bg: tick % 2 === 0 ? TRACK : '#3a3b36' },
  }
}

export const band: SceneBand = input => {
  const { columns: W, maxRows, tick, step, phase, intensity, burst, local } = input
  const H = Math.max(1, Math.min(maxRows, MAX_ROWS))
  const part = dayPart(local)
  const dark = part !== 'day'
  const s = (c: string): string => shade(c, part)

  // Rows from the bottom: the barrier lane, the square, the horizon, then sky.
  const road = H - 1
  const square = H >= 2 ? H - 2 : -1
  const horizon = H >= 3 ? H - 3 : -1
  const above = horizon + 1
  const line = square >= 0 ? square : road
  const grid: Grid = []

  // Overcast snow sky, paler low down; smoke haze grows with the fight.
  for (let r = 0; r < above; r += 1) {
    const base = mix(skyOf(part, r, above), s('#8e979d'), 0.25 * ((r + 1) / above))
    grid.push(fill(W, { ch: ' ', bg: mix(base, s('#5d5a52'), (intensity * 0.07 * (r + 1)) / above) }))
  }

  // Places, as columns.
  const lakeEnd = Math.max(2, Math.round(W * 0.1))
  const paxX = Math.round(W * (W < 40 ? 0.22 : 0.3))
  const canopyA = Math.round(W * 0.42)
  const canopyB = Math.round(W * 0.64)
  const boomX = Math.round(W * 0.54)
  const nestX = Math.round(W * 0.74)
  const fuelX = Math.round(W * 0.87)
  const jerseyX = Math.round(W * 0.66)

  // The square: fresh snow, the frozen lake edge on the left.
  if (square >= 0) {
    const snow = s(SNOW[0])
    const cells = fill(W, { ch: ' ', bg: snow })
    for (let x = 0; x < W; x += 1) {
      if (x < lakeEnd) {
        cells[x] = { ch: mod(x + step, 6) === 0 ? '▁' : ' ', color: s(SNOW[1]), bg: s(WATER[2]), dim: true }
      } else if (hash(x * 11 + 3) % 8 === 0) {
        cells[x] = { ch: '·', color: s(SNOW[2]), bg: snow }
      }
    }
    grid.push(cells)
  }

  // The barrier lane: packed snow with tyre ruts.
  {
    const packed = s(SNOW[1])
    const cells = fill(W, { ch: ' ', bg: packed })
    for (let x = 0; x < W; x += 1) {
      if (hash(x * 5 + 9) % 4 === 0) {
        cells[x] = { ch: '▁', color: s(SNOW[2]), bg: packed }
      }
    }
    grid.push(cells)
  }

  // Low cloud along the top when the band is tall.
  if (horizon >= 3) {
    for (let x = 0; x < W; x += 1) {
      const u = x + Math.floor(step / 3)
      const n = Math.sin(u * 0.11) + 0.7 * Math.sin(u * 0.27 + 1.3)
      if (n > 0.2) stamp(grid, x, 0, ' ', { bg: s(CLOUD[0]) })
      else if (n > -0.25) stamp(grid, x, 0, '▀', { color: s(CLOUD[0]) })
      if (horizon >= 5 && n > 1.1) stamp(grid, x, 1, '▔', { color: s(CLOUD[1]) })
    }
  }

  // The horizon: distant snow fields, the border ridge, spruce forest thick on the right.
  if (horizon >= 0) {
    const far = s(mix(SNOW[2], '#7d868c', 0.4))
    for (let x = 0; x < W; x += 1) {
      stamp(grid, x, horizon, ' ', { bg: x < lakeEnd + 2 ? s(WATER[3]) : far })
    }
    // The border ridge behind: a smooth hill line in eighths of a cell, up to two rows.
    if (horizon >= 1) {
      const BLOCKS = ' ▁▂▃▄▅▆▇█'
      const hill = s(mix(SNOW[2], '#6f7a84', 0.45))
      for (let x = 0; x < W; x += 1) {
        const u = x * 0.09
        const level = Math.max(0, Math.round(5 + 4 * Math.sin(u + 0.6) + 2.5 * Math.sin(u * 2.3 + 1.7)))
        const low = Math.min(8, level)
        if (low > 0) stamp(grid, x, horizon - 1, BLOCKS[low] as string, { color: hill })
        if (horizon >= 2 && level > 8) stamp(grid, x, horizon - 2, BLOCKS[Math.min(8, level - 8)] as string, { color: hill })
      }
    }
    // Spruce: sparse by the lake, thick past the canopy; tall ones poke into the row above.
    for (let x = lakeEnd + 2; x < W; x += 1) {
      const inCanopy = x >= canopyA - 2 && x <= canopyB + 2
      const thick = x > canopyB ? 1 : x > paxX ? 3 : 2
      if (!inCanopy && hash(x * 29 + 1) % (thick + 1) === 0) {
        const c = s(SPRUCE[hash(x) % 3] as string)
        stamp(grid, x, horizon, '▲', { color: c })
        if (horizon >= 1 && hash(x * 3 + 7) % 2 === 0) stamp(grid, x, horizon - 1, hash(x * 5) % 3 === 0 ? '▲' : '▴', { color: c })
      }
    }
  }

  // Lynghaug chapel on the slope: white walls, dark roof, a thin spire.
  if (horizon >= 0 && W >= 40) {
    const cx = Math.round(W * 0.19)
    sprite(grid, cx, horizon, ['▐█▌'], { '▐': { color: s(CONCRETE[0]) }, '█': { color: s(CONCRETE[0]) }, '▌': { color: s(CONCRETE[0]) } })
    stamp(grid, cx + 1, horizon, '▪', { color: dark ? LAMP : s('#4a4f52'), bg: s(CONCRETE[0]) })
    if (horizon >= 1) {
      sprite(grid, cx, horizon - 1, ['◢█◣'], { '◢': { color: s('#3a3d3b') }, '█': { color: s('#3a3d3b') }, '◣': { color: s('#3a3d3b') } })
      if (horizon >= 2) stamp(grid, cx + 1, horizon - 2, '╻', { color: s('#3a3d3b') })
    }
  }

  // The customs canopy over the lanes: a roof with the sign, pillars and a booth.
  if (square >= 0) {
    if (horizon >= 0) {
      const roof = s(CONCRETE[1])
      for (let x = canopyA; x <= canopyB; x += 1) stamp(grid, x, horizon, ' ', { bg: roof })
      const span = canopyB - canopyA + 1
      const sign = span >= 14 ? 'TOLLGATE 9' : span >= 4 ? 'T9' : ''
      const signX = canopyA + Math.floor((span - sign.length) / 2)
      putText(grid[horizon] ?? [], signX, sign, { color: dark ? mix(LAMP, '#ffffff', 0.3) : s('#2b2d29'), bg: roof })
      if (horizon >= 1) for (let x = canopyA; x <= canopyB; x += 1) stamp(grid, x, horizon - 1, '▁', { color: s(SNOW[0]) })
      // Roof lights at dusk and night.
      if (dark) {
        for (const x of [canopyA, canopyB]) stamp(grid, x, horizon, '▾', { color: LAMP, bg: roof })
      }
    }
    for (let x = canopyA; x <= canopyB; x += Math.max(3, Math.round((canopyB - canopyA) / 4))) {
      stamp(grid, x, square, '┃', { color: s(CONCRETE[2]) })
    }
    const boothX = boomX + 1
    sprite(grid, boothX, square, ['▐w▌'], { '▐': { color: s(CONCRETE[2]) }, '▌': { color: s(CONCRETE[2]) }, w: { ch: '▪', color: dark ? LAMP : s('#4a5458'), bg: s(CONCRETE[2]) } })
  }

  // The fuel station by the forest: pumps under a small roof.
  if (W >= 40) {
    stamp(grid, fuelX, line, '▮', { color: s(STEEL[4]) })
    stamp(grid, fuelX + 3, line, '▮', { color: s(STEEL[4]) })
    if (horizon >= 0 && line === square) {
      for (let x = fuelX - 1; x <= fuelX + 4; x += 1) stamp(grid, x, horizon, '▀', { color: dark ? mix(LAMP, '#000000', 0.25) : s(STEEL[4]) })
    }
  }

  // The barrier: a post and the striped boom across the lane.
  stamp(grid, boomX, road, '▐', { color: s(STEEL[4]) })
  for (let k = 1; k <= Math.max(3, Math.round(W * 0.05)); k += 1) {
    stamp(grid, boomX - k, road, '▬', { color: k % 2 === 0 ? s(BOOM) : s(SNOW[0]) })
  }

  // Cover: PAX sandbags, GEC sandbag nest with its gun, jersey barriers on the lane.
  const bags = (x: number, y: number): void =>
    sprite(grid, x, y, ['▗▆▆▖'], { '▗': { color: s(SANDBAG[1]) }, '▆': { color: s(SANDBAG[0]) }, '▖': { color: s(SANDBAG[1]) } })
  bags(paxX, line)
  bags(nestX, line)
  stamp(grid, nestX - 1, line, '╾', { color: BARREL })
  if (horizon >= 0) stamp(grid, nestX + 1, horizon, '▂', { color: FIGURE })
  if (W >= 40) {
    stamp(grid, jerseyX, road, '▆', { color: s(CONCRETE[2]) })
    stamp(grid, jerseyX + 1, road, '▆', { color: s(CONCRETE[1]) })
  }

  // Snow falls on everything above the lane, drifting left; smoke dims it a little.
  const snowRows = above + (square >= 0 ? 1 : 0)
  if (snowRows > 0) {
    const flakes = Math.round((W * snowRows) / 11)
    for (let f = 0; f < flakes; f += 1) {
      const fall = Math.floor((tick + (hash(f * 3) % 30)) / 2)
      const y = mod(fall + (hash(f * 7 + 1) % snowRows), snowRows)
      const x = mod((hash(f * 13 + 5) % W) - Math.floor((tick + f) / 5), W)
      if (grid[y]?.[x]?.ch === ' ') stamp(grid, x, y, f % 7 === 0 ? '*' : '·', { color: SNOW[0], dim: f % 3 === 0 })
    }
  }

  // Aircraft in the sky: a Sturmfalke over the forest under heavy assault.
  if (intensity === 3 && horizon >= 2 && W >= 40) {
    const period = W + 24
    const x = W - mod(tick, period) + 2
    const y = Math.max(0, horizon - 2 - (horizon >= 4 ? 1 : 0))
    sprite(grid, x + 1, y, [rotor(tick + 1, 9).replace(/./g, '═')], { '═': { color: BARREL, dim: tick % 2 === 0 } })
    stamp(grid, x + 4, y, '┴', { color: BARREL })
    const { accent, hull } = blocOf('gec')
    sprite(grid, x, y + 1, [HELI], {
      '▗': { color: s(hull[1]) }, '▙': { color: s(hull[1]) }, '█': { color: s(hull[1]) }, '▛': { color: s(hull[1]) },
      w: { ch: '▀', color: accent, bg: s(hull[1]) }, '━': { color: s(hull[2]) }, '╼': { color: s(hull[2]) },
    })
  }

  // Illumination flares hang over the square from a firefight on.
  if (intensity >= 2 && horizon >= 2) {
    const count = intensity === 3 ? 2 : 1
    for (let k = 0; k < count; k += 1) {
      const life = 16
      const t = mod(tick + k * 7, life)
      const cycle = Math.floor((tick + k * 7) / life)
      const fx = Math.round(W * (0.36 + (hash(cycle * 5 + k) % 40) / 100))
      const fy = Math.min(horizon - 1, Math.floor((t * horizon) / life))
      if (t < life - 2) {
        stamp(grid, fx, fy, '✦', { color: FLASH, bold: true, bg: mix(grid[fy]?.[fx]?.bg ?? '#000000', LAMP, dark ? 0.45 : 0.25) })
        if (fy > 0) stamp(grid, fx, fy - 1, '·', { color: SMOKE[4] })
        if (dark) {
          stamp(grid, fx - 1, fy, ' ', { bg: mix(grid[fy]?.[fx - 1]?.bg ?? '#000000', LAMP, 0.18) })
          stamp(grid, fx + 1, fy, ' ', { bg: mix(grid[fy]?.[fx + 1]?.bg ?? '#000000', LAMP, 0.18) })
        }
      }
    }
  }

  // Vehicles: the Trekker parked on calm patrol, the Fieldguard IFV-3 creeping
  // up the lane from contact on, a Riegel by the fuel station under heavy assault.
  const heavy = intensity >= 1
  const shape = H >= 2 ? (heavy ? IFV : LUV) : heavy ? IFV_LOW : LUV_LOW
  const vw = widthOf(shape)
  const stopX = Math.max(1, paxX - vw - 1)
  const P = (stopX + vw) * 3 + 60
  const vx = heavy ? Math.min(stopX, -Math.floor(vw / 2) + Math.floor(mod(tick, P) / 3)) : Math.max(0, stopX - 2)
  const vtop = road - shape.length + 1
  if (!heavy && H >= 2) {
    smoke(grid, vx - 1, road, tick, { puffs: 2, life: 6, rise: 0.2, drift: -0.4, seed: 4 })
  }
  if (heavy && vx < stopX && vx > 0 && H >= 2) {
    smoke(grid, vx - 1, road, tick, { puffs: 2, life: 4, rise: 0, drift: -0.7, seed: 5 })
  }
  sprite(grid, vx, vtop, shape, ink('pax', heavy && vx < stopX ? tick : 0, part))
  const riegel = intensity === 3 && H >= 2 && W >= 60
  const rx = W - widthOf(RIEGEL) - 1
  if (riegel) sprite(grid, rx, road, RIEGEL, ink('gec', 0, part))

  // The PAX squad pushing up the lane: tiny neutral figures in bounds.
  const squad = Math.min(W < 40 ? 2 : 5, [1, 2, 4, 5][intensity] as number)
  const startX = paxX + 4
  const endX = Math.max(startX + 2, boomX - Math.max(3, Math.round(W * 0.05)) - 2)
  const span = Math.max(3, endX - startX)
  const figures: number[] = []
  for (let k = 0; k < squad; k += 1) {
    const fx =
      intensity === 0
        ? Math.max(0, vx + vw + 1 + (mod(Math.floor(tick / 6), 6) < 3 ? mod(Math.floor(tick / 6), 3) : 2 - mod(Math.floor(tick / 6), 3)))
        : startX + mod(Math.floor((tick + (hash(k * 9 + 2) % 40)) / 3) + k * 4, span)
    figures.push(fx)
    stamp(grid, fx, road, intensity > 0 && mod(tick + k, 2) === 0 ? '╽' : '╿', { color: s(FIGURE) })
  }

  // Rifle fire from the squad at the nest; a lone GEC shot when calm.
  const target = { x: nestX, y: line }
  const every = [99, 9, 6, 4][intensity] as number
  if (intensity >= 1) {
    figures.forEach((fx, k) => {
      const t = mod(tick + (hash(k * 5 + 1) % every), every)
      const flight = Math.max(1, Math.ceil((target.x - fx) / 10))
      if (t < flight) tracer(grid, fx + 1, road, target.x - 1, target.y, (t + 1) / flight, TRACER_PAX, 2)
      else if (t === flight) stamp(grid, target.x + (k % 3), target.y, '✷', { color: FLASH_HOT, bold: true })
    })
  } else {
    const t = mod(tick + 5, 20)
    const flight = Math.max(1, Math.ceil((nestX - paxX) / 10))
    if (t < flight) tracer(grid, nestX - 2, line, paxX + 4, line, (t + 1) / flight, TRACER_GEC, 2)
  }

  // GEC machine-gun bursts from the nest at the PAX sandbags, from contact on.
  if (intensity >= 1) {
    const mgEvery = [99, 12, 8, 6][intensity] as number
    const rounds = intensity + 1
    const flight = Math.max(1, Math.ceil((nestX - paxX) / 9))
    for (let k = 0; k < rounds; k += 1) {
      const t = mod(tick - k, mgEvery)
      if (t === 0 && k === 0) flash(grid, nestX - 2, line, 0)
      if (t < flight) tracer(grid, nestX - 2, line, paxX + 4, line - (k % 2 === 1 && line > 0 ? 1 : 0), (t + 1) / flight, TRACER_GEC, 3)
    }
  }

  // The IFV's autocannon once it has stopped, from a firefight on.
  const ifvStopped = heavy && vx === stopX
  if (intensity >= 2 && ifvStopped) {
    const t = mod(tick, 7)
    const muzzle = vx + vw
    const aimX = riegel ? rx : nestX
    const flight = Math.max(1, Math.ceil((aimX - muzzle) / 14))
    if (t === 0) flash(grid, muzzle, vtop, 0)
    if (t < flight) tracer(grid, muzzle, vtop, aimX, riegel ? road : line, (t + 1) / flight, '#fff1c2', 3)
  }

  // A smoke screen drifts across the square in a firefight and heavier.
  if (intensity >= 2 && H >= 2) {
    smoke(grid, paxX + 5, line, tick, { puffs: intensity === 3 ? 6 : 4, life: 10, rise: square >= 0 ? 0.2 : 0, drift: 0.6, seed: 12 })
  }

  // Mortar hits under heavy assault, and a burning car by the fuel station.
  if (intensity === 3) {
    const t = mod(tick, 7)
    const k = Math.floor(tick / 7)
    const mx = Math.round(W * (0.56 + (hash(k * 3 + 1) % 36) / 100))
    if (t < 3) flash(grid, mx, line, t, H >= 3 ? 2 : 1)
    else if (horizon >= 0) smoke(grid, mx, line - 1, tick, { puffs: 2, life: 5, rise: 0.4, drift: 0.2, seed: k })
    if (W >= 40) {
      stamp(grid, fuelX + 1, line, '▄', { color: s('#3a3b36') })
      stamp(grid, fuelX + 2, line, mod(tick, 2) === 0 ? '▴' : '^', { color: mod(tick, 3) === 0 ? FLASH_HOT : FIRE })
      if (horizon >= 0) smoke(grid, fuelX + 2, line - 1, tick, { puffs: 4, life: 9, rise: 0.45, drift: -0.3, seed: 21 })
    }
  }

  // The burst after a finished turn: an AT rocket from the PAX sandbags at the nest,
  // or a long GEC machine-gun volley with a flare popping overhead.
  if (burst !== null) {
    if (phase % 2 === 0) {
      const from = paxX + 4
      const flight = 2
      if (burst === 0) flash(grid, from, line, 0)
      if (burst < flight) {
        const x = Math.round(from + ((nestX - 1 - from) * (burst + 1)) / (flight + 1))
        for (let d = 1; d <= 4; d += 1) if (x - d > from) stamp(grid, x - d, line, '─', { color: SMOKE[4], dim: d > 2 })
        stamp(grid, x, line, '•', { color: FLASH_HOT, bold: true })
        stamp(grid, x + 1, line, '✶', { color: FLASH, bold: true })
      } else if (burst < flight + 3) {
        flash(grid, nestX + 1, line, burst - flight, H >= 3 ? 2 : 1)
      } else if (line > 0) {
        smoke(grid, nestX + 1, line - 1, tick, { puffs: 3, life: 6, rise: 0.5, drift: 0.3, seed: 3 })
      }
    } else {
      if (burst < 3) {
        const flight = Math.max(1, Math.ceil((nestX - paxX) / 12))
        for (let k = 0; k < 4; k += 1) {
          const toY = line === road ? road : k % 2 === 0 ? line : road
          tracer(grid, nestX - 2, line, paxX + 4 + k * 2, toY, Math.min(1, (burst + 1 + k * 0.3) / flight), TRACER_GEC, 3)
        }
        flash(grid, nestX - 2, line, burst)
      }
      if (horizon >= 1 && burst < 5) {
        const fy = Math.min(horizon - 1, burst >> 1)
        const fx = Math.round(W * 0.5)
        stamp(grid, fx, fy, '✦', { color: FLASH, bold: true, bg: mix(grid[fy]?.[fx]?.bg ?? '#000000', LAMP, 0.4) })
      }
    }
  }

  // Night: the sandbag nest's muzzle and the booth are the only warm lights.
  if (part === 'night' && blink(tick, 6, 3, 1) && square >= 0) {
    stamp(grid, boomX + 2, square, '▪', { color: LAMP, bold: true, bg: s(CONCRETE[2]) })
  }

  return grid.map((cells, r): BandRow => ({ key: `t9${r}`, cells }))
}
