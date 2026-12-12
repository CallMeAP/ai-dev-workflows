// Local time in Vienna, without Intl: UTC+2 from the last Sunday of March to
// the last Sunday of October (01:00 UTC), else UTC+1.
import type { LocalTime } from './scenes/types'

const HOUR_MS = 3_600_000
export const DAY_MS = 86_400_000

// 01:00 UTC on the last Sunday of a month (0-based): when Europe switches clocks.
const lastSunday = (year: number, month: number): number => {
  const last = new Date(Date.UTC(year, month + 1, 0))

  return Date.UTC(year, month, last.getUTCDate() - last.getUTCDay(), 1)
}

const isSummer = (ms: number): boolean => {
  const year = new Date(ms).getUTCFullYear()

  return ms >= lastSunday(year, 2) && ms < lastSunday(year, 9)
}

export const viennaTime = (ms: number): LocalTime => {
  const local = new Date(ms + (isSummer(ms) ? 2 : 1) * HOUR_MS)

  return {
    year: local.getUTCFullYear(),
    month: local.getUTCMonth() + 1,
    day: local.getUTCDate(),
    hour: local.getUTCHours(),
    minute: local.getUTCMinutes(),
  }
}

// Epoch ms of a Vienna wall-clock time (seconds included).
export const fromVienna = (year: number, month: number, day: number, hour = 0, minute = 0, second = 0): number => {
  const asUtc = Date.UTC(year, month - 1, day, hour, minute, second)
  const winter = asUtc - HOUR_MS

  return isSummer(winter) ? asUtc - 2 * HOUR_MS : winter
}

// 0 Sunday to 6 Saturday, for a Vienna date.
export const weekday = (t: LocalTime): number => new Date(Date.UTC(t.year, t.month - 1, t.day)).getUTCDay()

const two = (n: number): string => `${n}`.padStart(2, '0')

// "11.12.2026"
export const dateText = (t: LocalTime): string => `${two(t.day)}.${two(t.month)}.${t.year}`

// "23:59"
export const clockText = (t: LocalTime): string => `${two(t.hour)}:${two(t.minute)}`

// Same Vienna date?
export const sameDay = (a: LocalTime, b: LocalTime): boolean => a.year === b.year && a.month === b.month && a.day === b.day

// The scene clock ticks every 1.5 s; `step` is tick / STEP_TICKS, so it moves every 3 s.
export const STEP_TICKS = 2
