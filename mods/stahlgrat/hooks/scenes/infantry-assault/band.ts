import { fill, hash } from '../cells'
import { blink, flash, mirror, mod, rotor, smoke, sprite, stamp, tracer } from '../fx'
import type { Grid, Ink } from '../fx'
import { BARREL, blocOf, CONCRETE, dayPart, FLASH, FLASH_HOT, LAMP, mix, MUD, skyOf, SMOKE, STEEL, TUNDRA } from '../palette'
import type { Bloc, DayPart } from '../palette'
import type { SceneBand } from '../scene'
import type { BandRow } from '../types'

// A squad assault on the Rotmoor Line fields (GDD maps v5): long drainage
// strips edged by ditches and tree rows, Rotmoor's church and Signal Hill's
// mast on the skyline. A PAX squad (tiny neutral figures) crosses the field
// from the left towards a hedgerow on the right, a Fieldguard IFV-3 behind
// them. Calm: the squad walks in file. Busier: the teams bound in turns, fire
// from the hedge, a smoke screen, the IFV's cannon on the hedge, mortar hits,
// a GEC Bergfried KT-9 behind the hedge and a Corvid overhead. A finished turn
// fires an IFV volley or a green signal flare.

const MAX_ROWS = 8
const FIELD = ['#7a7a4c', '#6b6a42', '#5c5638'] as const
const HEDGE = ['#2f3d24', '#38492b', '#26321e'] as const
const CROWN = '#3f5230'
const FIGURE = '#2a2c26'
const ROOF = '#7a3b30'
const SIGNAL = '#7ee08a'
const HAZE = '#6a5a4a'
const CLOUD = '#7d848b'
// The smoke screen, thick to thin.
const SCREEN = ['#a9aaa2', '#8f9188', '#76786f'] as const

const shade = (color: string, part: DayPart): string =>
  part === 'night' ? mix(color, '#0b0c0e', 0.55) : part === 'dusk' ? mix(color, '#3a2a20', 0.25) : color

// Fieldguard IFV-3 facing right; Bergfried KT-9 hull-down, facing left.
const IFV = ['  ▗▄▟m▙━━━', '▐hhhhhhhh▌'] as const
const IFV_LOW = ['▄▟m▙▄━━'] as const
const BERGFRIED = mirror(['▄▆m▆▄━━━'])
const CORVID = '╾━━━━▂▄w▆▙▖'

const hullInk = (bloc: Bloc, part: DayPart, tick: number): Record<string, Ink> => {
  const { accent, hull } = blocOf(bloc)

  return {
    '▗': { color: shade(hull[0], part) },
    '▄': { color: shade(hull[1], part) },
    '▆': { color: shade(hull[0], part) },
    '▟': { color: shade(hull[0], part) },
    '▙': { color: shade(hull[0], part) },
    m: { ch: '▆', color: accent },
    '━': { color: shade(BARREL, part) },
    '▐': { color: shade(hull[1], part) },
    '▌': { color: shade(hull[1], part) },
    h: { ch: '▀', color: shade(hull[1], part), bg: tick % 2 === 0 ? '#2B2D29' : '#3a3b36' },
  }
}

