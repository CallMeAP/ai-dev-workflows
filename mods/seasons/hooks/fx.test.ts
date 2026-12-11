import { expect, test } from 'claude-code/testing'

import { fxOf, NO_FX, openCells, skyOf, weatherBackdrop, weatherBand } from './fx'
import type { Fx, Sky } from './fx'
import { SCENES } from './scenes/registry'
import type { BandRow, Cell, LocalTime } from './scenes/types'
import { FORECAST, NOWCAST, STATION, WARNINGS } from './weather.fixtures'
import { normalise } from './weather'

// Weather to try the effects with.
const DRY: Sky = { tempC: 4, condition: 'cloudy', precipMmH: 0, windKmh: 3, windDeg: 0 }
const LIGHT_SNOW: Sky = { tempC: -1, condition: 'snow', precipMmH: 0.2, windKmh: 4, windDeg: 0 }
const HEAVY_SNOW: Sky = { tempC: -3, condition: 'snow', precipMmH: 4, windKmh: 6, windDeg: 0 }
const RAIN: Sky = { tempC: 9, condition: 'rain', precipMmH: 2, windKmh: 5, windDeg: 0 }
const WEST_STORM: Sky = { tempC: 12, condition: 'storm', precipMmH: 6, windKmh: 45, gustKmh: 85, windDeg: 270 }
const EAST_WIND_SNOW: Sky = { tempC: -2, condition: 'snow', precipMmH: 1, windKmh: 35, windDeg: 90 }
const FROST: Sky = { tempC: -9, condition: 'clear', precipMmH: 0, windKmh: 2, windDeg: 0 }
const HEAT: Sky = { tempC: 31, condition: 'clear', precipMmH: 0, windKmh: 2, windDeg: 0 }
const FOG: Sky = { tempC: 3, condition: 'fog', precipMmH: 0, windKmh: 1, windDeg: 0 }
const ALL: Sky[] = [DRY, LIGHT_SNOW, HEAVY_SNOW, RAIN, WEST_STORM, EAST_WIND_SNOW, FROST, HEAT, FOG]

const NOON: LocalTime = { year: 2026, month: 12, day: 14, hour: 12, minute: 0 }

// An empty night band, to see the effects alone.
const blank = (columns: number, rows: number): BandRow[] =>
  Array.from({ length: rows }, (_, r) => ({
    key: `r${r}`,
    cells: Array.from({ length: columns }, (): Cell => ({ ch: ' ', bg: '#101830' })),
  }))

const glyphs = (rows: BandRow[]): string => rows.map(row => row.cells.map(cell => cell.ch).join('')).join('\n')
const count = (rows: BandRow[], set: string): number => Array.from(glyphs(rows)).filter(ch => set.includes(ch)).length
const changed = (a: BandRow[], b: BandRow[]): number =>
  a.reduce((sum, row, r) => sum + row.cells.filter((cell, c) => cell.ch !== b[r]?.cells[c]?.ch).length, 0)

test('the recorded GeoSphere weather becomes a sky: light snow at -2.6 C, wind from the north-west', () => {
  const sky = skyOf(normalise({ station: STATION, nowcast: NOWCAST, forecast: FORECAST, warnings: WARNINGS }, Date.parse('2026-12-08T12:25Z')))

  expect(sky).toEqual({ tempC: -2.6, condition: 'snow', precipMmH: 0.3, windKmh: 11.9, gustKmh: 20.2, windDeg: 307 })
  expect(skyOf(undefined)).toBeNull()
  expect(skyOf(null)).toBeNull()
  // A stored value of the wrong shape (or the 0 a test answers) is no weather.
  expect(skyOf(0 as unknown as undefined)).toBeNull()
})

test('without weather, snowy scenes snow harder than before and rain scenes rain; others stay as they are', () => {
  expect(fxOf('village', null).snow).toBeGreaterThanOrEqual(0.6)
  expect(fxOf('skiing', null).snow).toBeGreaterThanOrEqual(0.6)
  expect(fxOf('village', null).rain).toBe(0)
  expect(fxOf('rainy-october', null).rain).toBeGreaterThan(0)
  // The extra rain leans down to the left, like the rain scenes' own rain.
  expect(fxOf('april-showers', null).wind).toBeLessThan(-0.25)
  expect(weatherBand(blank(120, 8), fxOf('thunderstorm', null), 5).some(row => row.cells.some(cell => cell.ch === '╱'))).toBe(true)
  expect(weatherBackdrop('<svg viewBox="0 0 1600 900"></svg>', fxOf('thunderstorm', null))).toMatch(/skewX\(-1[67]\.\d\)/)
  expect(fxOf('april-showers', null).snow).toBe(0)
  expect(fxOf('bee-meadow', null)).toEqual(NO_FX)
  expect(fxOf('no-such-scene', null)).toEqual(NO_FX)
})

