import { fill, hash } from '../cells'
import { behind, blink, flash, mirror, mod, rotor, smoke, sprite, stamp, tracer } from '../fx'
import type { Grid, Ink } from '../fx'
import {
  blocOf, CONCRETE, dayPart, FLASH, FLASH_HOT, FOAM, LAMP, mix, MUD, skyOf, STEEL, TEXT, WATER,
} from '../palette'
import type { DayPart } from '../palette'
import type { SceneBand } from '../scene'
import type { BandRow } from '../types'

// Grenzwald, Hill Bunker ridge (flag D): a sniper and a spotter lie on the crest
// among the pines and watch the Rail Yard (flag G) across the border valley:
// sheds, the signal box, the water tower, wagons on the siding and a patrol.
// Wind streamers show the wind, which turns slowly. Calm: scope glints and a
// lone shot at most. Busier: more shots, the yard's alarm, return fire into
// the slope, flares, mortar rounds on the ridge and a helicopter over the yard.
// A finished turn fires the rifle or puts up a flare over the yard.

const MAX_ROWS = 8
const PINE = ['#2f3a2a', '#3a4733', '#26301f'] as const
const GRASS = ['#4e5a3c', '#5d6a45', '#435034'] as const
const RIDGE = ['#3f4a30', '#4a5638', '#36402a'] as const
const ROCK = ['#4f4e46', '#45443d', '#3b3a34'] as const
const GHILLIE = ['#7a7a55', '#8f8d63'] as const
const STREAMER = ['#d8d4c8', '#8f9188'] as const
const ROOF = '#3c3f3a'
const RUST = '#6A4E3E'
const POLE = '#2a2c26'
const BEACON = '#ff5a4a'

// Darker at night and warmer at dusk, so the ground follows the sky.
const shade = (color: string, part: DayPart): string =>
  part === 'night' ? mix(color, '#0b0c0e', 0.55) : part === 'dusk' ? mix(color, '#3a2a20', 0.25) : color

// Lights up the backgrounds around (x, y): `r` rows tall, twice as wide.
const glow = (grid: Grid, x: number, y: number, r: number, color: string, amount: number): void => {
  for (let dy = -r; dy <= r; dy += 1) {
    const row = grid[y + dy]
    if (row === undefined) continue
    for (let dx = -2 * r; dx <= 2 * r; dx += 1) {
      const cell = row[x + dx]
      if (cell === undefined || cell.ch === '█') continue
      const d = Math.sqrt((dx / 2) ** 2 + dy ** 2) / (r + 0.5)
      if (d < 1) row[x + dx] = { ...cell, bg: mix(cell.bg ?? '#000000', color, amount * (1 - d)) }
    }
  }
}

// The patrol: a bonnet-forward 4x4 with a roof hatch, facing right.
const PATROL = ['▗▄█▙▄▖'] as const
// The transport helicopter: rotor row, then a round cabin and a tail boom, facing left.
const HELI = mirror(['╾━━▟██w▙▖'])

