import { expect, test } from 'claude-code/testing'

import { checkColors } from './make-colors.js'
import { lookOf, paletteOf } from './palette'
import { activeWarning, asReport, glyphOf, reportOf, statusSegments, weatherCard } from './report'
import type { Report } from './report'
import { SCENES } from './scenes/registry'
import type { Season } from './scenes/types'
import { weatherBackdrop, fxOf, skyOf } from './fx'
import { normalise } from './weather'
import type { Raw } from './weather'
import { FORECAST, NOWCAST, STATION, WARNINGS } from './weather.fixtures'
import { isSunDown, parseQuiet, quietBackdrop, skyBackdrop, skyTimeAt } from './skytime'

// The moment the samples were recorded: 13:25 in Vienna, black ice warning on.
const NOW = Date.parse('2026-12-08T12:25Z')
const RAW: Raw = { station: STATION, nowcast: NOWCAST, forecast: FORECAST, warnings: WARNINGS }
const PALETTE = paletteOf('advent', 'day')

const SEASONS: Season[] = ['advent', 'silvester', 'drei-koenige', 'winter', 'fasching', 'spring', 'easter', 'late-spring', 'summer', 'early-autumn', 'rainy-autumn', 'halloween', 'birthday']
const PARTS = ['dawn', 'day', 'dusk', 'night'] as const

const report = (): Report => reportOf(normalise(RAW, NOW), NOW) as Report

test('the report keeps the temperature, the condition, four forecast steps and the warnings', () => {
  const r = report()

  expect(r.tempC).toBe(-2.6)
  expect(r.condition).toBe('snow')
  // Every 3 hours from now, labelled with the Vienna hour.
  expect(r.forecast.map(f => f.hour)).toEqual([16, 19, 22, 1])
  // 15:00 UTC is the end of a cloudy hour (sy 5) at 0.3 C.
  expect(r.forecast[0]).toEqual({ hour: 16, tempC: 0.3, condition: 'cloudy', isNight: false })
  // 22:00 in Vienna in December: the sun is down.
  expect(r.forecast[2]?.isNight).toBe(true)
  expect(r.warnings).toEqual([{ type: 'ice', level: 1, begin: Date.parse('2026-12-08T10:00Z'), end: Date.parse('2026-12-08T21:00Z') }])
  expect(reportOf(undefined, NOW)).toBeNull()
  // A stored value of the wrong shape counts as none.
  expect(asReport(r)).toBe(r)
  expect(asReport(0)).toBeNull()
  expect(asReport({ tempC: 1 })).toBeNull()
})

test('a warning counts only while it runs', () => {
  const r = report()

  expect(activeWarning(r, NOW)?.type).toBe('ice')
  expect(activeWarning(r, Date.parse('2026-12-08T09:00Z'))).toBeNull()
  expect(activeWarning(r, Date.parse('2026-12-08T21:00Z'))).toBeNull()
  expect(activeWarning(null, NOW)).toBeNull()
})

test('the status line: weather, a red warning marker, then the countdown', () => {
  const parts = statusSegments(report(), NOW, { countdown: 'Noch 17 Tage bis Weihnachten', event: null, columns: 120, palette: PALETTE })

  expect(parts.map(p => p.text)).toEqual(['❄ -3°C Grieskirchen', ' ⚠ Glatteis', ' · ', '🎄 Noch 17 Tage bis Weihnachten'])
  expect(parts[1]?.color).toBe('#ff5f5f')
  expect(parts[1]?.bold).toBe(true)
  expect(parts[3]?.color).toBe(PALETTE.accent)
  expect(parts[0]?.color).toBe(PALETTE.soft)
})

