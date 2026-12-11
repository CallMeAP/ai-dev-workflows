// Weather for Grieskirchen from GeoSphere Austria open data (no key).
// Fetched at most every 15 minutes and cached in a file that every session
// (and anything outside Claude) can read. Without network the last data is
// used for up to 3 hours, then there is no weather.
import type { EngineInterface } from 'claude-code'

import { GRIESKIRCHEN, sunTimes } from './astro'

export type Condition = 'clear' | 'cloudy' | 'rain' | 'snow' | 'sleet' | 'storm' | 'fog'

export type ForecastHour = {
  // End of the hour the values cover, ISO UTC.
  time: string
  tempC: number
  condition: Condition
  // Precipitation in that hour.
  precipMm: number
  windKmh: number
}

export type WarningType = 'storm' | 'rain' | 'snow' | 'ice' | 'thunderstorm' | 'heat' | 'cold'

export type Warning = {
  id: number
  type: WarningType
  // 1 yellow, 2 orange, 3 red.
  level: 1 | 2 | 3
  color: 'yellow' | 'orange' | 'red'
  begin: string
  end: string
  text: string
}

export type Weather = {
  // When the data was fetched, ISO UTC.
  updatedAt: string
  // When the station measured, ISO UTC, when the station answered.
  observedAt?: string
  tempC: number
  condition: Condition
  precipMmH: number
  snowCm?: number
  windKmh: number
  gustKmh?: number
  // Where the wind comes from, degrees (0 north, 90 east).
  windDeg: number
  humidity?: number
  // No GeoSphere source gives current visibility; kept for later.
  visibilityM?: number
  sunrise?: string
  sunset?: string
  // Next 24 hours, hourly.
  forecast: ForecastHour[]
  // Warnings not yet over, most severe first.
  warnings: Warning[]
}

// What readers get: the weather plus whether it is older than 15 minutes.
export type WeatherReading = Weather & { isStale: boolean }

export const REFRESH_MS = 15 * 60_000
export const MAX_AGE_MS = 3 * 3_600_000

// TAWES station 11067 Gallspach, 3.4 km south of Grieskirchen, 426 m.
export const STATION_ID = '11067'
const API = 'https://dataset.api.hub.geosphere.at/v1'
const { lat, lon } = GRIESKIRCHEN

export const URLS = {
  station: `${API}/station/current/tawes-v1-10min?parameters=TL,RR,FF,FFX,DD,RF,SCHNEE&station_ids=${STATION_ID}`,
  nowcast: `${API}/timeseries/forecast/nowcast-v1-15min-1km?parameters=t2m,rr,pt,ff,dd&lat_lon=${lat},${lon}`,
  forecast: `${API}/timeseries/forecast/nwp-v2-1h-1km?parameters=2t,tp,pt,sy,tcc,10u,10v,10fg&lat_lon=${lat},${lon}`,
  warnings: `https://warnungen.zamg.at/wsapp/api/getWarningsForCoords?lon=${lon}&lat=${lat}&lang=en`,
} as const

// ---------- parsing the GeoJSON answers ----------

type Series = { times: number[]; values: Record<string, (number | null)[]> }

// Reads timestamps and parameter arrays from a dataset API answer.
export const parseSeries = (json: unknown): Series | undefined => {
  const doc = json as {
    timestamps?: string[]
    features?: { properties?: { parameters?: Record<string, { data?: (number | null)[] }> } }[]
  }
  const params = doc?.features?.[0]?.properties?.parameters
  if (!Array.isArray(doc?.timestamps) || !params) return undefined
  const values: Record<string, (number | null)[]> = {}
  for (const [name, p] of Object.entries(params)) values[name] = Array.isArray(p?.data) ? p.data : []

  return { times: doc.timestamps.map(t => Date.parse(t)), values }
}

const at = (s: Series | undefined, name: string, i: number): number | undefined => {
  const v = s?.values[name]?.[i]

  return typeof v === 'number' && Number.isFinite(v) ? v : undefined
}