test('snow and rain follow the real weather: none when dry, a few stray flakes under grey skies; real snow and rain fall everywhere outdoors', () => {
  // Grey and dry: a few stray flakes, the scene's own snow goes.
  expect(fxOf('village', DRY).snow).toBeGreaterThan(0)
  expect(fxOf('village', DRY).snow).toBeLessThanOrEqual(0.2)
  expect(fxOf('village', DRY).hideSnow).toBe(true)
  // Clear or fog: no snow at all, also not the scene's own.
  for (const sky of [FROST, FOG, { ...DRY, condition: 'clear' as const }]) {
    expect(fxOf('village', sky).snow, sky.condition).toBe(0)
    expect(fxOf('market', sky).snow, sky.condition).toBe(0)
    expect(fxOf('sleigh-ride', sky).hideSnow, sky.condition).toBe(true)
  }
  // Real snow keeps the scene's own snow.
  expect(fxOf('village', HEAVY_SNOW).hideSnow).toBeUndefined()
  // Dry rain scenes: no rain, their own rain goes too.
  expect(fxOf('april-showers', { ...DRY, condition: 'clear' })).toMatchObject({ rain: 0, hideRain: true })
  expect(fxOf('bee-meadow', DRY)).toEqual({ ...NO_FX, overcast: true })
  expect(fxOf('bee-meadow', { ...DRY, condition: 'clear' })).toEqual({ ...NO_FX, overcast: false })
  expect(fxOf('bee-meadow', LIGHT_SNOW).snow).toBeGreaterThan(0)
  expect(fxOf('bee-meadow', HEAVY_SNOW).snow).toBeGreaterThan(fxOf('bee-meadow', LIGHT_SNOW).snow)
  expect(fxOf('bee-meadow', HEAVY_SNOW).snow).toBeLessThanOrEqual(1)
  // Real rain on a snowy scene: it rains there, the default snow stops.
  expect(fxOf('village', RAIN)).toMatchObject({ snow: 0 })
  expect(fxOf('village', RAIN).rain).toBeGreaterThan(0)
  // Sleet is a bit of both.
  const sleet = fxOf('market', { ...RAIN, condition: 'sleet', tempC: 1 })
  expect(sleet.snow).toBeGreaterThan(0)
  expect(sleet.rain).toBeGreaterThan(0)
})

test('indoor scenes keep the weather outside; rooms with a window see it through the window', () => {
  for (const sky of ALL) {
    expect(fxOf('cafe-rain', sky), `cafe-rain ${JSON.stringify(sky)}`).toEqual(NO_FX)
  }
  // Rooms whose windows show only the real weather: none of their own.
  for (const id of ['silvester-dinner', 'birthday-cake', 'birthday-party', 'birthday-presents']) {
    expect(fxOf(id, null), id).toEqual(NO_FX)
    expect(fxOf(id, HEAVY_SNOW).snow, id).toBeGreaterThan(0.5)
    expect(fxOf(id, RAIN).rain, id).toBeGreaterThan(0)
    expect(fxOf(id, FOG).fog, id).toBe(true)
    expect(fxOf(id, FROST), id).toMatchObject({ frost: 0, breath: false })
  }
  // The bakery stands outside: the weather falls on the street.
  expect(fxOf('fasching-krapfen', RAIN).rain).toBeGreaterThan(0)
  expect(fxOf('fasching-krapfen', FROST).frost).toBeGreaterThan(0)
  for (const id of ['living-room', 'workshop', 'sleigh-hangar']) {
    // Their window snow without weather data, real snow and rain with it.
    expect(fxOf(id, null).snow, id).toBeGreaterThan(0.5)
    expect(fxOf(id, HEAVY_SNOW).snow, id).toBeGreaterThan(0.5)
    expect(fxOf(id, RAIN), id).toMatchObject({ snow: 0, hideSnow: true })
    expect(fxOf(id, RAIN).rain, id).toBeGreaterThan(0)
    expect(fxOf(id, FOG).fog, id).toBe(true)
    // No frost rim, breath or heat shimmer in a room.
    expect(fxOf(id, FROST), id).toMatchObject({ frost: 0, breath: false })
    expect(fxOf(id, HEAT).heat, id).toBe(false)
  }
})

