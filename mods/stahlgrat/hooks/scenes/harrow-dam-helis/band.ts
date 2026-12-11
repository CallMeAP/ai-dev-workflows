import { fill, hash } from '../cells'
import { blink, flash, mirror, mod, rotor, smoke, sprite, stamp, tracer } from '../fx'
import type { Grid, Ink } from '../fx'
import {
  BARREL, blocOf, CONCRETE, dayPart, FLASH, FLASH_HOT, FOAM, LAMP, mix, skyOf, SMOKE, STEEL, TUNDRA, WATER,
} from '../palette'
import type { Bloc, DayPart } from '../palette'
import type { SceneBand } from '../scene'
import type { BandRow } from '../types'

// Harrow Dam (GDD maps v5): seen from the river below the dam. Left to right:
// the Millrace houses on the north slope, the turbine hall at the foot, the
// concrete face with the intake tower on the crest, the spillway pouring into
// the river, the south abutment with Mast Knoll. A PAX Corvid VK-9 hovers on
// station at the left; a Plover UT-6 runs low along the river and whips up
// spray. Busier: a GEC Sturmfalke TK-7 passes high, cannon fire at the south
// abutment, AA from the crest, a Kranich TRH-8 over the reservoir side, rockets
// and flares. A finished turn fires a rocket pair or a flare fan from the Corvid.

const MAX_ROWS = 8
const ROCK = ['#4f524b', '#45483f', '#5a5c54'] as const
const PINE = '#2f3a2c'
const ROOF = '#7a3b30'
const HAZE = '#6a5a4a'
const CLOUD = '#80878d'
const BEACON = '#ff5a4a'
const GLASS = '#9fb6bd'

// Darker at night and warmer at dusk, so the ground follows the sky.
const shade = (color: string, part: DayPart): string =>
  part === 'night' ? mix(color, '#0b0c0e', 0.55) : part === 'dusk' ? mix(color, '#3a2a20', 0.25) : color

// Helicopters facing right, one body row. 't' is the tail rotor, 'w' the bloc
// stripe, 'o' a cabin window, 'g' the cockpit glass.
const PLOVER = 't━━━▄▟█w█▙g'
const CORVID = 't━━━━▂▄w▆▙g'
const KRANICH = 't━━━▄█o█o█▙g'
const STURMFALKE = '▗━━━━▄▆w▆▙g'

const heliInk = (bloc: Bloc, part: DayPart, tick: number): Record<string, Ink> => {
  const { accent, hull } = blocOf(bloc)
  const h0 = shade(hull[0], part)
  const h1 = shade(hull[1], part)
  const h2 = shade(hull[2], part)

  return {
    t: { ch: tick % 2 === 0 ? '┼' : '╳', color: shade(BARREL, part) },
    '━': { color: h2 },
    '▗': { color: h2 },
    '▂': { color: h1 },
    '▄': { color: h1 },
    '▆': { color: h1 },
    '▟': { color: h1 },
    '▙': { color: h1 },
    '█': { color: h1 },
    w: { ch: '▀', color: accent, bg: h1 },
    o: { ch: '•', color: '#1d2226', bg: h0 },
    g: { ch: '▖', color: shade(GLASS, part) },
  }
}

type Heli = { body: string; x: number; y: number; left: boolean; bloc: Bloc; blades: number; coax?: boolean }

// One helicopter: blades above the body when there is room, a beacon at night.
const drawHeli = (grid: Grid, heli: Heli, tick: number, part: DayPart): void => {
  const { body, x, y, left, bloc, blades } = heli
  const lines = left ? mirror([body]) : [body]
  const n = Array.from(body).length
  const hub = left ? x + n - 1 - Math.round(n * 0.6) : x + Math.round(n * 0.6)
  const blade = shade(BARREL, part)
  const bladeInk = { '━': { color: blade }, '─': { color: blade }, '╍': { color: blade } }

  if (y >= 1) {
    const top = heli.coax === true && y >= 2 ? y - 2 : y - 1
    sprite(grid, hub - Math.floor(blades / 2), top, [rotor(tick, blades)], bladeInk)
    if (top < y - 1) {
      sprite(grid, hub - Math.floor(blades / 2) + 1, y - 1, [rotor(tick + 1, blades - 2)], bladeInk)
    }
    stamp(grid, hub, y - 1, heli.coax === true ? '┿' : '┬', { color: blade })
  }
  const ink = heliInk(bloc, part, tick)
  sprite(grid, x, y, lines, left ? { ...ink, g: { ...ink.g, ch: '▗' } } : ink)
  if (part !== 'day' && blink(tick, 3, x, 1)) {
    stamp(grid, left ? x + n - 1 : x, y, '•', { color: BEACON, bold: true })
  }
}