// GeoSphere precipitation type codes (nwp-v2 and nowcast; 255 means none).
const SNOW_PT = new Set([5, 6, 193, 205, 206, 213])
const SLEET_PT = new Set([3, 7, 8, 9, 12, 207])
const RAIN_PT = new Set([1, 11, 201])

export const conditionOfPt = (pt: number | undefined): Condition | undefined => {
  if (pt === undefined) return undefined
  if (SNOW_PT.has(pt)) return 'snow'
  if (SLEET_PT.has(pt)) return 'sleet'
  if (RAIN_PT.has(pt)) return 'rain'
  if (pt === 10) return 'storm'

  return undefined
}

// GeoSphere weather symbol codes (sy) of nwp-v2.
export const conditionOfSymbol = (sy: number | undefined): Condition | undefined => {
  if (sy === undefined) return undefined
  if (sy <= 2) return 'clear'
  if (sy <= 5) return 'cloudy'
  if (sy <= 7) return 'fog'
  if (sy <= 10 || (sy >= 17 && sy <= 19)) return 'rain'
  if (sy <= 13 || (sy >= 20 && sy <= 22)) return 'sleet'
  if (sy <= 16 || (sy >= 23 && sy <= 25)) return 'snow'

  return 'storm'
}

const byTemp = (tempC: number): Condition => (tempC <= 0.5 ? 'snow' : tempC <= 2 ? 'sleet' : 'rain')

const WARN_TYPES: Record<number, WarningType> = {
  1: 'storm',
  2: 'rain',
  3: 'snow',
  4: 'ice',
  5: 'thunderstorm',
  6: 'heat',
  7: 'cold',
}
const COLORS = ['yellow', 'orange', 'red'] as const

// Warnings from getWarningsForCoords, dropping those already over.
export const parseWarnings = (json: unknown, now: number): Warning[] => {
  const list = (json as { properties?: { warnings?: { properties?: Record<string, unknown> }[] } })?.properties?.warnings
  if (!Array.isArray(list)) return []
  const out: Warning[] = []
  for (const item of list) {
    const p = item?.properties
    const raw = p?.rawinfo as { wtype?: number; wlevel?: number; start?: string; end?: string } | undefined
    const type = WARN_TYPES[Number(raw?.wtype ?? p?.warntypid)]
    const level = Number(raw?.wlevel ?? p?.warnstufeid)
    const begin = Number(raw?.start) * 1000
    const end = Number(raw?.end) * 1000
    if (!type || !(level === 1 || level === 2 || level === 3) || !Number.isFinite(begin) || !Number.isFinite(end)) continue
    if (end <= now) continue
    out.push({
      id: Number(p?.warnid),
      type,
      level,
      color: COLORS[level - 1] ?? 'yellow',
      begin: new Date(begin).toISOString(),
      end: new Date(end).toISOString(),
      text: typeof p?.text === 'string' ? p.text.trim() : '',
    })
  }

  return out.sort((a, b) => b.level - a.level || Date.parse(a.begin) - Date.parse(b.begin))
}

// ---------- putting the parts together ----------

export type Raw = { station?: unknown; nowcast?: unknown; forecast?: unknown; warnings?: unknown }

// Index of the first step at or after `now` (the step under way).
const stepAt = (s: Series | undefined, now: number): number => {
  if (!s) return -1
  const i = s.times.findIndex(t => t >= now)

  return i === -1 ? s.times.length - 1 : i
}

const round1 = (n: number): number => Math.round(n * 10) / 10
const kmh = (ms: number): number => round1(ms * 3.6)
// Direction the wind comes from, out of its east (u) and north (v) parts.
const fromDeg = (u: number, v: number): number => Math.round((Math.atan2(-u, -v) * 180) / Math.PI + 360) % 360

