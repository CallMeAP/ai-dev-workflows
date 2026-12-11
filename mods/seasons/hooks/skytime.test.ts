import { expect, test } from 'claude-code/testing'

import { moonPhase, sunTimes } from './astro'
import { viennaTime } from './calendar'
import { fxOf, weatherBand } from './fx'
import { SCENES } from './scenes/registry'
import { DAY_SKY_BEFORE, MOONS as MOON_SPOTS } from './places'
import type { BandRow, Cell, LocalTime } from './scenes/types'
import {
  dayPartAt,
  holidayOf,
  isQuiet,
  MOON_EMOJI,
  moonShadow,
  parseQuiet,
  quietBackdrop,
  quietBand,
  sceneClock,
  skyBackdrop,
  skyBand,
  skyTimeAt,
  sunClock,
} from './skytime'
import type { SkyTime } from './skytime'

// Vienna local time to UTC ms (CET in winter, CEST in summer).
const at = (y: number, mo: number, d: number, h: number, mi = 0): number => {
  const guess = Date.UTC(y, mo - 1, d, h - 1, mi)
  const local = viennaTime(guess)
  return local.hour === h ? guess : guess - 3_600_000
}
const date = (y: number, mo: number, d: number): LocalTime => ({ year: y, month: mo, day: d, hour: 12, minute: 0 })
const BASE: SkyTime = { part: 'day', moon: 0.5, moonName: 'full', holiday: null, quiet: false }

test('the day part follows the Grieskirchen sun: 9 Dec 2026 and 20 Jul 2027', () => {
  // 9 Dec: civil dawn about 07:05, sunrise 07:43, sunset 16:10, civil dusk 16:46.
  expect(dayPartAt(at(2026, 12, 9, 3))).toBe('night')
  expect(dayPartAt(at(2026, 12, 9, 7, 20))).toBe('dawn')
  expect(dayPartAt(at(2026, 12, 9, 8, 5))).toBe('dawn')
  expect(dayPartAt(at(2026, 12, 9, 12))).toBe('day')
  expect(dayPartAt(at(2026, 12, 9, 15, 50))).toBe('dusk')
  expect(dayPartAt(at(2026, 12, 9, 16, 30))).toBe('dusk')
  expect(dayPartAt(at(2026, 12, 9, 17, 30))).toBe('night')
  // 20 Jul: sunset about 20:58 CEST, so 20:00 is still day and 21:10 dusk.
  expect(dayPartAt(at(2027, 7, 20, 20))).toBe('day')
  expect(dayPartAt(at(2027, 7, 20, 21, 10))).toBe('dusk')
  expect(dayPartAt(at(2027, 7, 20, 22, 30))).toBe('night')
})

test('the sun clock puts sunrise at 06:30 and sunset at 19:30, keeps the date and runs forward', () => {
  const day = Date.UTC(2026, 11, 9, 11)
  const t = sunTimes(day)
  const rise = sunClock(Date.parse(t.sunrise ?? ''))
  const set = sunClock(Date.parse(t.sunset ?? ''))
  expect([rise.hour, rise.minute]).toEqual([6, 30])
  expect([set.hour, set.minute]).toEqual([19, 30])
  // Civil dusk reads 21:00, so every scene shows its night from then on.
  expect(sunClock(Date.parse(t.dusk ?? '')).hour).toBe(21)
  expect(set.day).toBe(9)
  // In December a scene shows evening light at 15:30 and night at 17:30.
  const afternoon = sunClock(at(2026, 12, 9, 15, 30))
  expect(afternoon.hour).toBeGreaterThanOrEqual(17)
  expect(afternoon.hour).toBeLessThan(20)
  expect(sunClock(at(2026, 12, 9, 17, 30)).hour).toBeGreaterThanOrEqual(20)
  // Midnight to midnight it only goes forward (apart from the wrap at 24:00).
  let last = -1
  let wraps = 0
  for (let m = 0; m < 24 * 60; m += 10) {
    const s = sunClock(at(2026, 12, 9, 0) + m * 60_000)
    const now = s.hour * 60 + s.minute
    if (now < last) wraps += 1
    last = now
  }
  expect(wraps).toBeLessThanOrEqual(1)
  // Scenes with their own clock keep the wall clock.
  expect(sceneClock('village', at(2026, 12, 9, 15, 30))).toEqual(viennaTime(at(2026, 12, 9, 15, 30)))
  expect(sceneClock('golden-forest', at(2026, 12, 9, 15, 30))).toEqual(afternoon)
})

