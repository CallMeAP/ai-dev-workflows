import { expect, test } from 'claude-code/testing'
import type { TestBody } from 'claude-code/testing'
import { nightScene } from './scenes/village/backdrop'

const TREE = '🎄'
const SANTA = '🎅'
const DEER = '🦌'
const DOT = '·'
// The star singers' chalk blessing.
const BLESSING = 'C+M+B'

const BAND = {
  plugin: 'seasons',
  component: 'AbovePrompt',
  props: {
    hasSurvey: false,
    isCollapsed: false,
    isWorking: false,
    maxRows: 4,
    bodyColumns: 80,
    scroll: { offset: 0, bodyRows: 4 },
    view: {},
  },
} as const

const STATUS = {
  plugin: 'seasons',
  component: 'StatusLine',
  props: { text: null, isManaged: false, isWorking: false, maxRows: 2, columns: 80 },
} as const

// Midday local time, so the countdown is the same wherever this runs.
const noonOn = (year: number, month: number, day: number): number =>
  new Date(year, month - 1, day, 12).getTime()

test('the garland hangs across the top of the scene', async ($, on) => {
  // The scene is off until /seasons; this test reads it switched on.
  on('state.get', (_, e) => ({ value: { value: e.key === 'isOn' ? true : 0, version: 1 } }))

  const ui = await $.ui.mount({ ...BAND, surface: 'terminal' })

  expect(await ui.find({ type: 'Text', text: TREE })).toBeDefined()
  // Lit bulbs and resting ones, so the string reads as lights and not as a rule.
  expect(await ui.find({ type: 'Text', text: '●' })).toBeDefined()
  expect(await ui.find({ type: 'Text', text: '○' })).toBeDefined()
  await ui.unmount()
})

test('a treeline stands under the flight path', async ($, on) => {
  // The scene is off until /seasons; this test reads it switched on.
  on('state.get', (_, e) => ({ value: { value: e.key === 'isOn' ? true : 0, version: 1 } }))

  const ui = await $.ui.mount({ ...BAND, surface: 'terminal' })

  expect(await ui.find({ type: 'Text', text: /▟▙|▗▖/ })).toBeDefined()
  await ui.unmount()
})

// Cells a row takes on screen: an emoji, the snowman or the sparkle covers two, anything else one.
const cellsOf = (row: string): number =>
  Array.from(row).reduce((sum, glyph) => {
    const point = glyph.codePointAt(0) ?? 0

    return sum + (point >= 0x1f000 || point === 0x26c4 || point === 0x2728 ? 2 : 1)
  }, 0)

// A row's cells, one entry per terminal cell: a wide glyph is followed by ''.
const cellsIn = (row: string): string[] => Array.from(row).flatMap(glyph => (cellsOf(glyph) === 2 ? [glyph, ''] : [glyph]))

// The cell a piece of text starts at in a row, counting wide glyphs as two.
const cellOf = (row: string, piece: string): number => {
  const i = row.indexOf(piece)

  return i < 0 ? -1 : cellsOf(row.slice(0, i))
}

// A row's whole text, read through the runs it is drawn in.
const textOf = (node: unknown): string => {
  if (typeof node === 'string') {
    return node
  }
  if (Array.isArray(node)) {
    return node.map(textOf).join('')
  }
  if (node !== null && typeof node === 'object') {
    const element = node as { children?: unknown; props?: { children?: unknown } }

    return textOf(element.children ?? element.props?.children)
  }

  return ''
}

type Mounted = { find: (query: { key: string }) => Promise<{ children: unknown[] } | undefined> }

const rowOf = async (ui: Mounted, key: string): Promise<string | undefined> => {
  const row = await ui.find({ key })

  return row === undefined ? undefined : textOf(row.children)
}

// One entry per terminal cell of a row, with how it is drawn.
type Look = { ch: string; color?: string; bg?: string; bold: boolean; dim: boolean }

const looksOf = async (ui: Mounted, key: string): Promise<Look[] | undefined> => {
  const row = await ui.find({ key })

  if (row === undefined) {
    return undefined
  }

  return (row.children as { props?: Record<string, unknown>; children?: unknown }[]).flatMap(run =>
    cellsIn(textOf(run.children ?? run)).map(ch => ({
      ch,
      color: run.props?.color as string | undefined,
      bg: run.props?.backgroundColor as string | undefined,
      bold: run.props?.weight === 'bold',
      dim: run.props?.dimColor === true,
    })),
  )
}

// The night sky behind each row of the scene above the snow.
const SKY = {
  garland: '#1b2138',
  ridge: '#20283f',
  sky: '#262f4a',
  roof: '#29324e',
  eaves: '#2c3653',
  trees: '#303a58',
}
const SKY_KEYS = Object.keys(SKY)
const skyOf = (key: string): string => (SKY as Record<string, string>)[key] ?? ''
const brightness = (hex: string): number => [1, 3, 5].reduce((sum, i) => sum + parseInt(hex.slice(i, i + 2), 16), 0)
// How far apart two colours are, summed over red, green and blue.
const distance = (a: string, b: string): number =>
  [1, 3, 5].reduce((sum, i) => sum + Math.abs(parseInt(a.slice(i, i + 2), 16) - parseInt(b.slice(i, i + 2), 16)), 0)

const ROOF = /\u25e2[^\u25e3]*\u25e3/
const SNOWMAN = '\u26c4'
// Falling snow: far flakes are small and dim, near ones bright.
const FAR = /[\u00b7\u02d9]/
const NEAR = /[\u2217\u2745\u2746]/
const FLAKES = /[\u00b7\u02d9\u2217\u2745\u2746]/g
const OWN_FLAKES = /[\u02d9\u2217\u2745\u2746]/g

test('Santa flies in from the right, team first, through the snow', async ($, on) => {
  let at = 0
  // The scene's clock, which the band reads for Santa's place and the snow.
  on('state.get', (_, e) => ({
    value: { value: e.key === 'isOn' ? true : e.key === 'tick' ? at : 0, version: 1 },
  }))

  const skyRow = async (step: number): Promise<string> => {
    at = step

    const ui = await $.ui.mount({ ...BAND, surface: 'terminal' })
    const row = (await rowOf(ui, 'sky')) ?? ''
    await ui.unmount()

    return row
  }

  // At the first step he is still past the right edge.
  expect(await skyRow(0)).not.toContain(DEER)

  // One cell a tick: fully in view by tick 12, and four cells on at 16.
  const first = await skyRow(12)
  const later = await skyRow(16)

  // He has moved one cell a tick to the left, and the team leads the sleigh.
  expect(first.indexOf(DEER) - later.indexOf(DEER)).toBe(4)
  expect(first.indexOf(DEER)).toBeLessThan(first.indexOf(SANTA))
  expect(first).toMatch(FLAKES)
})

// Every row the scene can draw, top to bottom.
const ALL_KEYS = ['garland', 'ridge', 'sky', 'roof', 'eaves', 'trees', 'ground', 'deep', 'pond']
// 95 is what a 100-column terminal leaves the band; odd widths once overflowed.
// Each case looks at every other tick up to 240, longer than any of Santa's
// rounds at these widths, in three parts so no one test runs long on a busy
// machine. The context is 80% full, so the deep snow shows where it fits.
const FILL_CASES = [
  ...[160, 120, 80, 60, 40].flatMap(columns => [2, 3, 4, 5, 6, 7, 8].map(maxRows => [columns, maxRows] as const)),
  ...[95, 61, 24].flatMap(columns => [4, 6, 8].map(maxRows => [columns, maxRows] as const)),
].flatMap(([columns, maxRows]) => [0, 80, 160].map(from => [columns, maxRows, from] as const))

for (const [columns, maxRows, from] of FILL_CASES) {
  test(`every row fills the band exactly, at ${columns} columns and ${maxRows} rows, ticks ${from} on`, { timeoutMs: 20_000 }, async ($, on) => {
    let at = 0
    on('state.get', (_, e) => ({
      value: { value: e.key === 'isOn' ? true : e.key === 'tick' ? at : e.key === 'percent' ? 80 : 0, version: 1 },
    }))

    for (at = from + (maxRows % 2); at < from + 80; at += 2) {
      const ui = await $.ui.mount({
        ...BAND,
        surface: 'terminal',
        props: { ...BAND.props, bodyColumns: columns, maxRows },
      })
      let drawn = 0

      for (const key of ALL_KEYS) {
        const row = await rowOf(ui, key)

        if (row !== undefined) {
          drawn += 1
          expect(`${key} ${cellsOf(row)}`).toBe(`${key} ${columns}`)
        }
      }
      await ui.unmount()
      // The garland always, and never more rows than there is room for.
      expect(drawn).toBeGreaterThan(0)
      expect(drawn).toBeLessThanOrEqual(maxRows)
    }
  })
}

test('Santa stops by the chimney, calls out, sends two gifts down it, and flies on; no gifts lie outside', { timeoutMs: 20_000 }, async ($, on) => {
  let at = 0
  on('state.get', (_, e) => ({
    value: { value: e.key === 'isOn' ? true : e.key === 'tick' ? at : 0, version: 1 },
  }))

  const steps: { x: number; roofX: number; gifts: number; sky: string }[] = []

  // One whole round at 80 columns, and a little more.
  for (at = 0; at < 90; at += 1) {
    const ui = await $.ui.mount({ ...BAND, surface: 'terminal' })
    const sky = (await rowOf(ui, 'sky')) ?? ''
    const roof = (await rowOf(ui, 'roof')) ?? ''
    const trees = (await rowOf(ui, 'trees')) ?? ''
    await ui.unmount()

    steps.push({
      // Each glyph before him takes as many UTF-16 units as cells, so the
      // string index is his column.
      x: sky.indexOf(DEER),
      roofX: roof.indexOf('◢'),
      gifts: (trees.match(/🎁/g) ?? []).length,
      sky,
    })
  }

  // The longest time he stays put, and where.
  let best = { x: -1, from: 0, length: 0 }
  let from = 0

  for (let i = 1; i <= steps.length; i += 1) {
    if (i === steps.length || steps[i]?.x !== steps[from]?.x) {
      const length = i - from

      if ((steps[from]?.x ?? -1) >= 0 && length > best.length) {
        best = { x: steps[from]?.x ?? -1, from, length }
      }
      from = i
    }
  }

  const stop = steps.slice(best.from, best.from + best.length)
  const chimney = (steps[best.from]?.roofX ?? 0) + 6

  // He stays 32 ticks, his sack just left of the chimney, which stays in view.
  // The team, the reins, the sleigh, Santa and the sack take 12 cells.
  expect(best.length).toBe(32)
  expect(best.x + 12).toBe(chimney)
  expect(stop[0]?.sky.indexOf('\u25d3')).toBe(chimney - 1)
  // The lead deer's red nose, and the reins between the team and the sleigh.
  expect(stop[0]?.sky).toMatch(/\u2022🦌🦌🦌~🛷🎅\u25d3/)
  expect(stop[0]?.sky.indexOf('▐')).toBe(chimney)
  // He calls out as he lands, left of his team.
  expect(stop[0]?.sky.indexOf('Ho ho ho!')).toBeGreaterThanOrEqual(0)
  expect(stop[0]?.sky.indexOf('Ho ho ho!')).toBeLessThan(best.x)
  // A gift goes down the chimney, with a sparkle as it goes.
  expect(stop.some(s => s.sky.indexOf('🎁') === chimney)).toBe(true)
  expect(stop.some(s => s.sky.indexOf('✨') === chimney + 1)).toBe(true)
  // Two gifts go down, one after the other, and none is ever left lying by the hut.
  expect(stop.filter(s => s.sky.indexOf('🎁') === chimney).length).toBe(6)
  expect(steps.every(s => s.gifts === 0)).toBe(true)
  // The fire puffs out a burst of smoke as a gift lands in the hearth.
  expect(steps[best.from]?.sky).not.toContain('\u2058')
  expect(stop.some(s => s.sky.indexOf('\u2058') === chimney + 3)).toBe(true)
  // A sparkle trail follows the sack in flight, but not while he is stopped.
  expect(steps[best.from - 1]?.sky).toMatch(/🎅\u25d3[✦✧]/)
  expect(stop[0]?.sky).not.toMatch(/[✦✧]/)
  // Then he flies on to the left.
  expect(steps[best.from + best.length + 1]?.x).toBeLessThan(best.x)
})

