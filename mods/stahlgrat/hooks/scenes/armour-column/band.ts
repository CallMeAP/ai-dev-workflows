import { fill, hash } from '../cells'
import { flash, mirror, mod, rotor, smoke, sprite, stamp, tracer, widthOf } from '../fx'
import type { Grid, Ink } from '../fx'
import {
  BARREL, blocOf, CONCRETE, dayPart, FLASH, FLASH_HOT, LAMP, mix, MUD, SAND, skyOf, STEEL, TEXT, TRACK, TUNDRA,
} from '../palette'
import type { Bloc, DayPart } from '../palette'
import type { SceneBand } from '../scene'
import type { BandRow } from '../types'

// Armour column on the Long fields road in Grenzwald (map 13.x): a tank, an
// IFV and a mobile AA escort roll along the border forest. The camera rides with
// the column, so the land moves past in layers: far ridge, hills, forest and the
// border wall, the verge and the road. Calm: dust and a radar dish turning.
// Busier: a scout drone, distant shots on the hills, an attack helicopter that
// the AA hunts, then a jet pass and smoke on the ridges. A finished turn fires
// the lead tank, an AA volley or a flare.

const MAX_ROWS = 8
const HAZE = '#6a5a4a'
const FOREST = ['#35523a', '#2a4430', '#203626'] as const
const AUTUMN = '#8a7a3a'
const HILL_LIT = '#566049'
const HILL_DARK = '#454e3b'
const ROAD = '#3b3c37'
const CLOUD = ['#7d848b', '#666d74'] as const
const TRACK_LIT = '#45463f'

// Darker at night and warmer at dusk, so the land follows the sky.
const shade = (color: string, part: DayPart): string =>
  part === 'night' ? mix(color, '#0b0c0e', 0.55) : part === 'dusk' ? mix(color, '#3a2a20', 0.25) : color

type Kind = 'tank' | 'ifv' | 'spaa'

// Vehicles facing right, two rows: turret, then hull over tracks ('h').
// Stockade / Bergfried tank: low wide turret and a long gun.
const TANK = ['   ▗▆m▆▆▖━━━', ' ▐hhhhhhhh▌ '] as const
// Fieldguard / Riegel IFV: tall box hull, small turret with the launcher box.
const IFV = [' ▄▄▄▟m▙▄━━', '▐hhhhhhhh▙'] as const
// Picket / Wacht mobile AA: search dish 'd' on the rear, guns 'L' or 'R'.
const SPAA = [' dL▟m▙R ', '▐hhhhhh▌'] as const
// One-row versions.
const LOW: Record<Kind, string> = { tank: '▄▅m▅▄━━', ifv: '▄▄▟m▙▄━', spaa: 'd▟m▙R' }
const SHAPE: Record<Kind, readonly string[]> = { tank: TANK, ifv: IFV, spaa: SPAA }
// Attack helicopter facing right (drawn mirrored, flying left) and a jet facing left.
const HELI = '╾━━▟█m▙▖'
const JET = '◀▆m▅▃▂▁'

const DISH = ['◐', '◓', '◑', '◒'] as const

// Heights in eighths of a cell, straight lines between knots: low-poly facets.
const facet = (u: number, every: number, lo: number, hi: number, seed: number): number => {
  const k = Math.floor(u / every)
  const a = lo + (hash(k * 31 + seed) % (hi - lo + 1))
  const b = lo + (hash((k + 1) * 31 + seed) % (hi - lo + 1))

  return a + ((b - a) * mod(u, every)) / every
}

const EIGHTHS = [' ', '▁', '▂', '▃', '▄', '▅', '▆', '▇', '█'] as const

