// Texts and helpers for /seasons weather, /seasons preview and /seasons
// gallery. Pure functions: the caller passes the time and what it read.
import { scenesOf, seasonOf, SLOT_MS, viennaTime } from './calendar'
import type { Sky } from './fx'
import { glyphOf, reportOf, WARNING_NAMES } from './report'
import type { Report } from './report'
import type { Season } from './scenes/types'
import { dayPartAt, isSunDown } from './skytime'
import type { WeatherReading } from './weather'

const HOUR_MS = 3_600_000
const DAY_MS = 86_400_000
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']

const two = (n: number): string => `${n}`.padStart(2, '0')
// A temperature in whole degrees, never '-0'.
const degrees = (t: number): string => `${Math.round(t) + 0}`
// Vienna time as HH:MM, with the date in front when it is not today.
const clockAt = (ms: number, now: number): string => {
  const t = viennaTime(ms)
  const today = viennaTime(now)
  const time = `${two(t.hour)}:${two(t.minute)}`

  return t.day === today.day && t.month === today.month && t.year === today.year ? time : `${t.day} ${MONTHS[t.month - 1]} ${time}`
}

// ---------- /seasons weather ----------

const COMPASS = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW']

const ageText = (ms: number): string => {
  const minutes = Math.floor(Math.max(0, ms) / 60_000)

  if (minutes < 1) return 'just now'
  if (minutes < 60) return `${minutes} min ago`

  return `${Math.floor(minutes / 60)} h ${minutes % 60} min ago`
}

// The weather now in a few lines, or why there is none.
export const weatherText = (w: WeatherReading | undefined, now: number): string => {
  if (w === undefined) {
    return 'No weather data for Grieskirchen: GeoSphere Austria did not answer and there is no reading from the last 3 hours. The scenes keep their own weather.'
  }
  const isNight = dayPartAt(now) === 'night'
  const rain = w.precipMmH > 0 ? `, ${w.precipMmH.toFixed(1)} mm/h` : ''
  const wind =
    Math.round(w.windKmh) === 0
      ? ', calm'
      : `, wind ${Math.round(w.windKmh)} km/h from the ${COMPASS[Math.round(w.windDeg / 45) % 8]}` +
        (w.gustKmh === undefined ? '' : `, gusts up to ${Math.round(w.gustKmh)} km/h`)
  const fetched = Date.parse(w.updatedAt)
  const measured = w.observedAt === undefined ? '' : `, measured ${clockAt(Date.parse(w.observedAt), now)}`
  const stale = w.isStale ? ' GeoSphere did not answer just now, so this is the last good reading.' : ''
  const warnings =
    w.warnings.length === 0
      ? ['Warnings: none.']
      : w.warnings.map(x => `⚠ ${WARNING_NAMES[x.type]}warnung, ${x.color}, ${clockAt(Date.parse(x.begin), now)} to ${clockAt(Date.parse(x.end), now)}.`)
  const forecast = reportOf(w, now)?.forecast ?? []
  const next = forecast.length === 0 ? [] : [`Next hours: ${forecast.map(f => `${two(f.hour)}:00 ${glyphOf(f.condition, f.isNight)} ${degrees(f.tempC)}°`).join(' · ')}`]

  return [
    'Weather in Grieskirchen (GeoSphere Austria, station Gallspach):',
    `Now: ${glyphOf(w.condition, isNight)} ${degrees(w.tempC)}°C, ${w.condition}${rain}${wind}.`,
    `Data from ${ageText(now - fetched)} (fetched ${clockAt(fetched, now)}${measured}).${stale}`,
    ...warnings,
    ...next,
  ].join('\n')
}

// ---------- /seasons preview ----------

// Weathers to try a scene in. frost and heat show the cold and hot effects.
export const PREVIEW_WEATHERS: Record<string, Sky> = {
  clear: { tempC: 6, condition: 'clear', precipMmH: 0, windKmh: 8, windDeg: 270 },
  cloudy: { tempC: 5, condition: 'cloudy', precipMmH: 0, windKmh: 12, windDeg: 270 },
  rain: { tempC: 8, condition: 'rain', precipMmH: 3, windKmh: 20, windDeg: 250 },
  sleet: { tempC: 1, condition: 'sleet', precipMmH: 2, windKmh: 15, windDeg: 300 },
  snow: { tempC: -3, condition: 'snow', precipMmH: 2, windKmh: 12, windDeg: 290 },
  storm: { tempC: 12, condition: 'storm', precipMmH: 8, windKmh: 55, gustKmh: 80, windDeg: 260 },
  fog: { tempC: 2, condition: 'fog', precipMmH: 0, windKmh: 3, windDeg: 90 },
  frost: { tempC: -8, condition: 'clear', precipMmH: 0, windKmh: 5, windDeg: 20 },
  heat: { tempC: 31, condition: 'clear', precipMmH: 0, windKmh: 6, windDeg: 180 },
}

const USAGE = `Usage: /seasons preview <scene> <weather>, weather one of ${Object.keys(PREVIEW_WEATHERS).join(', ')}.`