test('the status line without weather is the countdown alone, and narrow lines drop the town first', () => {
  const plain = statusSegments(null, NOW, { countdown: 'Noch 17 Tage bis Weihnachten', event: 'Weihnachtsdorf', columns: 80, palette: PALETTE })
  expect(plain.map(p => p.text)).toEqual(['🎄 Noch 17 Tage bis Weihnachten · Weihnachtsdorf'])

  const narrow = statusSegments(report(), NOW, { countdown: 'Noch 17 Tage bis Weihnachten', event: null, columns: 56, palette: PALETTE })
  expect(narrow.map(p => p.text)).toEqual(['❄ -3°C', ' ⚠ Glatteis', ' · ', '🎄 Noch 17 Tage bis Weihnachten'])

  const tiny = statusSegments(report(), NOW, { countdown: 'Noch 17 Tage bis Weihnachten', event: null, columns: 24, palette: PALETTE })
  // Too narrow for the countdown too: the warning stays.
  expect(tiny.map(p => p.text)).toEqual(['⚠ Glatteis'])
  // No warning: the countdown alone.
  const calm = { ...report(), warnings: [] }
  expect(statusSegments(calm, NOW, { countdown: 'Noch 17 Tage bis Weihnachten', event: null, columns: 24, palette: PALETTE }).map(p => p.text)).toEqual(['🎄 Noch 17 Tage bis Weihnachten'])
})

test('a long warning and a 3-digit countdown at 48 columns keep the red warning', () => {
  const storm: Report = { ...report(), condition: 'rain', tempC: 9, warnings: [{ type: 'thunderstorm', level: 2, begin: NOW - 1, end: NOW + 3_600_000 }] }
  const parts = statusSegments(storm, NOW, { countdown: 'Noch 164 Tage bis Weihnachten', event: null, columns: 48, palette: PALETTE })

  expect(parts.map(p => p.text)).toEqual(['⚠ Gewitter', ' · ', '🎄 Noch 164 Tage bis Weihnachten'])
  expect(parts[0]?.color).toBe('#ff5f5f')
})

test('old weather says so in the status line and on the card', () => {
  const stale = reportOf({ ...(normalise(RAW, NOW) as NonNullable<ReturnType<typeof normalise>>), isStale: true }, NOW) as Report

  expect(stale.isStale).toBe(true)
  expect(report().isStale).toBeUndefined()
  expect(statusSegments(stale, NOW, { countdown: 'Noch 17 Tage bis Weihnachten', event: null, columns: 120, palette: PALETTE })[0]?.text).toBe('❄ -3°C Grieskirchen (alt)')
  expect(weatherCard(stale, NOW, PALETTE, false)).toContain('>Schnee · alte Daten</text>')
})

test('clear sky shows the sun by day and the moon by night', () => {
  expect(glyphOf('clear', false)).toBe('☀')
  expect(glyphOf('clear', true)).toBe('☾')
  expect(glyphOf('storm', false)).toBe('⚡')
  expect(glyphOf('fog', true)).toBe('≋')
})

test('the weather card: temperature, condition, four forecast steps, the warning in red, kept small', () => {
  const card = weatherCard(report(), NOW, PALETTE, false)

  expect(card).toContain('class="wc"')
  expect(card).toContain('>-3°</text>')
  expect(card).toContain('>Schnee · Grieskirchen</text>')
  expect(card).toContain('>16:00</text>')
  expect(card).toContain('>01:00</text>')
  expect(card).toContain('>Glatteiswarnung</text>')
  expect(card).toContain('fill="#d23f4a"')
  expect(card).toContain(`stroke="${PALETTE.accent}"`)
  // It stays in the top right corner, away from the chat in the middle.
  expect(card).toContain('translate(1340 64)')
  expect(card.length).toBeLessThan(5000)
  // No warning once it is over, no card without weather.
  expect(weatherCard(report(), Date.parse('2026-12-08T22:00Z'), PALETTE, true)).not.toContain('warnung</text>')
  expect(weatherCard(null, NOW, PALETTE, false)).toBe('')
})

