// The real sky over Grieskirchen on top of a scene: dawn, day, dusk and
// night from the sun times, the real moon phase, Austrian public holidays and
// quiet hours. For the terminal band and the desktop backdrop. Pure
// functions: the caller passes the time.
import { moonPhase, sunTimes } from './astro'
import type { MoonPhaseName } from './astro'
import { easterDay, viennaTime } from './calendar'
import { INDOOR, openCells } from './fx'
import { DAY_SKY_BEFORE, HOLIDAY_SPOTS, moonIn, WINDOWS } from './places'
import type { BandRow, Cell, LocalTime } from './scenes/types'

const MIN_MS = 60_000
const DAY_MS = 86_400_000

export type DayPart = 'dawn' | 'day' | 'dusk' | 'night'

// Sun times of the day as ms, or NaN where the sun does not cross that height.
const sunMs = (ms: number) => {
  const s = sunTimes(ms)
  const at = (iso: string | undefined) => (iso === undefined ? Number.NaN : Date.parse(iso))

  return { dawn: at(s.dawn), rise: at(s.sunrise), set: at(s.sunset), dusk: at(s.dusk) }
}

// Dawn runs from civil dawn to half an hour after sunrise, dusk from half an
// hour before sunset to civil dusk.
export const dayPartAt = (ms: number): DayPart => {
  const { dawn, rise, set, dusk } = sunMs(ms)

  if (!(ms >= dawn && ms < dusk)) return 'night'
  if (ms < rise + 30 * MIN_MS) return 'dawn'
  if (ms >= set - 30 * MIN_MS) return 'dusk'

  return 'day'
}

// Scenes that switch between day, evening and night by the hour themselves.
// They get a sun clock instead of the wall clock, so their light follows the
// real sun: civil dawn reads 05:00, sunrise 06:30, sunset 19:30 and civil
// dusk 21:00, with the hours between spread evenly. Their evening light
// (from 17:00 or 18:00) then falls before sunset and their night (from 20:00
// or 21:00) in the twilight, by civil dusk at the latest.
export const SOLAR = new Set([
  'almabtrieb',
  'alpine-hike',
  'bee-meadow',
  'crocus-park',
  'easter-egg-hunt',
  'golden-forest',
  'lake-swim',
  'maibaum',
  'palmbuschen',
  'weinlese',
  'windy-leaves',
  'windy-spring',
  'heuriger',
  'foggy-forest',
  'cafe-rain',
])

// Whether the sun is below the horizon (between sunset and sunrise).
export const isSunDown = (ms: number): boolean => {
  const { rise, set } = sunMs(ms)

  return Number.isNaN(rise) || Number.isNaN(set) ? dayPartAt(ms) === 'night' : ms < rise || ms >= set
}

// The sun clock for `ms`: the local date, with hour and minute moved so the
// real sun times land on fixed hours.
export const sunClock = (ms: number): LocalTime => {
  const local = viennaTime(ms)
  const today = sunMs(ms)
  const before = sunMs(ms - DAY_MS)
  const after = sunMs(ms + DAY_MS)
  // Real moment and the minute of the day it reads as.
  const marks: [number, number][] = [
    [before.dusk, 21 * 60 - 24 * 60],
    [today.dawn, 5 * 60],
    [today.rise, 6.5 * 60],
    [today.set, 19.5 * 60],
    [today.dusk, 21 * 60],
    [after.dawn, 29 * 60],
  ]

  if (marks.some(([at]) => Number.isNaN(at))) return local
  let minutes = local.hour * 60 + local.minute
  for (let i = 0; i + 1 < marks.length; i += 1) {
    const [a, ma] = marks[i] as [number, number]
    const [b, mb] = marks[i + 1] as [number, number]
    if (ms >= a && ms < b) {
      minutes = ma + ((ms - a) / (b - a)) * (mb - ma)
      break
    }
  }
  // After civil dusk the reading passes 24:00 and wraps to 00:xx while the
  // date stays today's: a scene must not read that as the next morning.
  const wrapped = ((Math.floor(minutes) % 1440) + 1440) % 1440

  return { ...local, hour: Math.floor(wrapped / 60), minute: wrapped % 60 }
}