test('indoors the weather falls in the windows only, in the band and on the desktop', () => {
  const room = SCENES.find(scene => scene.id === 'living-room')!
  const rows = room.band({ columns: 100, maxRows: 8, tick: 3, step: 0, phase: 0, fill: 40, local: NOON })!
  const out = weatherBand(rows, fxOf('living-room', HEAVY_SNOW), 3, 3, 'living-room')
  const sky = new Set(['#1b2138', '#20283f', '#262f4a', '#29324e', '#2c3653', '#303a58'])
  let inWindow = 0
  out.forEach((row, r) =>
    row.cells.forEach((cell, c) => {
      const was = rows[r]?.cells[c] as Cell
      if (cell.ch === was.ch) return
      expect(sky.has(was.bg ?? ''), `${r},${c} on ${was.bg}`).toBe(true)
      inWindow += 1
    }),
  )
  expect(inWindow).toBeGreaterThan(3)
  const svg = weatherBackdrop('<svg viewBox="0 0 1600 900"><rect width="1600" height="900"/></svg>', fxOf('living-room', RAIN), 'living-room')
  expect(svg).toContain('<clipPath id="fx-win">')
  expect(svg).toContain('clip-path="url(#fx-win)"')
  expect(svg).toContain('.snow{display:none}')
})

test('wind tilts to where it blows: from the west to the right, from the east to the left; strong gusts give flurries', () => {
  expect(fxOf('village', WEST_STORM).wind).toBeGreaterThan(0.5)
  expect(fxOf('village', EAST_WIND_SNOW).wind).toBeLessThan(-0.3)
  expect(Math.abs(fxOf('village', HEAVY_SNOW).wind)).toBeLessThan(0.15)
  expect(fxOf('village', WEST_STORM).gust).toBeGreaterThan(0)
  expect(fxOf('village', HEAVY_SNOW).gust).toBe(0)
})

test('frost and breath below 0 C, heat shimmer above 28 C, fog in fog', () => {
  expect(fxOf('sledding', FROST)).toMatchObject({ breath: true })
  expect(fxOf('sledding', FROST).frost).toBeGreaterThan(0.5)
  expect(fxOf('sledding', DRY)).toMatchObject({ frost: 0, breath: false })
  expect(fxOf('lake-swim', HEAT)).toMatchObject({ heat: true })
  expect(fxOf('lake-swim', DRY)).toMatchObject({ heat: false })
  expect(fxOf('foggy-forest', FOG)).toMatchObject({ fog: true })
  expect(fxOf('bee-meadow', FOG)).toMatchObject({ fog: true })
})

test('no effects leave the band and the backdrop exactly as the scene drew them', () => {
  const rows = blank(40, 4)
  expect(weatherBand(rows, NO_FX, 7)).toBe(rows)
  expect(weatherBackdrop('<svg viewBox="0 0 1600 900"></svg>', NO_FX)).toBe('<svg viewBox="0 0 1600 900"></svg>')
})

test('snow falls in three sizes, nearer flakes faster, denser with harder snow', () => {
  const light = fxOf('bee-meadow', LIGHT_SNOW)
  const heavy = fxOf('bee-meadow', HEAVY_SNOW)
  const frame = (fx: Fx, tick: number) => weatherBand(blank(120, 8), fx, tick)
  const lightCount = count(frame(light, 3), '·•*❄∙')
  const heavyCount = count(frame(heavy, 3), '·•*❄∙')

  expect(lightCount).toBeGreaterThan(10)
  expect(heavyCount).toBeGreaterThan(lightCount * 1.4)
  for (const set of ['·', '•∙', '*❄']) {
    expect(count(frame(heavy, 3), set), set).toBeGreaterThan(0)
  }
  // It moves: a later frame is a different picture.
  expect(changed(frame(heavy, 3), frame(heavy, 4))).toBeGreaterThan(5)
  // Same input, same picture.
  expect(glyphs(frame(heavy, 9))).toBe(glyphs(frame(heavy, 9)))
})

