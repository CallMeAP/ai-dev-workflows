import { fill, hash } from '../cells'
import { flash, mod, rotor, smoke, sprite, stamp, tracer, widthOf } from '../fx'
import type { Grid, Ink } from '../fx'
import { BARREL, blocOf, CONCRETE, dayPart, FLASH, FLASH_HOT, FOAM, LAMP, mix, MUTED, skyOf, STEEL, TUNDRA, WATER } from '../palette'
import type { Bloc, DayPart } from '../palette'
import type { SceneBand } from '../scene'
import type { BandRow } from '../types'

// Helicopter insertion on Cairn Moor below Harrow Dam (map 13.x). A transport
// helicopter comes in from the right, hovers over the smoke marker at the LZ,
// a squad fast-ropes down, and it lifts off to the left; then the next one.
// The dam and its spillway on the left, a birch edge on the right. Calm: a
// quiet run. Busier: door gunner bursts at the birch edge, return fire, an
// attack helicopter escort, and rockets under heavy assault. A finished turn
// fires the door gun, drops flares or fires the escort's rockets.

const MAX_ROWS = 8
const HAZE = '#6a5a4a'
const CLOUD = ['#7d848b', '#666d74'] as const
const MOOR = ['#6b6f55', '#5c6049', '#4E5440'] as const
const BIRCH = ['#9a9a4a', '#7f8a44', '#b0a45a'] as const
const PINE = '#2e4632'
const MARKER = '#c9d16a'
const DOOR = '#1b1c19'

const shade = (color: string, part: DayPart): string =>
  part === 'night' ? mix(color, '#0b0c0e', 0.55) : part === 'dusk' ? mix(color, '#3a2a20', 0.25) : color

// Transport helicopter facing left: nose, cabin with the open door 'd', tail boom with
// the bloc stripe 'm', tail rotor 't'. Skids go under it on their own row.
const BODY = '▟█d██▙▄▄━m━╾t'
const SKIDS = ' ╘════╛'
const DOOR_AT = 2
const BODY_LOW = '▟█d█▙━m╾t'
// Attack helicopter escort facing right, towards the birch edge: boom, stub wing, stepped nose.
const ESCORT = '╼m━▃▅▆◣'
const TAIL = ['┼', '╳'] as const
// Rotor blades in three frames; the thin frame is drawn dashed so it never reads as a tracer.
// Blades a step lighter than the hull steel so they read against the sky.
const BLADE = mix(BARREL, STEEL[5], 0.45)
const BLADES = (color: string): Record<string, Ink> => ({ '━': { color }, '─': { ch: '╌', color }, '╍': { color } })

const EIGHTHS = [' ', '▁', '▂', '▃', '▄', '▅', '▆', '▇'] as const

// Heights in eighths, straight lines between knots.
const facet = (u: number, every: number, lo: number, hi: number, seed: number): number => {
  const k = Math.floor(u / every)
  const a = lo + (hash(k * 31 + seed) % (hi - lo + 1))
  const b = lo + (hash((k + 1) * 31 + seed) % (hi - lo + 1))

  return a + ((b - a) * mod(u, every)) / every
}

// One run: in from the right, hover, out to the left, in this many ticks.
const PERIOD = 56
const HOVER_FROM = 16
const HOVER_TO = 36