test('all 13 Austrian public holidays, fixed and movable (Easter 2027 is 28 March)', () => {
  const want: [number, number, number, string][] = [
    [2027, 1, 1, 'Neujahr'],
    [2027, 1, 6, 'Heilige Drei Könige'],
    [2027, 3, 29, 'Ostermontag'],
    [2027, 5, 1, 'Staatsfeiertag'],
    [2027, 5, 6, 'Christi Himmelfahrt'],
    [2027, 5, 17, 'Pfingstmontag'],
    [2027, 5, 27, 'Fronleichnam'],
    [2027, 8, 15, 'Mariä Himmelfahrt'],
    [2027, 10, 26, 'Nationalfeiertag'],
    [2027, 11, 1, 'Allerheiligen'],
    [2026, 12, 8, 'Mariä Empfängnis'],
    [2026, 12, 25, 'Christtag'],
    [2026, 12, 26, 'Stefanitag'],
  ]
  for (const [y, m, d, name] of want) expect(holidayOf(date(y, m, d))?.name, `${y}-${m}-${d}`).toBe(name)
  // Easter Sunday, Christmas Eve and an ordinary day are not public holidays.
  for (const [y, m, d] of [[2027, 3, 28], [2026, 12, 24], [2026, 12, 9]] as const) expect(holidayOf(date(y, m, d))).toBeNull()
  // 2026: Easter 5 April, so Fronleichnam is 4 June.
  expect(holidayOf(date(2026, 6, 4))?.id).toBe('fronleichnam')
})

test('quiet hours: default 22:00-07:00, own ranges, over midnight or not, and off', () => {
  const q = parseQuiet(undefined)
  const t = (hour: number, minute = 0): LocalTime => ({ year: 2026, month: 12, day: 9, hour, minute })
  expect(isQuiet(t(22), q)).toBe(true)
  expect(isQuiet(t(3), q)).toBe(true)
  expect(isQuiet(t(6, 59), q)).toBe(true)
  expect(isQuiet(t(7), q)).toBe(false)
  expect(isQuiet(t(21, 59), q)).toBe(false)
  const lunch = parseQuiet('12:30-13:15')
  expect(isQuiet(t(12, 45), lunch)).toBe(true)
  expect(isQuiet(t(13, 15), lunch)).toBe(false)
  expect(parseQuiet('off')).toBeNull()
  expect(isQuiet(t(23), parseQuiet('off'))).toBe(false)
  // Nonsense falls back to the default.
  expect(parseQuiet('25:00-99')).toEqual(q)
})

test('the moon emoji and the phase shadow follow the real moon', () => {
  // Full moon 24 Dec 2026 about 01:28 UTC; new moon 9 Dec 2026 about 00:52 UTC.
  expect(skyTimeAt(Date.UTC(2026, 11, 24, 1), null).moonName).toBe('full')
  expect(skyTimeAt(Date.UTC(2026, 11, 9, 1), null).moonName).toBe('new')
  // Waxing: dark on the left, so the shadow's first arc runs down the left side.
  expect(moonShadow(100, 100, 50, 0.1)).toMatch(/^M100 50A50 50 0 0 0 100 150/)
  // Waning: dark on the right.
  expect(moonShadow(100, 100, 50, 0.9)).toMatch(/^M100 50A50 50 0 0 1 100 150/)
  // Half moon: the line between light and dark is straight.
  expect(moonShadow(100, 100, 50, 0.25)).toContain('A0 50')

  const village = SCENES.find(scene => scene.id === 'village')!
  const svg = village.backdrop({ fill: 40, local: null })
  expect(skyBackdrop(svg, 'village', { ...BASE, part: 'night', moon: 0.1, moonName: 'waxing-crescent' })).toContain('class="st-moon"')
  expect(skyBackdrop(svg, 'village', { ...BASE, part: 'night' })).not.toContain('st-moon')
})

