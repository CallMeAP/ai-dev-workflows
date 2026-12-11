import { fill, hash } from '../cells'
import { blink, mod, stamp } from '../fx'
import type { Grid, Ink } from '../fx'
import { CONCRETE, dayPart, FLASH, FLASH_HOT, GEC, GEC_SOFT, MUTED, mix, PAX, PAX_SOFT, STEEL, TEXT, WATER } from '../palette'
import type { SceneBand } from '../scene'
import type { BandRow } from '../types'

// The commander view on Harrow Dam (GDD 10.3 mockup): the command post's
// battle map with the reservoir, the dam crest, the river, the five flags and
// both bases; PAX squads moving along their order paths, spotted GEC markers,
// the recon drone's circle and radio pulses from the post. A header with the
// tickets and the round clock, a squad list at wide widths and a radio line at
// the foot. Calm: squads hold, the drone circles. Busier: more orders, more
// spotted enemies, a contested flag, mortar missions and, under heavy assault,
// an artillery barrage on the Quarry and a gunship orbit. A finished turn
// sends a new order or a radio pulse.

const MAX_ROWS = 8
const SCREEN = '#141512'
const HEADER = '#1D1E1C'
const LAND = ['#262a22', '#2a2f26', '#23271f'] as const
const ROAD = '#3c4036'
const ORDER = FLASH_HOT
const ACK = '#8fbf7a'
const LABEL = '#cfccc0'

type Flag = { id: string; u: number; v: number; name: string }
const FLAGS: readonly Flag[] = [
  { id: 'A', u: 0.2, v: 0.32, name: 'RESERVOIR JETTY' },
  { id: 'B', u: 0.5, v: 0.42, name: 'DAM CREST' },
  { id: 'C', u: 0.66, v: 0.62, name: 'POWER STATION' },
  { id: 'D', u: 0.46, v: 0.9, name: 'LOWER TOWN' },
  { id: 'E', u: 0.86, v: 0.74, name: 'QUARRY' },
]
const SQUADS = ['ALPHA', 'BRAVO', 'CHARLIE', 'DELTA', 'ECHO', 'FOXTROT'] as const
const VERBS = ['ATTACK', 'DEFEND', 'MOVE', 'RECON', 'HOLD', 'ATTACK'] as const
const RADIO = [
  'COMMAND · ALPHA: B crest has one APC, need the drone',
  'COMMAND · RECON DRONE over C, 20 s',
  'COMMAND · BRAVO: flanking by the west spillway',
  'COMMAND · SUPPLY DROP at D4 approved',
  'COMMAND · CHARLIE holds the reservoir jetty',
  'COMMAND · DELTA: waypoint chain set, moving',
] as const

// One line of text in one look, cut at the right edge.
const text = (grid: Grid, x: number, y: number, words: string, ink: Ink): void => {
  Array.from(words).forEach((ch, i) => stamp(grid, x + i, y, ch, ink))
}

