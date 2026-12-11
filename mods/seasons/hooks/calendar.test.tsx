import { expect, test } from 'claude-code/testing'

import { easterDay, firstAdventDay, forcedAt, sceneAt, scenesOf, seasonOf, skipToNext, viennaTime } from './calendar'

// A moment given in Vienna winter time (UTC+1), as milliseconds.
const vienna = (year: number, month: number, day: number, hour = 12, minute = 0): number =>
  Date.UTC(year, month - 1, day, hour - 1, minute)

const NONE = { skip: 0, pin: '', pinSlot: 0 }
const ADVENT = ['village', 'living-room', 'workshop', 'market', 'sleigh-ride', 'sleigh-hangar']

test('Vienna time follows winter and summer time', () => {
  expect(viennaTime(Date.UTC(2026, 11, 31, 22, 45))).toEqual({ year: 2026, month: 12, day: 31, hour: 23, minute: 45 })
  expect(viennaTime(Date.UTC(2026, 6, 1, 10, 0))).toEqual({ year: 2026, month: 7, day: 1, hour: 12, minute: 0 })
  // Last Sunday of March 2027 is the 28th: 01:00 UTC is 03:00 summer time.
  expect(viennaTime(Date.UTC(2027, 2, 28, 0, 59)).hour).toBe(1)
  expect(viennaTime(Date.UTC(2027, 2, 28, 1, 0)).hour).toBe(3)
})

test('the season changes on the right days', () => {
  const at = (year: number, month: number, day: number, hour = 12, minute = 0) => seasonOf(viennaTime(vienna(year, month, day, hour, minute)))

  expect(at(2026, 11, 30)).toBe('advent')
  expect(at(2026, 12, 1)).toBe('advent')
  expect(at(2026, 12, 30, 23, 59)).toBe('advent')
  expect(at(2026, 12, 31, 0, 0)).toBe('silvester')
  expect(at(2027, 1, 1, 23, 59)).toBe('silvester')
  expect(at(2027, 1, 2, 0, 0)).toBe('drei-koenige')
  expect(at(2027, 1, 6, 23, 59)).toBe('drei-koenige')
  expect(at(2027, 1, 7, 0, 0)).toBe('winter')
  expect(at(2027, 2, 28, 23, 59)).toBe('winter')
  // 2028: Fasching runs to Faschingsdienstag, 29 Feb.
  expect(at(2028, 2, 29)).toBe('fasching')
  expect(at(2027, 3, 1, 0, 0)).toBe('spring')
  expect(at(2027, 7, 15)).toBe('summer')
})

test('each season has its scenes, in a fixed order', () => {
  expect(scenesOf('advent').map(s => s.id)).toEqual(ADVENT)
  expect(scenesOf('silvester').map(s => s.id)).toEqual(['fireworks', 'silvester-dinner', 'countdown', 'rooftop-party', 'neujahr-morning'])
  expect(scenesOf('drei-koenige').map(s => s.id)).toEqual(['village', 'drei-koenige'])
  expect(scenesOf('winter').map(s => s.id)).toEqual(['skiing', 'ice-skating', 'sledding', 'cozy-hut'])
})

test('the scenes take turns every 30 minutes, from the first at midnight', () => {
  const shown = Array.from({ length: 8 }, (_, i) => sceneAt(vienna(2026, 12, 10, Math.floor(i / 2), (i % 2) * 30), NONE))

  expect(shown).toEqual([...ADVENT, ...ADVENT.slice(0, 2)])
  // Mid-slot is the same scene as its start.
  expect(sceneAt(vienna(2026, 12, 10, 0, 29), NONE)).toBe('village')
})

test('the countdown holds the last half hour of the year, the fireworks the first of the new one', () => {
  expect(forcedAt(viennaTime(vienna(2026, 12, 31, 23, 29)))).toBeNull()
  expect(sceneAt(vienna(2026, 12, 31, 23, 30), NONE)).toBe('countdown')
  expect(sceneAt(vienna(2026, 12, 31, 23, 59), NONE)).toBe('countdown')
  expect(sceneAt(vienna(2027, 1, 1, 0, 0), NONE)).toBe('fireworks')
  expect(sceneAt(vienna(2027, 1, 1, 0, 29), NONE)).toBe('fireworks')
  expect(forcedAt(viennaTime(vienna(2027, 1, 1, 0, 30)))).toBeNull()
  // /seasons next does not move a forced scene.
  expect(sceneAt(vienna(2027, 1, 1, 0, 10), { ...NONE, skip: 2 })).toBe('fireworks')
})