const MOONS = ['🌙', '🌕', ...Object.values(MOON_EMOJI)]

test('every scene\'s band keeps its shape under every sky: width, wide glyphs, keys, backgrounds', { timeoutMs: 30_000 }, () => {
  const problems: string[] = []
  const fail = (what: string) => problems.length < 20 && problems.push(what)
  const skies: SkyTime[] = [
    BASE,
    { ...BASE, part: 'dawn', moon: 0.1, moonName: 'waxing-crescent', holiday: { id: 'christtag', name: 'Christtag' } },
    { ...BASE, part: 'dusk', moon: 0.75, moonName: 'last-quarter', quiet: true },
    { ...BASE, part: 'night', moon: 0, moonName: 'new', holiday: { id: 'nationalfeiertag', name: 'Nationalfeiertag' }, quiet: true },
  ]
  for (const scene of SCENES) {
    for (const st of skies) {
      for (const [columns, maxRows, tick] of [[40, 3, 0], [130, 8, 37], [80, 5, 211]] as const) {
        const rows = scene.band({ columns, maxRows, tick, step: Math.floor(tick / 4), phase: 0, fill: 40, local: null })
        if (rows === null) continue
        const out = quietBand(skyBand(rows, scene.id, st), st)
        const where = `${scene.id} ${st.part} ${columns}x${maxRows}`
        if (out.length !== rows.length) fail(`${where}: rows`)
        out.forEach((row, r) => {
          const before = rows[r] as BandRow
          if (row.key !== before.key) fail(`${where}: key`)
          if (row.cells.length !== columns) fail(`${where}: width ${row.cells.length}`)
          row.cells.forEach((cell, c) => {
            const was = before.cells[c] as Cell
            // '' stays '' and a wide glyph stays a wide glyph; only a moon taken away by day becomes two blanks.
            const moonGone = cell.ch === ' ' && (MOONS.includes(was.ch) || (was.ch === '' && MOONS.includes(before.cells[c - 1]?.ch ?? '')))
            if ((was.ch === '') !== (cell.ch === '') && !moonGone) fail(`${where}: wide glyph split at ${r},${c}`)
            if (cell.ch !== was.ch && was.ch !== ' ' && !(was.ch in { '🌙': 1, '🌕': 1 }) && !moonGone && was.star !== true) fail(`${where}: ${r},${c} ${was.ch} became ${cell.ch}`)
            if (was.bg !== undefined && cell.bg === undefined) fail(`${where}: lost background at ${r},${c}`)
          })
        })
      }
    }
  }
  expect(problems).toEqual([])
})

