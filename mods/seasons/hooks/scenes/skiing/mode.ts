import type { LocalTime } from '../types'

// What the ski area does at this time of day.
// day: lift runs, no lamps. evening: lift runs under the floodlights.
// closed: lift stands still, the groomer smooths the slope.
export type Mode = 'day' | 'evening' | 'closed'

// No clock (tests): evening, the liveliest look.
export const modeAt = (local: LocalTime | null): Mode => {
  if (local === null) {
    return 'evening'
  }

  const minutes = local.hour * 60 + local.minute

  if (minutes >= 22 * 60 || minutes < 8 * 60 + 30) {
    return 'closed'
  }

  return minutes < 16 * 60 + 30 ? 'day' : 'evening'
}
