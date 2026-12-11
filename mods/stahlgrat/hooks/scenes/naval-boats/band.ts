import { fill, hash } from '../cells'
import { crossing, flash, mirror, mod, rotor, smoke, sprite, stamp, tracer, widthOf } from '../fx'
import type { Grid, Ink } from '../fx'
import { BARREL, blocOf, CONCRETE, dayPart, FLASH, FLASH_HOT, FOAM, LAMP, mix, SAND, skyOf, STEEL, TRACK, WATER } from '../palette'
import type { Bloc, DayPart } from '../palette'
import type { SceneBand } from '../scene'
import type { BandRow } from '../types'

// Fast boats in the Saltspur Atoll lagoon (map 13.x), under Signal Dune with its
// reed beds and moored barges. The near lane is closest and fastest, the far lane
// slow and small. Calm: an attack boat on patrol, its wake folding out behind.
// Busier: assault boats racing through, an enemy boat in the far lane trading
// fire, near-miss splashes, then a helicopter and shells from the dune. A
// finished turn fires the bow gun, drops a shell close by, or lights a flare.

const MAX_ROWS = 8
const HAZE = '#6a5a4a'
const CLOUD = ['#7d848b', '#666d74'] as const
const REED = ['#8a8a4a', '#6f7a44'] as const
const RUST = '#6A4E3E'

const shade = (color: string, part: DayPart): string =>
  part === 'night' ? mix(color, '#0b0c0e', 0.55) : part === 'dusk' ? mix(color, '#3a2a20', 0.25) : color

// Attack boats facing right, two rows: guns and console, then the hull at the
// waterline. Skerry (PAX): open console, gun tubs fore and aft. Brandung (GEC):
// angular wheelhouse, bow turret.
const SKERRY = [' ╾▄ ▟w▖ ▄╼', '▀▀▀▀▀▀▀▀▀◤'] as const
const BRANDUNG = ['  ▄▟█w▙▄╼ ', '▀▀▀▀▀▀▀▀▀◤'] as const
const PATROL_LOW = '▀▀▟w▀▀◤'
// Assault boat facing right: outboard motor, low hull, raked bow.
const ASSAULT = '▖▀▀▀◤'
// Attack helicopter facing right.
const HELI = '╼m━▃▅▆◣'

type Boat = { x: number; y: number; w: number; dir: 1 | -1; bloc: Bloc }