// The time a scene is drawn at: the sun clock for the scenes above, the wall clock for the rest.
export const sceneClock = (id: string, ms: number): LocalTime => (SOLAR.has(id) ? sunClock(ms) : viennaTime(ms))

// ---------- public holidays ----------

// colors: the pennant's three flags; red-white-red when not given.
export type Holiday = { id: string; name: string; colors?: readonly [string, string, string] }

const dayNumber = (year: number, month: number, day: number): number => Date.UTC(year, month - 1, day) / DAY_MS

// Fixed dates, month and day.
const FIXED: [number, number, string, string][] = [
  [1, 1, 'neujahr', 'Neujahr'],
  [1, 6, 'drei-koenige', 'Heilige Drei Könige'],
  [5, 1, 'staatsfeiertag', 'Staatsfeiertag'],
  [8, 15, 'mariae-himmelfahrt', 'Mariä Himmelfahrt'],
  [10, 26, 'nationalfeiertag', 'Nationalfeiertag'],
  [11, 1, 'allerheiligen', 'Allerheiligen'],
  [12, 8, 'mariae-empfaengnis', 'Mariä Empfängnis'],
  [12, 25, 'christtag', 'Christtag'],
  [12, 26, 'stefanitag', 'Stefanitag'],
]
// Days after Easter Sunday.
const MOVABLE: [number, string, string][] = [
  [1, 'ostermontag', 'Ostermontag'],
  [39, 'christi-himmelfahrt', 'Christi Himmelfahrt'],
  [50, 'pfingstmontag', 'Pfingstmontag'],
  [60, 'fronleichnam', 'Fronleichnam'],
]

// The Austrian public holiday on this date, or null.
export const holidayOf = (t: LocalTime): Holiday | null => {
  const fixed = FIXED.find(([month, day]) => month === t.month && day === t.day)
  if (fixed) return { id: fixed[2], name: fixed[3] }
  const after = dayNumber(t.year, t.month, t.day) - easterDay(t.year)
  const movable = MOVABLE.find(([days]) => days === after)

  return movable ? { id: movable[1], name: movable[2] } : null
}

// ---------- quiet hours ----------

// Minutes of the day, from and to; null when switched off.
export type QuietHours = { from: number; to: number } | null

export const DEFAULT_QUIET = '22:00-07:00'

// Reads "22:00-07:00" (or "off"). Anything else gives the default.
export const parseQuiet = (text: string | undefined): QuietHours => {
  const value = (text ?? DEFAULT_QUIET).trim().toLowerCase()
  if (value === 'off' || value === '') return null
  const m = /^(\d{1,2}):(\d{2})\s*-\s*(\d{1,2}):(\d{2})$/.exec(value)
  const nums = m ? m.slice(1).map(Number) : []
  const [h1, m1, h2, m2] = nums as [number, number, number, number]
  if (!m || h1 > 23 || h2 > 23 || m1 > 59 || m2 > 59) return parseQuiet(DEFAULT_QUIET)

  return { from: h1 * 60 + m1, to: h2 * 60 + m2 }
}

// Whether the time falls in the quiet hours; a range may run past midnight.
export const isQuiet = (t: LocalTime, quiet: QuietHours): boolean => {
  if (quiet === null || quiet.from === quiet.to) return false
  const now = t.hour * 60 + t.minute

  return quiet.from < quiet.to ? now >= quiet.from && now < quiet.to : now >= quiet.from || now < quiet.to
}

// ---------- the look at a moment ----------

export type SkyTime = {
  part: DayPart
  // 0 new moon, 0.5 full.
  moon: number
  moonName: MoonPhaseName
  holiday: Holiday | null
  quiet: boolean
}

