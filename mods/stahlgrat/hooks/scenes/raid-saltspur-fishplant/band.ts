import { fill, hash } from '../cells'
import { behind, mod, stamp } from '../fx'
import type { Grid } from '../fx'
import { LAMP, mix } from '../palette'
import type { SceneBand } from '../scene'
import type { BandRow, Cell } from '../types'

// Boat raid on Saltspur Atoll (GDD maps v5): the old fish plant at Causeway Head,
// the site Range Control uses on the Proving Ground, under the moon. Left to right:
// the lagoon arm with the moon's path on the water and the causeway on the far
// shore, then the plant: the quay with its lamps, the sawtooth sheds, the chimney.
// A PAX Wader RB-6, a black inflatable, glides up the arm with four crew, lands at
// the slip and the crew slip into the plant; then the next boat. Calm: lamps and
// moonlight. Busier: a sentry with a torch on the quay, a roof searchlight sweeping
// the water, then a flare over the arm. A finished turn is one suppressed shot
// from the boat that puts a quay lamp out for a while. Night only: it ignores the clock.

const MAX_ROWS = 8
const SKY = ['#070b14', '#0a101b', '#0e1522', '#121b2a'] as const
const WATER = ['#0b1520', '#0d1824', '#0f1b29'] as const
const SHORE = '#0a0f16'
const MOON = '#e6ebf2'
const GLITTER = '#8fa3b8'
const BUILDING = '#06090e'
const ROOF_EDGE = '#243042'
const QUAY = '#1a222d'
const HULL = '#020305'
const FIGURE = '#030508'
const SEARCH = '#dfe8f0'
const FLARE = '#fff1c2'
const BEACON = '#ff5a4a'

// Brightens a cell by `a` (0 to 1) towards `tint`.
const light = (grid: Grid, x: number, y: number, a: number, tint: string): void => {
  const cell = grid[y]?.[x]
  if (cell === undefined || a <= 0.01) return
  const lit: Cell = { ...cell }
  if (cell.bg !== undefined) lit.bg = mix(cell.bg, tint, Math.min(0.8, a))
  if (cell.color !== undefined && cell.ch !== '█') lit.color = mix(cell.color, tint, Math.min(0.8, a * 0.6))
  ;(grid[y] as Cell[])[x] = lit
}