test('a pinned scene holds until the half hour ends, even over a forced one', () => {
  const ms = vienna(2026, 12, 31, 23, 40)
  const slot = Math.floor(ms / 1_800_000)

  expect(sceneAt(ms, { skip: 0, pin: 'workshop', pinSlot: slot })).toBe('workshop')
  expect(sceneAt(vienna(2027, 1, 1, 0, 0), { skip: 0, pin: 'workshop', pinSlot: slot })).toBe('fireworks')
  // An unknown pin is ignored.
  expect(sceneAt(ms, { skip: 0, pin: 'nope', pinSlot: slot })).toBe('countdown')
})

test('next moves to the following scene of the season, wrapping round', () => {
  for (let hour = 0; hour < 24; hour += 5) {
    const ms = vienna(2026, 12, 10, hour, 0)
    let current = sceneAt(ms, NONE)

    for (let n = 1; n <= ADVENT.length; n += 1) {
      const skip = skipToNext(ms, current)
      const after = sceneAt(ms, { ...NONE, skip })

      expect(ADVENT.indexOf(after)).toBe((ADVENT.indexOf(current) + 1) % ADVENT.length)
      current = after
    }
  }
  // From a pinned scene of another season, next starts the season over.
  expect(sceneAt(vienna(2026, 12, 10), { ...NONE, skip: skipToNext(vienna(2026, 12, 10), 'skiing') })).toBe('village')
})

test('/seasons next, list and a scene id pick what the band shows', async ($, on) => {
  let now = vienna(2026, 12, 14, 12, 0)

  on('clock.now', () => ({ value: now }))
  on('clock.every', () => ({ value: undefined }))
  on('ui.toast', () => ({ value: undefined }))
  on('ui.log', () => ({ value: undefined }))
  on('session.usage', () => ({ value: { startedAt: 0, context: { window: 200_000, percent: 10 }, rateLimits: [] } }))
  on('theme.set', () => ({ value: { isDrawn: false, reason: 'a test draws no theme' } }))
  on('theme.clear', () => ({ value: { isDrawn: false, reason: 'a test draws no theme' } }))

  const christmas = async (args: string) =>
    (await $.command.run({ command: 'seasons', args } as Parameters<typeof $.command.run>[0])).text ?? ''
  const marked = async () => ((await christmas('list')).match(/▸ ([a-z-]+)/) ?? [])[1]

  // Midday: the 24th half hour, the village's turn.
  await christmas('on')
  expect(await marked()).toBe('village')
  expect(await christmas('list')).toContain('advent')
  for (const id of ADVENT) {
    expect(await christmas('list')).toContain(id)
  }

  expect(await christmas('next')).toBe('Now showing Cozy living room.')
  expect(await marked()).toBe('living-room')

  expect(await christmas('market')).toMatch(/Christmas market until the next half hour/)
  expect(await marked()).toBe('market')

  // An hour and a half on, the pin is over and the rotation, still one ahead, goes on.
  now += 90 * 60_000
  expect(await marked()).toBe('sleigh-ride')

  // Not a scene: help, and nothing changes.
  expect(await christmas('nope')).toMatch(/No scene "nope"/)
  expect(await marked()).toBe('sleigh-ride')
})

test('the edge dates of each season show the right scene', () => {
  const at = (ms: number) => sceneAt(ms, NONE)

  // Last half hour of 30 Dec: the 48th slot, advent's sixth scene.
  expect(at(vienna(2026, 12, 30, 23, 59))).toBe('sleigh-hangar')
  expect(at(vienna(2026, 12, 31, 23, 45))).toBe('countdown')
  // After the fireworks, the Silvester rotation goes on at its second half hour.
  expect(at(vienna(2027, 1, 1, 0, 30))).toBe('silvester-dinner')
  expect(at(vienna(2027, 1, 2, 12, 0))).toBe('village')
  expect(at(vienna(2027, 1, 2, 12, 30))).toBe('drei-koenige')
  expect(at(vienna(2027, 1, 6, 23, 59))).toBe('drei-koenige')
  expect(at(vienna(2027, 1, 7, 0, 0))).toBe('skiing')
  expect(at(vienna(2027, 2, 28, 12, 0))).toBe('skiing')
  // 29 Feb 2028 is Faschingsdienstag: the 48th slot, Fasching's second scene.
  expect(at(vienna(2028, 2, 29, 23, 59))).toBe('fasching-krapfen')
  expect(at(vienna(2027, 3, 1, 0, 0))).toBe('windy-spring')
  // July is summer time (UTC+2): 10:30 UTC is 12:30 in Vienna.
  expect(at(Date.UTC(2027, 6, 15, 10, 0))).toBe('lake-swim')
  expect(at(Date.UTC(2027, 6, 15, 10, 30))).toBe('heuriger')
})