export const skyTimeAt = (ms: number, quiet: QuietHours): SkyTime => {
  const local = viennaTime(ms)
  const moon = moonPhase(ms)

  return { part: dayPartAt(ms), moon: moon.phase, moonName: moon.name, holiday: holidayOf(local), quiet: isQuiet(local, quiet) }
}

// Outdoor scenes drawn at evening light whatever the hour: darker at real
// night, a grey daylight by day.
const DUSKY = new Set(['april-showers', 'rainy-october', 'thunderstorm', 'martini'])
// Scenes under a thick rain sky: no dawn or dusk colours.
const OVERCAST = new Set(['april-showers', 'rainy-october', 'thunderstorm'])
// Rooms without a view outside: no sky at all. Rooms in WINDOWS get the sky
// in their windows only.
const NO_TINT = new Set([...INDOOR].filter(id => WINDOWS[id] === undefined))
// A window onto a sunrise: night shows in it at real night.
const DAWN_VIEW = new Set(['neujahr-morning'])

// What a scene of this id gets from the sky now. `daylight` takes for granted
// that every outdoor scene outside SOLAR and DUSKY is drawn at night (true for
// all scenes today): a scene drawn by day would get its sky darkened. Such a
// scene must go into SOLAR or be left out here.
const lookOf = (id: string, st: SkyTime) => {
  const outdoor = !NO_TINT.has(id)

  return {
    tint: outdoor && !OVERCAST.has(id) && (st.part === 'dawn' || st.part === 'dusk') ? st.part : null,
    // A night scene by day: no stars, a lighter sky; grey for the dusky ones.
    daylight: outdoor && st.part === 'day' && !SOLAR.has(id) ? (DUSKY.has(id) ? ('grey' as const) : ('blue' as const)) : null,
    darker: outdoor && st.part === 'night' && (DUSKY.has(id) || DAWN_VIEW.has(id)),
  }
}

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
  if (!a || amount <= 0) return hex

  return `#${a.map((v, i) => Math.round(v + ((b[i] as number) - v) * amount).toString(16).padStart(2, '0')).join('')}`
}

// ---------- the terminal band ----------

export const MOON_EMOJI: Record<MoonPhaseName, string> = {
  new: '🌑',
  'waxing-crescent': '🌒',
  'first-quarter': '🌓',
  'waxing-gibbous': '🌔',
  full: '🌕',
  'waning-gibbous': '🌖',
  'last-quarter': '🌗',
  'waning-crescent': '🌘',
}
// Moons the scenes draw, all two cells wide like the phase emoji.
const SCENE_MOONS = new Set(['🌙', '🌕'])
// Every moon glyph, for taking the moon away by day.
const DAY_MOONS = new Set([...SCENE_MOONS, ...Object.values(MOON_EMOJI)])

// The night sky colours the bands use: by day they take the full day light
// in every row, not only in the upper rows.
const NIGHT_SKY_BGS = new Set(['#1b2138', '#20283f', '#262e45', '#262f4a', '#29324e', '#2c3653', '#303a58'])

const DAWN = '#f2a08c'
const DUSK_HIGH = '#6b4a8e'
const DUSK_LOW = '#e08a4f'
const DAY_SKY = '#6f95c4'
const GREY_DAY = '#6f7a88'
const NIGHT = '#05070f'
const RED = '#d23f4a'
const WHITE = '#f4f4f4'

