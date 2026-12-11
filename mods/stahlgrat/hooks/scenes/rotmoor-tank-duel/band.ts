import { fill, hash } from '../cells'
import { blink, flash, mirror, mod, rotor, smoke, sprite, stamp, tracer, widthOf } from '../fx'
import type { Grid, Ink } from '../fx'
import { BARREL, blocOf, CONCRETE, dayPart, FIRE, FLASH, FLASH_HOT, LAMP, mix, MUD, skyOf, SMOKE, STEEL, TRACER_GEC, TRACER_PAX, TRACK, TUNDRA } from '../palette'
import type { Bloc, DayPart } from '../palette'
import type { SceneBand } from '../scene'
import type { BandRow } from '../types'

// Rotmoor Line (map layout v5.1): the moor below the forest ridge, late in the day.
// A PAX Stockade MBT-7 hull-down behind a berm on the left and a GEC Bergfried KT-9
// behind one on the right trade shots across the moor. Behind them the spruce ridge,
// Rotmoor church and the rail embankment, a low sun. Calm: both tanks idle and scan,
// a lone ranging shot. Busier: faster duels, IFVs on the moor, smoke, flares,
// artillery and attack helicopters on both sides. Shells miss: dirt and smoke only.

const MAX_ROWS = 8
const SPRUCE = ['#24362a', '#1d2c22', '#18241c'] as const
const HEATHER = '#7a5a6a'
const SUN = '#ffcf8a'
const CROW = '#1d1e1c'
const EYE = '#b04a3a'

// Late afternoon by day, true dusk, or night: the duel is always near sunset.
const glow = (part: DayPart): DayPart => (part === 'night' ? 'night' : 'dusk')
const shade = (color: string, part: DayPart): string =>
  part === 'night' ? mix(color, '#0b0c0e', 0.55) : part === 'dusk' ? mix(color, '#3a2a20', 0.25) : mix(color, '#3a2a20', 0.12)

// Stockade MBT-7 facing right: wide flat turret with a long bustle, skirts.
const STOCKADE = ['▗▄▆▆m▆▆▄━━━━', ' ▐hhhhhhhhh▌'] as const
const STOCKADE_LOW = ['▄▆m▆▄━━━'] as const
// Bergfried KT-9 facing right (mirrored for the left-facing GEC tank): low turret,
// reactive bricks, a red-eye box by the gun.
const BERGFRIED = ['  ▗▅m▅▅e━━━━', ' ▐hhhhhhhh▌ '] as const
const BERGFRIED_LOW = ['▄▅m▅e━━━'] as const
// IFVs on the moor in a firefight: Fieldguard IFV-3 and Riegel BKM-4.
const IFV = ['▗▄▆w▖━━'] as const
const RIEGEL = ['▗▅w▄▄◣━'] as const
// Attack helicopters: Corvid VK-9 (PAX) and Sturmfalke TK-7 (GEC), facing right.
const CORVID = '╾━━▂▄▟w▙╸'
const STURMFALKE = '╾━━▄▟█w▙╸'

const tankInk = (bloc: Bloc, moving: boolean, tick: number, part: DayPart): Record<string, Ink> => {
  const { accent, hull } = blocOf(bloc)
  const h = hull.map(c => shade(c, part))
  return {
    '▗': { color: h[0] }, '▄': { color: h[1] }, '▆': { color: h[0] }, '▅': { color: h[0] }, '▖': { color: h[1] }, '▘': { color: h[1] },
    '▐': { color: h[1] }, '▌': { color: h[1] }, '◣': { color: h[1] }, '◢': { color: h[1] }, '━': { color: BARREL },
    m: { ch: bloc === 'pax' ? '▆' : '▅', color: accent }, w: { ch: '▆', color: accent }, e: { ch: '▪', color: EYE, bg: h[0] },
    h: { ch: '▀', color: h[1], bg: moving && tick % 2 === 0 ? '#3a3b36' : TRACK },
  }
}

