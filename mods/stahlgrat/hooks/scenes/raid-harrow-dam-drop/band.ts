import { fill, hash } from '../cells'
import { behind, mirror, mod, sprite, stamp } from '../fx'
import type { Grid, Ink } from '../fx'
import { blocOf, mix } from '../palette'
import type { SceneBand } from '../scene'
import type { BandRow, Cell } from '../types'

// Night raid on Harrow Dam (GDD maps v5), seen side-on under the moon. Left to
// right: the reservoir with the intake tower and its GEC sentry hut, the dam
// crest, the downstream face with the spillway sheet, the valley full of mist.
// A blacked-out PAX Dunlin DN-4 comes in low over the mist, hovers over the
// crest and a team fast-ropes down, then it slips away into the valley. The
// team creeps along the crest towards the tower. Calm: only the drop. Busier:
// the sentry lamp sweeps the water, then the crest (the team goes flat), a GEC
// patrol boat, and a flare from the far shore under heavy assault. A finished
// turn fires one suppressed shot that puts the lamp out, or a red torch signal.
// Always drawn as night: the scene is meant for night hours only.

const MAX_ROWS = 8
// The drop cycle in ticks: approach, hover and ropes, leave.
const PERIOD = 120
const SKY_TOP = '#05070b'
const SKY_LOW = '#152029'
const MOON = '#dfe6ea'
const MOON_HAZE = '#3a4858'
const HILLS = '#0a0e13'
const WATER = '#0a1218'
const GLINT = '#8b9cab'
const CREST = '#56616c'
const FACE = ['#252b33', '#20262d', '#1c2128'] as const
const VALLEY = '#141c25'
const MIST = ['#4a5763', '#6a7986', '#9aa8b3'] as const
const SPILL = '#9fb1be'
const FIGURE = '#020304'
const HELI = '#030405'
const BLADE = '#2c3742'
const HUT = '#0d1014'
const LAMP_BEAM = '#cdd6c4'
const TORCH = '#b8433a'
const FLARE = '#f3ead0'

// Dunlin DN-4 facing left: glass nose, cabin with the open door 'd', tail boom.
const DUNLIN = '▟█d▆▄━━━╼'
const DOOR_AT = 2
const SKIDS = ' ╘══╛'
// GEC patrol boat facing right, low in the water.
const BOAT = '▁▂▄▆▙▖'

const ink: Record<string, Ink> = {
  '▟': { color: '#0a1016' },
  '█': { color: HELI },
  d: { ch: '▌', color: HELI, bg: '#0b0f14' },
  '▆': { color: HELI },
  '▄': { color: HELI },
  '━': { color: HELI },
  '╼': { color: '#0c1015' },
  '▙': { color: '#0a1016' },
  '╾': { color: '#0c1015' },
  '╘': { color: '#11161c' },
  '═': { color: '#11161c' },
  '╛': { color: '#11161c' },
}

// Smooth step from 0 to 1.
const ease = (t: number): number => t * t * (3 - 2 * t)

