import { expect, test } from 'claude-code/testing'
import { nightScene } from './night-scene'

const TREE = '🎄'
const SANTA = '🎅'
const DEER = '🦌'
const DOT = '·'

const BAND = {
  plugin: 'christmas-lights',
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
  plugin: 'christmas-lights',
  component: 'StatusLine',
  props: { text: null, isManaged: false, isWorking: false, maxRows: 2, columns: 80 },
} as const

// Midday local time, so the countdown is the same wherever this runs.
const noonOn = (year: number, month: number, day: number): number =>
  new Date(year, month - 1, day, 12).getTime()

test('the garland hangs across the top of the scene', async ($, on) => {
  // The scene is off until /christmas; this test reads it switched on.
  on('state.get', (_, e) => ({ value: { value: e.key === 'isOn' ? true : 0, version: 1 } }))

  const ui = await $.ui.mount({ ...BAND, surface: 'terminal' })

  expect(await ui.find({ type: 'Text', text: TREE })).toBeDefined()
  // Lit bulbs and resting ones, so the string reads as lights and not as a rule.
  expect(await ui.find({ type: 'Text', text: '●' })).toBeDefined()
  expect(await ui.find({ type: 'Text', text: '○' })).toBeDefined()
  await ui.unmount()
})

test('a treeline stands under the flight path', async ($, on) => {
  // The scene is off until /christmas; this test reads it switched on.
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

const ROOF = /\u25e2[^\u25e3]*\u25e3/
const SNOWMAN = '\u26c4'
// Falling snow: far flakes are small and dim, near ones bright.
const FAR = /[\u00b7\u02d9]/
const NEAR = /[\u2217\u2745\u2746]/
const FLAKES = /[\u00b7\u02d9\u2217\u2745\u2746]/g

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
  test(`every row fills the band exactly, at ${columns} columns and ${maxRows} rows, ticks ${from} on`, async ($, on) => {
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

test('Santa stops by the chimney, calls out, sends two gifts down it, and flies on; no gifts lie outside', async ($, on) => {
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

test('two children have a snowball fight: an arc over the gap, hits and dodges', async ($, on) => {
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

test('no sledding hill: no sledder, no hill, at any width', async ($, on) => {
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

test('it snows harder as the context window fills', async ($, on) => {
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
        count += (((await rowOf(ui, key)) ?? '').match(FLAKES) ?? []).length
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
  // The scene is off until /christmas; this test reads it switched on.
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
  // The scene is off until /christmas; this test reads it switched on.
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
  // The scene is off until /christmas; this test reads it switched on.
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
  // The scene is off until /christmas; this test reads it switched on.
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
  // The scene is off until /christmas; this test reads it switched on.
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
  // The scene is off until /christmas; this test reads it switched on.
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
  // The scene is off until /christmas; this test reads it switched on.
  on('state.get', (_, e) => ({ value: { value: e.key === 'isOn' ? true : 0, version: 1 } }))

  on('clock.now', () => ({ value: noonOn(2026, 12, 20) }))

  const ui = await $.ui.mount({ ...STATUS, surface: 'terminal' })

  expect((await ui.find({ type: 'Text', text: /Christmas/ }))?.text).toBe(
    `${TREE} 5 days to Christmas`,
  )
  await ui.unmount()
})

test('the countdown reads the eve, the day itself, and the day after', async ($, on) => {
  // The scene is off until /christmas; this test reads it switched on.
  on('state.get', (_, e) => ({ value: { value: e.key === 'isOn' ? true : 0, version: 1 } }))

  let now = 0
  on('clock.now', () => ({ value: now }))

  const days = [
    [noonOn(2026, 12, 24), `${TREE} Christmas is tomorrow`],
    [noonOn(2026, 12, 25), `${TREE} Merry Christmas!`],
    // The day after rolls on to next year rather than going negative.
    [noonOn(2026, 12, 26), `${TREE} 364 days to Christmas`],
  ] as const

  for (const [at, expected] of days) {
    now = at

    const ui = await $.ui.mount({ ...STATUS, surface: 'terminal' })

    expect((await ui.find({ type: 'Text', text: /Christmas/ }))?.text).toBe(expected)
    await ui.unmount()
  }
})

test('the status line keeps what is drawn beneath it', async ($, on) => {
  // The scene is off until /christmas; this test reads it switched on.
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
  expect((await ui.find({ type: 'Text', text: /Christmas/ }))?.text).toBe(
    `${TREE} 5 days to Christmas`,
  )
  await ui.unmount()
})

test('off until /christmas: nothing of the scene is drawn', async $ => {
  const band = await $.ui.mount({ ...BAND, surface: 'terminal' })
  expect(await band.find({ type: 'Text', text: TREE })).toBeUndefined()
  await band.unmount()

  const status = await $.ui.mount({ ...STATUS, surface: 'terminal' })
  expect(await status.find({ type: 'Text', text: /Christmas/ })).toBeUndefined()
  await status.unmount()
})

test('/christmas turns the scene and the desktop look on, and again turns them off', async ($, on) => {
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
  const christmas = (args: string) =>
    $.command.run({ command: 'christmas', args } as Parameters<typeof $.command.run>[0])

  const garland = async (): Promise<boolean> => {
    const ui = await $.ui.mount({ ...BAND, surface: 'terminal' })
    const found = await ui.find({ type: 'Text', text: TREE })
    await ui.unmount()

    return found !== undefined
  }

  expect(await garland()).toBe(false)

  const turnedOn = await christmas('')
  expect(turnedOn.text).toMatch(/on for this session/)
  expect(await garland()).toBe(true)
  expect(looks).toEqual(['set christmas-night'])

  const turnedOff = await christmas('')
  expect(turnedOff.text).toBe('Christmas scene off.')
  expect(await garland()).toBe(false)
  expect(looks).toEqual(['set christmas-night', 'clear'])

  // `on` and `off` say what they want, whatever the state.
  await christmas('on')
  await christmas('on')
  expect(await garland()).toBe(true)
  await christmas('off')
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

test('far and near snow fall together, snow lies on the trees and the hut, and the snow glints', async ($, on) => {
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

test('with the eaves row, the decorated tree grows a tier, snowy edges, tinsel, a red bauble, a glowing star and a trunk', async ($, on) => {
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
  const lit = (await ui.findAll({ type: 'Text' })).filter(found => found.props.color === '#f3dfa6')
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
  // The window light on the snow, and the path from the door with a
  // lantern each side of it.
  expect(lit.length).toBeGreaterThan(0)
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

test('a full moon hangs in its halo over the lane, with its light on the snow and the ice', async ($, on) => {
  let at = 0
  on('state.get', (_, e) => ({
    value: { value: e.key === 'isOn' ? true : e.key === 'tick' ? at : 0, version: 1 },
  }))

  for (const columns of [40, 60, 80, 130]) {
    const ui = await $.ui.mount({ ...BAND, surface: 'terminal', props: { ...BAND.props, maxRows: 8, bodyColumns: columns } })
    const sky = (await rowOf(ui, 'sky')) ?? ''
    const pond = (await rowOf(ui, 'pond')) ?? ''
    const halo = (await ui.findAll({ type: 'Text' })).filter(found => found.props.backgroundColor === '#262f4a')
    await ui.unmount()

    // Right of the chimney and its smoke.
    const moon = cellOf(sky, '🌕')

    expect(moon).toBeGreaterThan(cellOf(sky, '▓') + 8)
    expect(halo.length).toBeGreaterThan(0)
    // The moon's path on the ice lies right under it.
    if (columns >= 60) {
      expect(Math.abs(cellOf(pond, '─') - moon)).toBeLessThanOrEqual(3)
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
  const texts = await ui.findAll({ type: 'Text' })
  const pools = texts.filter(found => found.props.backgroundColor === '#4a4030')
  const litSnow = texts.filter(found => found.props.color === '#f3dfa6')
  await ui.unmount()

  const hutEnd = cellOf(trees, '▤')
  const cells = cellsIn(trees)
  // A lamp is a '¡' outside the hut's walls.
  const lamps = cells.flatMap((ch, x) => (ch === '¡' && (x > hutEnd || x < hutEnd - 12) ? [x] : []))

  expect(lamps.length).toBe(2)
  expect(lamps[0]).toBeLessThan(cellOf(trees, '◆'))
  expect(lamps[1]).toBeGreaterThan(hutEnd)
  expect(pools.length).toBeGreaterThan(0)
  // The snow under the lamps and the windows is lit.
  expect(litSnow.length).toBeGreaterThan(2)
})

test('now and then the star singers sing beside the neighbour and beside the hut, never in front of a door, and walk on out of the band', async ($, on) => {
  let at = 0
  on('state.get', (_, e) => ({
    value: { value: e.key === 'isOn' ? true : e.key === 'tick' ? at : 0, version: 1 },
  }))

  const KINGS = '🤴🤴🤴'
  let away = 0
  let leaving = 0
  let singingAtHut = 0
  let singingAtHome = 0
  const spots = new Set<number>()

  // One whole round at 80 columns: 168 ticks.
  for (at = 0; at < 168; at += 2) {
    const ui = await $.ui.mount({ ...BAND, surface: 'terminal', props: BIG })
    const eaves = (await rowOf(ui, 'eaves')) ?? ''
    const trees = (await rowOf(ui, 'trees')) ?? ''
    await ui.unmount()

    const x = cellOf(trees, KINGS)
    const hutEnd = cellOf(trees, '▤')
    // The neighbour's roof, and where they stand to sing there: just left of it.
    const neighbour = cellOf(eaves, '◢▀▀▀▀▀◣')
    const home = neighbour - 6
    const isSinging = /[♪♫]/.test(eaves)

    expect(neighbour).toBeGreaterThan(hutEnd)
    // The roofs are never covered by the star or the notes.
    expect(eaves).toContain('◢▀▀▀▀▀◣')
    expect(eaves).toMatch(/◢• • • • • •◣/)

    if (x < 0) {
      // One or two of them only while they walk out at the right edge.
      const kings = cellsIn(trees).flatMap((ch, col) => (ch === '🤴' ? [col] : []))

      if (kings.length > 0) {
        expect(kings[0]).toBeGreaterThanOrEqual(80 - 6)
        leaving += 1
      } else {
        away += 1
      }
      continue
    }
    spots.add(x)
    // The star on its pole goes in front, in the row above, unless a roof is there.
    expect(['★', '▀', '◢', '◣']).toContain(cellsIn(eaves)[x])

    if (isSinging) {
      expect(cellsIn(eaves)[x]).toBe('★')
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
  plugin: 'christmas-lights',
  component: 'Backdrop',
  props: { scene: 'christmas-night', plugin: 'christmas-lights', glass: false },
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

test('the pond is pale blue ice with white cracks, a sparkle now and then, and snow at both shores', async ($, on) => {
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
      // White cracks on the bare ice, some of them sparkling.
      const cracks = ice.filter(found => found.props.color === '#f6fcff' && /[╱╲╌✧]/.test(textOf(found.children)))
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
