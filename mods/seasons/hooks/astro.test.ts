import { expect, test } from 'claude-code/testing'

import { isDaylight, moonPhase, sunTimes } from './astro'

const minutesOff = (iso: string | undefined, expected: string): number =>
  Math.abs(Date.parse(iso ?? '') - Date.parse(expected)) / 60_000

// Reference times from timeanddate.com for Grieskirchen (local times there,
// written here in UTC).
test('sun times match the published ones within 2 minutes', () => {
  const dec8 = sunTimes(Date.UTC(2026, 11, 8, 9))
  // 07:42 and 16:10 CET.
  expect(minutesOff(dec8.sunrise, '2026-12-08T06:42Z')).toBeLessThanOrEqual(2)
  expect(minutesOff(dec8.sunset, '2026-12-08T15:10Z')).toBeLessThanOrEqual(2)

  const dec21 = sunTimes(Date.UTC(2026, 11, 21, 20))
  // 07:52 and 16:12 CET.
  expect(minutesOff(dec21.sunrise, '2026-12-21T06:52Z')).toBeLessThanOrEqual(2)
  expect(minutesOff(dec21.sunset, '2026-12-21T15:12Z')).toBeLessThanOrEqual(2)

  const jun21 = sunTimes(Date.UTC(2027, 5, 21, 0, 30))
  // 05:03 and 21:08 CEST.
  expect(minutesOff(jun21.sunrise, '2027-06-21T03:03Z')).toBeLessThanOrEqual(2)
  expect(minutesOff(jun21.sunset, '2027-06-21T19:08Z')).toBeLessThanOrEqual(2)
})

test('dawn comes before sunrise and dusk after sunset', () => {
  const t = sunTimes(Date.UTC(2026, 11, 8, 9))
  expect(Date.parse(t.dawn ?? '')).toBeLessThan(Date.parse(t.sunrise ?? ''))
  expect(Date.parse(t.dusk ?? '')).toBeGreaterThan(Date.parse(t.sunset ?? ''))
  // Civil twilight in Upper Austria in December is about 35 to 40 minutes.
  expect(minutesOff(t.dawn, t.sunrise ?? '')).toBeGreaterThan(30)
  expect(minutesOff(t.dawn, t.sunrise ?? '')).toBeLessThan(45)
})

test('no sunset in the polar summer', () => {
  const t = sunTimes(Date.UTC(2027, 5, 21, 12), 78.2, 15.6)
  expect(t.sunrise).toBeUndefined()
  expect(t.sunset).toBeUndefined()
})

test('daylight is between sunrise and sunset', () => {
  expect(isDaylight(Date.UTC(2026, 11, 8, 11))).toBe(true)
  expect(isDaylight(Date.UTC(2026, 11, 8, 6, 30))).toBe(false)
  expect(isDaylight(Date.UTC(2026, 11, 8, 15, 20))).toBe(false)
})

// Phases from timeanddate.com (Vienna): new moon 9 Dec 2026 01:51 CET,
// full moon 24 Dec 2026 02:28 CET, full moon 24 Nov 2026 15:53 CET.
test('moon phase matches the published new and full moons', () => {
  const near = (phase: number, target: number): number => {
    const d = Math.abs(phase - target)
    return Math.min(d, 1 - d)
  }
  // 0.004 of a cycle is under 3 hours.
  const newMoon = moonPhase(Date.UTC(2026, 11, 9, 0, 51))
  expect(near(newMoon.phase, 0)).toBeLessThan(0.004)
  expect(newMoon.name).toBe('new')
  expect(newMoon.illumination).toBeLessThan(0.01)

  const full = moonPhase(Date.UTC(2026, 11, 24, 1, 28))
  expect(near(full.phase, 0.5)).toBeLessThan(0.004)
  expect(full.name).toBe('full')
  expect(full.illumination).toBeGreaterThan(0.99)

  expect(near(moonPhase(Date.UTC(2026, 10, 24, 14, 53)).phase, 0.5)).toBeLessThan(0.004)
})

test('moon phase names follow the cycle', () => {
  // A week after the 9 Dec new moon: first quarter; a week after full: last quarter.
  expect(moonPhase(Date.UTC(2026, 11, 16, 12)).name).toBe('first-quarter')
  expect(moonPhase(Date.UTC(2026, 11, 12, 12)).name).toBe('waxing-crescent')
  expect(moonPhase(Date.UTC(2026, 11, 20, 12)).name).toBe('waxing-gibbous')
  expect(moonPhase(Date.UTC(2026, 11, 31, 12)).name).toBe('last-quarter')
})
