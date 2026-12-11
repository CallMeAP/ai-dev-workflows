// The weather as words and a small card: the status line entry next to the
// Christmas countdown, and the weather card in the top right corner of the
// desktop backdrop. Pure functions: the caller passes the time.
import { viennaTime } from './calendar'
import type { Palette } from './palette'
import { CARD_SPOTS, CARD_STILL } from './places'
import { dayPartAt, isSunDown } from './skytime'
import type { Condition, Weather, WarningType } from './weather'

const HOUR_MS = 3_600_000
const TOWN = 'Grieskirchen'

// What the status line and the card need, small enough to keep in $.state.
export type Report = {
  tempC: number
  condition: Condition
  // Every 3 hours from now: the Vienna hour, temperature, condition and
  // whether the sun is down then.
  forecast: { hour: number; tempC: number; condition: Condition; isNight: boolean }[]
  // Warnings not yet over, most severe first; begin and end in ms.
  warnings: { type: WarningType; level: 1 | 2 | 3; begin: number; end: number }[]
  // True when the last fetch failed and the data is older than 15 minutes.
  isStale?: boolean
}

export const reportOf = (w: (Weather & { isStale?: boolean }) | null | undefined, now: number): Report | null => {
  if (w === null || w === undefined || typeof w.tempC !== 'number') {
    return null
  }
  const ahead = (w.forecast ?? []).filter(f => Date.parse(f.time) > now)
  const forecast = [2, 5, 8, 11].flatMap(i => {
    const f = ahead[i]
    if (f === undefined) return []
    const at = Date.parse(f.time)

    return [{ hour: viennaTime(at).hour, tempC: f.tempC, condition: f.condition, isNight: isSunDown(at) }]
  })
  const warnings = (w.warnings ?? [])
    .slice(0, 3)
    .map(x => ({ type: x.type, level: x.level, begin: Date.parse(x.begin), end: Date.parse(x.end) }))

  return { tempC: w.tempC, condition: w.condition, forecast, warnings, ...(w.isStale === true ? { isStale: true } : {}) }
}

// A stored value as a report, or null when it has the wrong shape (an
// older version's value, or none).
export const asReport = (value: unknown): Report | null => {
  const r = value as Report | null

  return r !== null && typeof r === 'object' && typeof r.tempC === 'number' && Array.isArray(r.forecast) && Array.isArray(r.warnings) ? r : null
}

// The most severe warning running at `now`, or null.
export const activeWarning = (r: Report | null, now: number): Report['warnings'][number] | null =>
  r?.warnings.find(x => x.begin <= now && now < x.end) ?? null

export const WARNING_NAMES: Record<WarningType, string> = {
  storm: 'Sturm',
  rain: 'Starkregen',
  snow: 'Schnee',
  ice: 'Glatteis',
  thunderstorm: 'Gewitter',
  heat: 'Hitze',
  cold: 'Kälte',
}

const CONDITION_NAMES: Record<Condition, string> = {
  clear: 'Klar',
  cloudy: 'Bewölkt',
  rain: 'Regen',
  snow: 'Schnee',
  sleet: 'Schneeregen',
  storm: 'Sturm',
  fog: 'Nebel',
}

// One glyph for the condition in the status line.
export const glyphOf = (c: Condition, isNight: boolean): string =>
  ({ clear: isNight ? '☾' : '☀', cloudy: '☁', rain: '☂', snow: '❄', sleet: '❄', storm: '⚡', fog: '≋' })[c]

// A temperature in whole degrees, never '-0'.
const degrees = (t: number): string => `${Math.round(t) + 0}`

// ---------- the status line ----------

export type Segment = { text: string; color: string; bold?: boolean }

// The terminal's red for the warning marker.
export const WARN_RED = '#ff5f5f'

// Cells a text takes: emoji and symbols take two, to be safe.
const width = (text: string): number => {
  let n = 0
  for (const ch of text) {
    const code = ch.codePointAt(0) ?? 0
    n += code >= 0x2600 && code <= 0x27bf ? 2 : code >= 0x1f000 ? 2 : 1
  }

  return n
}