test('the band: dusk tints the sky, a night scene by day loses its stars, holidays hang a pennant, quiet dims', () => {
  const village = SCENES.find(scene => scene.id === 'village')!
  const rows = village.band({ columns: 80, maxRows: 8, tick: 40, step: 10, phase: 0, fill: 40, local: null })!
  const top = (out: BandRow[]) => out[0]!.cells.map(cell => cell.bg).join()
  const text = (out: BandRow[]) => out.map(row => row.cells.map(cell => cell.ch).join('')).join('\n')

  // Without anything to add the rows come back as they were.
  expect(skyBand(rows, 'village', { ...BASE, part: 'night' })).toEqual(rows)
  expect(quietBand(rows, BASE)).toEqual(rows)

  expect(top(skyBand(rows, 'village', { ...BASE, part: 'dusk' }))).not.toBe(top(rows))
  // The bottom row (the ground) keeps its colours at dusk.
  expect(skyBand(rows, 'village', { ...BASE, part: 'dusk' }).at(-1)).toEqual(rows.at(-1))

  // The cells the village marked as stars are blank by day.
  const starAt = rows.flatMap((row, r) => row.cells.flatMap((cell, c) => (cell.star === true ? [[r, c] as const] : [])))
  expect(starAt.length).toBeGreaterThan(0)
  const byDay = skyBand(rows, 'village', BASE)
  expect(starAt.filter(([r, c]) => byDay[r]!.cells[c]!.ch !== ' ')).toEqual([])
  // Night sky cells take the full day light in the low rows too; the ground keeps its colours.
  const flat = ['a', 'b', 'c'].map(key => ({ key, cells: [{ ch: ' ', bg: '#303a58' }, { ch: ' ', bg: '#e6eef5' }] }))
  const flatDay = skyBand(flat, 'village', BASE)
  expect(flatDay[2]!.cells[0]!.bg).toBe(flatDay[0]!.cells[0]!.bg)
  expect(flatDay[2]!.cells[0]!.bg).not.toBe('#303a58')
  expect(flatDay[2]!.cells[1]!.bg).toBe('#e6eef5')
  // A scene with its own day keeps its stars: no lighter sky for it.
  const meadow = SCENES.find(scene => scene.id === 'bee-meadow')!.band({ columns: 80, maxRows: 8, tick: 40, step: 10, phase: 0, fill: 40, local: null })!
  expect(skyBand(meadow, 'bee-meadow', BASE)).toEqual(meadow)

  // The pennant goes in the first open gap; the name only where it fits.
  const christtag = { ...BASE, part: 'night' as const, holiday: { id: 'christtag', name: 'Christtag' } }
  expect(text(skyBand(rows, 'village', christtag).slice(0, 4))).toContain('▼▼▼')
  const sky = (n: number): BandRow => ({ key: 's', cells: Array.from({ length: n }, () => ({ ch: ' ', bg: '#101830' })) })
  expect(text(skyBand([sky(40)], 'village', christtag))).toBe(` ▼▼▼ Christtag${' '.repeat(26)}`)
  expect(text(skyBand([sky(10)], 'village', christtag))).toBe(` ▼▼▼${' '.repeat(6)}`)

  const quiet = quietBand(rows, { ...BASE, quiet: true })
  expect(quiet[0]!.cells[0]!.bg).not.toBe(rows[0]!.cells[0]!.bg)
  // Dimmer: no colour gets brighter.
  const light = (hex: string | undefined) => (hex ? [1, 3, 5].reduce((s, i) => s + Number.parseInt(hex.slice(i, i + 2), 16), 0) : 0)
  quiet.forEach((row, r) => row.cells.forEach((cell, c) => expect(light(cell.bg)).toBeLessThanOrEqual(light(rows[r]!.cells[c]!.bg))))

  // The real moon replaces the scene's moon emoji at night; by day the moon is gone, both cells blank.
  const moonRow: BandRow = { key: 'm', cells: [{ ch: '🌙', bg: '#111111' }, { ch: '', bg: '#111111' }, { ch: ' ', bg: '#111111' }] }
  expect(skyBand([moonRow], 'living-room', { ...BASE, part: 'night', moonName: 'first-quarter' })[0]!.cells[0]!.ch).toBe(MOON_EMOJI['first-quarter'])
  expect(skyBand([moonRow], 'village', { ...BASE, moonName: 'first-quarter' })[0]!.cells.map(cell => cell.ch)).toEqual([' ', ' ', ' '])
})

