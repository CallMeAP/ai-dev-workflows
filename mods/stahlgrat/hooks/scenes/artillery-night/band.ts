import { fill, hash } from '../cells'
import { behind, blink, flash, mod, smoke, sprite, stamp, tracer } from '../fx'
import type { Grid, Ink } from '../fx'
import {
  blocOf, CONCRETE, dayPart, FIRE, FLASH, FLASH_HOT, LAMP, mix, MUD, skyOf, SMOKE, STEEL, TRACER_GEC, TUNDRA, WATER,
} from '../palette'
import type { DayPart } from '../palette'
import type { SceneBand } from '../scene'
import type { BandRow } from '../types'

// Harrow Dam at night (GDD 10.3 commander view: the artillery battery at the
// E Quarry, 3 guns). Left to right: the quarry benches, the three guns on the
// quarry floor, the reservoir and the dam crest with its lamps, the moor, and
// Mast Knoll with the relay mast on the far ridge. The guns fire in sequence,
// the shells arc over and land as flashes on the far ridge. Calm: one ranging
// shot now and then. Busier: full sequences, flares, the far side's guns, AA
// fire and counter-battery hits on the moor. A finished turn fires a salvo or
// a star shell.

const MAX_ROWS = 8
const NIGHT_INK = '#08090b'
const ROCK = ['#5a5a52', '#46463f', '#34342f'] as const
const BEACON = '#ff5a4a'
const STAR = '#c9ccc6'
const GLOW = '#c8763a'
const BARREL_LIT = '#8a8c84'

// Always a night look; by day and at dusk the sky keeps a little of the dawn.
const shade = (color: string, part: DayPart): string => mix(color, NIGHT_INK, part === 'night' ? 0.6 : 0.45)
const skyAt = (part: DayPart, r: number, n: number): string => {
  const night = skyOf('night', r, n)

  return part === 'night' ? night : mix(night, skyOf('dusk', r, n), part === 'day' ? 0.35 : 0.22)
}

// Lights up the backgrounds around (x, y): `r` rows tall, twice as wide.
const glow = (grid: Grid, x: number, y: number, r: number, color: string, amount: number): void => {
  for (let dy = -r; dy <= r; dy += 1) {
    const row = grid[y + dy]
    if (row === undefined) continue
    for (let dx = -2 * r; dx <= 2 * r; dx += 1) {
      const cell = row[x + dx]
      if (cell === undefined) continue
      const d = Math.sqrt((dx / 2) ** 2 + dy ** 2) / (r + 0.5)
      if (d >= 1) continue
      const a = amount * (1 - d)
      row[x + dx] = cell.ch === '█' ? { ...cell, color: mix(cell.color ?? '#000000', color, a) } : { ...cell, bg: mix(cell.bg ?? '#000000', color, a) }
    }
  }
}

// A towed gun facing right: shield and breech over wheel and trail legs.
// The barrel is drawn apart, so it can recoil.
const GUN = ['   ▗█', '▂▃▄▆●▀'] as const
const GUN_LOW = ['▂▄▆●'] as const

// Guns are lit a little more than the ground, so they read against it.
const lit = (color: string, part: DayPart): string => mix(color, NIGHT_INK, part === 'night' ? 0.42 : 0.3)

const gunInk = (part: DayPart): Record<string, Ink> => {
  const { hull } = blocOf('pax')

  return {
    '▗': { color: lit(hull[0], part) },
    '█': { color: lit(hull[0], part) },
    '▂': { color: lit(hull[2], part) },
    '▃': { color: lit(hull[2], part) },
    '▄': { color: lit(hull[1], part) },
    '▆': { color: lit(hull[1], part) },
    '▀': { color: lit(hull[1], part) },
    '●': { color: lit('#2B2D29', part), bg: lit(hull[2], part) },
  }
}

