// Santa's night in the living room, by Vienna time. Shared by the band and the backdrop.
import type { LocalTime } from '../types'

// What the room looks like now:
// day      12:00-18:00  no plate, no presents
// evening  18:00-23:00  milk and cookies wait by the fire (also when the time is unknown)
// arrive   23:00-23:40  Santa climbs out of the fireplace
// snack    23:40-01:00  he eats the cookies and drinks the milk
// walk     01:00-03:00  he walks to the tree, leaving sooty boot prints
// gifts    03:00-05:00  presents appear under the tree, one by one
// after    05:00-12:00  empty plate, boot prints, presents under the tree
// He comes every night of the season, so the visit can be seen on any night.
export type Stage = 'day' | 'evening' | 'arrive' | 'snack' | 'walk' | 'gifts' | 'after'

export type Visit = {
  stage: Stage
  // How far the stage has got, 0 to 1.
  progress: number
  // Cookies left on the plate (0 to 3), milk left in the glass (0 to 3).
  cookies: number
  milk: number
  // Presents under the tree (0 to 4).
  gifts: number
  // Whether a plate stands out at all.
  plate: boolean
  // Whether the fire has burnt down to embers (late at night).
  embers: boolean
}

const MAX_GIFTS = 4

export const visitAt = (local: LocalTime | null): Visit => {
  const m = local === null ? 20 * 60 : local.hour * 60 + local.minute
  const at = (stage: Stage, progress: number): Visit => {
    const p = Math.min(1, Math.max(0, progress))
    const eaten = stage === 'snack' ? p : ['walk', 'gifts', 'after'].includes(stage) ? 1 : 0
    const gifts = stage === 'gifts' ? Math.floor(p * (MAX_GIFTS + 1)) : stage === 'after' ? MAX_GIFTS : 0

    return {
      stage,
      progress: p,
      cookies: 3 - Math.min(3, Math.floor(eaten * 4)),
      milk: 3 - Math.min(3, Math.floor(eaten * 4)),
      gifts: Math.min(MAX_GIFTS, gifts),
      plate: stage !== 'day',
      embers: m >= 23 * 60 || m < 6 * 60,
    }
  }

  if (m >= 23 * 60 + 40) return at('snack', (m - (23 * 60 + 40)) / 80)
  if (m >= 23 * 60) return at('arrive', (m - 23 * 60) / 40)
  if (m >= 18 * 60) return at('evening', 0)
  if (m >= 12 * 60) return at('day', 0)
  if (m >= 5 * 60) return at('after', 1)
  if (m >= 3 * 60) return at('gifts', (m - 3 * 60) / 120)
  if (m >= 60) return at('walk', (m - 60) / 120)

  return at('snack', (m + 20) / 80)
}