// Builds one Weather out of whatever answers came back. Needs a temperature
// from the station, the nowcast or the forecast, else answers undefined.
export const normalise = (raw: Raw, now: number): Weather | undefined => {
  const station = parseSeries(raw.station)
  const nowcast = parseSeries(raw.nowcast)
  const nwp = parseSeries(raw.forecast)
  const n = stepAt(nowcast, now)
  const f = stepAt(nwp, now)

  const tempC = at(station, 'TL', 0) ?? at(nowcast, 't2m', n) ?? at(nwp, '2t', f)
  if (tempC === undefined) return undefined

  const windMs = at(station, 'FF', 0) ?? at(nowcast, 'ff', n)
  const u = at(nwp, '10u', f)
  const v = at(nwp, '10v', f)
  const windKmh = windMs !== undefined ? kmh(windMs) : u !== undefined && v !== undefined ? kmh(Math.hypot(u, v)) : 0
  const windDeg = at(station, 'DD', 0) ?? at(nowcast, 'dd', n) ?? (u !== undefined && v !== undefined ? fromDeg(u, v) : 0)
  const gust = at(station, 'FFX', 0) ?? at(nwp, '10fg', f)
  const humidity = at(station, 'RF', 0)

  // Precipitation now: nowcast per 15 min, station per 10 min.
  const nowcastRr = at(nowcast, 'rr', n)
  const stationRr = at(station, 'RR', 0)
  const precipMmH = round1(nowcastRr !== undefined ? nowcastRr * 4 : stationRr !== undefined ? stationRr * 6 : 0)
  const isWet = (nowcastRr ?? 0) >= 0.05 || (stationRr ?? 0) >= 0.1

  const warnings = parseWarnings(raw.warnings, now)
  const isWarnedStorm = warnings.some(
    w => (w.type === 'storm' || w.type === 'thunderstorm') && Date.parse(w.begin) <= now && now < Date.parse(w.end),
  )
  const symbol = conditionOfSymbol(at(nwp, 'sy', f))
  const cloud = at(nwp, 'tcc', f)

  let condition: Condition
  if (isWarnedStorm || symbol === 'storm' || (gust !== undefined && gust * 3.6 >= 60)) condition = 'storm'
  else if (isWet) condition = conditionOfPt(at(nowcast, 'pt', n)) ?? conditionOfPt(at(nwp, 'pt', f)) ?? byTemp(tempC)
  else if (symbol === 'fog' || ((humidity ?? 0) >= 98 && (windMs ?? 9) < 1)) condition = 'fog'
  else if (symbol === 'clear' || symbol === 'cloudy') condition = symbol
  else if (symbol === undefined && cloud !== undefined) condition = cloud >= 60 ? 'cloudy' : 'clear'
  // No sky data, or the symbol says rain or snow while nothing falls now.
  else condition = 'cloudy'

  const forecast: ForecastHour[] = []
  if (nwp) {
    for (let i = 0; i < nwp.times.length && forecast.length < 24; i++) {
      const t = nwp.times[i] ?? 0
      const temp = at(nwp, '2t', i)
      if (t <= now || temp === undefined) continue
      const fu = at(nwp, '10u', i) ?? 0
      const fv = at(nwp, '10v', i) ?? 0
      const precipMm = round1(at(nwp, 'tp', i) ?? 0)
      const sym = conditionOfSymbol(at(nwp, 'sy', i))
      forecast.push({
        time: new Date(t).toISOString(),
        tempC: round1(temp),
        condition: sym ?? (precipMm > 0 ? byTemp(temp) : 'cloudy'),
        precipMm,
        windKmh: kmh(Math.hypot(fu, fv)),
      })
    }
  }

  const snowCm = at(station, 'SCHNEE', 0)
  const observed = station?.times[0]
  const sun = sunTimes(now)

  return {
    updatedAt: new Date(now).toISOString(),
    observedAt: observed !== undefined && Number.isFinite(observed) ? new Date(observed).toISOString() : undefined,
    tempC: round1(tempC),
    condition,
    precipMmH,
    snowCm,
    windKmh,
    gustKmh: gust !== undefined ? kmh(gust) : undefined,
    windDeg,
    humidity,
    sunrise: sun.sunrise,
    sunset: sun.sunset,
    forecast,
    warnings,
  }
}

// ---------- cache and fetching ----------

