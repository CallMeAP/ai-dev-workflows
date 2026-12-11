import { fill, hash } from '../cells'
import { blink, flash, mirror, mod, smoke, sprite, stamp, tracer, widthOf } from '../fx'
import type { Grid, Ink } from '../fx'
import { BARREL, blocOf, CONCRETE, dayPart, FIRE, FLASH, FLASH_HOT, GEC, LAMP, mix, MUD, PAX, SAND, skyOf, SMOKE, STEEL, TRACER_GEC } from '../palette'
import type { DayPart } from '../palette'
import type { SceneBand } from '../scene'
import type { BandRow } from '../types'

// Naphtha Flats (map layout v5): the oil plain below the bluff. Left to right: the
// bluff with the refinery, its columns, tank farm and flare stack; the plain with
// the pipeline, nodding pumpjacks and wellheads. Calm: the pumps nod, the stack
// burns, one jet goes over high with a contrail, a supply truck on the track.
// Busier: low passes with flares, burning wellheads, AA from the bluff, two jets
// crossing, rocket strikes on the pipeline. Fires and smoke only; nobody is hurt.

const MAX_ROWS = 8
const STEPPE = ['#b39b6a', '#9c8659', '#7e6c48'] as const
const BLUFF = ['#8a7556', '#6f5e45'] as const
const PIPE = '#8c897d'
const POPLAR = '#3e4a33'
const HAZE = '#8a7a5a'

const shade = (color: string, part: DayPart): string =>
  part === 'night' ? mix(color, '#0b0c0e', 0.6) : part === 'dusk' ? mix(color, '#3a2a20', 0.25) : color

// Swiftline JS-5 facing right: canted tails, long body, nose. Lanze LN-4 is drawn
// from its own shape, mirrored to face left: twin fins, drooped nose.
const SWIFTLINE = ['◥▃▅▇m▆▶'] as const
const LANZE = ['◥◥▄▆m▇◣'] as const
// Oboz VS-6 supply truck facing right, one row.
const TRUCK = ['▆▆▆▆▅▟▙'] as const
// A pumpjack: walking beam over the A-frame. The beam nods through three frames.
const BEAMS = ['▄▀▀', '▀▀▀', '▀▀▄'] as const

const jetInk = (accent: string): Record<string, Ink> => ({
  '◥': { color: STEEL[4] }, '▃': { color: STEEL[4] }, '▄': { color: STEEL[4] }, '▅': { color: STEEL[5] }, '▆': { color: STEEL[5] },
  '▇': { color: STEEL[5] }, '▶': { color: STEEL[5] }, '◤': { color: STEEL[4] }, '◀': { color: STEEL[5] }, '◣': { color: STEEL[5] }, '◢': { color: STEEL[5] },
  m: { ch: '▇', color: accent },
})