// The real sky on top of a scene's rows: dawn and dusk tints, a lighter sky
// and no stars or moon by day for night scenes (stars: only cells the scene marked `star`),
// darker dusky scenes at night, the real moon phase and a holiday pennant.
// Widths and backgrounds stay. Lit windows stay lit by day.
export const skyBand = (rows: BandRow[], id: string, st: SkyTime): BandRow[] => {
  if (rows.length === 0) return rows
  const look = lookOf(id, st)
  const height = rows.length
  const out: Cell[][] = rows.map(row => row.cells.slice())
  const moon = MOON_EMOJI[st.moonName]
  // Indoors only the cells of the view outside take the sky.
  const view = WINDOWS[id]
  const isSky = (cell: Cell) => view === undefined || view.band.includes(cell.bg ?? '')

  for (let r = 0; r < height; r += 1) {
    const cells = out[r] as Cell[]
    // 1 at the top row, 0 from about two thirds down.
    const high = view === undefined ? Math.max(0, 1 - r / Math.max(1, height * 0.66)) : 1
    for (let c = 0; c < cells.length; c += 1) {
      let cell = cells[c] as Cell
      if (SCENE_MOONS.has(cell.ch) && cell.ch !== moon) cell = { ...cell, ch: moon }
      if (!isSky(cell)) {
        cells[c] = cell
        continue
      }
      if (look.tint !== null && high > 0) {
        const to = look.tint === 'dawn' ? DAWN : r < height * 0.3 ? DUSK_HIGH : DUSK_LOW
        cell = { ...cell, bg: mix(cell.bg, to, 0.26 * high), color: mix(cell.color, to, 0.12 * high) }
      }
      if (look.daylight !== null && cell.star === true) cell = { ch: ' ', bg: cell.bg }
      // By day there is no moon, as on the desktop: both cells of the wide glyph go blank.
      if (look.daylight !== null && DAY_MOONS.has(cell.ch)) {
        cell = { ch: ' ', bg: cell.bg }
        const next = cells[c + 1]
        if (next?.ch === '') cells[c + 1] = { ...next, ch: ' ' }
      }
      const light = NIGHT_SKY_BGS.has(cell.bg ?? '') ? 1 : high
      if (look.daylight !== null && light > 0) {
        cell = { ...cell, bg: mix(cell.bg, look.daylight === 'grey' ? GREY_DAY : DAY_SKY, (look.daylight === 'grey' ? 0.25 : 0.62) * light) }
      }
      if (look.darker) {
        cell = { ...cell, bg: mix(cell.bg, NIGHT, 0.3), color: mix(cell.color, NIGHT, 0.15) }
      }
      // Marks the view outside, as its colours change here (the weather layer reads it).
      cells[c] = view === undefined ? cell : { ...cell, view: true }
    }
  }

  // The holiday: a red-white-red pennant and its name in the first open gap
  // of the upper rows.
  if (st.holiday !== null) {
    const open = openCells(out.map((cells, r) => ({ key: String(r), cells })))
    const label = Array.from(` ${st.holiday.name}`)
    // Gaps as [row, start, end], top to bottom, left to right.
    const gaps: [number, number, number][] = []
    for (let r = 0; r < Math.ceil(height / 2); r += 1) {
      for (let c = 0; c < (out[r] as Cell[]).length; c += 1) {
        let end = c
        // Indoors only in the view outside.
        while (end < (out[r] as Cell[]).length && open[r]?.[end] && (view === undefined || out[r]?.[end]?.view === true)) end += 1
        if (end - c >= 5) gaps.push([r, c, end])
        c = end
      }
    }
    // The first gap with room for the name and a margin, else with room for
    // the name, else the first one for the pennant alone. After other glyphs
    // it keeps two cells away from them.
    const named = gaps.find(([, c, end]) => label.length <= end - c - 9) ?? gaps.find(([, c, end]) => label.length <= end - c - 5)
    const gap = named ?? gaps[0]
    if (gap !== undefined) {
      const [r, start, end] = gap
      const c = named !== undefined && start > 0 ? start + Math.min(2, end - start - 5 - label.length) : start
      const row = out[r] as Cell[]
      ;(st.holiday.colors ?? [RED, WHITE, RED]).forEach((color, i) => {
        row[c + 1 + i] = { ch: '▼', color, bg: row[c + 1 + i]?.bg }
      })
      if (named !== undefined) {
        label.forEach((ch, i) => {
          row[c + 4 + i] = { ch, color: '#f3e7c9', dim: true, bg: row[c + 4 + i]?.bg }
        })
      }
    }
  }

  return rows.map((row, r) => ({ key: row.key, cells: out[r] as Cell[] }))
}