// The cache file: the last good weather and when it was last tried.
export type CacheFile = { version: 1; fetchedAt: number; lastAttemptAt: number; weather?: Weather }

// What the loader needs from outside, so tests can pass fakes.
export type WeatherIo = {
  now: () => number
  fetchText: (url: string) => Promise<{ ok: boolean; status: number; text: string }>
  readCache: () => Promise<string | undefined>
  writeCache: (text: string) => Promise<void>
}

export const parseCache = (text: string | undefined): CacheFile | undefined => {
  if (!text) return undefined
  try {
    const c = JSON.parse(text) as CacheFile
    return c && c.version === 1 && typeof c.fetchedAt === 'number' && typeof c.lastAttemptAt === 'number' ? c : undefined
  } catch {
    return undefined
  }
}

const fetchJson = async (io: WeatherIo, url: string): Promise<unknown> => {
  try {
    const res = await io.fetchText(url)
    return res.ok ? JSON.parse(res.text) : undefined
  } catch {
    return undefined
  }
}

// Fetches all four sources at once (4 requests; the API allows 5 per second
// and 240 per hour).
export const fetchRaw = async (io: WeatherIo): Promise<Raw> => {
  const [station, nowcast, forecast, warnings] = await Promise.all([
    fetchJson(io, URLS.station),
    fetchJson(io, URLS.nowcast),
    fetchJson(io, URLS.forecast),
    fetchJson(io, URLS.warnings),
  ])

  return { station, nowcast, forecast, warnings }
}

// Turns a cached Weather into a reading for `now`: drops warnings that ended,
// forecast hours that passed, and puts in today's sun times.
const asReading = (w: Weather, fetchedAt: number, now: number): WeatherReading => {
  const sun = sunTimes(now)

  return {
    ...w,
    sunrise: sun.sunrise,
    sunset: sun.sunset,
    forecast: w.forecast.filter(h => Date.parse(h.time) > now),
    warnings: w.warnings.filter(x => Date.parse(x.end) > now),
    isStale: now - fetchedAt >= REFRESH_MS,
  }
}

// One refresh at a time per module.
let inFlight: Promise<WeatherReading | undefined> | undefined

// The weather now: from the cache when it is under 15 minutes old or was
// tried less than 15 minutes ago, else fetched and cached. Falls back to
// cached data up to 3 hours old; undefined means no weather.
export const getWeather = (io: WeatherIo): Promise<WeatherReading | undefined> => {
  inFlight ??= load(io).finally(() => {
    inFlight = undefined
  })

  return inFlight
}

const load = async (io: WeatherIo): Promise<WeatherReading | undefined> => {
  const cache = parseCache(await io.readCache().catch(() => undefined))
  const now = io.now()
  const fallback = (): WeatherReading | undefined =>
    cache?.weather && now - cache.fetchedAt < MAX_AGE_MS ? asReading(cache.weather, cache.fetchedAt, now) : undefined

  if (cache && now - cache.lastAttemptAt < REFRESH_MS) return fallback()

  const weather = normalise(await fetchRaw(io), now)
  const next: CacheFile = weather
    ? { version: 1, fetchedAt: now, lastAttemptAt: now, weather }
    : { version: 1, fetchedAt: cache?.fetchedAt ?? 0, lastAttemptAt: now, weather: cache?.weather }
  await io.writeCache(JSON.stringify(next, null, 1)).catch(() => undefined)

  return weather ? asReading(weather, now, now) : fallback()
}

// The cache file's path: $HOME/.claude/state/seasons/weather.json.
export const cachePath = (home: string): string => `${home}/.claude/state/seasons/weather.json`

// The real outside world, through the engine. A function declaration, so
// the engine's checker can follow $ into it from register.tsx.
export async function weatherIo($: EngineInterface): Promise<WeatherIo> {
  const path = cachePath((await $.env.get('HOME')) ?? '')

  return {
    now: () => Date.now(),
    fetchText: url => $.http.fetch(url, { timeoutMs: 15_000 }),
    readCache: () => $.fs.read(path),
    writeCache: text => $.fs.write(path, text),
  }
}