export const band: SceneBand = input => {
  const { columns: W, maxRows, tick, step, phase, intensity, burst, local } = input
  const H = Math.max(1, Math.min(maxRows, MAX_ROWS))
  const part = dayPart(local)
  const night = part === 'night'
  const s = (c: string): string => shade(c, part)

  // Rows from the bottom: the plain, the steppe with the pipeline, the horizon, then sky.
  const plain = H - 1
  const steppe = H >= 2 ? H - 2 : -1
  const horizon = H >= 3 ? H - 3 : -1
  const above = horizon + 1
  const grid: Grid = []

  // A hot, hazy sky; smoke from the fires thickens it.
  for (let r = 0; r < above; r += 1) {
    const base = mix(skyOf(part, r, above), s(HAZE), 0.3 * ((r + 1) / above))
    grid.push(fill(W, { ch: ' ', bg: mix(base, s('#3a3b36'), (intensity * 0.06 * (r + 1)) / above) }))
  }

  // Places, as columns.
  const bluffEnd = Math.round(W * 0.28)
  const wells = [0.5, 0.66, 0.84].map(f => Math.round(W * f))
  const pumps = [0.4, 0.58, 0.75, 0.93].map(f => Math.round(W * f)).filter(x => x + 3 < W)

  // The steppe row: dry grass, poplar rows, the pipeline on its supports.
  if (steppe >= 0) {
    const grass = s(STEPPE[1])
    const cells = fill(W, { ch: ' ', bg: grass })
    for (let x = 0; x < W; x += 1) {
      if (hash(x * 13 + 5) % 9 === 0) cells[x] = { ch: '‚', color: s(STEPPE[2]), bg: grass }
    }
    grid.push(cells)
    for (let x = bluffEnd + 2; x < Math.round(W * 0.92); x += 1) stamp(grid, x, steppe, mod(x, 6) === 0 ? '╤' : '═', { color: s(PIPE) })
  }

  // The plain: packed earth with the pipeline track.
  {
    const earth = s(STEPPE[0])
    const cells = fill(W, { ch: ' ', bg: earth })
    for (let x = 0; x < W; x += 1) {
      const k = hash(x * 7 + 3) % 10
      if (k === 0) cells[x] = { ch: '▁', color: s(SAND[3]), bg: earth }
      else if (k === 1) cells[x] = { ch: '·', color: s(MUD[0]), bg: earth }
    }
    grid.push(cells)
  }

  // The bluff on the left with the refinery on top: columns, tank farm, flare stack.
  const stackX = Math.max(1, Math.round(W * 0.06))
  let stackTop = -1
  if (horizon >= 0) {
    const top = horizon >= 2 ? horizon - 1 : horizon
    for (let x = 0; x <= bluffEnd; x += 1) {
      for (let r = top; r <= horizon; r += 1) {
        // Rock facets so the bluff is not a flat block.
        const k = hash(x * 31 + r * 7 + 1) % 6
        const bg = s(r === top ? BLUFF[0] : BLUFF[1])
        stamp(grid, x, r, k === 0 ? '◢' : k === 1 ? '▖' : ' ', { color: s(r === top ? BLUFF[1] : '#5c4d39'), bg })
      }
    }
    stamp(grid, bluffEnd + 1, horizon, '◣', { color: s(BLUFF[1]) })
    if (top < horizon) stamp(grid, bluffEnd + 1, top, '◣', { color: s(BLUFF[0]) })
    const roof = top - 1
    if (roof >= 0) {
      // Distillation columns, tall and thin.
      for (const f of [0.12, 0.15, 0.19]) {
        const x = Math.round(W * f)
        const tall = Math.max(0, roof - (f === 0.15 ? 3 : 2))
        for (let r = tall; r <= roof; r += 1) {
          stamp(grid, x, r, r === tall ? '▄' : mod(r, 2) === 0 ? '█' : '▓', { color: s(r === tall ? CONCRETE[0] : CONCRETE[1]) })
        }
      }
      // Round tanks of the tank farm.
      for (let x = Math.round(W * 0.22); x < bluffEnd - 1; x += 3) {
        stamp(grid, x, roof, '▅', { color: s(CONCRETE[1]) })
        stamp(grid, x + 1, roof, '▅', { color: s(CONCRETE[1]) })
      }
      // The flare stack and its flame: always burning, the refinery at work.
      stackTop = Math.max(0, roof - 2)
      for (let r = stackTop + 1; r <= roof; r += 1) stamp(grid, stackX, r, '│', { color: s(STEEL[4]) })
      stamp(grid, stackX, stackTop, mod(tick, 2) === 0 ? '▲' : '▴', { color: mod(tick, 3) === 0 ? FLASH_HOT : FIRE, bold: night })
      if (stackTop > 0) smoke(grid, stackX, stackTop - 1, tick, { puffs: 2, life: 7, rise: 0.4, drift: 0.5, seed: 2 })
      if (night) stamp(grid, Math.round(W * 0.19), roof, '▪', { color: LAMP })
    } else {
      stamp(grid, stackX, top, mod(tick, 2) === 0 ? '▲' : '▴', { color: FIRE })
    }
    // Poplar rows on the plain edge.
    for (let x = bluffEnd + 3; x < W; x += 1) {
      if (hash(x * 19 + 2) % 4 === 0) stamp(grid, x, horizon, hash(x) % 2 === 0 ? '▮' : '▌', { color: s(POPLAR) })
    }
  }

  // Burning wellheads: none when calm, one more per mood. Tall black smoke columns.
  // Narrow bands keep room for a pumpjack: at most two fires there.
  const fires = Math.min(W < 40 ? 2 : 3, intensity)
  for (let k = 0; k < fires; k += 1) {
    const x = wells[k] as number
    if (x >= W - 1) continue
    const glowTo = steppe >= 0 ? steppe : plain
    // Fire light on the ground around the wellhead, stronger at night.
    for (let r = Math.max(0, glowTo - 1); r <= plain; r += 1) {
      for (let dx = -2; dx <= 2; dx += 1) {
        const row = grid[r]
        const cell = row?.[x + dx]
        if (row && cell?.bg !== undefined) row[x + dx] = { ...cell, bg: mix(cell.bg, FIRE, (night ? 0.32 : 0.14) / (1 + Math.abs(dx))) }
      }
    }
    // A wide flame at the wellhead and a flickering tongue above it.
    stamp(grid, x - 1, plain, '▟', { color: FIRE })
    stamp(grid, x, plain, '█', { color: mod(tick + k, 3) === 0 ? FLASH_HOT : FIRE })
    stamp(grid, x + 1, plain, '▙', { color: FIRE })
    if (steppe >= 0) {
      stamp(grid, x + (mod(tick + k, 3) === 1 ? 1 : 0), steppe, mod(tick + k, 2) === 0 ? '▲' : '▴', { color: mod(tick + k, 2) === 0 ? FIRE : FLASH_HOT, bold: true })
    }
    if (glowTo > 0) {
      for (let c = 0; c < 3; c += 1) smoke(grid, x + c - 1, glowTo - 1, tick + c * 3, { puffs: 4, life: 10, rise: 0.6, drift: 0.25, seed: k * 5 + c })
    }
  }

  // Pumpjacks nod on the plain; the beam on the steppe row, the frame below.
  pumps.forEach((x, k) => {
    if (wells.slice(0, fires).some(w => x >= w - 3 && x <= w + 1)) return
    const frame = BEAMS[mod(Math.floor(tick / 2) + k, 4) === 3 ? 1 : mod(Math.floor(tick / 2) + k, 4) % 3] as string
    if (steppe >= 0) {
      sprite(grid, x, steppe, [frame], { '▄': { color: s(STEEL[4]) }, '▀': { color: s(STEEL[4]) } })
      sprite(grid, x, plain, ['╱▪╲'], { '╱': { color: s(STEEL[3]) }, '╲': { color: s(STEEL[3]) }, '▪': { color: s(BARREL) } })
    } else {
      stamp(grid, x, plain, frame[0] === '▄' ? '▄' : '▀', { color: s(STEEL[4]) })
      stamp(grid, x + 1, plain, '▲', { color: s(STEEL[3]) })
    }
  })

  // The Oboz supply truck on the pipeline track, slow, both ways round.
  {
    const tw = widthOf(TRUCK)
    const span = W + tw * 2
    const pos = mod(Math.floor(tick / 2), span * 2)
    const back = pos >= span
    const x = back ? W + tw - (pos - span) : pos - tw
    const { accent, hull } = blocOf('gec')
    const shape = back ? mirror(TRUCK) : [...TRUCK]
    sprite(grid, x, plain, shape, { '▆': { color: s(hull[1]) }, '▅': { color: s(hull[0]) }, '▟': { color: s(hull[0]) }, '▙': { color: s(hull[0]) }, '▛': { color: s(hull[0]) }, '▜': { color: s(hull[0]) } })
    stamp(grid, back ? x + 2 : x + 4, plain, '▪', { color: accent, bg: s(hull[1]) })
    if (H >= 2) smoke(grid, back ? x + tw : x - 1, plain, tick, { puffs: 2, life: 4, rise: 0, drift: back ? 0.7 : -0.7, seed: 8 })
  }

  // Aircraft. Calm: one jet high with a contrail. From contact on: low passes with
  // flares, and from a firefight a GEC jet the other way, chased by AA.
  const jetRow = horizon >= 2 ? horizon - 1 : horizon >= 1 ? horizon - 1 : -1
  const flares = (x0: number, y0: number, age: number, dir: 1 | -1, seed: number): void => {
    // Flares fall and fan out behind a jet, bright then fading to smoke.
    for (let k = 0; k < 3; k += 1) {
      const a = age - k
      if (a < 0 || a > 6) continue
      const x = x0 - dir * (k * 3 + Math.floor(a / 2)) + (hash(seed + k) % 3) - 1
      const y = y0 + Math.floor(a / 2) + (k % 2)
      if (y > plain) continue
      stamp(grid, x, y, a < 3 ? '✦' : a < 5 ? '✧' : '·', { color: a < 3 ? FLASH : SMOKE[4], bold: a < 3 })
      if (a >= 1) stamp(grid, x + dir, y - 1, '·', { color: SMOKE[4], dim: true })
    }
  }
  const pass = (accent: string, shape: readonly string[], dir: 1 | -1, period: number, seed: number, y: number, flareEvery: number): number | null => {
    const w = widthOf(shape)
    const t = mod(tick + seed, period)
    const speed = 4
    const travel = Math.ceil((W + w * 2) / speed)
    if (t >= travel) return null
    const x = dir === 1 ? -w + t * speed : W + w - t * speed
    sprite(grid, x, y, dir === 1 ? shape : mirror(shape), jetInk(accent))
    // Engine haze behind.
    stamp(grid, dir === 1 ? x - 1 : x + w, y, '╌', { color: SMOKE[4], dim: true })
    // Flares dropped at intervals along the way.
    for (let d = 0; d * flareEvery <= t; d += 1) {
      const at = d * flareEvery
      const dx = dir === 1 ? -w + at * speed : W + w - at * speed
      flares(dir === 1 ? dx : dx + w, y + 1, t - at, dir, seed + d)
    }
    return x
  }

  if (above >= 1) {
    // The high jet with its contrail.
    if (above >= 2 && W >= 40) {
      const period = W * 2
      const x = mod(Math.floor(tick / 2) + 7, period) - 4
      if (x < W + 4) {
        for (let d = 1; d <= Math.min(14, x); d += 1) stamp(grid, x - d, 0, d < 9 ? '╌' : '·', { color: '#e8e4da', dim: d > 5 })
        stamp(grid, x, 0, '▸', { color: STEEL[5] })
      }
    }
    if (intensity >= 1 && jetRow >= 0) {
      const x = pass(PAX, SWIFTLINE, 1, [99, 26, 20, 14][intensity] as number, 3, jetRow, 3)
      // Rockets from the PAX jet at the pipeline under heavy assault.
      if (intensity === 3 && x !== null && steppe >= 0) {
        const t = mod(tick + 3, 14)
        if (t >= 2 && t < 4) tracer(grid, x + 2, jetRow + 1, x + 9, steppe, (t - 1) / 2, FLASH_HOT, 2)
        if (t >= 4 && t < 7) flash(grid, Math.min(W - 2, x + 6), steppe, t - 4, 2)
      }
    }
    if (intensity >= 2 && above >= 2) {
      pass(GEC, LANZE, -1, [99, 99, 24, 16][intensity] as number, 11, Math.max(0, jetRow - 1), 4)
    }
  }

  // AA from the bluff at whatever flies, from contact on.
  if (intensity >= 1 && above >= 1) {
    const guns = [0, 1, 2, 3][intensity] as number
    const ax = Math.max(1, bluffEnd - 2)
    const ay = horizon >= 1 ? horizon - 1 : horizon
    for (let g = 0; g < guns; g += 1) {
      const every = [99, 9, 6, 5][intensity] as number
      const t = mod(tick + g * 2, every)
      const tx = Math.round(W * (0.4 + (hash(Math.floor((tick + g * 2) / every) * 5 + g) % 50) / 100))
      const ty = Math.max(0, Math.min(above - 1, (hash(g * 3 + Math.floor(tick / every)) % Math.max(1, above))))
      if (t < 2) tracer(grid, ax + g, ay, tx, ty, (t + 1) / 2, TRACER_GEC, 3)
      else if (t === 2) stamp(grid, tx, ty, '✷', { color: FLASH_HOT, bold: true })
      else if (t < 5) stamp(grid, tx, ty, '▒', { color: SMOKE[2] })
    }
  }

  // Heat shimmer over the plain by day when it is calm.
  if (part === 'day' && intensity === 0 && steppe >= 0) {
    for (let k = 0; k < Math.round(W / 16); k += 1) {
      const x = mod(hash(k * 9) % W + Math.floor(tick / 3), W)
      if (grid[steppe]?.[x]?.ch === ' ') stamp(grid, x, steppe, blink(tick, 3, k) ? '˜' : '~', { color: s(STEPPE[0]), dim: true })
    }
  }

  // The burst after a finished turn: a Swiftline screams through low dumping flares,
  // or the AA battery on the bluff fires a salvo of flak.
  if (burst !== null) {
    if (phase % 2 === 0) {
      const y = jetRow >= 0 ? jetRow : plain
      const x = Math.round(W * 0.15) + burst * Math.max(6, Math.round(W * 0.16))
      if (jetRow >= 0) sprite(grid, x, y, SWIFTLINE, jetInk(PAX))
      for (let k = 0; k <= burst && k < 4; k += 1) flares(x - k * Math.max(6, Math.round(W * 0.16)) + 2, y + 1, burst - k, 1, 50 + k)
      if (jetRow < 0) {
        flash(grid, Math.min(W - 2, x + 3), plain, Math.min(2, burst), 1)
        stamp(grid, Math.min(W - 1, x), plain, '✦', { color: FLASH, bold: true })
      }
    } else {
      const ax = Math.max(1, bluffEnd - 2)
      const ay = horizon >= 1 ? horizon - 1 : horizon >= 0 ? horizon : plain
      for (let k = 0; k < 4; k += 1) {
        const tx = Math.round(W * (0.36 + k * 0.14))
        const ty = above >= 2 ? k % 2 : 0
        if (burst < 2) tracer(grid, ax + k, ay, tx, ty, (burst + 1) / 2, TRACER_GEC, 3)
        if (burst >= 1 && burst < 4) stamp(grid, tx, ty, burst < 3 ? '✷' : '▒', { color: burst < 3 ? FLASH_HOT : SMOKE[2], bold: burst < 3 })
      }
      flash(grid, ax, ay, Math.min(2, burst), 1)
    }
  }

  return grid.map((cells, r): BandRow => ({ key: `nf${r}`, cells }))
}