test('near flakes fall one row a tick and drift with the wind', () => {
  // A near flake (*) at tick t is one row lower at tick t+1, and further right under a west wind.
  const drift = (fx: Fx): number => {
    let sum = 0
    for (let tick = 10; tick < 30; tick += 1) {
      const a = weatherBand(blank(160, 10), fx, tick)
      const b = weatherBand(blank(160, 10), fx, tick + 1)
      a.forEach((row, r) =>
        row.cells.forEach((cell, c) => {
          if ((cell.ch === '*' || cell.ch === '❄') && r + 1 < 10) {
            const below = b[r + 1]?.cells ?? []
            const near = [-2, -1, 0, 1, 2].filter(dx => below[c + dx]?.ch === '*' || below[c + dx]?.ch === '❄')
            sum += near.length > 0 ? (near.reduce((s, dx) => s + dx, 0) / near.length) : 0
          }
        }),
      )
    }
    return sum
  }
  const calm = fxOf('village', null)
  expect(Math.abs(drift(calm))).toBeLessThan(15)
  expect(drift({ ...calm, wind: 1 })).toBeGreaterThan(30)
  expect(drift({ ...calm, wind: -1 })).toBeLessThan(-30)
})

test('with weather data the rain scenes\' own rain goes and the real rain leans with the real wind alone, so no two rains cross', () => {
  const calm: Sky = { ...RAIN, windKmh: 0.5, windDeg: 270 }
  for (const id of ['april-showers', 'rainy-october', 'thunderstorm']) {
    expect(fxOf(id, calm), id).toMatchObject({ wind: 0, hideRain: true })
    expect(fxOf(id, { ...RAIN, windKmh: 15, windDeg: 90 }).wind, id).toBeLessThan(-0.25)
    expect(fxOf(id, WEST_STORM).wind, id).toBeGreaterThan(0.25)
    // Snow on a rain scene: no rain at all.
    expect(fxOf(id, HEAVY_SNOW), id).toMatchObject({ rain: 0, hideRain: true })
  }
  expect(weatherBackdrop('<svg viewBox="0 0 1600 900"></svg>', fxOf('april-showers', calm), 'april-showers')).toContain('.rain,.ra,.rb{display:none}')
  // The band's own rain goes too.
  const showers = SCENES.find(scene => scene.id === 'april-showers')!
  for (const tick of [3, 9, 17]) {
    const rows = showers.band({ columns: 100, maxRows: 6, tick, step: Math.floor(tick / 4), phase: 0, fill: 60, local: NOON })!
    const out = weatherBand(rows, fxOf('april-showers', { ...DRY, condition: 'clear' }), tick, tick, 'april-showers')
    expect(out.some(row => row.cells.some(cell => cell.ch === '╱' && cell.color === '#8fb0d8')), `t${tick}`).toBe(false)
  }
  expect(fxOf('bee-meadow', calm).wind).toBe(0)
})

test('the band\'s snow stays off signs, stalls and the carousel, and off the lowest row', () => {
  const market = SCENES.find(scene => scene.id === 'market')!
  for (const [columns, maxRows] of [[80, 5], [80, 8], [130, 5], [130, 8]] as const) {
    for (const tick of [0, 7, 40, 133]) {
      const rows = market.band({ columns, maxRows, tick, step: Math.floor(tick / 4), phase: 0, fill: 40, local: NOON })!
      const out = weatherBand(rows, { ...NO_FX, snow: 1 }, tick, tick, 'market')
      const open = openCells(rows)
      out.forEach((row, r) =>
        row.cells.forEach((cell, c) => {
          if (cell.ch === rows[r]?.cells[c]?.ch) return
          const where = `${columns}x${maxRows} t${tick} ${r},${c}`
          expect(open[r]?.[c], where).toBe(true)
          // Only on the row's own sky or ground colour.
          const blanks = rows[r]!.cells.filter(x => x.ch === ' ').map(x => x.bg)
          const top = [...new Set(blanks)].sort((a, b) => blanks.filter(x => x === b).length - blanks.filter(x => x === a).length)[0]
          expect(rows[r]?.cells[c]?.bg, where).toBe(top)
          if (maxRows >= 4) expect(r, where).toBeLessThan(rows.length - 1)
        }),
      )
    }
  }
})