export const band: SceneBand = input => {
  const { columns: W, maxRows, tick, step, phase, intensity, burst, local } = input
  const H = Math.max(1, Math.min(maxRows, MAX_ROWS))
  const part = dayPart(local)
  const s = (c: string): string => shade(c, part)

  // Rows from the bottom: quarry floor, moor and dam, far ridge, then sky.
  const floor = H - 1
  const moor = H >= 2 ? H - 2 : -1
  const ridge = H >= 3 ? H - 3 : -1
  // Sky rows, the ridge row included; `above` rows lie fully above the ridge.
  const skyRows = ridge + 1
  const above = Math.max(0, ridge)
  const grid: Grid = []

  // Sky, warmer near the ridge the more the far side burns.
  for (let r = 0; r < skyRows; r += 1) {
    const base = skyAt(part, r, skyRows)
    grid.push(fill(W, { ch: ' ', bg: mix(base, s(GLOW), (intensity * 0.05 * (r + 1)) / skyRows) }))
  }
  // Stars and the moon.
  for (let r = 0; r < above; r += 1) {
    const row = grid[r]!
    for (let x = 0; x < W; x += 1) {
      const h = hash(x * 41 + r * 977 + 3)
      if (h % 29 === 0) {
        const twinkle = blink(tick, 9, x * 3 + r, 1)
        row[x] = { ch: h % 5 === 0 ? '✦' : h % 2 === 0 ? '·' : '˙', color: STAR, bg: row[x]!.bg, dim: !twinkle || h % 5 !== 0 }
      }
    }
  }
  if (above >= 4 && W >= 40) {
    const mx = Math.round(W * 0.42)
    stamp(grid, mx, 0, '◖', { color: '#e8e2c8' })
    stamp(grid, mx + 1, 0, ' ', { bg: mix(behind(grid, mx + 1, 0), '#e8e2c8', 0.1) })
  }

  // Places, as columns.
  const wallW = W >= 60 ? Math.round(W * 0.05) : W >= 40 ? 2 : 0
  const gunCount = W >= 40 ? 3 : W >= 30 ? 2 : 1
  const gunGap = Math.max(7, Math.round(W * 0.085))
  const gunX = Array.from({ length: gunCount }, (_, k) => wallW + 1 + k * gunGap)
  const lastGun = gunX[gunCount - 1]! + 6
  const poolX0 = lastGun + 2
  const damX0 = Math.max(poolX0 + 2, Math.round(W * 0.44))
  const damX1 = Math.round(W * 0.6)
  const farX0 = Math.round(W * (W >= 40 ? 0.68 : 0.62))
  const farX1 = W - 2
  const mastX = Math.round(W * 0.84)

  // The moor and the dam: dark heath, the reservoir behind the dam, the crest lamps.
  if (moor >= 0) {
    const heath = s(TUNDRA[1])
    const cells = fill(W, { ch: ' ', bg: heath })
    for (let x = 0; x < W; x += 1) {
      if (x >= poolX0 && x < damX0 && W >= 40) {
        const shimmer = mod(x * 3 + Math.floor(tick / 2), 11) === 0
        cells[x] = { ch: shimmer ? '─' : ' ', color: mix(s(WATER[0]), '#e8e2c8', 0.35), bg: s(WATER[2]), dim: true }
      } else if (hash(x * 17 + 2) % 7 === 0) {
        cells[x] = { ch: '▁', color: s(TUNDRA[0]), bg: heath }
      }
    }
    grid.push(cells)
    if (W >= 40) {
      for (let x = damX0; x < damX1; x += 1) {
        stamp(grid, x, moor, '▀', { color: s(CONCRETE[0]) })
      }
    }
  }

  // Moor mist drifting slowly past the foot of the ridge.
  if (moor >= 0 && H >= 4) {
    for (let x = lastGun + 2; x < W; x += 1) {
      if (mod(x + step, 13) < 3 && hash(x + 99) % 3 === 0) stamp(grid, x, moor, '░', { color: s(SMOKE[3]), dim: true })
    }
  }

  // The quarry floor: gravel, crates of shells beside the guns.
  {
    const gravel = s(MUD[1])
    const cells = fill(W, { ch: ' ', bg: gravel })
    for (let x = 0; x < W; x += 1) {
      if (hash(x * 7 + 11) % 5 === 0) {
        cells[x] = { ch: hash(x) % 2 === 0 ? '·' : '▁', color: s(ROCK[0]), bg: gravel }
      }
    }
    grid.push(cells)
  }

  // The far ridge with Mast Knoll and the relay mast.
  if (ridge >= 0) {
    for (let x = 0; x < W; x += 1) {
      const knot = Math.floor(x / 6)
      const a = hash(knot * 29 + 4) % 4
      const b = hash((knot + 1) * 29 + 4) % 4
      const level = Math.round(a + ((b - a) * (x % 6)) / 6)
      const knoll = Math.abs(x - mastX) < 4 ? 3 : level
      if (knoll > 0) {
        stamp(grid, x, ridge, ' ▂▄▆'[knoll] as string, { color: s(TUNDRA[2]) })
      }
    }
    stamp(grid, mastX, ridge, '┃', { color: s(STEEL[4]) })
    // Lamps along the dam crest.
    if (W >= 40) {
      for (let x = damX0 + 1; x < damX1; x += 4) stamp(grid, x, ridge, '▖', { color: mix(LAMP, NIGHT_INK, 0.25) })
    }
    if (ridge >= 1) {
      stamp(grid, mastX, ridge - 1, '╽', { color: s(STEEL[4]) })
      stamp(grid, mastX, ridge - 1 - (ridge >= 2 ? 1 : 0), blink(tick, 4, 5, 2) ? '•' : '·', { color: BEACON, bold: true })
    }
  }

  // The quarry benches on the left, stepped like the GDD's low-poly rock.
  if (wallW > 0 && H >= 2) {
    const top = Math.max(0, floor - 3)
    for (let r = top; r <= floor; r += 1) {
      const depth = floor - r
      const w = wallW - depth
      for (let x = 0; x < w; x += 1) {
        stamp(grid, x, r, '█', { color: s(ROCK[Math.min(2, depth)]!) })
      }
      if (w >= 0 && r < floor) stamp(grid, w, r, '◢', { color: s(ROCK[1]) })
    }
  }

  // Firing: one ranging shot when calm, the battery in sequence when busier.
  const period = [20, 14, 10, 7][intensity] as number
  const flight = 5
  const inStep = 2
  const muzzleRow = H >= 3 ? floor - 2 : H === 2 ? moor : floor
  const fireAt = (k: number, t: number): number => mod(t - k * inStep, period)
  const shooters = intensity === 0 ? [Math.min(1, gunCount - 1)] : gunX.map((_, k) => k)
  const targetX = (k: number, round: number): number => farX0 + (hash(round * 7 + k * 31) % Math.max(1, farX1 - farX0))
  const impactRow = ridge >= 0 ? ridge : moor >= 0 ? moor : floor

  // Guns and their barrels; a gun that just fired shows its barrel pulled back.
  gunX.forEach((x, k) => {
    const t = shooters.includes(k) ? fireAt(k, tick) : period
    const salvo = burst !== null && phase % 2 === 0 && burst <= 1
    const recoil = t <= 1 || salvo
    const barrel: Ink = { color: lit(BARREL_LIT, part) }
    if (H >= 2) {
      sprite(grid, x, floor - 1, GUN, gunInk(part))
      stamp(grid, x + 5, floor - 1, '▞', barrel)
      if (H >= 3 && !recoil) stamp(grid, x + 6, floor - 2, '▞', barrel)
      // A crate of shells beside each gun.
      if (k < gunCount - 1 || W >= 60) stamp(grid, x + 7, floor, '▪', { color: lit('#6f7a4f', part) })
    } else {
      sprite(grid, x, floor, GUN_LOW, gunInk(part))
      if (!recoil) stamp(grid, x + 4, floor, '▞', barrel)
    }
  })
  const muzzleX = (k: number): number => gunX[k]! + (H >= 3 ? 7 : H === 2 ? 6 : 5)

  // The far side answers: their guns flash on the ridge, from a firefight on.
  if (intensity >= 2) {
    const n = intensity === 3 ? 3 : 2
    for (let k = 0; k < n; k += 1) {
      const every = 9 + k * 2
      const t = mod(tick + hash(k + 50) % every, every)
      const x = farX0 + 2 + (hash(Math.floor((tick + hash(k + 50) % every) / every) * 13 + k) % Math.max(1, farX1 - farX0 - 2))
      if (t === 0) {
        stamp(grid, x, impactRow, '·', { color: FLASH, bold: true, bg: mix(behind(grid, x, impactRow), FLASH_HOT, 0.45) })
        if (impactRow > 0) glow(grid, x, impactRow - 1, 1, GLOW, 0.3)
      }
    }
  }

  // AA fire climbing from behind the ridge under heavy assault.
  if (intensity === 3 && ridge >= 2) {
    for (let k = 0; k < 3; k += 1) {
      const t = mod(tick + k * 3, 8)
      const x0 = farX0 + Math.round(((farX1 - farX0) * (k + 0.5)) / 3)
      if (t < 5) tracer(grid, x0, ridge - 1, x0 - 3 + k * 2, 0, (t + 1) / 5, TRACER_GEC, 3)
    }
  }

  // Counter-battery rounds on the moor in front of the guns, never on them.
  if (intensity === 3 && moor >= 0 && W >= 40) {
    const every = 11
    const t = mod(tick + 4, every)
    const round = Math.floor((tick + 4) / every)
    const x = poolX0 - 1 + (hash(round * 5 + 1) % Math.max(1, damX1 - poolX0))
    if (t < 3) flash(grid, x, moor, t, H >= 4 ? 2 : 1)
    else if (t < 9 && moor >= 1) smoke(grid, x, moor - 1, tick, { puffs: 3, life: 6, rise: 0.5, drift: -0.4, seed: round })
  }

  // Illumination flares sinking over the far ridge from a firefight on.
  if (intensity >= 2 && above >= 3) {
    const n = intensity === 3 ? 2 : 1
    for (let k = 0; k < n; k += 1) {
      const life = 18
      const t = mod(tick + k * 9, life)
      const round = Math.floor((tick + k * 9) / life)
      const x = farX0 + (hash(round * 3 + k * 7) % Math.max(1, farX1 - farX0)) - Math.floor(t / 6)
      const y = Math.min(above - 1, Math.floor((t * above) / life))
      glow(grid, x, y, 2, '#d8c690', 0.26 - t * 0.01)
      stamp(grid, x, y, '✦', { color: FLASH, bold: true })
      if (y > 0) stamp(grid, x, y - 1, '·', { color: SMOKE[4], dim: true })
    }
  }

  // Shells: a muzzle flash, an arc of light, a flash and a glow on the ridge.
  const shell = (k: number, t: number, round: number, heavy: boolean): void => {
    const x0 = muzzleX(k)
    const y0 = muzzleRow
    const x1 = targetX(k, round)
    const y1 = impactRow
    if (t === 0) {
      flash(grid, x0, y0, 0, 1)
      glow(grid, gunX[k]! + 3, floor, 1, FLASH_HOT, 0.3)
    } else if (t === 1) {
      flash(grid, x0, y0, 1, 1)
    }
    if (t >= 1 && t <= flight) {
      // A streak along the arc: a bright head, then a fading tail.
      const lift = Math.max(0, y0)
      const at = (p: number): [number, number] => [Math.round(x0 + (x1 - x0) * p), Math.max(0, Math.round(y0 + (y1 - y0) * p - lift * 4 * p * (1 - p)))]
      const head = t / flight
      let last = ''
      let n = 0
      for (let j = 0; j <= 24 && n < 5; j += 1) {
        const p = head - j * 0.012
        if (p <= 0) break
        const [x, y] = at(p)
        if (`${x},${y}` === last) continue
        const [, py] = at(Math.max(0, p - 0.03))
        const ch = n === 0 ? '•' : py === y ? '─' : py > y ? '╱' : '╲'
        stamp(grid, x, y, ch, { color: n === 0 ? FLASH_HOT : n < 3 ? FIRE : mix(FIRE, NIGHT_INK, 0.4), bold: n === 0, dim: n >= 3 })
        last = `${x},${y}`
        n += 1
      }
    }
    const hit = t - flight - 1
    if (hit >= 0 && hit <= 2) {
      flash(grid, x1, y1, hit, heavy && H >= 4 ? 2 : 1)
      if (y1 > 0) glow(grid, x1, y1 - 1, hit === 0 ? 2 : 1, GLOW, 0.35 - hit * 0.1)
    } else if (hit > 2 && hit < 9 && y1 >= 1) {
      smoke(grid, x1, y1 - 1, tick, { puffs: 2, life: 6, rise: 0.4, drift: 0.3, seed: round + k })
      stamp(grid, x1, y1, '▴', { color: mix(FIRE, NIGHT_INK, 0.2 + hit * 0.08) })
    }
    if (t >= 2 && t < 7 && y0 >= 1) {
      smoke(grid, x0 - 1, y0 - 1, tick, { puffs: 2, life: 5, rise: 0.3, drift: -0.5, seed: k + 20 })
    }
  }
  for (const k of shooters) {
    const shifted = tick - k * inStep
    const t = mod(shifted, period)
    if (t <= flight + 9) shell(k, t, Math.floor(shifted / period), intensity >= 2)
  }

  // The burst after a finished turn: a salvo from every gun at once, or a star
  // shell over the far ridge (a salvo when the band is too short for a sky).
  if (burst !== null) {
    if (phase % 2 === 1 && above >= 3) {
      const x = Math.round((farX0 + farX1) / 2)
      const y = Math.min(above - 1, Math.floor(burst / 2))
      glow(grid, x, y, burst === 0 ? 3 : 2, '#e0d098', burst === 0 ? 0.55 : 0.4 - burst * 0.05)
      if (burst === 0) flash(grid, x, y, 0, 2)
      else stamp(grid, x - Math.floor(burst / 3), y, '✦', { color: FLASH, bold: true })
    } else {
      gunX.forEach((_, k) => shell(k, burst, 1000 + phase, true))
    }
  }

  return grid.slice(0, H).map((cells, r): BandRow => ({ key: `an${r}`, cells }))
}
