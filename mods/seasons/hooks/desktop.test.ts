import { expect, test } from 'claude-code/testing'

import { sceneAt } from './calendar'
import { desktopScene, wallpaperFile } from './desktop'
import type { WeatherReading } from './weather'

// Wed 9 Dec 2026, 14:00 in Vienna (UTC+1): Advent.
const NOW = Date.UTC(2026, 11, 9, 13, 0)

const snow = { condition: 'snow', tempC: -3, precipMmH: 2, windKmh: 10, windDeg: 280 } as unknown as WeatherReading

test('desktopScene picks what the calendar picks without /seasons next or a pin', () => {
  expect(desktopScene(NOW, undefined, undefined)).toBe(sceneAt(NOW, { skip: 0, pin: '', pinSlot: 0 }))
  // 31 Dec 23:45 in Vienna is the countdown, whatever else is set.
  expect(desktopScene(Date.UTC(2026, 11, 31, 22, 45), snow, undefined)).toBe('countdown')
})

test('desktopScene follows the cached weather and your events', () => {
  expect(desktopScene(NOW, snow, undefined)).toBe(sceneAt(NOW, { skip: 0, pin: '', pinSlot: 0 }, { sky: { condition: 'snow' } }))
  expect(['village', 'market', 'sleigh-ride']).toContain(desktopScene(NOW, snow, undefined))

  const events = JSON.stringify([{ date: '12-09', title: 'Party', scene: 'rooftop-party' }])
  expect(desktopScene(NOW, undefined, events)).toBe('rooftop-party')
  // A broken events file counts as no events.
  expect(desktopScene(NOW, undefined, '{oops')).toBe(desktopScene(NOW, undefined, undefined))
})

test('wallpaperFile finds the NN-<id>.png of a scene among the file names', () => {
  const names = ['01-village.png', '02-living-room.png', '25-fasching-parade.png', 'old-01-village.png']

  expect(wallpaperFile('fasching-parade', names)).toBe('25-fasching-parade.png')
  expect(wallpaperFile('village', names)).toBe('01-village.png')
  expect(wallpaperFile('market', names)).toBe(null)
})
