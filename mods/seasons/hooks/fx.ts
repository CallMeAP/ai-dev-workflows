// Weather on top of a scene: snow, rain, wind, gusts, frost, breath, heat
// shimmer and fog, for the terminal band and the desktop backdrop. Every
// scene stays as it is; this only draws over it. Pure functions, no clock.
import { moonIn, OWN_RAIN, OWN_SNOW, sunIn, WINDOWS } from './places'
import { hash } from './scenes/cells'
import type { BandRow, Cell } from './scenes/types'
import type { Condition, Weather } from './weather'

// The part of the weather the effects need.
export type Sky = { tempC: number; condition: Condition; precipMmH: number; windKmh: number; gustKmh?: number; windDeg: number }

// What to draw. snow and rain are 0 (none) to 1 (heavy); wind is the drift
// to the right in cells per row (negative: to the left); gust 0 to 1.
// hideSnow and hideRain: the real weather is dry (or other), so the scene's
// own falling snow or rain goes. overcast: clouds hide the sun and the moon.
export type Fx = {
  snow: number
  rain: number
  wind: number
  gust: number
  frost: number
  breath: boolean
  heat: boolean
  fog: boolean
  hideSnow?: boolean
  hideRain?: boolean
  overcast?: boolean
}

export const NO_FX: Fx = { snow: 0, rain: 0, wind: 0, gust: 0, frost: 0, breath: false, heat: false, fog: false }

// Scenes inside a room: the weather stays outside, but shows through the
// windows of those in WINDOWS (places.ts).
export const INDOOR = new Set([
  'living-room',
  'workshop',
  'sleigh-hangar',
  'silvester-dinner',
  'birthday-cake',
  'birthday-party',
  'birthday-presents',
  'cafe-rain',
])
// Scenes that snow on their own, and how hard when no real snow falls.
// fireworks, countdown and rooftop-party are left out on purpose: their
// night sky belongs to the fireworks. Real snow still falls on them.
const SNOWY = new Set([
  'village',
  'market',
  'sleigh-ride',
  'drei-koenige',
  'neujahr-morning',
  'skiing',
  'ice-skating',
  'sledding',
  'cozy-hut',
  'living-room',
  'workshop',
  'sleigh-hangar',
])
const DEFAULT_SNOW = 0.7
// Snowy scenes under a grey sky with nothing falling: a few stray flakes.
const STRAY_SNOW = 0.15
// Scenes that rain on their own.
const RAINY = new Set(['april-showers', 'rainy-october', 'thunderstorm'])
const DEFAULT_RAIN = 0.5
// Their own rain leans down to the left (the scenes shear it by about -17
// degrees); in calm air the extra rain leans the same way.
const DEFAULT_RAIN_WIND = -0.3

const clamp = (v: number, lo: number, hi: number): number => Math.min(hi, Math.max(lo, v))
const round2 = (v: number): number => Math.round(v * 100) / 100

// The sky from the weather layer's reading, or null for none (also for a
// stored value of the wrong shape).
export const skyOf = (w: Pick<Weather, 'tempC' | 'condition' | 'precipMmH' | 'windKmh' | 'gustKmh' | 'windDeg'> | null | undefined): Sky | null => {
  if (w === null || typeof w !== 'object' || typeof w.tempC !== 'number' || typeof w.condition !== 'string') {
    return null
  }
  const sky: Sky = { tempC: w.tempC, condition: w.condition, precipMmH: w.precipMmH ?? 0, windKmh: w.windKmh ?? 0, windDeg: w.windDeg ?? 0 }

  return w.gustKmh === undefined ? sky : { ...sky, gustKmh: w.gustKmh }
}

// How hard it falls: 0.1 mm/h is light, 6 mm/h and more is the most.
const strength = (mmH: number): number => round2(0.3 + 0.7 * Math.sqrt(clamp(mmH, 0, 6) / 6))