export const band: SceneBand = input => {
  const { columns: W, maxRows, tick, phase, intensity, burst, local } = input
  const H = Math.max(1, Math.min(maxRows, MAX_ROWS))
  const part = dayPart(local)
  const night = part === 'night'
  const s = (c: string): string => shade(c, part)

  // Rows from the bottom: near, mid and far water, the far shore, then sky.
  const near = H - 1
  const mid = H >= 3 ? H - 2 : -1
  const far = H >= 4 ? H - 3 : -1
  const shore = H >= 4 ? H - 4 : H >= 2 ? 0 : -1
  const skyN = Math.max(0, shore)
  const skyAt = (r: number): string => mix(skyOf(part, r, Math.max(1, skyN + 1)), s(HAZE), (intensity * 0.08 * (r + 1)) / Math.max(1, skyN + 1))
  const waterOf = (r: number): string => s(r === near ? WATER[2] : r === mid ? WATER[1] : WATER[0])
  const grid: Grid = Array.from({ length: H }, (_, r) => fill(W, { ch: ' ', bg: r < skyN ? skyAt(r) : r === shore ? s(SAND[1]) : waterOf(r) }))

  const bloc: Bloc = Math.floor(tick / 300) % 2 === 0 ? 'pax' : 'gec'
  const enemy: Bloc = bloc === 'pax' ? 'gec' : 'pax'

  // Clouds.
  if (skyN >= 3) {
    for (let x = 0; x < W; x += 1) {
      const u = x + Math.floor(tick / 9)
      const n = Math.sin(u * 0.1) + 0.6 * Math.sin(u * 0.31 + 1)
      if (n > 0.45) stamp(grid, x, 0, ' ', { bg: s(CLOUD[intensity >= 2 ? 1 : 0]) })
      else if (n > -0.05) stamp(grid, x, 0, '▀', { color: s(CLOUD[intensity >= 2 ? 1 : 0]) })
    }
  }

  // The far shore: barrier sand, Signal Dune, reed beds, moored barges, the casemate.
  const duneX = Math.round(W * 0.58)
  const duneW = Math.max(6, Math.round(W * 0.16))
  if (shore >= 0) {
    for (let x = 0; x < W; x += 1) {
      const k = hash(x * 7 + 2) % 8
      const reed = x < Math.round(W * 0.3) || (x > duneX + duneW && x < Math.round(W * 0.86))
      if (reed && k < 5) stamp(grid, x, shore, k < 3 ? '╽' : '╿', { color: s(REED[k % 2] as string), bg: s(SAND[2]) })
      else stamp(grid, x, shore, k === 6 ? '·' : ' ', { color: s(SAND[3]), bg: s(SAND[1]) })
    }
    // Signal Dune rising into the sky above the shore row.
    if (shore >= 1) {
      for (let x = duneX; x < duneX + duneW; x += 1) {
        const a = 1 - Math.abs(x - (duneX + duneW / 2)) / (duneW / 2)
        const eighth = Math.round(a * 8)
        if (eighth >= 8) stamp(grid, x, shore - 1, '█', { color: s(SAND[2]) })
        else if (eighth > 0) stamp(grid, x, shore - 1, ' ▁▂▃▄▅▆▇'[eighth] as string, { color: s(x < duneX + duneW / 2 ? SAND[1] : SAND[2]) })
        if (shore >= 2 && a > 0.75) stamp(grid, x, shore - 2, a > 0.9 ? '▃' : '▁', { color: s(SAND[1]) })
      }
      // The mast on the dune with its lamp.
      const mx = duneX + Math.floor(duneW / 2)
      const mr = Math.max(0, shore - (shore >= 2 ? 3 : 2))
      stamp(grid, mx, mr, mod(tick, 4) < 2 ? '•' : '·', { color: '#ff5a4a' })
    }
    // Moored barges and the casemate.
    if (W >= 40) {
      const bx = Math.round(W * 0.88)
      sprite(grid, bx, shore, ['▄▄▄▄'], { '▄': { color: s(RUST) } })
      if (night) stamp(grid, bx + 1, shore, '▪', { color: LAMP, bg: s(SAND[1]) })
      const cx = Math.round(W * 0.36)
      sprite(grid, cx, shore, ['▟▀▀▙'], { '▟': { color: s(CONCRETE[2]) }, '▀': { color: s(CONCRETE[1]) }, '▙': { color: s(CONCRETE[2]) } })
    }
  }

  // Water: waves drifting at three speeds, slower further out.
  for (const [r, speed] of [[near, 1], [mid, 2], [far, 4]] as const) {
    if (r < 0) continue
    for (let x = 0; x < W; x += 1) {
      const u = x + Math.floor(tick / speed)
      const k = hash(u * 13 + r * 101) % 11
      if (k < 2) stamp(grid, x, r, k === 0 ? '~' : '˜', { color: s(mix(WATER[0], FOAM, r === near ? 0.4 : 0.25)), bg: waterOf(r) })
    }
  }

  // Boats: where each is this tick.
  const boats: Boat[] = []
  const pw = widthOf(SKERRY)
  // The attack boat on patrol, in the near lane: slow when calm, quicker when busy.
  {
    const slow = [4, 3, 2, 2][intensity] as number
    const w = H >= 2 ? pw : widthOf([PATROL_LOW])
    // Back and forth along the lane, turning at each end.
    const span = Math.max(1, W - w - 4) * slow
    const p = mod(tick + 37, span * 2)
    const x = 2 + Math.floor((p < span ? p : span * 2 - p) / slow)
    boats.push({ x, y: near, w, dir: p < span ? 1 : -1, bloc })
  }
  // Assault boats racing in the mid lane (the near lane when there is none).
  const racers = Math.min(H >= 3 ? 2 : 1, [0, 1, 2, 2][intensity] as number)
  for (let k = 0; k < racers; k += 1) {
    const w = widthOf([ASSAULT])
    const lane = mid >= 0 ? mid : near
    boats.push({ x: crossing(tick, W, w, Math.max(8, Math.round((W + 2 * w) / 2)), 11 + k * 17), y: lane, w, dir: 1, bloc })
  }
  // The enemy boat in the far lane, going the other way, from a firefight on.
  if (intensity >= 2 && far >= 0) {
    const w = pw
    const period = (W + 2 * w) * 2
    boats.push({ x: W - w - crossing(tick, W, w, period, 29), y: far, w, dir: -1, bloc: enemy })
    if (intensity === 3) boats.push({ x: W - w - crossing(tick + Math.round(period / 2), W, w, period, 29), y: far, w, dir: -1, bloc: enemy })
  }

  // Wakes behind every boat, folding out on the row below; spray at the bow.
  for (const b of boats) {
    const back = b.dir === 1 ? b.x - 1 : b.x + b.w
    const len = b.y === near ? 10 : b.y === mid ? 7 : 4
    for (let d = 0; d < len; d += 1) {
      const x = back - b.dir * d
      const cell = grid[b.y]?.[x]
      if (cell === undefined) continue
      const ch = d < 2 ? '═' : d < 4 ? '≈' : mod(d + tick, 2) === 0 ? '~' : '˜'
      stamp(grid, x, b.y, ch, { color: s(mix(FOAM, WATER[1], d / len)), bg: waterOf(b.y), dim: d >= 4 })
      const below = b.y + 1
      if (d >= 3 && below <= near && mod(d + tick, 3) !== 0) {
        stamp(grid, x - b.dir * Math.floor(d / 3), below, '˜', { color: s(mix(FOAM, WATER[2], 0.5 + d / (2 * len))), bg: waterOf(below) })
      }
    }
    const bow = b.dir === 1 ? b.x + b.w : b.x - 1
    stamp(grid, bow, b.y, mod(tick, 2) === 0 ? '›' : '»', { color: s(FOAM), bg: waterOf(b.y) })
    if (b.y >= 1 && grid[b.y - 1]?.[bow + b.dir] !== undefined && b.y - 1 !== shore) {
      stamp(grid, bow + (mod(tick, 2) === 0 ? 0 : b.dir), b.y - 1, mod(tick, 3) === 0 ? '˙' : '·', { color: s(FOAM) })
    }
  }

  // The boats themselves.
  const boatInk = (b: Bloc): Record<string, Ink> => {
    const { accent, hull } = blocOf(b)
    const grey = b === 'pax' ? STEEL[4] : '#4a5048'
    return {
      '▀': { color: s(grey) }, '◤': { color: s(grey) }, '▖': { color: s(TRACK) },
      '▄': { color: s(hull[1]) }, '▟': { color: s(hull[1]) }, '▙': { color: s(hull[1]) },
      '█': { color: s(hull[1]) }, w: { ch: '█', color: mix(s(hull[0]), accent, 0.4) }, '╾': { color: s(BARREL) }, '╼': { color: s(BARREL) },
    }
  }
  for (const b of boats) {
    const small = b.w === widthOf([ASSAULT])
    let lines: readonly string[] = small ? [ASSAULT] : H >= 2 ? (b.bloc === 'pax' ? SKERRY : BRANDUNG) : [PATROL_LOW]
    if (b.dir === -1) lines = mirror(lines)
    sprite(grid, b.x, b.y - lines.length + 1, lines, boatInk(b.bloc))
    if (night && !small) stamp(grid, b.dir === 1 ? b.x + b.w - 1 : b.x, b.y, '•', { color: b.dir === 1 ? '#5fd35f' : '#ff5a4a' })
  }

  // Gulls when calm; a helicopter over the lagoon under heavy assault.
  if (intensity === 0 && skyN >= 2) {
    for (let g = 0; g < 3; g += 1) {
      const x = mod(Math.round(W * (0.15 + g * 0.3)) + Math.floor(tick / 3), W)
      stamp(grid, x, g % skyN, mod(tick + g, 2) === 0 ? 'ˇ' : '˘', { color: s('#d8d4c8') })
    }
  }
  if (intensity === 3 && skyN >= 2 && W >= 40) {
    const { hull, accent } = blocOf(bloc)
    const hx = Math.round(W * 0.2 + Math.sin(tick / 7) * W * 0.1)
    sprite(grid, hx - 1, 0, [rotor(tick, 9)], { '━': { color: s(BARREL) }, '─': { ch: '╌', color: s(BARREL) }, '╍': { color: s(BARREL) } })
    sprite(grid, hx, 1, [HELI], { '╼': { color: s(hull[2]) }, m: { ch: '━', color: accent }, '━': { color: s(hull[2]) }, '▃': { color: s(hull[2]) }, '▅': { color: s(hull[1]) }, '▆': { color: s(hull[1]) }, '◣': { color: s(hull[1]) } })
  }

  // A splash where a round hits the water: a white column, then foam.
  const splash = (x: number, y: number, age: number): void => {
    if (age < 0 || age > 3 || grid[y] === undefined) return
    const top = ['│', '┃', '░', '~'][age] as string
    stamp(grid, x, y, top, { color: s(FOAM), bold: age <= 1 })
    if (age <= 1 && y >= 1 && y - 1 !== shore) stamp(grid, x, y - 1, age === 0 ? '·' : '│', { color: s(FOAM) })
    if (age === 1 && y >= 2 && y - 2 !== shore) stamp(grid, x, y - 2, '˙', { color: s(FOAM) })
  }

  const patrol = boats[0] as Boat
  const bowGun = { x: patrol.dir === 1 ? patrol.x + patrol.w - 1 : patrol.x, y: H >= 2 ? patrol.y - 1 : patrol.y }
  const aimRow = far >= 0 ? far : mid >= 0 ? mid : shore >= 0 ? shore : near

  // The burst after a finished turn: the bow gun's long burst, a shell close
  // by, or a flare over the lagoon. Drawn before the steady fire, so it only adds.
  if (burst !== null) {
    const kind = mod(phase, 3)
    if (kind === 0) {
      // On one row the stern gun fires back, clear of the bow gun's usual shots.
      const d = H === 1 ? -patrol.dir : patrol.dir
      const from = H === 1 ? (patrol.dir === 1 ? patrol.x : patrol.x + patrol.w - 1) : bowGun.x
      const gx = Math.min(W - 1, Math.max(0, from + d))
      if (burst <= 1) flash(grid, gx, bowGun.y, burst, 1)
      for (let k = 0; k < 3; k += 1) {
        const tx = Math.min(W - 1, Math.max(0, gx + d * (5 + k * Math.max(3, Math.round(W * 0.06)))))
        if (burst <= 2) tracer(grid, gx + d, bowGun.y, tx, aimRow, Math.min(1, (burst + 1) / 2 - k * 0.15), FLASH, 3)
        if (burst >= 1) splash(tx, aimRow, burst - 1)
      }
    } else if (kind === 1) {
      // A shell from the dune lands just ahead of the patrol boat.
      const ahead = H === 1 ? -patrol.dir : patrol.dir
      const sx = Math.min(W - 2, Math.max(1, ahead === 1 ? patrol.x + patrol.w + 3 : patrol.x - 4))
      const sy = near
      flash(grid, sx, sy, Math.min(2, burst), H >= 3 ? 2 : 1)
      if (burst >= 1) splash(sx + 1, sy, burst - 1)
      if (burst <= 1) splash(sx - 2, sy, burst)
    }
  }

  // The steady fire: bow gun bursts at the far lane from contact on, enemy fire
  // back from a firefight on, shells from the dune under heavy assault.
  const enemyBoats = boats.filter(b => b.dir === -1)
  if (intensity >= 1) {
    const every = [0, 9, 6, 4][intensity] as number
    const ft = mod(tick + 2, every)
    const foeBoat = enemyBoats[0]
    const d = patrol.dir
    const tx = foeBoat !== undefined ? foeBoat.x + 2 : Math.min(W - 1, Math.max(0, bowGun.x + d * Math.max(6, Math.round(W * 0.2))))
    if (ft < 2) {
      flash(grid, bowGun.x + d, bowGun.y, ft, 1)
      tracer(grid, bowGun.x + 2 * d, bowGun.y, tx, aimRow, (ft + 1) / 2, blocOf(bloc).tracer, 3)
    } else if (ft >= 2 && ft <= 4) {
      splash(tx + 1 + (hash(tick) % 3), Math.min(near, aimRow + 1), ft - 2)
    }
  }
  for (const [k, e] of enemyBoats.entries()) {
    const ft = mod(tick + 3 + k * 2, 7)
    const gun = { x: e.x, y: e.y - 1 }
    if (ft < 2 && gun.x > 0 && gun.x < W) {
      stamp(grid, gun.x - 1, gun.y, '✶', { color: FLASH_HOT, bold: true })
      tracer(grid, gun.x - 2, gun.y, patrol.x + 3, near, (ft + 1) / 2, blocOf(enemy).tracer, 3)
    } else if (ft >= 2 && ft <= 4) {
      splash(Math.max(0, patrol.x - 2 + (hash(tick + k) % 6)), mid >= 0 ? mid : near, ft - 2)
    }
  }
  if (intensity === 3 && shore >= 1) {
    const st = mod(tick + 5, 9)
    const sx = Math.round(W * (0.3 + (hash(Math.floor(tick / 9)) % 40) / 100))
    if (st === 0) flash(grid, duneX + Math.floor(duneW / 2), shore - 1, 0, 1)
    if (st >= 2 && st <= 5) splash(sx, mid >= 0 ? mid : near, st - 2)
    smoke(grid, duneX + 2, shore - 1, tick, { puffs: 3, life: 7, rise: 0.4, drift: 0.5, seed: 5 })
  }

  // A flare over the lagoon, on top of everything, with its light on the water.
  if (burst !== null && mod(phase, 3) === 2) {
    const fx = Math.round(W * 0.5) + burst
    const fy = Math.min(Math.max(0, near - 1), burst === 0 ? Math.max(0, near - 1) : Math.max(0, Math.floor(burst / 2)))
    for (let d = -1; d <= 1; d += 2) stamp(grid, fx + d, fy, '─', { color: FLASH_HOT, bold: true })
    stamp(grid, fx, fy, '✦', { color: FLASH, bold: true, bg: mix(grid[fy]?.[fx]?.bg ?? '#000000', LAMP, 0.45) })
    for (let r = fy + 1; r <= near; r += 1) {
      const cell = grid[r]?.[fx]
      if (cell !== undefined && r > shore) stamp(grid, fx, r, cell.ch === ' ' ? '╎' : cell.ch, { color: cell.color ?? LAMP, bg: mix(cell.bg ?? '#000000', LAMP, 0.25) })
    }
    stamp(grid, fx - 2, Math.min(near, fy + 1), '✦', { color: FLASH, bold: true })
  }

  return grid.map((cells, r): BandRow => ({ key: `nb${r}`, cells }))
}
