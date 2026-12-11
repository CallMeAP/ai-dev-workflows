import { fill, hash } from '../cells'
import { blink, flash, mirror, mod, rotor, smoke, sprite, stamp, tracer, widthOf } from '../fx'
import type { Grid, Ink } from '../fx'
import { BARREL, blocOf, CONCRETE, dayPart, FLASH, FLASH_HOT, FOAM, LAMP, mix, PAX, SAND, skyOf, SMOKE, STEEL, TRACER_GEC, TRACER_PAX, TRACK, WATER } from '../palette'
import type { DayPart } from '../palette'
import type { SceneBand } from '../scene'
import type { BandRow } from '../types'

// Saltspur Atoll (map layout v5): the north beach under Signal Dune. Left to right:
// open sea with the carrier on the horizon, the surf, the beach, then the dune with
// the casemates and the beacon tower. A Mudlark HL-5 landing hovercraft and a
// Seawall SW-7 amphibious APC come in through the surf. Calm: gulls, waves and the
// hovercraft idling on the sand. Busier: the landing runs, casemate fire, a Skerry
// boat, a Corvid over the water, naval shells on the dune and a jet pass.

const MAX_ROWS = 8
const GRASS = '#5f6b45'
const CLOUD = ['#7d848b', '#666d74'] as const
const BEACON = '#ff5a4a'
const GULL = '#e4e0d4'

const shade = (color: string, part: DayPart): string =>
  part === 'night' ? mix(color, '#0b0c0e', 0.55) : part === 'dusk' ? mix(color, '#3a2a20', 0.25) : color

// Mudlark HL-5 facing right: two ducted fans at the back, open deck, cabin, black skirt.
const HOVER = ['▐◘▌▐◘▌▁▁▁▃▅▖', 'ssssssssssss'] as const
const HOVER_LOW = ['◘◘▂▂▂▃▅▖'] as const
// Seawall SW-7 facing right: tall slab sides, sloped bow plate, turret on the right.
const APC_LOW = ['▗▄▄▄▟w▖'] as const
// Skerry PB-10 facing right: low hull with gun tubs.
const BOAT = '▗▄▟w▄▄▖'
// Corvid VK-9 facing right: tail, stepped canopy, chin gun.
const HELI = '╾━━━▂▄▟w▙╸'
const JET = '◥▂▄▆▇m▶'

const paxInk = (part: DayPart, tick: number): Record<string, Ink> => {
  const { accent, hull } = blocOf('pax')
  const h = hull.map(c => shade(c, part))
  return {
    '▐': { color: h[1] }, '▌': { color: h[1] }, '◘': { color: mod(tick, 2) === 0 ? h[2] : BARREL },
    '▁': { color: h[0] }, '▂': { color: h[0] }, '▃': { color: h[1] }, '▅': { color: h[1] }, '▖': { color: h[2] },
    '▗': { color: h[0] }, '▄': { color: h[1] }, '▟': { color: h[0] }, '◣': { color: h[1] },
    w: { ch: '▆', color: accent },
    s: { ch: '▀', color: h[1], bg: TRACK },
    h: { ch: '▀', color: h[1], bg: mod(tick, 2) === 0 ? TRACK : '#3a3b36' },
  }
}