const STAND = '🧍'
const THROWING = '🤾'
const DUCK = '🙇'
const TUMBLE = '🤸'
const KID = new RegExp([STAND, THROWING, DUCK, TUMBLE].join('|'), 'g')

test('two children have a snowball fight: an arc over the gap, hits and dodges', { timeoutMs: 20_000 }, async ($, on) => {
  let at = 0
  on('state.get', (_, e) => ({
    value: { value: e.key === 'isOn' ? true : e.key === 'tick' ? at : 0, version: 1 },
  }))

  const balls = new Set<string>()
  const poses = new Set<string>()
  let splash = 0
  let splat = 0

  // Four throws make a round of the fight: 48 ticks.
  for (at = 0; at < 48; at += 1) {
    const ui = await $.ui.mount({ ...BAND, surface: 'terminal', props: { ...BAND.props, maxRows: 5 } })
    const rows = {
      sky: (await rowOf(ui, 'sky')) ?? '',
      roof: (await rowOf(ui, 'roof')) ?? '',
      trees: (await rowOf(ui, 'trees')) ?? '',
    }
    await ui.unmount()

    // Both children are always there, whole figures, in some pose.
    const kids = rows.trees.match(KID) ?? []
    expect(kids.length).toBe(2)
    kids.forEach(kid => poses.add(kid))

    for (const [row, text] of Object.entries(rows)) {
      if (text.includes('●')) {
        balls.add(row)
      }
    }
    splash += rows.trees.includes('✶') ? 1 : 0
    splat += rows.trees.includes('∴') ? 1 : 0
  }

  // The ball flies in an arc, low at the ends and high over the middle.
  expect([...balls].sort()).toEqual(['roof', 'sky', 'trees'])
  // They throw, duck under a miss, and get knocked over by a hit.
  expect([...poses].sort()).toEqual([STAND, THROWING, DUCK, TUMBLE].sort())
  // A hit splashes; a miss lands in the snow behind.
  expect(splash).toBeGreaterThan(0)
  expect(splat).toBeGreaterThan(0)
})

test('no sledding hill: no sledder, no hill, at any width', { timeoutMs: 20_000 }, async ($, on) => {
  let at = 0
  on('state.get', (_, e) => ({
    value: { value: e.key === 'isOn' ? true : e.key === 'tick' ? at : 0, version: 1 },
  }))

  for (const columns of [60, 80, 130]) {
    for (at = 0; at < 60; at += 3) {
      const ui = await $.ui.mount({ ...BAND, surface: 'terminal', props: { ...BAND.props, maxRows: 6, bodyColumns: columns } })
      const rows = [await rowOf(ui, 'roof'), await rowOf(ui, 'eaves'), await rowOf(ui, 'trees')].join('\n')
      await ui.unmount()

      expect(rows).not.toMatch(/◢█+◣|🧒|🚶/)
    }
  }
})

test('it snows harder as the context window fills', { timeoutMs: 20_000 }, async ($, on) => {
  let at = 0
  let full = 0
  on('state.get', (_, e) => ({
    value: { value: e.key === 'isOn' ? true : e.key === 'tick' ? at : e.key === 'percent' ? full : 0, version: 1 },
  }))

  const flakes = async (): Promise<number> => {
    let count = 0

    // Every fourth tick is a new step of the snow; take twenty steps.
    for (at = 0; at < 80; at += 4) {
      const ui = await $.ui.mount({ ...BAND, surface: 'terminal', props: { ...BAND.props, maxRows: 5 } })

      for (const key of ['sky', 'roof', 'trees']) {
        // The scene's own flakes only: the weather layer's steady snow also draws '·'.
        count += (((await rowOf(ui, key)) ?? '').match(OWN_FLAKES) ?? []).length
      }
      await ui.unmount()
    }

    return count
  }

  full = 0
  const light = await flakes()
  full = 100
  const heavy = await flakes()

  // About one column in nine per row when empty, one in five when full.
  expect(light).toBeGreaterThan(0)
  expect(heavy / light).toBeGreaterThan(1.4)
})

test('a decorated tree stands outside, between the children and the snowman', async ($, on) => {
  // The scene is off until /seasons; this test reads it switched on.
  on('state.get', (_, e) => ({ value: { value: e.key === 'isOn' ? true : 0, version: 1 } }))

  const ui = await $.ui.mount({ ...BAND, surface: 'terminal' })
  const sky = (await rowOf(ui, 'sky')) ?? ''
  const roof = (await rowOf(ui, 'roof')) ?? ''
  const trees = (await rowOf(ui, 'trees')) ?? ''
  await ui.unmount()

  // Star, upper tier, lower tier, one above the other.
  const lower = trees.indexOf('\u259f\u2022\u2022\u2022\u2599')

  expect(lower).toBeGreaterThan(-1)
  expect(roof.indexOf('\u259f\u2022\u2599')).toBe(lower + 1)
  expect(sky.indexOf('\u2605')).toBe(lower + 2)
  // Right of the children, left of the snowman.
  expect(lower).toBeGreaterThan(trees.lastIndexOf(STAND))
  expect(lower).toBeLessThan(trees.indexOf(SNOWMAN))
})

test('a snowman and a hut stand among the trees, with smoke from the chimney', async ($, on) => {
  // The scene is off until /seasons; this test reads it switched on.
  on('state.get', (_, e) => ({ value: { value: e.key === 'isOn' ? true : 0, version: 1 } }))

  const ui = await $.ui.mount({ ...BAND, surface: 'terminal' })
  const trees = (await rowOf(ui, 'trees')) ?? ''
  const sky = (await rowOf(ui, 'sky')) ?? ''
  await ui.unmount()

  expect(trees).toContain(SNOWMAN)
  // Window, door, and the hearth window.
  expect(trees).toMatch(/\u25a0 \u25ae \u25a0/)
  // The chimney, and a puff of smoke beside it.
  expect(sky).toMatch(/\u2590 {0,2}[\u00b0\u02da]/)
})

test('the hut needs its roof row: on a two-row band only the snowman stays', async ($, on) => {
  // The scene is off until /seasons; this test reads it switched on.
  on('state.get', (_, e) => ({ value: { value: e.key === 'isOn' ? true : 0, version: 1 } }))

  const ui = await $.ui.mount({
    ...BAND,
    surface: 'terminal',
    props: { ...BAND.props, maxRows: 2 },
  })
  const trees = (await rowOf(ui, 'trees')) ?? ''
  await ui.unmount()

  expect(trees).toContain(SNOWMAN)
  expect(trees).not.toContain('\u25ae')
})

test('snow lies under the trees when there is room, the full width of the band', async ($, on) => {
  // The scene is off until /seasons; this test reads it switched on.
  on('state.get', (_, e) => ({ value: { value: e.key === 'isOn' ? true : 0, version: 1 } }))

  const tall = await $.ui.mount({ ...BAND, surface: 'terminal', props: { ...BAND.props, maxRows: 5 } })
  const row = (await rowOf(tall, 'ground')) ?? ''
  await tall.unmount()

  // Snow glyphs only, but for a glint of moonlight here and there. Thin
  // snow is one flat line, with no step between thin and thinner.
  expect(row.replace(/\u2727/g, '')).toMatch(/^[\u2580\u2588]+$/)
  expect(cellsOf(row)).toBe(BAND.props.bodyColumns)

  // One row shorter, and the ground is the row that goes.
  const short = await $.ui.mount({ ...BAND, surface: 'terminal' })
  expect(await rowOf(short, 'ground')).toBeUndefined()
  await short.unmount()
})

test('a short band keeps the garland and the trees and drops the sky', async ($, on) => {
  // The scene is off until /seasons; this test reads it switched on.
  on('state.get', (_, e) => ({ value: { value: e.key === 'isOn' ? true : 0, version: 1 } }))

  const ui = await $.ui.mount({
    ...BAND,
    surface: 'terminal',
    props: { ...BAND.props, maxRows: 2 },
  })

  expect(await ui.find({ type: 'Text', text: TREE })).toBeDefined()
  expect(await ui.find({ type: 'Text', text: /▟▙|▗▖/ })).toBeDefined()
  // No room for Santa's row at this height.
  expect(await ui.find({ type: 'Text', text: new RegExp(SANTA) })).toBeUndefined()
  await ui.unmount()
})

test('the scene yields the band to a survey', async ($, on) => {
  // The scene is off until /seasons; this test reads it switched on.
  on('state.get', (_, e) => ({ value: { value: e.key === 'isOn' ? true : 0, version: 1 } }))

  const ui = await $.ui.mount({
    ...BAND,
    surface: 'terminal',
    props: { ...BAND.props, hasSurvey: true },
  })

  expect(await ui.find({ type: 'Text', text: TREE })).toBeUndefined()
  await ui.unmount()
})

test('the status line counts the days to Christmas', async ($, on) => {
  // The scene is off until /seasons; this test reads it switched on.
  on('state.get', (_, e) => ({ value: { value: e.key === 'isOn' ? true : 0, version: 1 } }))

  on('clock.now', () => ({ value: noonOn(2026, 12, 20) }))

  const ui = await $.ui.mount({ ...STATUS, surface: 'terminal' })

  expect((await ui.find({ type: 'Text', text: /Weihnachten/ }))?.text).toBe(
    `${TREE} Noch 5 Tage bis Weihnachten`,
  )
  await ui.unmount()
})

test('the countdown reads the eve, the day itself, and the day after', async ($, on) => {
  // The scene is off until /seasons; this test reads it switched on.
  on('state.get', (_, e) => ({ value: { value: e.key === 'isOn' ? true : 0, version: 1 } }))

  let now = 0
  on('clock.now', () => ({ value: now }))

  const days = [
    [noonOn(2026, 12, 24), `${TREE} Morgen ist Weihnachten`],
    [noonOn(2026, 12, 25), `${TREE} Frohe Weihnachten!`],
    // The day after rolls on to next year rather than going negative.
    [noonOn(2026, 12, 26), `${TREE} Noch 364 Tage bis Weihnachten`],
  ] as const

  for (const [at, expected] of days) {
    now = at

    const ui = await $.ui.mount({ ...STATUS, surface: 'terminal' })

    expect((await ui.find({ type: 'Text', text: /Weihnachten/ }))?.text).toBe(expected)
    await ui.unmount()
  }
})

test('the status line keeps what is drawn beneath it', async ($, on) => {
  // The scene is off until /seasons; this test reads it switched on.
  on('state.get', (_, e) => ({ value: { value: e.key === 'isOn' ? true : 0, version: 1 } }))

  on('clock.now', () => ({ value: noonOn(2026, 12, 20) }))
  // Stands for the engine's own row, which draws the status command's output.
  on('ui.render', { component: 'StatusLine' }, ($, e) => {
    const { Text } = $.ui.resolve(e)

    return <Text>{e.props.text}</Text>
  })

  const ui = await $.ui.mount({
    ...STATUS,
    surface: 'terminal',
    props: { ...STATUS.props, text: `main ${DOT} 2 files` },
  })

  expect((await ui.find({ type: 'Text', text: /main/ }))?.text).toBe(`main ${DOT} 2 files`)
  expect((await ui.find({ type: 'Text', text: /Weihnachten/ }))?.text).toBe(
    `${TREE} Noch 5 Tage bis Weihnachten`,
  )
  await ui.unmount()
})

test('off until /seasons: nothing of the scene is drawn', async $ => {
  const band = await $.ui.mount({ ...BAND, surface: 'terminal' })
  expect(await band.find({ type: 'Text', text: TREE })).toBeUndefined()
  await band.unmount()

  const status = await $.ui.mount({ ...STATUS, surface: 'terminal' })
  expect(await status.find({ type: 'Text', text: /Weihnachten/ })).toBeUndefined()
  await status.unmount()
})

