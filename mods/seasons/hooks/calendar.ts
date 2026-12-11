// Which scene shows when: the season by the date in Vienna, then a fixed
// rotation through the season's scenes every 30 minutes.
import { eventAt } from './events'
import type { SeasonEvent } from './events'
import { SCENES } from './scenes/registry'
import type { Scene } from './scenes/registry'
import type { LocalTime, Season } from './scenes/types'

const HOUR_MS = 3_600_000
export const SLOT_MS = 30 * 60_000

// 01:00 UTC on the last Sunday of a month (0-based): when Europe switches clocks.
const lastSunday = (year: number, month: number): number => {
  const last = new Date(Date.UTC(year, month + 1, 0))

  return Date.UTC(year, month, last.getUTCDate() - last.getUTCDay(), 1)
}

// Local time in Vienna: UTC+2 from the last Sunday of March to the last
// Sunday of October, else UTC+1.
export const viennaTime = (ms: number): LocalTime => {
  const year = new Date(ms).getUTCFullYear()
  const isSummer = ms >= lastSunday(year, 2) && ms < lastSunday(year, 9)
  const local = new Date(ms + (isSummer ? 2 : 1) * HOUR_MS)

  return {
    year: local.getUTCFullYear(),
    month: local.getUTCMonth() + 1,
    day: local.getUTCDate(),
    hour: local.getUTCHours(),
    minute: local.getUTCMinutes(),
  }
}

const DAY_MS = 86_400_000

// Days since 1970 for a date, so dates compare and add as plain numbers.
const dayNumber = (year: number, month: number, day: number): number => Date.UTC(year, month - 1, day) / DAY_MS

// Easter Sunday as a day number (anonymous Gregorian algorithm).
export const easterDay = (year: number): number => {
  const a = year % 19
  const b = Math.floor(year / 100)
  const c = year % 100
  const d = Math.floor(b / 4)
  const e = b % 4
  const f = Math.floor((b + 8) / 25)
  const g = Math.floor((b - f + 1) / 3)
  const h = (19 * a + b - d - g + 15) % 30
  const i = Math.floor(c / 4)
  const k = c % 4
  const l = (32 + 2 * e + 2 * i - h - k) % 7
  const m = Math.floor((a + 11 * h + 22 * l) / 451)
  const month = Math.floor((h + l - 7 * m + 114) / 31)
  const day = ((h + l - 7 * m + 114) % 31) + 1

  return dayNumber(year, month, day)
}

// The first Advent Sunday: the Sunday from 27 Nov to 3 Dec.
export const firstAdventDay = (year: number): number => {
  const start = dayNumber(year, 11, 27)
  // 1 Jan 1970 was a Thursday: day 0 is weekday 4 (Sunday = 0).
  const weekday = (start + 4) % 7

  return start + ((7 - weekday) % 7)
}

// The whole year, by the date in Vienna. The birthday (5 Apr) and Halloween
// (24-31 Oct) win on their days. Easter moves Fasching (Unsinniger Donnerstag
// to Faschingsdienstag) and Easter week (Palmsonntag to Ostermontag); Advent
// starts on the first Advent Sunday and runs until 30 Dec.
export const seasonOf = (t: LocalTime): Season => {
  const today = dayNumber(t.year, t.month, t.day)
  const easter = easterDay(t.year)
  const ashWednesday = easter - 46

  if (t.month === 4 && t.day === 5) {
    return 'birthday'
  }
  if (t.month === 10 && t.day >= 24) {
    return 'halloween'
  }
  if ((t.month === 12 && t.day === 31) || (t.month === 1 && t.day === 1)) {
    return 'silvester'
  }
  if (t.month === 1 && t.day <= 6) {
    return 'drei-koenige'
  }
  if (today >= ashWednesday - 6 && today <= ashWednesday - 1) {
    return 'fasching'
  }
  if (t.month <= 2) {
    return 'winter'
  }
  if (today >= easter - 7 && today <= easter + 1) {
    return 'easter'
  }
  if (t.month <= 4) {
    return 'spring'
  }
  if (t.month <= 6) {
    return 'late-spring'
  }
  if (t.month <= 8) {
    return 'summer'
  }
  if (t.month === 9 || (t.month === 10 && t.day <= 15)) {
    return 'early-autumn'
  }
  if (today < firstAdventDay(t.year)) {
    return 'rainy-autumn'
  }

  return 'advent'
}

// The season's scenes, in the order they take turns.
export const scenesOf = (season: Season): Scene[] => SCENES.filter(scene => scene.seasons.includes(season))

