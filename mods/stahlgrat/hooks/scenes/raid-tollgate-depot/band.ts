import { fill, hash } from '../cells'
import { mod, sprite, stamp } from '../fx'
import type { Grid, Ink } from '../fx'
import { mix } from '../palette'
import type { SceneBand } from '../scene'
import type { BandRow, Cell } from '../types'

// Sapper raid on the Tollgate 9 fuel depot (GDD maps v5), in the snow, seen
// through night-vision goggles: the whole band is green phosphor, darker at
// the edges. Left to right: the drum store and the shed, the cut in the wire,
// the floodlight mast, the fuel tanks on their saddles, the guard tower, spruce.
// A PAX sapper team in snow smocks: one cuts the wire, one crawls in to the
// tank and back, one keeps watch from the snow. A timed charge blinks on the
// tank. Calm: snow and the slow work. Busier: the tower searchlight sweeps the
// yard (the team goes flat), a GEC Hirte PW-6 patrol, heavier snow, and under
// heavy assault the charge goes off: a late, muffled flash and smoke, then a
// new charge. A finished turn fires one suppressed shot or snips the wire.
// Always drawn as night: the scene is meant for night hours only.

const MAX_ROWS = 8
// One charge cycle under heavy assault, in ticks: blink, faster blink, flash, smoke.
const CHARGE_PERIOD = 64
const BLAST_AT = 46

// Colours as the scene would look without goggles; the goggles turn them green.
// Starlight lifts the sky a little, so the dark trees stand out against it.
const SKY = ['#111315', '#1f2326'] as const
const SNOW = ['#666c70', '#585e62', '#4c5256'] as const
const WIRE = '#3c4246'
const POST = '#141618'
// Lit top, dark steel body, shade: darker than the snow so the tanks read.
const TANK = ['#7a8186', '#33383c', '#24282b'] as const
const SHED = '#2e3336'
const SPRUCE = '#050606'
const TOWER = '#08090a'
const SAPPER = '#23272a'
const GEAR = '#1b1e20'
const SODIUM = '#e6dcb0'
const IR = '#ffffff'
const HIRTE = '#30353a'

// The goggle phosphor, dark to bright.
const NVG_DARK = '#020b03'
const NVG_BRIGHT = '#c4f7b0'

// Hirte PW-6 facing left, one row: nose, cab, box body, wheels drawn in.
const HIRTE_ROW = '▗▟█▀██▙▖'
// A fuel tank on its saddles: two rows, or one when the band is low.
const tankLines = (w: number, tall: boolean): string[] =>
  tall ? [`▗${'▄'.repeat(w - 2)}▖`, `▐${'█'.repeat(w - 2)}▌`] : [`(${'█'.repeat(w - 2)})`]

// Luminance of a #rrggbb colour, 0 to 1.
const lum = (hex: string): number => {
  const n = Number.parseInt(hex.slice(1), 16)

  return (0.3 * ((n >> 16) & 255) + 0.59 * ((n >> 8) & 255) + 0.11 * (n & 255)) / 255
}

// A colour as the goggles show it, `edge` darker towards the rim. Cached: the same few colours come back.
const NVG_CACHE = new Map<string, string>()
const nvg = (hex: string, edge: number): string => {
  const key = hex + edge
  let out = NVG_CACHE.get(key)
  if (out === undefined) {
    out = mix(mix(NVG_DARK, NVG_BRIGHT, Math.min(1, 0.03 + lum(hex) ** 0.9 * 1.15)), '#000000', edge)
    if (NVG_CACHE.size < 4096) NVG_CACHE.set(key, out)
  }

  return out
}

// Lights up a soft round spot, `power` at the middle.
const glow = (grid: Grid, cx: number, cy: number, reach: number, light: string, power: number): void => {
  for (let y = Math.max(0, Math.floor(cy - reach / 2.2)); y < grid.length && y <= cy + reach / 2.2; y += 1) {
    const row = grid[y] as Cell[]
    for (let x = Math.max(0, Math.floor(cx - reach)); x < row.length && x <= cx + reach; x += 1) {
      const d = Math.hypot((x - cx) / reach, ((y - cy) * 2.2) / reach)
      const a = Math.max(0, 1 - d) ** 2 * power
      const cell = row[x] as Cell
      if (a > 0.015) {
        const lit: Cell = { ...cell }
        if (cell.bg !== undefined) lit.bg = mix(cell.bg, light, a)
        if (cell.color !== undefined && cell.ch !== '█') lit.color = mix(cell.color, light, a * 0.6)
        row[x] = lit
      }
    }
  }
}