test('/seasons turns the scene and the desktop look on, and again turns them off', async ($, on) => {
  const looks: string[] = []

  on('clock.now', () => ({ value: noonOn(2026, 12, 20) }))
  on('clock.every', () => ({ value: undefined }))
  on('ui.toast', () => ({ value: undefined }))
  on('ui.log', () => ({ value: undefined }))
  on('session.usage', () => ({
    value: { startedAt: 0, context: { window: 200_000, percent: 42 }, rateLimits: [] },
  }))
  on('theme.set', (_, e) => {
    looks.push(`set ${e.backdrop !== undefined && 'scene' in e.backdrop ? e.backdrop.scene : 'none'}`)

    return { value: { isDrawn: false, reason: 'a test draws no theme' } }
  })
  on('theme.clear', () => {
    looks.push('clear')

    return { value: { isDrawn: false, reason: 'a test draws no theme' } }
  })

  // The engine stamps where a run came from and how it shows; a test leaves them out.
  const seasons = (args: string) =>
    $.command.run({ command: 'seasons', args } as Parameters<typeof $.command.run>[0])

  const garland = async (): Promise<boolean> => {
    const ui = await $.ui.mount({ ...BAND, surface: 'terminal' })
    const found = await ui.find({ type: 'Text', text: TREE })
    await ui.unmount()

    return found !== undefined
  }

  expect(await garland()).toBe(false)

  const turnedOn = await seasons('')
  expect(turnedOn.text).toMatch(/on for this session/)
  expect(await garland()).toBe(true)
  expect(looks).toEqual(['set christmas-night'])

  const turnedOff = await seasons('')
  expect(turnedOff.text).toBe('Seasonal scene off.')
  expect(await garland()).toBe(false)
  expect(looks).toEqual(['set christmas-night', 'clear'])

  // `on` and `off` say what they want, whatever the state.
  await seasons('on')
  await seasons('on')
  expect(await garland()).toBe(true)
  await seasons('off')
  expect(await garland()).toBe(false)

  // The old name /christmas still runs it, with a one-line hint first.
  const old = await $.command.run({ command: 'christmas', args: 'on' } as Parameters<typeof $.command.run>[0])
  expect(old.text?.split('\n')[0]).toBe('/christmas is now /seasons.')
  expect(old.text).toMatch(/on for this session/)
  expect(await garland()).toBe(true)
  const oldOff = await $.command.run({ command: 'christmas', args: 'off' } as Parameters<typeof $.command.run>[0])
  expect(oldOff.text).toBe('/christmas is now /seasons.\nSeasonal scene off.')
  expect(await garland()).toBe(false)
})

test('the snow lies deeper as the context window fills', async ($, on) => {
  let full = 0
  on('state.get', (_, e) => ({
    value: { value: e.key === 'isOn' ? true : e.key === 'percent' ? full : 0, version: 1 },
  }))

  const groundRows = async (): Promise<string[]> => {
    // Five rows, the eaves row, and one more for the deep snow.
    const ui = await $.ui.mount({ ...BAND, surface: 'terminal', props: { ...BAND.props, maxRows: 7 } })
    const rows = [await rowOf(ui, 'ground'), await rowOf(ui, 'deep')]
    await ui.unmount()

    // The rows of lying snow, without the glints, the path from the big hut's door and its lanterns.
    return rows.filter(row => row !== undefined).map(row => row.replace(/[\u2727\u2592\u00a1]/g, ''))
  }

  full = 0
  const empty = await groundRows()
  full = 100
  const packed = await groundRows()

  // A dusting in one row at first, never a full block.
  expect(empty.length).toBe(1)
  expect(empty[0]).not.toContain('\u2588')
  // Two rows once the window is full, the top one solid snow but for the big tree's trunk.
  expect(packed.length).toBe(2)
  expect(packed[0]?.replace('\u2580', '')).toMatch(/^\u2588+$/)
})

test('with a row to spare, far mountains stand behind the scene, with a village and a cottage', async ($, on) => {
  on('state.get', (_, e) => ({ value: { value: e.key === 'isOn' ? true : 0, version: 1 } }))

  // Five rows are all taken and a sixth goes to the eaves row; a seventh goes
  // to the mountains while the snow is shallow.
  const six = await $.ui.mount({ ...BAND, surface: 'terminal', props: { ...BAND.props, maxRows: 6 } })
  expect(await rowOf(six, 'ridge')).toBeUndefined()
  await six.unmount()

  const seven = await $.ui.mount({ ...BAND, surface: 'terminal', props: { ...BAND.props, maxRows: 7 } })
  const ridge = (await rowOf(seven, 'ridge')) ?? ''
  await seven.unmount()

  expect(ridge).toMatch(/[▁-▇]{3}/)
  // The cottage and the lights of the village in the valleys.
  expect(ridge).toContain('⌂')
  expect(ridge).toContain('·')
})

test('with no sky row, the chimney stands in the roof and smokes', async ($, on) => {
  on('state.get', (_, e) => ({ value: { value: e.key === 'isOn' ? true : 0, version: 1 } }))

  const ui = await $.ui.mount({ ...BAND, surface: 'terminal', props: { ...BAND.props, maxRows: 3 } })
  const roof = (await rowOf(ui, 'roof')) ?? ''
  await ui.unmount()

  // The chimney sits in the roof, with a puff of smoke past the roof's edge.
  expect(roof).toMatch(/\u25e2[^\u25e3]*\u2590[^\u25e3]*\u25e3[ \u00b7\u02d9\u2217\u2745\u2746]*[\u00b0\u2218\u02da]/)
})

test('smoke rises from the chimney, drifts with the wind and thins out', async ($, on) => {
  let at = 0
  on('state.get', (_, e) => ({
    value: { value: e.key === 'isOn' ? true : e.key === 'tick' ? at : 0, version: 1 },
  }))

  const SMOKE = /[°˚∘⁘]/
  const highSpots = new Set<string>()

  // Seven steps of the scene, before Santa reaches the hut: at 110 columns he
  // flies over the chimney from tick 41 on and hides it. Seven rows bring the
  // mountains; there is open sky above them right of the chimney, and smoke
  // never covers a peak.
  for (at = 0; at < 28; at += 4) {
    const ui = await $.ui.mount({ ...BAND, surface: 'terminal', props: { ...BAND.props, maxRows: 7, bodyColumns: 110 } })
    const sky = (await rowOf(ui, 'sky')) ?? ''
    const ridge = (await rowOf(ui, 'ridge')) ?? ''
    await ui.unmount()

    // The big hut's brick chimney.
    const chimney = sky.indexOf('▓')

    expect(chimney).toBeGreaterThan(0)
    // A fresh puff right beside the chimney every step.
    expect(sky[chimney + 1]).toBe('°')
    // Older puffs up in the mountains' row, blown right of the chimney.
    const high = cellsIn(ridge)
      .map((ch, x) => (SMOKE.test(ch) && x > chimney ? x : -1))
      .filter(x => x >= 0)

    expect(high.length).toBeGreaterThan(0)
    highSpots.add(high.join(','))
  }

  // The trail changes from step to step.
  expect(highSpots.size).toBeGreaterThan(3)
})

test('far and near snow fall together, snow lies on the trees and the hut, and the snow glints', { timeoutMs: 20_000 }, async ($, on) => {
  let at = 0
  on('state.get', (_, e) => ({
    value: { value: e.key === 'isOn' ? true : e.key === 'tick' ? at : 0, version: 1 },
  }))

  let far = 0
  let near = 0
  let glints = 0

  // 120 columns, where more trees stand.
  for (at = 0; at < 80; at += 4) {
    const ui = await $.ui.mount({ ...BAND, surface: 'terminal', props: { ...BAND.props, maxRows: 5, bodyColumns: 120 } })
    const sky = (await rowOf(ui, 'sky')) ?? ''
    const roof = (await rowOf(ui, 'roof')) ?? ''
    const trees = (await rowOf(ui, 'trees')) ?? ''
    const ground = (await rowOf(ui, 'ground')) ?? ''
    await ui.unmount()

    for (const text of [sky, roof, trees]) {
      far += FAR.test(text) ? 1 : 0
      near += NEAR.test(text) ? 1 : 0
    }
    glints += ground.includes('✧') ? 1 : 0

    if (at === 0) {
      // Snow on the hut's roof, left of the chimney.
      expect(sky).toMatch(/[▁▂]+▐/)
      // Snow on the tip of a near tree: right above its two halves.
      const roofCells = cellsIn(roof)
      const treeCells = cellsIn(trees)
      const caps = roofCells.flatMap((ch, x) => (ch === '▗' && roofCells[x + 1] === '▖' ? [x] : []))
      expect(caps.length).toBeGreaterThan(0)
      for (const x of caps) {
        expect(treeCells.slice(x, x + 2).join('')).toBe('▟▙')
      }
    }
  }

  expect(far).toBeGreaterThan(0)
  expect(near).toBeGreaterThan(0)
  expect(glints).toBeGreaterThan(0)
})

test('with three rows to spare, a child pulls a sled across a frozen pond under a stone bridge', async ($, on) => {
  let at = 0
  let full = 0
  on('state.get', (_, e) => ({
    value: { value: e.key === 'isOn' ? true : e.key === 'tick' ? at : e.key === 'percent' ? full : 0, version: 1 },
  }))

  const walkers: number[] = []

  for (at = 0; at < 8; at += 2) {
    const ui = await $.ui.mount({
      ...BAND,
      surface: 'terminal',
      props: { ...BAND.props, maxRows: 8, bodyColumns: 120 },
    })
    const pond = (await rowOf(ui, 'pond')) ?? ''
    await ui.unmount()

    // The arch bridge with a lamp at each end, and a fence on the far bank.
    expect(pond).toMatch(/¡ *▗▟▀▀▀▙▖ *¡/)
    expect(pond).toContain('┼─┼')
    // The child pulls the sled behind.
    expect(pond).toContain('🚶🛷')
    walkers.push(pond.indexOf('🚶'))
  }

  // They make their way from right to left.
  expect(walkers[walkers.length - 1]).toBeLessThan(walkers[0] ?? 0)

  // The pond lies right under the snow: with the window nearly full there is
  // no deep row between them, the snow above is one flat bank, and snow lies
  // round the ice on the pond's own row.
  full = 80
  const deep = await $.ui.mount({ ...BAND, surface: 'terminal', props: { ...BAND.props, maxRows: 8, bodyColumns: 120 } })
  const bank = (await rowOf(deep, 'ground')) ?? ''
  const pond = (await rowOf(deep, 'pond')) ?? ''
  expect(await rowOf(deep, 'deep')).toBeUndefined()
  await deep.unmount()

  // Solid snow, the glints, the tree's trunk, the path from the door and its
  // lanterns: no thin or empty cell.
  expect(bank).toMatch(/^[\u2588\u2727\u2580\u2592\u00a1]+$/)
  expect(pond.startsWith('\u2588\u2588\u2588')).toBe(true)
  expect(pond.endsWith('\u2588\u2588')).toBe(true)

  // No pond on a five-row band.
  const small = await $.ui.mount({ ...BAND, surface: 'terminal', props: { ...BAND.props, maxRows: 5 } })
  expect(await rowOf(small, 'pond')).toBeUndefined()
  await small.unmount()
})

// Six rows: the first five and the eaves row.
const BIG = { ...BAND.props, maxRows: 6 }