test('/seasons list, next and a scene id follow the season of the day', async ($, on) => {
  let now = vienna(2027, 1, 1, 0, 30)

  on('clock.now', () => ({ value: now }))
  on('clock.every', () => ({ value: undefined }))
  on('ui.toast', () => ({ value: undefined }))
  on('ui.log', () => ({ value: undefined }))
  on('session.usage', () => ({ value: { startedAt: 0, context: { window: 200_000, percent: 10 }, rateLimits: [] } }))
  on('theme.set', () => ({ value: { isDrawn: false, reason: 'a test draws no theme' } }))
  on('theme.clear', () => ({ value: { isDrawn: false, reason: 'a test draws no theme' } }))

  const christmas = async (args: string) =>
    (await $.command.run({ command: 'seasons', args } as Parameters<typeof $.command.run>[0])).text ?? ''
  const marked = async () => ((await christmas('list')).match(/▸ ([a-z-]+)/) ?? [])[1]

  await christmas('on')
  expect(await christmas('list')).toContain('(silvester)')
  expect(await marked()).toBe('silvester-dinner')
  expect(await christmas('next')).toBe('Now showing Countdown on the town square.')

  // The Three Kings: the village and the kings take turns; the step from
  // next above still holds.
  now = vienna(2027, 1, 4, 12, 0)
  expect(await christmas('list')).toContain('(drei-koenige)')
  expect(await marked()).toBe('drei-koenige')
  expect(await christmas('next')).toBe('Now showing Snowy village.')
  expect(await christmas('next')).toBe('Now showing Heilige Drei Könige.')

  // Calm winter: a scene of another season can still be picked by its id.
  // The three next presses above move the winter rotation on by three.
  now = vienna(2027, 2, 10, 12, 0)
  expect(await christmas('list')).toContain('(winter)')
  expect(await marked()).toBe('cozy-hut')
  expect(await christmas('next')).toBe('Now showing Skiing.')
  expect(await christmas('market')).toMatch(/Christmas market until the next half hour/)
  expect(await marked()).toBeUndefined()
  expect(await christmas('next')).toBe('Now showing Skiing.')
})

// A moment given in Vienna local time, winter or summer time alike, as milliseconds.
const local = (year: number, month: number, day: number, hour: number, minute: number): number => {
  for (const offset of [1, 2]) {
    const ms = Date.UTC(year, month - 1, day, hour - offset, minute)

    if (viennaTime(ms).hour === hour && viennaTime(ms).day === day) {
      return ms
    }
  }
  throw new Error('no such local time')
}

const HALLOWEEN = ['pumpkin-patch', 'haunted-house', 'trick-or-treat', 'witch-moon']
const BIRTHDAY = ['birthday-cake', 'birthday-party', 'birthday-presents', 'birthday-banner']

test('Halloween and the birthday have their scenes, in a fixed order', () => {
  expect(scenesOf('halloween').map(s => s.id)).toEqual(HALLOWEEN)
  expect(scenesOf('birthday').map(s => s.id)).toEqual(BIRTHDAY)
})