// Weather, a red warning marker, then the countdown (and an event). Parts
// are dropped from the front when the line is too wide: first the town,
// then the weather, then the countdown; the warning stays to the last.
export const statusSegments = (
  r: Report | null,
  now: number,
  opts: { countdown: string; event: string | null; columns: number; palette: Palette },
): Segment[] => {
  const tail: Segment = { text: `🎄 ${opts.countdown}${opts.event === null ? '' : ` · ${opts.event}`}`, color: opts.palette.accent }

  if (r === null) {
    return [tail]
  }
  const glyph = glyphOf(r.condition, dayPartAt(now) === 'night')
  const warning = activeWarning(r, now)
  const marker: Segment[] = warning === null ? [] : [{ text: ` ⚠ ${WARNING_NAMES[warning.type]}`, color: WARN_RED, bold: true }]
  // Old data says so.
  const old = r.isStale === true ? ' (alt)' : ''
  const line = (town: boolean): Segment[] => [
    { text: `${glyph} ${degrees(r.tempC)}°C${town ? ` ${TOWN}` : ''}${old}`, color: opts.palette.soft },
    ...marker,
    { text: ' · ', color: opts.palette.soft },
    tail,
  ]
  // Without the weather: the warning (no leading space), then the countdown.
  const bare: Segment[] = marker.map(m => ({ ...m, text: m.text.trimStart() }))
  const fallbacks = bare.length === 0 ? [] : [[...bare, { text: ' · ', color: opts.palette.soft }, tail], bare]
  const fits = (parts: Segment[]) => parts.reduce((n, p) => n + width(p.text), 0) <= opts.columns

  return [line(true), line(false), ...fallbacks].find(fits) ?? (bare.length === 0 ? [tail] : bare)
}

// ---------- the desktop card ----------

const CLOUD = 'M-11 6h22a7 7 0 0 0 0-14a9 9 0 0 0-17-3a7 7 0 0 0-5 17z'

// A small vector icon, about 32 units wide, centred on 0 0.
const icon = (c: Condition, isNight: boolean): string => {
  const sun =
    '<circle r="8" fill="#f6c945"/>' +
    Array.from({ length: 8 }, (_, i) => {
      const a = (i * Math.PI) / 4
      const [x1, y1, x2, y2] = [11 * Math.cos(a), 11 * Math.sin(a), 15 * Math.cos(a), 15 * Math.sin(a)].map(v => Math.round(v))

      return `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}"/>`
    }).join('')
  const cloud = (fill: string) => `<path d="${CLOUD}" fill="${fill}"/>`
  const drops = (n: number, color: string) =>
    Array.from({ length: n }, (_, i) => `<line x1="${-6 + i * 6}" y1="9" x2="${-8 + i * 6}" y2="15" stroke="${color}" stroke-width="2" stroke-linecap="round"/>`).join('')
  const flakes = (n: number, dx = 0) => Array.from({ length: n }, (_, i) => `<circle cx="${dx - 6 + i * 6}" cy="${12 + (i % 2) * 2}" r="1.8" fill="#f4f8ff"/>`).join('')

  switch (c) {
    case 'clear':
      return isNight ? '<path d="M4-12a12 12 0 1 0 8 20a10 10 0 0 1-8-20z" fill="#e9e4c8"/>' : `<g stroke="#f6c945" stroke-width="2" stroke-linecap="round">${sun}</g>`
    case 'cloudy':
      return cloud('#c9d1e6')
    case 'rain':
      return cloud('#aeb8d2') + drops(3, '#7fb6e6')
    case 'snow':
      return cloud('#c9d1e6') + flakes(3)
    case 'sleet':
      return cloud('#b8c2da') + drops(1, '#7fb6e6') + flakes(2, 6)
    case 'storm':
      return cloud('#8f98b3') + '<path d="M1 5l-5 7h4l-3 7l8-9h-4l3-5z" fill="#f6c945"/>'
    case 'fog':
      return '<g stroke="#c9d1e6" stroke-width="3" stroke-linecap="round"><line x1="-12" y1="-6" x2="12" y2="-6"/><line x1="-9" y1="1" x2="14" y2="1"/><line x1="-14" y1="8" x2="9" y2="8"/></g>'
  }
}

