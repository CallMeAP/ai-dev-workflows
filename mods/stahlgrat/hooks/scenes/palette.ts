// STAHLGRAT colours, from the GDD styles (build/src46/00-head.html) and the logo.
// Shared by all scenes: add colours here only when two scenes need them.
import type { LocalTime } from './types'

// The two blocs. Use them as small accents: a stripe, a marker, a tracer tint.
export const PAX = '#3FA7C9'
export const GEC = '#C8553D'
// Softer versions for glows and lit edges.
export const PAX_SOFT = '#8fd0e6'
export const GEC_SOFT = '#e59a86'

// Hull paint (GDD 4.3): PAX sand and tan, GEC olive and darker green. Light, base, shade.
export const PAX_HULL = ['#d6c191', '#C2A878', '#8E7D5B'] as const
export const GEC_HULL = ['#6f7a4f', '#4F5B3A', '#3C4233'] as const
// Tracks, tyres, gun barrels, rotor blades.
export const TRACK = '#2B2D29'
export const BARREL = '#5d5f57'

// Steel greys, dark to light: the logo ridge is STEEL[5].
export const STEEL = ['#141512', '#1D1E1C', '#22231f', '#2E3328', '#5d5f57', '#c9ccc6'] as const
export const TEXT = '#e9e6dc'
export const MUTED = '#9a9c94'

// Sky rows by day part, top to horizon (6 shades: pick by row).
export const SKY = {
  day: ['#3a3f45', '#434a52', '#4d555e', '#58616a', '#636c74', '#6e777e'],
  dusk: ['#24262e', '#2e2e36', '#3c3538', '#4f3f3a', '#6a4c3e', '#8a5a40'],
  night: ['#0e0f12', '#121418', '#16191d', '#1a1e22', '#1e2328', '#23292e'],
} as const

// Ground.
export const SAND = ['#d8c49a', '#C2A878', '#a8905f', '#8E7D5B'] as const
export const MUD = ['#7B6D50', '#5E4E38', '#4A3530'] as const
export const TUNDRA = ['#6b6f55', '#4E5440', '#3a3f30'] as const
export const CONCRETE = ['#a8a496', '#8c897d', '#6b685f'] as const
export const WATER = ['#3d5f6e', '#2f4d5a', '#243c47', '#1b2e37'] as const
export const FOAM = '#cfe3e8'

// Effects. Flashes are stylised light, never fire on people.
export const FLASH = '#fff1c2'
export const FLASH_HOT = '#E8B923'
export const FIRE = '#E0582C'
export const TRACER_PAX = '#a8e6f7'
export const TRACER_GEC = '#ffb27a'
// Smoke, fresh (dark) to old (light and thin).
export const SMOKE = ['#3a3b36', '#4a4b45', '#5d5f57', '#76786f', '#8f9188'] as const
// Lights on posts, windows and range lamps.
export const LAMP = '#ffd36b'

export type DayPart = 'day' | 'dusk' | 'night'

// The day part for a local time; null (tests) is day.
export const dayPart = (local: LocalTime | null): DayPart => {
  if (local === null) {
    return 'day'
  }
  const h = local.hour

  return h >= 8 && h < 16 ? 'day' : (h >= 6 && h < 8) || (h >= 16 && h < 19) ? 'dusk' : 'night'
}

// The sky colour of row r of n rows above the horizon.
export const skyOf = (part: DayPart, r: number, n: number): string => {
  const shades = SKY[part]

  return shades[n <= 1 ? shades.length - 1 : Math.round((r * (shades.length - 1)) / (n - 1))] as string
}

// The bloc colours for a side.
export type Bloc = 'pax' | 'gec'
export const blocOf = (bloc: Bloc) =>
  bloc === 'pax'
    ? { accent: PAX, soft: PAX_SOFT, hull: PAX_HULL, tracer: TRACER_PAX }
    : { accent: GEC, soft: GEC_SOFT, hull: GEC_HULL, tracer: TRACER_GEC }

// Mixes two #rrggbb colours; amount 0 is a, 1 is b.
export const mix = (a: string, b: string, amount: number): string => {
  const x = Number.parseInt(a.slice(1), 16)
  const y = Number.parseInt(b.slice(1), 16)
  const channel = (shift: number): string =>
    Math.round(((x >> shift) & 255) + (((y >> shift) & 255) - ((x >> shift) & 255)) * amount)
      .toString(16)
      .padStart(2, '0')

  return `#${channel(16)}${channel(8)}${channel(0)}`
}