test('Halloween runs from 24 to 31 October, trick-or-treat on the evening of the 31st', () => {
  const at = (month: number, day: number, hour: number, minute: number) => sceneAt(local(2026, month, day, hour, minute), NONE)
  const season = (month: number, day: number, hour: number, minute: number) => seasonOf(viennaTime(local(2026, month, day, hour, minute)))

  // 23 Oct 23:59: still rainy autumn, its 48th half hour.
  expect(season(10, 23, 23, 59)).toBe('rainy-autumn')
  expect(at(10, 23, 23, 59)).toBe('foggy-forest')
  expect(season(10, 24, 0, 0)).toBe('halloween')
  expect(at(10, 24, 0, 0)).toBe('pumpkin-patch')
  expect(at(10, 24, 0, 30)).toBe('haunted-house')
  // 31 Oct (winter time again): the rotation until 18:00, then trick-or-treat until 22:00.
  // 31 Oct 2026 is a Saturday: 17:30 is a weekend moment, the leisure scene.
  expect(at(10, 31, 17, 59)).toBe('pumpkin-patch')
  expect(at(10, 31, 18, 0)).toBe('trick-or-treat')
  expect(at(10, 31, 18, 30)).toBe('trick-or-treat')
  expect(at(10, 31, 21, 59)).toBe('trick-or-treat')
  expect(forcedAt(viennaTime(local(2026, 10, 31, 22, 0)))).toBeNull()
  expect(at(10, 31, 22, 0)).toBe('pumpkin-patch')
  // /seasons next does not move it; other Halloween days are not forced.
  expect(sceneAt(local(2026, 10, 31, 19, 0), { ...NONE, skip: 1 })).toBe('trick-or-treat')
  expect(forcedAt(viennaTime(local(2026, 10, 30, 19, 0)))).toBeNull()
  expect(season(11, 1, 0, 0)).toBe('rainy-autumn')
  expect(at(11, 1, 0, 0)).toBe('rainy-october')
})

test('the birthday fills 5 April, the whole day', () => {
  const at = (hour: number, minute: number, day = 5) => sceneAt(local(2027, 4, day, hour, minute), NONE)

  expect(seasonOf(viennaTime(local(2027, 4, 4, 23, 59)))).toBe('spring')
  expect(at(23, 59, 4)).toBe('crocus-park')
  expect(at(0, 0)).toBe('birthday-cake')
  expect(at(0, 30)).toBe('birthday-party')
  expect(at(1, 0)).toBe('birthday-presents')
  expect(at(1, 30)).toBe('birthday-banner')
  expect(at(23, 59)).toBe('birthday-banner')
  expect(seasonOf(viennaTime(local(2027, 4, 6, 0, 0)))).toBe('spring')
  expect(at(0, 0, 6)).toBe('windy-spring')
})

test('5 April is the birthday in every year and at every hour, before any other season', () => {
  for (const year of [2026, 2027, 2028, 2030, 2031]) {
    for (let hour = 0; hour < 24; hour += 1) {
      expect(seasonOf({ year, month: 4, day: 5, hour, minute: 15 })).toBe('birthday')
      expect(forcedAt({ year, month: 4, day: 5, hour, minute: 15 })).toBeNull()
      expect(BIRTHDAY).toContain(sceneAt(local(year, 4, 5, hour, 15), NONE))
    }
  }
})

test('next goes round the Halloween and birthday scenes', () => {
  for (const [ms, list] of [[local(2026, 10, 27, 12, 0), HALLOWEEN], [local(2027, 4, 5, 12, 0), BIRTHDAY]] as const) {
    let current = sceneAt(ms, NONE)

    for (let n = 1; n <= list.length; n += 1) {
      const after = sceneAt(ms, { ...NONE, skip: skipToNext(ms, current) })

      expect(list.indexOf(after)).toBe((list.indexOf(current) + 1) % list.length)
      current = after
    }
  }
})

test('/seasons list, next and a scene id work on Halloween and on the birthday', async ($, on) => {
  let now = local(2026, 10, 27, 12, 0)

  on('clock.now', () => ({ value: now }))
  on('clock.every', () => ({ value: undefined }))
  on('ui.toast', () => ({ value: undefined }))
  on('ui.log', () => ({ value: undefined }))
  on('session.usage', () => ({ value: { startedAt: 0, context: { window: 200_000, percent: 10 }, rateLimits: [] } }))
  on('theme.set', () => ({ value: { isDrawn: false, reason: 'a test draws no theme' } }))
  on('theme.clear', () => ({ value: { isDrawn: false, reason: 'a test draws no theme' } }))

  const christmas = async (args: string) =>
    (await $.command.run({ command: 'seasons', args } as Parameters<typeof $.command.run>[0])).text ?? ''
  const marked = async () => ((await christmas('list')).match(/▸ ([a-z-]+)/) ?? [])[1]

  await christmas('on')
  expect(await christmas('list')).toContain('(halloween)')
  expect(await marked()).toBe('pumpkin-patch')
  expect(await christmas('next')).toBe('Now showing Haunted house.')

  // Halloween evening: trick-or-treat holds; next shows the following scene
  // until the half hour ends, and so does a pin.
  now = local(2026, 10, 31, 19, 0)
  expect(await marked()).toBe('trick-or-treat')
  expect(await christmas('next')).toBe('Now showing Witch over the moon.')
  expect(await christmas('witch-moon')).toMatch(/Witch over the moon until the next half hour/)
  expect(await marked()).toBe('witch-moon')

  // The birthday: the step from next above still holds.
  now = local(2027, 4, 5, 12, 0)
  expect(await christmas('list')).toContain('(birthday)')
  for (const id of BIRTHDAY) {
    expect(await christmas('list')).toContain(id)
  }
  expect(await marked()).toBe('birthday-party')
  expect(await christmas('next')).toBe('Now showing Birthday presents.')
  expect(await christmas('birthday-banner')).toMatch(/Happy Birthday banner until the next half hour/)
  expect(await marked()).toBe('birthday-banner')
})