test('clouds hide the sun and the moon: in the band, and over the desktop moon', () => {
  const lake = SCENES.find(scene => scene.id === 'lake-swim')!
  const rows = lake.band({ columns: 100, maxRows: 6, tick: 3, step: 0, phase: 0, fill: 40, local: NOON })!
  const hasSun = (rs: BandRow[]) => rs.some(row => row.cells.some(cell => cell.ch === '●' && cell.color === '#ffd36b'))
  expect(hasSun(rows)).toBe(true)
  expect(hasSun(weatherBand(rows, fxOf('lake-swim', RAIN), 3, 3, 'lake-swim'))).toBe(false)
  expect(hasSun(weatherBand(rows, fxOf('lake-swim', HEAT), 3, 3, 'lake-swim'))).toBe(true)
  const village = SCENES.find(scene => scene.id === 'village')!.backdrop({ fill: 40, local: NOON })
  expect(weatherBackdrop(village, fxOf('village', RAIN), 'village', undefined, true)).toContain('<ellipse cx="1030" cy="170"')
  expect(weatherBackdrop(village, fxOf('village', FROST), 'village', undefined, true)).not.toContain('fx-cloud')
  // The lake's day sun, wherever it stands, goes behind a cloud in the rain.
  const lakeDay = lake.backdrop({ fill: 40, local: NOON })
  expect(weatherBackdrop(lakeDay, fxOf('lake-swim', RAIN), 'lake-swim')).toMatch(/<g fill="url\(#fx-cloud\)"><ellipse cx="[\d.]+" cy="[\d.]+"[^>]*\/><ellipse cx="1280" cy="\d+"/)
  expect(weatherBackdrop(lakeDay, fxOf('lake-swim', HEAT), 'lake-swim')).not.toContain('fx-cloud')
})

test('rain falls as streaks slanted with the wind', () => {
  const calm = weatherBand(blank(120, 8), fxOf('bee-meadow', RAIN), 5)
  const west = weatherBand(blank(120, 8), fxOf('bee-meadow', WEST_STORM), 5)

  expect(count(calm, '│╎')).toBeGreaterThan(10)
  expect(count(calm, '╲╱')).toBe(0)
  expect(count(west, '╲')).toBeGreaterThan(10)
  expect(count(west, '╱│')).toBe(0)
})

test('gusts blow flurries now and then, not all the time', () => {
  const fx = fxOf('village', { ...HEAVY_SNOW, windKmh: 20, gustKmh: 80, windDeg: 270 })
  const per = Array.from({ length: 48 }, (_, tick) => count(weatherBand(blank(120, 8), fx, tick), '~≈'))

  expect(per.some(n => n > 0)).toBe(true)
  expect(per.some(n => n === 0)).toBe(true)
})

test('frost creeps in from the edges, deeper at the corners, and leaves the middle clear', () => {
  const fx = fxOf('sledding', FROST)
  const early = weatherBand(blank(80, 6), { ...fx, snow: 0 }, 0)
  const late = weatherBand(blank(80, 6), { ...fx, snow: 0 }, 200)
  const edge = (rows: BandRow[]) => rows.reduce((n, row) => n + row.cells.filter((cell, c) => (c < 6 || c >= 74) && cell.ch !== ' ').length, 0)
  const middle = (rows: BandRow[]) => rows.reduce((n, row) => n + row.cells.filter((cell, c) => c >= 20 && c < 60 && cell.ch !== ' ').length, 0)

  expect(edge(late)).toBeGreaterThan(edge(early))
  expect(edge(late)).toBeGreaterThan(12)
  expect(middle(late)).toBe(0)
  // The ice tints the cells it covers.
  expect(late[0]?.cells[0]?.bg).not.toBe('#101830')
})

test('frost that comes on late in a session still creeps in', () => {
  const fx = { ...fxOf('sledding', FROST), snow: 0 }
  const depth = (rows: BandRow[]) => rows[0]!.cells.findIndex(cell => cell.bg === '#101830')
  // Session tick 500, frost on for 0 ticks: as shallow as a fresh start.
  expect(depth(weatherBand(blank(80, 6), fx, 500, 0))).toBe(depth(weatherBand(blank(80, 6), fx, 0)))
  expect(depth(weatherBand(blank(80, 6), fx, 500, 0))).toBeLessThan(depth(weatherBand(blank(80, 6), fx, 500, 200)))
  // Without a frost age the session tick is used, as before.
  expect(weatherBand(blank(80, 6), fx, 500)).toEqual(weatherBand(blank(80, 6), fx, 500, 500))
})