// Lights up a soft round spot: bg and colour mixed towards `light`, `power` at the middle.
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

  // Rows: sky above the crest, then the dam body down to the valley floor.
  const crest = H >= 8 ? 4 : H >= 6 ? 3 : H >= 4 ? 2 : H >= 2 ? 1 : 0
  const floor = H - 1

  // Places: the dam's upstream face, its crest width, the slope of the downstream face.
  const damL = Math.round(W * 0.4)
  const crestW = Math.max(5, Math.round(W * 0.15))
  const slope = Math.max(2, Math.round(W * 0.035))
  const rightAt = (r: number): number => damL + crestW - 1 + (r - crest) * slope
  const towerX = damL - Math.max(4, Math.round(W * 0.07))
  const moonX = Math.round(W * 0.82)

  // The sky: dark, lighter low down and around the moon.
  const skyAt = (r: number): string => mix(SKY_TOP, SKY_LOW, crest <= 0 ? 1 : r / crest)
  const grid: Grid = Array.from({ length: H }, (_, r) => {
    if (r < crest) return fill(W, { ch: ' ', bg: skyAt(r) })
    const row: Cell[] = []
    for (let x = 0; x < W; x += 1) {
      if (x < damL) row.push({ ch: ' ', bg: WATER })
      else if (x <= rightAt(r)) row.push({ ch: ' ', bg: FACE[Math.min(2, r - crest)] as string })
      else row.push({ ch: ' ', bg: mix(VALLEY, MIST[0], (r - crest) / Math.max(1, floor - crest + 1)) })
    }
    return row
  })
  for (let r = 0; r < crest; r += 1) {
    const row = grid[r] as Cell[]
    for (let x = 0; x < W; x += 1) {
      const d = Math.hypot((x - moonX) / 14, r * 1.4)
      const a = Math.max(0, 1 - d / 1.6) * 0.45
      if (a > 0.01) row[x] = { ch: ' ', bg: mix(row[x]?.bg ?? SKY_TOP, MOON_HAZE, a) }
    }
  }

  // Stars, a few, and the moon with a cloud bank drifting past it.
  for (let r = 0; r < crest - 1; r += 1) {
    for (let x = 0; x < W; x += 1) {
      const h = hash(x * 151 + r * 911)
      if (h % 17 === 0 && Math.abs(x - moonX) > 6) stamp(grid, x, r, h % 3 === 0 ? '·' : '˙', { color: '#7f8890', dim: hash(h + Math.floor(tick / 5)) % 4 === 0 })
    }
  }
  if (crest >= 1) {
    stamp(grid, moonX, 0, '●', { color: MOON, bg: mix(behind(grid, moonX, 0), MOON, 0.18) })
    if (crest >= 3) {
      for (let x = 0; x < W; x += 1) {
        const u = x + Math.floor(step / 2)
        const n = Math.sin(u * 0.09) + 0.7 * Math.sin(u * 0.23 + 1.3)
        if (n > 0.6) stamp(grid, x, 1, '▔', { color: Math.abs(x - moonX) < 8 ? '#4a5866' : '#1c242d' })
      }
    }
  }

  // Far hills on the skyline: Mast Knoll over the reservoir, the valley side on the right.
  if (crest >= 2) {
    const hr = crest - 1
    for (let x = 0; x < W; x += 1) {
      const left = x < damL
      const h = Math.sin(x * 0.13) + 0.6 * Math.sin(x * 0.31 + 2) + (left ? 0.6 : 0.2)
      const ch = h > 1.2 ? '▆' : h > 0.6 ? '▄' : h > 0 ? '▂' : ''
      if (ch !== '') stamp(grid, x, hr, ch, { color: HILLS })
    }
  }

  // The reservoir: a dark sheet with slow moon glints.
  for (let r = crest; r < H; r += 1) {
    for (let x = 0; x < damL; x += 1) {
      const h = hash(x * 41 + r * 7 + Math.floor(step / 2) * 13)
      if (h % (r === crest ? 6 : 11) === 0) stamp(grid, x, r, r === crest ? '─' : '╌', { color: mix(WATER, GLINT, r === crest ? 0.7 : 0.35), dim: true })
    }
  }

  // The dam: the crest road with its rail, joints on the downstream face.
  for (let x = damL; x <= rightAt(crest) && x < W; x += 1) {
    stamp(grid, x, crest, mod(x - damL, 3) === 1 ? '╤' : '▀', { color: CREST, bg: FACE[0] })
  }
  for (let r = crest + 1; r < H; r += 1) {
    for (let x = damL; x <= rightAt(r) && x < W; x += 1) {
      if (hash(x * 3 + r * 57) % 5 === 0) stamp(grid, x, r, '─', { color: FACE[0], dim: true })
    }
    stamp(grid, damL, r, '▏', { color: '#323a44' })
  }

  // The spillway sheet down the face: pale water falling along each step of the slope.
  for (let r = crest; r < H; r += 1) {
    const from = r === crest ? rightAt(r) - 1 : rightAt(r - 1) + 1
    for (let x = from; x <= rightAt(r) && x < W; x += 1) {
      const g = ['░', '▒', '▓', '▒'][mod(x - from + r * 2 - tick, 4)] as string
      stamp(grid, x, r, r === crest && x === rightAt(r) ? '◥' : g, { color: mix(SPILL, FACE[0], r === crest ? 0.35 : 0.15), dim: x === from && r > crest })
    }
    // The open air under the step.
    const edge = rightAt(r) + 1
    if (r > crest && edge < W) stamp(grid, edge, r, '◣', { color: mix(SPILL, FACE[0], 0.5) })
  }

  // Mist in the valley: drifting slowly, thicker at the foot of the spillway.
  const footX = Math.min(W - 1, rightAt(floor))
  for (let r = Math.max(crest + 1, floor - 1); r <= floor && crest < floor; r += 1) {
    const low = r === floor
    for (let x = rightAt(r) + 1; x < W; x += 1) {
      const u = x - Math.floor(step / 3) - (low ? 0 : 5)
      const n = Math.sin(u * 0.17) + 0.8 * Math.sin(u * 0.07 + r) + (x - footX < 8 ? 0.8 : 0)
      if (n > (low ? -0.4 : 0.6)) stamp(grid, x, r, n > 1.1 ? '▒' : '░', { color: MIST[n > 1.4 ? 2 : 1], dim: !low })
    }
  }
  if (crest < floor) {
    const sx = footX + 1 + mod(Math.floor(tick / 2), 3)
    if (floor - 1 > crest) stamp(grid, sx, floor - 1, '░', { color: MIST[2] })
  }

  // The intake tower in the water, its walkway to the crest and the sentry hut.
  const hutRow = crest - 1
  if (towerX >= 1) {
    for (let r = crest; r < H; r += 1) {
      stamp(grid, towerX, r, '█', { color: '#1b2027' })
      stamp(grid, towerX + 1, r, '▌', { color: '#14181e' })
    }
    for (let x = towerX + 2; x < damL; x += 1) stamp(grid, x, crest, '━', { color: '#3c4550' })
    if (hutRow >= 0) {
      stamp(grid, towerX - 1, hutRow, '▗', { color: HUT })
      stamp(grid, towerX, hutRow, '█', { color: HUT })
      stamp(grid, towerX + 1, hutRow, '▖', { color: HUT })
    }
  }

  // The sentry lamp: dark on calm patrol, then sweeping the water, then the crest too.
  const lampOut = burst !== null && burst >= 1 && phase % 2 === 0
  const lampX = towerX + 1
  const lampY = Math.max(0, hutRow)
  let beam: { x: number; y: number } | null = null
  if (intensity >= 1 && towerX >= 1 && !lampOut) {
    const reachL = Math.max(3, towerX - 2)
    const reachR = intensity >= 2 ? Math.max(2, rightAt(crest) - lampX - 2) : 0
    // Calm sweep over the water only; from a firefight on it swings over the crest too.
    const s = intensity >= 2 ? Math.sin(tick * 0.07) : -0.15 - 0.85 * (0.5 + 0.5 * Math.sin(tick * 0.07))
    const tx = Math.round(s < 0 ? lampX - 1 + s * reachL : lampX + 1 + s * reachR)
    const ty = Math.min(H - 1, crest + (s < 0 ? Math.round(Math.abs(s) * (H - 1 - crest)) : 0))
    beam = { x: tx, y: ty }
    const n = Math.max(1, Math.abs(tx - lampX), Math.abs(ty - lampY))
    for (let i = 1; i <= n; i += 1) {
      const bx = Math.round(lampX + ((tx - lampX) * i) / n)
      const by = Math.round(lampY + ((ty - lampY) * i) / n)
      // A thin, faint line of light; it never covers the dam or a figure.
      const cell = grid[by]?.[bx]
      const ch = Math.abs(ty - lampY) * 3 < Math.abs(tx - lampX) ? '─' : (tx - lampX) * (ty - lampY) > 0 ? '╲' : '╱'
      if (cell !== undefined && ' ─╌'.includes(cell.ch)) stamp(grid, bx, by, ch, { color: mix(cell.bg ?? SKY_TOP, LAMP_BEAM, 0.2 + 0.2 * (i / n)) })
    }
    glow(grid, tx, ty, 5, LAMP_BEAM, 0.45)
  }

  // The helicopter: in low over the mist from the right, hover, away down the valley.
  const dropX = damL + Math.floor(crestW / 2)
  const t = mod(tick + 44, PERIOD)
  const hy = crest >= 4 ? crest - 3 : 0
  const hoverX = dropX - DOOR_AT
  let heli: { x: number; y: number } | null = null
  if (crest >= 1) {
    if (t < 36) {
      const a = ease(t / 36)
      const fromY = Math.min(floor, hy + 2)
      heli = { x: Math.round(W + 2 + (hoverX - W - 2) * a), y: Math.round(fromY + (hy - fromY) * a) }
    } else if (t < 80) {
      heli = { x: hoverX, y: hy }
    } else if (t < 112) {
      const a = ease((t - 80) / 32)
      heli = { x: Math.round(hoverX + (W + 4 - hoverX) * a), y: Math.round(hy + (Math.min(floor, hy + 3) - hy) * a) }
    }
  }

  // Draw the helicopter: dark body, rotor blades barely seen against the sky.
  let skids = false
  // The skids sit under the cabin, which is at the back when the helicopter faces right.
  const skidAt = t >= 80 ? 3 : 0
  if (heli !== null) {
    // Nose first: facing left on the way in, right on the way out.
    sprite(grid, heli.x, heli.y, [t >= 80 ? (mirror([DUNLIN])[0] as string) : DUNLIN], ink)
    skids = heli.y + 1 < crest || (heli.y + 1 < H && heli.x > rightAt(heli.y + 1))
    if (skids) sprite(grid, heli.x + skidAt, heli.y + 1, [SKIDS], ink)
    if (heli.y >= 1) {
      const blade = mod(tick, 2) === 0 ? '╌' : '─'
      for (let k = -3; k <= 5; k += 1) stamp(grid, heli.x + 2 + skidAt + k, heli.y - 1, blade, { color: BLADE })
    }
  }

  // Whether (x, y) is part of the helicopter, so figures never cut into it.
  const onHeli = (x: number, y: number): boolean =>
    heli !== null && ((y === heli.y && x >= heli.x && x < heli.x + DUNLIN.length) || (skids && y === heli.y + 1 && x > heli.x + skidAt && x < heli.x + skidAt + SKIDS.length))

  // The team: down the rope, then a slow creep along the crest towards the tower.
  const team = W < 40 ? 2 : intensity >= 2 ? 4 : 3
  const standRow = crest >= 1 ? crest - 1 : crest
  const ropeTop = hy + 1
  const ropeLen = Math.max(0, crest - 1 - ropeTop)
  const stopX = towerX >= 1 ? towerX + 3 : damL
  const flat = beam !== null && beam.y <= crest && beam.x >= damL - 1
  let lead: number | null = null
  for (let k = 0; k < team; k += 1) {
    const t0 = 44 + k * 6
    if (t < t0) continue
    const onRope = t - t0
    if (onRope < ropeLen * 2 && crest >= 1) {
      stamp(grid, dropX, ropeTop + Math.floor(onRope / 2), '╿', { color: FIGURE })
      continue
    }
    const walked = Math.floor((t - t0 - ropeLen * 2) / 3)
    const x = Math.max(stopX + k * 2, dropX - walked)
    const ch = flat ? '▂' : x === stopX + k * 2 ? '▗' : mod(walked, 2) === 0 ? 'λ' : 'Λ'
    if (!onHeli(x, standRow)) stamp(grid, x, standRow, ch, { color: crest >= 1 ? FIGURE : '#0b0d10' })
    if (lead === null || x < lead) lead = x
  }

  // The rope from the door while the team is on it.
  if (heli !== null && t >= 42 && t < 80) {
    for (let y = ropeTop; y < crest - 1; y += 1) {
      if (grid[y]?.[dropX]?.ch !== '╿') stamp(grid, dropX, y, '│', { color: '#4a5560' })
    }
  }

  // A GEC patrol boat crossing the reservoir from a firefight on, its bow lamp low.
  // It turns before the intake tower, so it never runs into it.
  const span = towerX - 9
  if (intensity >= 2 && crest < floor && span >= 3) {
    const m = mod(Math.floor(tick / 3), span * 2)
    const bx = 1 + Math.abs(m - span)
    // Facing the way it goes, its bow lamp in front.
    const right = m >= span
    const gec = blocOf('gec')
    const dark = { color: '#1c2026' }
    sprite(grid, bx, floor, [right ? BOAT : mirror([BOAT])[0] as string], { '▁': dark, '▂': dark, '▄': dark, '▆': { color: mix(gec.hull[2], '#050608', 0.5) }, '▙': dark, '▖': dark, '▟': dark, '▗': dark })
    stamp(grid, right ? bx + 6 : bx - 1, floor, '▪', { color: '#8a7a50', dim: true })
  }

  // A flare from the far shore under heavy assault: slow up, slow down.
  if (intensity >= 3 && crest >= 1) {
    const ft = mod(tick + 20, 48)
    if (ft < 30) {
      const fx = Math.round(W * 0.12) + Math.floor(ft / 4)
      const fy = ft < 6 ? Math.max(0, crest - 1 - Math.floor(ft / 2)) : Math.min(crest, Math.floor((ft - 6) / 8))
      const power = ft < 6 ? 0.2 : ft > 24 ? (30 - ft) / 15 : 0.4
      glow(grid, fx, fy, Math.max(5, Math.min(12, Math.round(W * 0.12))), FLARE, power)
      stamp(grid, fx, fy, ft < 6 ? '˙' : '●', { color: FLARE })
    }
  }

  // The burst: one suppressed shot that puts the lamp out, or a red torch signal.
  if (burst !== null) {
    // Before the team is down the shot comes from the helicopter door.
    const door = heli !== null ? heli.x + DOOR_AT : -1
    const fromDoor = lead === null && door >= 2 && door < W
    const from = lead ?? (fromDoor ? door : dropX)
    const shotY = fromDoor && heli !== null ? Math.min(H - 1, heli.y + 1) : standRow
    if (phase % 2 === 0) {
      if (burst === 0) {
        stamp(grid, from - 1, shotY, '•', { color: '#e6e1c8', bg: mix(behind(grid, from - 1, shotY), '#e6e1c8', 0.15), bold: true })
      } else if (burst === 1 && hutRow >= 0 && towerX >= 1) {
        stamp(grid, lampX, lampY, '✶', { color: '#e6e1c8', bold: true })
      } else if (burst === 1) {
        stamp(grid, from - 2, shotY, '˙', { color: '#e6e1c8', bold: true })
      }
    } else if (burst % 2 === 0) {
      const tx = from + 1 < W && !onHeli(from + 1, standRow) ? from + 1 : from - 1
      stamp(grid, tx, standRow, '▪', { color: TORCH, bg: mix(behind(grid, tx, standRow), TORCH, 0.18), bold: true })
    }
  }

  return grid.map((cells, r): BandRow => ({ key: `hd${r}`, cells }))
}