// The effects for a scene under this sky (null: no weather data).
export const fxOf = (id: string, sky: Sky | null | undefined): Fx => {
  const view = WINDOWS[id]
  if (INDOOR.has(id) && view === undefined) {
    return NO_FX
  }
  const own: Fx = { ...NO_FX, snow: SNOWY.has(id) ? DEFAULT_SNOW : 0, rain: RAINY.has(id) ? DEFAULT_RAIN : 0, wind: RAINY.has(id) ? DEFAULT_RAIN_WIND : 0 }

  if (!sky) {
    return own.snow === 0 && own.rain === 0 ? NO_FX : own
  }

  const falling = sky.precipMmH > 0 || sky.condition === 'snow' || sky.condition === 'sleet' || sky.condition === 'rain' || sky.condition === 'storm'
  const amount = Math.max(strength(sky.precipMmH), sky.condition === 'storm' ? 0.75 : 0)
  // Snow and rain follow the real weather: when nothing falls, none falls
  // here either (snowy scenes keep a few stray flakes under a grey sky).
  let snow = own.snow > 0 && sky.condition === 'cloudy' ? STRAY_SNOW : 0
  let rain = 0
  let snows = false

  if (falling) {
    const isSnow = sky.condition === 'snow' || (sky.condition !== 'sleet' && sky.condition !== 'rain' && sky.condition !== 'storm' && sky.tempC <= 0.5)
    const isSleet = sky.condition === 'sleet'
    snow = isSnow ? Math.max(amount, own.snow) : isSleet ? round2(amount * 0.6) : 0
    rain = isSnow ? 0 : isSleet ? round2(amount * 0.6) : amount
    snows = isSnow || isSleet
  }

  // Where the wind blows to, across the screen: from the west it blows right.
  const across = -Math.sin((sky.windDeg * Math.PI) / 180)
  const wind = round2(clamp(across * (sky.windKmh / 30), -1.2, 1.2))
  const gustKmh = sky.gustKmh ?? 0
  const gust = gustKmh >= 45 ? round2(clamp((gustKmh - 35) / 45, 0.2, 1)) : 0

  // With weather data the rain scenes' own rain goes (see hideRain), so the
  // real rain alone falls and leans with the real wind: no crossing streaks.
  const outdoor = view === undefined
  const fx: Fx = {
    snow,
    rain,
    wind: Math.abs(wind) < 0.05 ? 0 : wind,
    gust,
    // Windows get no frost rim, heat shimmer or breath.
    frost: outdoor && sky.tempC < 0 ? round2(clamp(-sky.tempC / 8, 0.3, 1)) : 0,
    breath: outdoor && sky.tempC < 0,
    heat: outdoor && sky.tempC > 28,
    fog: sky.condition === 'fog',
    overcast: sky.condition !== 'clear',
  }
  if (!snows && (SNOWY.has(id) || OWN_SNOW[id] !== undefined)) fx.hideSnow = true
  if (RAINY.has(id) || OWN_RAIN[id] !== undefined) fx.hideRain = true

  return fx
}

const isEmpty = (fx: Fx): boolean =>
  fx.snow === 0 && fx.rain === 0 && fx.gust === 0 && fx.frost === 0 && !fx.breath && !fx.heat && !fx.fog && fx.hideSnow !== true && fx.hideRain !== true && fx.overcast !== true

// One scrambled number per cell of a layer.
const noise = (layer: number, x: number, y: number): number => hash(Math.imul(x, 73856093) ^ Math.imul(y, 19349663) ^ Math.imul(layer + 1, 83492791)) % 10_000

// ---------- colours ----------

const parse = (hex: string | undefined): [number, number, number] | null => {
  const m = /^#([0-9a-f]{6})$/i.exec(hex ?? '')
  if (!m) return null
  const n = Number.parseInt(m[1] as string, 16)

  return [(n >> 16) & 255, (n >> 8) & 255, n & 255]
}

// A colour moved part of the way to another; colours that are not #rrggbb stay.
const mix = (hex: string | undefined, to: string, amount: number): string | undefined => {
  const a = parse(hex)
  const b = parse(to) as [number, number, number]
  if (!a) return hex

  return `#${a.map((v, i) => Math.round(v + ((b[i] as number) - v) * amount).toString(16).padStart(2, '0')).join('')}`
}

// ---------- the terminal band ----------

const PEOPLE = new Set(Array.from('🚶👧👦🎅🧒👩👨💃🤴🕺👸🧙🧑🏃🏂🧍⛷🤶👴👵').map(ch => ch.codePointAt(0)))

type Layer = { div: number; density: number; glyphs: string; color: string; dim?: boolean; bold?: boolean }

// Far flakes are small, dim and slow; near ones big, bright and fast.
const SNOW_LAYERS: Layer[] = [
  { div: 3, density: 0.13, glyphs: '·', color: '#aebbd2', dim: true },
  { div: 2, density: 0.1, glyphs: '•∙', color: '#dde6f4' },
  { div: 1, density: 0.065, glyphs: '*❄', color: '#ffffff', bold: true },
]

