import { expect, test } from 'claude-code/testing'

import { freeDayScenes, isHoliday, sceneAt } from './schedule'
import type { LocalTime } from './scenes/types'

const t = (year: number, month: number, day: number, hour: number, minute = 0): LocalTime => ({ year, month, day, hour, minute })

// Mon 7 Dec 2026, Tue 8, Wed 9, Thu 10 Dec 2026.
test('schedule: a December Thursday, slot by slot', () => {
  const at = (hour: number, minute = 0) => sceneAt(t(2026, 12, 10, hour, minute))
  expect(at(6, 29)).toBe('lehrerzimmer-nacht')
  expect(at(6, 30)).toBe('schulweg')
  expect(at(7, 44)).toBe('schulweg')
  expect(at(7, 45)).toBe('klassenzimmer')
  expect(at(8, 40)).toBe('tanzpause')
  expect(at(9, 35)).toBe('pausenhof')
  expect(at(9, 55)).toBe('klassenzimmer')
  expect(at(10, 50)).toBe('turnsaal')
  expect(at(11, 45)).toBe('gesunde-jause')
  expect(at(12, 0)).toBe('klassenzimmer')
  expect(at(13, 0)).toBe('turnsaal')
  expect(at(15, 0)).toBe('schulweg')
  expect(at(16, 59)).toBe('schulweg')
  expect(at(17, 0)).toBe('lehrerzimmer-nacht')
  expect(at(23, 59)).toBe('lehrerzimmer-nacht')
})

test('schedule: Tuesday swims, Wednesday in Jan to Mar goes skiing', () => {
  expect(sceneAt(t(2026, 12, 8, 11))).toBe('schwimmen')
  expect(sceneAt(t(2026, 12, 9, 11))).toBe('turnsaal')
  // Wed 10 Feb 2027.
  expect(sceneAt(t(2027, 2, 10, 11))).toBe('wintersportwoche')
  // Tue 9 Feb 2027.
  expect(sceneAt(t(2027, 2, 9, 11))).toBe('schwimmen')
})

test('schedule: bewegtes Lernen in Apr to Jun and Sep to Oct, tanzpause else', () => {
  // Thu 15 Apr 2027, Thu 14 Oct 2027, Thu 11 Mar 2027, Thu 11 Nov 2027.
  expect(sceneAt(t(2027, 4, 15, 9))).toBe('bewegtes-lernen')
  expect(sceneAt(t(2027, 10, 14, 9))).toBe('bewegtes-lernen')
  expect(sceneAt(t(2027, 3, 11, 9))).toBe('tanzpause')
  expect(sceneAt(t(2027, 11, 11, 9))).toBe('tanzpause')
})

test('schedule: afternoons, sportfest in June, wandertag in May, Sep and Oct', () => {
  // Thu 17 Jun, Thu 20 May, Thu 16 Sep, Thu 14 Oct, Thu 11 Mar 2027.
  expect(sceneAt(t(2027, 6, 17, 14))).toBe('sportfest')
  expect(sceneAt(t(2027, 5, 20, 14))).toBe('wandertag')
  expect(sceneAt(t(2027, 9, 16, 14))).toBe('wandertag')
  expect(sceneAt(t(2027, 10, 14, 14))).toBe('wandertag')
  expect(sceneAt(t(2027, 3, 11, 14))).toBe('turnsaal')
})

test('schedule: weekends rotate every 30 minutes, night from 18:00', () => {
  // Sat 12 Dec 2026: wintersportwoche takes part in December.
  const sat = (hour: number, minute = 0) => sceneAt(t(2026, 12, 12, hour, minute))
  expect(freeDayScenes(t(2026, 12, 12, 10))).toEqual(['sportfest', 'wandertag', 'schwimmen', 'wintersportwoche', 'pausenhof'])
  const seen = new Set(Array.from({ length: 10 }, (_, i) => sat(8 + Math.floor(i / 2), (i % 2) * 30)))
  expect(seen.size).toBe(5)
  expect(sat(10, 0)).toBe(sat(10, 29))
  expect(sat(10, 0)).not.toBe(sat(10, 30))
  expect(sat(17, 59)).not.toBe('lehrerzimmer-nacht')
  expect(sat(18, 0)).toBe('lehrerzimmer-nacht')
  expect(sat(6, 0)).toBe('lehrerzimmer-nacht')
  // Sun 16 May 2027: no wintersportwoche.
  expect(freeDayScenes(t(2027, 5, 16, 10))).not.toContain('wintersportwoche')
  for (let m = 6 * 60 + 30; m < 18 * 60; m += 30) {
    expect(sceneAt(t(2027, 5, 16, Math.floor(m / 60), m % 60))).not.toBe('wintersportwoche')
  }
})

test('schedule: holidays 24.12. to 6.1., July and August are free days', () => {
  expect(isHoliday(t(2026, 12, 23, 10))).toBe(false)
  expect(isHoliday(t(2026, 12, 24, 10))).toBe(true)
  expect(isHoliday(t(2027, 1, 6, 10))).toBe(true)
  expect(isHoliday(t(2027, 1, 7, 10))).toBe(false)
  expect(isHoliday(t(2027, 7, 14, 10))).toBe(true)
  // Thu 24 Dec 2026, 10:00: not a school-day slot.
  expect(sceneAt(t(2026, 12, 24, 10))).toBe(freeDayScenes(t(2026, 12, 24, 10))[20 % 5])
  // Wed 14 Jul 2027 at 11:00 is no swimming lesson but a rotation slot.
  expect(freeDayScenes(t(2027, 7, 14, 11))).toContain(sceneAt(t(2027, 7, 14, 11)))
})

test('schedule: the Verleihung is never scheduled', () => {
  for (let day = 1; day <= 28; day += 1) {
    for (let hour = 0; hour < 24; hour += 1) {
      expect(sceneAt(t(2027, 2, day, hour, 15))).not.toBe('verleihung')
    }
  }
})