export const band: SceneBand = input => {
  const { columns: W, maxRows, tick, step, phase, intensity, burst, local } = input
  const H = Math.max(1, Math.min(maxRows, MAX_ROWS))
  const part = dayPart(local)
  const night = part === 'night'
  const s = (c: string): string => shade(c, part)

  // Rows from the bottom: the surf line, the sea and dune foot, the horizon, then sky.
  const surf = H - 1
  const sea = H >= 2 ? H - 2 : -1
  const horizon = H >= 3 ? H - 3 : -1
  const above = horizon + 1
  const grid: Grid = []

  for (let r = 0; r < above; r += 1) {
    grid.push(fill(W, { ch: ' ', bg: mix(skyOf(part, r, above), s('#6a5a4a'), (intensity * 0.08 * (r + 1)) / above) }))
  }

  // Places, as columns: the shoreline slants, further right on the sea row.
  const shoreA = Math.round(W * 0.46)
  const shoreB = Math.round(W * 0.56)
  const duneA = Math.round(W * 0.7)
  const caseX = Math.round(W * 0.8)
  const towerX = Math.round(W * 0.9)

  // The sea row: water with whitecaps, wet sand, the dune slope.
  if (sea >= 0) {
    const cells = fill(W, { ch: ' ', bg: s(SAND[1]) })
    for (let x = 0; x < W; x += 1) {
      if (x < shoreB) {
        const cap = mod(x * 3 + Math.floor(tick / 2), 11) === 0 && hash(x) % 2 === 0
        cells[x] = { ch: cap ? '~' : ' ', color: s(FOAM), bg: s(WATER[1]), dim: !cap }
      } else if (x < shoreB + 2) {
        cells[x] = { ch: mod(tick + x, 4) === 0 ? '░' : ' ', color: s(FOAM), bg: s(SAND[3]) }
      } else if (x >= duneA) {
        cells[x] = { ch: hash(x * 7) % 5 === 0 ? '▴' : ' ', color: s(GRASS), bg: s(SAND[2]) }
      } else if (hash(x * 13 + 2) % 7 === 0) {
        cells[x] = { ch: '·', color: s(SAND[3]), bg: s(SAND[1]) }
      }
    }
    grid.push(cells)
    stamp(grid, duneA - 1, sea, '◢', { color: s(SAND[2]) })
  }

  // The surf row: waves rolling in and breaking, wet sand, dry sand, driftwood.
  {
    const cells = fill(W, { ch: ' ', bg: s(SAND[0]) })
    const shore = H === 1 ? Math.round(W * 0.4) : shoreA
    const front = shore - 4 + mod(tick, 5)
    for (let x = 0; x < W; x += 1) {
      if (x < shore) {
        // Wave crests roll in with gaps, so the row does not look like a fence.
        const crest = hash(mod(Math.floor((x - tick) / 6), 997) + 31) % 4
        const roll = mod(x - tick, 6) === 0 && crest !== 0
        cells[x] = { ch: roll ? (crest === 1 ? '~' : '≈') : ' ', color: s(FOAM), bg: s(WATER[0]), dim: !roll }
      } else if (x < shore + 3) {
        cells[x] = { ch: ' ', bg: s(SAND[2]) }
      } else if (hash(x * 5 + 1) % 9 === 0) {
        cells[x] = { ch: '▁', color: s(SAND[3]), bg: s(SAND[0]) }
      }
    }
    // The breaking wave: a bright front and its wash on the wet sand.
    for (let k = 0; k < 3; k += 1) {
      const x = front + k
      if (x >= 0 && x < W) cells[x] = { ch: k === 0 ? '▒' : '░', color: s(FOAM), bg: x < shore ? s(WATER[0]) : s(SAND[2]) }
    }
    grid.push(cells)
    if (W >= 40) {
      stamp(grid, Math.round(W * 0.62), surf, '▬', { color: s('#6A4E3E') })
      stamp(grid, Math.round(W * 0.63), surf, '▬', { color: s('#5a4232') })
    }
  }

  // Low overcast drifting in from the sea.
  if (horizon >= 3) {
    for (let x = 0; x < W; x += 1) {
      const u = x + Math.floor(step / 2)
      const n = Math.sin(u * 0.12) + 0.6 * Math.sin(u * 0.29 + 0.8)
      if (n > 0.1) stamp(grid, x, 0, ' ', { bg: s(CLOUD[0]) })
      else if (n > -0.3) stamp(grid, x, 0, '▀', { color: s(CLOUD[0]) })
      if (horizon >= 5 && n > 1) stamp(grid, x, 1, '▔', { color: s(CLOUD[1]) })
    }
  }

  // The horizon: open sea and the carrier on the left, Signal Dune on the right.
  if (horizon >= 0) {
    for (let x = 0; x < W; x += 1) {
      if (x < duneA + 2) stamp(grid, x, horizon, mod(x + step, 9) === 0 ? '▁' : '▄', { color: s(WATER[2]) })
      else stamp(grid, x, horizon, hash(x * 3) % 4 === 0 ? '▴' : ' ', { color: s(GRASS), bg: s(SAND[3]) })
    }
    stamp(grid, duneA + 1, horizon, '◢', { color: s(SAND[3]) })
    if (horizon >= 1) {
      for (let x = duneA + 5; x < W; x += 1) stamp(grid, x, horizon - 1, x === duneA + 5 ? '◢' : '▄', { color: s(SAND[3]) })
    }
    if (W >= 60) {
      const hull = s(STEEL[4])
      const lines = horizon >= 1 ? ['       ▗▖   ', ' ▂▃▅▅▅▅██▅▃'] : [' ▂▃▅▅▅▅██▅▃']
      sprite(grid, Math.round(W * 0.06), horizon - lines.length + 1, lines, { '▗': { color: hull }, '▖': { color: hull }, '▂': { color: hull }, '▃': { color: hull }, '▅': { color: hull }, '█': { color: hull } })
    }
    // The beacon tower on Signal Dune with its blinking lamp.
    const top = Math.max(0, horizon - 2)
    stamp(grid, towerX, horizon, '╽', { color: s(STEEL[4]) })
    for (let r = top; r < horizon; r += 1) stamp(grid, towerX, r, '│', { color: s(STEEL[4]) })
    if (horizon >= 1) stamp(grid, towerX, top, blink(tick, 4, 2, 2) ? '•' : '·', { color: BEACON, bold: night })
  }

  // The casemate portal in the dune face, its gun slit dark until it fires.
  const gunRow = sea >= 0 ? sea : surf
  const slitX = caseX + 1
  sprite(grid, caseX - 1, gunRow, ['▐▀▀▀▌'], { '▐': { color: s(CONCRETE[1]) }, '▀': { color: s(CONCRETE[1]), bg: s(CONCRETE[2]) }, '▌': { color: s(CONCRETE[1]) } })
  stamp(grid, slitX, gunRow, '▬', { color: night ? LAMP : '#1d1e1c', bg: s(CONCRETE[2]) })

  // Gulls wheel over the beach; fewer once the shooting starts.
  if (above >= 2) {
    const gulls = Math.min(above, [4, 3, 2, 1][intensity] as number)
    for (let g = 0; g < gulls; g += 1) {
      const x = mod(Math.round(W * (0.2 + g * 0.23)) + Math.round(3 * Math.sin((tick + g * 5) / 4)) - Math.floor(tick / 5), W)
      const y = mod(g * 2 + (Math.floor((tick + g * 3) / 8) % 2), Math.max(1, above - 1))
      stamp(grid, x, y, mod(tick + g, 2) === 0 ? 'ˇ' : '˘', { color: s(GULL) })
    }
  }

  // Aircraft: a Corvid over the water from a firefight on, a jet pass under heavy assault.
  if (intensity >= 2 && horizon >= 2) {
    const { accent, hull } = blocOf('pax')
    const x = Math.round(W * 0.2) + Math.round(4 * Math.sin(tick / 6))
    const y = Math.max(0, horizon - 2 - (horizon >= 4 ? 1 : 0))
    sprite(grid, x + 1, y, [rotor(tick, 9)], { '━': { color: BARREL }, '─': { color: BARREL }, '╍': { color: BARREL } })
    stamp(grid, x + 6, y, '┬', { color: BARREL })
    sprite(grid, x, y + 1, [HELI], {
      '╾': { color: s(hull[2]) }, '━': { color: s(hull[1]) }, '▂': { color: s(hull[1]) }, '▄': { color: s(hull[1]) }, '▟': { color: s(hull[1]) },
      w: { ch: '▀', color: accent, bg: s(hull[1]) }, '▙': { color: s(hull[1]) }, '╸': { color: BARREL },
    })
    // Rockets from its pods at the dune under heavy assault.
    if (intensity === 3) {
      const t = mod(tick, 10)
      if (t < 3) tracer(grid, x + 10, y + 1, caseX, gunRow - 1, (t + 1) / 3, FLASH_HOT, 2)
      else if (t < 6) flash(grid, caseX + 2, Math.max(0, gunRow - 1), t - 3, H >= 4 ? 2 : 1)
    }
  }
  if (intensity === 3 && above >= 1) {
    const t = mod(tick + 17, 36)
    const x = t * 5 - 8
    if (x < W + 8) {
      sprite(grid, x, 0, [JET], { '◥': { color: STEEL[4] }, '▂': { color: STEEL[4] }, '▄': { color: STEEL[5] }, '▆': { color: STEEL[5] }, '▇': { color: STEEL[5] }, m: { ch: '▇', color: PAX }, '▶': { color: STEEL[5] } })
    }
  }

  // The Skerry PB-10 runs along the far water from a firefight on, its bow gun on the dune.
  if (intensity >= 2 && horizon >= 0 && W >= 40) {
    const span = duneA + 6
    const bx = mod(tick, span) - 6
    const { accent, hull } = blocOf('pax')
    for (let d = 1; d <= 4; d += 1) stamp(grid, bx - d, horizon, d % 2 === 0 ? '~' : '˜', { color: s(FOAM), dim: d > 2 })
    sprite(grid, bx, horizon, [BOAT], { '▗': { color: s(hull[0]) }, '▄': { color: s(hull[1]) }, '▟': { color: s(hull[0]) }, w: { ch: '▆', color: accent }, '▖': { color: s(hull[2]) } })
    const t = mod(tick, 6)
    if (t < 2 && bx + 7 < duneA) tracer(grid, bx + 7, horizon, caseX - 1, gunRow, (t + 1) / 2, TRACER_PAX, 3)
  }

  // The landing: the hovercraft runs in, sits on the sand, backs off; the APC swims
  // in behind it and climbs the beach. Calm: the hovercraft idles on the sand.
  const shore = H === 1 ? Math.round(W * 0.4) : shoreA
  const hoverShape = H >= 2 ? HOVER : HOVER_LOW
  const hw = widthOf(hoverShape)
  const beachX = Math.min(duneA - hw - 1, shore + 2)
  const run = beachX + hw
  const P = run * 2 + 40
  const t = mod(tick, P)
  let hx: number
  let outbound = false
  if (intensity === 0) hx = beachX
  else if (t < run) hx = -hw + t
  else if (t < run + 40) hx = beachX
  else {
    hx = beachX - (t - run - 40)
    outbound = true
  }
  const hTop = surf - hoverShape.length + 1
  // The APC swims in on the sea row behind the hovercraft, climbs the sand and waits at the dune foot.
  if (intensity >= 1 && sea >= 0) {
    const aw = widthOf(APC_LOW)
    const stop = duneA - aw - 2
    const ax = Math.min(stop, -aw + Math.floor(mod(tick + 20, P) / 2))
    const inWater = ax + aw <= shoreB
    sprite(grid, ax, sea, APC_LOW, paxInk(part, tick))
    if (inWater) {
      stamp(grid, ax + aw, sea, mod(tick, 2) === 0 ? '˜' : '~', { color: s(FOAM) })
      stamp(grid, ax - 1, sea, '░', { color: s(FOAM) })
    } else if (ax < stop) {
      smoke(grid, ax - 1, sea, tick, { puffs: 2, life: 4, rise: 0, drift: -0.7, seed: 9 })
    }
  }

  const afloat = hx + hw < shore + 2 || outbound
  if (afloat && hx > -hw) {
    for (let d = 1; d <= 3; d += 1) {
      const sx = outbound ? hx + hw - 1 + d : hx - d
      stamp(grid, sx, surf, d === 1 ? '▒' : '░', { color: s(FOAM) })
    }
  } else if (hx === beachX) {
    smoke(grid, hx - 1, surf, tick, { puffs: 2, life: 4, rise: 0, drift: -0.6, seed: 6 })
  }
  sprite(grid, hx, hTop, outbound ? mirror(hoverShape) : hoverShape, paxInk(part, tick))

  // Casemate fire out to sea: a lone shot when calm, longer bursts with the mood.
  {
    const every = [18, 10, 7, 5][intensity] as number
    const rounds = [1, 2, 3, 4][intensity] as number
    for (let k = 0; k < rounds; k += 1) {
      const tt = mod(tick - k, every)
      const toX = Math.max(1, Math.round(W * (0.1 + (hash(Math.floor((tick - k) / every) * 7 + k) % 30) / 100)))
      const toY = k % 2 === 0 ? surf : Math.max(0, gunRow)
      const flight = Math.max(1, Math.ceil((slitX - toX) / 12))
      if (tt === 0 && k === 0) stamp(grid, slitX, gunRow, '✶', { color: FLASH, bold: true, bg: s(CONCRETE[2]) })
      if (tt < flight) tracer(grid, slitX - 1, gunRow, toX, toY, (tt + 1) / flight, TRACER_GEC, 3)
      else if (tt === flight && intensity >= 1) stamp(grid, toX, toY, '˙', { color: FOAM, bold: true })
    }
  }

  // Return fire from the beach from contact on.
  if (intensity >= 1) {
    const every = [99, 8, 6, 4][intensity] as number
    const t2 = mod(tick + 3, every)
    const from = Math.min(W - 1, hx + hw)
    const flight = Math.max(1, Math.ceil((caseX - from) / 10))
    if (t2 < flight && from < caseX - 2) tracer(grid, from, hTop, caseX, gunRow, (t2 + 1) / flight, TRACER_PAX, 2)
    else if (t2 === flight) stamp(grid, caseX + 2, gunRow, '✷', { color: FLASH_HOT, bold: true })
  }

  // Naval shells on the dune under heavy assault, smoke along the waterline from a firefight.
  if (intensity >= 2 && H >= 2) {
    smoke(grid, shore + 4, surf, tick, { puffs: intensity === 3 ? 5 : 3, life: 9, rise: 0.15, drift: 0.6, seed: 14 })
  }
  if (intensity === 3) {
    const tt = mod(tick + 4, 8)
    const k = Math.floor((tick + 4) / 8)
    const x = duneA + 2 + (hash(k * 11) % Math.max(1, W - duneA - 3))
    const y = horizon >= 0 ? horizon : gunRow
    if (tt < 3) flash(grid, x, y, tt, H >= 3 ? 2 : 1)
    else if (y > 0) smoke(grid, x, y - 1, tick, { puffs: 3, life: 6, rise: 0.5, drift: 0.4, seed: k })
  }

  // The burst after a finished turn: the APC's grenade launcher walks hits up the
  // dune, or the hovercraft's bow gun rakes the casemate under a parachute flare.
  if (burst !== null) {
    if (phase % 2 === 0) {
      const from = Math.max(1, Math.min(shore, W - 6))
      if (burst < 2) {
        for (let k = 0; k < 3; k += 1) {
          tracer(grid, from, surf, duneA + 2 + k * 3, gunRow, (burst + 1) / 2, FLASH_HOT, 2)
        }
        flash(grid, from, surf, burst)
      }
      if (burst >= 1 && burst < 5) {
        for (let k = 0; k < 3; k += 1) flash(grid, duneA + 2 + k * 3, gunRow, burst - 1 - (k > 0 ? 1 : 0))
      }
    } else {
      const from = Math.max(1, Math.min(hx + hw, W - 4))
      if (burst < 3) {
        for (let k = 0; k < 3; k += 1) tracer(grid, from, hTop, slitX + k - 1, gunRow, Math.min(1, (burst + 1 + k * 0.4) / 2), '#fff1c2', 3)
        flash(grid, from, hTop, burst)
      }
      if (above >= 2 && burst < 5) {
        const fx = Math.round(W * 0.66)
        const fy = Math.min(above - 1, burst >> 1)
        stamp(grid, fx, fy, '✦', { color: FLASH, bold: true, bg: mix(grid[fy]?.[fx]?.bg ?? '#000000', LAMP, 0.4) })
      }
    }
  }

  return grid.map((cells, r): BandRow => ({ key: `sa${r}`, cells }))
}
