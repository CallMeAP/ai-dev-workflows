import { fill, hash } from '../cells'
import { flash, mod, smoke, sprite, stamp, tracer, widthOf } from '../fx'
import type { Grid, Ink } from '../fx'
import { blocOf, CONCRETE, dayPart, FIRE, FLASH, FLASH_HOT, FOAM, LAMP, mix, skyOf, STEEL, WATER } from '../palette'
import type { Bloc, DayPart } from '../palette'
import type { SceneBand } from '../scene'
import type { BandRow } from '../types'

// Strike run on the mine ridge of Rotmoor Line (map 13.x). The lake bay and Shore
// Hill with its fire lookout on the left, the rail line and the village in the
// valley, the mine ridge with the headframe and AA posts on the right. A jet
// dives in from the left, lets its bombs go and pulls up; the blast comes a few
// ticks later and leaves smoke. Calm: a high pass with a contrail. Busier: bombs,
// AA tracers climbing, a wingman, flak and flares. A finished turn brings a
// second jet with bombs, an AA volley, or a flare string.

const MAX_ROWS = 8
const HAZE = '#6a5a4a'
const CLOUD = ['#7d848b', '#666d74'] as const
const RIDGE = ['#646a52', '#4e5442', '#3d4134'] as const
const HILL = ['#55604a', '#46513c', '#3a4433'] as const
const FIELD = ['#6b6f55', '#7a7655'] as const
const TRAIL = '#c9ccc6'

const shade = (color: string, part: DayPart): string =>
  part === 'night' ? mix(color, '#0b0c0e', 0.55) : part === 'dusk' ? mix(color, '#3a2a20', 0.25) : color

// Jet facing right: tail fin, fuselage, the bloc tint 'm', nose.
const JET = '◥▅▆▇m▶'
// Bomb falling, then the blast.
const BOMB = '▾'

// One run takes this many ticks; the jet crosses in the first CROSS of them.
const PERIOD = 40
const CROSS = 20
const FALL = 4

// A pass: where the jet is at tick t of the run, diving to `low` at `releaseX`.
const pass = (t: number, W: number, low: number, releaseX: number): { x: number; y: number } => {
  const x = Math.round(-8 + (t * (W + 16)) / CROSS)
  const d = Math.abs(x - releaseX) / Math.max(1, W * 0.35)

  return { x, y: Math.max(0, Math.round(low * Math.max(0, 1 - d))) }
}