test('with the eaves row, the decorated tree grows a tier, snowy edges, tinsel, a red bauble, a glowing star and a trunk', { timeoutMs: 20_000 }, async ($, on) => {
  let at = 0
  on('state.get', (_, e) => ({
    value: { value: e.key === 'isOn' ? true : e.key === 'tick' ? at : 0, version: 1 },
  }))

  const ui = await $.ui.mount({ ...BAND, surface: 'terminal', props: BIG })
  const sky = (await rowOf(ui, 'sky')) ?? ''
  const roof = (await rowOf(ui, 'roof')) ?? ''
  const eaves = (await rowOf(ui, 'eaves')) ?? ''
  const trees = (await rowOf(ui, 'trees')) ?? ''
  const ground = (await rowOf(ui, 'ground')) ?? ''
  await ui.unmount()

  // Three tiers, each a cell wider each side, the gold tinsel winding down
  // from the middle tier to the lowest, a red bauble low on the left, and
  // bare branches where the snow can settle.
  const lowest = cellOf(trees, '▟◆~•')

  expect(lowest).toBeGreaterThan(-1)
  expect(cellsIn(trees).slice(lowest, lowest + 7).join('')).toMatch(/^▟◆~•[ ˙*]•▙$/)
  expect(cellsIn(eaves).slice(lowest + 1, lowest + 6).join('')).toMatch(/^▟•~[ ˙*]▙$/)
  expect(cellOf(roof, '▟•▙')).toBe(lowest + 2)
  // The tinsel: one cell further left on the lower tier.
  expect(cellsIn(eaves).indexOf('~', lowest)).toBe(lowest + 3)
  expect(cellsIn(trees).indexOf('~', lowest)).toBe(lowest + 2)
  // The star glows on top; the trunk stands in the snow under the middle.
  expect(cellOf(sky, '★')).toBe(lowest + 3)
  expect(cellsIn(sky)[lowest + 2]).toMatch(/[·✦]/)
  expect(cellsIn(ground)[lowest + 3]).toBe('▀')

  // The baubles each blink on their own beat: some lit while others rest,
  // and not all together.
  const beats = new Set<string>()
  let isMixed = false

  for (at = 0; at < 24; at += 1) {
    const tick = await $.ui.mount({ ...BAND, surface: 'terminal', props: BIG })
    const baubles = (await tick.findAll({ type: 'Text', text: '•' })).filter(
      found => found.props.backgroundColor === '#2e8b57',
    )
    await tick.unmount()

    const lit = baubles.map(found => (found.props.dimColor === true ? 'o' : 'O')).join('')

    beats.add(lit)
    isMixed ||= lit.includes('o') && lit.includes('O')
  }

  expect(isMixed).toBe(true)
  expect(beats.size).toBeGreaterThan(2)
})

test('with the eaves row, the snowman is small, two rows of snow, and keeps his hat, carrot, scarf and stick arms, and he waves', async ($, on) => {
  let at = 0
  on('state.get', (_, e) => ({
    value: { value: e.key === 'isOn' ? true : e.key === 'tick' ? at : 0, version: 1 },
  }))

  const arms = new Set<string>()

  // One step he waves (ticks 0 to 3), the next he does not.
  for (at = 0; at < 8; at += 1) {
    const ui = await $.ui.mount({ ...BAND, surface: 'terminal', props: BIG })
    const roof = (await rowOf(ui, 'roof')) ?? ''
    const eaves = (await rowOf(ui, 'eaves')) ?? ''
    const trees = (await rowOf(ui, 'trees')) ?? ''
    const parts = (await ui.findAll({ type: 'Text' })).map(found => `${found.props.color}/${found.props.backgroundColor}`)
    await ui.unmount()

    // No emoji snowman here; a head over a body, three cells wide at most.
    expect(trees).not.toContain(SNOWMAN)
    const body = cellOf(trees, '╲▔')

    expect(body).toBeGreaterThan(-1)
    // The head with its carrot sits on the body; nothing of him in the roof row.
    expect(cellOf(eaves, '▀▸')).toBe(body + 1)
    expect(cellsIn(roof)[body + 1]).not.toBe('▀')
    // The hat over the face, and the red scarf on the body.
    expect(parts).toContain('#1b1b22/#e6eef5')
    expect(parts).toContain('#d7263d/#e6eef5')
    arms.add(`${at < 4 ? 'waving' : 'still'} ${cellsIn(trees)[body + 2]}`)
  }

  expect([...arms].sort()).toEqual(['still ╱', 'waving ─'])

  // With five rows the emoji snowman stays.
  const small = await $.ui.mount({ ...BAND, surface: 'terminal', props: { ...BAND.props, maxRows: 5 } })
  expect((await rowOf(small, 'trees')) ?? '').toContain(SNOWMAN)
  await small.unmount()
})

test('with the eaves row, the hut has a snowy roof, a gable window, icicles, warm windows, a wreath, a lantern, firewood and lanterns along its path', async ($, on) => {
  on('state.get', (_, e) => ({ value: { value: e.key === 'isOn' ? true : 0, version: 1 } }))

  const ui = await $.ui.mount({ ...BAND, surface: 'terminal', props: BIG })
  const sky = (await rowOf(ui, 'sky')) ?? ''
  const roof = (await rowOf(ui, 'roof')) ?? ''
  const eaves = (await rowOf(ui, 'eaves')) ?? ''
  const trees = (await rowOf(ui, 'trees')) ?? ''
  const ground = (await rowOf(ui, 'ground')) ?? ''
  const groundLooks = (await looksOf(ui, 'ground')) ?? []
  const path = (await ui.findAll({ type: 'Text' })).filter(found => found.props.color === '#aab4c0')
  await ui.unmount()

  // Walls: an icicle under the eaves, framed windows, the lantern, the door
  // with its wreath, and the firewood under the right of the roof.
  const hut = cellOf(trees, '╵ ▐┼▌¡◎· ▐┼▌▤')

  expect(hut).toBeGreaterThan(-1)
  // The lower roof with its lights over the walls, the snowy upper roof above it,
  // and the brick chimney smoking on top.
  expect(cellOf(eaves, '◢•')).toBe(hut)
  expect(cellOf(roof, '◢▀▀')).toBe(hut + 1)
  expect(roof).toMatch(/◢▀{4}▪▀{4}◣/)
  expect(cellOf(sky, '▓')).toBe(hut + 9)
  expect(sky).toMatch(/[▁▂]+▓[°˚]/)
  // Soft warm window light on the snow, and the path from the door with a
  // lantern each side of it.
  const lit = groundLooks.filter(look => look.ch === '▀' && look.color !== '#e6eef5' && look.color !== '#aab4c0' && look.color !== '#5a3a1f')
  expect(lit.length).toBeGreaterThan(0)
  expect(lit.every(look => distance(look.color ?? '', '#e6eef5') < 60)).toBe(true)
  // On thin snow the path is part of the snow line, in a darker grey.
  expect(cellsIn(ground).slice(hut + 5, hut + 9).join('')).toBe('¡▀▀¡')
  expect(path.length).toBeGreaterThan(0)
})

test('the lanterns along the path flicker', async ($, on) => {
  let at = 0
  on('state.get', (_, e) => ({
    value: { value: e.key === 'isOn' ? true : e.key === 'tick' ? at : 0, version: 1 },
  }))

  const looks = new Set<string>()

  for (at = 0; at < 6; at += 1) {
    const ui = await $.ui.mount({ ...BAND, surface: 'terminal', props: BIG })
    const flames = (await ui.findAll({ type: 'Text', text: '¡' })).map(found => `${found.props.color} ${found.props.weight ?? ''}`)
    await ui.unmount()

    flames.forEach(look => looks.add(look))
  }

  expect(looks.size).toBeGreaterThan(2)
})

test('the snow gathers on the hut roof in lumps that come and go', async ($, on) => {
  let at = 0
  on('state.get', (_, e) => ({
    value: { value: e.key === 'isOn' ? true : e.key === 'tick' ? at : 0, version: 1 },
  }))

  const lines = new Set<string>()

  for (at = 0; at < 96; at += 4) {
    const ui = await $.ui.mount({ ...BAND, surface: 'terminal', props: BIG })
    const sky = (await rowOf(ui, 'sky')) ?? ''
    await ui.unmount()

    lines.add(sky.match(/[▁▂]+▓/)?.[0] ?? '')
  }

  // Santa and the gifts hide the chimney while he is there.
  lines.delete('')
  expect([...lines].some(line => line.includes('▂'))).toBe(true)
  expect([...lines].some(line => line.includes('▁'))).toBe(true)
  expect(lines.size).toBeGreaterThan(3)
})

test('a full moon hangs in its halo over the lane, with its light on the snow and the ice', { timeoutMs: 20_000 }, async ($, on) => {
  let at = 0
  on('state.get', (_, e) => ({
    value: { value: e.key === 'isOn' ? true : e.key === 'tick' ? at : 0, version: 1 },
  }))

  for (const columns of [40, 60, 80, 130]) {
    const ui = await $.ui.mount({ ...BAND, surface: 'terminal', props: { ...BAND.props, maxRows: 8, bodyColumns: columns } })
    const sky = (await rowOf(ui, 'sky')) ?? ''
    const skyLooks = (await looksOf(ui, 'sky')) ?? []
    const pondLooks = (await looksOf(ui, 'pond')) ?? []
    await ui.unmount()

    // Right of the chimney and its smoke.
    const moon = cellOf(sky, '🌕')

    expect(moon).toBeGreaterThan(cellOf(sky, '▓') + 8)
    // The moon sits right in the night sky: no box of another colour round it.
    for (const x of [moon - 1, moon, moon + 1, moon + 2]) {
      expect(skyLooks[x]?.bg).toBe(SKY.sky)
    }
    // The moon's path on the ice lies right under it.
    if (columns >= 60) {
      expect(Math.abs(pondLooks.findIndex(look => look.bg === '#c6e5f3') - moon)).toBeLessThanOrEqual(3)
    }
  }

  // The snow under the moon glints far more often than elsewhere.
  let under = 0
  let away = 0

  for (at = 0; at < 160; at += 4) {
    const ui = await $.ui.mount({ ...BAND, surface: 'terminal', props: { ...BAND.props, maxRows: 6, bodyColumns: 130 } })
    const sky = (await rowOf(ui, 'sky')) ?? ''
    const ground = Array.from((await rowOf(ui, 'ground')) ?? '')
    await ui.unmount()

    const moon = cellOf(sky, '🌕')

    if (moon < 0) {
      continue
    }
    ground.forEach((ch, x) => {
      if (ch === '✧') {
        if (Math.abs(x - moon) <= 6) {
          under += 1
        } else {
          away += 1
        }
      }
    })
  }

  // 13 cells under the moon against about 117 elsewhere.
  expect(under / 13).toBeGreaterThan((away / 117) * 2)

  // No sky row, no moon.
  const low = await $.ui.mount({ ...BAND, surface: 'terminal', props: { ...BAND.props, maxRows: 3 } })
  expect(await low.find({ type: 'Text', text: /🌕/ })).toBeUndefined()
  await low.unmount()
})

test('street lamps stand in pools of warm light, one in the lane and one by the children', async ($, on) => {
  on('state.get', (_, e) => ({ value: { value: e.key === 'isOn' ? true : 0, version: 1 } }))

  const ui = await $.ui.mount({ ...BAND, surface: 'terminal', props: { ...BIG, bodyColumns: 130 } })
  const trees = (await rowOf(ui, 'trees')) ?? ''
  const treeLooks = (await looksOf(ui, 'trees')) ?? []
  const groundLooks = (await looksOf(ui, 'ground')) ?? []
  await ui.unmount()

  const hutEnd = cellOf(trees, '▤')
  const cells = cellsIn(trees)
  // A lamp is a '¡' outside the hut's walls.
  const lamps = cells.flatMap((ch, x) => (ch === '¡' && (x > hutEnd || x < hutEnd - 12) ? [x] : []))

  expect(lamps.length).toBe(2)
  expect(lamps[0]).toBeLessThan(cellOf(trees, '◆'))
  expect(lamps[1]).toBeGreaterThan(hutEnd)
  for (const x of lamps) {
    // A soft warm tint on the lamp's own cell, close to the night sky; the cells beside it stay sky.
    const tint = treeLooks[x]?.bg ?? ''

    expect(tint).not.toBe(SKY.trees)
    expect(distance(tint, SKY.trees)).toBeLessThan(80)
    expect(treeLooks[x - 1]?.bg).toBe(SKY.trees)
    expect(treeLooks[x + 1]?.bg).toBe(SKY.trees)
    // The snow under it is lit a little, brightest right under the lamp.
    const under = groundLooks[x]?.color ?? ''

    expect(under).not.toBe('#e6eef5')
    expect(distance(under, '#e6eef5')).toBeLessThan(60)
  }
})

test('the snow rows at the bottom of the band leave no terminal colour showing', { timeoutMs: 20_000 }, async ($, on) => {
  let at = 0
  let full = 0
  on('state.get', (_, e) => ({
    value: { value: e.key === 'isOn' ? true : e.key === 'tick' ? at : e.key === 'percent' ? full : 0, version: 1 },
  }))

  for (const columns of [60, 80, 130]) {
    for (const maxRows of [5, 6, 7]) {
      for (full of [0, 100]) {
        for (at = 0; at < 120; at += 11) {
          const ui = await $.ui.mount({ ...BAND, surface: 'terminal', props: { ...BAND.props, maxRows, bodyColumns: columns } })
          const rows = await Promise.all(['ground', 'deep'].map(key => looksOf(ui, key)))
          await ui.unmount()

          for (const looks of rows) {
            for (const look of looks ?? []) {
              expect(look.bg).toBeDefined()
            }
          }
        }
      }
    }
  }
})