// Reads '<scene> <weather>' after 'preview'.
export const parsePreview = (args: string, isScene: (id: string) => boolean): { scene: string; weather: string } | { error: string } => {
  const [scene, weather] = args.trim().toLowerCase().split(/\s+/)

  if (scene === undefined || scene === '' || weather === undefined) return { error: USAGE }
  if (!isScene(scene)) return { error: `No scene "${scene}". ${USAGE}` }
  if (PREVIEW_WEATHERS[weather] === undefined) return { error: `No weather "${weather}". ${USAGE}` }

  return { scene, weather }
}

// The card and status line for a preview: the forced weather now and in the
// next hours; a storm or heat brings its warning for the half hour.
export const previewReport = (weather: string, now: number): Report | null => {
  const sky = PREVIEW_WEATHERS[weather]

  if (sky === undefined) return null
  const forecast = [3, 6, 9, 12].map(h => {
    const at = now + h * HOUR_MS

    // Night icons from sunset on, as in the real report.
    return { hour: viennaTime(at).hour, tempC: sky.tempC, condition: sky.condition, isNight: isSunDown(at) }
  })
  const type = weather === 'storm' ? 'storm' : weather === 'heat' ? 'heat' : null

  return { tempC: sky.tempC, condition: sky.condition, forecast, warnings: type === null ? [] : [{ type, level: 2, begin: now, end: now + SLOT_MS }] }
}

// ---------- /seasons gallery ----------

const SEASON_NAMES: Record<Season, string> = {
  advent: 'Advent',
  silvester: 'Silvester',
  'drei-koenige': 'Drei Könige',
  winter: 'Winter',
  fasching: 'Fasching',
  spring: 'Spring',
  easter: 'Easter',
  'late-spring': 'Late spring',
  summer: 'Summer',
  'early-autumn': 'Early autumn',
  'rainy-autumn': 'Rainy autumn',
  halloween: 'Halloween',
  birthday: 'Birthday',
}

// A run of days as '5 Apr', '2 – 6 Jan' or '7 Jan – 11 Feb'.
const runText = (from: Date, to: Date): string => {
  const day = (d: Date) => `${d.getUTCDate()} ${MONTHS[d.getUTCMonth()]}`

  if (from.getTime() === to.getTime()) return day(from)
  if (from.getUTCMonth() === to.getUTCMonth()) return `${from.getUTCDate()} – ${day(to)}`

  return `${day(from)} – ${day(to)}`
}

// Each season of the year with its dates, in the order they first come.
export const seasonRuns = (year: number): { season: Season; dates: string }[] => {
  const runs = new Map<Season, { from: Date; to: Date }[]>()
  let last: Season | null = null

  for (let ms = Date.UTC(year, 0, 1); new Date(ms).getUTCFullYear() === year; ms += DAY_MS) {
    const date = new Date(ms)
    const season = seasonOf({ year, month: date.getUTCMonth() + 1, day: date.getUTCDate(), hour: 12, minute: 0 })
    const list = runs.get(season) ?? []

    if (season === last) {
      ;(list[list.length - 1] as { to: Date }).to = date
    } else {
      list.push({ from: date, to: date })
    }
    runs.set(season, list)
    last = season
  }

  return [...runs].map(([season, list]) => ({ season, dates: list.map(r => runText(r.from, r.to)).join(', ') }))
}

// Scenes that hold their date or hour, whatever the rotation says.
const FIXED =
  'Fixed moments: fireworks 1 Jan 00:00–00:30 · maibaum 1 May · perseids nights of 10–13 Aug 22:00–04:00 · ' +
  'trick-or-treat 31 Oct 18:00–22:00 · martini 11 Nov · countdown 31 Dec 23:30–24:00.'

// The GNOME wallpaper timer (desktop/gnome-wallpaper.sh) and how to turn it off.
const DESKTOP = [
  'Desktop wallpaper: the user timer seasons-wallpaper.timer sets the GNOME wallpaper to the scene now, every 30 minutes and at login.',
  'Turn it off with: systemctl --user disable --now seasons-wallpaper.timer',
]

// Every scene of the year under its season and dates, then the contact sheet
// and the desktop wallpaper timer.
export const galleryText = (year: number, sheet: string, hasSheet: boolean): string => {
  const seasons = seasonRuns(year).flatMap(({ season, dates }) => [
    `${SEASON_NAMES[season]}, ${dates}:`,
    ...scenesOf(season).map(scene => `  ${scene.id}: ${scene.title}`),
  ])
  const sheetLines = hasSheet
    ? [`Contact sheet of all wallpapers: ${sheet}`, `Open it with: xdg-open '${sheet}'`]
    : [`Contact sheet of all wallpapers: ${sheet} (not there yet; the wallpaper script makes it).`]

  return [`Scenes of ${year} by season (dates in Vienna), each for 30 minutes in turn:`, ...seasons, FIXED, ...sheetLines, ...DESKTOP].join('\n')
}