export const band: SceneBand = input => {
  const { columns: W, maxRows, tick, step, phase, intensity, burst } = input
  const H = Math.max(1, Math.min(maxRows, MAX_ROWS))

  // Rows from the bottom: the snow in front, the fence, the yard, then sky.
  const front = H >= 3 ? H - 1 : -1
  const fence = H >= 3 ? H - 2 : H - 1
  const yard = fence - 1
  const tall = yard >= 3
  const work = front >= 0 ? front : fence

  const grid: Grid = Array.from({ length: H }, (_, r) => {
    if (r === front) return fill(W, { ch: ' ', bg: SNOW[0] })
    if (r === fence) return fill(W, { ch: ' ', bg: SNOW[1] })
    if (r === yard) return fill(W, { ch: ' ', bg: SNOW[2] })
    return fill(W, { ch: ' ', bg: mix(SKY[0], SKY[1], yard <= 1 ? 1 : r / (yard - 1)) })
  })

  // Places.
  const gapX = Math.round(W * 0.34)
  const mastX = Math.round(W * 0.27)
  const tankW = W >= 60 ? 10 : W >= 40 ? 7 : 5
  const tankXs = W >= 60 ? [Math.round(W * 0.44), Math.round(W * 0.6)] : [Math.round(W * 0.46)]
  const towerX = W >= 40 ? Math.round(W * 0.8) : -1
  const chargeX = (tankXs[0] as number) + 1
  const chargeY = yard >= 0 ? yard : fence

  // The far forest behind the depot, a low dark line.
  if (yard >= 2) {
    for (let x = 0; x < W; x += 1) {
      const n = Math.sin(x * 0.4) + 0.7 * Math.sin(x * 0.13 + 1)
      stamp(grid, x, yard - 1, n > 0.8 ? '▅' : n > -0.2 ? '▃' : '▂', { color: '#0a0b0c' })
    }
  }

  // Spruce on the right edge and a few on the far left, dark against the sky.
  if (yard >= 1) {
    for (let x = 0; x < W; x += 1) {
      const right = x >= Math.round(W * 0.87)
      const left = x < Math.max(2, Math.round(W * 0.07))
      if (!right && !left) continue
      if (hash(x * 13 + 1) % 2 !== 0) continue
      // A spruce: a point on top, wider layers below.
      const h = 1 + (hash(x * 7 + 3) % Math.max(1, Math.min(4, yard)))
      for (let k = 0; k < h; k += 1) {
        if (k === h - 1) stamp(grid, x, yard - k, '▲', { color: SPRUCE })
        else sprite(grid, x - 1, yard - k, ['◢█◣'], { '◢': { color: SPRUCE }, '█': { color: SPRUCE }, '◣': { color: SPRUCE } })
      }
    }
  }

  // The drum store and the shed with snow on its roof, on the left of the yard.
  if (yard >= 0 && W >= 40) {
    const shedX = Math.round(W * 0.08)
    const shedW = Math.max(6, Math.round(W * 0.1))
    for (let x = shedX; x < shedX + shedW; x += 1) {
      stamp(grid, x, yard, x === shedX + 2 ? '▯' : '█', { color: SHED, bg: SHED })
      if (yard >= 1) stamp(grid, x, yard - 1, '▄', { color: SNOW[0] })
    }
    const drumX = shedX + shedW + 1
    for (let k = 0; k < 4; k += 1) stamp(grid, drumX + k, yard, '▮', { color: k % 2 === 0 ? TANK[1] : TANK[2] })
    if (yard >= 1) for (let k = 0; k < 2; k += 1) stamp(grid, drumX + 1 + k, yard - 1, '▮', { color: TANK[1] })
  }

  // The floodlight mast: a tall pole with a sodium lamp, out for a while after the burst's shot.
  const lampOut = burst !== null && burst >= 1 && phase % 2 === 0
  const lampY = Math.max(0, yard - 4)
  if (yard >= 2) {
    for (let y = lampY + 1; y <= yard; y += 1) stamp(grid, mastX, y, '│', { color: POST })
    stamp(grid, mastX, lampY, '▀', { color: lampOut ? POST : SODIUM })
    if (!lampOut) glow(grid, mastX, lampY + 1.5, 6, SODIUM, 0.18)
  }

  // The fuel tanks.
  for (const tx of tankXs) {
    const lines = tankLines(tankW, tall)
    sprite(grid, tx, (yard >= 0 ? yard : fence) - lines.length + 1, lines, {
      '▗': { color: TANK[0] }, '▖': { color: TANK[0] }, '▄': { color: TANK[0] },
      '▐': { color: TANK[1] }, '▌': { color: TANK[1] }, '█': { color: TANK[1] },
      '(': { color: TANK[0], bg: TANK[1] }, ')': { color: TANK[0], bg: TANK[1] },
    })
  }

  // The guard tower: legs, cabin, a sentry inside.
  let cab: { x: number; y: number } | null = null
  if (towerX >= 0 && yard >= 1) {
    const top = Math.max(0, yard - 3)
    for (let y = top + 1; y <= yard; y += 1) {
      stamp(grid, towerX - 1, y, '╱', { color: TOWER })
      stamp(grid, towerX + 1, y, '╲', { color: TOWER })
    }
    stamp(grid, towerX - 1, top, '▐', { color: TOWER })
    stamp(grid, towerX, top, '█', { color: TOWER })
    stamp(grid, towerX + 1, top, '▌', { color: TOWER })
    cab = { x: towerX, y: top }
  }

  // The fence: posts and wire on its row, with the cut the team made.
  for (let x = 0; x < W; x += 1) {
    if (x === gapX || x === gapX + 1) continue
    stamp(grid, x, fence, mod(x, 5) === 0 ? '╫' : '┼', { color: mod(x, 5) === 0 ? POST : WIRE })
  }
  stamp(grid, gapX, fence, '╯', { color: WIRE })
  stamp(grid, gapX + 1, fence, '╰', { color: WIRE })

  // Drag marks in the snow leading to the cut.
  if (front >= 0) {
    for (let x = 1; x < gapX - 1; x += 1) if (hash(x * 5 + 2) % 3 !== 0) stamp(grid, x, front, '·', { color: SNOW[2] })
  }

  // The searchlight from a contact on: a slow sweep over the yard, the wire and the snow.
  let spot: number | null = null
  if (intensity >= 1 && cab !== null) {
    spot = Math.round(W * 0.62 + W * 0.3 * Math.sin(tick * 0.06))
    const ty = front >= 0 ? front : fence
    // The beam: one soft lit patch per row on the way down.
    for (let y = cab.y + 1; y < ty; y += 1) {
      const bx = cab.x + ((spot - cab.x) * (y - cab.y)) / (ty - cab.y)
      glow(grid, bx, y, 2, '#d8dcd0', 0.18)
    }
    glow(grid, spot, ty - 0.5, 5, '#e8ece0', 0.4)
    stamp(grid, cab.x, cab.y, '▪', { color: '#e8ece0', bg: TOWER })
  }
  const lit = (x: number): boolean => spot !== null && Math.abs(x - spot) <= 5

  // The Hirte PW-6 patrol on the yard road from a firefight on, blackout lights only.
  if (intensity >= 2 && yard >= 0 && W >= 40) {
    const span = W + 16
    const hx = W - mod(Math.floor(tick / 3), span) + 4
    sprite(grid, hx, yard, [HIRTE_ROW], Object.fromEntries(Array.from(new Set(HIRTE_ROW)).map((ch): [string, Ink] => [ch, { color: HIRTE }])))
    stamp(grid, hx - 1, yard, '▪', { color: '#8a8670', dim: true })
  }

  // The charge on the first tank: a tiny blinking light, faster near the end under heavy assault.
  const ct = mod(tick, CHARGE_PERIOD)
  const blast = intensity >= 3 && ct >= BLAST_AT && ct < BLAST_AT + 6 ? ct - BLAST_AT : null
  const smokeAge = intensity >= 3 && ct >= BLAST_AT + 3 ? ct - BLAST_AT - 3 : null
  const fast = intensity >= 3 && ct >= BLAST_AT - 10 && ct < BLAST_AT
  if (blast === null && (smokeAge === null || smokeAge > 12)) {
    const on = fast ? mod(tick, 2) === 0 : mod(tick, 4) === 0
    stamp(grid, chargeX, chargeY, '▪', { color: on ? IR : TANK[2], bg: grid[chargeY]?.[chargeX]?.bg ?? TANK[1] })
  }

  // The team. The watcher lies still in the snow; the cutter kneels at the wire;
  // the third crawls in to the tank and back.
  const watchX = Math.max(1, gapX - Math.max(4, Math.round(W * 0.08)))
  const cutterX = gapX - 1
  if (W >= 40 || front >= 0) {
    stamp(grid, watchX, work, '▂', { color: SAPPER })
    stamp(grid, watchX + 1, work, '▬', { color: GEAR })
  }
  stamp(grid, cutterX, work, lit(cutterX) ? '▂' : '▗', { color: SAPPER })
  if (yard >= 0) {
    const t = mod(tick, 90)
    const span = Math.max(1, chargeX - 1 - (gapX + 1))
    const cx = t < 30 ? gapX + 1 + Math.round((span * t) / 30) : t < 50 ? chargeX - 1 : t < 80 ? chargeX - 1 - Math.round((span * (t - 50)) / 30) : gapX + 1
    const kneel = t >= 30 && t < 50 && !lit(cx)
    stamp(grid, cx, yard, kneel ? '▗' : '▂', { color: SAPPER })
  }

  // Under heavy assault: the late, muffled flash at the charge, then slow smoke.
  if (blast !== null) {
    const power = [0.75, 0.55, 0.4, 0.28, 0.16, 0.08][blast] as number
    glow(grid, chargeX + 2, chargeY - 0.5, Math.max(6, Math.round(W * 0.12)), '#f4f0dc', power)
  }
  if (smokeAge !== null && chargeY >= 1) {
    for (let k = 0; k < 4; k += 1) {
      const age = smokeAge - k * 3
      if (age < 0 || age > 12) continue
      const y = chargeY - 1 - Math.floor(age / 3)
      if (y >= 0) stamp(grid, chargeX + 1 + Math.floor(age / 4), y, age < 6 ? '▒' : '░', { color: '#2a2e30' })
    }
  }

  // Snow falling, slowly, a little more with the mood.
  const flakes = Math.round(W * H * [0.03, 0.035, 0.045, 0.055][intensity]!)
  for (let k = 0; k < flakes; k += 1) {
    const fall = Math.floor((tick + (hash(k * 7 + 1) % 40)) / 2)
    const y = mod(fall, H + 2) - 1
    const x = mod((hash(k * 13 + 5) % W) - Math.floor(fall / 3), W)
    const cell = grid[y]?.[x]
    if (cell !== undefined && cell.ch === ' ') stamp(grid, x, y, hash(k) % 6 === 0 ? '•' : '·', { color: '#9aa0a4' })
  }

  // The burst: a suppressed shot from the watcher that puts the floodlight out, or a wire snip.
  if (burst !== null) {
    if (phase % 2 === 0) {
      if (burst === 0) stamp(grid, watchX + 2, work, '•', { color: IR, bold: true })
      else if (burst === 1) stamp(grid, mastX, lampY, '✶', { color: IR, bold: true })
    } else if (burst === 0 || burst === 2) {
      stamp(grid, gapX, fence, '✶', { color: IR, bold: true })
    }
  }

  // The goggles: everything green, darker at the left and right rims, a little grain.
  const rim = Math.max(2, Math.round(W * 0.04))
  for (let y = 0; y < H; y += 1) {
    const row = grid[y] as Cell[]
    for (let x = 0; x < W; x += 1) {
      const d = Math.min(x, W - 1 - x)
      const edge = d < rim ? 0.6 * (1 - d / rim) : 0
      const cell = row[x] as Cell
      const next: Cell = { ...cell }
      if (cell.bg !== undefined) next.bg = nvg(cell.bg, edge)
      if (cell.color !== undefined) next.color = nvg(cell.color, edge * 0.8)
      if (cell.ch === ' ' && hash(x * 31 + y * 17 + tick * 7) % 53 === 0) {
        next.ch = '·'
        next.color = nvg('#3a3a3a', edge)
      }
      row[x] = next
    }
  }

  return grid.map((cells, r): BandRow => ({ key: `td${r}`, cells }))
}