export const band: SceneBand = input => {
  const { columns: W, maxRows, tick, phase, intensity, burst, local } = input
  const H = Math.max(1, Math.min(maxRows, MAX_ROWS))
  const part = dayPart(local)
  const night = part === 'night'
  const s = (c: string): string => shade(c, part)

  const ground = H - 1
  const ridgeMax = H >= 7 ? 3 : H >= 4 ? 2 : H >= 2 ? 1 : 0
  const skyAt = (r: number): string => mix(skyOf(part, r, Math.max(1, ground)), s(HAZE), (intensity * 0.08 * (r + 1)) / Math.max(1, ground))
  const grid: Grid = Array.from({ length: H }, (_, r) => fill(W, { ch: ' ', bg: r < ground ? skyAt(r) : s(FIELD[0]) }))

  // Blocs: the jet's side and the side holding the ridge.
  const bloc: Bloc = Math.floor(tick / (PERIOD * 4)) % 2 === 0 ? 'pax' : 'gec'
  const enemy: Bloc = bloc === 'pax' ? 'gec' : 'pax'
  const own = blocOf(bloc)
  const foe = blocOf(enemy)

  // Clouds high up.
  if (ground >= 5) {
    for (let x = 0; x < W; x += 1) {
      const u = x + Math.floor(tick / 9)
      const n = Math.sin(u * 0.1) + 0.6 * Math.sin(u * 0.27 + 2)
      if (n > 0.5) stamp(grid, x, 0, ' ', { bg: s(CLOUD[0]) })
      else if (n > 0) stamp(grid, x, 0, '▀', { color: s(CLOUD[0]) })
    }
  }

  // The mine ridge: rows of facets with sloped ends, two peaks.
  const r0 = Math.round(W * 0.52)
  const peak = Math.round(W * 0.74)
  const ridgeH = (x: number): number => {
    if (x < r0 || ridgeMax === 0) return 0
    const a = x < peak ? (x - r0) / Math.max(1, peak - r0) : 1 - ((x - peak) / Math.max(1, W - peak)) * 0.55
    const dip = Math.abs(x - Math.round(W * 0.86)) < Math.max(2, W * 0.03) ? 0.75 : 1
    return Math.max(0, Math.min(ridgeMax, Math.round(a * dip * ridgeMax + 0.2)))
  }
  // Shore Hill on the left, lower.
  const h0 = Math.round(W * 0.06)
  const h1 = Math.round(W * 0.32)
  const hillTop = Math.round(W * 0.17)
  const hillH = (x: number): number => {
    if (x < h0 || x > h1 || ridgeMax === 0) return 0
    const a = x < hillTop ? (x - h0) / Math.max(1, hillTop - h0) : (h1 - x) / Math.max(1, h1 - hillTop)
    return Math.max(0, Math.min(Math.max(1, ridgeMax - 1), Math.round(a * Math.max(1, ridgeMax - 1) + 0.3)))
  }
  const land = (x: number, h: (x: number) => number, colors: readonly string[]): void => {
    const top = h(x)
    for (let k = 1; k <= top; k += 1) {
      const r = ground - k
      // Lit on the side facing left, shaded on the far side, with diagonal facet bands.
      const side = h(x + 1) >= h(x) ? 0 : 1
      const color = s(mix(colors[side] as string, colors[2] as string, mod(Math.floor((x + k * 3) / 5), 3) * 0.18))
      if (k === top && h(x - 1) < top) stamp(grid, x, r, '◢', { color })
      else if (k === top && h(x + 1) < top) stamp(grid, x, r, '◣', { color })
      else stamp(grid, x, r, ' ', { bg: color })
    }
  }
  for (let x = 0; x < W; x += 1) {
    land(x, ridgeH, RIDGE)
    land(x, hillH, HILL)
  }

  // The valley floor: the lake bay on the left, fields, the rail line and its sleepers.
  const lakeEnd = Math.round(W * 0.14)
  for (let x = 0; x < W; x += 1) {
    if (x < lakeEnd) {
      const wave = mod(x + Math.floor(tick / 2), 6) === 0
      stamp(grid, x, ground, wave ? '~' : ' ', { color: s(FOAM), bg: s(WATER[1]), dim: true })
    } else {
      stamp(grid, x, ground, hash(x * 11 + 2) % 9 === 0 ? '╪' : '═', { color: s(STEEL[4]), bg: s(FIELD[Math.floor(x / 9) % 2] as string) })
    }
  }
  // One row: the two hills as low shapes on the ground row.
  if (ridgeMax === 0) {
    for (let x = 0; x < W; x += 1) {
      const a = 1 - Math.abs(x - peak) / Math.max(1, W * 0.22)
      if (a > 0) stamp(grid, x, ground, ' ▁▂▃▄▅▆'[Math.min(6, Math.round(a * 6))] as string, { color: s(RIDGE[1]) })
    }
  }

  // The village: houses and the church below the ridge.
  if (H >= 3) {
    const v0 = Math.round(W * 0.36)
    for (let k = 0; k < Math.max(1, Math.floor(W / 30)); k += 1) {
      const x = v0 + k * 4
      if (x + 1 < r0) {
        stamp(grid, x, ground - 1, '▟', { color: s('#7a5e4a') })
        stamp(grid, x + 1, ground - 1, '▙', { color: s('#6a5242') })
        if (night) stamp(grid, x, ground, '▪', { color: LAMP })
      }
    }
    if (v0 - 3 > hillTop) {
      stamp(grid, v0 - 2, ground - 1, '█', { color: s(CONCRETE[1]) })
      if (ground >= 2) stamp(grid, v0 - 2, ground - 2, '┼', { color: s(CONCRETE[0]) })
    }
  }

  // Shore Hill lookout and the mine headframe: the target.
  const top = (x: number, h: (x: number) => number): number => ground - h(x) - 1
  if (ridgeMax >= 1 && top(hillTop, hillH) >= 0) {
    stamp(grid, hillTop, top(hillTop, hillH), '╤', { color: s(CONCRETE[1]) })
    if (night) stamp(grid, hillTop, top(hillTop, hillH), '╤', { color: LAMP })
  }
  const target = { x: peak, y: ridgeMax >= 1 ? Math.max(0, top(peak, ridgeH)) : ground }
  stamp(grid, target.x, target.y, '╥', { color: s(CONCRETE[0]) })
  if (target.y >= 1 && H >= 5) stamp(grid, target.x, target.y - 1, '╦', { color: s(CONCRETE[0]) })
  stamp(grid, target.x + 1, target.y, '╱', { color: s(STEEL[4]) })

  // AA posts on the ridge, more of them as the mood rises.
  const posts = [Math.round(W * 0.62), Math.round(W * 0.9), Math.round(W * 0.82)]
    .slice(0, W >= 40 ? Math.max(1, Math.min(3, intensity + 1)) : 1)
    .map(x => ({ x, y: ridgeMax >= 1 ? Math.max(0, top(x, ridgeH)) : ground }))

  // The run: where the jet and its wingman are now.
  const t = mod(tick, PERIOD)
  const low = Math.max(0, target.y - 2)
  const releaseX = target.x - Math.max(4, Math.round(W * 0.12))
  const strike = intensity >= 1
  const lead = t < CROSS ? pass(t, W, strike ? low : 0, releaseX) : null
  const wingT = t - 5
  const wing = intensity >= 2 && wingT >= 0 && wingT < CROSS ? pass(wingT, W, Math.max(0, low - 1), releaseX + 3) : null
  // One row has no sky: the jets stay out of it.
  const jets = H === 1 ? [] : [lead, wing].filter((j): j is { x: number; y: number } => j !== null)

  // AA tracers climbing at the jets, with flak puffs from a firefight on.
  const jetInk = (dim: boolean): Record<string, Ink> => ({
    '◥': { color: s(STEEL[4]) }, '▅': { color: s(STEEL[5]), dim }, '▆': { color: s(STEEL[5]) }, '▇': { color: s(STEEL[5]) },
    m: { ch: '▇', color: mix(s(STEEL[5]), own.accent, 0.7) }, '▶': { color: s(STEEL[5]) },
  })
  const contrail = (x: number, y: number, n: number): void => {
    for (let d = 1; d <= n; d += 1) {
      const cell = grid[y]?.[x - d]
      if (cell !== undefined && cell.ch === ' ') stamp(grid, x - d, y, d <= 3 ? '╌' : d <= 7 ? '┄' : '·', { color: s(TRAIL), dim: d > 3 })
    }
  }

  // Blast and smoke on the ridge after the bombs hit.
  const tRel = Math.round(((releaseX + 8) * CROSS) / (W + 16))
  const hitT = tRel + FALL
  if (strike) {
    const age = t - hitT
    if (age >= 0 && age <= 3) {
      flash(grid, target.x, target.y, Math.min(2, age), H >= 4 ? 2 : 1)
      if (age <= 1 && intensity >= 2) flash(grid, target.x + 3, target.y + (H >= 4 ? 1 : 0), age, 1)
    }
    if (age >= 2 && target.y >= 1) {
      const columns = intensity >= 3 ? 2 : 1
      for (let k = 0; k < columns; k += 1) smoke(grid, target.x + k * 3, target.y - 1, tick, { puffs: 4, life: 9, rise: 0.5, drift: 0.4, seed: k * 7 })
    }
    if (intensity === 3 && age >= 0) stamp(grid, target.x - 1, target.y, '▴', { color: FIRE, bg: mix(grid[target.y]?.[target.x - 1]?.bg ?? '#000000', FIRE, 0.3) })
    // The bomb on its way down.
    if (age < 0 && t >= tRel && lead !== null) {
      const k = (t - tRel + 1) / (FALL + 1)
      const bx = Math.round(releaseX + 2 + (target.x - releaseX - 2) * k)
      const by = Math.round(low + 1 + (target.y - low - 1) * k * k)
      stamp(grid, bx, by, BOMB, { color: s(STEEL[5]), bold: true })
    }
  }

  // The steady fire: AA posts at the jets, flak around them.
  const aaEvery = [0, 7, 5, 3][intensity] as number
  posts.forEach((p, k) => {
    const j = jets[k % Math.max(1, jets.length)]
    if (j !== undefined && aaEvery > 0) {
      const ft = mod(tick + k * 2, aaEvery)
      // Barrage fire: up towards the jet's path, steep enough to read as climbing.
      const reach = Math.min(Math.abs(j.x + 6 - p.x), 2 * (p.y - j.y) + 3)
      const ax = p.x + Math.sign(j.x + 6 - p.x) * reach
      if (ft < 3) tracer(grid, p.x, p.y - 1, ax, j.y, (ft + 1) / 3, foe.tracer, 3)
      if (intensity >= 2 && ft === 2) stamp(grid, j.x + 3 + (hash(tick + k) % 6), Math.max(0, j.y - 1 + (hash(tick) % 3)), '✷', { color: FLASH_HOT, bold: true })
    }
  })

  // The jets with their contrails; flares on the pull-up under heavy assault.
  const jw = widthOf([JET])
  jets.forEach((j, k) => {
    contrail(j.x, j.y, intensity === 0 ? 12 : 6)
    sprite(grid, j.x, j.y, [JET], jetInk(k === 1))
    if (night) stamp(grid, j.x + 1, j.y, '•', { color: '#ff5a4a' })
    if (intensity === 3 && j.x > releaseX && j.x < releaseX + 12) {
      for (let f = 1; f <= 2; f += 1) stamp(grid, j.x - f * 2, Math.min(ground, j.y + f), '✦', { color: FLASH, bold: true })
    }
  })

  // The AA posts themselves: a mount and a barrel turned to the nearest jet.
  posts.forEach(p => {
    const j = jets[0]
    stamp(grid, p.x + 1, p.y, j !== undefined && j.x + jw < p.x ? '╲' : '╱', { color: s(STEEL[4]) })
    stamp(grid, p.x, p.y, '▟', { color: mix(s(RIDGE[2]), foe.accent, 0.35) })
  })

  // The burst after a finished turn: a second jet with bombs, an AA volley, or flares.
  if (burst !== null) {
    const kind = mod(phase, 3)
    const bx = Math.round(W * 0.18) + burst * Math.max(3, Math.round(W * 0.05))
    const by = Math.max(0, Math.min(low, 1))
    if (kind === 0) {
      if (burst <= 1) {
        sprite(grid, bx, by, [JET], jetInk(false))
        flash(grid, bx + 3, Math.min(ground, by + 1), burst, 1)
      }
      // Two bombs falling, then the delayed blast.
      for (let k = 0; k < 2; k += 1) {
        if (burst <= 2) {
          const p = 0.1 + burst / 3
          const x = Math.round(bx + 4 + k * 2 + (target.x - bx - 4) * p)
          const y = Math.round(by + 1 + (target.y - by - 1) * p * p)
          stamp(grid, x, y, BOMB, { color: FLASH, bold: true })
          stamp(grid, x - 1, Math.max(0, y - 1), '╲', { color: s(TRAIL), bold: true })
        } else if (burst <= 5) {
          flash(grid, target.x + k * 2 - 1, target.y, Math.min(2, burst - 3), H >= 3 ? 2 : 1)
        }
      }
    } else if (kind === 1) {
      posts.forEach((p, k) => {
        if (burst <= 2) {
          flash(grid, p.x + 1, Math.max(0, p.y - 1), Math.min(2, burst), 1)
          for (let v = 0; v < 2; v += 1) {
            tracer(grid, p.x + 1, p.y - 1, p.x - 6 + v * 10 + k, 0, Math.min(1, (burst + 1) / 2), foe.tracer, 3)
          }
        }
        if (burst >= 1 && burst <= 3) flash(grid, p.x - 5 + k * 3, 0, burst - 1, 1)
      })
    } else {
      sprite(grid, bx, by, [JET], jetInk(false))
      for (let f = 0; f < 4; f += 1) {
        // Dropped under and behind the jet, falling and spreading.
        const fx = Math.max(0, Math.min(W - 1, bx - 1 + f * 2 - burst))
        const fy = Math.min(ground, by + 1 + (f % 2) + Math.floor(burst / 2))
        stamp(grid, fx, fy, '✦', { color: FLASH, bold: true, bg: mix(grid[fy]?.[fx]?.bg ?? '#000000', LAMP, 0.35) })
      }
    }
  }

  return grid.map((cells, r): BandRow => ({ key: `js${r}`, cells }))
}
