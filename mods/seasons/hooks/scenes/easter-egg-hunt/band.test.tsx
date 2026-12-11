import { expect, test } from 'claude-code/testing'

import { checkBackdrop, checkBand, checkMounted } from '../check'
import { backdrop } from './backdrop'
import { band, eggAt, eggsOf, hunt } from './band'

test('easter-egg-hunt: every row fills the band exactly, at every width, height and step', { timeoutMs: 60_000 }, () => checkBand(band))

test('easter-egg-hunt: the mod draws the scene with the same rows', { timeoutMs: 60_000 }, ($, on) => checkMounted($, on, 'easter-egg-hunt', band))

test('easter-egg-hunt: the backdrop is a small, safe SVG', () => checkBackdrop(backdrop))

const at = (hour: number) => ({ year: 2027, month: 3, day: 28, hour, minute: 0 })
const input = (tick: number, local: ReturnType<typeof at> | null, fill = 40, maxRows = 4) => ({ columns: 80, maxRows, tick, step: Math.floor(tick / 4), phase: 0, fill, local })
const text = (rows: ReturnType<typeof band>) => (rows ?? []).map(row => row.cells.map(cell => cell.ch).join('')).join('\n')
const count = (rows: ReturnType<typeof band>, ch: string) => text(rows).split(ch).length - 1
const eggs = (rows: ReturnType<typeof band>) => count(rows, '●') + count(rows, '◓')

test('easter-egg-hunt: by day three kids with baskets follow the bunny, even in two rows', () => {
  for (const local of [null, at(14)]) {
    for (const maxRows of [2, 4, 7]) {
      const rows = band(input(1, local, 40, maxRows))

      expect(count(rows, '🐇'), `maxRows ${maxRows}`).toBe(1)
      expect(count(rows, '🧺'), `maxRows ${maxRows}`).toBe(3)
      expect(eggs(rows), `maxRows ${maxRows}`).toBeGreaterThan(0)
    }
  }
})

// Ticks around the moment the bunny starts a new lap at w=80.
const wrapTicks = (): number[] => {
  const first = Array.from({ length: 1000 }, (_, t) => t).find(t => hunt(80, t).lap > hunt(80, 0).lap) ?? 0

  return [0, 30, 77, 151, first - 2, first, first + 2, first + 40]
}

test('easter-egg-hunt: eggs lie only where the bunny has been, also when a lap starts', () => {
  for (const tick of wrapTicks()) {
    for (const local of [at(14), at(23)]) {
      const ground = (band(input(tick, local)) ?? []).at(-1)?.cells ?? []
      const { loop, bunnyAt, lap } = hunt(80, tick)
      // Columns where the bunny hid an egg in its last loop.
      const hidden = new Set(
        [lap - 1, lap].flatMap(l =>
          eggsOf(80, l, 40)
            .filter(egg => eggAt(loop, l, egg.x) < bunnyAt && eggAt(loop, l, egg.x) > bunnyAt - loop)
            .map(egg => egg.x),
        ),
      )

      ground.forEach((cell, x) => {
        if (cell.ch === '●' || cell.ch === '◓') {
          expect(hidden.has(x), `tick ${tick}, col ${x}`).toBe(true)
        }
      })
    }
  }
})

test('easter-egg-hunt: the bunny enters from the left edge when a lap starts', () => {
  const ticks = Array.from({ length: 1000 }, (_, t) => t)
  const first = ticks.find(t => hunt(80, t).lap > hunt(80, 0).lap) ?? 0

  expect(hunt(80, first).bunny).toBe(-2)
})

test('easter-egg-hunt: the kids pick up the eggs they have passed', () => {
  for (const tick of [0, 40, 120]) {
    const { loop, kidsAt, kids, lap } = hunt(80, tick)
    const day = (band(input(tick, at(14))) ?? []).at(-1)?.cells ?? []
    const night = (band(input(tick, at(23))) ?? []).at(-1)?.cells ?? []
    const isEgg = (ch: string | undefined) => ch === '●' || ch === '◓'
    // Eggs a kid has passed (this lap or the last one, as the kids may still
    // be on it), not under a kid or a basket, and lying there at night.
    const passed = [lap - 1, lap].flatMap(l =>
      eggsOf(80, l, 40).filter(
        egg =>
          (kidsAt[egg.kid] ?? 0) >= eggAt(loop, l, egg.x) && !kids.some(k => egg.x >= k && egg.x <= k + 3) && isEgg(night[egg.x]?.ch),
      ),
    )

    expect(passed.length, `tick ${tick}`).toBeGreaterThan(0)
    for (const egg of passed) {
      expect(isEgg(day[egg.x]?.ch), `tick ${tick}, col ${egg.x}`).toBe(false)
    }
  }
  expect(hunt(80, 2).kids).not.toEqual(hunt(80, 0).kids)
})

test('easter-egg-hunt: the bunny is in the garden most of the time', () => {
  for (const w of [60, 80, 130]) {
    const { loop } = hunt(w, 0)
    let seen = 0

    for (let tick = 0; tick < loop * 2; tick += 1) {
      const ground = (band({ ...input(tick, at(14)), columns: w, maxRows: 2 }) ?? []).flatMap(row => row.cells)
      seen += ground.some(cell => cell.ch === '🐇') ? 1 : 0
    }

    expect(seen / (loop * 2), `w ${w}`).toBeGreaterThan(0.6)
  }
})

test('easter-egg-hunt: at night the kids are in bed and the moon is out', () => {
  const night = band(input(5, at(23)))

  expect(count(night, '🧺')).toBe(0)
  expect(count(night, '🌙')).toBe(1)
  expect(count(night, '🐇')).toBe(1)
  expect(count(band(input(5, at(14))), '🌞')).toBe(1)
})

test('easter-egg-hunt: a fuller context hides more eggs', () => {
  expect(eggs(band(input(0, at(23), 100)))).toBeGreaterThan(eggs(band(input(0, at(23), 0))))
})

test('easter-egg-hunt: the desktop shows the kids by day only, and more eggs as the context fills', () => {
  const day = backdrop({ fill: 40, local: at(14) })
  const night = backdrop({ fill: 40, local: at(23) })
  const eggCount = (svg: string) => svg.split('href="#zz"').length - 1

  expect(day).toContain('class="walk"')
  expect(night).not.toContain('class="walk"')
  expect(eggCount(backdrop({ fill: 100, local: null }))).toBeGreaterThan(eggCount(backdrop({ fill: 0, local: null })))
})