export const band: SceneBand = input => {
  const { columns: W, maxRows, tick, step, intensity, burst } = input
  const H = Math.max(1, Math.min(maxRows, MAX_ROWS))

  // Rows from the bottom: water, the quay (and far water to its left), the far shore, sky.
  const waterRows = H >= 7 ? 3 : H >= 4 ? 2 : 1
  const quay = H - waterRows - 1
  const horizon = quay - 1
  const skyRows = Math.max(0, horizon)
  const wTop = quay + 1
  const grid: Grid = []

  for (let r = 0; r < H; r += 1) {
    const bg = r < skyRows ? (SKY[Math.round((r * (SKY.length - 1)) / Math.max(1, skyRows - 1))] as string) : r === horizon ? SHORE : r <= quay ? WATER[0] : (WATER[Math.min(2, r - wTop)] as string)
    grid.push(fill(W, { ch: ' ', bg }))
  }

  // Places, as columns.
  const plantX = Math.round(W * 0.56)
  const chimX = Math.round(W * 0.82)
  const moonX = Math.round(W * 0.2)
  const lampXs: number[] = []
  for (let x = plantX + 2; x < W - 1; x += Math.max(7, Math.round(W * 0.13))) lampXs.push(x)

  // Stars, a slow cloud bank, the moon.
  for (let r = 0; r < skyRows; r += 1) {
    for (let x = 0; x < W; x += 1) {
      const h = hash(x * 131 + r * 977)
      if (h % 13 === 0) stamp(grid, x, r, '˙', { color: h % 3 === 0 ? '#8f9aa8' : '#4f5a68' })
    }
  }
  const cloudAt = (x: number): number => Math.sin((x + Math.floor(tick / 8)) * 0.13) + Math.sin((x + Math.floor(tick / 8)) * 0.051 + 2)
  const cloudRow = skyRows >= 2 ? 1 : -1
  if (cloudRow >= 0) {
    for (let x = 0; x < W; x += 1) {
      if (cloudAt(x) > 0.9) stamp(grid, x, cloudRow, cloudAt(x) > 1.3 ? '▓' : '░', { color: '#1b2433' })
    }
  }
  const veiled = cloudRow >= 0 && cloudAt(moonX) > 0.9
  // In a low band the moon sits on the far shore.
  const moonRow = skyRows >= 1 ? 0 : horizon

  // The far shore: low tundra and the causeway running off from the plant.
  if (horizon >= 0) {
    for (let x = 0; x < plantX; x += 1) {
      const h = hash(Math.floor(x / 3) * 41 + 9) % 3
      stamp(grid, x, horizon, ' ▁▂'[h] as string, { color: '#111823' })
    }
    for (let x = Math.max(0, plantX - Math.round(W * 0.22)); x < plantX; x += 1) {
      stamp(grid, x, horizon, mod(x - plantX, 4) === 0 ? '┬' : '─', { color: '#1c2532' })
    }
  }

  // The plant: sawtooth sheds, a taller hall, the chimney with its red light.
  const roofTop = Math.max(0, quay - 3)
  if (quay >= 1) {
    for (let x = plantX; x < W; x += 1) {
      const hall = x >= Math.round(W * 0.64) && x < Math.round(W * 0.78)
      const top = hall ? roofTop : Math.max(0, quay - 2)
      for (let r = top; r < quay; r += 1) {
        if (r === top) stamp(grid, x, r, hall ? '▄' : mod(x - plantX, 3) === 0 ? '◢' : '█', { color: BUILDING })
        else stamp(grid, x, r, '█', { color: BUILDING })
      }
      // A moonlit edge along the roofs.
      if (top >= 1 && !hall && mod(x - plantX, 3) === 0) stamp(grid, x, top, '◢', { color: ROOF_EDGE })
      if (hall && top >= 0) stamp(grid, x, top, '▄', { color: BUILDING, bg: mix(behind(grid, x, top), ROOF_EDGE, 0.35) })
    }
    // A few dim windows.
    for (let x = plantX + 1; x < W; x += 4) {
      const r = quay - 1
      if (hash(x * 19) % 3 === 0 && r >= 0) stamp(grid, x, r, '▪', { color: hash(x * 7) % 4 === 0 ? mix(LAMP, BUILDING, 0.55) : '#141b25', bg: BUILDING })
    }
    for (let r = 0; r < quay; r += 1) stamp(grid, chimX, r, '█', { color: '#080c12' })
    if (mod(step, 3) !== 2) stamp(grid, chimX, 0, '•', { color: BEACON, bg: mix(SKY[0], BEACON, 0.12), dim: true })
  }

  if (moonRow >= 0) {
    const moon = veiled ? mix(MOON, SKY[1], 0.55) : MOON
    stamp(grid, moonX, moonRow, '●', { color: moon, bg: mix(behind(grid, moonX, moonRow), MOON, veiled ? 0.05 : 0.12) })
    light(grid, moonX - 1, moonRow, veiled ? 0.02 : 0.06, MOON)
    light(grid, moonX + 1, moonRow, veiled ? 0.02 : 0.06, MOON)
  }

  // The water: dark ripples, and the moon's path under it.
  for (let r = Math.max(0, quay); r < H; r += 1) {
    const isFar = r === quay
    const spread = 1 + (r - Math.max(0, quay)) * 2
    for (let x = 0; x < (isFar ? plantX : W); x += 1) {
      const h = hash(x * 31 + r * 71 + Math.floor(tick / 3) * 977)
      if (moonRow >= 0 && Math.abs(x - moonX) <= spread && h % 3 !== 0) {
        stamp(grid, x, r, h % 2 === 0 ? '─' : '╌', { color: veiled ? '#4a5868' : GLITTER, dim: Math.abs(x - moonX) > spread / 2 })
      } else if (h % 17 === 0) {
        stamp(grid, x, r, '~', { color: '#1d2b3a' })
      }
    }
  }

  // The quay: concrete with bollards, and the slip down to the water.
  const quayRow = Math.max(0, quay)
  for (let x = plantX; x < W; x += 1) {
    stamp(grid, x, quayRow, mod(x - plantX, 7) === 3 ? '▪' : '▁', { color: '#2a3442', bg: QUAY })
  }
  stamp(grid, plantX, quayRow, '◢', { color: QUAY, bg: WATER[0] })

  // The boat: glides one cell every 2 ticks up to the slip, waits while the crew go ashore.
  const BW = W >= 40 ? 9 : 7
  const arrive = plantX - 1
  const travel = (arrive + BW) * 2
  const period = travel + 36
  const t = mod(tick, period)
  const bow = Math.min(arrive, -BW + Math.floor(t / 2) + BW - 1)
  const ashore = t < travel ? 0 : Math.min(4, Math.floor((t - travel) / 5))
  const boatRow = wTop < H ? wTop : H - 1
  const lit: number[][] = Array.from({ length: H }, () => Array.from({ length: W }, () => 0))
  const warm: number[][] = Array.from({ length: H }, () => Array.from({ length: W }, () => 0))
  const add = (map: number[][], x: number, y: number, a: number): void => {
    const row = map[y]
    if (row !== undefined && x >= 0 && x < W) row[x] = Math.max(row[x] as number, a)
  }

  // The lamps: a warm pool on the quay and a wavering streak on the water below.
  const lampRow = quay >= 1 ? quay - 1 : 0
  const outLamp = burst !== null && burst >= 1 ? lampXs[0] : undefined
  for (const lx of lampXs) {
    if (lx === outLamp) continue
    for (let x = lx - 3; x <= lx + 3; x += 1) add(warm, x, quayRow, 0.24 * (1 - Math.abs(x - lx) / 4))
    if (lampRow !== quayRow) add(warm, lx, lampRow, 0.15)
  }

  // A sentry walks the far end of the quay with a torch from contact on, clear of the crew's path.
  let sentry = -1
  if (intensity >= 1 && W >= 40) {
    const lo = Math.round(W * 0.64) + 1
    const span = Math.max(1, W - 4 - lo)
    const s = mod(Math.floor(tick / 4), span * 2)
    sentry = lo + (s < span ? s : span * 2 - s)
    const dir = s < span ? 1 : -1
    for (let k = 1; k <= 3; k += 1) add(warm, sentry + dir * k, quayRow, 0.4 - k * 0.08)
  }

  // A searchlight on the hall roof sweeps the water from a firefight on.
  const searchX = Math.round(W * 0.7)
  if (intensity >= 2 && quay >= 1) {
    const sweep = 0.5 + 0.5 * Math.sin(tick * 0.07)
    const reach = Math.round(searchX * 0.85)
    const tx = searchX - Math.round(reach * (0.2 + 0.8 * sweep))
    const rx = 4 + Math.round(W * 0.03)
    for (let x = Math.max(0, tx - rx); x < searchX; x += 1) {
      const f = Math.min(1, (searchX - x) / Math.max(1, searchX - tx))
      add(lit, x, Math.round(roofTop + (H - 1 - roofTop) * f), 0.06)
      for (let y = wTop; y < H; y += 1) {
        const d = Math.hypot((x - tx) / rx, (y - (H - 1)) / 1.8)
        if (d < 1) add(lit, x, y, 0.5 * (1 - d) ** 1.2)
      }
    }
  }

  // A flare over the arm under heavy assault: up from the plant, then down slowly.
  const flareAge = mod(tick + 5, 40)
  const flareUp = intensity >= 3 && flareAge < 24 && H >= 2
  if (flareUp) {
    const fx = Math.round(W * 0.34) + Math.floor(flareAge / 6)
    const fy = flareAge < 3 ? Math.max(0, quay - flareAge) : Math.min(Math.max(0, quay - 1), Math.floor((flareAge - 3) / 7))
    const power = flareAge < 3 ? 0.4 : flareAge > 19 ? (24 - flareAge) / 5 : 1
    for (let y = 0; y < H; y += 1) {
      for (let x = 0; x < W; x += 1) {
        const d = Math.hypot((x - fx) / 2.6, y - fy)
        add(warm, x, y, 0.06 * power + Math.max(0, 1 - d / 7) ** 2 * 0.4 * power)
      }
    }
    for (let y = wTop; y < H; y += 1) if (mod(tick + y, 3) !== 0) stamp(grid, fx, y, '╎', { color: mix(FLARE, WATER[1], 0.5) })
    stamp(grid, fx, fy, flareAge < 3 ? '•' : '✶', { color: FLARE, bold: flareAge >= 3 })
  }

  // The crew keep low when a light is on the boat.
  const boatLit = (x: number): boolean => ((lit[boatRow] as number[])[x] ?? 0) > 0.12 || flareUp

  // Wake: a fading trail of foam behind the boat while it moves.
  const moving = t < travel && bow < arrive
  const stern = bow - BW + 1
  if (moving) {
    for (let k = 1; k <= 6; k += 1) {
      const x = stern - k
      if (mod(x + Math.floor(tick / 2), 2) === 0 || k <= 2) stamp(grid, x, boatRow, k <= 2 ? '‿' : '·', { color: mix('#8fa3b8', WATER[0], 0.3 + k * 0.1) })
    }
    stamp(grid, bow + 1, boatRow, '›', { color: mix('#8fa3b8', WATER[0], 0.4) })
  }

  // The Wader RB-6: outboard at the stern, crew humps, pointed bow.
  const crewLeft = 4 - ashore
  const shape = BW === 9 ? ['▙', '▄', '▆', '▄', '▆', '▆', '▄', '▆', '◣'] : ['▙', '▆', '▄', '▆', '▆', '▄', '◣']
  let crewSeen = 0
  shape.forEach((ch, i) => {
    const x = stern + i
    let glyph = ch
    if (ch === '▆') {
      crewSeen += 1
      if (crewSeen > crewLeft || boatLit(x)) glyph = '▄'
    }
    stamp(grid, x, boatRow, glyph, { color: HULL })
  })

  // Crew ashore walk along the quay into the dark of the sheds.
  for (let k = 0; k < ashore; k += 1) {
    const x = plantX + 1 + Math.floor((t - travel - k * 5) / 3)
    if (x < Math.round(W * 0.64)) stamp(grid, x, quayRow, mod(tick + k, 2) === 0 ? 'λ' : 'Λ', { color: FIGURE })
  }

  // Light everything, cool searchlight first, then the warm lamps, torch and flare.
  for (let y = 0; y < H; y += 1) {
    for (let x = 0; x < W; x += 1) {
      light(grid, x, y, (lit[y] as number[])[x] as number, SEARCH)
      light(grid, x, y, (warm[y] as number[])[x] as number, LAMP)
    }
  }

  // Lamp heads and their streaks on the water.
  for (const lx of lampXs) {
    const on = lx !== outLamp
    stamp(grid, lx, lampRow, on ? '●' : '○', on ? { color: LAMP, bold: true, bg: mix(behind(grid, lx, lampRow), LAMP, 0.25) } : { color: '#3a4250' })
    if (on && quay >= 0) {
      for (let y = wTop; y < H; y += 1) {
        const x = lx + (hash(y * 13 + Math.floor(tick / 2) + lx) % 3 === 0 ? 1 : 0)
        stamp(grid, x, y, y === wTop ? '│' : '╎', { color: mix(LAMP, WATER[1], 0.35 + (y - wTop) * 0.15) })
      }
    }
  }

  // The sentry, the searchlight head.
  // The sentry stands on the quay, dark against the lamp pools.
  if (sentry >= 0) stamp(grid, sentry, quayRow, '╽', { color: FIGURE })
  if (intensity >= 2 && quay >= 1) stamp(grid, searchX, roofTop, '◖', { color: SEARCH, bold: true, bg: mix(behind(grid, searchX, roofTop), SEARCH, 0.3) })

  // The burst: one suppressed shot from the bow, a spark at the lamp, glass falling.
  if (burst !== null && lampXs[0] !== undefined) {
    if (burst === 0) stamp(grid, bow + 1, boatRow, '·', { color: '#e8ecf2', bold: true, bg: mix(behind(grid, bow + 1, boatRow), '#e8ecf2', 0.25) })
    if (burst === 1) stamp(grid, lampXs[0], lampRow, '*', { color: '#e8ecf2', bold: true })
    if (burst === 2 && lampRow + 1 < H) stamp(grid, lampXs[0], lampRow + 1, '·', { color: '#9aa4b0' })
  }

  return grid.map((cells, r): BandRow => ({ key: `rs${r}`, cells }))
}