test('every scene\'s backdrop stays a valid SVG under the engine limit with every sky', () => {
  const heavy: SkyTime = { part: 'dusk', moon: 0.3, moonName: 'waxing-gibbous', holiday: { id: 'mariae-empfaengnis', name: 'Mariä Empfängnis' }, quiet: true }
  for (const scene of SCENES) {
    const svg = scene.backdrop({ fill: 40, local: null })
    for (const st of [heavy, { ...heavy, part: 'day' as const }, { ...heavy, part: 'night' as const }, { ...heavy, part: 'dawn' as const }]) {
      const out = quietBackdrop(skyBackdrop(svg, scene.id, st), st)
      expect(out.startsWith('<svg'), scene.id).toBe(true)
      expect(out.endsWith('</svg>'), scene.id).toBe(true)
      expect(out.length, scene.id).toBeLessThan(131072)
      expect(out.length - svg.length, scene.id).toBeLessThan(3_000)
      expect(out, scene.id).not.toMatch(/&|href="(?!#)|<image|data:|foreignObject|<script/)
      expect(quietBackdrop(skyBackdrop(svg, scene.id, st), st)).toBe(out)
    }
  }
})

test('the backdrop: tints by day part, a lighter sky for night scenes by day, the holiday and the quiet dimming', () => {
  const svg = '<svg viewBox="0 0 1600 900"><rect width="1600" height="900"/></svg>'
  expect(skyBackdrop(svg, 'village', { ...BASE, part: 'night' })).toBe(svg)
  expect(skyBackdrop(svg, 'village', { ...BASE, part: 'dawn' })).toContain('st-dawn')
  expect(skyBackdrop(svg, 'bee-meadow', { ...BASE, part: 'dusk' })).toContain('st-dusk')
  expect(skyBackdrop(svg, 'village', BASE)).toContain('st-day')
  // Scenes with their own day, and rooms, get no lighter sky; rooms get no tints.
  expect(skyBackdrop(svg, 'bee-meadow', BASE)).toBe(svg)
  // Rooms without a window stay as they are; a room with one gets the light in its window only.
  expect(skyBackdrop(svg, 'cafe-rain', { ...BASE, part: 'dusk' })).toBe(svg)
  expect(skyBackdrop(svg, 'living-room', { ...BASE, part: 'dusk' })).toContain('clip-path="url(#st-win)"')
  expect(skyBackdrop(svg, 'thunderstorm', { ...BASE, part: 'night' })).toContain('st-night')
  expect(skyBackdrop(svg, 'living-room', { ...BASE, holiday: { id: 'stefanitag', name: 'Stefanitag' } })).toContain('>Stefanitag</text>')
  expect(quietBackdrop(svg, { ...BASE, quiet: true })).toContain('st-quiet')
  expect(quietBackdrop(svg, BASE)).toBe(svg)
  // Not an SVG: left alone.
  expect(skyBackdrop('oops', 'village', { ...BASE, part: 'dawn' })).toBe('oops')
})

test('the sky time at a moment puts it all together', () => {
  // 8 Dec 2026 22:30 in Vienna: a holiday, night, in the quiet hours.
  const st = skyTimeAt(at(2026, 12, 8, 22, 30), parseQuiet(undefined))
  expect(st.part).toBe('night')
  expect(st.quiet).toBe(true)
  expect(st.holiday?.name).toBe('Mariä Empfängnis')
  expect(st.moonName).toBe(moonPhase(at(2026, 12, 8, 22, 30)).name)
  expect(skyTimeAt(at(2026, 12, 9, 12), parseQuiet('off')).quiet).toBe(false)
})

test('by day only the cells a scene marked as stars and the moon go: sparkles, fireworks and meteors stay', { timeoutMs: 30_000 }, () => {
  // One star and one sparkle of the same glyph and colour.
  const row: BandRow = { key: 'r', cells: [{ ch: '✧', color: '#fff4c2', bg: '#101830', star: true }, { ch: '✧', color: '#fff4c2', bg: '#101830', bold: true }] }
  const out = skyBand([row], 'birthday-banner', BASE)[0]!.cells
  expect(out[0]!.ch).toBe(' ')
  expect(out[0]!.bg).toBeDefined()
  expect(out[1]!.ch).toBe('✧')

  // Every scene: by day a night scene loses its marked stars and nothing else.
  const problems: string[] = []
  let gone = 0
  for (const scene of SCENES) {
    for (const tick of [0, 37, 96, 155, 211, 330]) {
      const rows = scene.band({ columns: 120, maxRows: 8, tick, step: Math.floor(tick / 4), phase: 0, fill: 40, local: null })
      if (rows === null) continue
      const out = skyBand(rows, scene.id, BASE)
      // By day the moon goes too: its glyph and the empty cell after it.
      const isMoon = (r: number, c: number) => MOONS.includes(rows[r]!.cells[c]!.ch) || (rows[r]!.cells[c]!.ch === '' && MOONS.includes(rows[r]!.cells[c - 1]?.ch ?? ''))
      rows.forEach((row, r) =>
        row.cells.forEach((was, c) => {
          const ch = out[r]!.cells[c]!.ch
          if (was.star === true && ch === ' ') gone += 1
          else if (was.star !== true && ch !== was.ch && !isMoon(r, c)) problems.push(`${scene.id} ${tick} ${r},${c} ${was.ch} became ${ch}`)
        }),
      )
    }
  }
  expect(problems.slice(0, 20)).toEqual([])
  expect(gone).toBeGreaterThan(0)
})

test('day part and holidays on the days the clocks change: 28 Mar and 31 Oct 2027', () => {
  // 28 Mar 2027: CET until 01:00 UTC, then CEST.
  expect(viennaTime(Date.UTC(2027, 2, 28, 0, 30)).hour).toBe(1)
  expect(viennaTime(Date.UTC(2027, 2, 28, 1, 30)).hour).toBe(3)
  expect(dayPartAt(Date.UTC(2027, 2, 28, 0, 30))).toBe('night')
  expect(dayPartAt(Date.UTC(2027, 2, 28, 1, 30))).toBe('night')
  expect(dayPartAt(Date.UTC(2027, 2, 28, 11))).toBe('day')
  expect(dayPartAt(Date.UTC(2027, 2, 28, 19, 30))).toBe('night')
  // Easter Sunday is no public holiday; Easter Monday starts at local midnight.
  expect(holidayOf(viennaTime(Date.UTC(2027, 2, 28, 21, 30)))).toBeNull()
  expect(holidayOf(viennaTime(Date.UTC(2027, 2, 28, 22, 30)))?.id).toBe('ostermontag')

  // 31 Oct 2027: CEST until 01:00 UTC, then CET.
  expect(viennaTime(Date.UTC(2027, 9, 31, 0, 30)).hour).toBe(2)
  expect(viennaTime(Date.UTC(2027, 9, 31, 1, 30)).hour).toBe(2)
  expect(dayPartAt(Date.UTC(2027, 9, 31, 1, 30))).toBe('night')
  expect(dayPartAt(Date.UTC(2027, 9, 31, 11))).toBe('day')
  expect(dayPartAt(Date.UTC(2027, 9, 31, 18))).toBe('night')
  // Allerheiligen starts at local midnight, now an hour later in UTC than in summer.
  expect(holidayOf(viennaTime(Date.UTC(2027, 9, 31, 22, 30)))).toBeNull()
  expect(holidayOf(viennaTime(Date.UTC(2027, 9, 31, 23, 30)))?.id).toBe('allerheiligen')
})

test('fixed crescents get the real phase: the full disc painted first, the dark part in the sky\'s colour', () => {
  const sledding = SCENES.find(scene => scene.id === 'sledding')!.backdrop({ fill: 40, local: null })
  const NIGHT = { ...BASE, part: 'night' as const }
  const gibbous = skyBackdrop(sledding, 'sledding', { ...NIGHT, moon: 0.4, moonName: 'waxing-gibbous' })
  expect(gibbous).toContain('<circle class="st-moon" cx="1420" cy="140" r="46" fill="#fff4c2"/>')
  expect(gibbous).toMatch(/<path class="st-moon" d="M1420 93[^"]*" fill="#12172c"/)
  // The disc goes in right after the scene's crescent, before what the scene draws later.
  const at = gibbous.indexOf('st-moon-layer')
  expect(at).toBeGreaterThan(gibbous.indexOf('mask="url(#moon)"'))
  expect(at).toBeLessThan(gibbous.indexOf('<path d="M0,900'))
  // Full: painted, no shadow.
  const full = skyBackdrop(sledding, 'sledding', NIGHT)
  expect(full).toContain('r="46" fill="#fff4c2"')
  expect(full).not.toContain('<path class="st-moon"')
  // A scene that shows its moon only at night gets none painted by day.
  const lakeDay = SCENES.find(scene => scene.id === 'lake-swim')!.backdrop({ fill: 40, local: { year: 2027, month: 7, day: 20, hour: 13, minute: 0 } })
  expect(skyBackdrop(lakeDay, 'lake-swim', { ...BASE, moon: 0.3 })).not.toContain('st-moon')
})

test('april-showers and the birthday rooms show the real phase on their moon, and no moon when it is new', () => {
  const NIGHT = { ...BASE, part: 'night' as const }
  const night: LocalTime = { year: 2027, month: 4, day: 5, hour: 22, minute: 0 }
  for (const id of ['april-showers', 'birthday-cake', 'birthday-party', 'birthday-presents']) {
    const svg = SCENES.find(scene => scene.id === id)!.backdrop({ fill: 40, local: night })
    const quarter = skyBackdrop(svg, id, { ...NIGHT, moon: 0.25, moonName: 'first-quarter' })
    // The layer goes in right after the scene's own moon, not at the end over everything.
    const at = quarter.indexOf('<g class="st-moon-layer"')
    expect(at, id).toBeGreaterThan(0)
    const mark = quarter.lastIndexOf(MOON_SPOTS[id]?.marker ?? '?', at)
    expect(mark, id).toBeGreaterThan(0)
    expect(quarter.slice(mark, at).split('<').length, id).toBe(2)
    expect(quarter, id).toMatch(/<path class="st-moon" d="[^"]*" fill="#[0-9a-f]{6}" opacity="\.9"\/>/)
    // New moon: the dark part covers the whole disc.
    expect(skyBackdrop(svg, id, { ...NIGHT, moon: 0.01, moonName: 'new' }), id).toContain('opacity="1"/>')
  }
})

test('a thin moon dims its glow, so it does not look like an eclipse', () => {
  const svg = SCENES.find(scene => scene.id === 'trick-or-treat')!.backdrop({ fill: 40, local: null })
  const thin = skyBackdrop(svg, 'trick-or-treat', { ...BASE, part: 'night', moon: 0.03, moonName: 'new' })
  expect(thin).toContain('<radialGradient id="st-halo">')
  expect(thin).not.toContain('#151b33')
  expect(skyBackdrop(svg, 'trick-or-treat', { ...BASE, part: 'night' })).not.toContain('st-halo')
})

test('by day a night scene gets a plain day sky strong enough to wash out its stars; dusky scenes a grey one', () => {
  const svg = '<svg viewBox="0 0 1600 900"><rect width="1600" height="900"/></svg>'
  const day = skyBackdrop(svg, 'village', BASE)
  expect(day).toContain('stop-opacity=".62"')
  expect(day).not.toContain('mix-blend-mode')
  expect(skyBackdrop(svg, 'martini', BASE)).toContain('stop-color="#8592a3"')
  // No dawn or dusk colours under a thick rain sky.
  expect(skyBackdrop(svg, 'thunderstorm', { ...BASE, part: 'dusk' })).not.toContain('st-dusk')
})

test('night scenes with a land marker get a full day sky behind the land by day, without moon or stars on top', () => {
  for (const [id, marker] of Object.entries(DAY_SKY_BEFORE)) {
    const scene = SCENES.find(s => s.id === id)!
    const svg = scene.backdrop({ fill: 40, local: { year: 2027, month: 1, day: 10, hour: 14, minute: 0 } })
    expect(svg.includes(marker), `${id}: marker not in the scene`).toBe(true)
    const day = skyBackdrop(svg, id, BASE)
    const sky = day.indexOf('<rect class="st-day"')
    expect(sky, id).toBe(day.indexOf(marker) - '<rect class="st-day" width="1600" height="900" fill="url(#st-day)" pointer-events="none"/>'.length)
    expect(day, id).not.toContain('st-moon')
  }
})

test('a window onto the sunrise shows the night at night; holidays hang where the scene has room', () => {
  const svg = '<svg viewBox="0 0 1600 900"><rect width="1600" height="900"/></svg>'
  const night = skyBackdrop(svg, 'neujahr-morning', { ...BASE, part: 'night' })
  expect(night).toContain('class="st-night"')
  expect(night).toContain('clip-path="url(#st-win)"')
  const holiday = { id: 'neujahr', name: 'Neujahr' }
  expect(skyBackdrop(svg, 'fireworks', { ...BASE, part: 'night', holiday })).toContain('<g class="st-holiday" opacity=".9" transform="translate(1000 0) scale(0.72)">')
  expect(skyBackdrop(svg, 'village', { ...BASE, part: 'night', holiday })).toContain('<g class="st-holiday" opacity=".9"><path')
})

test('by day the snow still falls in a room\'s window view after the sky lightens it, and the pennant hangs there', () => {
  // A row: window view (night sky colour) on the left, room wall on the right.
  const row: BandRow = { key: 'r', cells: [...Array.from({ length: 30 }, () => ({ ch: ' ', bg: '#1b2138' })), ...Array.from({ length: 60 }, () => ({ ch: ' ', bg: '#3a2a1e' }))] }
  const lit = skyBand([row, { ...row, key: 'r2' }], 'neujahr-morning', { ...BASE, holiday: { id: 'neujahr', name: 'Neujahr' } })
  expect(lit[0]?.cells[0]?.bg).not.toBe('#1b2138')
  // The pennant sits in the view, not on the wall.
  expect(lit[0]?.cells.findIndex(cell => cell.ch === '▼')).toBeLessThan(30)
  const snowed = weatherBand(lit, fxOf('neujahr-morning', null), 40, 40, 'neujahr-morning')
  const flakes = (from: number, to: number) => snowed.flatMap(r => r.cells.slice(from, to)).filter(cell => cell.ch !== ' ' && cell.ch !== '▼' && !/[A-Za-z]/.test(cell.ch)).length
  expect(flakes(0, 30)).toBeGreaterThan(0)
  expect(flakes(30, 90)).toBe(0)
})

test('by day a window with a day view gets a full day sky down to its horizon, in front of the night sky and behind the hills', () => {
  const room =
    '<svg viewBox="0 0 1600 900"><g clip-path="url(#door)"><rect x="1290" y="254" width="264" height="582" fill="url(#night)"/><circle class="star"/>' +
    '<path d="M1290 610 l60 -50 l50 30"/></g><g clip-path="url(#win)"><rect fill="url(#night)"/><path d="M60 470 q60 -40 120 -10"/></g></svg>'
  const day = skyBackdrop(room, 'workshop', BASE)
  // In each view, after the stars and before the land.
  expect(day.indexOf('x="1290" y="254" width="264" height="582" fill="url(#st-dayview)"')).toBeGreaterThan(day.indexOf('class="star"'))
  expect(day.indexOf('fill="url(#st-dayview)"')).toBeLessThan(day.indexOf('<path d="M1290 610'))
  expect(day.indexOf('x="60" y="180" width="240" height="300" fill="url(#st-dayview)"')).toBeLessThan(day.indexOf('<path d="M60 470'))
  expect(day).toContain('<linearGradient id="st-dayview"')
  // No washed-out overlay on top: the day sky is opaque.
  expect(day).not.toContain('class="st-day" width="1600"')
  // At night, or when a marker is missing, the views stay as they were.
  expect(skyBackdrop(room, 'workshop', { ...BASE, part: 'night' })).not.toContain('st-dayview')
  expect(skyBackdrop(room.replace('<path d="M60 470', '<path d="M60 471'), 'workshop', BASE)).not.toContain('st-dayview')
})

test('dusky scenes with a land marker get a full grey day sky by day; witch-moon keeps its moon', () => {
  const martini = '<svg viewBox="0 0 1600 900"><rect fill="url(#sky)"/><g class="stars"/><circle mask="url(#moon)"/><g class="cloud" opacity=".35"></g></svg>'
  const day = skyBackdrop(martini, 'martini', BASE)
  expect(day.indexOf('fill="url(#st-day)"')).toBeLessThan(day.indexOf('<g class="cloud"'))
  expect(day.indexOf('fill="url(#st-day)"')).toBeGreaterThan(day.indexOf('mask="url(#moon)"'))
  expect(day).toContain('stop-color="#6f7c8f"')
  // No moon phase layer by day.
  expect(day).not.toContain('st-moon')
  const witch = '<svg viewBox="0 0 1600 900"><g class="stars"/><circle cx="1180" cy="330" r="420" fill="url(#halo)"/><circle cx="1180" cy="330" r="250" fill="url(#moon)"/></svg>'
  const witchDay = skyBackdrop(witch, 'witch-moon', BASE)
  expect(witchDay.indexOf('fill="url(#st-day)"')).toBeLessThan(witchDay.indexOf('fill="url(#halo)"'))
})
