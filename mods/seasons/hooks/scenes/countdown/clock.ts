// What the big clock on the town square shows.
import type { LocalTime } from '../types'

export type Moment = {
  // The clock's hours, minutes and seconds (seconds null when only the real minute is known).
  hour: number
  minute: number
  second: number | null
  // Seconds left to midnight (0 once it is past).
  left: number
  // Ticks since midnight, or -1 before it.
  since: number
  // The year that starts at midnight.
  year: number
  // Whether the clock shows the real time.
  real: boolean
}

// The demo loop when the real time is not near midnight: 23:50:00 to 23:59:30
// at 6 s a tick, then one second a tick to midnight and 40 s into the new year.
export const FAST_TICKS = 96
export const SLOW_TICKS = 30
export const PARTY_TICKS = 40
export const LOOP_TICKS = FAST_TICKS + SLOW_TICKS + PARTY_TICKS

const newYear = (local: LocalTime | null): number => (local === null ? 2027 : local.month === 12 ? local.year + 1 : local.year)

// The real time counts on 31 Dec from 23:00 and on 1 Jan in the first hour; any other time runs the demo loop.
export const momentAt = (tick: number, local: LocalTime | null): Moment => {
  const year = newYear(local)

  if (local !== null && local.month === 12 && local.day === 31 && local.hour === 23) {
    return { hour: 23, minute: local.minute, second: null, left: (60 - local.minute) * 60, since: -1, year, real: true }
  }
  if (local !== null && local.month === 1 && local.day === 1 && local.hour === 0) {
    return { hour: 0, minute: local.minute, second: null, left: 0, since: local.minute * 80 + (tick % 80), year, real: true }
  }

  const k = tick % LOOP_TICKS
  const done = k < FAST_TICKS ? k * 6 : 570 + (k - FAST_TICKS)

  if (k >= FAST_TICKS + SLOW_TICKS) {
    const since = k - FAST_TICKS - SLOW_TICKS

    return { hour: 0, minute: 0, second: since % 60, left: 0, since, year, real: false }
  }

  return { hour: 23, minute: 50 + Math.floor(done / 60), second: done % 60, left: 600 - done, since: -1, year, real: false }
}

const two = (n: number): string => String(n).padStart(2, '0')

// "23:57:30", or "23:57" when only the minute is known.
export const clockText = (m: Moment): string =>
  m.second === null ? `${two(m.hour)}:${two(m.minute)}` : `${two(m.hour)}:${two(m.minute)}:${two(m.second)}`

// The line under the clock: minutes left, the last ten seconds, or the new year's wish.
// Short: a shorter wish for narrow bands.
export const wishText = (m: Moment, step: number, short = false): string => {
  if (m.since >= 0 && short) {
    return `Prosit ${m.year}!`
  }
  if (m.since >= 0) {
    return step % 4 < 2 ? `Prosit Neujahr ${m.year}!` : '♪ Donauwalzer ♪'
  }
  if (m.left <= 10) {
    return `${m.left} ...`
  }
  if (m.left < 60) {
    return `noch ${m.left} s`
  }

  return `noch ${Math.ceil(m.left / 60)} Min.`
}