export const band: SceneBand = input => {
  const { columns: W, maxRows, tick, phase, intensity, burst, local } = input
  const H = Math.max(1, Math.min(maxRows, MAX_ROWS))
  const part = dayPart(local)
  const night = part === 'night'
  const s = (c: string): string => shade(c, part)

  // Rows from the bottom: road, verge, forest, hills, then sky.
  const road = H - 1
  const verge = H >= 2 ? H - 2 : -1
  const forest = H >= 3 ? H - 3 : -1
  const hills = H >= 4 ? H - 4 : -1
  // Rows with sky behind them (the hills and, without hills, the trees stand on sky).
  const skyN = hills >= 0 ? hills + 1 : forest >= 0 ? forest + 1 : 0
  const skyAt = (r: number): string =>
    mix(skyOf(part, r, Math.max(1, skyN)), s(HAZE), (intensity * 0.08 * (r + 1)) / Math.max(1, skyN))

  const grid: Grid = Array.from({ length: H }, (_, r) => fill(W, { ch: ' ', bg: r < skyN ? skyAt(r) : s(ROAD) }))

  // Clouds: a low overcast drifting slowly.
  if (hills >= 3) {
    for (let x = 0; x < W; x += 1) {
      const u = x + Math.floor(tick / 10)
      const n = Math.sin(u * 0.11) + 0.7 * Math.sin(u * 0.27 + 1.3)
      if (n > 0.2) {
        stamp(grid, x, 0, ' ', { bg: s(CLOUD[intensity >= 2 ? 1 : 0]) })
      } else if (n > -0.25) {
        stamp(grid, x, 0, '▀', { color: s(CLOUD[intensity >= 2 ? 1 : 0]) })
      }
    }
  }

  // Far ridge: the slowest layer, pale with distance.
  if (hills >= 2) {
    const r = hills - 1
    for (let x = 0; x < W; x += 1) {
      const level = Math.round(facet(x + Math.floor(tick / 12), 11, 0, 6, 7))
      if (level > 0) {
        stamp(grid, x, r, EIGHTHS[level] as string, { color: mix(skyAt(r), s(TUNDRA[2]), 0.45) })
      }
    }
  }

  // Hills: facets lit on the rising side, darker on the falling side.
  const hillOffset = Math.floor(tick / 6)
  const twoRow = hills >= 1 && H >= 5
  const hillAt = (u: number): number => facet(u, 8, 3, twoRow ? 13 : 8, 3)
  if (hills >= 0) {
    for (let x = 0; x < W; x += 1) {
      const u = x + hillOffset
      const hh = Math.round(hillAt(u))
      const color = s(hillAt(u + 1) >= hillAt(u) ? HILL_LIT : HILL_DARK)
      const low = Math.min(8, hh)
      if (low > 0) {
        stamp(grid, x, hills, EIGHTHS[low] as string, low === 8 ? { color, bg: color } : { color })
      }
      if (twoRow && hh > 8) {
        stamp(grid, x, hills - 1, EIGHTHS[hh - 8] as string, { color })
      }
    }
  }

  // Forest with the border wall and its watchtowers.
  const forestOffset = Math.floor(tick / 2)
  if (forest >= 0) {
    const ground = hills >= 0 ? s(HILL_DARK) : undefined
    for (let x = 0; x < W; x += 1) {
      const u = x + forestOffset
      const k = hash(u * 7 + 3) % 10
      const wall = mod(u, 70)
      if (ground !== undefined) {
        stamp(grid, x, forest, ' ', { bg: ground })
      }
      if (wall >= 22 && wall < 36) {
        stamp(grid, x, forest, wall === 22 || wall === 35 ? '█' : '▄', { color: s(CONCRETE[wall === 22 || wall === 35 ? 2 : 1]) })
        if (wall === 35 && hills >= 0) {
          stamp(grid, x, hills, '▟', { color: s(CONCRETE[2]) })
          if (night && hills >= 1) stamp(grid, x, hills - 1, '•', { color: LAMP })
        }
      } else if (k < 6) {
        stamp(grid, x, forest, '▲', { color: s(FOREST[k % 3] as string) })
        if (hills >= 0 && hash(u * 11 + 1) % 4 === 0) {
          stamp(grid, x, hills, '▴', { color: s(FOREST[(k + 1) % 3] as string) })
        }
      } else if (k < 8) {
        stamp(grid, x, forest, '♣', { color: s(AUTUMN) })
      }
    }
  }

  // The verge: grass, tufts and kilometre posts going past fast.
  if (verge >= 0) {
    const grass = s(TUNDRA[0])
    for (let x = 0; x < W; x += 1) {
      const u = x + tick
      const t = hash(u * 13 + 9) % 9
      stamp(grid, x, verge, mod(u, 26) === 0 ? '╻' : t === 0 ? ',' : t === 1 ? '\'' : ' ', {
        color: mod(u, 26) === 0 ? s(TEXT) : s(TUNDRA[2]),
        bg: grass,
      })
    }
  }

  // The road: gravel going past at full speed.
  for (let x = 0; x < W; x += 1) {
    const u = x + tick
    const g = hash(u * 5 + 1) % 7
    stamp(grid, x, road, g === 0 ? '·' : g === 1 ? '▁' : ' ', { color: s(g === 1 ? STEEL[4] : CONCRETE[2]), bg: s(ROAD) })
  }

  // The column: bloc and order. The SPAA is always the second vehicle.
  const bloc: Bloc = Math.floor(tick / 400) % 2 === 0 ? 'pax' : 'gec'
  const enemy: Bloc = bloc === 'pax' ? 'gec' : 'pax'
  const { accent, hull, tracer: tint } = blocOf(bloc)
  const order: Kind[] = ['tank', 'spaa', 'ifv', 'tank', 'ifv']
  const n = Math.min([2, 3, 4, 5][intensity] as number, Math.max(1, Math.floor((W - 2) / 13)))
  const spacing = Math.floor((W - 4) / n)
  const leadFront = W - 2 - Math.max(4, Math.round(W * 0.1))
  const low = H === 1
  const top = low ? road : verge
  const column = order.slice(0, n).map((kind, k) => {
    const lines = low ? [LOW[kind]] : SHAPE[kind]
    const w = widthOf(lines)
    const wobble = (hash(Math.floor((tick + k * 3) / 6) * 7 + k) % 3) - 1
    const x = leadFront - k * spacing + (k === 0 ? 0 : wobble) - w + 1

    return { kind, lines, w, x }
  })

  // Aircraft: gulls when calm, a scout drone from contact on, an attack
  // helicopter in a firefight, a jet pass under heavy assault.
  const skyRows = hills >= 0 ? hills - (twoRow ? 1 : 0) : 0
  type Target = { x: number; y: number }
  let target: Target | null = null
  if (skyRows >= 1 && intensity === 0) {
    for (let g = 0; g < 3; g += 1) {
      const x = mod(Math.round(W * (0.2 + g * 0.27)) - Math.floor(tick / 2), W)
      stamp(grid, x, g % skyRows, mod(tick + g, 2) === 0 ? 'ˇ' : '˘', { color: s('#d8d4c8') })
    }
  }
  if (skyRows >= 1 && intensity >= 1 && W >= 40) {
    const x = W - mod(Math.floor(tick / 2) + 17, W + 8)
    stamp(grid, x, 0, '•', { color: TEXT, bold: true })
    stamp(grid, x + 1, 0, '╾', { color: s(STEEL[4]) })
    stamp(grid, x + 2, 0, '▪', { color: blocOf(enemy).accent })
    target = { x, y: 0 }
  }
  if (skyRows >= 2 && intensity >= 2) {
    const e = blocOf(enemy)
    const y = skyRows >= 3 ? 1 : 0
    const x = Math.round(W * 0.42 + Math.sin(tick / 9) * W * 0.16)
    const body = mirror([HELI])
    const blades = rotor(tick, 9)
    sprite(grid, x - 1, y, [blades], { '━': { color: s(BARREL) }, '─': { color: s(BARREL) }, '╍': { color: s(BARREL) } })
    stamp(grid, x + 3, y, enemy === 'gec' ? '╪' : '┬', { color: s(BARREL) })
    sprite(grid, x, y + 1, body, {
      '▗': { color: s(e.hull[2]) }, '▟': { color: s(e.hull[1]) }, '█': { color: s(e.hull[1]) }, m: { ch: '▀', color: e.accent, bg: s(e.hull[1]) },
      '▙': { color: s(e.hull[1]) }, '━': { color: s(e.hull[1]) }, '╼': { color: s(e.hull[2]) }, '▖': { color: s(e.hull[2]) },
    })
    if (night) stamp(grid, x, y + 1, '•', { color: '#ff5a4a' })
    target = { x: x + 3, y: y + 1 }
  }
  if (skyRows >= 1 && intensity === 3) {
    const period = 34
    const t = mod(tick + 5, period)
    const x = W + 6 - t * 5
    if (x > -12) {
      const e = blocOf(enemy)
      sprite(grid, x, 0, [JET], { '◀': { color: s(STEEL[5]) }, '▆': { color: s(STEEL[5]) }, m: { ch: '▆', color: e.accent }, '▅': { color: s(STEEL[5]) }, '▃': { color: s(STEEL[4]) }, '▂': { color: s(STEEL[4]) }, '▁': { color: s(STEEL[4]), dim: true } })
      for (let d = 7; d < 16; d += 1) {
        stamp(grid, x + d, 0, d < 11 ? '─' : '╌', { color: s('#c9ccc6'), dim: d >= 11 })
      }
      if (x > 0 && x < W) target = { x: x + 2, y: 0 }
    }
  }

  // Distant fire on the hills: flashes, then smoke rising off the ridges.
  if (hills >= 0) {
    const spots = [0, 1, 2, 4][intensity] as number
    for (let k = 0; k < spots; k += 1) {
      const every = [0, 13, 10, 7][intensity] as number
      const t = mod(tick + (hash(k * 19 + 4) % every), every)
      const x = Math.round(W * (0.08 + ((hash(Math.floor((tick + (hash(k * 19 + 4) % every)) / every) * 17 + k) % 84) / 100)))
      if (t < 2) {
        flash(grid, x, hills, t, 1)
      } else if (intensity >= 2 && hills >= 1) {
        smoke(grid, x, hills - 1, tick, { puffs: 3, life: 7, rise: 0.4, drift: 0.5, seed: k * 5 })
      }
    }
  }

  // Dust behind each vehicle, drawn before the hulls so they stay in front.
  const dustColor = s(mix(SAND[2], MUD[0], 0.4))
  for (const v of column) {
    const puffs = 3 + (intensity >= 2 ? 1 : 0)
    for (let k = 0; k < puffs; k += 1) {
      const age = mod(tick + k * 2 + (hash(v.x) % 2), puffs * 2)
      const px = v.x - 1 - age
      const py = age >= 3 && road >= 1 ? road - 1 : road
      const glyph = ['▓', '▒', '▒', '░', '░', '·', '·', '·'][Math.min(7, age)] as string
      if (px >= 0 && grid[py]?.[px]?.ch !== '█') {
        stamp(grid, px, py, glyph, { color: mix(dustColor, behind0(grid, px, py), Math.min(0.7, age * 0.09)) })
      }
    }
  }

  // The vehicles. Tracks move link by link; the SPAA dish turns and the guns follow the target.
  const spaa = column.find(v => v.kind === 'spaa')
  const aaEvery = [0, 0, 8, 5][intensity] as number
  const aaFire = target !== null && spaa !== undefined && !low && aaEvery > 0 && mod(tick, aaEvery) < 3
  const aimLeft = target !== null && spaa !== undefined && target.x < spaa.x + 3
  for (const v of column) {
    const legend: Record<string, Ink> = {
      '▗': { color: s(hull[0]) }, '▆': { color: s(hull[0]) }, '▅': { color: s(hull[0]) }, '▖': { color: s(hull[0]) },
      '▄': { color: s(hull[1]) }, '▟': { color: s(hull[0]) }, '▙': { color: s(hull[1]) },
      m: { ch: '▆', color: mix(s(hull[0]), accent, 0.6) }, '━': { color: s(BARREL) }, '▐': { color: s(hull[1]) }, '▌': { color: s(hull[1]) },
      h: { ch: '▀', color: s(hull[1]), bg: s(TRACK) },
      d: { ch: DISH[mod(tick, 4)] as string, color: s(STEEL[5]) },
      L: aimLeft ? { ch: '╲', color: s(BARREL), bold: aaFire } : { ch: ' ' },
      R: aimLeft ? { ch: ' ' } : { ch: target !== null || mod(Math.floor(tick / 3), 4) !== 2 ? '╱' : '─', color: s(BARREL), bold: aaFire },
    }
    sprite(grid, v.x, top, v.lines, legend)
    if (!low) {
      Array.from(v.lines[1] as string).forEach((ch, c) => {
        if (ch === 'h' && mod(c + tick, 3) === 0) stamp(grid, v.x + c, road, '▀', { color: s(hull[1]), bg: s(TRACK_LIT) })
      })
    }
    // Headlights at night: a lamp and a soft beam on the road ahead.
    if (night) {
      const front = v.x + v.w
      stamp(grid, front - 1, road, '•', { color: LAMP })
      for (let d = 0; d < 4; d += 1) {
        const cell = grid[road]?.[front + d]
        if (cell !== undefined) stamp(grid, front + d, road, cell.ch, { color: cell.color ?? LAMP, bg: mix(cell.bg ?? s(ROAD), LAMP, 0.28 - d * 0.06) })
      }
    }
  }

  // AA fire at the target, with flak puffs around it.
  if (aaFire && target !== null && spaa !== undefined) {
    const gx = aimLeft ? spaa.x + 2 : spaa.x + 6
    const t = mod(tick, aaEvery)
    tracer(grid, gx, top, target.x, target.y + 1, (t + 1) / 3, tint, 3)
    tracer(grid, gx, top, target.x + 2, target.y + 1, t / 3, tint, 2)
    if (t >= 1) stamp(grid, target.x + ((hash(tick) % 5) - 2), Math.max(0, target.y - 1 + (tick % 2)), '✷', { color: FLASH_HOT, bold: true })
  }

  // The lead tank fires at the hills now and then from contact on.
  const lead = column[0]
  const aimAt = (v: { x: number; w: number }): { x: number; y: number } => ({
    x: Math.min(W - 1, v.x + v.w + Math.max(4, Math.round(W * 0.08))),
    y: hills >= 0 ? hills : forest >= 0 ? forest : road,
  })
  if (lead !== undefined && intensity >= 1 && lead.kind === 'tank') {
    const every = [0, 22, 14, 9][intensity] as number
    const t = mod(tick + 6, every)
    const muzzle = lead.x + lead.w - (low ? 0 : 1)
    const hit = aimAt(lead)
    if (t === 0) flash(grid, muzzle + 1, top, 0)
    if (t <= 1 && hit.x > muzzle) tracer(grid, muzzle, top, hit.x, hit.y, (t + 1) / 2, FLASH, 3)
    if (t >= 2 && t <= 4) flash(grid, hit.x, hit.y, t - 2, H >= 4 ? 2 : 1)
  }

  // The burst after a finished turn: the lead tank's gun, an AA volley, or two flares.
  if (burst !== null) {
    const kind = mod(phase, 3)
    if (kind === 0 && lead !== undefined) {
      const muzzle = lead.x + lead.w - (low ? 0 : 1)
      const hit = aimAt(lead)
      // A farther target than the gun's usual shots, so the two never draw over each other.
      const to = Math.min(W - 2, Math.max(hit.x + Math.max(3, Math.round(W * 0.06)), muzzle + 6))
      if (burst <= 1) {
        tracer(grid, muzzle + 1, top, to, hit.y, (burst + 1) / 2, '#fff1c2', 5)
        flash(grid, muzzle + 1, top, burst, 2)
      }
      if (burst >= 1 && burst <= 3) flash(grid, to, hit.y, burst - 1, H >= 3 ? 2 : 1)
      if (burst >= 3 && hit.y >= 1) smoke(grid, to, hit.y - 1, tick, { puffs: 3, life: 6, rise: 0.5, drift: 0.4, seed: 2 })
    } else if (kind === 1 && lead !== undefined) {
      const gun = spaa ?? lead
      const gx = Math.min(W - 1, gun.kind === 'spaa' && !low ? gun.x + 7 : gun.x + gun.w)
      const tx = Math.min(W - 3, gx + Math.max(3, Math.round(top * 2.5)))
      if (burst <= 1) flash(grid, gx, top, burst, 1)
      if (burst <= 2) {
        for (let k = 0; k < 3; k += 1) tracer(grid, gx, top, tx + k * 2, 0, Math.min(1, (burst + 1) / 2 - k * 0.15), tint, 4)
      }
      if (burst >= 1 && burst <= 3) flash(grid, tx + 2, 0, burst - 1, H >= 4 ? 2 : 1)
    } else if (lead !== undefined) {
      // Two flares shot up from the column, then drifting down, lit.
      const mid = column[Math.floor((column.length - 1) / 2)] ?? lead
      for (let k = 0; k < 2; k += 1) {
        const fx = mid.x + Math.floor(mid.w / 2) + (k === 0 ? burst : 4 + burst * 2)
        const fy = burst === 0 ? Math.max(0, top - 1 - k) : Math.min(top, Math.max(0, burst - 2))
        if (burst <= 1) stamp(grid, fx - 1, Math.min(H - 1, fy + 1), '·', { color: FLASH_HOT })
        const cell = grid[fy]?.[fx]
        if (cell !== undefined) stamp(grid, fx, fy, '✦', { color: FLASH, bg: mix(cell.bg ?? ROAD, LAMP, 0.45), bold: true })
        stamp(grid, fx - 1, fy, '─', { color: FLASH_HOT, bold: true })
        stamp(grid, fx + 1, fy, '─', { color: FLASH_HOT, bold: true })
      }
    }
  }

  // The gun barrel glows hot for the first two ticks of a shot.
  if (burst !== null && burst <= 1 && lead !== undefined && (mod(phase, 3) === 0 || (mod(phase, 3) === 1 && spaa === undefined))) {
    Array.from(lead.lines[0] as string).forEach((ch, c) => {
      const cell = grid[top]?.[lead.x + c]
      if (ch === '━' && cell !== undefined && cell.ch === '━') {
        stamp(grid, lead.x + c, top, '━', { color: mix(BARREL, FLASH_HOT, 0.6), bold: true })
      }
    })
  }

  return grid.map((cells, r): BandRow => ({ key: `ac${r}`, cells }))
}

// The colour behind a cell (its bg), for fading dust into what it covers.
const behind0 = (grid: Grid, x: number, y: number): string => grid[y]?.[x]?.bg ?? ROAD
