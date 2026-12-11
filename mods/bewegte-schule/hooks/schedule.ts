// Which scene shows when: a school day by the clock in Vienna; weekends and
// (approximate) school holidays take turns every 30 minutes.
import type { LocalTime, SceneId } from './scenes/types'
import { weekday } from './time'

// Minutes since midnight for "HH:MM".
const at = (hour: number, minute = 0): number => hour * 60 + minute

// Approximate Austrian school holidays: 24.12. to 6.1., July and August.
export const isHoliday = (t: LocalTime): boolean =>
  t.month === 7 || t.month === 8 || (t.month === 12 && t.day >= 24) || (t.month === 1 && t.day <= 6)

export const isFreeDay = (t: LocalTime): boolean => {
  const day = weekday(t)

  return day === 0 || day === 6 || isHoliday(t)
}

// The scene of a school day.
const schoolDay = (t: LocalTime): SceneId => {
  const m = at(t.hour, t.minute)
  const day = weekday(t)

  if (m < at(6, 30) || m >= at(17)) {
    return 'lehrerzimmer-nacht'
  }
  if (m < at(7, 45)) {
    return 'schulweg'
  }
  if (m < at(8, 40)) {
    return 'klassenzimmer'
  }
  if (m < at(9, 35)) {
    return [4, 5, 6, 9, 10].includes(t.month) ? 'bewegtes-lernen' : 'tanzpause'
  }
  if (m < at(9, 55)) {
    return 'pausenhof'
  }
  if (m < at(10, 50)) {
    return 'klassenzimmer'
  }
  if (m < at(11, 45)) {
    return day === 2 ? 'schwimmen' : day === 3 && t.month <= 3 ? 'wintersportwoche' : 'turnsaal'
  }
  if (m < at(12)) {
    return 'gesunde-jause'
  }
  if (m < at(13)) {
    return 'klassenzimmer'
  }
  if (m < at(15)) {
    return t.month === 6 ? 'sportfest' : [5, 9, 10].includes(t.month) ? 'wandertag' : 'turnsaal'
  }

  return 'schulweg'
}

// The scenes that take turns on a free day, by day.
export const freeDayScenes = (t: LocalTime): SceneId[] => [
  'sportfest',
  'wandertag',
  'schwimmen',
  ...(t.month === 12 || t.month <= 3 ? (['wintersportwoche'] as const) : []),
  'pausenhof',
]

// The scene of a free day: the night from 18:00 to 06:30, else a new one every 30 minutes.
const freeDay = (t: LocalTime): SceneId => {
  const m = at(t.hour, t.minute)

  if (m < at(6, 30) || m >= at(18)) {
    return 'lehrerzimmer-nacht'
  }
  const list = freeDayScenes(t)

  return list[Math.floor(m / 30) % list.length] as SceneId
}

export const sceneAt = (t: LocalTime): SceneId => (isFreeDay(t) ? freeDay(t) : schoolDay(t))