export const band: SceneBand = input => {
  const { columns: W, maxRows, tick, step, phase, intensity, burst, local } = input
  const H = Math.max(1, Math.min(maxRows, MAX_ROWS))
  const part = dayPart(local)
  const night = part === 'night'
  const s = (c: string): string => shade(c, part)
  const team = blocOf('pax')
  const yard = blocOf('gec')

  // Rows: the valley floor at the bottom, the yard one row up, the crest above it.
  const base = H - 1
  const yardRow = H >= 3 ? H - 2 : base
  // From 2 rows up the crest leaves row 0 free for the pair.
  const crest = H >= 5 ? H - 4 : H >= 2 ? Math.max(1, H - 3) : 0
  const farRow = H >= 3 ? H - 3 : -1

  // Sky everywhere first; the ground is painted over it.
  const grid: Grid = Array.from({ length: H }, (_, r) => fill(W, { ch: ' ', bg: skyOf(part, r, Math.max(1, H - 1)) }))

  // Places, as columns.
  const ridgeTop = Math.max(8, Math.round(W * 0.24))
  const ridgeFoot = ridgeTop + (base - crest) * 3 + 2
  const riverX = Math.round(W * 0.47)
  const yardX0 = Math.round(W * (W >= 60 ? 0.64 : 0.6))
  const yardX1 = W - 1
  const towerX = Math.round(W * 0.56)

  // Wind: strength 0 to 3 and its side, turning every 30 s or so.
  const gust = Math.floor(step / 10)
  const wind = (hash(gust * 7 + 1) % 3) + (intensity >= 2 ? 1 : 0)
  const windLeft = hash(gust * 13 + 5) % 4 === 0

  // Slow clouds driven by the wind.
  if (H >= 5) {
    const drift = Math.floor((tick * (wind + 1)) / 6) * (windLeft ? 1 : -1)
    for (let x = 0; x < W; x += 1) {
      const u = x + drift
      const n = Math.sin(u * 0.11) + 0.5 * Math.sin(u * 0.29 + 1.3)
      if (n > 0.75) stamp(grid, x, 0, n > 1.1 ? '▀' : '▔', { color: s(night ? '#2a2f34' : '#7d848b') })
    }
  }

  // The far forest beyond the yard: a hazy band with tree tops against the sky,
  // and the Fire Tower (flag E).
  if (farRow >= 0) {
    const far = s(mix(PINE[1], skyOf(part, H - 1, H), 0.45))
    for (let x = 0; x < W; x += 1) {
      stamp(grid, x, farRow, ' ', { bg: far })
      if (farRow >= 1) {
        const h = hash(x * 19 + 3) % 6
        if (h < 4) stamp(grid, x, farRow - 1, h === 0 ? '▲' : h === 1 ? '▴' : '▄', { color: far })
      }
    }
    if (farRow >= 2 && W >= 40) {
      stamp(grid, towerX, farRow - 1, '╫', { color: s(STEEL[4]) })
      stamp(grid, towerX, farRow - 2, '▄', { color: s(CONCRETE[2]) })
    }
  }

  // The meadow behind the yard and the valley floor with the forest belt and the river.
  for (let r = yardRow; r <= base; r += 1) {
    const row = grid[r]!
    for (let x = 0; x < W; x += 1) {
      const meadow = r === base ? s(GRASS[2]) : s(GRASS[0])
      row[x] = { ch: ' ', bg: meadow }
      if (r === base && x >= riverX && x < riverX + 3 && W >= 40) {
        const wave = mod(x - Math.floor(tick / 2), 3) === 0
        row[x] = { ch: wave ? '≈' : ' ', color: s(FOAM), bg: s(WATER[1]), dim: !wave }
      } else if (r === base && x > ridgeFoot && x < yardX0 - 1 && hash(x * 5 + r) % 3 === 0) {
        row[x] = { ch: '▲', color: s(PINE[hash(x) % 3]!), bg: meadow }
      }
    }
  }

  // Mist drifting along the valley.
  if (H >= 3) {
    for (let x = ridgeFoot; x < yardX0; x += 1) {
      if (mod(x + step * (windLeft ? -1 : 1), 17) < 4 && hash(x + 7) % 2 === 0) {
        stamp(grid, x, yardRow, '░', { color: s(night ? '#3a3f44' : '#aeb3b0'), dim: true })
      }
    }
  }

  // The Rail Yard: sheds, the signal box, the water tower, a siding with wagons.
  const yardW = yardX1 - yardX0
  const shedX = yardX0 + 1
  const shedW = Math.max(3, Math.min(8, Math.round(yardW * 0.28)))
  const boxX = shedX + shedW + 2
  const waterX = yardX1 - 3
  const window = night || part === 'dusk' ? LAMP : s('#2e3328')
  for (let x = shedX; x < shedX + shedW; x += 1) {
    stamp(grid, x, yardRow, (x - shedX) % 3 === 1 ? '▪' : ' ', { color: window, bg: s(CONCRETE[2]) })
    if (yardRow >= 1) stamp(grid, x, yardRow - 1, '▄', { color: s(ROOF) })
  }
  if (boxX + 1 < waterX - 1) {
    stamp(grid, boxX, yardRow, '█', { color: s(RUST) })
    stamp(grid, boxX + 1, yardRow, '█', { color: s(RUST) })
    if (yardRow >= 1) {
      stamp(grid, boxX, yardRow - 1, '▪', { color: window, bg: s(CONCRETE[1]) })
      stamp(grid, boxX + 1, yardRow - 1, '▪', { color: window, bg: s(CONCRETE[1]) })
    }
    if (yardRow >= 2) {
      stamp(grid, boxX, yardRow - 2, '▄', { color: s(ROOF) })
      stamp(grid, boxX + 1, yardRow - 2, '▄', { color: s(ROOF) })
    }
    // The alarm lamp on the signal box from the first contact on.
    if (intensity >= 1 && yardRow >= 3 && blink(tick, 2, 4, 1)) {
      stamp(grid, boxX, yardRow - 3, '•', { color: BEACON, bold: true })
    }
  }
  stamp(grid, waterX, yardRow, '┃', { color: s(STEEL[4]) })
  stamp(grid, waterX + 2, yardRow, '┃', { color: s(STEEL[4]) })
  if (yardRow >= 1) {
    for (let x = waterX; x <= waterX + 2; x += 1) stamp(grid, x, yardRow - 1, '█', { color: s(RUST) })
  }
  // Floodlights on two posts.
  const lights = [yardX0, waterX - 2]
  for (const x of lights) {
    stamp(grid, x, yardRow, '│', { color: s(STEEL[4]) })
    if (yardRow >= 1) stamp(grid, x, yardRow - 1, night ? '◆' : '▴', { color: night ? LAMP : s(STEEL[4]), bold: night })
  }
  // The siding along the foot of the yard: rails and a few wagons.
  if (H >= 2) {
    for (let x = yardX0 - 1; x < W; x += 1) {
      const wagon = x > shedX && x < shedX + Math.max(4, shedW + 2) && mod(x - shedX, 5) !== 0
      stamp(grid, x, base, wagon ? '▆' : '═', { color: wagon ? s(RUST) : s(STEEL[4]), bg: s(MUD[1]) })
    }
  }

  // The patrol drives up and down the yard; it stops to fire from a firefight on.
  const span = Math.max(1, waterX - 2 - (shedX + Math.max(4, shedW + 2)) - 6)
  const along = mod(tick, span * 2)
  const patrolX = shedX + Math.max(4, shedW + 2) + 1 + (along < span ? along : span * 2 - along)
  const patrolRow = H >= 2 ? base : yardRow
  const patrolInk: Record<string, Ink> = {
    '▗': { color: s(yard.hull[1]) },
    '▄': { color: s(yard.hull[1]) },
    '█': { color: s(yard.hull[0]) },
    '▙': { color: s(yard.hull[1]) },
    '▖': { color: s(yard.hull[2]) },
  }
  if (W >= 40) {
    sprite(grid, patrolX, patrolRow, along < span ? PATROL : mirror(PATROL), patrolInk)
    stamp(grid, patrolX + 2, patrolRow, '▔', { color: yard.accent, bg: s(yard.hull[0]) })
  }

  // The ridge: rock and grass in facets, the crest flat where the pair lies.
  const pairX = Math.max(W >= 60 ? Math.round(W * 0.09) : 2, ridgeTop - 11)
  const topAt = (x: number): number => {
    if (x < ridgeTop) return crest - (H >= 5 && x < Math.min(Math.round(W * 0.07), pairX - 1) ? 1 : 0)
    return crest + Math.floor((x - ridgeTop) / 3) + 1
  }
  for (let x = 0; x <= ridgeFoot && x < W; x += 1) {
    const top = topAt(x)
    for (let r = Math.max(0, top); r <= base; r += 1) {
      const facet = Math.floor((x + r * 3 + (hash(Math.floor(x / 7)) % 4)) / 7) % 3
      const deep = r - top >= 2
      stamp(grid, x, r, '█', { color: s(deep ? ROCK[facet]! : RIDGE[facet]!) })
    }
    // The slope edge, and grass that leans in the wind.
    if (topAt(x + 1) > top && top >= 0 && top <= base && x + 1 < W) {
      stamp(grid, x + 1, top, '◣', { color: behind(grid, x, top) })
    }
    if (top >= 1 && x < ridgeTop && wind >= 1 && hash(x * 3 + 1) % 4 === 0) {
      const lean = mod(x + tick, 4) < 2
      stamp(grid, x, top - 1, wind >= 2 && lean ? (windLeft ? '╲' : '╱') : '╷', { color: s(GRASS[1]), dim: true })
    }
  }
  // Pines on the crest behind the pair: taller ones when there is room.
  if (crest >= 1) {
    const pines = (W >= 60 ? [0.02, 0.06] : [0.03]).map(at => Math.round(W * at))
    pines.forEach((x, k) => {
      const top = topAt(x)
      const sway = wind >= 2 && mod(tick + k, 6) < 3 ? 1 : 0
      stamp(grid, x, top - 1, '█', { color: s(PINE[k % 3]!) })
      if (top - 2 >= 0) stamp(grid, x + (windLeft ? -sway : sway), top - 2, '▲', { color: s(PINE[(k + 1) % 3]!) })
      stamp(grid, x - 1, top - 1, '◢', { color: s(PINE[2]) })
      stamp(grid, x + 1, top - 1, '◣', { color: s(PINE[2]) })
    })
  }

  // The pair on the crest: the spotter on the left, the sniper on the right.
  const pairRow = H >= 2 ? topAt(pairX) - 1 : 0
  const ghillie: Ink = { color: s(GHILLIE[0]) }
  const ghillieLit: Ink = { color: s(GHILLIE[1]) }
  // Spotter: low body, the spotting scope on its little tripod.
  stamp(grid, pairX, pairRow, '▂', ghillie)
  stamp(grid, pairX + 1, pairRow, '▃', ghillieLit)
  stamp(grid, pairX + 2, pairRow, '▄', ghillie)
  stamp(grid, pairX + 3, pairRow, '╤', { color: s(POLE) })
  // Sniper: body, then the rifle with its scope.
  const sniperX = pairX + 5
  stamp(grid, sniperX, pairRow, '▂', ghillie)
  stamp(grid, sniperX + 1, pairRow, '▃', ghillieLit)
  stamp(grid, sniperX + 2, pairRow, '▄', ghillie)
  stamp(grid, sniperX + 3, pairRow, '▬', { color: s(POLE) })
  stamp(grid, sniperX + 4, pairRow, '━', { color: s(POLE) })
  stamp(grid, sniperX + 5, pairRow, '╼', { color: s(POLE) })
  const muzzleX = sniperX + 6

  // The wind streamers: one on the crest, one at the river, one on the yard fence.
  const streamers = [
    { x: pairX - 1 >= 0 ? Math.max(0, pairX - 2) : 0, y: pairRow - 1 },
    { x: riverX - 2, y: H >= 3 ? yardRow - 1 : -1 },
    { x: yardX0 + 1, y: yardRow - 2 },
  ]
  streamers.forEach(({ x, y }, k) => {
    if (y < 0 || x < 0) return
    stamp(grid, x, y + 1, '│', { color: s(POLE) })
    if (wind === 0) {
      stamp(grid, x + 1, y + 1, '▏', { color: s(STREAMER[0]) })
      return
    }
    const flutter = mod(tick + k, 2) === 0
    for (let i = 0; i < Math.min(3, wind + 1); i += 1) {
      const ch = i === Math.min(3, wind + 1) - 1 ? (flutter ? '~' : '-') : wind >= 3 ? '═' : flutter ? '≈' : '~'
      stamp(grid, x + (windLeft ? -1 - i : 1 + i), y, ch, { color: s(STREAMER[i % 2]!), bold: i === 0 })
    }
    stamp(grid, x, y, '╷', { color: s(POLE) })
  })

  // Scope glints: the spotter looks often, the sniper while aiming.
  const glintEvery = [9, 7, 5, 4][intensity] as number
  if (blink(tick, glintEvery, 3, 1)) {
    stamp(grid, pairX + 3, pairRow, '✦', { color: FLASH, bold: true, bg: mix(behind(grid, pairX + 3, pairRow), FLASH, 0.3) })
  }
  if (blink(tick, glintEvery + 2, 11, 1)) {
    stamp(grid, sniperX + 3, pairRow, '✦', { color: FLASH, bold: true, bg: mix(behind(grid, sniperX + 3, pairRow), FLASH, 0.3) })
  }

  // Crows over the forest when it is calm.
  if (intensity === 0 && H >= 4) {
    for (let g = 0; g < 3; g += 1) {
      const x = mod(Math.round(W * (0.35 + g * 0.12)) + Math.floor(tick / 2) * (windLeft ? -1 : 1), W)
      stamp(grid, x, g % Math.max(1, crest - 1), mod(tick + g, 2) === 0 ? 'ˇ' : '˘', { color: s('#3a3d3b') })
    }
  }

  // Targets in the yard: lamp posts, the shed wall, the water tower.
  const targets = [yardX0, shedX + 1, waterX + 1, waterX - 2].filter(x => x < W)
  const shot = (t: number, round: number, tint: string, bright: boolean): void => {
    const tx = targets[hash(round * 11) % targets.length] as number
    const ty = yardRow - (H >= 4 && hash(round) % 2 === 0 ? 1 : 0)
    if (t === 0) {
      flash(grid, muzzleX, pairRow, 0)
      glow(grid, muzzleX, pairRow, 1, FLASH_HOT, 0.25)
    }
    if (t === 1) {
      tracer(grid, muzzleX, pairRow, tx, ty, 1, tint, Math.max(4, Math.min(16, Math.round((tx - muzzleX) / 3))))
      flash(grid, muzzleX, pairRow, 1)
    }
    if (t >= 1 && t <= 3) {
      stamp(grid, tx, ty, t === 1 ? '✶' : '✷', { color: bright ? FLASH : FLASH_HOT, bold: true })
      if (t === 2) smoke(grid, tx, ty - 1, tick, { puffs: 2, life: 4, rise: 0.4, drift: 0.4, seed: round })
    }
  }

  // The sniper's shots: none when calm but a rare one, more the busier it gets.
  const every = [30, 14, 9, 6][intensity] as number
  {
    const shifted = tick + 5
    const t = mod(shifted, every)
    if (t <= 3) shot(t, Math.floor(shifted / every), team.tracer, false)
  }

  // Return fire from the yard into the slope below the pair, from a firefight on.
  if (intensity >= 2) {
    const n = intensity === 3 ? 3 : 2
    for (let k = 0; k < n; k += 1) {
      const per = 7 + k
      const t = mod(tick + k * 3, per)
      const round = Math.floor((tick + k * 3) / per)
      const from = k === 2 ? patrolX + 3 : lights[k % 2]!
      const hitX = ridgeTop + 2 + (hash(round * 3 + k) % Math.max(2, ridgeFoot - ridgeTop - 2))
      const hitY = Math.min(base, topAt(hitX))
      if (t < 3) tracer(grid, from, k === 2 ? patrolRow : yardRow - 1, hitX, hitY, (t + 1) / 3, yard.tracer, 3)
      else if (t === 3) stamp(grid, hitX, hitY - 1 >= 0 ? hitY - 1 : hitY, '✷', { color: FLASH_HOT, bold: true })
      else if (t < 6 && hitY >= 1) smoke(grid, hitX, hitY - 1, tick, { puffs: 2, life: 3, rise: 0.3, drift: windLeft ? -0.5 : 0.5, seed: round })
    }
  }

  // Light mortar rounds on the ridge slope under heavy assault, well clear of the pair.
  if (intensity === 3 && H >= 3) {
    const per = 10
    const t = mod(tick + 6, per)
    const round = Math.floor((tick + 6) / per)
    const from = Math.max(ridgeTop + 3, sniperX + 9)
    const x = from + (hash(round * 7) % Math.max(2, ridgeFoot - from + 2))
    const y = Math.min(base, topAt(x))
    if (t < 3) flash(grid, x, y, t, H >= 5 ? 2 : 1)
    else if (t < 8 && y >= 1) smoke(grid, x, y - 1, tick, { puffs: 3, life: 6, rise: 0.5, drift: windLeft ? -0.6 : 0.6, seed: round })
  }

  // A flare over the valley from a firefight on.
  const flare = (x: number, age: number, life: number): void => {
    const y = Math.min(Math.max(0, yardRow - 2), Math.floor((age * Math.max(1, yardRow - 1)) / life))
    glow(grid, x, y, 2, '#d8c690', 0.32 - age * 0.012)
    stamp(grid, x - Math.floor(age / 6) * (windLeft ? -1 : 1), y, '✦', { color: FLASH, bold: true })
  }
  if (intensity >= 2 && H >= 5) {
    const life = 16
    const t = mod(tick + 2, life)
    flare(Math.round((ridgeFoot + yardX0) / 2) + (hash(Math.floor((tick + 2) / life)) % 6), t, life)
  }

  // A helicopter over the yard under heavy assault.
  if (intensity === 3 && crest >= 3 && W >= 60) {
    const period = 60
    const t = mod(tick, period)
    const x = W - t * 2 + 10
    const y = Math.max(0, crest - 3)
    if (x > yardX0 - 12) {
      sprite(grid, x + 1, y, [rotor(tick, 8)], { '━': { color: s(STEEL[4]) }, '─': { color: s(STEEL[4]) }, '╍': { color: s(STEEL[4]) } })
      stamp(grid, x + 4, y, '┬', { color: s(STEEL[4]) })
      sprite(grid, x, y + 1, HELI, {
        '╼': { color: s(yard.hull[2]) },
        '━': { color: s(yard.hull[1]) },
        '▟': { color: s(yard.hull[1]) },
        '▙': { color: s(yard.hull[1]) },
        '█': { color: s(yard.hull[0]) },
        '▗': { color: s(yard.hull[2]) },
        w: { ch: '▀', color: yard.accent, bg: s(yard.hull[0]) },
      })
    }
  }

  // The burst after a finished turn: the rifle fires at the yard, or the spotter
  // calls a flare over it (the shot when the band is too short for a sky).
  if (burst !== null) {
    if (phase % 2 === 1 && H >= 4) {
      const x = Math.round((yardX0 + waterX) / 2)
      if (burst === 0) {
        flash(grid, x, 0, 0, 2)
        glow(grid, x, 0, 3, '#e0d098', 0.5)
      } else {
        flare(x, burst, 8)
        glow(grid, x, Math.min(yardRow - 2, Math.floor(burst / 2)), 3, '#e0d098', 0.35)
      }
      stamp(grid, pairX + 3, pairRow, '✦', { color: FLASH, bold: true })
    } else if (burst <= 3) {
      stamp(grid, sniperX + 3, pairRow, '✦', { color: FLASH, bold: true })
      shot(burst, 500 + phase, TEXT, true)
    }
  }

  return grid.map((cells, r): BandRow => ({ key: `sr${r}`, cells }))
}