// Glyphs that make walls, roofs and other solid shapes.
const isSolid = (ch: string | undefined): boolean => {
  const point = ch?.codePointAt(0) ?? 0

  return (point >= 0x2500 && point <= 0x259f) || (point >= 0x25e2 && point <= 0x25e5)
}

// The background of a row's sky or ground: the most common background of
// its blank cells.
const airOf = (cells: Cell[]): string | undefined => {
  const counts = new Map<string | undefined, number>()
  for (const cell of cells) {
    if (cell.ch === ' ') counts.set(cell.bg, (counts.get(cell.bg) ?? 0) + 1)
  }
  let air: string | undefined
  let best = 0
  for (const [bg, n] of counts) {
    if (n > best) {
      air = bg
      best = n
    }
  }
  return air
}

// A run of blanks at a row's edge this long counts as sky or ground even in
// another colour (sky that shows only beside a hill).
const EDGE_RUN = 6

// Blank cells that are open air: in a run of at least two blanks of one
// background. The run must be in the row's sky or ground colour (not a sign,
// a stall, a door or a lit window drawn as blank cells in their own colour),
// unless it is a long run at the row's edge; and it must not sit between two
// solid glyphs (a gap in a roof, a wall or a snow mound).
export const openCells = (rows: BandRow[]): boolean[][] =>
  rows.map(row => {
    const cells = row.cells
    const air = airOf(cells)
    const open = cells.map(() => false)
    let c = 0
    while (c < cells.length) {
      if (cells[c]?.ch !== ' ') {
        c += 1
        continue
      }
      let end = c
      while (end + 1 < cells.length && cells[end + 1]?.ch === ' ' && cells[end + 1]?.bg === cells[c]?.bg) end += 1
      const left = cells[c - 1]
      const right = cells[end + 1]
      const atEdge = (c === 0 || end === cells.length - 1) && end - c + 1 >= EDGE_RUN
      const isAir = cells[c]?.bg === air || atEdge
      const between = left !== undefined && right !== undefined && left.ch !== ' ' && right.ch !== ' '
      const shutIn = !isAir || (between && isSolid(left.ch) && isSolid(right.ch))
      if (end > c && !shutIn) {
        for (let i = c; i <= end; i += 1) open[i] = true
      }
      c = end + 1
    }
    return open
  })

// The scenes' own falling snow and rain in the band: their glyphs in their colours.
const OWN_FLAKE = new Set(Array.from('·˙∗⁎❅❆*'))
const OWN_FLAKE_COLORS = new Set(['#e6eef5', '#dfe8f2'])
const OWN_DROP = new Set(Array.from('╱│╎/˙'))
const OWN_DROP_COLORS = new Set(['#8fb0d8', '#8a9cc0'])
// The sun and the moon, hidden under clouds.
const SKY_LIGHTS = new Set(['🌙', '🌕', '🌑', '🌒', '🌓', '🌔', '🌖', '🌗', '🌘', '🌞', '☀'])
const SUN_COLORS = new Set(['#ffd36b', '#ffd9a0', '#ffb46b'])

// Whether a colour is one of these, or close to one: the sky layer tints
// glyph colours a little at dusk and darkens them at night.
const isNear = (hex: string | undefined, colors: Set<string>, tolerance = 40): boolean => {
  const a = parse(hex)
  if (a === null) return false
  for (const color of colors) {
    const b = parse(color) as [number, number, number]
    if (a.every((v, i) => Math.abs(v - (b[i] as number)) <= tolerance)) return true
  }

  return false
}