test('the desktop frost creeps in once: a redraw goes on from its age, after a minute it is drawn still', () => {
  const svg = '<svg viewBox="0 0 1600 900"><rect width="1600" height="900"/></svg>'
  const fx = fxOf('sledding', FROST)
  expect(weatherBackdrop(svg, fx, 'sledding')).toContain('animation:fx-frost 60s ease-out both')
  expect(weatherBackdrop(svg, fx, 'sledding', 25.4)).toContain('animation:fx-frost 60s ease-out -25s both')
  const still = weatherBackdrop(svg, fx, 'sledding', 600)
  expect(still).toContain('class="fx-frost"')
  expect(still).not.toContain('@keyframes fx-frost')
})

test('no flake lands on a door or a lit window drawn as blank cells between glyphs', () => {
  const SKY = '#29324e'
  const cell = (ch: string, bg: string): Cell => ({ ch, bg })
  // Sky, a wall, a lamp, a two-cell door, a wall, a three-cell window in its frame, a wall, sky.
  const wall = (n: number) => Array.from({ length: n }, () => cell('─', '#7a4a2a'))
  const row: Cell[] = [
    ...Array.from({ length: 20 }, () => cell(' ', SKY)),
    ...wall(3), cell('¡', '#7a4a2a'), cell(' ', '#3a2212'), cell(' ', '#3a2212'), ...wall(3),
    cell('[', '#7a4a2a'), cell(' ', '#f3d27a'), cell(' ', '#f3d27a'), cell(' ', '#f3d27a'), cell(']', '#7a4a2a'), ...wall(2),
    ...Array.from({ length: 20 }, () => cell(' ', SKY)),
  ]
  const rows: BandRow[] = Array.from({ length: 4 }, (_, r) => ({ key: `r${r}`, cells: row }))
  const shut = [24, 25, 30, 31, 32]
  for (let tick = 0; tick < 120; tick += 1) {
    const out = weatherBand(rows, { ...NO_FX, snow: 1, rain: 1, gust: 1, wind: 0.6 }, tick)
    for (const r of out) {
      for (const c of shut) expect(r.cells[c]?.ch, `t${tick} c${c}`).toBe(' ')
    }
  }
  // The sky around it still gets snow.
  expect(count(weatherBand(rows, { ...NO_FX, snow: 1 }, 3), '·•∙*❄')).toBeGreaterThan(3)
})

test('the cozy hut\'s door stays clear in heavy snow', () => {
  const hut = SCENES.find(scene => scene.id === 'cozy-hut')!
  for (let tick = 0; tick < 60; tick += 1) {
    const rows = hut.band({ columns: 80, maxRows: 8, tick, step: Math.floor(tick / 4), phase: 0, fill: 40, local: NOON })!
    const doors = rows.flatMap((row, r) => row.cells.flatMap((cell, c) => (cell.ch === ' ' && cell.bg === '#3a2212' ? [[r, c] as const] : [])))
    expect(doors.length).toBeGreaterThan(1)
    const out = weatherBand(rows, fxOf('cozy-hut', HEAVY_SNOW), tick)
    for (const [r, c] of doors) expect(out[r]?.cells[c]?.ch, `t${tick} ${r},${c}`).toBe(' ')
  }
})

test('below 0 C people breathe little clouds next to their heads, now and then', () => {
  const rows = blank(40, 4)
  const walker = rows[2]?.cells as Cell[]
  walker[10] = { ch: '🚶', bg: '#101830' }
  walker[11] = { ch: '', bg: '#101830' }
  const fx = { ...NO_FX, breath: true }
  const puffs = Array.from({ length: 8 }, (_, tick) => weatherBand(rows, fx, tick)[1]?.cells.slice(11, 15).map(cell => cell.ch).join('') ?? '')

  expect(puffs.some(p => /[°∘]/.test(p))).toBe(true)
  expect(puffs.some(p => p.trim() === '')).toBe(true)
  // The walker stays.
  expect(weatherBand(rows, fx, 0)[2]?.cells[10]?.ch).toBe('🚶')
})

