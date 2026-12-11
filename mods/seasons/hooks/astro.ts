// Sun times and moon phase, computed locally. Pure functions, no network.

// Grieskirchen town centre (de.wikipedia: 48° 14' 6" N, 13° 49' 55" E).
export const GRIESKIRCHEN = { lat: 48.235, lon: 13.832 } as const

const RAD = Math.PI / 180
const DAY_MS = 86_400_000
// 2000-01-01 12:00 UTC (J2000), in ms.
const J2000_MS = Date.UTC(2000, 0, 1, 12)

const daysSinceJ2000 = (ms: number): number => (ms - J2000_MS) / DAY_MS
const wrap360 = (deg: number): number => ((deg % 360) + 360) % 360

export type SunTimes = {
  // ISO times in UTC; undefined when the sun does not cross that height that day.
  dawn?: string
  sunrise?: string
  sunset?: string
  dusk?: string
}

// Solar noon (ms) and declination (rad) for the day around `noonGuess`,
// after the NOAA sunrise equation.
const solar = (noonGuess: number, lon: number): { noon: number; decl: number } => {
  const n = Math.round(daysSinceJ2000(noonGuess) + lon / 360)
  const meanNoon = n - lon / 360
  const m = wrap360(357.5291 + 0.98560028 * meanNoon) * RAD
  const centre = 1.9148 * Math.sin(m) + 0.02 * Math.sin(2 * m) + 0.0003 * Math.sin(3 * m)
  const eclLon = wrap360(m / RAD + centre + 180 + 102.9372) * RAD
  const transit = meanNoon + 0.0053 * Math.sin(m) - 0.0069 * Math.sin(2 * eclLon)
  const decl = Math.asin(Math.sin(eclLon) * Math.sin(23.4397 * RAD))

  return { noon: J2000_MS + transit * DAY_MS, decl }
}

// Half the time (ms) the sun spends above `altitude` degrees, or undefined.
const halfArc = (altitude: number, lat: number, decl: number): number | undefined => {
  const cos = (Math.sin(altitude * RAD) - Math.sin(lat * RAD) * Math.sin(decl)) / (Math.cos(lat * RAD) * Math.cos(decl))

  return cos < -1 || cos > 1 ? undefined : (Math.acos(cos) / (2 * Math.PI)) * DAY_MS
}

const iso = (ms: number | undefined): string | undefined => (ms === undefined ? undefined : new Date(ms).toISOString())

// Sun times for the UTC calendar day of `ms` (fine for Austria, which is
// UTC+1/+2). Sunrise and sunset at -0.833 deg, dawn and dusk (civil) at -6 deg.
export const sunTimes = (ms: number, lat: number = GRIESKIRCHEN.lat, lon: number = GRIESKIRCHEN.lon): SunTimes => {
  const day = new Date(ms)
  const { noon, decl } = solar(Date.UTC(day.getUTCFullYear(), day.getUTCMonth(), day.getUTCDate(), 12), lon)
  const rise = halfArc(-0.833, lat, decl)
  const civil = halfArc(-6, lat, decl)

  return {
    dawn: iso(civil === undefined ? undefined : noon - civil),
    sunrise: iso(rise === undefined ? undefined : noon - rise),
    sunset: iso(rise === undefined ? undefined : noon + rise),
    dusk: iso(civil === undefined ? undefined : noon + civil),
  }
}

// True between sunrise and sunset of that day.
export const isDaylight = (ms: number, lat: number = GRIESKIRCHEN.lat, lon: number = GRIESKIRCHEN.lon): boolean => {
  const { sunrise, sunset } = sunTimes(ms, lat, lon)

  return sunrise !== undefined && sunset !== undefined && ms >= Date.parse(sunrise) && ms < Date.parse(sunset)
}

export type MoonPhaseName =
  | 'new'
  | 'waxing-crescent'
  | 'first-quarter'
  | 'waxing-gibbous'
  | 'full'
  | 'waning-gibbous'
  | 'last-quarter'
  | 'waning-crescent'

export type MoonPhase = {
  // 0 new moon, 0.25 first quarter, 0.5 full, 0.75 last quarter.
  phase: number
  // Lit part of the disc, 0 to 1.
  illumination: number
  name: MoonPhaseName
}

const NAMES: MoonPhaseName[] = [
  'new',
  'waxing-crescent',
  'first-quarter',
  'waxing-gibbous',
  'full',
  'waning-gibbous',
  'last-quarter',
  'waning-crescent',
]

// Moon phase from the sun's and moon's ecliptic longitudes, with the main
// terms of the moon's orbit (Meeus, ch. 47). Good to about an hour.
export const moonPhase = (ms: number): MoonPhase => {
  const d = daysSinceJ2000(ms)
  const sunM = wrap360(357.5291 + 0.98560028 * d) * RAD
  const sunLon = wrap360(280.4665 + 0.98564736 * d + 1.9148 * Math.sin(sunM) + 0.02 * Math.sin(2 * sunM))
  const moonL = 218.3165 + 13.17639648 * d
  const moonM = wrap360(134.9634 + 13.06499295 * d) * RAD
  const elong = wrap360(297.8502 + 12.19074912 * d) * RAD
  const arg = wrap360(93.272 + 13.22935024 * d) * RAD
  const moonLon = wrap360(
    moonL +
      6.289 * Math.sin(moonM) +
      1.274 * Math.sin(2 * elong - moonM) +
      0.658 * Math.sin(2 * elong) +
      0.214 * Math.sin(2 * moonM) -
      0.186 * Math.sin(sunM) -
      0.114 * Math.sin(2 * arg),
  )
  const angle = wrap360(moonLon - sunLon)
  const phase = angle / 360

  return {
    phase,
    illumination: (1 - Math.cos(angle * RAD)) / 2,
    name: NAMES[Math.round(phase * 8) % 8] ?? 'new',
  }
}