// The whole year: Fasching, spring, Easter, late spring, summer, early and rainy autumn.

const FASCHING = ['fasching-parade', 'fasching-krapfen']
const SPRING = ['windy-spring', 'april-showers', 'crocus-park']
const EASTER = ['easter-egg-hunt', 'palmbuschen', 'osterfeuer']
const LATE_SPRING = ['maibaum', 'bee-meadow', 'thunderstorm']
const SUMMER = ['lake-swim', 'heuriger', 'alpine-hike', 'perseids']
const EARLY_AUTUMN = ['weinlese', 'almabtrieb', 'golden-forest']
const RAINY_AUTUMN = ['rainy-october', 'windy-leaves', 'foggy-forest', 'cafe-rain', 'martini']

// A date as a day number, as the calendar counts them.
const day = (year: number, month: number, d: number): number => Date.UTC(year, month - 1, d) / 86_400_000
// The season at a Vienna local time.
const seasonAt = (year: number, month: number, d: number, hour = 12, minute = 0) => seasonOf({ year, month, day: d, hour, minute })
// The last minute of a day and the first of the next.
const late = (year: number, month: number, d: number) => seasonAt(year, month, d, 23, 59)
const early = (year: number, month: number, d: number) => seasonAt(year, month, d, 0, 0)

test('the new seasons have their scenes, in a fixed order', () => {
  expect(scenesOf('fasching').map(s => s.id)).toEqual(FASCHING)
  expect(scenesOf('spring').map(s => s.id)).toEqual(SPRING)
  expect(scenesOf('easter').map(s => s.id)).toEqual(EASTER)
  expect(scenesOf('late-spring').map(s => s.id)).toEqual(LATE_SPRING)
  expect(scenesOf('summer').map(s => s.id)).toEqual(SUMMER)
  expect(scenesOf('early-autumn').map(s => s.id)).toEqual(EARLY_AUTUMN)
  expect(scenesOf('rainy-autumn').map(s => s.id)).toEqual(RAINY_AUTUMN)
})

test('Easter Sunday falls on the right day', () => {
  expect(easterDay(2024)).toBe(day(2024, 3, 31))
  expect(easterDay(2025)).toBe(day(2025, 4, 20))
  expect(easterDay(2026)).toBe(day(2026, 4, 5))
  expect(easterDay(2027)).toBe(day(2027, 3, 28))
  expect(easterDay(2028)).toBe(day(2028, 4, 16))
  expect(easterDay(2029)).toBe(day(2029, 4, 1))
  expect(easterDay(2030)).toBe(day(2030, 4, 21))
  // The latest and the earliest possible dates.
  expect(easterDay(2038)).toBe(day(2038, 4, 25))
  expect(easterDay(2285)).toBe(day(2285, 3, 22))
})

test('the first Advent Sunday is the Sunday from 27 Nov to 3 Dec', () => {
  expect(firstAdventDay(2026)).toBe(day(2026, 11, 29))
  expect(firstAdventDay(2027)).toBe(day(2027, 11, 28))
  expect(firstAdventDay(2028)).toBe(day(2028, 12, 3))
  expect(firstAdventDay(2029)).toBe(day(2029, 12, 2))
  expect(firstAdventDay(2030)).toBe(day(2030, 12, 1))
  expect(firstAdventDay(2031)).toBe(day(2031, 11, 30))
  expect(firstAdventDay(2033)).toBe(day(2033, 11, 27))
})