export const band: SceneBand = input => {
  const { columns: W, maxRows, tick, step, phase, intensity, burst, local } = input
  const H = Math.max(1, Math.min(maxRows, MAX_ROWS))
  const part = dayPart(local)
  const night = part === 'night'
  const s = (c: string): string => shade(c, part)

  // Rows from the bottom: the moor, the duel line with its berms, the ridge, then sky.
  const moor = H - 1
  const field = H >= 2 ? H - 2 : -1
  const horizon = H >= 3 ? H - 3 : -1
  const above = horizon + 1
  const grid: Grid = []

  // A sunset sky: dusk shades, a little lighter by day; haze with the fight.
  for (let r = 0; r < above; r += 1) {
    const base = part === 'day' ? mix(skyOf('dusk', r, above), skyOf('day', r, above), 0.45) : skyOf(glow(part), r, above)
    grid.push(fill(W, { ch: ' ', bg: mix(base, s('#5a4a40'), (intensity * 0.07 * (r + 1)) / above) }))
  }

  // Places, as columns.
  const paxBerm = Math.round(W * 0.2)
  const gecBerm = Math.round(W * 0.76)
  const churchX = Math.round(W * 0.47)
  const sunX = Math.round(W * 0.6)

  // The duel line: rough grass with the two berms.
  if (field >= 0) {
    const grass = s(TUNDRA[0])
    const cells = fill(W, { ch: ' ', bg: grass })
    for (let x = 0; x < W; x += 1) {
      if (hash(x * 17 + 4) % 7 === 0) cells[x] = { ch: '‚', color: s(TUNDRA[2]), bg: grass }
    }
    grid.push(cells)
  }

  // The moor: heather, peat pools that hold the sky, a few stones.
  {
    const moorBg = s(TUNDRA[1])
    const pool = mix(above > 0 ? (grid[above - 1]?.[0]?.bg ?? s('#6a4c3e')) : s('#6a4c3e'), '#1b2e37', 0.35)
    const cells = fill(W, { ch: ' ', bg: moorBg })
    for (let x = 0; x < W; x += 1) {
      const k = hash(x * 7 + 11) % 11
      if (H >= 2 && mod(x, 23) < 3 && hash(Math.floor(x / 23)) % 2 === 0) {
        cells[x] = { ch: mod(x + step, 3) === 0 ? '~' : ' ', color: s(SUN), bg: pool, dim: true }
      } else if (k === 0) cells[x] = { ch: '▪', color: s(CONCRETE[2]), bg: moorBg }
      else if (k < 4) cells[x] = { ch: '·', color: s(HEATHER), bg: moorBg }
    }
    grid.push(cells)
  }

  // Night stars, or the low sun with its glow and lit cloud edges.
  if (above >= 2) {
    if (night) {
      for (let k = 0; k < Math.round(W / 6); k += 1) {
        const x = hash(k * 13 + 1) % W
        const y = hash(k * 7 + 2) % Math.max(1, above - 1)
        stamp(grid, x, y, blink(tick, 9, k, 8) ? '·' : '˙', { color: '#d8d4c8', dim: k % 2 === 0 })
      }
    } else {
      const sy = above >= 4 ? above - 3 : above - 2
      for (let dx = -3; dx <= 3; dx += 1) {
        const bg = grid[sy]?.[sunX + dx]?.bg ?? '#000000'
        stamp(grid, sunX + dx, sy, ' ', { bg: mix(bg, SUN, 0.32 - Math.abs(dx) * 0.08) })
      }
      stamp(grid, sunX, sy, '●', { color: SUN })
      for (let x = 0; x < W && above >= 4; x += 1) {
        const u = x + Math.floor(step / 3)
        const n = Math.sin(u * 0.15) + 0.6 * Math.sin(u * 0.33 + 2.2)
        if (n > 0.6) stamp(grid, x, 0, '▂', { color: mix(SUN, '#6a4c3e', 0.5) })
        else if (n > 0.3) stamp(grid, x, 0, '▁', { color: mix(SUN, '#6a4c3e', 0.6) })
      }
    }
  }

  // The ridge: spruce forest along the horizon, the rail embankment, Rotmoor church.
  if (horizon >= 0) {
    for (let x = 0; x < W; x += 1) {
      const c = s(SPRUCE[hash(x) % 3] as string)
      stamp(grid, x, horizon, hash(x * 31) % 3 === 0 ? '▲' : '█', { color: c })
      if (horizon >= 1) {
        const tall = Math.sin(x * 0.13 + 1) + 0.5 * Math.sin(x * 0.41) > -0.2
        if (tall) stamp(grid, x, horizon - 1, hash(x * 5 + 3) % 3 === 0 ? '▴' : '▲', { color: c })
      }
    }
    // The rail embankment along the foot of the ridge with telegraph poles.
    for (let x = Math.round(W * 0.05); x < Math.round(W * 0.38); x += 1) {
      stamp(grid, x, horizon, mod(x, 7) === 0 ? '╨' : '▄', { color: s('#3a3730'), bg: s(SPRUCE[1]) })
    }
    if (W >= 40) {
      sprite(grid, churchX, horizon, ['▐█▌'], { '▐': { color: s(CONCRETE[0]) }, '█': { color: s(CONCRETE[0]) }, '▌': { color: s(CONCRETE[0]) } })
      stamp(grid, churchX + 1, horizon, '▪', { color: night ? LAMP : s('#4a4f52'), bg: s(CONCRETE[0]) })
      if (horizon >= 1) {
        stamp(grid, churchX + 1, horizon - 1, '█', { color: s(CONCRETE[0]) })
        stamp(grid, churchX, horizon - 1, ' ', { bg: grid[horizon - 1]?.[churchX]?.bg ?? '#000000' })
        stamp(grid, churchX + 2, horizon - 1, ' ', { bg: grid[horizon - 1]?.[churchX + 2]?.bg ?? '#000000' })
        if (horizon >= 2) stamp(grid, churchX + 1, horizon - 2, '▲', { color: s('#3a3d3b') })
      }
    }
  }

  // Crows over the moor when it is quiet.
  if (intensity <= 1 && above >= 3) {
    for (let g = 0; g < 3; g += 1) {
      const x = mod(Math.round(W * (0.25 + g * 0.2)) + Math.floor(tick / 4) + g * 3, W)
      stamp(grid, x, g % (above - 1), mod(tick + g, 2) === 0 ? 'ˇ' : '˘', { color: CROW })
    }
  }

  // Attack helicopters on both flanks under heavy assault.
  if (intensity === 3 && horizon >= 2 && W >= 40) {
    const y = Math.max(0, horizon - 2 - (horizon >= 4 ? 1 : 0))
    const bob = mod(Math.floor(tick / 3), 2)
    const pax = blocOf('pax')
    const gec = blocOf('gec')
    const cx = Math.round(W * 0.04)
    sprite(grid, cx + 1, y + bob, [rotor(tick, 8)], { '━': { color: BARREL }, '─': { color: BARREL }, '╍': { color: BARREL } })
    stamp(grid, cx + 5, y + bob, '┬', { color: BARREL })
    sprite(grid, cx, y + bob + 1, [CORVID], {
      '╾': { color: s(pax.hull[2]) }, '━': { color: s(pax.hull[1]) }, '▂': { color: s(pax.hull[1]) }, '▄': { color: s(pax.hull[1]) }, '▟': { color: s(pax.hull[1]) },
      w: { ch: '▀', color: pax.accent, bg: s(pax.hull[1]) }, '▙': { color: s(pax.hull[1]) }, '╸': { color: BARREL },
    })
    const sx = W - Math.round(W * 0.04) - widthOf([STURMFALKE])
    sprite(grid, sx + 1, y + 1 - bob, [rotor(tick + 1, 8).replace(/./g, '═')], { '═': { color: BARREL } })
    sprite(grid, sx, y + 2 - bob, mirror([STURMFALKE]), {
      '╼': { color: s(gec.hull[2]) }, '━': { color: s(gec.hull[1]) }, '▄': { color: s(gec.hull[1]) }, '▙': { color: s(gec.hull[1]) }, '█': { color: s(gec.hull[1]) },
      w: { ch: '▀', color: gec.accent, bg: s(gec.hull[1]) }, '▟': { color: s(gec.hull[1]) }, '╸': { color: BARREL },
    })
    // Missiles from both, each with a smoke trail, at the far berm.
    const t = mod(tick, 12)
    if (t < 4) {
      const from = cx + 9
      const x = Math.round(from + ((gecBerm - from) * (t + 1)) / 4)
      for (let d = 1; d <= 4; d += 1) stamp(grid, x - d, y + bob + 1 + Math.round((d * (field - y - bob - 1)) / 12), '·', { color: SMOKE[4] })
      tracer(grid, from, y + bob + 1, gecBerm, field, (t + 1) / 4, FLASH_HOT, 1)
    } else if (t >= 6 && t < 10) {
      tracer(grid, sx - 1, y + 2 - bob, paxBerm + 3, field, (t - 5) / 4, FLASH_HOT, 1)
    }
  }

  // The berms, then the tanks behind them: hull-down, only turrets and upper hull show.
  const tall = H >= 3
  const paxShape = tall ? STOCKADE : STOCKADE_LOW
  const gecShape = mirror(tall ? BERGFRIED : BERGFRIED_LOW)
  const pw = widthOf(paxShape)
  const gw = widthOf(gecShape)
  const tankRow = tall ? field : H === 2 ? field : moor
  const top = tankRow - paxShape.length + 1

  // Shoot and scoot: each tank backs off a cell or two now and then.
  const scoot = (seed: number): number => {
    const c = mod(Math.floor((tick + seed) / 5), 9)
    return c === 4 || c === 5 ? 1 : c === 6 ? 2 : 0
  }
  const moving = (seed: number): boolean => mod(Math.floor((tick + seed) / 5), 9) >= 3 && mod(Math.floor((tick + seed) / 5), 9) <= 7

  // Who fires when: a duel cycle; the two alternate.
  const every = [24, 14, 9, 6][intensity] as number
  const round = Math.floor(tick / every)
  const t = mod(tick, every)
  const paxTurn = round % 2 === 0
  const recoilPax = paxTurn && t === 0 ? 1 : 0
  const recoilGec = !paxTurn && t === 0 ? 1 : 0
  const px = Math.max(0, paxBerm - pw + 3) - scoot(0) - recoilPax
  const gx = Math.min(W - gw, gecBerm - 2) + scoot(17) + recoilGec
  sprite(grid, px, top, paxShape, tankInk('pax', moving(0), tick, part))
  sprite(grid, gx, top, gecShape, tankInk('gec', moving(17), tick, part))
  smoke(grid, px - 1, top, tick, { puffs: 2, life: 5, rise: 0.3, drift: -0.4, seed: 2 })
  smoke(grid, gx + gw, top, tick, { puffs: 2, life: 5, rise: 0.3, drift: 0.4, seed: 5 })

  // Earth berms in front of each tank, over their hulls.
  if (tall) {
    const berm = s(MUD[1])
    sprite(grid, paxBerm, field, ['◢██▙'], { '◢': { color: berm }, '█': { color: berm }, '▙': { color: berm } })
    sprite(grid, gecBerm - 4, field, ['▟██◣'], { '▟': { color: berm }, '█': { color: berm }, '◣': { color: berm } })
  }

  const paxMuzzle = { x: px + pw, y: top }
  const gecMuzzle = { x: gx - 1, y: top }
  const paxHit = { x: gecBerm - 3, y: tall ? field : tankRow }
  const gecHit = { x: paxBerm + 2, y: tall ? field : tankRow }

  // The duel: a muzzle flash, a near-flat sabot tracer, a miss in the berm with dirt.
  const shot = (from: { x: number; y: number }, to: { x: number; y: number }, age: number, color: string, big: boolean): void => {
    const flight = Math.max(1, Math.ceil(Math.abs(to.x - from.x) / 22))
    if (age === 0) flash(grid, from.x, from.y, 0, big && H >= 3 ? 2 : 1)
    if (age < flight) tracer(grid, from.x, from.y, to.x, to.y, (age + 1) / flight, color, 4)
    else if (age < flight + 3) flash(grid, to.x, to.y, age - flight, H >= 3 ? 2 : 1)
    else if (age < flight + 7 && to.y > 0) smoke(grid, to.x, to.y - 1, tick, { puffs: 2, life: 5, rise: 0.4, drift: 0.2, seed: 7 })
  }
  if (intensity >= 1 || round % 2 === 0) {
    if (paxTurn) shot(paxMuzzle, paxHit, t, TRACER_PAX, false)
    else if (intensity >= 1) shot(gecMuzzle, gecHit, t, TRACER_GEC, false)
  }

  // IFVs on the moor from a firefight on, autocannon at the far berms.
  if (intensity >= 2 && H >= 2) {
    const ifvInk = (bloc: Bloc): Record<string, Ink> => {
      const { accent, hull } = blocOf(bloc)
      return { '▗': { color: s(hull[0]) }, '▄': { color: s(hull[1]) }, '▆': { color: s(hull[0]) }, '▅': { color: s(hull[0]) }, '▖': { color: s(hull[1]) }, '◣': { color: s(hull[1]) }, '━': { color: BARREL }, w: { ch: '▆', color: accent } }
    }
    const span = Math.max(4, Math.round(W * 0.3))
    const ax = Math.round(W * 0.06) + mod(Math.floor(tick / 2), span)
    const bx = W - Math.round(W * 0.06) - 7 - mod(Math.floor((tick + 9) / 2), span)
    sprite(grid, ax, moor, IFV, ifvInk('pax'))
    sprite(grid, bx, moor, mirror(RIEGEL), ifvInk('gec'))
    smoke(grid, ax - 1, moor, tick, { puffs: 2, life: 4, rise: 0, drift: -0.7, seed: 3 })
    smoke(grid, bx + 7, moor, tick, { puffs: 2, life: 4, rise: 0, drift: 0.7, seed: 4 })
    const a = mod(tick, 5)
    if (a < 2) tracer(grid, ax + 7, moor, gecBerm - 4, field, (a + 1) / 2, TRACER_PAX, 2)
    const b = mod(tick + 2, 5)
    if (b < 2) tracer(grid, bx - 1, moor, paxBerm + 4, field, (b + 1) / 2, TRACER_GEC, 2)
  }

  // Smoke screens fired in front of the berms in a firefight and heavier.
  if (intensity >= 2 && tall) {
    smoke(grid, paxBerm + 5, field, tick, { puffs: 3, life: 10, rise: 0.25, drift: 0.4, seed: 31 })
    smoke(grid, gecBerm - 6, field, tick, { puffs: 3, life: 10, rise: 0.25, drift: -0.4, seed: 37 })
  }

  // Artillery walks across the moor under heavy assault, and a hulk burns in the middle.
  if (intensity === 3) {
    const a = mod(tick + 3, 6)
    const k = Math.floor((tick + 3) / 6)
    const x = Math.round(W * (0.3 + (hash(k * 7 + 1) % 40) / 100))
    if (a < 3) flash(grid, x, moor, a, H >= 3 ? 2 : 1)
    if (W >= 40 && H >= 2) {
      const hx = Math.round(W * 0.52)
      stamp(grid, hx, moor, '▄', { color: s('#3a3b36') })
      stamp(grid, hx + 1, moor, '▆', { color: s('#2e3328') })
      stamp(grid, hx + 2, moor, mod(tick, 2) === 0 ? '▴' : '^', { color: mod(tick, 3) === 0 ? FLASH_HOT : FIRE })
      smoke(grid, hx + 2, moor - 1, tick, { puffs: 4, life: 9, rise: 0.5, drift: 0.3, seed: 41 })
    }
  }

  // Parachute flares over the moor at night from a firefight on.
  if (intensity >= 2 && night && above >= 2) {
    const life = 14
    const f = mod(tick, life)
    const fx = Math.round(W * (0.3 + (hash(Math.floor(tick / life)) % 40) / 100))
    const fy = Math.min(above - 1, Math.floor((f * above) / life))
    stamp(grid, fx, fy, '✦', { color: FLASH, bold: true, bg: mix(grid[fy]?.[fx]?.bg ?? '#000000', LAMP, 0.4) })
  }

  // The burst after a finished turn: the Stockade's main gun, or the Bergfried's.
  if (burst !== null) {
    const pax = phase % 2 === 0
    const from = pax ? paxMuzzle : gecMuzzle
    const to = pax ? { x: gecBerm - 2, y: paxHit.y } : { x: paxBerm + 3, y: gecHit.y }
    if (burst === 0) flash(grid, from.x + (pax ? 1 : -1), from.y, 0, 2)
    if (burst <= 1) {
      tracer(grid, from.x, from.y, to.x, to.y, (burst + 1) / 2, '#fff1c2', 5)
      stamp(grid, from.x, from.y, '✷', { color: FLASH_HOT, bold: true })
    } else if (burst <= 4) {
      flash(grid, to.x, to.y, burst - 2, H >= 3 ? 2 : 1)
    } else if (to.y > 0) {
      smoke(grid, to.x, to.y - 1, tick, { puffs: 3, life: 6, rise: 0.5, drift: 0.3, seed: 9 })
    }
  }

  return grid.map((cells, r): BandRow => ({ key: `rm${r}`, cells }))
}
