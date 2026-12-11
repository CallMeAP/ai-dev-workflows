import { expect, test } from 'claude-code/testing'

import { momentAt, nextChoice, rotationAt, sceneAt, scenesOf, seasonOf, viennaTime } from './calendar'
import { eventAt, parseEvents } from './events'
import type { SeasonEvent } from './events'

// A moment given in Vienna winter time (UTC+1), as milliseconds.
const vienna = (year: number, month: number, day: number, hour = 12, minute = 0): number =>
  Date.UTC(year, month - 1, day, hour - 1, minute)
// The same in summer time (UTC+2).
const summer = (year: number, month: number, day: number, hour = 12, minute = 0): number =>
  Date.UTC(year, month - 1, day, hour - 2, minute)

const NONE = { skip: 0, pin: '', pinSlot: 0 }
const sky = (condition: string) => ({ tempC: 5, condition, precipMmH: 1, windKmh: 5, windDeg: 270 })
const isScene = (id: string) => scenesOf('advent').some(s => s.id === id) || ['heuriger', 'thunderstorm', 'maibaum'].includes(id)
const ids = (ms: number, ctx: Parameters<typeof rotationAt>[1]) => rotationAt(viennaTime(ms), ctx).list.map(s => s.id)

// Wed 4 Nov 2026, rainy autumn: rotation of five scenes.
const AUTUMN_WED = vienna(2026, 11, 4, 12, 0)

test('without weather or a moment the rotation is the whole season, as before', () => {
  expect(ids(AUTUMN_WED, {})).toEqual(scenesOf('rainy-autumn').map(s => s.id))
  expect(ids(AUTUMN_WED, { sky: null })).toEqual(scenesOf('rainy-autumn').map(s => s.id))
  expect(sceneAt(AUTUMN_WED, NONE, { sky: sky('clear') })).toBe(sceneAt(AUTUMN_WED, NONE))
  expect(sceneAt(AUTUMN_WED, NONE, { sky: sky('cloudy') })).toBe(sceneAt(AUTUMN_WED, NONE))
})

test('rain prefers the rain scenes of the season, storm the thunderstorm, fog the foggy forest', () => {
  expect(ids(AUTUMN_WED, { sky: sky('rain') })).toEqual(['rainy-october', 'cafe-rain'])
  expect(rotationAt(viennaTime(AUTUMN_WED), { sky: sky('rain') }).why).toBe('rain')
  expect(ids(AUTUMN_WED, { sky: sky('fog') })).toEqual(['foggy-forest'])
  // No thunderstorm in autumn: a storm takes the rain scenes.
  expect(ids(AUTUMN_WED, { sky: sky('storm') })).toEqual(['rainy-october', 'cafe-rain'])
  // Spring: April showers; late spring: the thunderstorm.
  expect(ids(vienna(2027, 3, 10), { sky: sky('rain') })).toEqual(['april-showers'])
  expect(ids(summer(2027, 6, 9), { sky: sky('storm') })).toEqual(['thunderstorm'])
  // Every half hour of a rainy day shows a rain scene.
  for (let half = 0; half < 48; half += 1) {
    const ms = AUTUMN_WED - 11 * 3_600_000 + half * 1_800_000
    expect(['rainy-october', 'cafe-rain']).toContain(sceneAt(ms, NONE, { sky: sky('rain') }))
  }
})

test('snow prefers the snowy scenes; a season with no matching scene keeps its whole rotation', () => {
  const advent = vienna(2026, 12, 9, 12)
  expect(ids(advent, { sky: sky('snow') })).toEqual(['village', 'market', 'sleigh-ride'])
  expect(ids(advent, { sky: sky('sleet') })).toEqual(['village', 'market', 'sleigh-ride'])
  // Rain in Advent: no rain scene there, so the six take turns as usual.
  expect(ids(advent, { sky: sky('rain') })).toEqual(scenesOf('advent').map(s => s.id))
  expect(rotationAt(viennaTime(advent), { sky: sky('rain') }).why).toBeNull()
  // Summer rain: no rain scene either.
  expect(ids(summer(2027, 7, 14), { sky: sky('rain') })).toEqual(scenesOf('summer').map(s => s.id))
})