export const band: SceneBand = input => {
  const { columns: W, maxRows, tick, step, phase, intensity, burst, local } = input
  const H = Math.max(1, Math.min(maxRows, MAX_ROWS))
  const night = dayPart(local) === 'night'
  const dimmed = (c: string): string => (night ? mix(c, '#000000', 0.18) : c)

  // Rows: header on top, radio line at the foot when tall, the map between.
  const header = H >= 2 ? 0 : -1
  const ticker = H >= 4 ? H - 1 : -1
  const mapTop = header + 1
  const mapBottom = ticker >= 0 ? ticker - 1 : H - 1
  const mapH = mapBottom - mapTop + 1
  // A squad list on the right at wide widths.
  const panelW = W >= 100 && mapH >= 3 ? Math.min(34, Math.round(W * 0.24)) : 0
  const mapX0 = 1
  const mapX1 = W - panelW - (panelW > 0 ? 2 : 1)
  const mapW = mapX1 - mapX0 + 1
  const at = (u: number, v: number): [number, number] => [mapX0 + Math.round(u * (mapW - 1)), mapTop + Math.round(v * (mapH - 1))]

  const grid: Grid = Array.from({ length: H }, () => fill(W, { ch: ' ', bg: SCREEN }))

  // The battle map: land in soft facets, a faint grid every 200 m.
  for (let y = mapTop; y <= mapBottom; y += 1) {
    for (let x = mapX0; x <= mapX1; x += 1) {
      const facet = Math.floor((x + y * 3 + (hash(Math.floor(x / 6) + y * 17) % 4)) / 7) % 3
      const gridLine = mod(x - mapX0, 10) === 0
      grid[y]![x] = { ch: gridLine ? '┊' : ' ', color: '#33372e', bg: dimmed(LAND[facet]!) }
    }
  }
  const inMap = (x: number, y: number): boolean => x >= mapX0 && x <= mapX1 && y >= mapTop && y <= mapBottom
  // A map cell that holds no marker yet: open land, water, a grid line or a road dot.
  const open = (x: number, y: number): boolean => inMap(x, y) && ' ┊~·'.includes(grid[y]![x]!.ch)

  // The reservoir, upper left, and the river from the dam down to the foot.
  for (let y = mapTop; y <= mapBottom; y += 1) {
    const v = mapH <= 1 ? 0.42 : (y - mapTop) / (mapH - 1)
    const shore = v < 0.5 ? 0.4 - v * 0.55 + 0.03 * Math.sin(v * 11) : -1
    for (let x = mapX0; x <= mapX1; x += 1) {
      const u = (x - mapX0) / Math.max(1, mapW - 1)
      if (u < shore) stamp(grid, x, y, mod(x + y * 3 + Math.floor(step / 2), 11) === 0 ? '~' : ' ', { color: WATER[0], bg: dimmed(WATER[2]), dim: true })
    }
    if (v > 0.45) {
      const rx = 0.5 + 0.04 * Math.sin(v * 7)
      const [x] = at(rx, v)
      stamp(grid, x, y, ' ', { bg: dimmed(WATER[2]) })
      if (mapW >= 60) stamp(grid, x + 1, y, ' ', { bg: dimmed(WATER[3]) })
    }
  }
  // The dam crest: a light bar across the outlet, when the map has room for it.
  if (mapH >= 3) {
    const [x0, y] = at(0.38, 0.45)
    const [x1] = at(0.62, 0.45)
    for (let x = x0; x <= x1; x += 1) stamp(grid, x, y, '▀', { color: dimmed(CONCRETE[1]) })
  }
  // Roads: from the PAX base north to A and B, from the GEC base south to D and E.
  const road = (u0: number, v0: number, u1: number, v1: number): void => {
    const n = Math.max(2, Math.round(Math.abs(u1 - u0) * mapW + Math.abs(v1 - v0) * mapH * 2))
    for (let i = 0; i <= n; i += 1) {
      const [x, y] = at(u0 + ((u1 - u0) * i) / n, v0 + ((v1 - v0) * i) / n)
      if (inMap(x, y) && ' ┊'.includes(grid[y]![x]!.ch) && grid[y]![x]!.bg !== dimmed(WATER[2])) stamp(grid, x, y, '·', { color: ROAD })
    }
  }
  if (mapH >= 3) {
    road(0.72, 0.04, 0.5, 0.4)
    road(0.5, 0.42, 0.22, 0.32)
    road(0.24, 0.97, 0.46, 0.9)
    road(0.46, 0.9, 0.86, 0.74)
    road(0.5, 0.42, 0.66, 0.62)
  }

  // The bases: PAX north, GEC south, as dashed boxes with their names.
  if (mapH >= 4) {
    const [px, py] = at(0.74, 0)
    const [gx, gy] = at(0.22, 1)
    text(grid, px - 4, py, 'PAX BASE', { color: PAX, bold: true })
    text(grid, gx - 4, gy, 'GEC BASE', { color: GEC, bold: true })
  }

  // Flags: owners shift over time; the busier, the more flags are contested.
  const owner = (k: number): 'pax' | 'gec' | 'mid' => {
    const h = hash(Math.floor(step / 20) * 5 + k)
    return k === 0 ? 'pax' : k === 3 ? 'gec' : h % 3 === 0 ? 'mid' : h % 3 === 1 ? 'pax' : 'gec'
  }
  const contested = (k: number): boolean => intensity >= 2 && (k === 1 || (intensity === 3 && k === 2))
  FLAGS.forEach((f, k) => {
    const [x, y] = mapH <= 1 ? [mapX0 + Math.round(((k + 0.5) * mapW) / FLAGS.length), mapTop] : at(f.u, f.v)
    const side = contested(k) ? (blink(tick, 2, k, 1) ? 'pax' : 'gec') : owner(k)
    const color = side === 'pax' ? PAX : side === 'gec' ? GEC : LABEL
    stamp(grid, x - 1, y, '[', { color: MUTED, bg: HEADER })
    stamp(grid, x, y, f.id, { color, bold: true, bg: HEADER })
    stamp(grid, x + 1, y, ']', { color: MUTED, bg: HEADER })
  })
  const flagAt = (k: number): [number, number] =>
    mapH <= 1 ? [mapX0 + Math.round(((k + 0.5) * mapW) / FLAGS.length), mapTop] : at(FLAGS[k]!.u, FLAGS[k]!.v)

  // Flag names when the map is roomy, drawn before the markers so they stay readable.
  if (mapW >= 90 && mapH >= 5) {
    FLAGS.forEach((f, k) => {
      const [x, y] = flagAt(k)
      Array.from(f.name).forEach((ch, i) => {
        if (open(x + 3 + i, y)) stamp(grid, x + 3 + i, y, ch, { color: dimmed(LABEL), dim: true })
      })
    })
  }

  // The recon drone: a dashed circle over a flag with the drone going round it.
  if (mapH >= 3) {
    const [cx, cy] = flagAt(2)
    const r = Math.max(1, Math.min(3, Math.floor(mapH / 2)))
    for (let a = 0; a < 24; a += 1) {
      const t = (a / 24) * Math.PI * 2
      const x = cx + Math.round(Math.cos(t) * r * 2.2)
      const y = cy + Math.round(Math.sin(t) * r)
      if (inMap(x, y) && a % 2 === 0 && grid[y]![x]!.ch === ' ') stamp(grid, x, y, '·', { color: PAX_SOFT, dim: true })
    }
    const t = (tick / 8) * Math.PI * 2 * 0.5
    stamp(grid, cx + Math.round(Math.cos(t) * r * 2.2), cy + Math.round(Math.sin(t) * r), '•', { color: PAX_SOFT, bold: true })
  }

  // Squads: they walk their order paths towards a flag; the busier, the more move.
  const moving = [2, 3, 5, 6][intensity] as number
  const squadAt: [number, number, number][] = []
  SQUADS.forEach((_, k) => {
    const goal = [1, 1, 0, 2, 2, 4][k] as number
    const [gx, gy] = flagAt(goal)
    const [sx, sy] = mapH <= 1 ? [mapX0 + Math.round(((k + 1) * mapW) / 7), mapTop] : at(0.5 + k * 0.06, 0.06 + (k % 3) * 0.06)
    const walking = k < moving
    const leg = 40 + k * 7
    const t = walking ? mod(Math.floor(tick / 2) + k * 9, leg) / leg : 0.15 + k * 0.05
    const x = Math.round(sx + (gx - sx) * t)
    const y = Math.round(sy + (gy - sy) * t)
    // The order path ahead: dashes towards the goal.
    if (walking && mapH >= 3) {
      const n = Math.max(2, Math.abs(gx - x) + Math.abs(gy - y) * 2)
      for (let i = 2; i < n; i += 2) {
        const ox = Math.round(x + ((gx - x) * i) / n)
        const oy = Math.round(y + ((gy - y) * i) / n)
        if (open(ox, oy)) stamp(grid, ox, oy, '╌', { color: mix(ORDER, '#000000', 0.35) })
      }
    }
    if (open(x, y) || grid[y]?.[x]?.ch === '╌') {
      stamp(grid, x, y, String(k + 1), { color: TEXT, bold: true, bg: mix(PAX, SCREEN, 0.55) })
      squadAt.push([x, y, k + 1])
    }
  })

  // Spotted enemies: more of them as the mood rises; a fresh spot blinks.
  const spotted = [1, 3, 5, 8][intensity] as number
  for (let k = 0; k < spotted; k += 1) {
    const round = Math.floor((step + k * 3) / 6)
    const u = 0.25 + (hash(round * 7 + k * 13) % 60) / 100
    const v = mapH <= 1 ? 0 : 0.5 + (hash(round * 11 + k * 5) % 45) / 100
    const [x, y] = at(u, v)
    if (open(x, y)) {
      const fresh = mod(step + k * 3, 6) === 0
      stamp(grid, x, y, '◆', { color: fresh && blink(tick, 2, k) ? GEC_SOFT : GEC, bold: true })
    }
  }

  // Radio pulses: rings from the command post at the top of the map, then
  // from a squad that answers.
  const ring = (cx: number, cy: number, r: number, color: string, bold: boolean): void => {
    const steps = Math.max(8, r * 10)
    for (let a = 0; a < steps; a += 1) {
      const t = (a / steps) * Math.PI * 2
      const x = cx + Math.round(Math.cos(t) * r * 2)
      const y = cy + Math.round(Math.sin(t) * r)
      if (open(x, y)) stamp(grid, x, y, r <= 1 ? '∘' : '·', { color, bold })
    }
  }
  const post = at(0.5, 0.02)
  const pulseEvery = [10, 8, 6, 4][intensity] as number
  const pr = mod(tick, pulseEvery)
  if (mapH >= 3 && pr < 4) ring(post[0], post[1], pr + 1, mix(PAX_SOFT, SCREEN, pr * 0.2), false)
  if (squadAt.length > 0 && mapH >= 3) {
    const k = Math.floor(tick / pulseEvery) % squadAt.length
    const [sx, sy] = squadAt[k]!
    const r2 = mod(tick + 2, pulseEvery)
    if (r2 < 2) ring(sx, sy, r2 + 1, ACK, false)
  }

  // Fire support from a firefight on: mortar missions on a squad leader's mark;
  // under heavy assault an artillery barrage on the Quarry and a gunship orbit.
  if (intensity >= 2) {
    const [mx, my] = flagAt(2)
    const t = mod(tick, 6)
    const x = mx + ((hash(Math.floor(tick / 6)) % 7) - 3)
    if (t < 2 && open(x, my + 1 <= mapBottom ? my + 1 : my)) stamp(grid, x, my + 1 <= mapBottom ? my + 1 : my, t === 0 ? '✶' : '✷', { color: FLASH_HOT, bold: true })
  }
  if (intensity === 3) {
    const [ex, ey] = flagAt(4)
    for (let k = 0; k < 4; k += 1) {
      const t = mod(tick + k * 2, 5)
      const x = ex - 3 + (hash(Math.floor((tick + k * 2) / 5) * 3 + k) % 7)
      const y = ey + ((hash(k + Math.floor(tick / 5)) % 3) - 1)
      if (t < 2 && open(x, y)) stamp(grid, x, y, t === 0 ? '✶' : '✷', { color: t === 0 ? FLASH : FLASH_HOT, bold: true })
    }
    if (mapH >= 4) {
      const [bx, by] = flagAt(1)
      const t = (tick / 12) * Math.PI * 2
      const x = bx + Math.round(Math.cos(t) * 8)
      const y = by + Math.round(Math.sin(t) * 2)
      if (inMap(x, y)) stamp(grid, x, y, '◈', { color: PAX_SOFT, bold: true })
    }
    if (mapW >= 60 && mapH >= 4 && blink(tick, 4, 1, 2)) {
      const [rx, ry] = flagAt(2)
      text(grid, rx + 3, Math.min(mapBottom, ry + 1), 'RADAR LOST', { color: GEC_SOFT, bold: true })
    }
  }

  // The header: post name, tickets with the flag row, and the round clock.
  if (header >= 0) {
    for (let x = 0; x < W; x += 1) stamp(grid, x, header, ' ', { bg: HEADER })
    const left = W >= 80 ? 'STAHLGRAT · COMMAND POST · HARROW DAM' : W >= 40 ? 'COMMAND POST · HARROW DAM' : 'CMD · HARROW DAM'
    const live = blink(tick, 4, 0, 2)
    stamp(grid, 0, header, live ? '◉' : '○', { color: live ? ACK : MUTED, bold: live })
    text(grid, 2, header, left, { color: LABEL, bold: true })
    const pax = 412 - Math.floor(tick / [40, 24, 14, 9][intensity]!) % 300
    const gec = 389 - Math.floor(tick / [44, 22, 12, 8][intensity]!) % 300
    const tickets = `PAX ${pax}  ${'ABCDE'}  ${gec} GEC`
    const clockS = Math.max(0, 1200 - Math.floor((tick * 3) / 4) % 1200)
    const clock = `${String(Math.floor(clockS / 60)).padStart(2, '0')}:${String(clockS % 60).padStart(2, '0')}`
    const tx = W >= 100 ? Math.max(Math.round(W * 0.5) - 10, 42) : W >= 64 ? W - tickets.length - 8 : -1
    if (tx > left.length + 3) {
      text(grid, tx, header, tickets, { color: MUTED })
      text(grid, tx, header, 'PAX', { color: PAX, bold: true })
      text(grid, tx + tickets.length - 3, header, 'GEC', { color: GEC, bold: true })
      FLAGS.forEach((_, k) => {
        const side = contested(k) ? (blink(tick, 2, k, 1) ? 'pax' : 'gec') : owner(k)
        stamp(grid, tx + 4 + String(pax).length + 2 + k, header, 'ABCDE'[k]!, { color: side === 'pax' ? PAX : side === 'gec' ? GEC : LABEL, bold: true })
      })
    }
    if (W >= 40) text(grid, W - 6, header, clock, { color: TEXT, bold: true })
  }

  // The squad list at wide widths: squad, order, answer.
  if (panelW > 0) {
    const px = W - panelW
    for (let y = mapTop; y <= mapBottom; y += 1) {
      for (let x = px - 1; x < W; x += 1) stamp(grid, x, y, x === px - 1 ? '│' : ' ', { color: STEEL[3], bg: HEADER })
    }
    text(grid, px, mapTop, 'SQUADS AND ORDERS', { color: MUTED, bold: true })
    for (let k = 0; k < Math.min(SQUADS.length, mapH - 1); k += 1) {
      const y = mapTop + 1 + k
      const goal = 'BBACCE'[k]!
      const state = (hash(Math.floor(step / 4) * 7 + k) + intensity) % 4
      const answer = k >= moving ? 'HOLD' : state === 0 ? 'SENT' : state === 1 ? 'QUEUED' : 'ACK'
      text(grid, px, y, `${k + 1} ${SQUADS[k]}`, { color: TEXT, bold: true })
      text(grid, px + 11, y, `${VERBS[k]} ${goal}`, { color: ORDER })
      text(grid, W - answer.length - 1, y, answer, { color: answer === 'ACK' ? ACK : answer === 'SENT' ? FLASH_HOT : MUTED, bold: answer !== 'HOLD' })
    }
  }

  // The radio line at the foot: the last message, typed out a little at a time.
  if (ticker >= 0) {
    for (let x = 0; x < W; x += 1) stamp(grid, x, ticker, ' ', { bg: HEADER })
    const msg = RADIO[Math.floor(step / 5) % RADIO.length]!
    const shown = Math.min(msg.length, (mod(step, 5) * 4 + 1) * 6 + mod(tick, 4) * 6)
    stamp(grid, 0, ticker, blink(tick, 3, 2, 1) ? '◉' : '◎', { color: PAX_SOFT, bold: true })
    text(grid, 2, ticker, msg.slice(0, Math.min(shown, W - 3)), { color: LABEL })
  }

  // The burst after a finished turn: a new order drawn to a flag, or a radio
  // pulse from the post that the squads answer.
  if (burst !== null) {
    // The banner sits right of the tickets when wide, else it covers the post name.
    const banner = (label: string, bg: string): void => {
      if (W >= 100) {
        text(grid, Math.max(Math.round(W * 0.5) - 10, 42) + 27, header, label, { color: SCREEN, bg, bold: true })
        return
      }
      const end = W >= 64 ? W - 34 : W - 7
      for (let x = 2; x < end; x += 1) stamp(grid, x, header, ' ', { bg: HEADER })
      text(grid, 2, header, label, { color: SCREEN, bg, bold: true })
    }
    if (phase % 2 === 0) {
      const [sx, sy] = squadAt[0] ?? [mapX0 + 2, mapTop]
      const [gx, gy] = flagAt(4)
      const n = Math.max(2, Math.abs(gx - sx) + Math.abs(gy - sy) * 2)
      const reach = Math.min(n, Math.round((n * (burst + 1)) / 3))
      for (let i = 1; i <= Math.min(reach, n - 2); i += 1) {
        const x = Math.round(sx + ((gx - sx) * i) / n)
        const y = Math.round(sy + ((gy - sy) * i) / n)
        if (inMap(x, y) && !'[]ABCDE'.includes(grid[y]![x]!.ch)) stamp(grid, x, y, '━', { color: ORDER, bold: true })
      }
      if (burst <= 2) {
        stamp(grid, gx, gy, 'E', { color: FLASH, bold: true, bg: mix(ORDER, SCREEN, 0.5) })
        if (header >= 0 && W >= 40) banner(' ORDER SENT ', ORDER)
        else stamp(grid, gx - 1, gy, '▸', { color: ORDER, bold: true })
      }
    } else {
      const [cx, cy] = mapH >= 3 ? post : [mapX0 + 2, mapTop]
      ring(cx, cy, burst + 1, burst <= 1 ? PAX_SOFT : mix(PAX_SOFT, SCREEN, 0.4), true)
      stamp(grid, cx, cy, '◉', { color: PAX_SOFT, bold: true })
      if (burst <= 2) {
        squadAt.forEach(([x, y, n]) => stamp(grid, x, y, String(n), { color: SCREEN, bg: ACK, bold: true }))
        if (header >= 0 && W >= 40) banner(' ALL ACK ', ACK)
      }
    }
  }

  return grid.map((cells, r): BandRow => ({ key: `cm${r}`, cells }))
}