export const band: SceneBand = input => {
  const { columns: W, maxRows, tick, phase, intensity, burst, local } = input
  const H = Math.max(1, Math.min(maxRows, MAX_ROWS))
  const part = dayPart(local)
  const night = part === 'night'
  const s = (c: string): string => shade(c, part)

  // Rows from the bottom: the moor, the birch edge, the far ridge, then sky.
  const ground = H - 1
  const mid = H >= 2 ? H - 2 : -1
  const ridge = H >= 3 ? H - 3 : -1
  const skyN = ridge >= 0 ? ridge + 1 : mid >= 0 ? mid + 1 : 0
  const skyAt = (r: number): string => mix(skyOf(part, r, Math.max(1, skyN)), s(HAZE), (intensity * 0.08 * (r + 1)) / Math.max(1, skyN))
  const grid: Grid = Array.from({ length: H }, (_, r) => fill(W, { ch: ' ', bg: r < skyN ? skyAt(r) : s(MOOR[0]) }))

  // Places.
  const damW = W >= 40 ? Math.max(6, Math.round(W * 0.15)) : 0
  const edgeX = Math.round(W * 0.74)
  const lzX = Math.round(W * (W >= 40 ? 0.5 : 0.45))
  const bloc: Bloc = Math.floor(tick / (PERIOD * 2)) % 2 === 0 ? 'pax' : 'gec'
  const enemy: Bloc = bloc === 'pax' ? 'gec' : 'pax'
  const own = blocOf(bloc)

  // Low clouds.
  if (ridge >= 4) {
    for (let x = 0; x < W; x += 1) {
      const u = x + Math.floor(tick / 8)
      const n = Math.sin(u * 0.12) + 0.6 * Math.sin(u * 0.29 + 0.7)
      if (n > 0.3) stamp(grid, x, 0, ' ', { bg: s(CLOUD[intensity >= 2 ? 1 : 0]) })
      else if (n > -0.2) stamp(grid, x, 0, '▀', { color: s(CLOUD[intensity >= 2 ? 1 : 0]) })
    }
  }

  // The far ridge above the moor.
  if (ridge >= 0) {
    for (let x = 0; x < W; x += 1) {
      const level = Math.round(facet(x, 9, 1, 7, 11))
      stamp(grid, x, ridge, EIGHTHS[level] as string, { color: s(mix(TUNDRA[2], skyAt(ridge), 0.3)) })
    }
  }

  // The birch edge and the moor grass on the middle row.
  if (mid >= 0) {
    for (let x = 0; x < W; x += 1) {
      const k = hash(x * 7 + 3) % 10
      if (x >= edgeX) {
        stamp(grid, x, mid, k < 6 ? '♣' : k < 8 ? '▲' : '♠', { color: s(k < 6 ? (BIRCH[k % 3] as string) : PINE), bg: s(MOOR[1]) })
        if (ridge >= 0 && k < 4) stamp(grid, x, ridge, '▖', { color: s(BIRCH[(k + 1) % 3] as string) })
      } else {
        stamp(grid, x, mid, k === 0 ? '"' : k === 1 ? ',' : ' ', { color: s(MOOR[2]), bg: s(MOOR[0]) })
      }
    }
  }

  // The moor: grass, a stone cairn, the tailrace under the dam.
  for (let x = 0; x < W; x += 1) {
    const k = hash(x * 13 + 5) % 9
    stamp(grid, x, ground, k === 0 ? '\'' : k === 1 ? '.' : ' ', { color: s(MOOR[2]), bg: s(MOOR[1]) })
  }
  if (W >= 40) {
    const cairnX = Math.round(W * 0.64)
    stamp(grid, cairnX, ground, '▲', { color: s(CONCRETE[1]) })
  }

  // Harrow Dam on the left: the face, the crest with its lamps, the spillway and tailrace.
  if (damW > 0 && H >= 2) {
    const crest = Math.max(0, ridge - 1)
    for (let r = crest; r <= ground; r += 1) {
      for (let x = 0; x < damW; x += 1) {
        if (r === ground) {
          const wave = mod(x - Math.floor(tick / 2), 4) === 0
          stamp(grid, x, r, wave ? '≈' : ' ', { color: s(FOAM), bg: s(WATER[1]), dim: !wave })
        } else if (r === crest && H >= 4) {
          stamp(grid, x, r, x % 4 === 1 ? '╻' : '▁', { color: night && x % 4 === 1 ? LAMP : s(CONCRETE[0]), bg: skyAt(r) })
        } else {
          const spill = x >= damW - 3 && x < damW - 1
          const fall = spill ? ['░', '▒', '▓'][mod(r - tick + x, 3)] as string : x % 5 === 0 ? '▕' : ' '
          stamp(grid, x, r, fall, { color: spill ? s(FOAM) : s(CONCRETE[2]), bg: s(spill ? WATER[0] : CONCRETE[1]) })
        }
      }
    }
    stamp(grid, damW, Math.max(crest, ground - 1), '◣', { color: s(CONCRETE[1]), bg: grid[Math.max(crest, ground - 1)]?.[damW]?.bg ?? s(MOOR[0]) })
    if (night && crest < ground - 1) stamp(grid, Math.floor(damW / 2), crest + 1, '▪', { color: LAMP, bg: s(CONCRETE[1]) })
  }

  // The transport helicopter on its run. Below five rows it stays over the LZ.
  const t = mod(tick, PERIOD)
  const body = H === 1 ? BODY_LOW : BODY
  const bw = widthOf([body])
  const hoverX = lzX - DOOR_AT
  const bodyHover = H >= 5 ? ground - 3 : H === 4 ? 2 : H >= 2 ? 1 : 0
  const fly = H >= 3
  let hx = hoverX
  let hy = bodyHover
  if (fly && t < HOVER_FROM) {
    const k = (HOVER_FROM - t) / HOVER_FROM
    hx = Math.round(hoverX + k * (W - hoverX + 2))
    hy = Math.max(1, Math.round(bodyHover - k * (bodyHover - 1)))
  } else if (fly && t >= HOVER_TO) {
    const k = (t - HOVER_TO) / (PERIOD - HOVER_TO)
    hx = Math.round(hoverX - k * (hoverX + bw + 2))
    hy = Math.max(1, Math.round(bodyHover - k * k * (bodyHover - 1)))
  }
  const hovering = !fly || (t >= HOVER_FROM && t < HOVER_TO)
  const onScreen = hx + bw > 0 && hx < W
  const door = { x: hx + DOOR_AT, y: hy }

  // The smoke marker at the LZ: rising, pushed flat and wide by the downwash.
  {
    const puffs = 5
    for (let k = 0; k < puffs; k += 1) {
      const age = mod(tick + k * 2, puffs * 2)
      const wash = hovering && onScreen && H >= 3
      const side = k % 2 === 0 ? 1 : -1
      const px = lzX + 2 + (wash ? side * Math.round(age * 0.9) : Math.round(age * 0.6))
      const py = wash ? ground - (age > 6 ? 1 : 0) : ground - Math.floor(age * 0.45)
      const glyph = ['▓', '▒', '▒', '░', '░', '·', '·', '·', '˙', '˙'][Math.min(9, age)] as string
      if (py >= 0 && grid[py]?.[px]?.ch !== '█') stamp(grid, px, py, glyph, { color: mix(MARKER, grid[py]?.[px]?.bg ?? MOOR[0], Math.min(0.75, age * 0.08)) })
    }
    stamp(grid, lzX + 2, ground, '▪', { color: MARKER })
  }

  // Aircraft in the sky: gulls when calm, the escort from a firefight on.
  const skyRows = ridge
  if (skyRows >= 2 && intensity === 0) {
    for (let g = 0; g < 2; g += 1) {
      const x = mod(Math.round(W * (0.25 + g * 0.4)) - Math.floor(tick / 3), W)
      stamp(grid, x, g, mod(tick + g, 2) === 0 ? 'ˇ' : '˘', { color: s('#d8d4c8') })
    }
  }
  let escort: { x: number; y: number } | null = null
  if (skyRows >= 3 && intensity >= 2 && W >= 40) {
    const ex = Math.round(W * 0.34 + Math.sin(tick / 8) * W * 0.18)
    const ey = skyRows >= 5 ? 1 : 0
    sprite(grid, ex - 1, ey, [rotor(tick + 1, 9)], BLADES(s(BLADE)))
    sprite(grid, ex, ey + 1, [ESCORT], {
      '◣': { color: s(own.hull[1]) }, '▆': { color: s(own.hull[1]) }, '▅': { color: s(own.hull[1]) }, '▃': { color: s(own.hull[2]) },
      '━': { color: s(own.hull[2]) }, m: { ch: '━', color: own.accent }, '╼': { color: s(own.hull[2]) },
    })
    escort = { x: ex + 7, y: ey + 1 }
  }

  // The transport: rotor, body, skids, the tail rotor turning.
  if (onScreen) {
    if (hy >= 1) {
      sprite(grid, hx + 1, hy - 1, [rotor(tick, 11)], BLADES(s(BLADE)))
      stamp(grid, hx + 4, hy - 1, '┬', { color: s(BLADE) })
    }
    const legend: Record<string, Ink> = {
      '▟': { color: s(own.hull[1]) }, '█': { color: s(own.hull[1]) }, d: hovering && H >= 5 ? { ch: '▌', color: s(own.hull[1]), bg: s(DOOR) } : { ch: '█', color: s(own.hull[1]) },
      '▙': { color: s(own.hull[1]) }, '▄': { color: s(own.hull[2]) }, '━': { color: s(own.hull[2]) }, m: { ch: '━', color: own.accent }, '╾': { color: s(own.hull[2]) },
      t: { ch: TAIL[mod(tick, 2)] as string, color: s(BARREL) },
    }
    sprite(grid, hx, hy, [body], legend)
    if (hy + 1 <= ground && H >= 3) sprite(grid, hx, hy + 1, [SKIDS], { '╘': { color: s(STEEL[4]) }, '═': { color: s(STEEL[4]) }, '╛': { color: s(STEEL[4]) } })
    if (night) {
      stamp(grid, hx + bw - 2, hy, '•', { color: '#ff5a4a' })
      stamp(grid, hx, hy, '▟', { color: s(own.hull[1]), bg: mix(grid[hy]?.[hx]?.bg ?? '#000000', LAMP, 0.25) })
    }
  }

  // Fast-rope: two ropes from the door, a squad sliding down and moving off.
  if (onScreen && hovering && H >= 5) {
    const ropeX = [door.x, door.x + 2]
    for (const rx of ropeX) {
      for (let r = hy + 1; r < ground; r += 1) stamp(grid, rx, r, '│', { color: s('#b8b4a4') })
    }
    const since = t - HOVER_FROM - 2
    for (let k = 0; k < 4; k += 1) {
      const a = since - k * 3
      if (a < 0) continue
      const drop = hy + 1 + a
      const rx = ropeX[k % 2] as number
      if (drop < ground) {
        stamp(grid, rx, drop, '▪', { color: s(MUTED) })
      } else {
        const out = Math.floor((drop - ground) / 2)
        stamp(grid, rx + (k % 2 === 0 ? -1 - out : 1 + out), ground, '▖', { color: s(MUTED) })
      }
    }
    // Downwash rippling the grass.
    for (let d = 3; d <= 7; d += 2) {
      for (const side of [-1, 1]) {
        const x = lzX + 1 + side * (d + mod(tick, 2))
        const cell = grid[ground]?.[x]
        if (cell !== undefined && cell.ch !== '▖') stamp(grid, x, ground, side < 0 ? '‹' : '›', { color: s(MOOR[2]) })
      }
    }
  }

  // The burst after a finished turn: a long door-gun burst, flares, or a rocket pair.
  // Drawn before the steady fire, so it only adds to it.
  if (burst !== null) {
    const kind = mod(phase, 3)
    // From the helicopter while it is in view, else from the squad at the LZ.
    const from = !onScreen ? { x: lzX, y: ground } : H === 1 ? { x: hx + bw, y: hy } : { x: door.x, y: door.y }
    if (kind === 0) {
      if (burst <= 1) flash(grid, from.x, from.y, burst, 1)
      for (let k = 0; k < 3; k += 1) {
        const aim = { x: Math.min(W - 1, Math.max(from.x + 4, edgeX + 2 + k * 3)), y: k === 1 ? ground : mid >= 0 ? mid : ground }
        if (burst <= 2) tracer(grid, from.x + 1, from.y, aim.x, aim.y, Math.min(1, (burst + 1) / 2 - k * 0.2), FLASH, 3)
        if (burst >= 1 && burst <= 3 && k !== 1) flash(grid, aim.x, aim.y, burst - 1, 1)
      }
    } else if (kind === 2) {
      // Two rockets from the escort, or from the transport when there is none.
      const ox = escort?.x ?? from.x
      const oy = escort?.y ?? from.y
      if (burst <= 1) flash(grid, ox + 1, oy, burst, 1)
      for (let k = 0; k < 2; k += 1) {
        const aim = { x: Math.min(W - 1, Math.max(ox + 5, edgeX + 3 + k * 4)), y: mid >= 0 ? mid : ground }
        if (burst <= 1) {
          const p = (burst + 1) / 2.5
          const x = Math.round(ox + 1 + (aim.x - ox - 1) * p)
          const y = Math.round(oy + (aim.y - oy) * p)
          for (let d = 1; d <= 2; d += 1) stamp(grid, x - d, y - (aim.y > oy && d === 2 ? 1 : 0), '·', { color: s('#a8aaa2'), dim: d === 2 })
          stamp(grid, x, y + k, '•', { color: FLASH_HOT, bold: true })
          stamp(grid, x + 1, y + k, '─', { color: FLASH, bold: true })
        } else if (burst <= 4) {
          flash(grid, aim.x, aim.y, burst - 2, H >= 4 ? 2 : 1)
        }
      }
    }
  }

  // Door gunner bursts at the birch edge, from contact on.
  const target = (k: number): { x: number; y: number } => ({
    x: Math.min(W - 1, edgeX + 1 + (hash(k * 7 + Math.floor(tick / 9)) % Math.max(1, W - edgeX - 1))),
    y: mid >= 0 ? mid : ground,
  })
  if (onScreen && intensity >= 1 && hx + bw < W + 2) {
    const every = [0, 10, 7, 5][intensity] as number
    const ft = mod(tick + 3, every)
    if (ft < 2) {
      const aim = target(1)
      if (H === 1) {
        // One row: the left door gun fires ahead, so the burst has the right side.
        flash(grid, hx - 1, hy, ft, 1)
        tracer(grid, hx - 2, hy, 0, hy, (ft + 1) / 2, own.tracer, 3)
      } else {
        flash(grid, door.x, door.y, ft, 1)
        tracer(grid, door.x + 1, door.y, aim.x, aim.y, (ft + 1) / 2, own.tracer, 3)
      }
    }
  }

  // Return fire from the birch edge at the helicopter, from a firefight on.
  if (onScreen && intensity >= 2 && mid >= 0) {
    const shots = intensity === 3 ? 2 : 1
    for (let k = 0; k < shots; k += 1) {
      const ft = mod(tick + k * 4, 8)
      if (ft < 3) {
        const from = target(k + 5)
        tracer(grid, from.x, from.y, door.x + 4, hy, (ft + 1) / 3, blocOf(enemy).tracer, 2)
        if (ft === 0) stamp(grid, from.x, from.y, '✶', { color: FLASH_HOT, bold: true })
      }
    }
  }

  // Rockets from the escort into the birch edge under heavy assault, and smoke there.
  if (escort !== null && intensity === 3 && mid >= 0) {
    const rt = mod(tick + 2, 10)
    const aim = target(9)
    if (rt < 3) {
      const x = Math.round(escort.x + ((aim.x - escort.x) * (rt + 1)) / 3)
      const y = Math.round(escort.y + ((aim.y - escort.y) * (rt + 1)) / 3)
      stamp(grid, x, y, '•', { color: FLASH_HOT, bold: true })
      stamp(grid, x - 1, y - (aim.y > escort.y ? 1 : 0), '·', { color: s('#8f9188') })
    } else if (rt < 6) {
      flash(grid, aim.x, aim.y, rt - 3, H >= 4 ? 2 : 1)
    }
  }
  if (intensity >= 2 && ridge >= 1) {
    for (let k = 0; k < intensity - 1; k += 1) {
      smoke(grid, Math.min(W - 2, edgeX + 3 + k * 6), ridge, tick, { puffs: 3, life: 7, rise: 0.4, drift: -0.5, seed: k * 3 + 1 })
    }
  }

  // Flares go on top of everything else.
  if (burst !== null && mod(phase, 3) === 1) {
    // Popped from the boom, falling and spreading out behind.
    const ox = onScreen ? Math.min(W - 2, hx + (H === 1 ? 5 : 9)) : lzX
    const oy = onScreen ? hy : Math.max(0, ground - 1)
    const lit = (x: number, y: number): boolean => {
      const c = grid[y]?.[x]
      return c !== undefined && (c.bold === true || '─╱╲✶✷✦'.includes(c.ch))
    }
    for (let k = 0; k < 4; k += 1) {
      const side = k % 2 === 0 ? 1 : -1
      const pair = k >> 1
      const drop = pair === 0 ? 0 : oy + 1 <= ground ? 1 : -1
      let fx = ox + side * (1 + burst * (1 + pair))
      const fy = Math.max(0, Math.min(ground, oy + drop + Math.floor((burst * (1 + pair)) / 2)))
      // Step outwards past shots already drawn there, so every flare shows.
      for (let n = 0; n < 3 && lit(fx, fy); n += 1) fx += side
      const cell = grid[fy]?.[fx]
      if (cell !== undefined) stamp(grid, fx, fy, '✦', { color: FLASH, bg: mix(cell.bg ?? '#000000', LAMP, burst <= 2 ? 0.4 : 0.2), bold: true })
      if (burst >= 1) stamp(grid, fx - side, fy - (fy > 0 ? 1 : 0), '·', { color: FLASH_HOT, dim: true })
    }
  }

  return grid.map((cells, r): BandRow => ({ key: `hi${r}`, cells }))
}