// Around midnight on New Year's Eve one scene is fixed: the countdown in the
// last half hour of the year, the fireworks in the first half hour of the new one.
// On Halloween evening, 18:00 to 21:59, the kids go trick-or-treating.
// The Maibaum fills 1 May, Martini 11 Nov; the Perseids fill the nights of
// 10 to 13 Aug, 22:00 to 03:59.
export const forcedAt = (t: LocalTime): string | null => {
  if (t.month === 5 && t.day === 1) {
    return 'maibaum'
  }
  if (t.month === 11 && t.day === 11) {
    return 'martini'
  }
  if (t.month === 8 && ((t.day >= 10 && t.day <= 13 && t.hour >= 22) || (t.day >= 11 && t.day <= 14 && t.hour < 4))) {
    return 'perseids'
  }
  if (t.month === 10 && t.day === 31 && t.hour >= 18 && t.hour < 22) {
    return 'trick-or-treat'
  }
  if (t.month === 12 && t.day === 31 && t.hour === 23 && t.minute >= 30) {
    return 'countdown'
  }
  if (t.month === 1 && t.day === 1 && t.hour === 0 && t.minute < 30) {
    return 'fireworks'
  }

  return null
}

// Which half hour of the local day it is, 0 to 47.
const halfHourOfDay = (t: LocalTime): number => t.hour * 2 + Math.floor(t.minute / 30)

// ---------- weather, Feierabend and weekend moments ----------

// What the scene choice knows besides the date: the weather and your events.
export type Context = {
  sky?: { condition: string } | null
  events?: readonly SeasonEvent[] | null
}

// Scenes that fit the weather, by kind.
const RAIN_SCENES = new Set(['cafe-rain', 'april-showers', 'rainy-october'])
const STORM_SCENES = new Set(['thunderstorm'])
const FOG_SCENES = new Set(['foggy-forest'])
const SNOW_SCENES = new Set(['village', 'market', 'sleigh-ride', 'drei-koenige', 'neujahr-morning', 'skiing', 'ice-skating', 'sledding', 'cozy-hut'])
// Scenes for time off: a drink, a swim, a warm room.
const LEISURE = new Set([
  'market',
  'living-room',
  'rooftop-party',
  'silvester-dinner',
  'cozy-hut',
  'ice-skating',
  'sledding',
  'fasching-krapfen',
  'crocus-park',
  'easter-egg-hunt',
  'bee-meadow',
  'lake-swim',
  'heuriger',
  'weinlese',
  'golden-forest',
  'cafe-rain',
  'pumpkin-patch',
  'birthday-party',
  'birthday-cake',
])

export type Moment = 'feierabend' | 'weekend'

// Friday from 17:00 to 21:59 is Feierabend. On Saturday and Sunday from
// 10:00 to 21:59 the second half of each hour is a weekend moment.
export const momentAt = (t: LocalTime): Moment | null => {
  // 1 Jan 1970 was a Thursday: day 0 is weekday 4 (Sunday = 0).
  const weekday = (dayNumber(t.year, t.month, t.day) + 4) % 7

  if (weekday === 5 && t.hour >= 17 && t.hour < 22) {
    return 'feierabend'
  }
  if ((weekday === 6 || weekday === 0) && t.hour >= 10 && t.hour < 22 && t.minute >= 30) {
    return 'weekend'
  }

  return null
}

// The scenes of a season that fit the weather, in rotation order. A storm
// with no storm scene takes the rain scenes; sleet takes snow, else rain.
const weatherScenes = (season: Scene[], condition: string | undefined): Scene[] => {
  const pick = (...sets: Set<string>[]): Scene[] => {
    for (const set of sets) {
      const found = season.filter(scene => set.has(scene.id))
      if (found.length > 0) return found
    }
    return []
  }

  switch (condition) {
    case 'rain':
      return pick(RAIN_SCENES)
    case 'storm':
      return pick(STORM_SCENES, RAIN_SCENES)
    case 'fog':
      return pick(FOG_SCENES)
    case 'snow':
      return pick(SNOW_SCENES)
    case 'sleet':
      return pick(SNOW_SCENES, RAIN_SCENES)
    default:
      return []
  }
}

export type Rotation = {
  list: Scene[]
  // Why the list is narrowed: the weather or the moment; null for the whole season.
  why: 'rain' | 'storm' | 'fog' | 'snow' | 'sleet' | Moment | null
}

