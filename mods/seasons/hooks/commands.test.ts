import { expect, test } from 'claude-code/testing'

import { galleryText, parsePreview, PREVIEW_WEATHERS, previewReport, seasonRuns, weatherText } from './commands'
import { fxOf } from './fx'
import type { WeatherReading } from './weather'

// Wed 9 Dec 2026, 14:00 in Vienna (UTC+1).
const NOW = Date.UTC(2026, 11, 9, 13, 0)

const READING: WeatherReading = {
  updatedAt: new Date(NOW - 12 * 60_000).toISOString(),
  observedAt: new Date(NOW - 15 * 60_000).toISOString(),
  tempC: -2.6,
  condition: 'snow',
  precipMmH: 1.24,
  windKmh: 14.6,
  gustKmh: 41,
  windDeg: 280,
  forecast: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12].map(h => ({
    time: new Date(NOW + h * 3_600_000).toISOString(),
    tempC: -2 - h / 2,
    condition: h < 4 ? ('snow' as const) : ('cloudy' as const),
    precipMm: 0.4,
    windKmh: 10,
  })),
  warnings: [
    {
      id: 1,
      type: 'snow',
      level: 2,
      color: 'orange',
      begin: new Date(NOW - 3_600_000).toISOString(),
      end: new Date(NOW + 8 * 3_600_000).toISOString(),
      text: 'Snow',
    },
    {
      id: 2,
      type: 'ice',
      level: 1,
      color: 'yellow',
      begin: new Date(NOW + 20 * 3_600_000).toISOString(),
      end: new Date(NOW + 30 * 3_600_000).toISOString(),
      text: 'Ice',
    },
  ],
  isStale: false,
}

test('/seasons weather: now, the age of the data, the warnings and the next hours', () => {
  const text = weatherText(READING, NOW)
  const lines = text.split('\n')

  expect(lines[0]).toBe('Weather in Grieskirchen (GeoSphere Austria, station Gallspach):')
  expect(lines[1]).toBe('Now: ❄ -3°C, snow, 1.2 mm/h, wind 15 km/h from the W, gusts up to 41 km/h.')
  expect(lines[2]).toBe('Data from 12 min ago (fetched 13:48, measured 13:45).')
  // The running warning, then the coming one with its date.
  expect(text).toContain('⚠ Schneewarnung, orange, 13:00 to 22:00.')
  expect(text).toContain('⚠ Glatteiswarnung, yellow, 10 Dec 10:00 to 10 Dec 20:00.')
  // Every 3 hours: 3, 6, 9 and 12 hours ahead.
  expect(text).toContain('Next hours: 17:00 ❄ -3° · 20:00 ☁ -5° · 23:00 ☁ -6° · 02:00 ☁ -8°')
})

test('/seasons weather: no warnings, old data, and no data at all', () => {
  const quiet = weatherText({ ...READING, warnings: [], isStale: true, updatedAt: new Date(NOW - 75 * 60_000).toISOString() }, NOW)

  expect(quiet).toContain('Warnings: none.')
  expect(quiet).toContain('Data from 1 h 15 min ago (fetched 12:45, measured 13:45). GeoSphere did not answer just now, so this is the last good reading.')

  const fresh = weatherText({ ...READING, observedAt: undefined, updatedAt: new Date(NOW - 20_000).toISOString(), gustKmh: undefined, windKmh: 0.4 }, NOW)
  expect(fresh).toContain('Data from just now (fetched 13:59).')
  expect(fresh).toContain(', calm.')

  expect(weatherText(undefined, NOW)).toBe(
    'No weather data for Grieskirchen: GeoSphere Austria did not answer and there is no reading from the last 3 hours. The scenes keep their own weather.',
  )
})

test('/seasons preview: scene and weather are checked, with help for mistakes', () => {
  expect(parsePreview('village snow', id => id === 'village')).toEqual({ scene: 'village', weather: 'snow' })
  expect(parsePreview('  Village   STORM ', id => id === 'village')).toEqual({ scene: 'village', weather: 'storm' })

  const usage = 'Usage: /seasons preview <scene> <weather>, weather one of clear, cloudy, rain, sleet, snow, storm, fog, frost, heat.'
  expect(parsePreview('', () => true)).toEqual({ error: usage })
  expect(parsePreview('village', () => true)).toEqual({ error: usage })
  expect(parsePreview('nope snow', () => false)).toEqual({ error: `No scene "nope". ${usage}` })
  expect(parsePreview('village hail', () => true)).toEqual({ error: `No weather "hail". ${usage}` })
})

