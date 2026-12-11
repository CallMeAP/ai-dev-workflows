import { expect, test } from 'claude-code/testing'

import { FORECAST, NOWCAST, STATION, WARNINGS } from './weather.fixtures'
import {
  cachePath,
  conditionOfPt,
  conditionOfSymbol,
  getWeather,
  normalise,
  parseCache,
  parseWarnings,
  URLS,
} from './weather'
import type { Raw, Weather, WeatherIo } from './weather'

// The moment the samples were recorded.
const NOW = Date.parse('2026-12-08T12:25Z')
const RAW: Raw = { station: STATION, nowcast: NOWCAST, forecast: FORECAST, warnings: WARNINGS }

// A deep copy with one parameter's data replaced.
const withData = (doc: unknown, name: string, data: (number | null)[]): unknown => {
  const copy = JSON.parse(JSON.stringify(doc)) as {
    features: { properties: { parameters: Record<string, { data: (number | null)[] }> } }[]
  }
  const params = copy.features[0]?.properties.parameters ?? {}
  params[name] = { data }
  return copy
}

const fill = (n: number, v: number | null): (number | null)[] => Array.from({ length: n }, () => v)

test('the recorded answers become one Weather', () => {
  const w = normalise(RAW, NOW)

  expect(w).toMatchObject({
    updatedAt: '2026-12-08T12:25:00.000Z',
    observedAt: '2026-12-08T12:20:00.000Z',
    tempC: -2.6,
    // Nowcast: 0.07 mm in the 15 minutes to 12:30, type 5 (dry snow).
    condition: 'snow',
    precipMmH: 0.3,
    windKmh: 11.9,
    gustKmh: 20.2,
    windDeg: 307,
    humidity: 100,
  })
  // Gallspach reports no snow depth.
  expect(w?.snowCm).toBeUndefined()
  expect(w?.visibilityM).toBeUndefined()
  expect(w?.forecast).toHaveLength(24)
  expect(w?.forecast[0]).toEqual({ time: '2026-12-08T13:00:00.000Z', tempC: -0.1, condition: 'cloudy', precipMm: 0, windKmh: 14.3 })
  // sy 14 (light snow) from 16:00.
  expect(w?.forecast[3]).toMatchObject({ time: '2026-12-08T16:00:00.000Z', condition: 'snow', precipMm: 0.3 })
  expect(w?.warnings).toEqual([
    {
      id: 4880,
      type: 'ice',
      level: 1,
      color: 'yellow',
      begin: '2026-12-08T10:00:00.000Z',
      end: '2026-12-08T21:00:00.000Z',
      text: 'Yellow Black Ice Warning from Tue, 2026-12-08 to Tue, 2026-12-08',
    },
  ])
  expect(w?.sunrise).toStartWith('2026-12-08T06:4')
  expect(w?.sunset).toStartWith('2026-12-08T15:1')
})

test('without the station the nowcast gives temperature and wind', () => {
  const w = normalise({ ...RAW, station: undefined }, NOW)

  expect(w?.tempC).toBe(-0.9)
  expect(w?.windKmh).toBe(12)
  expect(w?.windDeg).toBe(289.4)
  expect(w?.observedAt).toBeUndefined()
})

test('only the forecast is enough; wind comes from its u and v parts', () => {
  const w = normalise({ forecast: FORECAST }, NOW)

  expect(w?.tempC).toBe(-0.1)
  // u 3.8, v -1.2: a wind from the west-north-west.
  expect(w?.windKmh).toBe(14.3)
  expect(w?.windDeg).toBe(288)
})

test('no temperature anywhere means no weather', () => {
  expect(normalise({}, NOW)).toBeUndefined()
  expect(normalise({ warnings: WARNINGS, station: { nonsense: true } }, NOW)).toBeUndefined()
})

test('the precipitation type decides between rain, sleet and snow', () => {
  const nowcast = (pt: number) => withData(NOWCAST, 'pt', fill(12, pt))

  expect(normalise({ ...RAW, nowcast: nowcast(1) }, NOW)?.condition).toBe('rain')
  expect(normalise({ ...RAW, nowcast: nowcast(7) }, NOW)?.condition).toBe('sleet')
  // 255 (none) in the nowcast: the forecast hour's type 0 says nothing either,
  // so the temperature decides.
  expect(normalise({ ...RAW, nowcast: nowcast(255) }, NOW)?.condition).toBe('snow')
  const mild = withData(STATION, 'TL', [5.2])
  expect(normalise({ ...RAW, station: mild, nowcast: nowcast(255) }, NOW)?.condition).toBe('rain')
})