test('2027: every season starts and ends on the right day', () => {
  // Easter 28 Mar: Fasching 4-9 Feb, Palmsonntag 21 Mar, Ostermontag 29 Mar.
  expect(late(2027, 2, 3)).toBe('winter')
  expect(early(2027, 2, 4)).toBe('fasching')
  expect(late(2027, 2, 9)).toBe('fasching')
  expect(early(2027, 2, 10)).toBe('winter')
  expect(late(2027, 2, 28)).toBe('winter')
  expect(early(2027, 3, 1)).toBe('spring')
  expect(late(2027, 3, 20)).toBe('spring')
  expect(early(2027, 3, 21)).toBe('easter')
  expect(late(2027, 3, 29)).toBe('easter')
  expect(early(2027, 3, 30)).toBe('spring')
  expect(late(2027, 4, 4)).toBe('spring')
  expect(early(2027, 4, 5)).toBe('birthday')
  expect(late(2027, 4, 5)).toBe('birthday')
  expect(early(2027, 4, 6)).toBe('spring')
  expect(late(2027, 4, 30)).toBe('spring')
  expect(early(2027, 5, 1)).toBe('late-spring')
  expect(late(2027, 6, 30)).toBe('late-spring')
  expect(early(2027, 7, 1)).toBe('summer')
  expect(late(2027, 8, 31)).toBe('summer')
  expect(early(2027, 9, 1)).toBe('early-autumn')
  expect(late(2027, 10, 15)).toBe('early-autumn')
  expect(early(2027, 10, 16)).toBe('rainy-autumn')
  expect(late(2027, 10, 23)).toBe('rainy-autumn')
  expect(early(2027, 10, 24)).toBe('halloween')
  expect(late(2027, 10, 31)).toBe('halloween')
  expect(early(2027, 11, 1)).toBe('rainy-autumn')
  // First Advent Sunday 28 Nov.
  expect(late(2027, 11, 27)).toBe('rainy-autumn')
  expect(early(2027, 11, 28)).toBe('advent')
  expect(late(2027, 12, 30)).toBe('advent')
  expect(early(2027, 12, 31)).toBe('silvester')
})

test('2028: Fasching ends on 29 Feb, Easter in April, Advent from 3 Dec', () => {
  // Easter 16 Apr: Fasching 24-29 Feb, Palmsonntag 9 Apr, Ostermontag 17 Apr.
  expect(late(2028, 2, 23)).toBe('winter')
  expect(early(2028, 2, 24)).toBe('fasching')
  expect(early(2028, 2, 29)).toBe('fasching')
  expect(late(2028, 2, 29)).toBe('fasching')
  expect(early(2028, 3, 1)).toBe('spring')
  expect(late(2028, 4, 8)).toBe('spring')
  expect(early(2028, 4, 9)).toBe('easter')
  expect(late(2028, 4, 17)).toBe('easter')
  expect(early(2028, 4, 18)).toBe('spring')
  // Advent starts late: 1 and 2 Dec are still rainy autumn.
  expect(early(2028, 12, 1)).toBe('rainy-autumn')
  expect(late(2028, 12, 2)).toBe('rainy-autumn')
  expect(early(2028, 12, 3)).toBe('advent')
})

test('2030: Fasching runs into March and wins over spring', () => {
  // Easter 21 Apr: Fasching 28 Feb to 5 Mar, Palmsonntag 14 Apr, Ostermontag 22 Apr.
  expect(late(2030, 2, 27)).toBe('winter')
  expect(early(2030, 2, 28)).toBe('fasching')
  expect(early(2030, 3, 1)).toBe('fasching')
  expect(late(2030, 3, 5)).toBe('fasching')
  expect(early(2030, 3, 6)).toBe('spring')
  expect(late(2030, 4, 13)).toBe('spring')
  expect(early(2030, 4, 14)).toBe('easter')
  expect(late(2030, 4, 22)).toBe('easter')
  expect(early(2030, 4, 23)).toBe('spring')
  // First Advent Sunday 1 Dec.
  expect(late(2030, 11, 30)).toBe('rainy-autumn')
  expect(early(2030, 12, 1)).toBe('advent')
})