test('Feierabend is Friday from 17:00 to 21:59, weekend moments every other half hour of Sat and Sun daytime', () => {
  // Fri 16 Jul 2027.
  expect(momentAt({ year: 2027, month: 7, day: 16, hour: 16, minute: 59 })).toBeNull()
  expect(momentAt({ year: 2027, month: 7, day: 16, hour: 17, minute: 0 })).toBe('feierabend')
  expect(momentAt({ year: 2027, month: 7, day: 16, hour: 21, minute: 59 })).toBe('feierabend')
  expect(momentAt({ year: 2027, month: 7, day: 16, hour: 22, minute: 0 })).toBeNull()
  // Thu 15 Jul: no Feierabend moment.
  expect(momentAt({ year: 2027, month: 7, day: 15, hour: 18, minute: 0 })).toBeNull()
  // Sat 17 Jul and Sun 18 Jul: 10:00 to 21:59, the second half of each hour.
  expect(momentAt({ year: 2027, month: 7, day: 17, hour: 14, minute: 0 })).toBeNull()
  expect(momentAt({ year: 2027, month: 7, day: 17, hour: 14, minute: 30 })).toBe('weekend')
  expect(momentAt({ year: 2027, month: 7, day: 18, hour: 10, minute: 45 })).toBe('weekend')
  expect(momentAt({ year: 2027, month: 7, day: 18, hour: 9, minute: 45 })).toBeNull()
  expect(momentAt({ year: 2027, month: 7, day: 18, hour: 22, minute: 30 })).toBeNull()
})

test('in a moment the leisure scenes of the season take turns', () => {
  // Fri 16 Jul 2027, 18:00 summer time: heuriger and the lake.
  const friday = summer(2027, 7, 16, 18, 0)
  expect(ids(friday, {})).toEqual(['lake-swim', 'heuriger'])
  expect(rotationAt(viennaTime(friday), {}).why).toBe('feierabend')
  expect(['lake-swim', 'heuriger']).toContain(sceneAt(friday, NONE))
  // Rainy autumn Friday evening: the café.
  expect(sceneAt(vienna(2026, 11, 6, 19, 0), NONE)).toBe('cafe-rain')
  // Advent Saturday afternoon: the market or the living room.
  expect(['market', 'living-room']).toContain(sceneAt(vienna(2026, 12, 12, 15, 30), NONE))
  // Drei Könige has no leisure scene: the whole season.
  expect(ids(vienna(2027, 1, 2, 15, 30), {})).toEqual(['village', 'drei-koenige'])
  // Weather wins, but keeps leisure scenes when both fit: a rainy Friday in autumn is the café.
  expect(ids(vienna(2026, 11, 6, 19, 0), { sky: sky('rain') })).toEqual(['cafe-rain'])
  // Snowy Advent Saturday: the market (snowy and leisure).
  expect(ids(vienna(2026, 12, 12, 15, 30), { sky: sky('snow') })).toEqual(['market'])
  // Fog on a summer weekend: no foggy scene in summer, so the leisure scenes.
  expect(ids(summer(2027, 7, 17, 14, 30), { sky: sky('fog') })).toEqual(['lake-swim', 'heuriger'])
})

test('the forced scenes stay: countdown, fireworks, trick-or-treat, Maibaum, Martini win over weather, moments and events', () => {
  const events = parseEvents(JSON.stringify([{ date: '12-31', until: '01-01', title: 'Party', scene: 'market' }, { date: '10-31', title: 'Grusel', scene: 'heuriger' }]), () => true)
  const ctx = { sky: sky('snow'), events }
  expect(sceneAt(vienna(2026, 12, 31, 23, 45), NONE, ctx)).toBe('countdown')
  expect(sceneAt(vienna(2027, 1, 1, 0, 10), NONE, ctx)).toBe('fireworks')
  expect(sceneAt(vienna(2026, 10, 31, 19, 0), NONE, { sky: sky('storm'), events })).toBe('trick-or-treat')
  expect(sceneAt(summer(2027, 5, 1, 15), NONE, { sky: sky('storm') })).toBe('maibaum')
  expect(sceneAt(vienna(2027, 11, 11, 15), NONE, { sky: sky('rain') })).toBe('martini')
  // Outside the forced half hours the event's scene shows.
  expect(sceneAt(vienna(2026, 12, 31, 12, 0), NONE, ctx)).toBe('market')
  expect(sceneAt(vienna(2026, 10, 31, 12, 0), NONE, ctx)).toBe('heuriger')
})

test('a pin still wins; the rotation still steps every 30 minutes', () => {
  const ms = vienna(2026, 11, 4, 9, 0)
  const ctx = { sky: sky('rain') }
  expect(sceneAt(ms, { skip: 0, pin: 'martini', pinSlot: Math.floor(ms / 1_800_000) }, ctx)).toBe('martini')
  const a = sceneAt(ms, NONE, ctx)
  expect(sceneAt(ms + 29 * 60_000, NONE, ctx)).toBe(a)
  expect(sceneAt(ms + 30 * 60_000, NONE, ctx)).not.toBe(a)
})