// Quiet hours: every colour dimmer.
export const quietBand = (rows: BandRow[], st: SkyTime): BandRow[] =>
  st.quiet ? rows.map(row => ({ key: row.key, cells: row.cells.map(cell => ({ ...cell, bg: mix(cell.bg, NIGHT, 0.35), color: mix(cell.color, NIGHT, 0.35) })) })) : rows

// ---------- the desktop backdrop (1600 x 900) ----------

const f1 = (v: number): string => String(Math.round(v * 10) / 10)
const f2 = (v: number): string => String(Math.round(v * 100) / 100)

// The dark part of a moon disc for a phase (0 new, 0.5 full): the limb on the
// dark side and the curved line between light and dark. Waxing moons are lit
// on the right, seen from Austria.
export const moonShadow = (cx: number, cy: number, r: number, phase: number): string => {
  const k = Math.cos(2 * Math.PI * phase)
  const rx = f1(Math.abs(k) * r)
  const waxing = phase < 0.5
  // From the top down the dark side, then back up along the line.
  const limb = waxing ? 0 : 1
  const bulge = waxing === k > 0 ? 0 : 1

  return `M${cx} ${cy - r}A${r} ${r} 0 0 ${limb} ${cx} ${cy + r}A${rx} ${r} 0 0 ${bulge} ${cx} ${cy - r}Z`
}

const ESCAPE: Record<string, string> = { '&': '&amp;', '<': '&lt;', '>': '&gt;' }

// Puts a layer in just before the closing tag; an SVG that does not parse stays.
const insert = (svg: string, layer: string): string => {
  const end = svg.lastIndexOf('</svg>')
  if (!svg.startsWith('<svg') || end < 0 || layer === '') return svg

  return `${svg.slice(0, end)}${layer}${svg.slice(end)}`
}

// Whether a spot in the SVG sits at the top level, outside any group, defs or mask.
const atTop = (svg: string, at: number): boolean => {
  const head = svg.slice(0, at)
  return ['g', 'defs', 'mask', 'clipPath', 'symbol', 'pattern'].every(tag => {
    const opened = (head.match(new RegExp(`<${tag}[\\s>]`, 'g')) ?? []).length
    const selfClosed = (head.match(new RegExp(`<${tag}[^>]*/>`, 'g')) ?? []).length
    return opened - selfClosed === (head.match(new RegExp(`</${tag}>`, 'g')) ?? []).length
  })
}

// Puts a layer in right after the top-level element that holds `marker`, so
// what the scene draws later (clouds, hills) stays in front of it. Else at the end.
const insertAfter = (svg: string, marker: string | undefined, layer: string): string => {
  const at = marker === undefined ? -1 : svg.indexOf(marker)
  const close = at < 0 ? -1 : svg.indexOf('>', at)
  if (close < 0 || svg[close - 1] !== '/' || !atTop(svg, at)) return insert(svg, layer)

  return `${svg.slice(0, close + 1)}${layer}${svg.slice(close + 1)}`
}

// Puts a layer in just before the top-level element that starts with `marker`. Else at the end.
const insertBefore = (svg: string, marker: string | undefined, layer: string): string => {
  const at = marker === undefined ? -1 : svg.indexOf(marker)
  if (at < 0 || !atTop(svg, at)) return insert(svg, layer)

  return `${svg.slice(0, at)}${layer}${svg.slice(at)}`
}