test('29 Feb outside Fasching is winter; 2026 has the birthday on Easter Sunday', () => {
  // 2032: Easter 28 Mar, Fasching 5-10 Feb.
  expect(early(2032, 2, 29)).toBe('winter')
  expect(late(2032, 2, 29)).toBe('winter')
  expect(early(2032, 3, 1)).toBe('spring')
  // 2026: Easter 5 Apr. The birthday wins; Palmsonntag 29 Mar to Ostermontag 6 Apr.
  expect(late(2026, 3, 28)).toBe('spring')
  expect(early(2026, 3, 29)).toBe('easter')
  expect(late(2026, 4, 4)).toBe('easter')
  expect(early(2026, 4, 5)).toBe('birthday')
  expect(early(2026, 4, 6)).toBe('easter')
  expect(late(2026, 4, 6)).toBe('easter')
  expect(early(2026, 4, 7)).toBe('spring')
  // First Advent Sunday 29 Nov: today, 2 Dec, is Advent.
  expect(late(2026, 11, 28)).toBe('rainy-autumn')
  expect(early(2026, 11, 29)).toBe('advent')
})

test('the Maibaum fills 1 May and Martini 11 Nov, the whole day', () => {
  const forced = (month: number, d: number, hour: number, minute: number) => forcedAt({ year: 2027, month, day: d, hour, minute })

  expect(forced(4, 30, 23, 59)).toBeNull()
  expect(forced(5, 1, 0, 0)).toBe('maibaum')
  expect(forced(5, 1, 23, 59)).toBe('maibaum')
  expect(forced(5, 2, 0, 0)).toBeNull()
  expect(forced(11, 10, 23, 59)).toBeNull()
  expect(forced(11, 11, 0, 0)).toBe('martini')
  expect(forced(11, 11, 23, 59)).toBe('martini')
  expect(forced(11, 12, 0, 0)).toBeNull()
  // In real time too, and /seasons next does not move them.
  expect(sceneAt(local(2027, 5, 1, 15, 0), { ...NONE, skip: 1 })).toBe('maibaum')
  expect(sceneAt(local(2027, 11, 11, 15, 0), { ...NONE, skip: 1 })).toBe('martini')
  expect(sceneAt(local(2027, 5, 2, 0, 0), NONE)).toBe('maibaum')
  expect(sceneAt(local(2027, 5, 2, 0, 30), NONE)).toBe('bee-meadow')
})

test('the Perseids fill the nights of 10 to 13 Aug, 22:00 to 04:00', () => {
  const forced = (d: number, hour: number, minute: number) => forcedAt({ year: 2027, month: 8, day: d, hour, minute })

  expect(forced(10, 3, 59)).toBeNull()
  expect(forced(10, 21, 59)).toBeNull()
  expect(forced(10, 22, 0)).toBe('perseids')
  expect(forced(11, 3, 59)).toBe('perseids')
  expect(forced(11, 4, 0)).toBeNull()
  expect(forced(11, 12, 0)).toBeNull()
  expect(forced(13, 22, 0)).toBe('perseids')
  expect(forced(14, 3, 59)).toBe('perseids')
  expect(forced(14, 4, 0)).toBeNull()
  expect(forced(14, 22, 0)).toBeNull()
  expect(forced(9, 23, 0)).toBeNull()
  // Summer time: 22:00 in Vienna is 20:00 UTC.
  expect(forcedAt(viennaTime(Date.UTC(2027, 7, 12, 19, 59)))).toBeNull()
  expect(sceneAt(Date.UTC(2027, 7, 12, 20, 0), { ...NONE, skip: 1 })).toBe('perseids')
})

test('next goes round the scenes of each new season', () => {
  const cases = [
    [local(2027, 2, 6, 12, 0), FASCHING],
    [local(2027, 3, 10, 12, 0), SPRING],
    [local(2027, 3, 25, 12, 0), EASTER],
    [local(2027, 6, 10, 12, 0), LATE_SPRING],
    [local(2027, 7, 20, 12, 0), SUMMER],
    [local(2027, 9, 20, 12, 0), EARLY_AUTUMN],
    [local(2027, 11, 5, 12, 0), RAINY_AUTUMN],
  ] as const

  for (const [ms, list] of cases) {
    let current = sceneAt(ms, NONE)

    expect(list).toContain(current)
    for (let n = 1; n <= list.length; n += 1) {
      const after = sceneAt(ms, { ...NONE, skip: skipToNext(ms, current) })

      expect(list.indexOf(after)).toBe((list.indexOf(current) + 1) % list.length)
      current = after
    }
  }
})