// The card shifts left on narrower windows and down on very wide ones, so
// the slice of the 1600 x 900 scene that shows always holds it; it hides
// where none would fit.
const CARD_STYLE =
  '<style>' +
  '.wc{transform:translate(0px,0px)}' +
  '@media (max-aspect-ratio: 16/9){.wc{transform:translate(-80px,0px)}}' +
  '@media (max-aspect-ratio: 8/5){.wc{transform:translate(-170px,0px)}}' +
  '@media (max-aspect-ratio: 7/5){.wc{transform:translate(-260px,0px)}}' +
  '@media (max-aspect-ratio: 6/5){.wc{display:none}}' +
  '@media (min-aspect-ratio: 16/9){.wc{transform:translate(0px,50px)}}' +
  '@media (min-aspect-ratio: 2/1){.wc{transform:translate(0px,117px)}}' +
  '@media (min-aspect-ratio: 12/5){.wc{transform:translate(0px,183px)}}' +
  '@media (min-aspect-ratio: 3/1){.wc{display:none}}' +
  '</style>'

const two = (n: number): string => `${n}`.padStart(2, '0')

// The card as SVG to put in before the backdrop's closing tag, or '' without
// weather. 236 units wide, top right, behind the chat panels; `id` names the
// scene, for the few that need the card somewhere else.
export const weatherCard = (r: Report | null, now: number, palette: Palette, isNight: boolean, id = ''): string => {
  if (r === null) {
    return ''
  }
  const warning = activeWarning(r, now)
  const height = warning === null ? 160 : 196
  const forecast = r.forecast
    .map((f, i) => {
      const x = 30 + i * 58

      return (
        `<text x="${x}" y="114" text-anchor="middle" font-size="12" fill="#a5afcb">${two(f.hour)}:00</text>` +
        `<g transform="translate(${x} 128) scale(.55)">${icon(f.condition, f.isNight === true)}</g>` +
        `<text x="${x}" y="150" text-anchor="middle" font-size="14" fill="#eef2fb">${degrees(f.tempC)}°</text>`
      )
    })
    .join('')
  const alert =
    warning === null
      ? ''
      : `<rect x="12" y="160" width="212" height="26" rx="8" fill="#d23f4a"/>` +
        `<text x="118" y="178" text-anchor="middle" font-size="14" font-weight="bold" fill="#ffffff">${WARNING_NAMES[warning.type]}warnung</text>`

  const [x, y] = CARD_SPOTS[id] ?? [1340, 64]

  return (
    `<g class="wc" pointer-events="none">${CARD_STILL.has(id) ? '' : CARD_STYLE}<g transform="translate(${x} ${y})" font-family="sans-serif">` +
    `<rect width="236" height="${height}" rx="14" fill="#121831" fill-opacity=".78" stroke="${palette.accent}" stroke-opacity=".6" stroke-width="1.5"/>` +
    `<g transform="translate(36 42)">${icon(r.condition, isNight)}</g>` +
    `<text x="70" y="52" font-size="34" font-weight="bold" fill="#eef2fb">${degrees(r.tempC)}°</text>` +
    `<text x="70" y="74" font-size="13" fill="#c9d1e6">${CONDITION_NAMES[r.condition]} · ${r.isStale === true ? 'alte Daten' : TOWN}</text>` +
    `<line x1="14" y1="90" x2="222" y2="90" stroke="${palette.accent}" stroke-opacity=".35"/>` +
    forecast +
    alert +
    '</g></g>'
  )
}

// Puts the card in just before the backdrop's closing tag.
export const withCard = (svg: string, card: string): string => {
  const end = svg.lastIndexOf('</svg>')

  return card === '' || end < 0 ? svg : `${svg.slice(0, end)}${card}${svg.slice(end)}`
}
