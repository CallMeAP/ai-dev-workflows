import { fill, hash } from '../cells'
import { behind, blink, flash, mirror, mod, rotor, smoke, sprite, stamp, tracer } from '../fx'
import type { Grid, Ink } from '../fx'
import { BARREL, blocOf, dayPart, FLASH, FLASH_HOT, FOAM, LAMP, mix, SAND, SKY, SMOKE, STEEL, WATER } from '../palette'
import type { DayPart } from '../palette'
import type { SceneBand } from '../scene'
import type { BandRow } from '../types'

// The PAX carrier (LHD class) off Saltspur Atoll at dawn (GDD maps v5). Bottom
// up: the sea swell, the hull with its well deck, the flight deck with a
// Drayman HT-4, a Plover UT-6 and a Corvid VK-9 on their spots, a Godwit SJ-6
// on the bow, the island with its radar; the sun rising behind the atoll.
// Calm: rotors still, one spooling up, deck crew lights. Busier: helicopters
// lift off and come back, a Mudlark HL-5 leaves the well deck, the Godwit
// launches, Skerry PB-10 boats race past, flashes over the atoll. A finished
// turn launches the Godwit or fires a decoy salvo from the island.

const MAX_ROWS = 8
// Dawn sky, top to horizon.
const DAWN = ['#232838', '#33344a', '#4f4258', '#7a5560', '#b0705e', '#e09a68'] as const
const SUN = '#ffd08a'
const DECK = '#2c2f31'
const HULL = ['#5a5f63', '#4a4e52', '#3a3d40'] as const
const ISLAND = '#5f6468'
const BOOT = '#3b2e2c'
const GREEN = '#7ee08a'
const RED_LAMP = '#ff6a5a'

// Morning brightens the dawn, a dark clock darkens it.
const tone = (color: string, part: DayPart): string =>
  part === 'night' ? mix(color, '#0b0c0e', 0.45) : part === 'day' ? mix(color, '#9aa3aa', 0.12) : color

const skyAt = (part: DayPart, r: number, n: number): string => {
  const base = DAWN[n <= 1 ? DAWN.length - 1 : Math.round((r * (DAWN.length - 1)) / (n - 1))] as string

  return part === 'night' ? mix(base, SKY.night[Math.min(5, r)] as string, 0.5) : part === 'day' ? mix(base, SKY.day[Math.min(5, r + 1)] as string, 0.35) : base
}

// Aircraft facing right; parked helicopters face the stern (left).
const PLOVER = 't━━━▄▟█w█▙g'
const CORVID = 't━━━━▂▄w▆▙g'
const DRAYMAN = '▟███w███▙g'
const GODWIT = '▗▄▆▆m▇▄▶'

const ink = (part: DayPart, tick: number): Record<string, Ink> => {
  const { accent, hull } = blocOf('pax')
  const h1 = tone(hull[1], part)
  const h2 = tone(hull[2], part)

  return {
    t: { ch: tick % 2 === 0 ? '┼' : '╳', color: tone(BARREL, part) },
    '━': { color: h2 },
    '▂': { color: h1 },
    '▄': { color: h1 },
    '▆': { color: h1 },
    '▟': { color: h1 },
    '▙': { color: h1 },
    '█': { color: h1 },
    w: { ch: '▀', color: accent, bg: h1 },
    g: { ch: '▗', color: tone('#9fb6bd', part) },
  }
}

const jetInk = (part: DayPart): Record<string, Ink> => ({
  '▗': { color: tone(STEEL[4], part) },
  '▄': { color: tone(STEEL[5], part) },
  '▆': { color: tone(STEEL[5], part) },
  '▇': { color: tone(STEEL[5], part) },
  m: { ch: '▇', color: blocOf('pax').accent },
  '▶': { color: tone(STEEL[5], part) },
})

// Blades for a parked or flying helicopter: 0 still, 1 turning slowly, 2 full speed.
const blades = (level: number, tick: number, width: number): string => {
  const half = Math.floor(width / 2)
  if (level === 0) return `╶${'─'.repeat(half - 1)}┼${'─'.repeat(width - half - 2)}╴`
  if (level === 1) return tick % 2 === 0 ? `${'─'.repeat(half)}┼${'─'.repeat(width - half - 1)}` : `${'╶─╴'.repeat(Math.ceil(width / 3))}`.slice(0, width)

  return rotor(tick, width)
}