// frostTicks: how many ticks the frost has been on (the session tick when
// not known), so frost that starts late in a session still creeps in.
// id: the scene, for its windows and so each scene's snow sits differently.
export const weatherBand = (rows: BandRow[], fx: Fx, tick: number, frostTicks = tick, id = ''): BandRow[] => {
  if (isEmpty(fx) || rows.length === 0) {
    return rows
  }
  const height = rows.length
  const out: Cell[][] = rows.map(row => row.cells.slice())
  const width = out[0]?.length ?? 0
  const seed = id === '' ? 0 : hash(Array.from(id).reduce((n, ch) => n * 31 + (ch.codePointAt(0) ?? 0), 7)) % 997

  // The scene's own snow or rain goes when the real weather is dry; the sun
  // and the moon go behind clouds.
  if (fx.hideSnow === true || fx.hideRain === true || fx.overcast === true) {
    out.forEach((cells, r) =>
      cells.forEach((cell, c) => {
        const flake = fx.hideSnow === true && OWN_FLAKE.has(cell.ch) && isNear(cell.color, OWN_FLAKE_COLORS) && cell.star !== true
        const drop = fx.hideRain === true && OWN_DROP.has(cell.ch) && isNear(cell.color, OWN_DROP_COLORS)
        const light = fx.overcast === true && r < Math.max(1, Math.ceil(height / 3)) && (SKY_LIGHTS.has(cell.ch) || (cell.ch === '●' && isNear(cell.color, SUN_COLORS, 25)))
        if (flake || drop || light) {
          cells[c] = { ch: ' ', bg: cell.bg }
          // A wide glyph's second cell becomes a blank of its own.
          if (light && cells[c + 1]?.ch === '') cells[c + 1] = { ch: ' ', bg: cells[c + 1]?.bg }
        }
      }),
    )
  }
  const shape = out.map((cells, r) => ({ key: rows[r]?.key ?? String(r), cells }))
  const view = WINDOWS[id]
  // Indoors only the view through the windows takes the weather: its blank
  // cells in the colours of the sky outside.
  const open = view === undefined ? openCells(shape) : out.map(cells => cells.map(cell => cell.ch === ' ' && (cell.view === true || view.band.includes(cell.bg ?? ''))))
  // Draws on an open blank cell only, keeping its background.
  const paint = (r: number, c: number, look: Omit<Cell, 'bg'>) => {
    const cell = out[r]?.[c]
    if (cell && cell.ch === ' ' && open[r]?.[c]) {
      out[r]![c] = { ...look, bg: cell.bg }
    }
  }
  // Gusts come every 24 ticks and last 6.
  const gustAt = fx.gust > 0 && tick % 24 < 6 ? tick % 24 : -1

  // Snow, far to near.
  if (fx.snow > 0) {
    SNOW_LAYERS.forEach((layer, i) => {
      const fallen = Math.floor(tick / layer.div)
      const threshold = layer.density * fx.snow * (gustAt >= 0 ? 1.5 : 1) * 10_000
      // Not on the lowest row of a tall band: ice and ground keep their look.
      for (let r = 0; r < (height >= 4 ? height - 1 : height); r += 1) {
        const y0 = r - fallen
        // Wind moves a flake sideways as it falls; terminal cells are about
        // twice as tall as wide, so a row is worth 1.5 columns of drift.
        const shift = Math.round(fx.wind * 1.5 * fallen) + (gustAt >= 0 ? Math.round(gustAt * 3 * Math.sign(fx.wind || 1)) : 0)
        for (let c = 0; c < width; c += 1) {
          const x0 = c - shift + seed
          const n = noise(i, x0, y0)
          if (n < threshold) {
            paint(r, c, { ch: layer.glyphs[n % layer.glyphs.length] as string, color: layer.color, dim: layer.dim, bold: layer.bold })
          }
        }
      }
    })
  }

  // Rain: streaks slanted with the wind, near ones twice as fast.
  if (fx.rain > 0) {
    const glyph = fx.wind > 0.25 ? '╲' : fx.wind < -0.25 ? '╱' : null
    ;[
      { speed: 1, density: 0.05, color: '#6f88a8', dim: true },
      { speed: 2, density: 0.035, color: '#a9c2e2', dim: false },
    ].forEach((layer, i) => {
      const fallen = tick * layer.speed
      for (let r = 0; r < height; r += 1) {
        const y0 = r - fallen
        const shift = Math.round(fx.wind * fallen)
        for (let c = 0; c < width; c += 1) {
          const n = noise(10 + i, c - shift + seed, y0)
          if (n < layer.density * fx.rain * 10_000) {
            paint(r, c, { ch: glyph ?? (i === 0 ? '╎' : '│'), color: layer.color, dim: layer.dim })
          }
        }
      }
    })
  }

  // Gust flurries: streaks of blown snow across the sky.
  if (gustAt >= 0) {
    const dir = Math.sign(fx.wind || 1)
    for (let r = 0; r < Math.max(1, height - 1); r += 1) {
      for (let c = 0; c < width; c += 1) {
        const n = noise(20, c - dir * gustAt * 8, r)
        if (n < 250 * fx.gust) {
          paint(r, c, { ch: n % 2 === 0 ? '~' : '≈', color: '#e8eef8', dim: true })
        }
      }
    }
  }

  // Breath: a little cloud beside each person's head, every other two ticks.
  if (fx.breath) {
    rows.forEach((row, r) =>
      row.cells.forEach((cell, c) => {
        if (PEOPLE.has(cell.ch.codePointAt(0)) && (tick + c) % 4 < 2) {
          const up = Math.max(0, r - 1)
          paint(up, c + 2, { ch: (tick + c) % 8 < 4 ? '°' : '∘', color: '#eef4ff', dim: true })
        }
      }),
    )
  }

  // Heat shimmer: faint waves low in the band.
  if (fx.heat) {
    for (let r = Math.ceil(height / 2); r < height; r += 1) {
      for (let c = 0; c < width; c += 1) {
        const n = noise(30, c + Math.floor(tick / 2) * (r % 2 === 0 ? 1 : -1), r)
        if (n < 600) {
          paint(r, c, { ch: n % 3 === 0 ? '∽' : '~', color: '#f3c98b', dim: true })
        }
      }
    }
  }

  // Fog: everything greyer, with drifting patches.
  if (fx.fog) {
    const FOG = '#9aa3ad'
    const NIGHT_FOG = '#3a4352'
    for (let r = 0; r < height; r += 1) {
      for (let c = 0; c < width; c += 1) {
        // Dark cells (night) take a dark fog, so it does not glow.
        const dark = (parse(out[r]![c]?.bg) ?? [255, 255, 255]).reduce((sum, v) => sum + v, 0) < 3 * 60
        const n = noise(40, c - Math.floor(tick / 4), r)
        if (n < 900) {
          paint(r, c, { ch: '░', color: dark ? '#56606e' : '#c3cad2', dim: true })
        }
        const cell = out[r]![c] as Cell
        const fog = dark ? NIGHT_FOG : FOG
        out[r]![c] = { ...cell, bg: mix(cell.bg, fog, 0.35), color: mix(cell.color, fog, 0.3) }
      }
    }
  }

  // Frost: ice creeps in from the left and right edges over the first minute,
  // deepest at the top and bottom corners.
  if (fx.frost > 0) {
    const grown = Math.min(1, (Math.max(0, frostTicks) + 8) / 80)
    for (let r = 0; r < height; r += 1) {
      const corner = height <= 1 ? 1 : Math.abs((2 * r) / (height - 1) - 1)
      const depth = Math.round((1 + 3 * fx.frost) * grown * (1 + corner))
      for (let c = 0; c < width; c += 1) {
        const fromEdge = Math.min(c, width - 1 - c)
        if (fromEdge >= depth) continue
        const cell = out[r]![c] as Cell
        if (!open[r]?.[c]) continue
        const n = noise(50, c, r)
        out[r]![c] = {
          ...cell,
          bg: mix(cell.bg, '#9fc4e8', 0.18 + 0.12 * (1 - fromEdge / Math.max(1, depth))),
          ...(cell.ch === ' ' && n < 6500 ? { ch: '·∗✳❅·*'[n % 6] as string, color: '#d6ebff', dim: fromEdge > 0 } : {}),
        }
      }
    }
  }

  return rows.map((row, r) => ({ key: row.key, cells: out[r] as Cell[] }))
}

