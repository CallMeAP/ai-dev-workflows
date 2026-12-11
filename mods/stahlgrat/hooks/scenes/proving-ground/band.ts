import { fill, hash } from '../cells'
import { blink, flash, mod, rotor, smoke, sprite, stamp, tracer, widthOf } from '../fx'
import type { Grid, Ink } from '../fx'
import {
  BARREL, blocOf, CONCRETE, dayPart, FLASH_HOT, FOAM, GEC, LAMP, mix, MUD, PAX, SAND, skyOf, SMOKE, STEEL, TEXT, TRACK, TUNDRA, WATER,
} from '../palette'
import type { Bloc, DayPart } from '../palette'
import type { SceneBand } from '../scene'
import type { BandRow } from '../types'

// Proving Ground (GDD 13.9): the solo range on the Saltspur Atoll barrier sand.
// Left to right: the lagoon, Range Control in the old fish plant with its chimney,
// the firing line, target lanes, training hulks and the backstop berm. In front, the
// vehicle course with a ford, ramps and a slalom. Calm: one rifle shot now and then
// and a light utility on patrol. Busier: pop-up targets, more lanes, a tank on the
// course, rockets at the hulks, a helicopter through the gates, a jet pass and AA
// drills on a towed banner. A finished turn fires the tank's gun or a range volley.

const MAX_ROWS = 8
const RUST = '#6A4E3E'
const RUST_DARK = '#4A3530'
const BEACON = '#ff5a4a'
const CLOUD = ['#7d848b', '#666d74'] as const
const HAZE = '#6a5a4a'

// Darker at night and warmer at dusk, so the ground follows the sky.
const shade = (color: string, part: DayPart): string =>
  part === 'night' ? mix(color, '#0b0c0e', 0.55) : part === 'dusk' ? mix(color, '#3a2a20', 0.25) : color

// Main battle tank facing right: turret and gun, then hull over tracks.
const TANK = ['   ▗▆m▆▖━━━', ' ▐hhhhhhh▌ '] as const
const TANK_LOW = ['▄▆m▆▄━━'] as const
// Light utility vehicle facing right: cab and roof gun, then body over wheels.
const LUV = ['   ▗▄▟w▙▄▖', ' ▄▀o▀▀▀o▀▀'] as const
const LUV_LOW = ['▗▄▄▟▙▄▖'] as const
// Transport helicopter facing right: rotor row, then tail boom and cabin.
const HELI_BODY = '╾━━━▟█w█▙▖'
// Jet facing right.
const JET = '▁▂▄▆▇m▶'

const tankInk = (bloc: Bloc, tick: number): Record<string, Ink> => {
  const { accent, hull } = blocOf(bloc)

  return {
    '▗': { color: hull[0] },
    '▆': { color: hull[0] },
    '▖': { color: hull[0] },
    '▄': { color: hull[1] },
    m: { ch: '▆', color: accent },
    '━': { color: BARREL },
    '▐': { color: hull[1] },
    '▌': { color: hull[1] },
    // The tracks move: every other link a little lighter, shifting each tick.
    h: { ch: '▀', color: hull[1], bg: tick % 2 === 0 ? TRACK : '#3a3b36' },
  }
}

const luvInk = (bloc: Bloc): Record<string, Ink> => {
  const { accent, hull } = blocOf(bloc)

  return {
    '▗': { color: hull[0] },
    '▄': { color: hull[1] },
    '▟': { color: hull[0] },
    '▙': { color: hull[0] },
    '▖': { color: hull[1] },
    '▀': { color: hull[1] },
    w: { ch: '▀', color: accent },
    o: { ch: '●', color: TRACK },
  }
}

