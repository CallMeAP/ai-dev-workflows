import { fill, hash } from '../cells'
import { behind, mod, sprite, stamp } from '../fx'
import type { Grid } from '../fx'
import { mix } from '../palette'
import type { SceneBand } from '../scene'
import type { BandRow, Cell } from '../types'

// Sneak raid in the Grenzwald (GDD maps v5), seen through night-vision goggles:
// the whole band is green. A PAX recon team creeps from the left between the pine
// trunks towards a GEC sentry line on the right: wire, and a watch tower whose lamp
// sweeps slowly between the trunks. The team goes flat when the light finds them.
// Calm: one lamp. Busier: a sentry walks the wire with a torch, a second lamp and
// the team's IR laser, then an illumination flare that washes the goggles out.
// A finished turn is one suppressed shot that puts the tower lamp out for a while.
// Night only: it ignores the clock and always draws the goggle view.

const MAX_ROWS = 8
const DARK = '#010502'
const BRIGHT = '#c8ffb8'

// A goggle green for a brightness of 0 (black) to 1 (white-green).
const g = (l: number): string => mix(DARK, BRIGHT, Math.max(0, Math.min(1, l)))

const TRUNK = g(0.015)
const FIGURE = g(0)
const STEEL = g(0.06)

// The watch tower: roof, cabin with the sentry in its window, floor, then legs.
const TOWER = ['▗▄▄▄▖', '▐▛s▜▌', '▝┳━┳▘'] as const

// Brightens a cell by `a` (0 to 1) towards the goggles' white-green.
const light = (grid: Grid, x: number, y: number, a: number): void => {
  const cell = grid[y]?.[x]
  if (cell === undefined || a <= 0.01) return
  const lit: Cell = { ...cell }
  if (cell.bg !== undefined) lit.bg = mix(cell.bg, BRIGHT, Math.min(0.85, a))
  if (cell.color !== undefined && cell.ch !== '█') lit.color = mix(cell.color, BRIGHT, Math.min(0.85, a * 0.7))
  ;(grid[y] as Cell[])[x] = lit
}