test('/seasons next goes round the preferred scenes, or through the season when only one fits', () => {
  const ctx = { sky: sky('rain') }
  let choice = NONE
  const first = sceneAt(AUTUMN_WED, choice, ctx)
  choice = nextChoice(AUTUMN_WED, choice, ctx)
  const second = sceneAt(AUTUMN_WED, choice, ctx)
  expect([first, second].sort()).toEqual(['cafe-rain', 'rainy-october'])
  expect(choice.pin).toBe('')
  choice = nextChoice(AUTUMN_WED, choice, ctx)
  expect(sceneAt(AUTUMN_WED, choice, ctx)).toBe(first)

  // Fog: the foggy forest alone. Next walks the whole season, a half hour at a time.
  const fog = { sky: sky('fog') }
  const season = scenesOf(seasonOf(viennaTime(AUTUMN_WED))).map(s => s.id)
  let current = sceneAt(AUTUMN_WED, NONE, fog)
  let c = NONE
  expect(current).toBe('foggy-forest')
  for (let n = 1; n <= season.length; n += 1) {
    c = nextChoice(AUTUMN_WED, c, fog)
    const after = sceneAt(AUTUMN_WED, c, fog)
    expect(season.indexOf(after)).toBe((season.indexOf(current) + 1) % season.length)
    current = after
  }
  // After the half hour the fog scene is back.
  expect(sceneAt(AUTUMN_WED + 30 * 60_000, c, fog)).toBe('foggy-forest')
})

test('events.json: dates every year or once, ranges over New Year, hours, bad entries dropped', () => {
  const events = parseEvents(
    JSON.stringify({
      events: [
        { date: '05-04', title: 'Florianitag' },
        { date: '2026-12-13', title: 'Bummel-Advent', scene: 'market', from: '14:00', to: '18:00' },
        { date: '12-30', until: '01-02', title: 'Ferien', accent: true },
        { date: '2026-11-26', until: '2026-12-23', title: 'Weihnachtsdorf', from: '16:30', to: '21:00' },
        { date: '06-01', title: 'Off', off: true },
        { date: '13-01', title: 'Bad month' },
        { date: '06-02' },
        { date: '06-03', title: 'Unknown scene', scene: 'nope' },
        { date: '06-04', title: 'Quiet one', scene: 'heuriger', accent: false },
        'junk',
      ],
    }),
    isScene,
  )
  expect(events.map(e => e.title)).toEqual(['Florianitag', 'Bummel-Advent', 'Ferien', 'Weihnachtsdorf', 'Unknown scene', 'Quiet one'])
  expect(events.find(e => e.title === 'Unknown scene')?.scene).toBeNull()
  const at = (year: number, month: number, day: number, hour = 12, minute = 0) => eventAt({ year, month, day, hour, minute }, events)

  expect(at(2027, 5, 4).accent?.title).toBe('Florianitag')
  expect(at(2027, 5, 5).accent).toBeNull()
  expect(at(2026, 12, 13, 13, 59).scene).toBeNull()
  expect(at(2026, 12, 13, 14, 0).scene).toBe('market')
  expect(at(2026, 12, 13, 17, 59).scene).toBe('market')
  expect(at(2026, 12, 13, 18, 0).scene).toBeNull()
  expect(at(2027, 12, 13, 15, 0).scene).toBeNull()
  // Over New Year: 30 Dec to 2 Jan, every year.
  expect(at(2026, 12, 29).accent).toBeNull()
  expect(at(2026, 12, 31).accent?.title).toBe('Ferien')
  expect(at(2027, 1, 2).accent?.title).toBe('Ferien')
  expect(at(2027, 1, 3).accent).toBeNull()
  // A range in one year, only in its hours.
  expect(at(2026, 12, 9, 17, 0).accent?.title).toBe('Weihnachtsdorf')
  expect(at(2026, 12, 9, 12, 0).accent).toBeNull()
  // accent: false forces the scene with no pennant.
  expect(at(2027, 6, 4)).toEqual({ scene: 'heuriger', accent: null })
  // Two at once: the pennant of the one with a scene, though listed later.
  const both = parseEvents(JSON.stringify([{ date: '12-23', title: 'Dorf' }, { date: '12-23', from: '18:00', to: '19:00', title: 'Christkind', scene: 'village' }]), isScene)
  expect(eventAt({ year: 2026, month: 12, day: 23, hour: 18, minute: 30 }, both)).toEqual({ scene: 'village', accent: both[1] ?? null })
  expect(eventAt({ year: 2026, month: 12, day: 23, hour: 17, minute: 0 }, both).accent?.title).toBe('Dorf')
})