// ---------- the desktop backdrop (1600 x 900) ----------

// Numbers kept short in the SVG.
const f1 = (v: number): string => String(Math.round(v * 10) / 10)

// A tile of falling things that repeats, moved down by its own height in a
// loop. The layer is sheared with the wind, so the fall leans with it.
const fallingLayer = (id: string, w: number, h: number, body: string, seconds: number, angle: number): { defs: string; css: string; use: string } => ({
  defs: `<pattern id="${id}" width="${w}" height="${h}" patternUnits="userSpaceOnUse">${body}</pattern>`,
  css: `.${id}{animation:${id} ${seconds}s linear infinite}@keyframes ${id}{from{transform:translateY(0)}to{transform:translateY(${h}px)}}`,
  use: `<g transform="skewX(${f1(angle)})"><rect class="${id}" x="-1400" y="-${h}" width="4400" height="${900 + h}" fill="url(#${id})"/></g>`,
})

// Flakes scattered over a w x h tile; big odd-sized tiles hide the repeat.
const flakes = (layer: number, count: number, w: number, h: number, rMin: number, rMax: number, fill: string): string =>
  `<g fill="${fill}">${Array.from({ length: count }, (_, i) => {
    const n = hash(layer * 1000 + i)
    const r = rMin + (((n >>> 24) % 100) / 100) * (rMax - rMin)
    // Kept a radius away from the tile's edge, so no flake is cut in half.
    const m = Math.ceil(rMax) + 1
    return `<circle cx="${m + (n % (w - 2 * m))}" cy="${m + (hash(n) % (h - 2 * m))}" r="${f1(r)}"/>`
  }).join('')}</g>`