export const band: SceneBand = input => {
  const { columns: W, maxRows, tick, step, phase, intensity, burst, local } = input
  const H = Math.max(1, Math.min(maxRows, MAX_ROWS))
  const part = dayPart(local)
  const lit = part !== 'day'
  const s = (c: string): string => shade(c, part)

  // Rows from the bottom: the river, up to two rows of dam face, the crest, then sky.
  const water = H >= 3 ? H - 1 : -1
  const faceN = H >= 4 ? Math.min(2, H - 3) : 0
  const crest = H <= 2 ? H - 1 : H - 2 - faceN
  const grid: Grid = []
  const skyAt = (r: number): string => mix(skyOf(part, Math.min(r, Math.max(1, crest) - 1), Math.max(1, crest)), s(HAZE), (intensity * 0.08 * (r + 1)) / Math.max(1, crest))

  for (let r = 0; r < H; r += 1) {
    grid.push(fill(W, { ch: ' ', bg: skyAt(r) }))
  }

  // Places, as columns.
  const dL = Math.max(3, Math.round(W * 0.26))
  const dR = W - Math.max(3, Math.round(W * 0.12))
  const sw = Math.max(2, Math.round(W * 0.05))
  const sx = dL + Math.round((dR - dL) * 0.66)
  const rockAt = (x: number, r: number): string => s(ROCK[hash(Math.floor(x / 3) * 31 + r * 7) % 3] as string)

  // Clouds along the top when the sky has room.
  if (crest >= 3) {
    for (let x = 0; x < W; x += 1) {
      const u = x + Math.floor(step / 3)
      const n = Math.sin(u * 0.11) + 0.7 * Math.sin(u * 0.27 + 1.3)
      if (n > 0.5) stamp(grid, x, 0, ' ', { bg: s(CLOUD) })
      else if (n > 0.1) stamp(grid, x, 0, '▀', { color: s(CLOUD) })
    }
  }

  // The far moor beyond the reservoir, just above the crest.
  if (crest >= 1) {
    for (let x = dL; x < dR; x += 1) {
      const level = hash(Math.floor(x / 5) * 17 + 3) % 3
      stamp(grid, x, crest - 1, ' ▁▂'[level] as string, { color: s(TUNDRA[2]) })
    }
  }

  // The abutments: rock slopes on both sides, pines on them.
  for (let r = 0; r < (water >= 0 ? water : H); r += 1) {
    if (r < crest - 2) continue
    const rise = r >= crest ? 0 : (crest - r) * 4
    const left = dL - rise
    const right = dR + rise
    for (let x = 0; x < W; x += 1) {
      if (x < left - 1 || x > right) {
        stamp(grid, x, r, ' ', { bg: rockAt(x, r) })
        if (hash(x * 5 + r * 11) % 9 === 0) stamp(grid, x, r, '▲', { color: s(PINE) })
      } else if (x === left - 1 && r < crest) {
        stamp(grid, x, r, '◣', { color: rockAt(x, r) })
      } else if (x === right && r < crest) {
        stamp(grid, x, r, '◢', { color: rockAt(x, r) })
      }
    }
  }

  // Millrace: red roofs on the north slope, lit windows after dark.
  if (faceN >= 1 && W >= 40) {
    for (let k = 0; k < 4; k += 1) {
      const x = 1 + k * 4 + (k % 2)
      const r = crest + 1 + ((k + 1) % 2) * (faceN - 1)
      if (x + 2 < dL - 1) {
        stamp(grid, x, r - 1, '▄', { color: s(ROOF) })
        stamp(grid, x + 1, r - 1, '▄', { color: s(ROOF) })
        stamp(grid, x, r, lit ? '▪' : ' ', { color: LAMP, bg: s('#8a8478') })
        stamp(grid, x + 1, r, ' ', { bg: s('#8a8478') })
      }
    }
  }

  // Mast Knoll: the relay mast on the south abutment, its lamp blinking.
  if (crest >= 2) {
    const mx = W - 2
    stamp(grid, mx, crest - 1, '╽', { color: s(STEEL[4]) })
    stamp(grid, mx, crest - 2, blink(tick, 4, 5, 2) ? '•' : '·', { color: BEACON, bold: lit })
  }

  // The dam face: concrete with lift joints and wet streaks; the turbine hall at its foot.
  for (let k = 0; k < faceN; k += 1) {
    const r = crest + 1 + k
    const base = s(mix(CONCRETE[1], CONCRETE[2], 0.25 + k * 0.3))
    for (let x = dL; x < dR; x += 1) {
      const joint = mod(x - dL, 7) === 3
      const wet = hash(x * 13 + r) % 9 === 0
      stamp(grid, x, r, joint ? '│' : wet ? '╎' : ' ', { color: s(CONCRETE[2]), bg: base, dim: joint })
    }
  }
  if (faceN > 0 && W >= 40) {
    const r = crest + faceN
    const hx = dL + 1
    const hw = Math.min(8, Math.round(W * 0.07))
    for (let x = hx; x < hx + hw; x += 1) {
      stamp(grid, x, r, mod(x - hx, 2) === 1 ? '▪' : ' ', { color: lit ? LAMP : s('#3a3d3b'), bg: s('#6b675e') })
    }
    if (faceN > 1) {
      for (let x = hx; x < hx + hw; x += 1) stamp(grid, x, r - 1, '▄', { color: s('#6b675e') })
    }
  }

  // The crest: road, bollards, the intake tower, lamps and the spillway gates.
  {
    const road = s(CONCRETE[0])
    for (let x = dL - 1; x <= dR; x += 1) {
      stamp(grid, x, crest, mod(x, 5) === 0 ? '▪' : '▁', { color: s(mod(x, 5) === 0 ? '#d9d6cc' : CONCRETE[1]), bg: road })
    }
    if (crest >= 1) {
      for (let x = dL; x < dR; x += 9) {
        stamp(grid, x + 2, crest - 1, '╻', { color: lit ? LAMP : s(STEEL[4]), bold: lit })
      }
      const tx = dL + Math.max(2, Math.round((dR - dL) * 0.22))
      const tall = Math.min(crest, 2)
      for (let k = 1; k <= tall; k += 1) {
        stamp(grid, tx, crest - k, '█', { color: s(CONCRETE[2]) })
        stamp(grid, tx + 1, crest - k, k === tall ? '▀' : '█', { color: s(CONCRETE[2]) })
      }
      stamp(grid, tx, crest - tall, '▄', { color: s(STEEL[3]), bg: skyAt(crest - tall) })
    }
    // Spillway gates: piers and the water going over.
    stamp(grid, sx - 1, crest, '█', { color: s(CONCRETE[2]) })
    stamp(grid, sx + sw, crest, '█', { color: s(CONCRETE[2]) })
    for (let x = sx; x < sx + sw; x += 1) {
      stamp(grid, x, crest, mod(x + tick, 3) === 0 ? '≈' : '~', { color: s(FOAM), bg: s(WATER[0]) })
    }
  }

  // The spillway chute: white water racing down the face.
  for (let k = 0; k < faceN; k += 1) {
    const r = crest + 1 + k
    for (let x = sx; x < sx + sw; x += 1) {
      const f = mod(r * 2 - tick + x, 4)
      stamp(grid, x, r, ['░', '▒', '▓', '▒'][f] as string, { color: s(FOAM), bg: s(WATER[0]) })
    }
  }

  // The river: ripples flowing right, the plunge pool boiling under the spillway,
  // lamp light on the water after dark.
  if (water >= 0) {
    const river = s(WATER[1])
    for (let x = 0; x < W; x += 1) {
      const ripple = mod(x - Math.floor(tick / 2), 6) === 0
      stamp(grid, x, water, ripple ? '~' : ' ', { color: s(FOAM), bg: river, dim: true })
    }
    for (let x = sx - 2; x < sx + sw + 2; x += 1) {
      const f = hash(x * 7 + tick * 3) % 4
      stamp(grid, x, water, ['░', '▒', '░', '˙'][f] as string, { color: s(FOAM), bg: s(WATER[0]) })
    }
    if (lit) {
      for (let x = dL; x < dR; x += 9) {
        if (mod(tick + x, 3) !== 0) stamp(grid, x + 2, water, '¦', { color: LAMP, dim: true })
      }
    }
  }

  // Smoke and hits on the south abutment once the fight is on.
  const gecX = Math.min(W - 3, dR + 2)
  if (intensity >= 2 && crest >= 1) {
    smoke(grid, gecX, crest - 1, tick, { puffs: 2 + intensity, life: 9, rise: 0.4, drift: -0.3, seed: 41 })
  }

  // The Corvid on station at the left, rocking gently.
  const sky = crest >= 1 ? crest : 0
  const cy = H >= 3 ? Math.max(1, crest - 1) : 0
  const cx = Math.round(W * 0.07) + Math.round(Math.sin(step * 0.9))
  const corvidLen = Array.from(CORVID).length
  const nose = { x: cx + corvidLen, y: cy }

  // The Sturmfalke passes high, right to left, from contact on; flares under heavy assault.
  if (intensity >= 1 && sky >= 3 && W >= 40) {
    const n = Array.from(STURMFALKE).length
    const period = W + 30
    const x = W - mod(tick + 17, period) + 4
    drawHeli(grid, { body: STURMFALKE, x, y: 2, left: true, bloc: 'gec', blades: 9, coax: true }, tick, part)
    if (intensity >= 3) {
      for (let k = 0; k < 3; k += 1) {
        const age = mod(tick + k * 2, 6)
        const fx = x + n + age
        const fy = 2 + Math.floor(age / 2)
        if (fy < crest) stamp(grid, fx, fy, age < 3 ? '•' : '·', { color: age < 3 ? FLASH : FLASH_HOT, bold: age < 3 })
      }
    }
  }

  // The Kranich over the reservoir side from a firefight on.
  if (intensity >= 2 && W >= 60 && H >= 3) {
    const n = Array.from(KRANICH).length
    const kx = dR - n + 3 + Math.round(Math.sin(step * 0.7 + 1))
    const ky = cy
    drawHeli(grid, { body: KRANICH, x: kx, y: ky, left: true, bloc: 'gec', blades: 11 }, tick, part)
  }

  // The Plover: low along the river, dipping to the water mid-way, spray under it.
  if (H >= 3 && W >= 40) {
    const n = Array.from(PLOVER).length
    const period = W + n + 16
    const t = mod(tick + 5, period)
    const x = t - n - 2
    const p = (t + 0.5) / period
    const high = 1
    const low = water - 1
    const y = Math.round(high + (low - high) * Math.sin(Math.PI * p) ** 2)
    if (y === low) {
      for (let dx = -3; dx < n + 4; dx += 1) {
        const h = hash(dx * 7 + tick * 13)
        if (h % 3 === 0) stamp(grid, x + dx, water, ['˙', '·', '∙', '°'][h % 4] as string, { color: FOAM, bold: dx > 2 && dx < n - 2 })
      }
      if (faceN > 0) {
        for (let dx = -1; dx < n + 2; dx += 3) stamp(grid, x + dx + (tick % 3), y - 1 >= 0 && y - 1 > crest ? y - 1 : y, '░', { color: s(FOAM), dim: true })
      }
    }
    drawHeli(grid, { body: PLOVER, x, y, left: false, bloc: 'pax', blades: 9 }, tick, part)
    // The door gunner fires down at the south bank in a firefight.
    if (intensity >= 2 && mod(tick, 7) < 2 && x > 0 && x + n < W) {
      tracer(grid, x + 6, y + 1, x + 14, water >= 0 ? water : y + 2, (mod(tick, 7) + 1) / 2, blocOf('pax').tracer, 2)
    }
  }

  drawHeli(grid, { body: CORVID, x: cx, y: cy, left: false, bloc: 'pax', blades: 9 }, tick, part)

  // Cannon fire from the Corvid at the south abutment, from contact on.
  const targetAt = (k: number): { x: number; y: number } => ({ x: Math.min(W - 2, dR - 1 - (hash(k * 19 + 2) % Math.max(2, Math.round(W * 0.08)))), y: crest })
  if (intensity >= 1) {
    const every = [0, 14, 9, 6][intensity] as number
    const t = mod(tick + 3, every)
    const target = targetAt(Math.floor((tick + 3) / every))
    const flight = Math.max(1, Math.ceil((target.x - nose.x) / 14))
    if (t === 0) flash(grid, nose.x, nose.y, 0)
    if (t < flight) tracer(grid, nose.x, nose.y, target.x, target.y, (t + 1) / flight, blocOf('pax').tracer, 3)
    else if (t < flight + 2) flash(grid, target.x, target.y, t - flight)
  }

  // AA from the crest at the PAX helicopters in a firefight and heavier.
  if (intensity >= 2 && sky >= 1) {
    const guns = intensity === 3 ? 2 : 1
    for (let g = 0; g < guns; g += 1) {
      const every = 7 + g * 2
      const t = mod(tick + g * 4, every)
      const ax = dR - 1 - g * 3
      const tx = Math.min(W - 1, nose.x + 3 + (hash(Math.floor(tick / every) * 7 + g) % 10))
      const ty = Math.max(0, cy - 1 - (g % 2))
      if (t < 3) tracer(grid, ax, crest, tx, ty, (t + 1) / 3, blocOf('gec').tracer, 2)
      else if (t < 5) stamp(grid, tx, ty, t === 3 ? '✶' : '·', { color: FLASH_HOT, bold: t === 3 })
    }
  }

  // Rockets from the Corvid under heavy assault.
  if (intensity >= 3) {
    const t = mod(tick + 6, 12)
    const aim = targetAt(77)
    if (t < 3) {
      const x = Math.round(nose.x + ((aim.x - nose.x) * (t + 1)) / 3)
      const y = Math.round(nose.y + ((aim.y - nose.y) * (t + 1)) / 3)
      tracer(grid, nose.x, nose.y, x, y, 1, SMOKE[4], 4)
      stamp(grid, x, y, '•', { color: FLASH_HOT, bold: true })
    } else if (t < 6) {
      flash(grid, aim.x, aim.y, t - 3, H >= 3 ? 2 : 1)
    }
  }

  // The burst: a rocket pair at the far crest, or a fan of flares.
  if (burst !== null) {
    if (phase % 2 === 0) {
      const aim = { x: Math.min(W - 2, sx + sw + 1), y: crest }
      if (burst === 0) flash(grid, nose.x, nose.y, 0, H >= 3 ? 2 : 1)
      if (burst <= 1) {
        for (let k = 0; k < 2; k += 1) {
          const p = (burst + 1) / 2
          const x = Math.round(nose.x + (aim.x - nose.x) * p) - k * 2
          const y = Math.round(nose.y + (aim.y - nose.y) * p)
          tracer(grid, nose.x, nose.y, x, y, 1, SMOKE[4], 3)
          stamp(grid, x, y, '•', { color: FLASH, bold: true })
        }
      } else {
        flash(grid, aim.x, aim.y, burst - 2, H >= 3 ? 2 : 1)
        if (burst >= 4 && crest >= 1) smoke(grid, aim.x, crest - 1, tick, { puffs: 3, life: 6, rise: 0.5, drift: 0.3, seed: 6 })
      }
    } else {
      const tail = cx + 2
      if (burst === 0) flash(grid, tail, cy, 0)
      for (let k = 0; k < 4; k += 1) {
        const dx = (k - 1.5) * (1 + burst)
        const x = Math.round(tail + dx)
        const y = cy + Math.floor((burst * (1 + (k % 2))) / 2)
        if (y < H) {
          stamp(grid, x, y, burst < 3 ? '✶' : '•', { color: burst < 3 ? FLASH : FLASH_HOT, bold: burst < 4 })
          if (burst > 0 && y - 1 >= 0) stamp(grid, x - Math.sign(dx), y - 1, '·', { color: SMOKE[4] })
        }
      }
    }
  }

  return grid.map((cells, r): BandRow => ({ key: `hd${r}`, cells }))
}