test('the workshop card sits on the wall below the sign and stays there in every window shape', () => {
  const card = weatherCard(report(), NOW, PALETTE, false, 'workshop')

  expect(card).toContain('translate(682 256)')
  expect(card).not.toContain('@media')
  // Other scenes still move the card with the window shape.
  expect(weatherCard(report(), NOW, PALETTE, false, 'village')).toContain('@media')
})

test('every scene with the real sky, the heaviest weather, the card and quiet hours stays a valid SVG under the engine limit', () => {
  const heavy = skyOf({ tempC: -8, condition: 'storm', precipMmH: 8, windKmh: 60, gustKmh: 90, windDeg: 270 })
  const card = weatherCard(report(), NOW, PALETTE, true)
  // 6 Jan 2027, 23:00 in Vienna: night, a holiday, a part moon (its shadow drawn), quiet hours.
  const st = skyTimeAt(Date.parse('2027-01-06T22:00Z'), parseQuiet(undefined))
  expect(st.part).toBe('night')
  expect(st.holiday).not.toBeNull()
  expect(st.quiet).toBe(true)
  expect((1 - Math.cos(2 * Math.PI * st.moon)) / 2).toBeLessThan(0.97)

  for (const scene of SCENES) {
    // The order register.tsx draws in.
    const sky = skyBackdrop(scene.backdrop({ fill: 80, local: null }), scene.id, st)
    const svg = weatherBackdrop(sky, fxOf(scene.id, heavy), scene.id, 999)
    const end = svg.lastIndexOf('</svg>')
    const withCard = quietBackdrop(`${svg.slice(0, end)}${card}${svg.slice(end)}`, st)

    expect(withCard.endsWith('</svg>')).toBe(true)
    expect(withCard.length).toBeLessThan(131_072)
  }
})

test('the palette follows the season and the day part', () => {
  // Advent by day keeps the gold the countdown always had.
  expect(paletteOf('advent', 'day').accent).toBe('#e3b23c')
  expect(paletteOf('halloween', 'day').accent).not.toBe(paletteOf('spring', 'day').accent)
  expect(paletteOf('summer', 'night').accent).not.toBe(paletteOf('summer', 'day').accent)
  expect(paletteOf('summer', 'dusk').accent).not.toBe(paletteOf('summer', 'dawn').accent)
  for (const season of SEASONS) {
    for (const part of PARTS) {
      expect(paletteOf(season, part).accent).toMatch(/^#[0-9a-f]{6}$/)
      expect(paletteOf(season, part).soft).toMatch(/^#[0-9a-f]{6}$/)
    }
  }
})

test('the desktop look for every season and day part paints: no line that stops Desktop', { timeoutMs: 60_000 }, () => {
  for (const season of SEASONS) {
    for (const part of PARTS) {
      const look = lookOf(season, part)

      expect(look.problems.filter(line => line.startsWith("Desktop won't paint"))).toEqual([])
      // Contrast notes still paint; only this line would stop Desktop.
      expect(checkColors(look.colors).filter(line => line.startsWith("Desktop won't paint"))).toEqual([])
    }
  }
  // The same season and part give the same object back (built once).
  expect(lookOf('winter', 'night')).toBe(lookOf('winter', 'night'))
})

test('a forecast hour after sunset shows the moon, also in the dusk; the card moves where a scene needs it', () => {
  // 15 Apr 2027: sunset in Grieskirchen at about 19:50 CEST; 20:00 is still civil dusk.
  const eight = Date.parse('2027-04-15T18:00Z')
  expect(isSunDown(eight)).toBe(true)
  expect(isSunDown(Date.parse('2027-04-15T12:00Z'))).toBe(false)
  const r = report()
  expect(weatherCard(r, NOW, PALETTE, false, 'living-room')).toContain('translate(925 110)')
  expect(weatherCard(r, NOW, PALETTE, false, 'village')).toContain('translate(1340 64)')
})