// Where people stand in a few backdrops, for their breath in the cold: the
// mouth's x and y, and which way they face (1 right, -1 left).
const MOUTHS: Record<string, [number, number, number][]> = {
  village: [[548, 666, -1], [576, 670, 1]],
  'drei-koenige': [[1116, 754, 1], [1166, 754, 1], [1216, 754, 1]],
  market: [[672, 707, -1], [727, 707, -1], [782, 707, -1], [837, 707, -1]],
}

// frostSeconds: how long the frost has been on, if known. The frost then
// picks up its creep where it was, and after a minute it is drawn still.
// night: fog and clouds are drawn darker, so they do not glow.
export const weatherBackdrop = (svg: string, fx: Fx, id = '', frostSeconds?: number, night = false): string => {
  if (isEmpty(fx)) {
    return svg
  }
  const end = svg.lastIndexOf('</svg>')
  const open = svg.indexOf('>') + 1
  if (!svg.startsWith('<svg') || end < 0 || open <= 0 || open > end) {
    return svg
  }
  const defs: string[] = []
  const css: string[] = []
  const body: string[] = []
  const add = (part: { defs: string; css: string; use: string }) => {
    defs.push(part.defs)
    css.push(part.css)
    body.push(part.use)
  }
  // The lean of the fall, in degrees: positive leans to the right. At most
  // 35 degrees, so the shear never pulls flakes into long streaks.
  const lean = (k: number) => clamp((Math.atan(fx.wind * k) * 180) / Math.PI, -35, 35)

  // The scene's own snow or rain goes when the real weather is dry.
  const hide = [fx.hideSnow === true ? OWN_SNOW[id] : undefined, fx.hideRain === true ? OWN_RAIN[id] : undefined].filter(sel => sel !== undefined)
  if (hide.length > 0) css.push(`${hide.join(',')}{display:none}`)

  // Clouds: a grey veil over the upper sky and a thick cloud over the moon.
  if (fx.overcast === true) {
    const grey = night ? '#2a303c' : '#7d8794'
    defs.push(`<linearGradient id="fx-veil" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${grey}" stop-opacity="${night ? '.5' : '.45'}"/><stop offset=".55" stop-color="${grey}" stop-opacity=".18"/><stop offset=".8" stop-color="${grey}" stop-opacity="0"/></linearGradient>`)
    body.push('<rect width="1600" height="900" fill="url(#fx-veil)"/>')
    const moon = moonIn(id, svg)
    const sun = sunIn(id, svg)
    const [x, y, r, glow, color] = moon !== undefined ? [moon.x, moon.y, moon.r, moon.glow, night ? moon.sky : grey] : sun !== undefined ? [...sun, sun[2] * 3, grey] : []
    if (x !== undefined) {
      // A soft bank of three puffs, wide enough to take the glow too.
      const k = Math.max(r! * 2.2, glow!) * 1.3
      defs.push(`<radialGradient id="fx-cloud"><stop offset="0" stop-color="${color}" stop-opacity=".95"/><stop offset=".45" stop-color="${color}" stop-opacity=".85"/><stop offset="1" stop-color="${color}" stop-opacity="0"/></radialGradient>`)
      const puffs: [number, number, number, number][] = [[-0.85, 0.18, 1.05, 0.6], [0, 0, 1.35, 0.85], [0.9, 0.12, 1.05, 0.62]]
      body.push(`<g fill="url(#fx-cloud)">${puffs.map(([dx, dy, rx, ry]) => `<ellipse cx="${f1(x + dx * k)}" cy="${f1(y! + dy * k)}" rx="${f1(rx * k)}" ry="${f1(ry * k)}"/>`).join('')}</g>`)
    }
  }

  // Fog first, so snow and rain fall in front of it. Soft banks from
  // gradients, no blur filter, so the slow drift stays cheap to draw. At
  // night a dark blue-grey, so it does not glow.
  if (fx.fog) {
    const [bank, veil] = night ? ['#3a4352', '#2a3240'] : ['#c9d0d8', '#a7b0ba']
    defs.push(`<radialGradient id="fx-fog-bank"><stop offset="0" stop-color="${bank}"/><stop offset=".55" stop-color="${bank}" stop-opacity=".6"/><stop offset="1" stop-color="${bank}" stop-opacity="0"/></radialGradient>`)
    css.push('.fx-fog{animation:fx-fog 40s ease-in-out infinite alternate}@keyframes fx-fog{to{transform:translateX(140px)}}')
    body.push(
      `<rect width="1600" height="900" fill="${veil}" opacity="${night ? '.3' : '.16'}"/><g class="fx-fog" fill="url(#fx-fog-bank)">` +
        '<ellipse cx="400" cy="560" rx="760" ry="160" opacity=".32"/><ellipse cx="1200" cy="680" rx="820" ry="180" opacity=".36"/><ellipse cx="700" cy="800" rx="960" ry="170" opacity=".4"/></g>',
    )
  }

  // Heat: faint wavy lines drift over the lower half, under a warm haze. A
  // plain layer on top, no filter over the scene.
  if (fx.heat) {
    const wave = (y: number) => `<path d="M-240 ${y}${'q30 -5 60 0t60 0'.repeat(18)}"/>`
    defs.push('<linearGradient id="fx-heat-haze" x1="0" y1="0" x2="0" y2="1"><stop offset=".45" stop-color="#ffd9a0" stop-opacity="0"/><stop offset="1" stop-color="#ffd9a0" stop-opacity=".16"/></linearGradient>')
    css.push('.fx-heat{animation:fx-heat 6s linear infinite}@keyframes fx-heat{to{transform:translateX(120px)}}')
    body.push(
      '<rect width="1600" height="900" fill="url(#fx-heat-haze)"/>' +
        `<g class="fx-heat" fill="none" stroke="#fff1d6" stroke-width="2" stroke-linecap="round" opacity=".12">${[560, 640, 710, 770, 825, 875].map(wave).join('')}</g>`,
    )
  }

  // Snow in three depths: far small and slow, near big, soft and fast.
  if (fx.snow > 0) {
    const s = fx.snow
    defs.push('<filter id="fx-soft"><feGaussianBlur stdDeviation="1.3"/></filter>')
    add(fallingLayer('fx-snow0', 311, 283, flakes(1, Math.round(70 * s), 311, 283, 1, 1.9, '#dfe8f5'), 17, lean(0.55)))
    add(fallingLayer('fx-snow1', 457, 419, flakes(2, Math.round(56 * s), 457, 419, 2.1, 3.3, '#f2f6fc'), 10.5, lean(0.7)))
    add(fallingLayer('fx-snow2', 683, 613, flakes(3, Math.round(32 * s), 683, 613, 4, 6.5, '#ffffff').replace('<g ', '<g filter="url(#fx-soft)" '), 6.5, lean(0.85)))
    body.splice(body.length - 3, 3, `<g opacity=".55">${body[body.length - 3]}</g>`, `<g opacity=".8">${body[body.length - 2]}</g>`, `<g opacity=".95">${body[body.length - 1]}</g>`)
  }

  // Rain: thin streaks along the fall, two depths.
  if (fx.rain > 0) {
    const streaks = (layer: number, count: number, w: number, h: number, len: number) =>
      `<g stroke="#a9c2e2" stroke-linecap="round">${Array.from({ length: count }, (_, i) => {
        const n = hash(layer * 1000 + i)
        return `<path d="M${2 + (n % (w - 4))} ${2 + (hash(n) % (h - len - 4))}v${len}"/>`
      }).join('')}</g>`
    add(fallingLayer('fx-rain0', 293, 271, streaks(4, Math.round(40 * fx.rain), 293, 271, 26), 0.9, lean(0.9)))
    add(fallingLayer('fx-rain1', 431, 397, streaks(5, Math.round(34 * fx.rain), 431, 397, 46), 0.55, lean(1)))
    body.splice(body.length - 2, 2, `<g opacity=".35" stroke-width="1.2">${body[body.length - 2]}</g>`, `<g opacity=".55" stroke-width="2">${body[body.length - 1]}</g>`)
  }

  // Gusts: now and then a burst of flakes rushes across with the wind.
  if (fx.gust > 0) {
    const dir = fx.wind < 0 ? -1 : 1
    defs.push(`<pattern id="fx-gust" width="523" height="467" patternUnits="userSpaceOnUse">${flakes(6, 22, 523, 467, 1.5, 3.5, '#f4f8ff')}</pattern>`)
    css.push(`.fx-gust{opacity:0;animation:fx-gust 8s ease-in infinite}@keyframes fx-gust{0%,62%{opacity:0;transform:translate(0,0)}72%{opacity:${f1(0.5 + 0.45 * fx.gust)}}100%{opacity:0;transform:translate(${dir * 900}px,160px)}}`)
    body.push('<rect class="fx-gust" x="-1400" y="-300" width="4400" height="1500" fill="url(#fx-gust)"/>')
  }

  // Frost: ice crystals and a pale rim creep in from the edges over a minute.
  if (fx.frost > 0) {
    const inner = Math.round(78 - 22 * fx.frost)
    defs.push(
      `<radialGradient id="fx-frost-rim" cx=".5" cy=".5" r=".72"><stop offset="${inner}%" stop-color="#dcefff" stop-opacity="0"/><stop offset="100%" stop-color="#dcefff" stop-opacity="${f1(0.3 + 0.3 * fx.frost)}"/></radialGradient>` +
        `<radialGradient id="fx-frost-fade" cx=".5" cy=".5" r=".72"><stop offset="${inner + 4}%" stop-color="#000"/><stop offset="100%" stop-color="#fff"/></radialGradient>` +
        '<mask id="fx-frost-mask"><rect width="1600" height="900" fill="url(#fx-frost-fade)"/></mask>' +
        `<pattern id="fx-frost-ice" width="70" height="70" patternUnits="userSpaceOnUse"><g fill="none" stroke="#eef7ff" stroke-width="1.1" stroke-linecap="round">${[
          [18, 20, 9],
          [52, 44, 6],
          [30, 58, 5],
        ]
          .map(([x, y, r]) => `<path d="M${x! - r!} ${y}h${2 * r!}M${x! - r! / 2} ${y! - r! * 0.87}l${r} ${f1(r! * 1.73)}M${x! + r! / 2} ${y! - r! * 0.87}l-${r} ${f1(r! * 1.73)}"/>`)
          .join('')}</g></pattern>`,
    )
    // Known to be on for a minute already: drawn still, so a redraw does not
    // start the creep again. Otherwise the creep goes on from where it is.
    const age = frostSeconds === undefined ? 0 : Math.max(0, Math.round(frostSeconds))
    if (age < 60) {
      css.push(`.fx-frost{transform-origin:800px 450px;animation:fx-frost 60s ease-out ${age > 0 ? `-${age}s ` : ''}both}@keyframes fx-frost{from{transform:scale(1.35)}to{transform:scale(1)}}`)
    }
    body.push(
      `<g class="fx-frost"><rect width="1600" height="900" fill="url(#fx-frost-rim)"/><rect width="1600" height="900" fill="url(#fx-frost-ice)" mask="url(#fx-frost-mask)" opacity="${f1(0.45 + 0.4 * fx.frost)}"/></g>`,
    )
  }

  // Breath: a small cloud from each mouth, every few seconds.
  const mouths = fx.breath ? (MOUTHS[id] ?? []) : []
  if (mouths.length > 0) {
    css.push('.fx-breath{opacity:0;animation:fx-breath 3.2s ease-out infinite}@keyframes fx-breath{0%{opacity:0;transform:translate(0,0) scale(.4)}25%{opacity:.75}100%{opacity:0;transform:translate(var(--dx),-14px) scale(1.4)}}')
    body.push(
      `<g fill="#f2f7ff">${mouths
        .map(([x, y, dir], i) => `<g transform="translate(${x} ${y})"><g class="fx-breath" style="--dx:${dir * 16}px;animation-delay:-${(i * 1.1) % 3.2}s;transform-box:fill-box;transform-origin:center"><circle cx="${dir * 5}" r="4"/><circle cx="${dir * 10}" cy="-3" r="5"/><circle cx="${dir * 15}" cy="-1" r="3.5"/></g></g>`)
        .join('')}</g>`,
    )
  }

  // Indoors the weather shows only through the windows.
  const view = WINDOWS[id]
  if (view !== undefined) {
    defs.push(`<clipPath id="fx-win">${view.fall.map(([x, y, w, h]) => `<rect x="${x}" y="${y}" width="${w}" height="${h}"/>`).join('')}</clipPath>`)
  }
  const style = `<style>${css.join('')}@media (prefers-reduced-motion: reduce){[class^="fx-"]{animation:none}}</style>`
  const drawn = view === undefined ? body.join('') : `<g clip-path="url(#fx-win)">${body.join('')}</g>`
  const layer = `<g id="fx" pointer-events="none">${style}<defs>${defs.join('')}</defs>${drawn}</g>`

  return `${svg.slice(0, end)}${layer}${svg.slice(end)}`
}
