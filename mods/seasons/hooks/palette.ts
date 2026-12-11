// Accent colours by season and day part: for what the mod draws in the
// terminal (the status line) and for the desktop look's accent.
import type { ThemeColors } from 'claude-code'

import { makeColors } from './make-colors.js'
import type { Season } from './scenes/types'
import type { DayPart } from './skytime'

export type Palette = {
  // The main accent: the countdown, the card's edge, the desktop accent.
  accent: string
  // A softer one beside it: the weather in the status line.
  soft: string
}

// The season's own colour by day.
const SEASON_ACCENT: Record<Season, string> = {
  advent: '#e3b23c',
  silvester: '#e8c15a',
  'drei-koenige': '#d9a441',
  winter: '#7fb6e6',
  fasching: '#e0559f',
  spring: '#78c25a',
  easter: '#b48ad8',
  'late-spring': '#9ccf4a',
  summer: '#f2b632',
  'early-autumn': '#e08f3a',
  'rainy-autumn': '#7fa3c4',
  halloween: '#ff8a24',
  birthday: '#ff73ad',
}

// How the day part moves the colour: rose at dawn, amber at dusk, a cooler
// blue at night.
const PART_SHIFT: Record<DayPart, [string, number]> = {
  dawn: ['#ff9fb8', 0.25],
  day: ['#ffffff', 0],
  dusk: ['#ffa24a', 0.25],
  night: ['#7d8fe0', 0.3],
}

const mix = (hex: string, to: string, amount: number): string => {
  const a = Number.parseInt(hex.slice(1), 16)
  const b = Number.parseInt(to.slice(1), 16)
  const channel = (shift: number) => {
    const x = (a >> shift) & 255
    const y = (b >> shift) & 255

    return Math.round(x + (y - x) * amount)
      .toString(16)
      .padStart(2, '0')
  }

  return `#${channel(16)}${channel(8)}${channel(0)}`
}

export const paletteOf = (season: Season, part: DayPart): Palette => {
  const [to, amount] = PART_SHIFT[part]
  const accent = mix(SEASON_ACCENT[season], to, amount)

  return { accent, soft: mix(accent, '#e8ecf5', 0.45) }
}

// The desktop look: the Christmas night surfaces, with the accent of the
// season and day part. Built once per pair.
const looks = new Map<string, { colors: ThemeColors; problems: string[] }>()

export const lookOf = (season: Season, part: DayPart): { colors: ThemeColors; problems: string[] } => {
  const key = `${season}|${part}`
  const known = looks.get(key)

  if (known !== undefined) {
    return known
  }
  const { theme, problems } = makeColors({
    label: `Seasons ${season} ${part}`,
    only: 'dark',
    roles: { accent: paletteOf(season, part).accent, danger: '#d23f4a', success: '#3f9a5f', warning: '#e08a3a', pro: '#9a76d6' },
    dark: {
      gray: {
        anchors: {
          'surface-0': '#121831',
          'surface-1': '#171e3a',
          'surface-2': '#1c2443',
          'surface-3': '#1e2646',
          'text-primary': '#eef2fb',
          'text-secondary': '#c9d1e6',
          'text-muted': '#a5afcb',
        },
      },
    },
  })
  const look = { colors: theme, problems }

  looks.set(key, look)

  return look
}
