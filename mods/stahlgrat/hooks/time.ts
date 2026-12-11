// Local time in Vienna and the 30-minute scene rotation.
import type { Scene } from './scenes/scene'
import type { LocalTime } from './scenes/types'

const HOUR_MS = 3_600_000
// A new scene every 30 minutes.
export const SLOT_MS = 30 * 60_000

// 01:00 UTC on the last Sunday of a month (0-based): when Europe switches clocks.
const lastSunday = (year: number, month: number): number => {
  const last = new Date(Date.UTC(year, month + 1, 0))

  return Date.UTC(year, month, last.getUTCDate() - last.getUTCDay(), 1)
}

// Local time in Vienna: UTC+2 from the last Sunday of March to the last Sunday of October, else UTC+1.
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

// Which of `count` scenes shows at `now`: one slot of 30 minutes each, moved on by `skip`.
export const rotationIndex = (now: number, skip: number, count: number): number => {
  if (count <= 0) {
    return 0
  }
  const slot = Math.floor(now / SLOT_MS) + skip

  return ((slot % count) + count) % count
}

// Night in Vienna: from 22:00 to 06:00. The rotation shows only night raids then, and the band is quiet.
export const NIGHT_FROM = 22
export const NIGHT_TO = 6

export const isNight = (local: LocalTime): boolean => local.hour >= NIGHT_FROM || local.hour < NIGHT_TO

// A scene whose index marks it `night: true` (the sneak raids).
export const isNightScene = (scene: Scene): boolean => (scene as Scene & { night?: boolean }).night === true

// The scenes the rotation may pick at `now`: the night raids by night, all others by day.
export const poolAt = (scenes: readonly Scene[], now: number): readonly Scene[] => {
  const night = isNight(viennaTime(now))
  const pool = scenes.filter(scene => isNightScene(scene) === night)

  return pool.length > 0 ? pool : scenes
}

// The scene the rotation shows at `now`, moved on by `skip` inside the current pool.
export const pickScene = (scenes: readonly Scene[], now: number, skip: number): Scene | undefined => {
  const pool = poolAt(scenes, now)

  return pool[rotationIndex(now, skip, pool.length)]
}