test('nothing falling: the forecast symbol decides, fog included', () => {
  const dry = withData(withData(NOWCAST, 'rr', fill(12, 0)), 'pt', fill(12, 255))
  const raw = { ...RAW, nowcast: dry }

  expect(normalise(raw, NOW)?.condition).toBe('cloudy')
  expect(normalise({ ...raw, forecast: withData(FORECAST, 'sy', fill(55, 6)) }, NOW)?.condition).toBe('fog')
  expect(normalise({ ...raw, forecast: withData(FORECAST, 'sy', fill(55, 1)) }, NOW)?.condition).toBe('clear')
  // A snow symbol while nothing falls shows as cloudy.
  expect(normalise({ ...raw, forecast: withData(FORECAST, 'sy', fill(55, 15)) }, NOW)?.condition).toBe('cloudy')
  // Saturated, calm air without a symbol is fog.
  const calm = withData(STATION, 'FF', [0.4])
  expect(normalise({ station: calm, nowcast: dry }, NOW)?.condition).toBe('fog')
})

test('storm: from gusts, a thunder symbol or an active storm warning', () => {
  expect(normalise({ ...RAW, station: withData(STATION, 'FFX', [18]) }, NOW)?.condition).toBe('storm')
  expect(normalise({ ...RAW, forecast: withData(FORECAST, 'sy', fill(55, 26)) }, NOW)?.condition).toBe('storm')
  const storm = JSON.parse(JSON.stringify(WARNINGS)) as typeof WARNINGS
  const first = storm.properties.warnings[0]
  if (first) first.properties.rawinfo.wtype = 1
  expect(normalise({ ...RAW, warnings: storm }, NOW)?.condition).toBe('storm')
  // A storm warning that starts later does not make a storm now.
  expect(normalise({ ...RAW, warnings: storm }, Date.parse('2026-12-08T09:30Z'))?.condition).not.toBe('storm')
})

test('symbol and type codes map as the GeoSphere tables say', () => {
  expect([1, 2, 3, 5, 6, 7, 8, 11, 14, 17, 20, 23, 26, 32].map(conditionOfSymbol)).toEqual([
    'clear',
    'clear',
    'cloudy',
    'cloudy',
    'fog',
    'fog',
    'rain',
    'sleet',
    'snow',
    'rain',
    'sleet',
    'snow',
    'storm',
    'storm',
  ])
  expect([0, 1, 3, 5, 6, 7, 10, 193, 201, 207, 255].map(conditionOfPt)).toEqual([
    undefined,
    'rain',
    'sleet',
    'snow',
    'snow',
    'sleet',
    'storm',
    'snow',
    'rain',
    'sleet',
    undefined,
  ])
})

test('warnings that are over are dropped, the worst comes first', () => {
  expect(parseWarnings(WARNINGS, Date.parse('2026-12-08T21:00Z'))).toEqual([])
  const two = JSON.parse(JSON.stringify(WARNINGS)) as typeof WARNINGS
  const copy = JSON.parse(JSON.stringify(two.properties.warnings[0])) as (typeof two.properties.warnings)[0]
  copy.properties.warnid = 1
  copy.properties.rawinfo.wlevel = 3
  copy.properties.rawinfo.wtype = 3
  two.properties.warnings.push(copy)
  expect(parseWarnings(two, NOW).map(w => [w.type, w.color])).toEqual([
    ['snow', 'red'],
    ['ice', 'yellow'],
  ])
  expect(parseWarnings({ properties: { warnings: [{ properties: { rawinfo: { wtype: 99 } } }] } }, NOW)).toEqual([])
  expect(parseWarnings('nonsense', NOW)).toEqual([])
})

// ---------- cache and fallback ----------

type Fake = WeatherIo & { calls: string[]; file: string | undefined; clock: number; isOnline: boolean }