test('now and then the star singers sing beside the neighbour and beside the hut, never in front of a door, and walk on out of the band', { timeoutMs: 20_000 }, async ($, on) => {
  let at = 0
  on('state.get', (_, e) => ({
    value: { value: e.key === 'isOn' ? true : e.key === 'tick' ? at : 0, version: 1 },
  }))

  const KINGS = '🤴🧙👳'
  const KING = /🤴|🧙|👳/
  let away = 0
  let leaving = 0
  let singingAtHut = 0
  let singingAtHome = 0
  const spots = new Set<number>()

  // One whole round at 80 columns: 168 ticks.
  for (at = 0; at < 168; at += 2) {
    const ui = await $.ui.mount({ ...BAND, surface: 'terminal', props: BIG })
    const sky = (await rowOf(ui, 'sky')) ?? ''
    const roof = (await rowOf(ui, 'roof')) ?? ''
    const eaves = (await rowOf(ui, 'eaves')) ?? ''
    const trees = (await rowOf(ui, 'trees')) ?? ''
    await ui.unmount()

    const x = cellOf(trees, KINGS)
    const hutEnd = cellOf(trees, '▤')
    // The neighbour's roof, out to the right edge, and where they stand to
    // sing there: just left of it.
    const neighbour = cellOf(roof, '◢▀▀▀▪▀▀▀◣')
    const home = neighbour - 6
    // While they sing the star is held still with a glint beside it.
    const isSinging = /⋅★|★⋅/.test(eaves)

    expect(neighbour).toBe(80 - 9)
    expect(neighbour).toBeGreaterThan(hutEnd)
    // The roofs are never covered by the star or the notes.
    expect(roof).toMatch(/◢▀▀▀▪▀▀▀◣$/)
    expect(eaves).toMatch(/◢(• • • • • •|• •C\+M\+B• •)◣/)

    if (x < 0) {
      // One or two of them only while they walk out at the right edge.
      const kings = cellsIn(trees).flatMap((ch, col) => (KING.test(ch) ? [col] : []))

      if (kings.length > 0) {
        // Partly behind the neighbour's house, or at the right edge.
        expect(kings[0]).toBeGreaterThanOrEqual(80 - 9 - 5)
        leaving += 1
      } else {
        away += 1
      }
      continue
    }
    spots.add(x)
    // The star on its pole goes in front, in the row above, unless a roof is there.
    expect(['★', '✦', '▀', '◢', '◣', '╵', '▁', ...BLESSING]).toContain(cellsIn(eaves)[x - 1])
    expect(['│', '╿']).toContain(cellsIn(trees)[x - 1])

    if (isSinging) {
      expect(cellsIn(eaves)[x - 1]).toBe('★')
      // Never in front of the neighbour's windows and door.
      expect(x + 6).toBeLessThanOrEqual(neighbour)
    }
    if (isSinging && x === hutEnd + 2) {
      singingAtHut += 1
    }
    if (isSinging && x === home) {
      singingAtHome += 1
    }
    // Always right of the hut: they never walk through it.
    expect(x).toBeGreaterThan(hutEnd)
  }

  // Away most of the time, singing at both houses, walking between them, and out.
  expect(away).toBeGreaterThan(30)
  expect(leaving).toBeGreaterThan(0)
  expect(singingAtHut).toBe(8)
  expect(singingAtHome).toBe(8)
  expect(spots.size).toBeGreaterThan(8)

  // Without the neighbour's house they come in at the right edge, and sing
  // only at the hut.
  let atEdge = 0
  let homeSongs = 0

  for (at = 80; at < 104; at += 2) {
    const small = await $.ui.mount({ ...BAND, surface: 'terminal', props: { ...BAND.props, maxRows: 4, bodyColumns: 60 } })
    const roof = (await rowOf(small, 'roof')) ?? ''
    const trees = (await rowOf(small, 'trees')) ?? ''
    await small.unmount()

    // No neighbour's house here: the hut's walls are the only ones.
    expect((trees.match(/■ ▮ ■/g) ?? []).length).toBeLessThanOrEqual(1)
    atEdge += cellOf(trees, KINGS) === 54 ? 1 : 0
    homeSongs += cellOf(trees, KINGS) === 54 && /[♪♫]/.test(roof) ? 1 : 0
  }
  expect(atEdge).toBeGreaterThan(0)
  expect(homeSongs).toBe(0)
})

test('now and then the dog dashes over the ice, faster than the child', async ($, on) => {
  let at = 0
  on('state.get', (_, e) => ({
    value: { value: e.key === 'isOn' ? true : e.key === 'tick' ? at : 0, version: 1 },
  }))

  const dog: number[] = []
  let gone = 0

  // Ticks 20 to 29 one by one, when the dog has run past the child, then
  // every fifth tick of one whole round.
  const ticks = [...Array.from({ length: 10 }, (_, i) => 20 + i), ...Array.from({ length: 22 }, (_, i) => 30 + i * 5)]
  let seen = 0

  for (at of ticks) {
    const ui = await $.ui.mount({ ...BAND, surface: 'terminal', props: { ...BAND.props, maxRows: 8, bodyColumns: 80 } })
    const pond = (await rowOf(ui, 'pond')) ?? ''
    await ui.unmount()

    const x = cellOf(pond, '🐕')

    if (at < 30) {
      dog.push(x)
    } else if (x < 0) {
      gone += 1
    } else {
      seen += 1
    }
  }

  // A cell a tick, right to left, where the child walks a cell every two.
  const shown = dog.flatMap((x, t) => (x >= 0 ? [[t, x] as const] : []))

  expect(shown.length).toBe(10)
  for (let i = 1; i < shown.length; i += 1) {
    const [t0, x0] = shown[i - 1] ?? [0, 0]
    const [t1, x1] = shown[i] ?? [0, 0]

    expect(x0 - x1).toBe(t1 - t0)
  }
  // Then away for a while, and back again.
  expect(gone).toBeGreaterThan(5)
  expect(seen).toBeGreaterThan(5)
})

test('snow falls in three layers: far, middle and near', async ($, on) => {
  let at = 0
  on('state.get', (_, e) => ({
    value: { value: e.key === 'isOn' ? true : e.key === 'tick' ? at : e.key === 'percent' ? 60 : 0, version: 1 },
  }))

  const kinds = { far: 0, mid: 0, near: 0 }

  for (at = 0; at < 40; at += 2) {
    const ui = await $.ui.mount({ ...BAND, surface: 'terminal', props: { ...BIG, bodyColumns: 120 } })
    const texts = await ui.findAll({ type: 'Text' })
    await ui.unmount()

    for (const found of texts) {
      const text = String(found.text ?? '')

      if (found.props.color === '#9fd8ef' && found.props.dimColor === true && /[·˙]/.test(text)) {
        kinds.far += 1
      }
      if (found.props.color === '#e6eef5' && found.props.weight !== 'bold' && /[∗⁎]/.test(text)) {
        kinds.mid += 1
      }
      if (found.props.color === '#e6eef5' && found.props.weight === 'bold' && /[❅❆]/.test(text)) {
        kinds.near += 1
      }
    }
  }

  // Far flakes are the most, near flakes the fewest.
  expect(kinds.near).toBeGreaterThan(0)
  expect(kinds.mid).toBeGreaterThan(kinds.near)
  expect(kinds.far).toBeGreaterThan(kinds.mid)
})

test('now and then a gust blows streaks of wind across the sky', async ($, on) => {
  let at = 0
  on('state.get', (_, e) => ({
    value: { value: e.key === 'isOn' ? true : e.key === 'tick' ? at : 0, version: 1 },
  }))

  let gusts = 0
  let calm = 0

  // Every other tick of three gust periods.
  for (at = 0; at < 120; at += 3) {
    const ui = await $.ui.mount({ ...BAND, surface: 'terminal', props: { ...BAND.props, maxRows: 4, bodyColumns: 120 } })
    const wind = (await ui.findAll({ type: 'Text', text: /~/ })).filter(found => found.props.color === '#9fd8ef')
    await ui.unmount()

    if (wind.length > 0) {
      gusts += 1
    } else {
      calm += 1
    }
  }

  expect(gusts).toBeGreaterThan(1)
  expect(calm).toBeGreaterThan(gusts * 3)
})

test('falling snow settles on the bare branches of the big tree', async ($, on) => {
  let at = 0
  on('state.get', (_, e) => ({
    value: { value: e.key === 'isOn' ? true : e.key === 'tick' ? at : e.key === 'percent' ? 60 : 0, version: 1 },
  }))

  let settled = 0

  for (at = 0; at < 30; at += 1) {
    const ui = await $.ui.mount({ ...BAND, surface: 'terminal', props: BIG })
    const onPine = (await ui.findAll({ type: 'Text', text: /[˙*]/ })).filter(found => found.props.backgroundColor === '#2e8b57')
    await ui.unmount()

    settled += onPine.length > 0 ? 1 : 0
  }

  expect(settled).toBeGreaterThan(0)
  expect(settled).toBeLessThan(30)
})

const BACKDROP = {
  plugin: 'seasons',
  component: 'Backdrop',
  props: { scene: 'christmas-night', plugin: 'seasons', glass: false },
} as const