export const band: SceneBand = input => {
  const { columns: W, maxRows, tick, step, phase, intensity, burst, local } = input
  const H = Math.max(1, Math.min(maxRows, MAX_ROWS))
  const part = dayPart(local)
  const s = (c: string): string => shade(c, part)

  // Rows from the bottom: the near strip, the mid strip, the far strip, the skyline, sky.
  const near = H - 1
  const mid = H >= 2 ? H - 2 : -1
  const far = H >= 3 ? H - 3 : -1
  const skyline = H >= 4 ? H - 4 : -1
  const skyN = Math.max(1, skyline + 1)
  const grid: Grid = []
  for (let r = 0; r < H; r += 1) {
    const sky = skyOf(part, Math.min(r, skyN - 1), skyN)
    grid.push(fill(W, { ch: ' ', bg: mix(sky, s(HAZE), (intensity * 0.08 * (r + 1)) / skyN) }))
  }

  // Places, as columns.
  const hx = Math.round(W * 0.7)
  const hw = Math.max(3, Math.round(W * 0.06))
  const sx0 = Math.round(W * 0.55)
  const sx1 = hx - 1

  // Overcast drifting in.
  if (skyline >= 3) {
    for (let x = 0; x < W; x += 1) {
      const u = x + Math.floor(step / 2)
      const n = Math.sin(u * 0.12) + 0.6 * Math.sin(u * 0.33 + 2.4)
      if (n > 0.4) stamp(grid, x, 0, ' ', { bg: s(CLOUD) })
      else if (n > 0) stamp(grid, x, 0, '▀', { color: s(CLOUD) })
    }
  }

  // The skyline: tree rows, Rotmoor's church and roofs, Signal Hill with its mast.
  if (skyline >= 0) {
    for (let x = 0; x < W; x += 1) {
      const level = hash(Math.floor(x / 3) * 41 + 5) % 4
      if (level > 0) stamp(grid, x, skyline, ' ▄▆▆'[level] as string, { color: s(TUNDRA[2]) })
    }
    const cx = Math.round(W * 0.26)
    stamp(grid, cx, skyline, '█', { color: s(CONCRETE[1]) })
    for (const d of [-3, -2, 2, 3]) stamp(grid, cx + d, skyline, '▄', { color: s(ROOF) })
    if (skyline >= 1) stamp(grid, cx, skyline - 1, '▲', { color: s(CONCRETE[1]) })
    if (part !== 'day') stamp(grid, cx + 2, skyline, '▪', { color: LAMP, bg: s(ROOF) })
    const mx = Math.round(W * 0.88)
    stamp(grid, mx, skyline, '◢', { color: s(TUNDRA[1]) })
    stamp(grid, mx + 1, skyline, '█', { color: s(TUNDRA[1]) })
    stamp(grid, mx + 2, skyline, '◣', { color: s(TUNDRA[1]) })
    if (skyline >= 1) {
      stamp(grid, mx + 1, skyline - 1, '│', { color: s(STEEL[4]) })
      if (skyline >= 2) stamp(grid, mx + 1, skyline - 2, blink(tick, 4, 3, 2) ? '•' : '·', { color: '#ff5a4a', bold: part !== 'day' })
    }
  }

  // The field strips: stubble on the far strip, furrows on the near ones, a ditch line.
  const strips = [far, mid, near]
  strips.forEach((r, k) => {
    if (r < 0) return
    const bg = s(FIELD[k] as string)
    for (let x = 0; x < W; x += 1) {
      const h = hash(x * 17 + r * 7)
      const ch = k === 0 ? (h % 5 === 0 ? '˙' : ' ') : k === 1 ? (h % 4 === 0 ? '▁' : ' ') : h % 3 === 0 ? '▁' : h % 7 === 0 ? '˙' : ' '
      stamp(grid, x, r, ch, { color: s(k === 0 ? FIELD[1] : MUD[1]), bg })
    }
  })
  if (far >= 0 && mid >= 0) {
    for (let x = 0; x < hx; x += 1) if (mod(x, 2) === 0) stamp(grid, x, far, '▁', { color: s('#4a5a5e') })
  }

  // The hedgerow: thick, dark, with two pollard willows standing out of it.
  const top = far >= 0 ? Math.max(0, far - 1) : 0
  for (let r = top; r < H; r += 1) {
    for (let x = hx; x < Math.min(W, hx + hw); x += 1) {
      const h = hash(x * 13 + r * 31)
      if (r === top && far >= 1) stamp(grid, x, r, h % 3 === 0 ? '▆' : h % 3 === 1 ? '▇' : '█', { color: s(CROWN) })
      else stamp(grid, x, r, h % 4 === 0 ? '▓' : h % 4 === 1 ? '▒' : ' ', { color: s(HEDGE[1]), bg: s(HEDGE[h % 2 === 0 ? 0 : 2]) })
    }
  }
  if (far >= 2) {
    for (const wx of [hx + 1, hx + hw - 2]) {
      stamp(grid, wx, top - 1, '▄', { color: s(CROWN) })
      stamp(grid, wx + 1, top - 1, '▄', { color: s(CROWN) })
    }
  }

  // Birds over the quiet field.
  if (skyline >= 2 && intensity <= 1) {
    for (let g = 0; g < 3; g += 1) {
      const x = mod(Math.round(W * (0.2 + g * 0.22)) + Math.floor(tick / 2), W)
      stamp(grid, x, 1 + (g % Math.max(1, skyline - 1)), mod(tick + g, 2) === 0 ? 'ˇ' : '˘', { color: s('#d8d4c8') })
    }
  }

  // The GEC Bergfried behind the hedge, hull-down, under heavy assault.
  const bergRow = far >= 0 ? far : near
  if (intensity >= 3 && hx + hw + 9 < W) {
    const bx = hx + hw + 1
    sprite(grid, bx, bergRow, BERGFRIED, hullInk('gec', part, tick))
    if (mod(tick + 5, 14) < 2) flash(grid, bx - 1, bergRow, mod(tick + 5, 14), H >= 3 ? 2 : 1)
  }

  // The smoke screen: a puff at contact, a drifting wall in a firefight and more.
  if (intensity === 1 && H >= 2) {
    smoke(grid, sx0 + 2, near, tick, { puffs: 4, life: 8, rise: 0.4, drift: 0.4, seed: 7 })
  }
  if (intensity >= 2) {
    const from = far >= 0 ? Math.max(0, far - 1) : 0
    const centre = (sx0 + sx1) / 2 + Math.sin(step * 0.3)
    const half = Math.max(2, (sx1 - sx0) / 2 + (intensity === 3 ? 2 : 0))
    for (let r = from; r < H; r += 1) {
      for (let x = Math.floor(centre - half - 2); x <= sx1; x += 1) {
        const body = 1 - Math.abs(x - centre) / half
        const curl = 0.35 * Math.sin((x - tick * 0.6) * 0.8 + r * 1.7) + 0.2 * Math.sin(x * 0.37 + step * 0.5 + r)
        const n = body * 1.2 + curl - (r === from ? 0.35 : 0)
        if (n > 0.15) {
          const k = n > 0.9 ? 0 : n > 0.5 ? 1 : 2
          stamp(grid, x, r, ['▓', '▒', '░'][k] as string, { color: s(SCREEN[k] as string) })
        }
      }
    }
  }

  // The IFV at the left of the field, its cannon working the hedge from a firefight on.
  const low = H <= 2
  const shape = low ? IFV_LOW : IFV
  const ix = 1
  const iy = near - shape.length + 1
  sprite(grid, ix, iy, shape, hullInk('pax', part, step))
  const muzzle = { x: ix + (low ? 7 : 10), y: iy }
  const hedgeAt = (k: number): { x: number; y: number } => ({ x: hx + (hash(k * 7) % hw), y: Math.max(top, near - (hash(k * 3) % Math.max(1, near - top + 1))) })
  if (intensity >= 2) {
    const every = intensity === 3 ? 6 : 9
    const t = mod(tick, every)
    const aim = hedgeAt(Math.floor(tick / every))
    if (t === 0) flash(grid, muzzle.x, muzzle.y, 0)
    if (t < 2) tracer(grid, muzzle.x, muzzle.y, aim.x, aim.y, (t + 1) / 2, blocOf('pax').tracer, 3)
    else if (t < 4) flash(grid, aim.x, aim.y, t - 2)
  }

  // The squad: walking in file on calm patrol, bounding in two teams once in contact.
  const size = W >= 80 ? 8 : W >= 40 ? 6 : 4
  const period = 150
  const t = mod(tick, period)
  const start = muzzle.x + 2
  const stop = sx0 - 2
  const go = Math.max(1, stop - start)
  const front: { x: number; y: number } = { x: start, y: near }
  for (let k = 0; k < size; k += 1) {
    const team = k % 2
    const row = mid >= 0 && team === 1 ? mid : near
    let x: number
    let moving: boolean
    if (intensity === 0) {
      x = start - k * 3 + Math.floor((t * go) / (period * 0.8))
      moving = true
    } else {
      const windows = Math.floor(t / 16)
      const inWindow = mod(t, 16) - team * 8
      const moved = windows * 8 + Math.max(0, Math.min(8, inWindow))
      x = start - (k >> 1) * 3 - team + Math.floor((moved * go) / (period * 0.45))
      moving = inWindow >= 0 && inWindow < 8
    }
    x = Math.min(x, stop - (k >> 1))
    if (x >= stop - (k >> 1)) moving = false
    if (x > front.x) {
      front.x = x
      front.y = row
    }
    if (x < 0 || x >= W) continue
    if (moving) {
      stamp(grid, x, row, mod(tick + k, 2) === 0 ? 'λ' : 'Λ', { color: s(FIGURE) })
    } else {
      stamp(grid, x, row, '▃', { color: s(FIGURE) })
      // The team on the ground gives covering fire at the hedge.
      if (intensity >= 1 && blink(tick, [0, 7, 5, 4][intensity] as number, k * 5 + 1)) {
        stamp(grid, x + 1, row, '‐', { color: FLASH, bold: true })
        const aim = hedgeAt(k + Math.floor(tick / 6))
        const end = intensity >= 2 ? Math.min(aim.x, sx0 + 1) : aim.x
        tracer(grid, x + 2, row, end, aim.y, 1, blocOf('pax').tracer, 2)
      }
    }
  }

  // Fire from the hedge: a lone shot when calm, more and more once the fight is on.
  const shooters = [1, 2, 4, 6][intensity] as number
  const every = [44, 12, 8, 6][intensity] as number
  for (let k = 0; k < shooters; k += 1) {
    const at = hedgeAt(k * 11 + 3)
    const tt = mod(tick + (hash(k * 19 + 5) % every), every)
    const toX = intensity >= 2 ? sx1 : Math.max(0, front.x + 2 + (hash(Math.floor(tick / every) + k) % 6))
    if (tt === 0) flash(grid, at.x, at.y, 0)
    if (tt < 2) tracer(grid, at.x - 1, at.y, toX, mid >= 0 ? mid : near, (tt + 1) / 2, blocOf('gec').tracer, 3)
    else if (tt === 2 && intensity >= 2) stamp(grid, sx1, mid >= 0 ? mid : near, '·', { color: FLASH_HOT })
  }

  // Mortar hits in the field under heavy assault.
  if (intensity >= 3) {
    const tt = mod(tick + 2, 10)
    const mx = Math.round(W * (0.3 + 0.2 * ((hash(Math.floor((tick + 2) / 10)) % 100) / 100)))
    const row = mid >= 0 ? mid : near
    if (tt < 3) flash(grid, mx, row, tt, H >= 3 ? 2 : 1)
    else if (row >= 1) smoke(grid, mx, row - 1, tick, { puffs: 3, life: 7, rise: 0.5, drift: 0.4, seed: Math.floor((tick + 2) / 10) })
  }

  // A Corvid overhead under heavy assault, rockets into the hedge.
  if (intensity >= 3 && skyline >= 3) {
    const n = Array.from(CORVID).length
    const x = mod(tick, W + 20) - n
    const y = 2
    sprite(grid, x + 2, y - 1, [rotor(tick, 9)], { '━': { color: s(BARREL) }, '─': { color: s(BARREL) }, '╍': { color: s(BARREL) } })
    sprite(grid, x, y, [CORVID], { '╾': { color: s(blocOf('pax').hull[2]) }, '━': { color: s(blocOf('pax').hull[2]) }, '▂': { color: s(blocOf('pax').hull[1]) }, '▄': { color: s(blocOf('pax').hull[1]) }, '▆': { color: s(blocOf('pax').hull[1]) }, '▙': { color: s(blocOf('pax').hull[1]) }, '▖': { color: s('#9fb6bd') }, w: { ch: '▀', color: blocOf('pax').accent, bg: s(blocOf('pax').hull[1]) } })
    const rt = mod(tick, 8)
    if (rt < 2 && x + n < hx - 2 && x > 0) tracer(grid, x + n, y, hx + 1, top, (rt + 1) / 2, FLASH_HOT, 3)
  }

  // The burst: an IFV volley into the hedge, or a green signal flare from the squad.
  if (burst !== null) {
    if (phase % 2 === 0) {
      if (burst === 0) flash(grid, muzzle.x, muzzle.y, 0, H >= 3 ? 2 : 1)
      for (let k = 0; k < 3; k += 1) {
        const aim = hedgeAt(40 + k)
        if (burst <= 1) tracer(grid, muzzle.x, muzzle.y, aim.x, aim.y, (burst + 1) / 2 - k * 0.12, FLASH, 4)
        else if (burst <= 4) flash(grid, aim.x, aim.y, burst - 2)
      }
      if (burst <= 1) stamp(grid, muzzle.x + 1, muzzle.y, '✷', { color: FLASH_HOT, bold: true })
    } else {
      const fx = Math.max(1, Math.min(W - 3, front.x + 1))
      const fy = Math.max(0, front.y - 1 - burst)
      if (burst === 0) flash(grid, fx, front.y, 0)
      if (burst <= 1) {
        stamp(grid, fx - 1, fy, '·', { color: SIGNAL, bold: true })
        stamp(grid, fx, fy, burst === 0 ? '•' : '✶', { color: SIGNAL, bold: true })
        stamp(grid, fx + 1, fy, '·', { color: SIGNAL, bold: true })
        if (fy + 1 < H && fy + 1 !== front.y) stamp(grid, fx, fy + 1, '│', { color: SMOKE[4] })
      } else {
        for (let k = -1; k <= 1; k += 1) {
          stamp(grid, fx + k * (burst - 1), Math.max(0, front.y - 3 + Math.floor(burst / 3)), burst < 4 ? '✶' : '·', { color: SIGNAL, bold: burst < 4 })
        }
      }
    }
  }

  return grid.map((cells, r): BandRow => ({ key: `ia${r}`, cells }))
}