// The scenes that take turns now: those of the season that fit the weather;
// in a Feierabend or weekend moment the leisure ones (both, when some fit
// both); else the whole season.
export const rotationAt = (t: LocalTime, ctx: Context = {}): Rotation => {
  const season = scenesOf(seasonOf(t))
  const condition = ctx.sky?.condition
  const byWeather = weatherScenes(season, condition)
  const moment = momentAt(t)
  const leisure = moment === null ? [] : season.filter(scene => LEISURE.has(scene.id))

  if (byWeather.length > 0) {
    const both = byWeather.filter(scene => leisure.includes(scene))

    return { list: both.length > 0 ? both : byWeather, why: condition as Rotation['why'] }
  }
  if (leisure.length > 0) {
    return { list: leisure, why: moment }
  }

  return { list: season, why: null }
}

// The step of the rotation now. Usually the half hour of the day. On a weekend
// daytime (10:00 to 21:59) of a season with leisure scenes, the full list and
// the leisure list take turns each half hour, so each list counts by the hour;
// else each would only ever see odd or even steps and skip half of its scenes.
const stepAt = (t: LocalTime): number => {
  const half = halfHourOfDay(t)
  const weekday = (dayNumber(t.year, t.month, t.day) + 4) % 7
  const isWeekendDaytime = (weekday === 6 || weekday === 0) && t.hour >= 10 && t.hour < 22
  const hasLeisure = scenesOf(seasonOf(t)).some(scene => LEISURE.has(scene.id))

  return isWeekendDaytime && hasLeisure ? Math.floor(half / 2) : half
}

export type Choice = {
  // How many steps /seasons next moved the rotation on. Each list in use
  // (the season, weather or leisure scenes) is moved on by this many.
  skip: number
  // A scene /seasons <id> pinned, and the half hour it was pinned in.
  pin: string
  pinSlot: number
}

// The scene to show at `ms`. A pin holds until the half hour ends; then the
// forced scenes (midnight, Halloween evening, Maibaum, Martini, Perseids);
// then a scene one of your events shows; then the rotation (see rotationAt),
// one step every 30 minutes, counted from local midnight.
export const sceneAt = (ms: number, choice: Choice, ctx: Context = {}): string => {
  const t = viennaTime(ms)

  if (choice.pin !== '' && choice.pinSlot === Math.floor(ms / SLOT_MS) && SCENES.some(s => s.id === choice.pin)) {
    return choice.pin
  }

  const forced = forcedAt(t) ?? eventAt(t, ctx.events).scene

  if (forced !== null) {
    return forced
  }

  const { list } = rotationAt(t, ctx)
  const n = list.length

  return (list[(((stepAt(t) + choice.skip) % n) + n) % n] as Scene).id
}

// The skip that makes the rotation show the scene after `current` right now.
export const skipToNext = (ms: number, current: string, ctx: Context = {}): number => {
  const t = viennaTime(ms)
  const { list } = rotationAt(t, ctx)
  const n = list.length
  const target = (list.findIndex(scene => scene.id === current) + 1) % n

  return (((target - stepAt(t)) % n) + n) % n
}

// Whether a forced scene or an event scene shows now instead of the rotation.
const isForcedAt = (t: LocalTime, ctx: Context): boolean => forcedAt(t) !== null || eventAt(t, ctx.events).scene !== null

// What /seasons next changes. With several scenes in the rotation it moves
// the rotation on by one, for good. With only one (say fog: the foggy forest),
// or while a forced or event scene shows, it shows the season's next scene
// until the half hour ends.
export const nextChoice = (ms: number, choice: Choice, ctx: Context = {}): Choice => {
  const t = viennaTime(ms)
  const current = sceneAt(ms, choice, ctx)
  const n = rotationAt(t, ctx).list.length

  if (n > 1 && !isForcedAt(t, ctx)) {
    // Add the steps, not set them: the count stays the same for every list.
    const steps = (((skipToNext(ms, current, ctx) - choice.skip) % n) + n) % n

    return { ...choice, skip: choice.skip + steps, pin: '' }
  }

  const season = scenesOf(seasonOf(t))
  const next = season[(season.findIndex(scene => scene.id === current) + 1) % season.length] as Scene

  return { ...choice, pin: next.id, pinSlot: Math.floor(ms / SLOT_MS) }
}

// Whole days from today until the next 25 December, in local time.

export const daysToChristmas = (nowMs: number): number => {
  const now = new Date(nowMs)
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime()
  const thisYear = new Date(now.getFullYear(), 11, 25).getTime()
  const next = thisYear >= today ? thisYear : new Date(now.getFullYear() + 1, 11, 25).getTime()

  return Math.round((next - today) / DAY_MS)
}

export const countdown = (nowMs: number): string => {
  const days = daysToChristmas(nowMs)

  if (days === 0) {
    return 'Frohe Weihnachten!'
  }
  if (days === 1) {
    return 'Morgen ist Weihnachten'
  }

  return `Noch ${days} Tage bis Weihnachten`
}