export const band: SceneBand = input => {
  const { columns: W, maxRows, tick, step, intensity, burst } = input
  const H = Math.max(1, Math.min(maxRows, MAX_ROWS))

  // Rows: sky, the pine tops, trunks in the mist, the forest floor.
  const ground = H - 1
  const skyRows = H >= 7 ? 2 : H >= 5 ? 1 : 0
  const canopy = H >= 2 ? skyRows : -1
  const trunkTop = canopy + 1

  const rowLight = (r: number): number =>
    r < skyRows ? 0.03 + r * 0.02 : r === canopy ? 0.06 : r === ground ? 0.13 : 0.09 + (0.06 * (r - trunkTop)) / Math.max(1, ground - trunkTop)
  const grid: Grid = Array.from({ length: H }, (_, r) => fill(W, { ch: ' ', bg: g(rowLight(r)) }))

  // Places, as columns: the wire, the tower, a second lamp post.
  const wireX = Math.round(W * 0.62)
  const towerX = W - Math.max(6, Math.round(W * 0.12))
  const hasTower = H >= 4
  const lampY = hasTower ? Math.max(1, ground - 3) : Math.max(0, ground - 1)
  const lampX = hasTower ? towerX - 1 : towerX

  // Near trunks: dark columns in front of everything, the same at every intensity.
  const near: boolean[] = Array.from({ length: W }, () => false)
  {
    let x = 2 + (hash(7) % 5)
    while (x < W) {
      const wide = hash(x * 3 + 1) % 3 === 0
      const clear = Math.abs(x - towerX) > 3 && Math.abs(x - wireX) > 0
      if (clear) {
        near[x] = true
        if (wide && x + 1 < W) near[x + 1] = true
      }
      x += 13 + (hash(x * 11) % 9)
    }
  }
  // A second lamp post from a firefight on, moved off any near trunk.
  let post2X = W >= 56 && intensity >= 2 ? Math.round(W * 0.72) : -1
  while (post2X >= 0 && (near[post2X - 1] === true || near[post2X] === true || near[post2X + 1] === true)) post2X += 2

  // Stars, bright in the goggles; a few fade in and out slowly.
  for (let r = 0; r < skyRows; r += 1) {
    for (let x = 0; x < W; x += 1) {
      const h = hash(x * 131 + r * 977)
      if (h % 9 === 0) {
        const faint = hash(h + step) % 7 === 0
        stamp(grid, x, r, h % 4 === 0 ? '·' : '˙', { color: g(faint ? 0.2 : 0.4 + (h % 5) * 0.08) })
      }
    }
  }

  // Pine tops: foliage shows brighter than the sky in the goggles.
  if (canopy >= 0) {
    for (let x = 0; x < W; x += 1) {
      const h = hash(x * 37 + 5)
      const ch = h % 4 === 0 ? ' ' : h % 4 === 1 ? '◢' : h % 4 === 2 ? '◣' : '▲'
      stamp(grid, x, canopy, ch, { color: g(0.2 + (h % 3) * 0.03), bg: g(ch === ' ' ? 0.05 : 0.1) })
    }
  }

  // Far trunks in the mist, low branches under the canopy.
  for (let x = 0; x < W; x += 1) {
    const h = hash(x * 17 + 3)
    for (let r = trunkTop; r < ground; r += 1) {
      if (h % 6 === 0) stamp(grid, x, r, h % 3 === 0 ? '┃' : '│', { color: g(0.2 - (h % 3) * 0.02) })
      else if (r === trunkTop && H >= 5 && hash(x * 7 + r) % 3 === 0) stamp(grid, x, r, '░', { color: g(0.15) })
    }
  }

  // The forest floor.
  for (let x = 0; x < W; x += 1) {
    const h = hash(x * 53 + 11)
    if (h % 5 === 0) stamp(grid, x, ground, h % 2 === 0 ? ',' : '‚', { color: g(0.22) })
    else if (h % 7 === 1) stamp(grid, x, ground, '▁', { color: g(0.15) })
  }

  // The GEC sentry line: wire on posts from wireX to the edge.
  for (let x = wireX; x < W; x += 1) {
    const post = mod(x - wireX, 5) === 0
    stamp(grid, x, ground, post ? '┼' : '×', { color: g(post ? 0.3 : 0.24), dim: !post })
  }

  // The watch tower and its sentry, or a lamp on a pole when the band is low.
  if (hasTower) {
    sprite(grid, towerX - 1, lampY - 1, TOWER, {
      '▗': { color: STEEL }, '▄': { color: STEEL }, '▖': { color: STEEL }, '▐': { color: STEEL }, '▌': { color: STEEL },
      '▛': { color: STEEL }, '▜': { color: STEEL }, s: { ch: '╽', color: FIGURE, bg: g(0.12) },
      '▝': { color: STEEL }, '▘': { color: STEEL }, '┳': { color: STEEL }, '━': { color: STEEL },
    })
    for (let r = lampY + 2; r <= ground; r += 1) {
      stamp(grid, towerX, r, '┃', { color: STEEL })
      stamp(grid, towerX + 2, r, '┃', { color: STEEL })
      if (r === lampY + 3 && r < ground) stamp(grid, towerX + 1, r, '╳', { color: STEEL })
    }
  } else {
    for (let r = lampY + 1; r <= ground; r += 1) stamp(grid, lampX, r, '│', { color: STEEL })
    stamp(grid, lampX + 1, ground, '╽', { color: FIGURE })
  }
  if (post2X >= 0) {
    for (let r = lampY + 1; r <= ground; r += 1) stamp(grid, post2X, r, '│', { color: STEEL })
  }

  // The recon team: creeps one cell every 3 ticks up to the wire, waits, then the next team.
  const size = W >= 40 ? 4 : 3
  const gap = 4
  const stopX = Math.max(size, wireX - 3)
  const period = stopX * 3 + 36
  const lead = Math.min(stopX, Math.floor(mod(tick, period) / 3))
  const team = Array.from({ length: size }, (_, k) => lead - k * gap)
  const waiting = lead === stopX

  // The beam of a lamp: a faint shaft from the lamp down to a pool on the floor that
  // sweeps back and forth. Trunks between the lamp and a cell throw short shadows.
  const shadowLen = (x: number): number => 2 + (hash(x * 29) % 3)
  const shaded = (x: number, from: number): boolean => {
    for (let t = x + 1; t < from; t += 1) if (near[t] === true) return t - x <= shadowLen(t)
    return false
  }
  const lit: number[][] = Array.from({ length: H }, () => Array.from({ length: W }, () => 0))
  const add = (x: number, y: number, a: number): void => {
    const row = lit[y]
    if (row !== undefined && x >= 0 && x < W) row[x] = Math.max(row[x] as number, a)
  }
  // A faint shaft from the lamp, and a bright pool where it meets the floor.
  const beam = (from: number, fy: number, sweep: number): void => {
    const reach = Math.max(8, Math.round(from * 0.85))
    const tx = from - Math.round(reach * (0.25 + 0.75 * sweep))
    const run = Math.max(1, from - tx)
    const rx = 4 + Math.round(run * 0.08)
    for (let x = Math.max(0, tx - rx); x < from; x += 1) {
      const dark = shaded(x, from) ? 0.1 : 1
      const t = Math.min(1, (from - x) / run)
      const lineY = Math.round(fy + (ground - fy) * t)
      add(x, lineY, 0.08 * (1 - 0.5 * t) * dark)
      for (let y = Math.max(0, ground - 2); y <= ground; y += 1) {
        const d = Math.hypot((x - tx) / rx, (y - ground) / 1.6)
        if (d < 1) add(x, y, 0.55 * (1 - d) ** 1.2 * dark)
      }
    }
  }
  const speed = [0.06, 0.07, 0.085, 0.1][intensity] as number
  const lampOut = burst !== null && burst >= 1
  if (!lampOut) beam(lampX, lampY, 0.5 + 0.5 * Math.sin(tick * speed))
  if (post2X >= 0) beam(post2X, lampY, 0.5 + 0.5 * Math.sin(tick * speed * 1.3 + 2))

  // A sentry walks the wire with a hand torch from contact on.
  if (intensity >= 1 && W >= 40) {
    const lo = wireX + 1
    const hi = (hasTower ? towerX - 3 : towerX - 2) - 1
    if (hi > lo + 2) {
      const span = hi - lo
      const s = mod(Math.floor(tick / 4), span * 2)
      const x = lo + (s < span ? s : span * 2 - s)
      const dir = s < span ? 1 : -1
      const row = Math.max(0, ground - 1)
      stamp(grid, x, row, '╽', { color: FIGURE })
      if (row >= 1 && row < ground) stamp(grid, x, row - 1, '•', { color: FIGURE })
      for (let k = 1; k <= 3; k += 1) {
        const lx = x + dir * k
        if (lx >= 0 && lx < W) (lit[ground] as number[])[lx] = Math.max((lit[ground] as number[])[lx] as number, 0.42 - k * 0.09)
      }
    }
  }

  // An illumination flare under heavy assault: up fast, then down slowly.
  const flarePeriod = 44
  const flareAge = mod(tick + 9, flarePeriod)
  const flareUp = intensity >= 3 && flareAge < 26
  let wash = 0
  if (flareUp) {
    const fx = Math.round(W * 0.42) + Math.floor(flareAge / 5)
    const fy = flareAge < 3 ? Math.max(0, ground - flareAge * 2) : Math.min(Math.max(0, ground - 2), Math.floor((flareAge - 3) / 6))
    const power = flareAge < 3 ? 0.4 : flareAge > 21 ? (26 - flareAge) / 5 : 1
    wash = 0.1 * power
    for (let y = 0; y < H; y += 1) {
      for (let x = 0; x < W; x += 1) {
        const d = Math.hypot((x - fx) / 2.4, y - fy)
        ;(lit[y] as number[])[x] = Math.max((lit[y] as number[])[x] as number, wash + Math.max(0, 1 - d / 6) ** 2 * 0.45 * power)
      }
    }
    stamp(grid, fx, fy, flareAge < 3 ? '•' : '✶', { color: BRIGHT, bold: flareAge >= 3 })
  }

  // The team: flat when the light is on them, crouched when waiting at the wire.
  const flat = (x: number): boolean => ((lit[ground] as number[])[x] ?? 0) > 0.12 || flareUp
  team.forEach((x, k) => {
    if (x < 0 || x >= W) return
    const down = flat(x)
    stamp(grid, x, ground, down ? '▂' : waiting ? '▅' : mod(tick + k, 2) === 0 ? 'λ' : 'Λ', { color: FIGURE })
    if (!down && !waiting && ground >= 1 && near[x] !== true) stamp(grid, x, ground - 1, '•', { color: FIGURE })
  })

  // From a firefight on, the leader's IR laser, a faint dotted line to the tower lamp.
  if (intensity >= 2 && !flat(lead) && lead >= 0 && lampY < ground) {
    const dx = lampX - 1 - lead
    const dy = lampY - ground
    for (let i = 2; i < dx; i += 2) {
      const x = lead + i
      const y = Math.round(ground + (dy * i) / dx)
      if (near[x] !== true && grid[y]?.[x]?.ch === ' ') stamp(grid, x, y, '·', { color: g(0.55), dim: true })
    }
  }

  // Light the scene.
  for (let y = 0; y < H; y += 1) {
    for (let x = 0; x < W; x += 1) {
      if (near[x] !== true) light(grid, x, y, (lit[y] as number[])[x] as number)
    }
  }

  // Near trunks in front of everything; the side facing a lamp catches its light.
  for (let x = 0; x < W; x += 1) {
    if (near[x] !== true) continue
    const face = near[x + 1] !== true && x < lampX
    for (let y = 0; y < H; y += 1) {
      const a = (lit[y] as number[])[x] as number
      if (face && a > 0.05) stamp(grid, x, y, '▌', { color: TRUNK, bg: mix(g(rowLight(y)), BRIGHT, Math.min(0.8, a * 1.2)) })
      else stamp(grid, x, y, '█', { color: TRUNK })
    }
    if (near[x - 1] !== true) stamp(grid, x - 1, ground, '▗', { color: TRUNK })
    if (near[x + 1] !== true) stamp(grid, x + 1, ground, '▖', { color: TRUNK })
  }

  // The lamps, with a soft glow around them.
  const lamp = (x: number, y: number, on: boolean): void => {
    if (on) {
      light(grid, x - 1, y, 0.35)
      light(grid, x + 1, y, 0.2)
      stamp(grid, x, y, '◉', { color: BRIGHT, bold: true, bg: mix(behind(grid, x, y), BRIGHT, 0.45) })
    } else {
      stamp(grid, x, y, '◌', { color: g(0.25) })
    }
  }
  lamp(lampX, lampY, !lampOut)
  if (post2X >= 0) lamp(post2X, lampY, true)

  // The burst: one suppressed shot from the leader, a spark at the lamp, then it stays dark.
  if (burst !== null) {
    if (burst === 0) stamp(grid, lead + 1, ground, '·', { color: BRIGHT, bold: true, bg: mix(behind(grid, lead + 1, ground), BRIGHT, 0.3) })
    if (burst === 1) stamp(grid, lampX, lampY, '*', { color: BRIGHT, bold: true })
    if (burst === 2 && lampY + 1 <= ground) stamp(grid, lampX, lampY + 1, '·', { color: g(0.5) })
  }

  // Tube noise: faint dots that come and go, in empty cells only.
  for (let y = 0; y < H; y += 1) {
    for (let x = 0; x < W; x += 1) {
      if (grid[y]?.[x]?.ch === ' ' && hash(x * 7 + y * 131 + Math.floor(tick / 2) * 977) % 61 === 0) {
        stamp(grid, x, y, '·', { color: mix(behind(grid, x, y), BRIGHT, 0.18) })
      }
    }
  }

  // The goggles' dark rim at both ends, and the wash of a flare.
  for (let y = 0; y < H; y += 1) {
    const row = grid[y] as Cell[]
    for (let x = 0; x < W; x += 1) {
      const edge = Math.min(x, W - 1 - x)
      const dim = edge === 0 ? 0.55 : edge === 1 ? 0.35 : edge === 2 ? 0.15 : 0
      if (dim > 0 || wash > 0) {
        const cell = row[x] as Cell
        const next: Cell = { ...cell }
        const tint = (c: string): string => mix(mix(c, BRIGHT, wash), '#000000', dim)
        if (cell.bg !== undefined) next.bg = tint(cell.bg)
        if (cell.color !== undefined) next.color = tint(cell.color)
        row[x] = next
      }
    }
  }

  return grid.map((cells, r): BandRow => ({ key: `rg${r}`, cells }))
}