test('each preview weather gives the effects it names', () => {
  expect(Object.keys(PREVIEW_WEATHERS)).toEqual(['clear', 'cloudy', 'rain', 'sleet', 'snow', 'storm', 'fog', 'frost', 'heat'])

  const fx = (weather: string) => fxOf('golden-forest', PREVIEW_WEATHERS[weather])
  expect(fx('snow').snow).toBeGreaterThan(0)
  expect(fx('snow').frost).toBeGreaterThan(0)
  expect(fx('rain').rain).toBeGreaterThan(0)
  expect(fx('storm').rain).toBeGreaterThanOrEqual(0.75)
  expect(fx('storm').gust).toBeGreaterThan(0)
  expect(fx('fog').fog).toBe(true)
  expect(fx('frost').frost).toBeGreaterThan(0)
  expect(fx('frost').snow).toBe(0)
  expect(fx('heat').heat).toBe(true)
  expect(fx('clear')).toMatchObject({ snow: 0, rain: 0, frost: 0, heat: false, fog: false })
})

test('a preview report shows the forced weather on the card and in the status line', () => {
  const r = previewReport('storm', NOW)

  expect(r?.tempC).toBe(PREVIEW_WEATHERS.storm?.tempC)
  expect(r?.condition).toBe('storm')
  expect(r?.forecast.map(f => f.hour)).toEqual([17, 20, 23, 2])
  expect(r?.forecast.every(f => f.condition === 'storm')).toBe(true)
  // A storm and a heat wave bring their warning for the preview's half hour.
  expect(r?.warnings).toEqual([{ type: 'storm', level: 2, begin: NOW, end: NOW + 30 * 60_000 }])
  expect(previewReport('heat', NOW)?.warnings[0]?.type).toBe('heat')
  expect(previewReport('snow', NOW)?.warnings).toEqual([])
  expect(previewReport('hail', NOW)).toBeNull()
})

test('the seasons of 2026 and their dates in Vienna', () => {
  const runs = seasonRuns(2026)
  const of = (season: string) => runs.find(r => r.season === season)?.dates

  expect(runs.map(r => r.season)).toEqual([
    'silvester',
    'drei-koenige',
    'winter',
    'fasching',
    'spring',
    'easter',
    'birthday',
    'late-spring',
    'summer',
    'early-autumn',
    'rainy-autumn',
    'halloween',
    'advent',
  ])
  expect(of('silvester')).toBe('1 Jan, 31 Dec')
  expect(of('drei-koenige')).toBe('2 – 6 Jan')
  expect(of('winter')).toBe('7 Jan – 11 Feb, 18 – 28 Feb')
  expect(of('fasching')).toBe('12 – 17 Feb')
  // Easter Sunday 2026 is 5 April, the birthday.
  expect(of('easter')).toBe('29 Mar – 4 Apr, 6 Apr')
  expect(of('birthday')).toBe('5 Apr')
  expect(of('rainy-autumn')).toBe('16 – 23 Oct, 1 – 28 Nov')
  expect(of('advent')).toBe('29 Nov – 30 Dec')
})

test('/seasons gallery lists every scene of the year with its dates, the fixed moments and the contact sheet', () => {
  const sheet = '/home/test/Pictures/wallpapers/seasonal/contact-sheet.jpg'
  const text = galleryText(2026, sheet, true)

  expect(text.split('\n')[0]).toBe('Scenes of 2026 by season (dates in Vienna), each for 30 minutes in turn:')
  expect(text).toContain('Advent, 29 Nov – 30 Dec:\n  village: Snowy village\n  living-room: Cozy living room')
  expect(text).toContain('Birthday, 5 Apr:\n  birthday-cake: Birthday cake')
  expect(text).toContain('Fixed moments: fireworks 1 Jan 00:00–00:30')
  expect(text).toContain('perseids nights of 10–13 Aug 22:00–04:00')
  expect(text).toContain(`Contact sheet of all wallpapers: ${sheet}\nOpen it with: xdg-open '${sheet}'`)
  expect(text).toContain('Turn it off with: systemctl --user disable --now seasons-wallpaper.timer')
  expect(galleryText(2026, sheet, false)).toContain(`Contact sheet of all wallpapers: ${sheet} (not there yet; the wallpaper script makes it).`)

  // All 47 scenes are listed; the village twice (Advent and Drei Könige).
  const listed = text.split('\n').filter(line => /^ {2}[a-z-]+: /.test(line))
  expect(new Set(listed.map(line => line.trim().split(':')[0])).size).toBe(47)
})