test('heat shimmers low in the band; fog greys the whole band', () => {
  const hot = weatherBand(blank(120, 6), fxOf('lake-swim', HEAT), 4)
  expect(count(hot.slice(0, 2), '~∽')).toBe(0)
  expect(count(hot.slice(3), '~∽')).toBeGreaterThan(3)

  const foggy = weatherBand(blank(120, 6), fxOf('bee-meadow', FOG), 4)
  expect(foggy[0]?.cells[60]?.bg).not.toBe('#101830')
  expect(count(foggy, '░')).toBeGreaterThan(5)
})

// Glyphs the weather may clear: the scenes' own flakes and drops, the sun and the moon.
const CLEARABLE = new Set([...Array.from('·˙∗⁎❅❆*╱│╎/●☀'), '', '🌙', '🌕', '🌑', '🌒', '🌓', '🌔', '🌖', '🌗', '🌘', '🌞'])

test('every scene\'s band keeps its shape under every weather: width, wide glyphs, backgrounds; only blank cells change, or own snow, rain, sun and moon clear', { timeoutMs: 30_000 }, () => {
  const problems: string[] = []
  const fail = (what: string) => problems.length < 20 && problems.push(what)

  for (const scene of SCENES) {
    for (const sky of [null, ...ALL]) {
      const fx = fxOf(scene.id, sky)
      for (const [columns, maxRows, tick] of [[40, 3, 0], [130, 8, 37], [80, 5, 211]] as const) {
        const rows = scene.band({ columns, maxRows, tick, step: Math.floor(tick / 4), phase: 0, fill: 40, local: NOON })
        if (rows === null) continue
        const out = weatherBand(rows, fx, tick, tick, scene.id)
        const where = `${scene.id} ${sky?.condition ?? 'none'} ${sky?.tempC ?? ''} ${columns}x${maxRows} t${tick}`
        // Only the scene's own snow or rain, and the sun or moon under clouds, may go.
        const mayClear = fx.hideSnow === true || fx.hideRain === true || fx.overcast === true
        if (out.length !== rows.length) fail(`${where}: rows`)
        out.forEach((row, r) => {
          const before = rows[r] as BandRow
          if (row.key !== before.key) fail(`${where}: key`)
          if (row.cells.length !== columns) fail(`${where}: width ${row.cells.length}`)
          row.cells.forEach((cell, c) => {
            const was = before.cells[c] as Cell
            if (cell.ch !== was.ch && was.ch !== ' ' && !(mayClear && CLEARABLE.has(was.ch))) fail(`${where}: cell ${r},${c} ${JSON.stringify(was.ch)} became ${JSON.stringify(cell.ch)}`)
            if (Array.from(cell.ch).length > 1 || (cell.ch !== was.ch && (cell.ch === '' || cell.ch.codePointAt(0)! >= 0x1f300))) fail(`${where}: bad glyph ${JSON.stringify(cell.ch)}`)
            if (was.bg !== undefined && cell.bg === undefined) fail(`${where}: lost background at ${r},${c}`)
          })
        })
      }
    }
  }
  expect(problems).toEqual([])
})