test('events.json that is missing, empty or not JSON gives no events', () => {
  expect(parseEvents('', isScene)).toEqual([])
  expect(parseEvents('{nope', isScene)).toEqual([])
  expect(parseEvents('{"events": 3}', isScene)).toEqual([])
  expect(parseEvents('null', isScene)).toEqual([])
  // A long title is cut to 40 characters.
  const long = parseEvents(JSON.stringify([{ date: '01-01', title: 'x'.repeat(80) }]), isScene) as SeasonEvent[]
  expect(long[0]?.title.length).toBe(40)
})

test('on a whole Saturday every leisure scene and every season scene shows', () => {
  // Sat 12 Dec 2026 (Advent) and Sat 17 Jul 2027 (summer), every half hour.
  for (const [start, season] of [[vienna(2026, 12, 12, 0, 0), 'advent'], [summer(2027, 7, 17, 0, 0), 'summer']] as const) {
    const seen = new Set<string>()
    for (let half = 0; half < 48; half += 1) seen.add(sceneAt(start + half * 1_800_000, NONE))
    const t = viennaTime(start + 15 * 3_600_000 + 30 * 60_000)
    expect(seasonOf(t)).toBe(season)
    const leisure = rotationAt(t, {}).list.map(s => s.id)
    expect(leisure.length).toBeGreaterThan(1)
    for (const id of leisure) expect(seen.has(id)).toBe(true)
    // The daytime alone shows the whole season too, not only half of it.
    const daytime = new Set<string>()
    for (let half = 20; half < 44; half += 1) daytime.add(sceneAt(start + half * 1_800_000, NONE))
    for (const scene of scenesOf(season)) expect(daytime.has(scene.id)).toBe(true)
    for (const id of leisure) expect(daytime.has(id)).toBe(true)
  }
})

test('/seasons next counts the same steps for every list, so the full rotation moves by the presses', () => {
  // Advent Saturday 15:30: a weekend moment with two leisure scenes.
  const moment = vienna(2026, 12, 12, 15, 30)
  let choice = NONE
  const first = sceneAt(moment, choice)
  choice = nextChoice(moment, choice)
  expect(sceneAt(moment, choice)).not.toBe(first)
  expect(choice.skip).toBe(1)
  // Back in the full list at 16:00 the season is moved on by one.
  const later = vienna(2026, 12, 12, 16, 0)
  const season = scenesOf('advent').map(s => s.id)
  expect(season.indexOf(sceneAt(later, choice))).toBe((season.indexOf(sceneAt(later, NONE)) + 1) % season.length)
})

test('/seasons next during an event scene shows the next season scene for the half hour', () => {
  const events = parseEvents(JSON.stringify([{ date: '12-09', title: 'Bummel', scene: 'heuriger' }]), isScene)
  const ms = vienna(2026, 12, 9, 15, 0)
  expect(sceneAt(ms, NONE, { events })).toBe('heuriger')
  const choice = nextChoice(ms, NONE, { events })
  expect(sceneAt(ms, choice, { events })).not.toBe('heuriger')
  expect(scenesOf('advent').map(s => s.id)).toContain(sceneAt(ms, choice, { events }))
  // After the half hour the event scene is back.
  expect(sceneAt(ms + 30 * 60_000, choice, { events })).toBe('heuriger')
})

test('an event past midnight runs into the next morning, not the morning before', () => {
  const events = parseEvents(JSON.stringify([{ date: '12-13', title: 'Night', from: '20:00', to: '02:00' }]), isScene)
  const at = (month: number, day: number, hour: number) => eventAt({ year: 2026, month, day, hour, minute: 0 }, events).accent?.title ?? null
  expect(at(12, 13, 1)).toBeNull()
  expect(at(12, 13, 19)).toBeNull()
  expect(at(12, 13, 20)).toBe('Night')
  expect(at(12, 13, 23)).toBe('Night')
  expect(at(12, 14, 1)).toBe('Night')
  expect(at(12, 14, 2)).toBeNull()
  expect(at(12, 14, 21)).toBeNull()
  // Over New Year: a 12-31 night runs into 1 January.
  const party = parseEvents(JSON.stringify([{ date: '2026-12-31', title: 'Party', from: '21:00', to: '03:00' }]), isScene)
  expect(eventAt({ year: 2027, month: 1, day: 1, hour: 2, minute: 0 }, party).accent?.title).toBe('Party')
  expect(eventAt({ year: 2026, month: 12, day: 31, hour: 2, minute: 0 }, party).accent).toBeNull()
})