// By day a night scene gets a lighter sky that washes out its stars; the
// moon and lit windows stay, as the scenes draw them into the picture itself.
// Scenes in DAY_SKY_BEFORE get a full day sky behind their land instead.
export const skyBackdrop = (svg: string, id: string, st: SkyTime): string => {
  const look = lookOf(id, st)
  const parts: string[] = []
  const defs: string[] = []
  // The moon's own layer, put in right after the scene's moon, so clouds the
  // scene draws later still pass in front of it.
  const moonParts: string[] = []

  // Indoors the light changes only in the windows' sky.
  const view = WINDOWS[id]
  const daySky = look.daylight !== null && view === undefined ? DAY_SKY_BEFORE[id] : undefined
  const hasDaySky = daySky !== undefined && svg.includes(daySky)
  // Windows with a day sky of their own: only when every spot is found.
  const dayViews = look.daylight === 'blue' && view?.day !== undefined && view.day.every(d => svg.includes(d.before)) ? view.day : []
  const hasDayView = dayViews.length > 0

  // The real phase on the scene's own moon. A fixed crescent is first painted
  // over as a full disc. The dark part takes the sky's colour, and the glow
  // of a thin moon is dimmed, so a new moon does not look like an eclipse.
  // Under a full day sky the moon is hidden anyway.
  const moon = hasDaySky || hasDayView ? undefined : moonIn(id, svg)
  const lit = (1 - Math.cos(2 * Math.PI * st.moon)) / 2
  if (moon !== undefined && (lit < 0.97 || moon.paint !== undefined)) {
    const { x, y, r, glow, sky } = moon
    if (glow > r && lit < 0.97) {
      defs.push(`<radialGradient id="st-halo"><stop offset="${f2((r - 3) / glow)}" stop-color="${sky}" stop-opacity="0"/><stop offset="${f2(Math.min(1, (r + 3) / glow))}" stop-color="${sky}" stop-opacity="${f1((1 - lit) * 0.95)}"/><stop offset=".7" stop-color="${sky}" stop-opacity="${f1((1 - lit) * 0.6)}"/><stop offset="1" stop-color="${sky}" stop-opacity="0"/></radialGradient>`)
      moonParts.push(`<circle class="st-moon" cx="${x}" cy="${y}" r="${glow}" fill="url(#st-halo)"/>`)
    }
    // Fully opaque, so the scene's fixed crescent does not show through.
    if (moon.paint !== undefined) moonParts.push(`<circle class="st-moon" cx="${x}" cy="${y}" r="${r}" fill="${moon.paint}"/>`)
    // A new moon is hidden fully; else a trace of the dark part shows.
    if (lit < 0.97) moonParts.push(`<path class="st-moon" d="${moonShadow(x, y, r + 1, st.moon)}" fill="${sky}" opacity="${lit < 0.05 ? '1' : '.9'}"/>`)
  }
  const inView = (part: string) =>
    view === undefined
      ? part
      : `<g clip-path="url(#st-win)">${part}</g>`
  if (view !== undefined) defs.push(`<clipPath id="st-win">${view.sky.map(([x, y, w, h]) => `<rect x="${x}" y="${y}" width="${w}" height="${h}"/>`).join('')}</clipPath>`)
  if (look.tint === 'dawn') {
    defs.push(`<linearGradient id="st-dawn" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#7d6aa8" stop-opacity=".22"/><stop offset=".45" stop-color="${DAWN}" stop-opacity=".2"/><stop offset=".75" stop-color="${DAWN}" stop-opacity="0"/></linearGradient>`)
    parts.push(inView('<rect class="st-dawn" width="1600" height="900" fill="url(#st-dawn)"/>'))
  }
  if (look.tint === 'dusk') {
    defs.push(`<linearGradient id="st-dusk" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${DUSK_HIGH}" stop-opacity=".26"/><stop offset=".45" stop-color="${DUSK_LOW}" stop-opacity=".22"/><stop offset=".75" stop-color="${DUSK_LOW}" stop-opacity="0"/></linearGradient>`)
    parts.push(inView('<rect class="st-dusk" width="1600" height="900" fill="url(#st-dusk)"/>'))
  }
  if (hasDaySky) {
    // A full day sky behind the land: no stars, no moon, the front untouched.
    // Grey for the dusky scenes: an overcast afternoon.
    const [top, mid, low] = look.daylight === 'grey' ? ['#6f7c8f', '#8d98a8', '#a9b2be'] : ['#5f86b8', '#8fb0d4', '#b9cde2']
    defs.push(`<linearGradient id="st-day" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${top}"/><stop offset=".5" stop-color="${mid}"/><stop offset="1" stop-color="${low}"/></linearGradient>`)
  } else if (hasDayView) {
    // The same day sky in each window, from its top down to the horizon.
    defs.push('<linearGradient id="st-dayview" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#5f86b8"/><stop offset=".5" stop-color="#8fb0d4"/><stop offset="1" stop-color="#b9cde2"/></linearGradient>')
  } else if (look.daylight !== null) {
    // A plain day sky over the top, strong enough to wash out the stars.
    const [top, low] = look.daylight === 'grey' ? ['#8592a3', '#8592a3'] : ['#5f86b8', '#9dbbd8']
    const [a, b] = look.daylight === 'grey' ? ['.38', '.22'] : view === undefined ? ['.62', '.4'] : ['.8', '.6']
    defs.push(`<linearGradient id="st-day" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${top}" stop-opacity="${a}"/><stop offset=".4" stop-color="${low}" stop-opacity="${b}"/><stop offset=".68" stop-color="${low}" stop-opacity="0"/></linearGradient>`)
    parts.push(inView('<rect class="st-day" width="1600" height="900" fill="url(#st-day)"/>'))
  }
  if (look.darker) {
    parts.push(inView(`<rect class="st-night" width="1600" height="900" fill="${NIGHT}" opacity="${DAWN_VIEW.has(id) ? '.86' : '.3'}"/>`))
  }
  // The holiday: a short string of red-white-red pennants top left, and its name.
  if (st.holiday !== null) {
    const colors = st.holiday.colors ?? [RED, WHITE, RED]
    const flags = Array.from({ length: 9 }, (_, i) => {
      const x = 40 + i * 42
      const y = 18 + Math.round(Math.sin((i / 8) * Math.PI) * 22)
      return `<path d="M${x} ${y}l30 2l-14 34z" fill="${colors[i % 3] as string}"/>`
    }).join('')
    const name = st.holiday.name.replace(/[&<>]/g, ch => ESCAPE[ch] as string)
    const [hx, hy, hs] = HOLIDAY_SPOTS[id] ?? [0, 0, 1]
    const place = hx === 0 && hy === 0 && hs === 1 ? '' : ` transform="translate(${hx} ${hy})${hs === 1 ? '' : ` scale(${hs})`}"`
    parts.push(
      `<g class="st-holiday" opacity=".9"${place}><path d="M30 16q190 50 380 0" fill="none" stroke="#d9cfb0" stroke-width="2"/>${flags}` +
        `<text x="44" y="104" font-family="sans-serif" font-size="22" fill="#f3e7c9" stroke="#1b2138" stroke-width="4" stroke-opacity=".7" paint-order="stroke">${name}</text></g>`,
    )
  }
  if (parts.length === 0 && moonParts.length === 0 && !hasDaySky && !hasDayView) return svg
  // Moon first, then the day sky (which sits further down the SVG), then the rest on top.
  const withMoon = moonParts.length === 0 ? svg : insertAfter(svg, moon?.marker, `<g class="st-moon-layer" pointer-events="none">${moonParts.join('')}</g>`)
  const withDay = hasDaySky ? insertBefore(withMoon, daySky, '<rect class="st-day" width="1600" height="900" fill="url(#st-day)" pointer-events="none"/>') : withMoon
  const withViews = dayViews.reduce((out, { before, rect: [x, y, w, h] }) => {
    const at = out.indexOf(before)
    return `${out.slice(0, at)}<rect class="st-day" x="${x}" y="${y}" width="${w}" height="${h}" fill="url(#st-dayview)" pointer-events="none"/>${out.slice(at)}`
  }, withDay)

  return insert(withViews, `<g id="st" pointer-events="none">${defs.length > 0 ? `<defs>${defs.join('')}</defs>` : ''}${parts.join('')}</g>`)
}

// Quiet hours: the whole backdrop a little darker. Goes on top of everything.
export const quietBackdrop = (svg: string, st: SkyTime): string =>
  st.quiet ? insert(svg, '<rect class="st-quiet" width="1600" height="900" fill="#000" opacity=".3" pointer-events="none"/>') : svg