// Where a helicopter is along its lift-off cycle: spool up, lift, fly off to the
// left, come back and settle. dx is cells from the spot, lift is rows up.
const flight = (t: number, period: number, maxLift: number): { dx: number; lift: number; level: number } => {
  if (t < 8) return { dx: 0, lift: 0, level: t < 3 ? 1 : 2 }
  if (t < 12) return { dx: 0, lift: Math.min(maxLift, t - 7), level: 2 }
  if (t < period - 16) return { dx: -(t - 11) * 2, lift: maxLift, level: 2 }
  if (t < period - 4) return { dx: -(period - 4 - t) * 2, lift: Math.min(maxLift, Math.ceil((period - 4 - t) / 3)), level: 2 }

  return { dx: 0, lift: 0, level: 1 }
}

export const band: SceneBand = input => {
  const { columns: W, maxRows, tick, step, phase, intensity, burst, local } = input
  const H = Math.max(1, Math.min(maxRows, MAX_ROWS))
  const part = dayPart(local)
  const t = (c: string): string => tone(c, part)

  // Rows from the bottom: sea, hull, flight deck, aircraft on it, sky.
  const sea = H >= 3 ? H - 1 : -1
  const hullRow = H >= 4 ? H - 2 : -1
  const deck = H >= 4 ? H - 3 : H >= 3 ? H - 2 : H - 1
  const horizon = deck - 1
  const skyN = Math.max(1, deck)
  const grid: Grid = []

  for (let r = 0; r < H; r += 1) {
    grid.push(fill(W, { ch: ' ', bg: skyAt(part, Math.min(r, skyN - 1), skyN) }))
  }

  // Places, as columns.
  const sL = Math.round(W * 0.14)
  const sR = W - 2
  const sunX = Math.max(2, Math.round(W * 0.07))
  const islandX = Math.round(W * 0.6)
  const iw = Math.max(4, Math.round(W * 0.08))
  const spots = [sL + 2, Math.round(W * 0.3), Math.round(W * 0.45)]
  const bow = Math.round(W * 0.74)

  // Water colours tinted by the dawn, and the sun's path across the swell.
  const waters = WATER.map(c => t(mix(c, '#b0705e', 0.12)))
  const crests = waters.map(c => t(mix(c, FOAM, 0.25)))
  const glints = [0, 1, 2, 3].map(d => t(mix(SUN, '#ff9a5a', d * 0.25)))
  const waterAt = (k: number): string => waters[k] as string
  const glint = (x: number, r: number): boolean => Math.abs(x - sunX - (r - horizon)) <= 1 + Math.floor((r - horizon) / 2) && hash(x * 7 + r * 13 + tick) % 3 !== 0

  // A few thin clouds lit from below.
  if (horizon >= 2) {
    for (let x = 0; x < W; x += 1) {
      const u = x + Math.floor(step / 4)
      if (Math.sin(u * 0.17) + 0.5 * Math.sin(u * 0.41 + 2) > 1.05) stamp(grid, x, 1, '▂', { color: t('#c98a72') })
      if (horizon >= 3 && Math.sin(u * 0.09 + 4) > 0.8) stamp(grid, x, 0, '▁', { color: t('#6a5468') })
    }
  }

  // The horizon: the far sea, the sun on it, Saltspur Atoll low on the left.
  if (horizon >= 0) {
    for (let x = 0; x < W; x += 1) stamp(grid, x, horizon, '▄', { color: waterAt(2) })
    stamp(grid, sunX, horizon, '▄', { color: SUN, bg: mix(behind(grid, sunX, horizon), SUN, 0.45), bold: true })
    for (const d of [-2, -1, 1, 2]) {
      stamp(grid, sunX + d, horizon, '▄', { color: mix(waterAt(2), SUN, Math.abs(d) === 1 ? 0.6 : 0.3), bg: mix(behind(grid, sunX + d, horizon), SUN, Math.abs(d) === 1 ? 0.3 : 0.15) })
    }
    if (horizon >= 1) stamp(grid, sunX, horizon - 1, ' ', { bg: mix(behind(grid, sunX, horizon - 1), SUN, 0.18) })
    if (W >= 60) {
      const ax = sunX + 4
      sprite(grid, ax, horizon, ['▂▃▃▂▁▂'], { '▂': { color: t(SAND[3]) }, '▃': { color: t(SAND[3]) }, '▁': { color: t(SAND[3]) } })
      if (intensity >= 2) {
        const f = mod(tick, 5)
        const fx = ax + (hash(Math.floor(tick / 5)) % 6)
        if (f < 2) stamp(grid, fx, horizon, f === 0 ? '✶' : '·', { color: FLASH_HOT, bold: f === 0 })
        if (intensity >= 3 && horizon >= 1) tracer(grid, ax + 2, horizon, ax + 6, horizon - 1, mod(tick, 4) / 3, blocOf('gec').tracer, 2)
      }
    }
  }

  // The sea: rolling swell, the sun's glitter, the bow wave and wake.
  for (let r = deck; r < H; r += 1) {
    if (r < 0) continue
    const k = Math.min(3, 1 + (r - deck))
    for (let x = 0; x < W; x += 1) {
      const swell = mod(x + Math.floor(tick / 2) + r * 3, 9)
      const ch = swell === 0 ? '▁' : swell === 1 ? '▂' : swell === 5 ? '˜' : ' '
      stamp(grid, x, r, ch, { color: crests[k] as string, bg: waterAt(k) })
      if (glint(x, r)) stamp(grid, x, r, '─', { color: glints[Math.min(3, r - deck)] as string, bg: waterAt(k) })
    }
  }

  // The hull: grey sides, a dark boot line, the open well deck at the stern.
  if (hullRow >= 0) {
    for (let x = sL; x < sR; x += 1) stamp(grid, x, hullRow, x === sR - 1 ? '◤' : '▀', { color: t(HULL[1]), bg: t(BOOT) })
    stamp(grid, sR - 1, hullRow, '◤', { color: t(HULL[1]), bg: waterAt(2) })
    stamp(grid, sL, hullRow, '▐', { color: t(HULL[2]), bg: t('#101214') })
    stamp(grid, sL + 1, hullRow, ' ', { bg: t('#101214') })
    if (sea >= 0) {
      for (let k = 0; k < 4; k += 1) {
        stamp(grid, sR - 1 + k, sea, mod(tick + k, 3) === 0 ? '˜' : '~', { color: FOAM, bold: k === 0 })
      }
    }
  }

  // The flight deck: dark, a dashed centre line, spot marks, edge lights.
  for (let x = sL; x <= sR; x += 1) {
    const dash = mod(x, 8) < 3
    stamp(grid, x, deck, dash ? '╌' : ' ', { color: t('#d9d6cc'), bg: t(DECK), dim: true })
  }
  stamp(grid, sR, deck, '◤', { color: t(DECK), bg: hullRow >= 0 ? waterAt(1) : t(DECK) })
  for (let x = sL + 1; x < sR; x += 5) {
    if (!(x >= islandX && x < islandX + iw)) {
      const lamp = part === 'day' ? '#6f7a6a' : blink(tick + Math.floor(x / 5), 6, 0, 5) ? GREEN : '#3a5a3e'
      stamp(grid, x, deck, '·', { color: lamp, bg: t(DECK), bold: part !== 'day' })
    }
  }
  spots.forEach(x => stamp(grid, x + 4, deck, '◯', { color: t('#c9c39a'), bg: t(DECK), dim: true }))

  // The island: block with lit windows, the mast, the turning radar.
  const islandTop = Math.max(0, deck - 3)
  for (let r = islandTop; r < deck; r += 1) {
    for (let x = islandX; x < islandX + iw; x += 1) {
      const win = r === deck - 2 && mod(x - islandX, 2) === 1
      stamp(grid, x, r, win ? '▪' : ' ', { color: part === 'day' ? '#2a2f33' : LAMP, bg: t(r === islandTop ? HULL[0] : ISLAND) })
    }
  }
  if (deck >= 1) {
    const mx = islandX + Math.floor(iw / 2)
    const radar = ['─', '╲', '│', '╱'][mod(tick, 4)] as string
    if (islandTop >= 1) {
      stamp(grid, mx, islandTop - 1, '┃', { color: t(STEEL[4]) })
      stamp(grid, mx + 1, islandTop - 1, radar, { color: t(STEEL[5]) })
      if (islandTop >= 2) stamp(grid, mx, islandTop - 2, blink(tick, 4, 3, 2) ? '•' : '·', { color: RED_LAMP, bold: true })
    } else {
      stamp(grid, mx + 1, islandTop, radar, { color: t(STEEL[5]) })
    }
  }

  // Helicopters on their spots, spooling up and lifting off with the mood.
  const maxLift = Math.max(0, deck - 3)
  type Bird = { body: string; spot: number; period: number; seed: number; from: number; twin?: boolean }
  const all: Bird[] = [
    { body: DRAYMAN, spot: spots[0] as number, period: 72, seed: 30, from: 3, twin: true },
    { body: PLOVER, spot: spots[1] as number, period: 56, seed: 0, from: 1 },
    { body: CORVID, spot: spots[2] as number, period: 48, seed: 20, from: 2 },
  ]
  // A narrow band has room for the Plover alone.
  const birds = W < 50 ? [{ ...(all[1] as Bird), spot: sL + 1 }] : all
  const tipLight = part === 'day' ? '#d9d6cc' : FLASH_HOT
  // On a narrow band keep only the spots that fit side by side before the island.
  let free = 0
  for (const b of birds) {
    const n = Array.from(b.body).length
    if (b.spot - 2 < free || (b.spot + n > islandX && W >= 50)) continue
    free = b.spot + n + 1
    let dx = 0
    let lift = 0
    let level = 0
    if (intensity >= b.from && maxLift >= 1) {
      const f = flight(mod(tick + b.seed, b.period), b.period, maxLift)
      dx = f.dx
      lift = f.lift
      level = f.level
    } else if (intensity >= b.from) {
      level = 2
    } else if (b.from === 1 || intensity >= b.from - 1) {
      level = blink(tick, 16, b.seed, 10) ? 1 : 0
    }
    const x = b.spot + dx
    const y = deck >= 1 ? deck - 1 - lift : deck
    const lines = mirror([b.body])
    if (lift > 0 && y + 1 <= deck) {
      for (let k = -2; k < n + 2; k += 2) stamp(grid, x + k + (tick % 2), deck, '·', { color: t('#9a9c94'), dim: true })
    }
    sprite(grid, x, y, lines, ink(part, tick))
    if (y >= 1) {
      const w = b.twin === true ? 7 : 9
      const hubs = b.twin === true ? [x + 1, x + n - 2] : [x + n - 1 - Math.round(n * 0.6)]
      for (const hub of hubs) {
        const s = blades(level, tick, w)
        sprite(grid, hub - Math.floor(w / 2), y - 1, [s], { '━': { color: t(BARREL) }, '─': { color: t(BARREL) }, '╍': { color: t(BARREL) }, '╶': { color: t(BARREL) }, '╴': { color: t(BARREL) }, '┼': { color: t(STEEL[4]) } })
        if (level === 2 && blink(tick, 2, hub)) {
          stamp(grid, hub - Math.floor(w / 2), y - 1, '·', { color: tipLight, bold: true })
          stamp(grid, hub - Math.floor(w / 2) + w - 1, y - 1, '·', { color: tipLight, bold: true })
        }
      }
    }
    if (part !== 'day' && level > 0 && blink(tick, 3, n)) stamp(grid, x + n - 1, y, '•', { color: RED_LAMP, bold: true })

    // Deck crew by the spot: two lit wands signalling while the rotors turn.
    if (lift === 0 && level > 0 && deck >= 0) {
      const wave = mod(tick, 2) === 0
      stamp(grid, x - 2, deck, wave ? '╲' : '│', { color: LAMP, bg: t(DECK), bold: part !== 'day' })
      stamp(grid, x - 1, deck, wave ? '╱' : '│', { color: LAMP, bg: t(DECK), bold: part !== 'day' })
    } else if (deck >= 0) {
      stamp(grid, x - 1, deck, '¦', { color: GREEN, bg: t(DECK), dim: true })
    }
  }

  // The Godwit on the bow: launches from a firefight on, or with the burst.
  const jetFits = bow + 9 <= sR && bow > free
  const jetLaunch = burst !== null && phase % 2 === 0 && jetFits
  const jt = jetLaunch ? (burst ?? 0) + 6 : intensity >= 2 ? mod(tick + 9, 40) : 0
  const jx = bow + (jt >= 6 ? (jt - 5) * (jt - 5) : 0)
  const jy = jt >= 9 ? Math.max(0, deck - 1 - (jt - 8)) : deck >= 1 ? deck - 1 : deck
  if (jetFits && (jt < 14 || jt > 30)) {
    const at = jt > 30 ? bow : jx
    sprite(grid, at, jt > 30 ? (deck >= 1 ? deck - 1 : deck) : jy, [GODWIT], jetInk(part))
    if (jt >= 3 && jt < 14) {
      // Exhaust: a heat shimmer while it waits, a bright flash as it rolls.
      const ex = at - 1
      if (jt < 6) stamp(grid, ex, jy, '░', { color: t('#c9a98a') })
      else flash(grid, ex, jy, jt === 6 ? 0 : 1)
      if (jt >= 7 && jt < 12) tracer(grid, bow - 1, deck >= 1 ? deck - 1 : deck, ex - 1, jy, 1, FLASH_HOT, Math.min(4, ex - bow))
    }
  }

  // Launch lights chase along the bow while the burst launch runs.
  if (jetLaunch && (burst ?? 0) <= 2) {
    for (let x = Math.max(sL, bow - 9) + mod(tick, 2); x < bow - 1; x += 2) stamp(grid, x, deck, '•', { color: GREEN, bg: t(DECK), bold: true })
  }

  // The Mudlark leaving the well deck, spray behind it, from contact on.
  if (intensity >= 1 && sea >= 0) {
    const period = W + 24
    const x = sL - mod(tick + 7, period)
    if (x > -8) {
      sprite(grid, x, sea, ['▗▄█▀█▄▖'], { '▗': { color: t(HULL[2]) }, '▄': { color: t(HULL[0]) }, '█': { color: t(HULL[1]) }, '▀': { color: t(STEEL[4]) }, '▖': { color: t(HULL[2]) } })
      for (let k = 1; k <= 5; k += 1) stamp(grid, x + 7 + k, sea, k % 2 === 0 ? '≈' : '˜', { color: FOAM, dim: k > 3 })
    }
  }

  // Skerry boats racing past with long wakes under heavy assault (one from a firefight on).
  const boats = intensity >= 3 ? 2 : intensity >= 2 ? 1 : 0
  for (let k = 0; k < boats && sea >= 0; k += 1) {
    const period = Math.round(W / 2) + 20
    const x = W - mod(tick * 2 + k * 31, period * 2)
    sprite(grid, x, sea, ['◢▄▄▟▆▖'], { '◢': { color: t(HULL[1]) }, '▄': { color: t(HULL[1]) }, '▟': { color: t(HULL[0]) }, '▆': { color: blocOf('pax').accent }, '▖': { color: t(HULL[2]) } })
    for (let d = 6; d < 14; d += 1) stamp(grid, x + d, sea, d < 9 ? '≈' : '~', { color: FOAM, bold: d === 6, dim: d > 10 })
  }

  // A pair of jets high over the atoll and AA on the horizon under heavy assault.
  if (intensity >= 3 && horizon >= 2) {
    const x = mod(tick * 3, W + 30) - 10
    sprite(grid, x, 0, ['▁▂▄▆▶'], { '▁': { color: STEEL[4], dim: true }, '▂': { color: STEEL[4] }, '▄': { color: STEEL[5] }, '▆': { color: STEEL[5] }, '▶': { color: STEEL[5] } })
    smoke(grid, Math.max(1, sunX + 6), horizon - 1, tick, { puffs: 3, life: 8, rise: 0.4, drift: 0.3, seed: 12 })
  }

  // The burst's decoy salvo: flares climbing from the island.
  if (burst !== null && !jetLaunch) {
    const ox = islandX + Math.floor(iw / 2)
    const oy = islandTop
    if (burst === 0) flash(grid, ox, oy, 0, H >= 3 ? 2 : 1)
    for (let k = 0; k < 3; k += 1) {
      const fx = ox + (k - 1) * (burst + 1) * 2
      const fy = Math.max(0, oy - Math.floor((burst + 1) / 2))
      stamp(grid, fx, fy, burst < 3 ? '✶' : '•', { color: burst < 3 ? FLASH : FLASH_HOT, bold: true })
      if (burst > 0 && fy + 1 < H) stamp(grid, fx - Math.sign(k - 1), fy + 1, '·', { color: SMOKE[4] })
    }
  }

  return grid.map((cells, r): BandRow => ({ key: `cd${r}`, cells }))
}