test('the desktop and mobile apps draw the night behind the conversation', async ($, on) => {
  let full = 0
  on('state.get', (_, e) => ({
    value: { value: e.key === 'isOn' ? true : e.key === 'percent' ? full : 0, version: 1 },
  }))

  const scene = async (surface: 'desktop' | 'mobile'): Promise<string> => {
    const ui = await $.ui.mount({ ...BACKDROP, surface })
    const svg = await ui.find({ type: 'Svg' })
    await ui.unmount()

    expect(svg).toBeDefined()

    return String(svg?.props.source ?? '')
  }

  for (const surface of ['desktop', 'mobile'] as const) {
    full = 0
    const early = await scene(surface)
    full = 100
    const late = await scene(surface)

    // Inside the engine's bound, and pure vector.
    expect(late.length).toBeLessThan(131_072)
    expect(late).not.toMatch(/&|href="(?!#)|<image|data:|foreignObject/)
    // The snow line rises as the window fills.
    const snowLine = (svg: string) => Number(svg.match(/<path d="M0 ([0-9.]+)[^"]*" fill="url\(#drift\)"/)?.[1])
    expect(snowLine(late)).toBeLessThan(snowLine(early))
  }
})

test('on the desktop the band above the prompt stays empty: the backdrop is the scene', async ($, on) => {
  on('state.get', (_, e) => ({ value: { value: e.key === 'isOn' ? true : 0, version: 1 } }))

  const ui = await $.ui.mount({ ...BAND, surface: 'desktop' })
  expect(await ui.find({ type: 'Text', text: TREE })).toBeUndefined()
  await ui.unmount()
})

test('the pond is pale blue ice with soft cracks, a sparkle now and then, and snow at both shores', { timeoutMs: 20_000 }, async ($, on) => {
  let at = 0
  on('state.get', (_, e) => ({
    value: { value: e.key === 'isOn' ? true : e.key === 'tick' ? at : 0, version: 1 },
  }))

  let sparkles = 0
  let shines = 0

  for (const columns of [60, 80, 130]) {
    for (at = 0; at < 40; at += 1) {
      const ui = await $.ui.mount({ ...BAND, surface: 'terminal', props: { ...BAND.props, maxRows: 8, bodyColumns: columns } })
      const pond = (await rowOf(ui, 'pond')) ?? ''
      const ice = (await ui.findAll({ type: 'Text' })).filter(found => found.props.backgroundColor === '#93c1d8')
      const shine = (await ui.findAll({ type: 'Text' })).filter(found => found.props.backgroundColor === '#c6e5f3')
      // Soft curved cracks on the bare ice, some of them sparkling.
      const cracks = ((await looksOf(ui, 'pond')) ?? []).filter(look => (look.bg === '#93c1d8' || look.bg === '#a3cce0') && /[‿⌒✧]/.test(look.ch))
      await ui.unmount()

      // Pale ice, and the row still fills the band.
      expect(ice.length).toBeGreaterThan(0)
      expect(cellsOf(pond)).toBe(columns)
      // Cracks in the ice, and snow drifted onto it at the left shore.
      expect(cracks.length).toBeGreaterThan(0)
      expect(pond.startsWith('███▌')).toBe(true)
      sparkles += pond.includes('✧') ? 1 : 0
      shines += shine.length > 0 ? 1 : 0
    }
  }

  // The cracks catch the light on some steps, not on all.
  expect(sparkles).toBeGreaterThan(0)
  expect(sparkles).toBeLessThan(120)
  // Brighter ice under the moon, unless the dog or the child runs over it.
  expect(shines).toBeGreaterThan(100)
})

test('on the desktop the pond is a glossy frozen lake with cracks, frost and skate tracks', () => {
  const svg = nightScene(20)

  // Pale glassy ice, frost at the edge, and the moon mirrored in it.
  expect(svg).toContain('<linearGradient id="ice" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#8fb4d6"/>')
  expect(svg).toContain('fill="url(#frost)"')
  expect(svg).toContain('fill="url(#moonice)"')
  expect(svg).toContain('fill="url(#sheen)"')
  // White cracks and skate tracks, all inside the pond.
  const pond = svg.slice(svg.indexOf('<g clip-path="url(#pond)">'))
  expect(pond.match(/stroke="#ffffff"/g)?.length ?? 0).toBeGreaterThanOrEqual(2)
  // The dog and the child are still on the ice.
  expect(svg).toContain('class="walk"')
  expect(svg).toContain('class="dash"')
})

// A test's view of the scene at one tick: the band is mounted with these props.
const clockAt = (on: Parameters<TestBody>[1], now: () => number, full = 0) =>
  on('state.get', (_, e) => ({
    value: { value: e.key === 'isOn' ? true : e.key === 'tick' ? now() : e.key === 'percent' ? full : 0, version: 1 },
  }))

test('the night sky fills every row above the snow: the moon\'s navy, lighter towards the horizon, with no terminal colour showing through', { timeoutMs: 20_000 }, async ($, on) => {
  let at = 0
  clockAt(on, () => at, 40)

  for (const columns of [40, 60, 80, 130]) {
    for (const maxRows of [4, 6, 8]) {
      // Santa, the singers, the shooting star and the northern lights all pass in these ticks.
      for (at of [0, 37, 96, 155, 157, 330, 420]) {
        const ui = await $.ui.mount({ ...BAND, surface: 'terminal', props: { ...BAND.props, maxRows, bodyColumns: columns } })

        for (const key of SKY_KEYS) {
          const looks = await looksOf(ui, key)

          if (looks === undefined) {
            continue
          }
          // Every glyph in a sky row has a background, its own or the sky's.
          expect(looks.flatMap((look, x) => (look.bg === undefined ? [`${key} ${x} ${look.ch}`] : []))).toEqual([])
          // Most of the row is the sky itself.
          expect(looks.filter(look => look.bg === skyOf(key)).length).toBeGreaterThan(looks.length / 2)
        }
        await ui.unmount()
      }
    }
  }

  // The moon's own navy in its row, darker above and lighter towards the horizon.
  expect(SKY.sky).toBe('#262f4a')
  const order = ['garland', 'ridge', 'sky', 'roof', 'eaves', 'trees'].map(key => brightness(skyOf(key)))
  for (let i = 1; i < order.length; i += 1) {
    expect(order[i]).toBeGreaterThan(order[i - 1] ?? 0)
  }
})

// Six rows at 80 columns: the neighbour's house is there, and the singers come round from tick 80.
const SINGERS_BAND = { ...BAND.props, maxRows: 6 }

type SingersSeen = { at: number; x: number; trees: string; eaves: string; roof: string; sky: string; eavesLooks: Look[]; groundLooks: Look[] }

// What the band shows of the singers at each tick in `ticks`.
const watchSingers = async ($: Parameters<TestBody>[0], ticks: number[], setAt: (n: number) => void): Promise<SingersSeen[]> => {
  const seen: SingersSeen[] = []

  for (const n of ticks) {
    setAt(n)
    const ui = await $.ui.mount({ ...BAND, surface: 'terminal', props: SINGERS_BAND })
    const trees = (await rowOf(ui, 'trees')) ?? ''

    seen.push({
      at: n,
      x: cellOf(trees, '🤴🧙👳'),
      trees,
      eaves: (await rowOf(ui, 'eaves')) ?? '',
      roof: (await rowOf(ui, 'roof')) ?? '',
      sky: (await rowOf(ui, 'sky')) ?? '',
      eavesLooks: (await looksOf(ui, 'eaves')) ?? [],
      groundLooks: (await looksOf(ui, 'ground')) ?? [],
    })
    await ui.unmount()
  }

  return seen
}

// While they sing the star is held still with a glint beside it (the hut's
// roof edge may hide the other one).
const isSinging = (s: SingersSeen): boolean => s.x >= 0 && /⋅★|★⋅/.test(s.eaves)

test('the star singers are three different kings with a star on a pole that bobs as they walk, a lantern, and notes that rise and drift', { timeoutMs: 20_000 }, async ($, on) => {
  let at = 0
  clockAt(on, () => at)

  const seen = await watchSingers($, Array.from({ length: 168 }, (_, i) => 80 + i), n => (at = n))
  const walking = seen.filter(s => s.x >= 0 && !isSinging(s))
  const singing = seen.filter(isSinging)
  const stars = new Set<string>()
  const poles = new Set<string>()
  const noteRows = new Set<string>()
  const noteSpots = new Set<string>()

  expect(walking.length).toBeGreaterThan(20)
  expect(singing.length).toBe(32)

  for (const s of seen.filter(s => s.x >= 0)) {
    const trees = cellsIn(s.trees)

    // Three different kings, side by side.
    expect(new Set([trees[s.x], trees[s.x + 2], trees[s.x + 4]]).size).toBe(3)
    // The pole stands in front of the first king; the last one carries a lantern.
    expect(['│', '╿']).toContain(trees[s.x - 1])
    // Unless it is behind the neighbour's house, which starts 9 cells from the edge.
    if (s.x + 6 <= 80 - 9) {
      expect(trees[s.x + 6]).toBe('¤')
    }
  }
  for (const s of walking) {
    stars.add(cellsIn(s.eaves)[s.x - 1] ?? '')
    poles.add(cellsIn(s.trees)[s.x - 1] ?? '')
  }
  for (const s of singing) {
    // Held still while they sing, with a glint each side.
    expect(cellsIn(s.eaves)[s.x - 1]).toBe('★')
    expect(cellsIn(s.trees)[s.x - 1]).toBe('│')
    for (const [row, text] of [['eaves', s.eaves], ['roof', s.roof], ['sky', s.sky]] as const) {
      cellsIn(text).forEach((ch, col) => {
        if (/[♪♫]/.test(ch)) {
          noteRows.add(row)
          noteSpots.add(`${row} ${col - s.x}`)
        }
      })
    }
  }

  // The star bobs as they walk.
  expect(stars.has('★') && stars.has('✦')).toBe(true)
  expect(poles.has('│') && poles.has('╿')).toBe(true)
  // The notes rise through three rows and drift sideways.
  expect([...noteRows].sort()).toEqual(['eaves', 'roof', 'sky'])
  expect(noteSpots.size).toBeGreaterThan(6)
})

test('after the singers leave a house, C+M+B is chalked over its door, then fades and is gone', { timeoutMs: 20_000 }, async ($, on) => {
  let at = 0
  clockAt(on, () => at)

  const seen = await watchSingers($, Array.from({ length: 330 }, (_, i) => i), n => (at = n))
  const hutEnd = (s: SingersSeen) => cellOf(s.trees, '▤')
  // The hut's chalk sits on a strip of wall in its eaves; the neighbour's on the lintel right over its door.
  const hutChalk = (s: SingersSeen) => {
    const x = cellOf(s.eaves, 'C+M+B')

    return x >= 0 && x < hutEnd(s) ? (s.eavesLooks[x]?.bold === true ? 'bright' : 'dim') : null
  }
  const homeChalk = (s: SingersSeen) => {
    const x = cellOf(s.eaves, '╵▁C+M+B▁╵')

    return x >= 0 ? (s.eavesLooks[x + 2]?.bold === true ? 'bright' : 'dim') : null
  }
  // The first round is 168 ticks at this width.
  const firstRound = seen.filter(s => s.at < 168)
  const atHut = firstRound.filter(s => isSinging(s) && s.x === hutEnd(s) + 2).map(s => s.at)
  const atHome = firstRound.filter(s => isSinging(s) && s.x !== hutEnd(s) + 2).map(s => s.at)
  const hutDone = Math.max(...atHut) + 1
  const homeDone = Math.max(...atHome) + 1
  const byTick = (n: number) => seen[n] as SingersSeen

  expect(atHut.length).toBe(16)
  expect(atHome.length).toBe(16)
  // No blessing before or while they sing.
  for (const n of [0, ...atHome, ...atHut]) {
    expect(hutChalk(byTick(n))).toBeNull()
  }
  for (const n of [0, ...atHome]) {
    expect(homeChalk(byTick(n))).toBeNull()
  }
  // Written as they leave, bright at first, then fading, then gone.
  expect(hutChalk(byTick(hutDone))).toBe('bright')
  expect(hutChalk(byTick(hutDone + 60))).toBe('dim')
  expect(hutChalk(byTick(hutDone + 84))).toBeNull()
  expect(homeChalk(byTick(homeDone))).toBe('bright')
  expect(homeChalk(byTick(homeDone + 60))).toBe('dim')
  expect(homeChalk(byTick(homeDone + 84))).toBeNull()
  // The hut's door still has its lights each side of the blessing, which is on wall, not on the red roof.
  expect(byTick(hutDone).eaves).toMatch(/◢• •C\+M\+B• •◣/)
  const hutX = cellOf(byTick(hutDone).eaves, 'C+M+B')

  for (let i = 0; i < 5; i += 1) {
    expect(byTick(hutDone).eavesLooks[hutX + i]?.bg).toBe(WALL_COLOR)
  }
})

test('the singers leave footprints in the snow that fade behind them', { timeoutMs: 20_000 }, async ($, on) => {
  let at = 0
  clockAt(on, () => at)

  const FOOTPRINTS = ['#8e9aab', '#aab4c0', '#c6ced8']
  const seen = await watchSingers($, Array.from({ length: 300 }, (_, i) => i), n => (at = n))
  const shades = new Set<string>()
  let lastSeen = -100
  let withPrints = 0

  for (const s of seen) {
    const prints = s.groundLooks.flatMap((look, x) =>
      // The path from the hut's door is the same grey: footprints are elsewhere.
      FOOTPRINTS.includes(look.color ?? '') && (look.ch === '▀' || look.ch === '∙') && !(x > cellOf(s.trees, '╵') && x < cellOf(s.trees, '▤')) ? [look.color] : [],
    )

    if (/🤴|🧙|👳/.test(s.trees)) {
      lastSeen = s.at
    }
    prints.forEach(shade => shades.add(shade ?? ''))
    withPrints += prints.length > 0 ? 1 : 0
    // Long gone once the singers have been away a while.
    if (s.at - lastSeen > 24) {
      expect(prints).toEqual([])
    }
  }

  expect(withPrints).toBeGreaterThan(50)
  expect([...shades].sort()).toEqual([...FOOTPRINTS].sort())
})

test('now and then a shooting star streaks across the sky, about every two minutes', { timeoutMs: 20_000 }, async ($, on) => {
  let at = 0
  clockAt(on, () => at)

  const heads: [number, number][] = []

  for (at = 0; at < 480; at += 1) {
    const ui = await $.ui.mount({ ...BAND, surface: 'terminal' })
    const looks = (await looksOf(ui, 'sky')) ?? []
    await ui.unmount()

    const head = looks.findIndex(look => look.ch === '✶' && look.color === '#fff4c2')

    if (head >= 0) {
      heads.push([at, head])
    }
  }

  // Six ticks at the end of each 160-tick round, never hidden by Santa or a roof.
  expect(heads.length).toBe(18)
  expect(heads.every(([n]) => n % 160 >= 154)).toBe(true)
  expect(new Set(heads.map(([n]) => Math.floor(n / 160))).size).toBe(3)
  // It flies fast, three cells a tick.
  for (let i = 1; i < heads.length; i += 1) {
    const [n0, x0] = heads[i - 1] ?? [0, 0]
    const [n1, x1] = heads[i] ?? [0, 0]

    if (n1 - n0 === 1) {
      expect(x1 - x0).toBe(3)
    }
  }
})

test('now and then the northern lights glow faintly low over the mountains', { timeoutMs: 20_000 }, async ($, on) => {
  let at = 0
  clockAt(on, () => at)

  const glowing: number[] = []

  for (at = 0; at < 960; at += 8) {
    const ui = await $.ui.mount({ ...BAND, surface: 'terminal', props: { ...BAND.props, maxRows: 8 } })
    const looks = (await looksOf(ui, 'ridge')) ?? []
    await ui.unmount()

    // A green tint over the ridge's own navy, faint.
    const tinted = looks.filter(look => look.bg !== undefined && look.bg !== SKY.ridge && parseInt(look.bg.slice(3, 5), 16) > 0x40)

    for (const look of tinted) {
      expect(distance(look.bg ?? '', SKY.ridge)).toBeLessThan(150)
    }
    if (tinted.length > 0) {
      glowing.push(at)
    }
  }

  // Only in the last third of each eight-minute round, and in both rounds.
  expect(glowing.every(n => n % 480 >= 320)).toBe(true)
  expect(glowing.some(n => n < 480) && glowing.some(n => n >= 480)).toBe(true)
  expect(glowing.length).toBeGreaterThan(20)
})

test('now and then an ice skater glides across the frozen pond', { timeoutMs: 20_000 }, async ($, on) => {
  let at = 0
  clockAt(on, () => at)

  const spots: [number, number][] = []
  let away = 0

  for (at = 0; at < 400; at += 1) {
    const ui = await $.ui.mount({ ...BAND, surface: 'terminal', props: { ...BAND.props, maxRows: 8 } })
    const pond = (await rowOf(ui, 'pond')) ?? ''
    await ui.unmount()

    const x = cellOf(pond, '💃')

    if (x >= 0) {
      spots.push([at, x])
    } else {
      away += 1
    }
  }

  // Left to right, a cell a tick, and away more than half the time.
  for (let i = 1; i < spots.length; i += 1) {
    const [n0, x0] = spots[i - 1] ?? [0, 0]
    const [n1, x1] = spots[i] ?? [0, 0]

    if (n1 - n0 === 1) {
      expect(x1 - x0).toBe(1)
    }
  }
  expect(spots.length).toBeGreaterThan(40)
  expect(away).toBeGreaterThan(200)
})

test('lamp light is a soft tint, not a beige box, and the ice is clean of stray dashes and slashes', { timeoutMs: 20_000 }, async ($, on) => {
  let at = 0
  clockAt(on, () => at, 30)

  const BEIGE = ['#f3dfa6', '#d9c99a', '#4a4030']
  const ICE = ['#93c1d8', '#a3cce0', '#c6e5f3']
  // Collected and checked once at the end: one expect per cell made this test slow.
  const problems: string[] = []

  for (const columns of [60, 80, 130]) {
    for (at = 0; at < 200; at += 7) {
      const ui = await $.ui.mount({ ...BAND, surface: 'terminal', props: { ...BAND.props, maxRows: 8, bodyColumns: columns } })
      const rows = await Promise.all(['trees', 'ground', 'pond'].map(async key => (await looksOf(ui, key)) ?? []))
      await ui.unmount()

      rows.forEach((looks, r) =>
        looks.forEach((look, x) => {
          if (BEIGE.includes(look.bg ?? '') || BEIGE.includes(look.color ?? '')) {
            problems.push(`${columns} cols, tick ${at}, row ${r} x${x}: beige ${look.bg} / ${look.color}`)
          }
        }),
      )

      const pond = rows[2] ?? []

      pond.forEach((look, x) => {
        // On the ice: no dashes or slashes, and any tint stays close to the ice's blue.
        if (look.bg !== undefined && look.bg !== '#e6eef5') {
          if (/[-─╌╍━/\\╱╲]/.test(look.ch)) {
            problems.push(`${columns} cols, tick ${at}, pond x${x}: stray '${look.ch}'`)
          }
          if (!(Math.min(...ICE.map(ice => distance(look.bg ?? '', ice))) < 80)) {
            problems.push(`${columns} cols, tick ${at}, pond x${x}: tint ${look.bg} far from the ice`)
          }
        }
      })
    }
  }
  expect(problems).toEqual([])
})

test('on the desktop the sky is the band\'s navy, with a shooting star now and then and the northern lights low over the mountains', () => {
  const svg = nightScene(20)

  // The same navy as the terminal band's sky, in the sky gradient.
  expect(svg).toMatch(/<linearGradient id="sky"[^]*?stop-color="#262f4a"/)
  // Two shooting stars on long loops, hidden at rest and for reduced motion.
  expect(svg.match(/class="m[12]"/g)?.length).toBe(2)
  expect(svg).toContain('.m1,.m2{opacity:0}')
  expect(svg).toMatch(/\.m1\{animation:shoot 1[0-9]{2}s/)
  // The northern lights, drawn before the mountains so they glow behind them.
  expect(svg).toContain('class="aur"')
  expect(svg.indexOf('class="aur"')).toBeLessThan(svg.indexOf('fill="#26315f"'))
})

test('on the desktop three different kings sing, one with a lantern; their notes rise, they leave footprints and C+M+B on the cabin door; a skater glides on the ice', () => {
  const svg = nightScene(20)

  for (const head of ['class="crown"', 'class="turban"', 'class="hat"']) {
    expect(svg.split(head).length - 1).toBe(1)
  }
  expect(svg).toContain('class="lantern"')
  expect(svg.match(/class="rise"/g)?.length).toBeGreaterThanOrEqual(3)
  // Footprints along their lane, none showing at rest.
  expect(svg.match(/class="fp"/g)?.length).toBeGreaterThanOrEqual(20)
  expect(svg).toContain('.fp{opacity:0;')
  // The blessing over the cabin door, drawn as strokes, and fading on the singers' round.
  expect(svg).toContain('class="chalk"')
  expect(svg).toContain('.chalk{animation:chalk 140s')
  expect(svg).toContain('class="skate"')
  // It fades out before the far shore: at most 110px right while still seen,
  // so with its 1.3 scale it stays on the ice, off the bridge and the woodpile.
  const skate = /@keyframes skate\{((?:[^{}]*\{[^}]*\})*)\}/.exec(svg)?.[1] ?? ''

  expect(skate).toContain('translateX')
  for (const [, x, opacity] of skate.matchAll(/translateX\((-?\d+)px\);opacity:([\d.]+)/g)) {
    if (Number(opacity) > 0) {
      expect(Number(x)).toBeLessThanOrEqual(110)
    }
  }
})

// The band's clock and context fill, read through one state hook per test.
type Scene = { full: number; at: number }
const sceneOf = (on: Parameters<TestBody>[1]): Scene => {
  const scene = { full: 0, at: 0 }

  on('state.get', (_, e) => ({
    value: { value: e.key === 'isOn' ? true : e.key === 'tick' ? scene.at : e.key === 'percent' ? scene.full : 0, version: 1 },
  }))

  return scene
}

// The band at `full` percent and tick `at`: each row's cells with how they are drawn.
const bandAt = async ($: Parameters<TestBody>[0], scene: Scene, full: number, at: number, props: object = BIG): Promise<Record<string, Look[]>> => {
  scene.full = full
  scene.at = at

  const ui = await $.ui.mount({ ...BAND, surface: 'terminal', props: { ...BAND.props, ...props } })
  const rows: Record<string, Look[]> = {}

  for (const key of ALL_KEYS) {
    const looks = await looksOf(ui, key)

    if (looks !== undefined) {
      rows[key] = looks
    }
  }
  await ui.unmount()

  return rows
}
const textIn = (looks: Look[] | undefined): string => (looks ?? []).map(l => l.ch).join('')
const SNOW_COLOR = '#e6eef5'
const WALL_COLOR = '#7a4a2a'
const WINDOW_COLOR = '#ffd36b'
const DOOR_COLOR = '#3a2212'
// The neighbour's house fills the last nine cells of the band.
const HOUSE = 80 - 9

test('a small igloo stands at the far left, with ice blocks, a lit entrance, and a cat on top', async ($, on) => {
  const scene = sceneOf(on)
  const big = await bandAt($, scene, 20, 5)
  const trees = big.trees ?? []
  const eaves = big.eaves ?? []

  expect(textIn(trees).slice(1, 7)).toBe('▟│ │▄▙')
  expect(textIn(eaves).slice(2, 6)).toBe('▟▁▁▙')
  // The entrance is a dark warm opening in the snow, not plain snow.
  const entrance = trees[5] as Look

  expect(entrance.bg).toBe(SNOW_COLOR)
  expect(entrance.color).not.toBe(SNOW_COLOR)
  expect(brightness(entrance.color ?? '')).toBeLessThan(brightness(SNOW_COLOR) / 2)
  // The cat sits on the top of the dome.
  expect(cellsIn(textIn(big.roof)).indexOf('🐈')).toBe(3)
  // The children play right of the igloo, never on it.
  const kids = cellsIn(textIn(trees)).flatMap((ch, col) => (/🧍|🤾|🙇|🤸/.test(ch) ? [col] : []))

  expect(kids.length).toBeGreaterThan(0)
  expect(Math.min(...kids)).toBeGreaterThan(8)

  // On a five-row band the igloo is one row high, the cat above it.
  const small = await bandAt($, scene, 20, 5, { maxRows: 5 })

  expect(textIn(small.trees).slice(1, 5)).toBe('▟│▄▙')
  expect(cellsIn(textIn(small.roof)).indexOf('🐈')).toBe(2)
})

test('the cat flicks its tail now and then, not all the time', { timeoutMs: 20_000 }, async ($, on) => {
  const scene = sceneOf(on)
  let flicks = 0

  for (let at = 0; at < 40; at += 1) {
    const roof = cellsIn(textIn((await bandAt($, scene, 20, at)).roof))

    flicks += ['~', '⌒'].includes(roof[5] ?? '') ? 1 : 0
  }
  expect(flicks).toBe(4)
})

test('the neighbour\'s house has a snowy roof, a chimney, icicles, framed windows inside its wall, and a door', async ($, on) => {
  const scene = sceneOf(on)
  const band = await bandAt($, scene, 0, 60)
  const trees = band.trees ?? []

  expect(textIn(band.roof).slice(HOUSE)).toBe('◢▀▀▀▪▀▀▀◣')
  expect(textIn(band.eaves).slice(HOUSE)).toBe('╵▁▁▁▁▁▁▁╵')
  expect(textIn(band.sky).slice(HOUSE + 1, HOUSE + 7)).toBe('▁▁▁▁▁▐')
  expect(textIn(trees).slice(HOUSE + 1, HOUSE + 8)).toBe('▁┼▕·▏┼▁')
  // Each window has wall on both sides: none sticks out past the wall.
  for (const w of [2, 6]) {
    expect(trees[HOUSE + w]?.bg).toBe(WINDOW_COLOR)
    expect(trees[HOUSE + w - 1]?.bg).toBe(WALL_COLOR)
    expect(trees[HOUSE + w + 1]?.bg).toBe(WALL_COLOR)
  }
  expect(trees[HOUSE + 4]?.bg).toBe(DOOR_COLOR)
})

test('the star singers pass behind the neighbour\'s house: its wall never disappears', { timeoutMs: 20_000 }, async ($, on) => {
  const scene = sceneOf(on)
  const wall = (await bandAt($, scene, 0, 0)).trees?.slice(HOUSE + 1, HOUSE + 8).map(l => `${l.ch}${l.bg}`)
  let partly = 0

  for (let at = 80; at < 250; at += 2) {
    const trees = (await bandAt($, scene, 0, at)).trees ?? []
    const kings = cellsIn(textIn(trees)).filter(ch => /🤴|🧙|👳/.test(ch)).length

    expect(trees.slice(HOUSE + 1, HOUSE + 8).map(l => `${l.ch}${l.bg}`)).toEqual(wall)
    // While they walk out some of them are hidden behind the house.
    if (kings > 0 && kings < 3) {
      partly += 1
    }
  }
  expect(partly).toBeGreaterThan(2)
})

test('the neighbour\'s blessing is chalked on the lintel right over its door, not on the roof', { timeoutMs: 20_000 }, async ($, on) => {
  const scene = sceneOf(on)
  // Their song at the neighbour's ends at tick 96 on this band.
  const band = await bandAt($, scene, 0, 100)

  expect(cellOf(textIn(band.eaves), 'C+M+B') + 2).toBe(HOUSE + 4)
  expect(band.eaves?.[HOUSE + 4]?.bg).toBe(WALL_COLOR)
  expect(textIn(band.roof).slice(HOUSE)).toBe('◢▀▀▀▪▀▀▀◣')
})

// The snow on the neighbour's wall (its seven inner cells) in half rows:
// '▄' or '▀' is one, a full cell two.
const driftOn = (band: Record<string, Look[]>): number =>
  ['eaves', 'trees']
    .flatMap(key => (band[key] ?? []).slice(HOUSE + 1, HOUSE + 8))
    .reduce((sum, l) => {
      const isWall = [WALL_COLOR, DOOR_COLOR, WINDOW_COLOR, ...Object.values(SKY)].includes(l.bg ?? '')

      return sum + ((l.ch === '▄' || l.ch === '▀') && l.color === SNOW_COLOR ? 1 : l.ch === ' ' && l.bg !== undefined && !isWall ? 2 : 0)
    }, 0)

test('the neighbour\'s house is snowed in as the context window fills: the drift climbs, windows go one by one, then only the roof shows', { timeoutMs: 20_000 }, async ($, on) => {
  const scene = sceneOf(on)
  const fills = [0, 40, 50, 55, 60, 65, 70, 75, 80, 85, 90]
  const drifts: number[] = []
  const coveredAt: Record<number, number> = {}

  // Tick 60: nobody digging, no step dug out.
  for (const full of fills) {
    const band = await bandAt($, scene, full, 60)

    drifts.push(driftOn(band))
    for (const w of [2, 6]) {
      const cell = band.trees?.[HOUSE + w]

      // A covered window glows faintly through the snow.
      if (cell !== undefined && cell.ch === ' ' && cell.bg !== WINDOW_COLOR && coveredAt[w] === undefined) {
        expect(cell.bg).not.toBe(SNOW_COLOR)
        coveredAt[w] = full
      }
    }
    // The roof and the smoking chimney stay out of the drift.
    expect(textIn(band.roof).slice(HOUSE)).toBe('◢▀▀▀▪▀▀▀◣')
    expect(textIn(band.sky).slice(HOUSE + 6, HOUSE + 7)).toBe('▐')
  }
  for (let i = 1; i < drifts.length; i += 1) {
    expect(drifts[i]).toBeGreaterThanOrEqual(drifts[i - 1] ?? 0)
  }
  expect(drifts.slice(0, 3)).toEqual([0, 0, 0])
  expect(drifts[4]).toBeGreaterThan(0)
  // At 90 % both wall rows are buried, all seven cells.
  expect(drifts[drifts.length - 1]).toBe(28)
  // The left window goes first, the wind piling the snow on that side.
  expect(coveredAt[2]).toBeLessThan(coveredAt[6] ?? 101)
  // The roof snow is thicker too.
  expect(textIn((await bandAt($, scene, 90, 60)).sky).slice(HOUSE + 1, HOUSE + 6)).toBe('▃▃▃▃▃')
  // Outside the wall the drift slopes down: never a white block in the sky.
  for (const full of [62, 75, 90]) {
    const band = await bandAt($, scene, full, 60)

    for (const key of ['eaves', 'trees']) {
      for (const i of [0, 8]) {
        expect(band[key]?.[HOUSE + i]?.bg).not.toBe(SNOW_COLOR)
      }
    }
  }
  expect(textIn((await bandAt($, scene, 90, 60)).trees).slice(HOUSE)).toMatch(/^▟.*▙$/)
})

test('at a full context window the neighbour\'s house is a white mound with only the chimney smoking', async ($, on) => {
  const scene = sceneOf(on)
  const band = await bandAt($, scene, 100, 60)
  const house = ['roof', 'eaves', 'trees'].flatMap(key => (band[key] ?? []).slice(HOUSE))

  expect(textIn(band.roof).slice(HOUSE)).toBe('▟       ▙')
  expect(house.some(l => l.bg === WALL_COLOR || l.bg === '#3d5a80' || l.color === '#3d5a80')).toBe(false)
  expect(textIn(band.sky).slice(HOUSE + 2, HOUSE + 7)).toBe('▗▄▄▄▐')
  expect(['°', '∘', '˚', '⁘', '·']).toContain(band.sky?.[HOUSE + 7]?.ch)
})

test('now and then someone digs at the snowed-in door: the shovel swings and one step of snow comes away', { timeoutMs: 20_000 }, async ($, on) => {
  const scene = sceneOf(on)
  const digging: number[] = []
  const shovels = new Set<string>()

  for (let at = 0; at < 192; at += 1) {
    const trees = (await bandAt($, scene, 75, at)).trees ?? []

    if (cellsIn(textIn(trees)).includes('🧑')) {
      digging.push(at)
      shovels.add(trees[HOUSE + 4]?.ch ?? '')
      expect(cellsIn(textIn(trees)).indexOf('🧑')).toBe(HOUSE + 2)
    }
  }
  // The digger stands on the wall or snow behind them: no hole in the sky's colour.
  for (const full of [62, 68, 75, 90, 100]) {
    const digging = (await bandAt($, scene, full, 3)).trees ?? []
    const resting = (await bandAt($, scene, full, 20)).trees ?? []

    expect(digging[HOUSE + 2]?.ch).toBe('🧑')
    expect(digging[HOUSE + 2]?.bg).toBe(resting[HOUSE + 2]?.bg)
    expect(Object.values(SKY)).not.toContain(digging[HOUSE + 2]?.bg)
  }
  // The step is dug at the foot of the door, so the door shows under the snow.
  const dug = (await bandAt($, scene, 100, 20)).trees?.[HOUSE + 4]

  expect([dug?.ch, dug?.color, dug?.bg]).toEqual(['▀', SNOW_COLOR, DOOR_COLOR])
  expect((await bandAt($, scene, 100, 20)).eaves?.[HOUSE + 4]?.bg).toBe(SNOW_COLOR)
  // Sixteen ticks in every 96.
  expect(digging).toEqual([...Array.from({ length: 16 }, (_, i) => i), ...Array.from({ length: 16 }, (_, i) => 96 + i)])
  expect([...shovels].sort()).toEqual(['╱', '╲'])
  // The step at the door is one half row lower while dug out, never more.
  expect(driftOn(await bandAt($, scene, 75, 60)) - driftOn(await bandAt($, scene, 75, 20))).toBe(1)
  // No snow, nothing to dig.
  for (const at of [0, 5, 10]) {
    expect(textIn((await bandAt($, scene, 40, at)).trees)).not.toContain('🧑')
  }
})

test('on a five-row band the neighbour\'s house is small: roof and one wall row, snowed in as the context fills, its blessing on wall over the door', { timeoutMs: 20_000 }, async ($, on) => {
  const scene = sceneOf(on)
  const FIVE = { maxRows: 5 }
  const empty = await bandAt($, scene, 0, 60, FIVE)

  expect(empty.eaves).toBeUndefined()
  expect(textIn(empty.roof?.slice(HOUSE))).toBe('◢▀▀▀▪▀▀▀◣')
  expect(textIn(empty.trees?.slice(HOUSE + 1, HOUSE + 8))).toBe('▁┼▕·▏┼▁')
  // The wall row fills with snow as the context window fills.
  const snowIn = (band: Record<string, Look[]>) => (band.trees ?? []).slice(HOUSE + 1, HOUSE + 8).filter(l => l.bg !== WALL_COLOR && l.bg !== WINDOW_COLOR && l.bg !== DOOR_COLOR).length
  const fills = [0, 50, 62, 75, 90]
  const counts: number[] = []

  for (const full of fills) {
    counts.push(snowIn(await bandAt($, scene, full, 60, FIVE)))
  }
  for (let i = 1; i < counts.length; i += 1) {
    expect(counts[i]).toBeGreaterThanOrEqual(counts[i - 1] ?? 0)
  }
  expect(counts[0]).toBe(0)
  expect(counts[counts.length - 1]).toBe(7)
  expect(textIn((await bandAt($, scene, 100, 60, FIVE)).roof?.slice(HOUSE))).toBe('▟       ▙')
  // After the singers' visit the blessing is on a strip of wall right over the door; no chalk on roof colour.
  let chalked = 0

  for (let at = 0; at < 330; at += 3) {
    const roof = (await bandAt($, scene, 0, at, FIVE)).roof ?? []
    // Cells, not text: a wide glyph further left takes two cells.
    const x = roof.findIndex((_, col) => textIn(roof.slice(col, col + 5)) === 'C+M+B')

    if (x >= 0) {
      for (let i = 0; i < 5; i += 1) {
        expect(roof[x + i]?.bg).toBe(WALL_COLOR)
      }
      chalked += x === HOUSE + 2 ? 1 : 0
    }
  }
  expect(chalked).toBeGreaterThan(0)
})

test('every row still fills the band exactly and the sky rows keep their navy, from an empty to a full context window', { timeoutMs: 60_000 }, async ($, on) => {
  const scene = sceneOf(on)
  for (const full of [0, 50, 75, 90, 100]) {
    for (const columns of [60, 80, 95, 130, 160]) {
      for (const maxRows of [5, 6, 8]) {
        for (const at of [0, 5, 61, 100, 150]) {
          const band = await bandAt($, scene, full, at, { bodyColumns: columns, maxRows })

          for (const [key, looks] of Object.entries(band)) {
            expect(`${key} ${looks.length}`).toBe(`${key} ${columns}`)
            if (key in SKY) {
              expect(looks.filter(l => l.bg === undefined).length).toBe(0)
            }
          }
        }
      }
    }
  }
})

test('on the desktop a small igloo with a lit entrance stands at the left, a cat on top flicking its tail', () => {
  const svg = nightScene(20)

  expect(svg).toContain('<clipPath id="igl">')
  expect(svg).toContain('<path class="tl"')
  expect(svg).toContain('.tl{animation:tl 9s')
  expect(svg).toMatch(/@keyframes tl\{0%,88%,100%\{transform:rotate\(0\)\}/)
})

test('on the desktop the cabin is snowed in as the context window fills, until it is a mound with a smoking chimney', () => {
  // The bank's top at the cabin's left wall.
  const bank = (full: number): number => Number(/M1250 836Q1262 [\d.]+ 1290 ([\d.]+)/.exec(nightScene(full))?.[1] ?? 830)
  const glows = (full: number): number => (nightScene(full).match(/cy="777" rx="20" ry="16" fill="url\(#warm\)"/g) ?? []).length

  for (const full of [0, 20, 50]) {
    expect(nightScene(full)).not.toContain('class="dig"')
  }
  expect(bank(60)).toBeLessThan(830)
  expect(bank(75)).toBeLessThan(bank(60))
  expect(bank(90)).toBeLessThan(bank(75))
  // Covered windows glow faintly through the snow, the left one first.
  expect(glows(55)).toBe(0)
  expect(glows(71)).toBe(1)
  expect(nightScene(71)).toContain('<ellipse cx="1329" cy="777"')
  expect(glows(90)).toBe(2)
  // Someone digs at the door now and then; at rest they stand by it.
  expect(nightScene(75)).toContain('class="dig"')
  expect(nightScene(75)).toContain('class="shv"')
  expect(nightScene(75)).toContain('.dig{animation:dig 48s')
  // The mound, with the chimney redrawn on top of it.
  expect(nightScene(90)).not.toContain('C1246 716')
  expect(nightScene(100)).toContain('C1246 716')
  expect(nightScene(100)).toContain('<rect x="1410" y="626"')
})