const fakeIo = (file?: string): Fake => {
  const answers: Record<string, unknown> = {
    [URLS.station]: STATION,
    [URLS.nowcast]: NOWCAST,
    [URLS.forecast]: FORECAST,
    [URLS.warnings]: WARNINGS,
  }
  const io: Fake = {
    calls: [],
    file,
    clock: NOW,
    isOnline: true,
    now: () => io.clock,
    fetchText: async url => {
      io.calls.push(url)
      if (!io.isOnline) throw new Error('offline')
      return { ok: true, status: 200, text: JSON.stringify(answers[url]) }
    },
    readCache: async () => {
      if (io.file === undefined) throw new Error('missing')
      return io.file
    },
    writeCache: async text => {
      io.file = text
    },
  }
  return io
}

const cached = (fetchedAt: number, lastAttemptAt: number): string =>
  JSON.stringify({ version: 1, fetchedAt, lastAttemptAt, weather: normalise(RAW, fetchedAt) as Weather })

test('the first call fetches the four sources and writes the cache', async () => {
  const io = fakeIo()
  const w = await getWeather(io)

  expect(io.calls.sort()).toEqual(Object.values(URLS).sort())
  expect(w?.condition).toBe('snow')
  expect(w?.isStale).toBe(false)
  expect(parseCache(io.file)).toMatchObject({ version: 1, fetchedAt: NOW, lastAttemptAt: NOW })
})

test('within 15 minutes the cache answers without a fetch', async () => {
  const io = fakeIo(cached(NOW, NOW))
  io.clock = NOW + 14 * 60_000
  const w = await getWeather(io)

  expect(io.calls).toEqual([])
  expect(w?.tempC).toBe(-2.6)
  expect(w?.isStale).toBe(false)
  // Forecast hours that passed are gone.
  expect(w?.forecast[0]?.time).toBe('2026-12-08T13:00:00.000Z')
})

test('after 15 minutes it fetches again', async () => {
  const io = fakeIo(cached(NOW - 15 * 60_000, NOW - 15 * 60_000))
  await getWeather(io)

  expect(io.calls).toHaveLength(4)
})

test('offline: data up to 3 hours old is kept, marked stale', async () => {
  const io = fakeIo(cached(NOW - 2 * 3_600_000, NOW - 2 * 3_600_000))
  io.isOnline = false
  const w = await getWeather(io)

  expect(io.calls).toHaveLength(4)
  expect(w?.isStale).toBe(true)
  expect(w?.tempC).toBe(-2.6)
  // The failed try is written down, the old data kept.
  const file = parseCache(io.file)
  expect(file?.lastAttemptAt).toBe(NOW)
  expect(file?.fetchedAt).toBe(NOW - 2 * 3_600_000)

  // So the next call within 15 minutes does not try again.
  io.calls = []
  io.clock = NOW + 60_000
  expect((await getWeather(io))?.isStale).toBe(true)
  expect(io.calls).toEqual([])
})

test('offline with data over 3 hours old, or none: no weather', async () => {
  const old = fakeIo(cached(NOW - 3 * 3_600_000, NOW - 3 * 3_600_000))
  old.isOnline = false
  expect(await getWeather(old)).toBeUndefined()

  const empty = fakeIo()
  empty.isOnline = false
  expect(await getWeather(empty)).toBeUndefined()
  expect(parseCache(empty.file)).toMatchObject({ fetchedAt: 0, lastAttemptAt: NOW })
})

test('a server error counts as offline', async () => {
  const io = fakeIo()
  io.fetchText = async url => {
    io.calls.push(url)
    return { ok: false, status: 429, text: '' }
  }
  expect(await getWeather(io)).toBeUndefined()
})

test('calls at the same time share one fetch', async () => {
  const io = fakeIo()
  const [a, b] = await Promise.all([getWeather(io), getWeather(io)])

  expect(io.calls).toHaveLength(4)
  expect(a).toBe(b)
})

test('a broken cache file is ignored', async () => {
  expect(parseCache('{not json')).toBeUndefined()
  expect(parseCache(JSON.stringify({ version: 2 }))).toBeUndefined()
  const io = fakeIo('{not json')
  expect((await getWeather(io))?.tempC).toBe(-2.6)
})

test('the cache lives under the state folder', () => {
  expect(cachePath('/home/someone')).toBe('/home/someone/.claude/state/seasons/weather.json')
})