export const band: SceneBand = input => {
  const { columns: W, maxRows, tick, step, phase, intensity, burst, local } = input

  if (W < 24) {
    return null
  }

  const H = Math.min(maxRows, MAX_ROWS)
  const part = dayPart(local)
  const night = part === 'night'
  // Rows from the bottom: the vehicle course, the range, the horizon, then sky.
  const course = H - 1
  const range = H >= 2 ? H - 2 : -1
  const horizon = H >= 3 ? H - 3 : -1
  const above = horizon + 1
  const grid: Grid = []

  // The sky; the busier the range, the more smoke haze low over it.
  const skyAt = (r: number): string => mix(skyOf(part, r, above), shade(HAZE, part), (intensity * 0.09 * (r + 1)) / Math.max(1, above))
  for (let r = 0; r < above; r += 1) {
    grid.push(fill(W, { ch: ' ', bg: skyAt(r) }))
  }

  // Places, as columns.
  const seaEnd = Math.max(3, Math.round(W * 0.16))
  const hubW = Math.max(4, Math.min(10, Math.round(W * 0.1)))
  const hubX = seaEnd + 1
  const fireX = hubX + hubW + 2
  const bermX = W - 3
  const hulkX = W >= 40 ? bermX - 6 : -1
  const lastTarget = (hulkX > 0 ? hulkX : bermX) - 2
  const firstTarget = fireX + 5
  const targetCount = Math.max(1, Math.min(7, Math.floor((lastTarget - firstTarget) / 6) + 1))
  const targets = Array.from({ length: targetCount }, (_, k) =>
    targetCount === 1 ? lastTarget : Math.round(firstTarget + ((lastTarget - firstTarget) * k) / (targetCount - 1)),
  )

  // The range: sand with a little texture; the lagoon on the left.
  if (range >= 0) {
    const sand = shade(SAND[1], part)
    const cells = fill(W, { ch: ' ', bg: sand })

    for (let x = 0; x < W; x += 1) {
      if (x < seaEnd) {
        const wave = mod(x + Math.floor(tick / 2), 7) === 0
        cells[x] = { ch: wave ? '~' : ' ', color: shade(FOAM, part), bg: shade(WATER[0], part), dim: true }
      } else if (hash(x * 13 + 5) % 9 === 0) {
        cells[x] = { ch: '·', color: shade(SAND[3], part), bg: sand }
      }
    }
    grid.push(cells)
  }

  // The vehicle course: packed earth, the ford on the left, ramps and a slalom.
  {
    const earth = shade(MUD[1], part)
    const cells = fill(W, { ch: ' ', bg: earth })
    const fordEnd = H === 1 ? 0 : seaEnd

    for (let x = 0; x < W; x += 1) {
      if (x < fordEnd) {
        const wave = mod(x - Math.floor(tick / 2), 5) === 0
        cells[x] = { ch: wave ? '≈' : ' ', color: shade(FOAM, part), bg: shade(WATER[1], part), dim: !wave }
      } else if (hash(x * 7 + 1) % 6 === 0) {
        cells[x] = { ch: '▁', color: shade(MUD[0], part), bg: earth }
      }
    }
    grid.push(cells)
    if (H >= 2) {
      // Earth ramps and a row of concrete slalom blocks.
      for (const at of [0.34, 0.7]) {
        const x = Math.round(W * at)
        stamp(grid, x, course, '◢', { color: shade(MUD[0], part) })
        stamp(grid, x + 1, course, '█', { color: shade(MUD[0], part) })
        stamp(grid, x + 2, course, '◣', { color: shade(MUD[0], part) })
      }
      for (let k = 0; k < 3; k += 1) {
        stamp(grid, Math.round(W * 0.5) + k * 3, course, '▪', { color: shade(CONCRETE[0], part) })
      }
    }
  }

  // A low overcast bank drifting in from the sea: a top row, and its ragged
  // underside when the band is tall enough.
  const cloudRows = horizon >= 4 ? 2 : horizon >= 2 ? 1 : 0
  for (let x = 0; x < W && cloudRows > 0; x += 1) {
    const u = x + Math.floor(step / 2)
    const n = Math.sin(u * 0.13) + 0.6 * Math.sin(u * 0.31 + 2.1)
    if (n > 0) {
      stamp(grid, x, 0, ' ', { bg: shade(CLOUD[0], part) })
    } else if (n > -0.35) {
      stamp(grid, x, 0, '▀', { color: shade(CLOUD[0], part) })
    }
    if (cloudRows === 2 && n > 0.55) {
      stamp(grid, x, 1, n > 0.95 ? '▀' : '▔', { color: shade(CLOUD[n > 0.95 ? 0 : 1], part) })
    }
  }

  // The far shore: sea on the left, a low ridge of dunes beyond the range.
  if (horizon >= 0) {
    const ridge = (x: number): number => {
      const knot = Math.floor(x / 7)
      const a = hash(knot * 31 + 2) % 4
      const b = hash((knot + 1) * 31 + 2) % 4
      return Math.round(a + ((b - a) * (x % 7)) / 7)
    }
    for (let x = 0; x < W; x += 1) {
      if (x < seaEnd) {
        stamp(grid, x, horizon, '▄', { color: shade(WATER[2], part) })
      } else {
        const level = ridge(x)
        if (level > 0) {
          stamp(grid, x, horizon, ' ▁▂▃'[level] as string, { color: shade(TUNDRA[2], part) })
        }
      }
    }
    // Signal Dune, the one real hill on the atoll.
    if (horizon >= 1 && W >= 40) {
      const duneX = Math.round(W * 0.44)
      const dune = shade(SAND[3], part)
      sprite(grid, duneX, horizon - 1, ['   ▗▄▄▖   ', '▗▄▟████▙▄▖'], { '▗': { color: dune }, '▄': { color: dune }, '▖': { color: dune }, '▟': { color: dune }, '█': { color: dune }, '▙': { color: dune } })
    }
    // The carrier far out at sea, when there is room.
    if (seaEnd >= 12) {
      const hull = shade(STEEL[4], part)
      const lines = horizon >= 1 ? ['      ▗▖  ', ' ▃▅▅▅▅██▅▃'] : [' ▃▅▅▅▅██▅▃']
      sprite(grid, 1, horizon - lines.length + 1, lines, { '▗': { color: hull }, '▖': { color: hull }, '▃': { color: hull }, '▅': { color: hull }, '█': { color: hull } })
    }
    // Landmarks: the water tower and the beacon tower with its blinking lamp.
    const towerX = Math.round(W * 0.62)
    stamp(grid, towerX, horizon, '┃', { color: shade(CONCRETE[2], part) })
    stamp(grid, towerX + 1, horizon, '┃', { color: shade(CONCRETE[2], part) })
    if (horizon >= 1) {
      stamp(grid, towerX, horizon - 1, '▄', { color: shade(CONCRETE[1], part) })
      stamp(grid, towerX + 1, horizon - 1, '▄', { color: shade(CONCRETE[1], part) })
    }
    const beaconX = Math.round(W * 0.84)
    stamp(grid, beaconX, horizon, '╽', { color: shade(STEEL[4], part) })
    if (horizon >= 1) {
      stamp(grid, beaconX, horizon - 1, '│', { color: shade(STEEL[4], part) })
      stamp(grid, beaconX, horizon - 1 - (horizon >= 2 ? 1 : 0), blink(tick, 4, 9, 2) ? '•' : '·', { color: BEACON, bold: night })
    }
  }

  // Range Control: the old fish plant, its chimney and smoke, lit windows at night.
  if (range >= 0) {
    const wall = shade(CONCRETE[2], part)
    for (let x = hubX; x < hubX + hubW; x += 1) {
      const window = (x - hubX) % 3 === 1
      stamp(grid, x, range, window ? '▪' : ' ', { color: night || part === 'dusk' ? LAMP : shade('#3a3d3b', part), bg: wall })
    }
    if (horizon >= 0) {
      for (let x = hubX; x < hubX + hubW; x += 1) {
        stamp(grid, x, horizon, '▄', { color: shade(CONCRETE[1], part) })
      }
      const chimneyX = hubX + 1
      const top = Math.max(0, horizon - 3)
      for (let r = top; r < horizon; r += 1) {
        stamp(grid, chimneyX, r, '▐', { color: shade(RUST, part) })
      }
      if (top > 0) {
        smoke(grid, chimneyX, top - 1, tick, { puffs: 3, life: 9, rise: 0.34, drift: 0.7, seed: 3 })
      }
    }
  }

  // Firing line: a post with a lamp, and the shooter.
  if (range >= 0) {
    stamp(grid, fireX - 2, range, '┃', { color: shade(CONCRETE[0], part) })
    if (horizon >= 0) {
      stamp(grid, fireX - 2, horizon, night ? '●' : '╻', { color: night ? LAMP : shade(CONCRETE[0], part), bold: night })
    }
    stamp(grid, fireX - 1, range, '▟', { color: shade(STEEL[3], part) })
    stamp(grid, fireX, range, '╼', { color: BARREL })
  }

  // Training hulks before the berm, and the berm itself.
  const shotRow = range >= 0 ? range : course
  if (hulkX > 0) {
    sprite(grid, hulkX, shotRow, ['▟██▙'], { '▟': { color: shade(RUST, part) }, '█': { color: shade(RUST_DARK, part) }, '▙': { color: shade(RUST, part) } })
    if (horizon >= 0) {
      sprite(grid, hulkX + 1, horizon, ['▗▄'], { '▗': { color: shade(RUST, part) }, '▄': { color: shade(RUST, part) } })
    }
  }
  if (range >= 0) {
    for (let x = bermX; x < W; x += 1) {
      stamp(grid, x, range, '█', { color: shade(SAND[3], part) })
    }
    if (horizon >= 0) {
      stamp(grid, bermX, horizon, '◢', { color: shade(SAND[3], part) })
      stamp(grid, bermX + 1, horizon, '█', { color: shade(SAND[3], part) })
      stamp(grid, bermX + 2, horizon, '█', { color: shade(SAND[3], part) })
    }
  }

  // Targets: steady when calm, popping up and down from the first mood on.
  const isUp = (k: number): boolean => intensity === 0 || hash(Math.floor((tick + k * 3) / 6) * 31 + k) % 3 !== 0
  targets.forEach((x, k) => {
    stamp(grid, x, shotRow, isUp(k) ? '▮' : '▁', { color: isUp(k) ? (night ? '#fff1c2' : TEXT) : shade(CONCRETE[1], part) })
  })

  // Aircraft: gulls when calm, the banner drone from contact on, a helicopter
  // through the gates in a firefight, a jet pass under heavy assault.
  const sky = horizon
  if (sky >= 1 && intensity <= 1) {
    for (let g = 0; g < 2; g += 1) {
      const x = mod(Math.round(W * (0.3 + g * 0.35)) - Math.floor(tick / 3), W)
      stamp(grid, x, g % sky, mod(tick + g, 2) === 0 ? 'ˇ' : '˘', { color: shade('#d8d4c8', part) })
    }
  }
  let drone: { x: number; y: number } | null = null
  if (sky >= 1 && intensity >= 1 && W >= 40) {
    const span = W + 10
    const x = W - mod(Math.floor(tick / 2), span)
    const y = sky >= 3 ? 1 : 0
    drone = { x, y }
    stamp(grid, x, y, '•', { color: TEXT, bold: true })
    for (let k = 1; k <= 3; k += 1) {
      stamp(grid, x + 1 + k, y, '▱', { color: GEC, dim: k === 3 })
    }
  }
  if (sky >= 2 && intensity >= 2) {
    const bloc: Bloc = Math.floor(tick / (W + 14)) % 2 === 0 ? 'pax' : 'gec'
    const { accent, hull } = blocOf(bloc)
    const x = mod(tick, W + 14) - 12
    const y = Math.max(0, sky - 2 - (sky >= 4 ? 1 : 0))
    const body = HELI_BODY
    const blades = rotor(tick, 9)
    sprite(grid, x + 2, y, [blades], { '━': { color: BARREL }, '─': { color: BARREL }, '╍': { color: BARREL } })
    stamp(grid, x + 6, y, '┬', { color: BARREL })
    sprite(grid, x, y + 1, [body], {
      '╾': { color: hull[2] },
      '━': { color: hull[1] },
      '▟': { color: hull[1] },
      '█': { color: hull[1] },
      w: { ch: '▀', color: accent, bg: hull[1] },
      '▙': { color: hull[1] },
      '▖': { color: hull[2] },
    })
  }
  if (intensity === 3 && above >= 1) {
    const period = 40
    const t = mod(tick + 11, period)
    const x = t * 4 - 8
    if (x < W + 8) {
      sprite(grid, x, 0, [JET], { '▁': { color: STEEL[4], dim: true }, '▂': { color: STEEL[4] }, '▄': { color: STEEL[5] }, '▆': { color: STEEL[5] }, '▇': { color: STEEL[5] }, m: { ch: '▇', color: PAX }, '▶': { color: STEEL[5] } })
    }
  }

  // Vehicles on the course: a light utility on calm patrol, a tank from contact on.
  const heavy = intensity >= 1
  const shape = H >= 2 ? (heavy ? TANK : LUV) : heavy ? TANK_LOW : LUV_LOW
  const vw = widthOf(shape)
  const slow = intensity >= 2 ? 1 : 2
  const period = (W + vw + 4) * slow
  const lap = Math.floor(tick / period)
  const bloc: Bloc = lap % 2 === 0 ? 'pax' : 'gec'
  const vx = Math.floor(mod(tick, period) / slow) - vw
  const top = course - shape.length + 1
  // Dust behind it on land, spray in the ford.
  if (vx > H && H >= 2) {
    if (vx > seaEnd) {
      smoke(grid, vx, course, tick, { puffs: 2, life: 4, rise: 0, drift: -0.8, seed: lap })
    } else {
      stamp(grid, vx, course, '˜', { color: FOAM, bold: true })
    }
  }
  sprite(grid, vx, top, shape, heavy ? tankInk(bloc, tick) : luvInk(bloc))

  // Rifle fire down the lanes: one lane when calm, up to four under heavy assault.
  const lanes = [1, 2, 3, 4][intensity] as number
  const every = [12, 8, 6, 5][intensity] as number
  for (let k = 0; k < lanes; k += 1) {
    const shifted = tick + (hash(k * 17 + 5) % every)
    const t = mod(shifted, every)
    const target = targets[hash(Math.floor(shifted / every) * 13 + k) % targets.length] as number
    const flight = Math.max(1, Math.ceil((target - fireX) / 8))
    const tint = k % 2 === 0 ? blocOf('pax').tracer : blocOf('gec').tracer
    if (t === 0) {
      flash(grid, fireX + 1, shotRow, 0)
    }
    if (t < flight) {
      tracer(grid, fireX + 1, shotRow, target - 1, shotRow, (t + 1) / flight, tint, 3)
    } else if (t === flight) {
      stamp(grid, target, shotRow, '✷', { color: FLASH_HOT, bold: true })
    }
  }

  // Rockets at the hulks in a firefight and heavier.
  if (intensity >= 2 && hulkX > 0) {
    const every2 = intensity === 3 ? 10 : 16
    const t = mod(tick + 3, every2)
    const flight = 5
    if (t < flight) {
      const x = Math.round(fireX + 1 + ((hulkX - fireX - 2) * (t + 1)) / flight)
      for (let d = 1; d <= 3; d += 1) {
        if (x - d > fireX) stamp(grid, x - d, shotRow, '·', { color: SMOKE[4], dim: d === 3 })
      }
      stamp(grid, x, shotRow, '•', { color: FLASH_HOT, bold: true })
    } else if (t < flight + 3) {
      flash(grid, hulkX + 1, shotRow, t - flight, H >= 3 ? 2 : 1)
    } else if (horizon >= 1) {
      smoke(grid, hulkX + 2, shotRow - 1, tick, { puffs: 2, life: 6, rise: 0.4, drift: 0.3, seed: 8 })
    }
  }

  // AA bursts at the banner drone under heavy fire.
  if (drone !== null && intensity >= 2 && range >= 0) {
    const t = mod(tick, 9)
    if (t < 3) {
      tracer(grid, fireX, range - 1, drone.x + 2, drone.y + 1, (t + 1) / 3, blocOf('pax').tracer, 2)
    }
  }

  // The burst after a finished turn: the tank's main gun at the far hulk, or a
  // volley down every lane.
  if (burst !== null) {
    const gun = heavy && phase % 2 === 1 && vx + vw > 0 && vx + vw < W - 2
    if (gun) {
      const muzzle = vx + vw
      const row = top
      const aim = hulkX > 0 ? hulkX + 1 : bermX
      if (burst === 0) {
        flash(grid, muzzle, row, 0)
      }
      if (burst <= 1 && aim > muzzle) {
        tracer(grid, muzzle, row, aim, shotRow, (burst + 1) / 2, '#fff1c2', 4)
      }
      if (burst >= 2 && burst <= 4) {
        flash(grid, aim, shotRow, burst - 2, H >= 3 ? 2 : 1)
      }
      if (burst >= 4 && horizon >= 1) {
        smoke(grid, aim, shotRow - 1, tick, { puffs: 3, life: 6, rise: 0.5, drift: 0.4, seed: 2 })
      }
    } else if (burst < 3) {
      targets.forEach((x, k) => {
        const flight = Math.max(1, Math.ceil((x - fireX) / 10))
        if (burst < flight) {
          tracer(grid, fireX + 1, shotRow, x - 1, shotRow, (burst + 1) / flight, k % 2 === 0 ? PAX : GEC, 2)
        } else {
          stamp(grid, x, shotRow, '✷', { color: FLASH_HOT, bold: true })
        }
      })
      flash(grid, fireX + 1, shotRow, burst)
    }
  }

  return grid.map((cells, r): BandRow => ({ key: `pg${r}`, cells }))
}