test('every scene\'s backdrop stays a valid SVG under the engine limit with the heaviest weather', () => {
  const heavy: Fx = { snow: 1, rain: 1, wind: 1.2, gust: 1, frost: 1, breath: true, heat: true, fog: true }

  for (const scene of SCENES) {
    const svg = scene.backdrop({ fill: 40, local: NOON })
    const out = weatherBackdrop(svg, heavy, scene.id)

    expect(out.startsWith('<svg'), scene.id).toBe(true)
    expect(out.endsWith('</svg>'), scene.id).toBe(true)
    expect(out.length, scene.id).toBeLessThan(131072)
    expect(out.length - svg.length, scene.id).toBeLessThan(16_000)
    expect(out, scene.id).not.toMatch(/&|href="(?!#)|<image|data:|foreignObject|<script/)
    expect(out, scene.id).toContain('prefers-reduced-motion')
    expect(weatherBackdrop(svg, heavy, scene.id)).toBe(out)
  }
})

test('the backdrop gets snow in three depths, rain slanted with the wind, flurries, frost at the edges, fog and shimmer', () => {
  const svg = '<svg viewBox="0 0 1600 900"><rect width="1600" height="900"/></svg>'
  const snow = weatherBackdrop(svg, fxOf('village', null))
  expect(snow.match(/<pattern id="fx-snow\d"/g)).toHaveLength(3)
  expect(snow).not.toContain('fx-rain')

  const westRain = weatherBackdrop(svg, fxOf('bee-meadow', WEST_STORM))
  expect(westRain).toContain('fx-rain')
  expect(westRain).toMatch(/skewX\(-?\d/)
  expect(westRain).toContain('fx-gust')
  // Wind to the right leans the fall to the right: skewX with a positive angle.
  expect(westRain).toMatch(/skewX\(\d/)
  const eastSnow = weatherBackdrop(svg, fxOf('bee-meadow', EAST_WIND_SNOW))
  expect(eastSnow).toMatch(/skewX\(-\d/)

  expect(weatherBackdrop(svg, fxOf('sledding', FROST))).toContain('fx-frost')
  expect(weatherBackdrop(svg, fxOf('bee-meadow', FOG))).toContain('fx-fog')
  // Heat and fog are plain layers on top: no filter over the whole scene,
  // no blur on the drifting fog, no SMIL animation.
  const hot = weatherBackdrop(svg, fxOf('lake-swim', HEAT))
  expect(hot).toContain('class="fx-heat"')
  expect(hot.startsWith('<svg viewBox="0 0 1600 900"><rect width="1600" height="900"/>')).toBe(true)
  const fog = weatherBackdrop(svg, fxOf('bee-meadow', FOG))
  for (const out of [hot, fog]) {
    expect(out).not.toMatch(/<filter|<animate|feTurbulence|feGaussianBlur/)
  }
  // Breath where the scene has people standing still, only in the cold.
  expect(weatherBackdrop(svg, fxOf('village', FROST), 'village').match(/class="fx-breath"/g)).toHaveLength(2)
  expect(weatherBackdrop(svg, fxOf('village', DRY), 'village')).not.toContain('fx-breath')
  expect(weatherBackdrop(svg, fxOf('bee-meadow', { ...FROST, condition: 'snow', precipMmH: 1 }), 'bee-meadow')).not.toContain('class="fx-breath"')
  // The scene itself is untouched, the effects go on top.
  expect(snow.startsWith('<svg viewBox="0 0 1600 900"><rect width="1600" height="900"/>')).toBe(true)
})

test('the scene\'s own rain and sun go under real weather even after the sky layer tinted their colours', () => {
  // Rain tinted darker at night, a sun tinted at dusk: both still found.
  const rows: BandRow[] = [
    { key: 'a', cells: [{ ch: '●', color: '#edc36f', bg: '#2a2f50' }, { ch: '╱', color: '#7a97ba', bg: '#2a2f50' }, { ch: ' ', bg: '#2a2f50' }] },
    { key: 'b', cells: [{ ch: ' ', bg: '#2a2f50' }, { ch: ' ', bg: '#2a2f50' }, { ch: ' ', bg: '#2a2f50' }] },
  ]
  const out = weatherBand(rows, fxOf('april-showers', FOG), 0, 0, 'april-showers')
  expect(out[0]?.cells[0]?.ch).toBe(' ')
  expect(out[0]?.cells[1]?.ch).toBe(' ')
  // A pale star-coloured dot is not a sun.
  const star: BandRow[] = [{ key: 'a', cells: [{ ch: '●', color: '#fff4c2', bg: '#2a2f50' }] }]
  expect(weatherBand(star, fxOf('village', FOG), 0, 0, 'village')[0]?.cells[0]?.ch).toBe('●')
})

test('fog is dark on dark night cells and pale on day cells', () => {
  const rows = (bg: string): BandRow[] => [{ key: 'a', cells: Array.from({ length: 40 }, () => ({ ch: ' ', bg })) }]
  const light = (hex: string | undefined) => Number.parseInt((hex ?? '#000000').slice(1, 3), 16)
  const night = weatherBand(rows('#141a30'), fxOf('village', FOG), 0, 0, 'village')[0]!.cells
  const day = weatherBand(rows('#5a7ea6'), fxOf('village', FOG), 0, 0, 'village')[0]!.cells
  expect(Math.max(...night.map(cell => light(cell.bg)))).toBeLessThan(0x30)
  expect(Math.min(...day.map(cell => light(cell.bg)))).toBeGreaterThan(0x5a)
})
