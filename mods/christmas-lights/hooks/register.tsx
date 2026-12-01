import { atom, read, update } from 'claude-code'
import type { EngineInterface, Register, RenderChildren, ThemeSetArgs, Timer } from 'claude-code'

import { makeColors } from './make-colors.js'
import { nightScene } from './night-scene'

// How far the lights have chased along the wire. A write redraws the band.
const phase = atom({ plugin: 'christmas-lights', key: 'phase' } as const, 0)
// The scene's own clock. Santa, the snowball and the sled move by it; the
// rest of the scene takes a step every STEP_TICKS ticks.
const tick = atom({ plugin: 'christmas-lights', key: 'tick' } as const, 0)
// Off until /christmas turns it on, for this session only.
const isOn = atom({ plugin: 'christmas-lights', key: 'isOn' } as const, false)
// How full the context window is, 0 to 100, read after each turn.
const percent = atom({ plugin: 'christmas-lights', key: 'percent' } as const, 0)

// Santa glides a cell every 0.75 s. Snow, smoke, fire and baubles take a step
// every 3 s.
const TICK_MS = 750
const STEP_TICKS = 4

// Bulb colours, in the order they hang on the wire.
const BULBS = ['#d7263d', '#2e8b57', '#e3b23c', '#9fd8ef', '#c45ab3'] as const
const WIRE = '#55614f'
const GOLD = '#e3b23c'
const PINE = '#2e8b57'
const FAR_PINE = '#1f5c3a'
const ICE = '#9fd8ef'
const SNOW = '#e6eef5'
const ROOF = '#a33a3a'
const WALL = '#7a4a2a'
const DOOR = '#3a2212'
const WINDOW = '#ffd36b'
const CHIMNEY = '#8c3b2e'
const SMOKE = '#c7d0d8'
// The fire in the hearth window, one of these a step.
const FIRE = ['#ff8c1a', '#ff5a1f', '#ffb347'] as const
// The far mountains: foothills, slopes, and the snow on the peaks.
const RIDGE = ['#4d5a74', '#7d8ba5', '#d3dceb'] as const
const STONE = '#8d96a6'
const POND = '#1c2c44'
const ICE_LINE = '#46607f'
const MOON = '#dce8f5'
// Warm lamp light on the ice.
const GLOW = '#4a4030'
// Window light lying on the snow, and the path trodden from the door.
const LIT_SNOW = '#f3dfa6'
const PATH = '#aab4c0'
const FRAME = '#4a2c14'
const WOOD = '#9a6a3a'
const TRUNK = '#5a3a1f'
// The big snowman: hat, carrot nose, scarf and stick arms.
const HAT = '#1b1b22'
const CARROT = '#ff8c1a'
const SCARF = '#d7263d'
const STICK = '#8b5a2b'
const NOSE = '#ff3b3b'
const SACK = '#9a5b2e'
const REIN = '#8b5a2b'

const DAY_MS = 86_400_000

const SNOWMAN = '⛄'
const GIFT = '🎁'
const SNOWBALL = '●'
const SPLASH = '✶'
const SPLAT = '∴'
const SPARKLE = '✨'
// The children at the snowball fight: standing, throwing, ducking, knocked over.
const STAND = '🧍'
const THROWING = '🤾'
const DUCK = '🙇'
const TUMBLE = '🤸'
// The child on the sledding hill: riding, and walking back up with the sled.
const SLEDDER = '🧒'
const SLED = '🛷'
const WALKER = '🚶'
// Snow thrown up behind the sled, and the puff when the sledder tumbles.
const SPRAY = ['∴', '⁖', '˙'] as const
const PUFF = '⁂'
// The dog that runs beside the child crossing the pond.
const DOG = '🐕'
// The stone arch bridge over the pond.
const BRIDGE = Array.from('▗▟▀▀▀▙▖')
// Santa stays on the roof this many ticks (24 s): long enough for two gifts.
const STOP_TICKS = 32
// What he calls out when he lands, and for how many ticks.
const HO = 'Ho ho ho!'
const HO_TICKS = 10
// The decorated tree outside the hut: as wide as its lower tier.
const DECO_CELLS = 5
// Cells from one child's left edge to the other's.
const KIDS_APART = 12
// The hut: a roof two cells wider than its seven-cell walls.
const HUT_CELLS = 9
// With the eaves row the hut, the decorated tree and the snowman grow.
const BIG_HUT_CELLS = 13
const BIG_DECO_CELLS = 7
const BIG_SNOWMAN_CELLS = 6
// The small fence by the big hut.
const FENCE = '┼─┼'
// The sledding hill, drawn in the tree row.
const HILL = ['◢', '█', '█', '█', '█', '█', '█', '◣'] as const
// Cells the hill and the sled's run-out need, from the hill's left edge.
const HILL_RUN = 18
// Chimney smoke, by how many steps ago the puff left the chimney: it thins as it rises.
const SMOKE_GLYPHS = ['°', '°', '∘', '˚', '⁘', '·'] as const

// One cell of a row: its glyph and how it is drawn. A wide glyph is followed
// by a cell whose glyph is '', so a row keeps one entry per terminal cell.
type Cell = { ch: string; color?: string; bg?: string; dim?: boolean; bold?: boolean }

const BLANK: Cell = { ch: ' ' }
// The snowy bank round the pond, and the gold tinsel on the big tree.
const BANK: Cell = { ch: '█', color: SNOW }
const TINSEL: Cell = { ch: '~', color: GOLD, bg: PINE, bold: true }

// Santa, his sleigh and the team, by their first cell. The deer glyphs face
// left, so he flies right to left with the team out in front, the reins
// between them and the sleigh, and his sack of gifts behind him.
const SANTA: readonly (readonly [number, Cell])[] = [
  [0, { ch: '🦌' }],
  [2, { ch: '🦌' }],
  [4, { ch: '🦌' }],
  [6, { ch: '~', color: REIN, bold: true }],
  [7, { ch: '🛷' }],
  [9, { ch: '🎅' }],
  [11, { ch: '◓', color: SACK, bold: true }],
]
const SANTA_CELLS = 12
// Ticks after he leaves before he comes round again.
const REST_TICKS = 28

// Santa's round at tick `at`: his left cell (null while he is off-screen) and
// how many ticks ago he landed on the roof (negative before he has).
const santaAt = (columns: number, stopX: number, at: number): { x: number | null; sinceLanding: number } => {
  // He flies one cell a tick: in from the right edge, then on past the left.
  const approach = columns - stopX
  const depart = stopX + SANTA_CELLS
  const round = approach + STOP_TICKS + depart + REST_TICKS
  const k = at % round
  const sinceLanding = k - approach

  if (k < approach) {
    return { x: columns - k, sinceLanding }
  }
  if (sinceLanding < STOP_TICKS) {
    return { x: stopX, sinceLanding }
  }
  if (sinceLanding < STOP_TICKS + depart) {
    return { x: stopX - (sinceLanding - STOP_TICKS + 1), sinceLanding }
  }

  return { x: null, sinceLanding }
}

type Row = 'sky' | 'roof' | 'trees'

// The snowball's flight over the gap: cells from the thrower's side, and row.
const ARC: readonly (readonly [number, Row])[] = [
  [0, 'trees'],
  [2, 'roof'],
  [5, 'sky'],
  [7, 'roof'],
  [9, 'trees'],
]
// Four throws make one round of the fight: who throws, and whether it hits.
const THROWS = [
  { from: 0, isHit: true },
  { from: 1, isHit: false },
  { from: 0, isHit: false },
  { from: 1, isHit: true },
] as const
const THROW_TICKS = 12

type Mark = { col: number; row: Row; ch: string; color: string; dim?: boolean; bold?: boolean }

// The snowball fight at tick `at`: each child's pose, and the ball or the
// splash it made. `a` and `b` are the children's left cells.
const fightAt = (a: number, b: number, at: number): { poses: [string, string]; mark: Mark | null } => {
  const k = at % (THROW_TICKS * THROWS.length)
  const { from, isHit } = THROWS[Math.floor(k / THROW_TICKS)] as (typeof THROWS)[number]
  const t = k % THROW_TICKS
  const target = 1 - from
  const poses: [string, string] = [STAND, STAND]
  // The cells right of the left child and left of the right one.
  const near = a + 2
  const far = b - 1
  const along = (cells: number) => (from === 0 ? near + cells : far - cells)
  const ball = (col: number, row: Row): Mark => ({ col, row, ch: SNOWBALL, color: SNOW })

  if (t < 3) {
    poses[from] = THROWING
  }

  if (isHit) {
    if (t >= 2 && t <= 6) {
      const [cells, row] = ARC[t - 2] as (typeof ARC)[number]

      return { poses, mark: ball(along(cells), row) }
    }
    if (t >= 7 && t <= 9) {
      poses[target] = TUMBLE

      return t <= 8 ? { poses, mark: { col: along(9), row: 'trees', ch: SPLASH, color: SNOW, bold: true } } : { poses, mark: null }
    }

    return { poses, mark: null }
  }

  // A miss: the target ducks and the ball sails over into the snow behind.
  if (t >= 4 && t <= 7) {
    poses[target] = DUCK
  }
  if (t >= 2 && t <= 5) {
    const [cells, row] = ARC[t - 2] as (typeof ARC)[number]

    return { poses, mark: ball(along(cells), row) }
  }
  if (t === 6) {
    return { poses, mark: ball(from === 0 ? b : a, 'roof') }
  }
  if (t === 7 || t === 8) {
    return { poses, mark: { col: from === 0 ? b + 3 : a - 2, row: 'trees', ch: SPLAT, color: SNOW, dim: true } }
  }

  return { poses, mark: null }
}

// One glyph of the sledder's scene: two cells wide for an emoji.
type Piece = { col: number; row: Row; cell: Cell; isWide?: boolean }

// The sledder at tick `at`: a pause on top, off down the slope with a bump,
// out across the snow throwing up spray, every other round a tumble at the
// bottom, then back on foot pulling the sled and up the hill again. Every
// piece stays inside the hill and its run-out.
const SLED_TICKS = 44
// Where the sled runs out across the snow, one place a tick, slowing down.
const RUN_OUT = [9, 11, 13, 14] as const
const sledAt = (hillX: number, at: number): Piece[] => {
  const k = at % SLED_TICKS
  const wide = (col: number, row: Row, ch: string): Piece => ({ col: hillX + col, row, cell: { ch }, isWide: true })
  const ride = (row: Row, x: number): Piece[] => [wide(x, row, SLEDDER), wide(x + 2, row, SLED)]
  const walk = (row: Row, x: number): Piece[] => [wide(x, row, WALKER), wide(x + 2, row, SLED)]
  // Snow thrown up in the cells behind the sled.
  const spray = (row: Row, x: number, cells: number): Piece[] =>
    SPRAY.slice(0, cells).map((ch, i) => ({ col: hillX + x - 1 - i, row, cell: { ch, color: SNOW, dim: i > 0 } }))

  if (k < 6) {
    return ride('roof', 2)
  }
  if (k < 8) {
    const x = 3 + (k - 6) * 2

    return [...ride('roof', x), ...spray('roof', x, 1)]
  }
  // The bump at the foot of the slope throws the sled up for a tick, and
  // throws up snow just past the hill.
  if (k === 8) {
    return [...ride('roof', 8), ...spray('trees', 9, 1)]
  }
  if (k < 13) {
    const x = RUN_OUT[k - 9] as number

    return [...ride('trees', x), ...spray('trees', x, k < 11 ? 3 : 1)]
  }
  if (k < 17) {
    if (Math.floor(at / SLED_TICKS) % 2 === 0) {
      const puff: Piece[] = k < 15 ? [{ col: hillX + 14, row: 'trees', cell: { ch: PUFF, color: SNOW, bold: true } }] : []

      return [wide(12, 'trees', TUMBLE), ...puff, wide(15, 'trees', SLED)]
    }

    return ride('trees', 14)
  }
  if (k < 35) {
    return walk('trees', 14 - Math.floor((k - 17) / 3))
  }

  return walk('roof', Math.max(2, 8 - (k - 35)))
}

// A column's flake falls through `cycle` rows before it starts over, so about
// one column in `cycle` shows a flake on any row. Far flakes are small and
// dim; near ones are bright, fewer, and fall twice as fast.
const FAR_FLAKES = ['·', '˙', '·'] as const
// No '❄': some terminals draw it as a two-cell emoji.
const NEAR_FLAKES = ['∗', '❅', '❆'] as const
// Near flakes are this many times sparser than far ones.
const NEAR_SPARSE = 3

// Light snow on an empty context window, a flurry when it is nearly full.
const snowCycle = (full: number): number => Math.round(9 - (Math.max(0, Math.min(100, full)) / 100) * 4)

// One scrambled number per column, so the scene is the same shape each redraw.
const hash = (n: number): number => {
  let x = Math.imul(n ^ 0x9e3779b9, 2654435761)
  x ^= x >>> 15
  x = Math.imul(x, 2246822519)

  return (x ^ (x >>> 13)) >>> 0
}

// Whole days from today until the next 25 December, in local time.
const daysToChristmas = (nowMs: number): number => {
  const now = new Date(nowMs)
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime()
  const thisYear = new Date(now.getFullYear(), 11, 25).getTime()
  const next = thisYear >= today ? thisYear : new Date(now.getFullYear() + 1, 11, 25).getTime()

  return Math.round((next - today) / DAY_MS)
}

const countdown = (nowMs: number): string => {
  const days = daysToChristmas(nowMs)

  if (days === 0) {
    return 'Merry Christmas!'
  }
  if (days === 1) {
    return 'Christmas is tomorrow'
  }

  return `${days} days to Christmas`
}

// One row of falling snow: a flake where a column's own cycle has reached
// `row`. The wind carries each flake a cell to the right for each row it falls.
const snowRow = (columns: number, row: number, at: number, cycle: number, flakes: readonly string[], salt: number): string[] => {
  const cells: string[] = []

  for (let x = 0; x < columns; x += 1) {
    const from = (x - row + columns) % columns
    // Its own hash, not a slice of the flake's: those bits cluster, and the
    // snow then came down in gusts with empty steps between them.
    const fallen = (at + hash(from * 131 + 17 + salt)) % cycle

    cells.push(fallen === row ? (flakes[(hash(from + salt) >>> 4) % flakes.length] as string) : ' ')
  }

  return cells
}

// A wave of straight slopes, 0 to 1 and back every 2, for sharp peaks.
const zigzag = (t: number): number => 1 - Math.abs((((t % 2) + 2) % 2) - 1)

// The far mountains' height at a column, 0 (none) to 7 eighths of a row:
// big ranges, smaller peaks on them, and a little roughness.
const ridgeAt = (x: number): number =>
  Math.max(0, Math.min(7, Math.round(-2.6 + 6 * zigzag(x / 13 + 0.3) + 3.4 * zigzag(x / 4.7 + 0.6) + 0.9 * Math.sin(x * 1.9))))

// The chimney smoke at a step: one puff a step, each a cell or two further
// on with the wind, rising a row after two steps. `levels` is how many rows
// it can rise through: just the sky, or the mountains' row above it too.
const smokeAt = (step: number, levels: number): { dx: number; level: number; ch: string; dim: boolean }[] => {
  const puffs: { dx: number; level: number; ch: string; dim: boolean }[] = []
  const ages = levels > 1 ? SMOKE_GLYPHS.length : 4

  for (let age = 0; age < ages; age += 1) {
    const born = step - age
    // The wind blows a little harder now and then.
    const wind = hash(Math.floor(born / 5) + 99) % 3 === 0 ? 1.6 : 1
    const sway = age === 0 ? 0 : hash(born * 13 + age) % 2

    // Now and then a puff is missing, so the trail breaks up as it thins.
    if (age > 0 && hash(born * 7 + 1) % 5 === 0) {
      continue
    }
    puffs.push({
      dx: 1 + Math.round(age * wind) + sway,
      level: levels > 1 && age >= 2 ? 1 : 0,
      ch: SMOKE_GLYPHS[age] as string,
      dim: age >= 2,
    })
  }

  return puffs
}

// The desktop and mobile apps' half: a Christmas night. The terminal draws
// none of it; there the band above the prompt is the whole scene.
const { theme: NIGHT_COLORS } = makeColors({
  label: 'Christmas night',
  only: 'dark',
  roles: { accent: '#d4a72c', danger: '#d23f4a', success: '#3f9a5f', warning: '#e08a3a', pro: '#9a76d6' },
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

const NIGHT: ThemeSetArgs = {
  colors: NIGHT_COLORS,
  // Panels frosted in the night's own blue, so the words stay easy to read.
  backdrop: { scene: 'christmas-night', glass: { blur: 14, tint: '#121831', opacity: 0.72 } },
}

// Sets the night look, and says nothing where a surface has no use for it.
const showNight = async ($: EngineInterface): Promise<void> => {
  try {
    await $.theme.set(NIGHT)
  } catch (error) {
    $.ui.log(`christmas-lights: the desktop look was not set: ${String(error)}`)
  }
}

// Reads how full the context window is into `percent`, so the snow can follow it.
const readFill = async ($: EngineInterface): Promise<void> => {
  const full = await $.session.usage().then(
    usage => usage.context.percent ?? 0,
    () => 0,
  )

  await update($, percent, () => full)
}

// The running clock, while the scene is on. A reload drops it with the
// module, and session.start starts it again if the scene was on.
let clock: Timer | undefined

const startClock = ($: EngineInterface): void => {
  clock ??= $.clock.every(TICK_MS, () => update($, tick, n => n + 1))
}

const stopClock = (): void => {
  clock?.cancel()
  clock = undefined
}

export const register: Register = on => {
  on('session.start', async ($, e, next) => {
    // Registered in every session: the desktop app hosts its sessions the way
    // the SDK does, and a -p run only ever starts the clock if someone types it.
    await $.command.register({
      name: 'christmas',
      description: 'Turn the Christmas scene above the prompt on or off for this session',
      argumentHint: '[on|off]',
      immediate: true,
    })
    // Still on from before a reload: pick the clock and the look back up.
    if (await read($, isOn)) {
      startClock($)
      await showNight($)
    }

    return next(e)
  })

  // /christmas toggles the scene; /christmas on and /christmas off set it.
  on('command.run', { command: 'christmas' }, async ($, e) => {
    const wanted = e.args.trim().toLowerCase()
    const turnOn = wanted === 'on' ? true : wanted === 'off' ? false : !(await read($, isOn))

    await update($, isOn, () => turnOn)

    if (turnOn) {
      startClock($)
      await readFill($)
      await showNight($)
      $.ui.toast(`Christmas lights on \u2014 ${countdown(await $.clock.now())}`)

      return { text: 'Christmas scene on for this session. /christmas again turns it off.', isTextDisplayOnly: true }
    }

    stopClock()
    // The person asked for it off, which is the one time a theme is cleared.
    await $.theme.clear().catch(() => undefined)

    return { text: 'Christmas scene off.', isTextDisplayOnly: true }
  })

  // Every turn moves the lights one bulb along the wire.
  on('prompt.submit', async ($, e, next) => {
    await update($, phase, n => n + 1)

    return next(e)
    // Lights are decoration: a failure here must never hold up a prompt.
  }).catch(($, e, next) => next(e))

  on('turn.complete', async ($, e, next) => {
    await update($, phase, n => n + 1)

    // The window has grown by this turn: let the snow catch up.
    if (await read($, isOn)) {
      await readFill($)
    }

    return next(e)
  })

  // The desktop and mobile apps draw the night behind the conversation.
  on('ui.render', { component: 'Backdrop' }, async ($, e, next) => {
    if (e.surface !== 'desktop' && e.surface !== 'mobile') {
      return next(e)
    }
    if (e.props.plugin !== 'christmas-lights' || !(await read($, isOn))) {
      return next(e)
    }

    const { Svg } = $.ui.resolve(e)

    return (
      <Svg
        source={nightScene(await read($, percent))}
        alt="A moonlit snowy night in the mountains: a village of lit chalets with smoking chimneys, a log cabin with warm windows, a decorated tree with glowing lights, a snowman in a scarf, a stone bridge over a frozen pond, a child pulling a sled and another sledding downhill, Santa crossing the sky, snow falling"
        isInteractive
      />
    )
  })

  // The scene, hung in the band above the prompt: garland, far mountains,
  // snow, Santa on his round, the hut he delivers to, a snowman, two children
  // at a snowball fight, a child sledding, the trees, snow on the ground, and
  // a frozen pond with a bridge in front, as many of them as the rows allow.
  on('ui.render', { component: 'AbovePrompt' }, async ($, e, next) => {
    if (e.surface !== 'terminal' || !(await read($, isOn)) || e.props.hasSurvey || e.props.maxRows < 1) {
      return next(e)
    }

    const { Box, Text } = $.ui.resolve(e)
    const offset = await read($, phase)
    const at = await read($, tick)
    const full = await read($, percent)
    // The scene's step, so all but Santa, the snowball and the sled keep a 3 s pace.
    const step = Math.floor(at / STEP_TICKS)
    const cycle = snowCycle(full)
    const columns = Math.min(e.props.bodyColumns, 160)
    const rows = e.props.maxRows

    // Too narrow for the scene: leave the band alone rather than overflow it.
    if (columns < 24) {
      return next(e)
    }

    // Neighbouring cells of one style become one Text, so a row stays small.
    const draw = (key: string, cells: Cell[]) => {
      const runs: RenderChildren[] = []
      let i = 0

      while (i < cells.length) {
        const first = cells[i] as Cell
        let text = ''

        while (i < cells.length) {
          const cell = cells[i] as Cell
          const isSame =
            cell.color === first.color &&
            cell.bg === first.bg &&
            cell.dim === first.dim &&
            cell.bold === first.bold

          if (!isSame) {
            break
          }
          text += cell.ch
          i += 1
        }

        runs.push(
          <Text
            color={first.color}
            backgroundColor={first.bg}
            dimColor={first.dim}
            weight={first.bold ? 'bold' : undefined}
          >
            {text}
          </Text>,
        )
      }

      return (
        <Box key={key} flexDirection="row">
          {runs}
        </Box>
      )
    }

    // A two-cell glyph, drawn only where both of its cells exist.
    const putWide = (row: Cell[], col: number, ch: string, look: Omit<Cell, 'ch'> = {}) => {
      if (col >= 0 && col + 1 < row.length) {
        row[col] = { ch, ...look }
        row[col + 1] = { ch: '', ...look }
      }
    }

    // A one-cell glyph, drawn only inside the row.
    const put = (row: Cell[], col: number, cell: Cell) => {
      if (col >= 0 && col < row.length) {
        row[col] = cell
      }
    }

    // Several one-cell glyphs side by side, from `col`.
    const putAll = (row: Cell[], col: number, cells: readonly Cell[]) => {
      cells.forEach((cell, i) => put(row, col + i, cell))
    }

    // How deep the snow lies under the trees at each column, in sixths of two
    // rows: 1 is a dusting, 6 fills both. Deeper the fuller the context window is.
    const base = 1 + (Math.max(0, Math.min(100, full)) / 100) * 4.5
    const depths = Array.from({ length: columns }, (_, x) => {
      const drift = Math.sin(x / 7) + Math.sin(x / 3.1 + 1.3) * 0.5

      return Math.max(1, Math.min(6, Math.round(base + drift * 0.8)))
    })

    // The hut needs the roof row; Santa needs the sky above it.
    const hasHut = rows >= 3
    const hasSanta = rows >= 4
    const hasGround = rows >= 5
    // Rows past the first five go to a bigger hut, tree and snowman first
    // (the eaves row), then to the far mountains, then to the pond.
    const extra = Math.max(0, rows - 5)
    const isBig = extra >= 1
    const hasPond = extra >= 3 && columns >= 40
    // The pond lies right under the snow, so deep drifts and the pond never show together.
    const hasDeep = !hasPond && extra >= 2 && depths.some(d => d >= 4)
    const hasRidge = extra - [isBig, hasDeep, hasPond].filter(Boolean).length >= 1

    // Where everything stands. The hut sits right of centre with room beside
    // it for two gifts; the snowman just left of it; the decorated tree left
    // of the snowman; the children further left; the sledding hill right of
    // the gifts when the band is wide enough.
    const hutCells = isBig ? BIG_HUT_CELLS : HUT_CELLS
    const decoCells = isBig ? BIG_DECO_CELLS : DECO_CELLS
    const manCells = isBig ? BIG_SNOWMAN_CELLS : 2
    // Empty cells between the tree, the snowman and the hut.
    const gap = isBig ? 1 : 2
    const manFor = (hut: number) => hut - gap - manCells
    const decoFor = (hut: number) => manFor(hut) - gap - decoCells
    const kidsX = [Math.max(3, Math.floor(columns * 0.1)), 0]
    kidsX[1] = (kidsX[0] as number) + KIDS_APART
    // The hut's place that leaves the hill just enough room on its right.
    const hutForHill = columns - hutCells - HILL_RUN - 6
    const wantedHutX = Math.min(Math.floor(columns * 0.62), columns - hutCells - 5)
    // Moved left for the hill when the band is a little narrow, if the
    // decorated tree still fits; the children give way when they no longer fit.
    const hutX = wantedHutX > hutForHill && decoFor(hutForHill) >= 1 ? hutForHill : wantedHutX
    // The chimney stands on the right of the roof.
    const chimney = hutX + (isBig ? 9 : 6)
    const chimneyCell: Cell = isBig ? { ch: '▓', color: CHIMNEY } : { ch: '▐', color: CHIMNEY }
    const snowmanX = manFor(hutX)
    const giftsX = [hutX + hutCells, hutX + hutCells + 2]
    const decoX = decoFor(hutX)
    const hasDeco = hasHut && decoX >= 1
    const starX = decoX + (isBig ? 3 : 2)
    const hasKids = (kidsX[1] as number) + 5 < (hasDeco ? decoX : snowmanX) - 2
    // A small fence right of the gifts, where the hill leaves room for it;
    // the hill then starts right of the fence.
    const fenceX = hutX + hutCells + 5
    const hillNextToGifts = hutX + hutCells + 6
    const hillPastFence = fenceX + FENCE.length + 2
    const hasFence =
      isBig && (hillPastFence + HILL_RUN <= columns || (hillNextToGifts + HILL_RUN > columns && fenceX + FENCE.length < columns))
    const hillX = hasFence ? hillPastFence : hillNextToGifts
    const hasHill = hasHut && hillX + HILL_RUN <= columns
    // The small tree's baubles take the next light colour each step.
    const bauble = (n: number) => BULBS[(step + n) % BULBS.length]
    // The big tree's baubles each blink on their own beat.
    const twinkle = (n: number): Cell => {
      const isLit = (Math.floor(step / (1 + (n % 3))) + n) % 3 !== 0

      return { ch: '•', color: BULBS[n % BULBS.length], bg: PINE, bold: isLit, dim: !isLit }
    }

    // The row a figure lands in, by how high it is. With the eaves row, the
    // high and middle rows move down one, so the sled still rides on the hill.
    const rowKey = (name: Row): string => {
      if (isBig) {
        return name === 'sky' ? 'roof' : name === 'roof' ? 'eaves' : 'trees'
      }

      return name === 'sky' && !hasSanta ? 'roof' : name
    }

    // He stops with his sack just left of the chimney, so it stays in view.
    const santa = santaAt(columns, chimney - SANTA_CELLS, at)
    const isLanded = santa.sinceLanding >= 0 && santa.sinceLanding < STOP_TICKS
    const sinceGift = (n: number) => santa.sinceLanding - HO_TICKS - n * 10
    // Each gift: dropped into the chimney, a sparkle as it goes down, then
    // lying by the hut until Santa comes round again.
    const giftAt = (n: number): 'chimney' | 'sparkle' | 'door' | null => {
      const since = sinceGift(n)

      if (!hasSanta || santa.sinceLanding < 0 || since < 0) {
        return null
      }

      return since < 3 ? 'chimney' : since < 6 ? 'sparkle' : 'door'
    }
    // The fire puffs out a burst of smoke as each gift lands in the hearth.
    const isBurst = hasSanta && isLanded && giftsX.some((_, n) => sinceGift(n) >= 3 && sinceGift(n) < 8)
    const smoke = smokeAt(step, hasRidge ? 2 : 1)

    const fight = hasKids ? fightAt(kidsX[0] as number, kidsX[1] as number, at) : null
    const putMark = (row: Cell[], key: string) => {
      const mark = fight?.mark ?? null

      if (mark !== null && rowKey(mark.row) === key) {
        put(row, mark.col, { ch: mark.ch, color: mark.color, dim: mark.dim, bold: mark.bold })
      }
    }
    const sled = hasHill ? sledAt(hillX, at) : []
    // The sledder and the sled first; spray and puffs only on empty cells.
    const putSled = (row: Cell[], key: string) => {
      for (const piece of sled) {
        if (rowKey(piece.row) !== key) {
          continue
        }
        if (piece.isWide === true) {
          putWide(row, piece.col, piece.cell.ch)
        } else if (row[piece.col] === BLANK) {
          put(row, piece.col, piece.cell)
        }
      }
    }
    // Snow falling past the blank cells of a row, near flakes in front of far
    // ones; `isThin` keeps half of it, so the tree row does not crowd the
    // children, the trees and the hut.
    const flurry = (row: Cell[], n: number, isThin = false) => {
      const far = snowRow(columns, n, step, cycle, FAR_FLAKES, 0)
      const near = snowRow(columns, n, Math.floor(at / 2), cycle * NEAR_SPARSE, NEAR_FLAKES, 7)

      for (let x = 0; x < columns; x += 1) {
        if (row[x] !== BLANK || (isThin && hash(x * 7 + 5) % 2 !== 0)) {
          continue
        }
        if (near[x] !== ' ') {
          row[x] = { ch: near[x] as string, color: SNOW }
        } else if (far[x] !== ' ') {
          row[x] = { ch: far[x] as string, color: ICE, dim: true }
        }
      }
    }
    const blankRow = (): Cell[] => Array.from({ length: columns }, () => BLANK)

    // The treeline, with clearings for the children, the snowman, the hut,
    // the delivered gifts and the hill.
    const clearings: (readonly [number, number])[] = [
      [(hasDeco ? decoX : snowmanX) - 2, hutX + hutCells + 4 + (hasFence ? FENCE.length + 1 : 0)],
    ]

    if (hasKids) {
      clearings.push([(kidsX[0] as number) - 3, (kidsX[1] as number) + 4])
    }
    if (hasHill) {
      clearings.push([hillX - 1, hillX + HILL_RUN - 1])
    }

    const isClearing = (col: number) => clearings.some(([from, to]) => col >= from && col <= to)
    const pines: { x: number; isNear: boolean }[] = []

    for (let x = 2 + (hash(1) % 3), i = 0; x + 1 < columns; i += 1) {
      const seed = hash(i * 7 + 3)

      if (!isClearing(x) && !isClearing(x + 1)) {
        // Two trees in three stand near: taller, brighter.
        pines.push({ x, isNear: seed % 3 !== 0 })
      }
      // Seven to ten columns to the next tree: a rhythm, never a clump.
      x += 7 + ((seed >>> 3) % 4)
    }

    const scene: RenderChildren[] = []

    // The garland, strung across the top of the scene and out to its edge.
    const garland: Cell[] = [{ ch: '🎄' }, { ch: '' }]
    const bulbs = Math.max(4, Math.floor((columns - 8) / 4))
    const wire = (ch: string): Cell => ({ ch, color: WIRE, dim: true })

    for (let i = 0; i < bulbs; i += 1) {
      const colour = BULBS[(i + offset) % BULBS.length]
      // Every third bulb rests, so the string reads as lights and not as a rule.
      const isLit = (i + offset) % 3 !== 2

      garland.push(...Array.from('─╌─', wire))
      garland.push({ ch: isLit ? '●' : '○', color: colour, dim: !isLit, bold: isLit })
    }
    while (garland.length < columns - 1) {
      garland.push(wire('─'))
    }
    garland.push({ ch: '❅', color: ICE })
    scene.push(draw('garland', garland))

    // Far mountains behind everything, snow on the peaks, a village's lights
    // and a cottage in the valleys, and the hut's smoke drifting across them.
    if (hasRidge) {
      const ridge: Cell[] = Array.from({ length: columns }, (_, x) => {
        const height = ridgeAt(x)

        if (height === 0) {
          return BLANK
        }

        return { ch: ' ▁▂▃▄▅▆▇'[height] as string, color: RIDGE[height >= 5 ? 2 : height >= 3 ? 1 : 0], dim: height < 5 }
      })

      for (let x = 0; x < columns; x += 1) {
        if (ridgeAt(x) <= 1 && hash(x * 17 + 3) % 4 === 0) {
          ridge[x] = { ch: '·', color: WINDOW, dim: (hash(x) + step) % 5 === 0 }
        }
      }

      for (let x = Math.floor(columns * 0.15); x < columns * 0.5; x += 1) {
        if (ridgeAt(x) <= 1 && ridgeAt(x + 1) <= 1 && ridgeAt(x + 2) <= 2) {
          ridge[x] = { ch: '⌂', color: WINDOW, bold: true }
          // Its smoke shows only against open sky, never cut into a peak.
          if (ridgeAt(x + 1 + (step % 2)) <= 2) {
            put(ridge, x + 1 + (step % 2), { ch: step % 2 === 0 ? '°' : '˚', color: SMOKE, dim: true })
          }
          break
        }
      }

      // The hut's smoke, too, only where there is open sky behind it.
      const puffInSky = (col: number, cell: Cell) => {
        if (ridgeAt(col) <= 2) {
          put(ridge, col, cell)
        }
      }

      smoke.filter(puff => puff.level === 1).forEach(puff => {
        puffInSky(chimney + puff.dx, { ch: puff.ch, color: SMOKE, dim: puff.dim })
      })
      if (isBurst) {
        puffInSky(chimney + 2, { ch: '°', color: SMOKE })
        puffInSky(chimney + 3, { ch: '∘', color: SMOKE })
      }

      scene.push(draw('ridge', ridge))
    }

    // The sky: snow, the chimney smoking, and Santa on his round.
    if (hasSanta) {
      const sky = blankRow()

      // Snow lying along the hut's roof, left of the chimney; the smoke is right of it.
      for (let i = isBig ? 2 : 1; i < chimney - hutX; i += 1) {
        sky[hutX + i] = { ch: '▁', color: SNOW }
      }
      sky[chimney] = chimneyCell
      smoke.filter(puff => puff.level === 0).forEach(puff => {
        put(sky, chimney + puff.dx, { ch: puff.ch, color: SMOKE, dim: puff.dim })
      })
      if (isBurst) {
        put(sky, chimney + 3, { ch: '⁘', color: SMOKE, bold: true })
        put(sky, chimney + 4, { ch: '∘', color: SMOKE })
      }

      // The star on top of the decorated tree; on the big tree it glows,
      // brighter every other step.
      if (hasDeco) {
        sky[starX] = { ch: '★', color: GOLD, bold: true }
        if (isBig) {
          const glow: Cell = { ch: '·', color: GOLD, bold: step % 2 === 0, dim: step % 2 !== 0 }

          put(sky, starX - 1, glow)
          put(sky, starX + 1, glow)
        }
      }

      // A gift going down the chimney covers it; the sparkle sits beside it.
      giftsX.forEach((_, n) => {
        const where = giftAt(n)

        if (where === 'chimney') {
          putWide(sky, chimney, GIFT)
        } else if (where === 'sparkle') {
          sky[chimney] = chimneyCell
          putWide(sky, chimney + 1, SPARKLE)
        }
      })
      putMark(sky, 'sky')
      flurry(sky, 0)

      if (santa.x !== null) {
        const x = santa.x

        // A twinkling trail behind the sack while he flies.
        if (!isLanded) {
          const isEven = at % 2 === 0

          put(sky, x + SANTA_CELLS, { ch: isEven ? '✦' : '✧', color: GOLD, bold: true })
          put(sky, x + SANTA_CELLS + 2, { ch: isEven ? '✧' : '✦', color: GOLD, dim: true })
          put(sky, x + SANTA_CELLS + 4, { ch: '⋆', color: GOLD, dim: true })
        }
        // Drawn last but for his greeting, so he flies in front of the snow.
        // An emoji is two UTF-16 units and two cells.
        SANTA.forEach(([dx, cell]) => {
          if (cell.ch.length > 1) {
            putWide(sky, x + dx, cell.ch)
          } else {
            put(sky, x + dx, cell)
          }
        })
        // The lead deer's red nose, glowing on and off.
        put(sky, x - 1, { ch: '•', color: NOSE, bold: at % 2 === 0, dim: at % 2 !== 0 })
        // His greeting, left of his team and clear of the tree's star and its glow.
        if (isLanded && santa.sinceLanding < HO_TICKS) {
          const glow = isBig ? 1 : 0
          let hoX = x - HO.length - 3

          // Keep one blank cell between the greeting and the star.
          if (hasDeco && hoX <= starX + glow && hoX + HO.length >= starX - glow) {
            hoX = starX - glow - 2 - HO.length
          }
          if (hoX >= 0) {
            Array.from(HO).forEach((ch, i) => {
              sky[hoX + i] = { ch, color: GOLD, bold: true }
            })
          }
        }
      }

      scene.push(draw('sky', sky))
    }

    // Snow on the tips of some of the near trees, in the row above them.
    const putTreeSnow = (row: Cell[]) => {
      pines.forEach(({ x, isNear }) => {
        if (isNear && hash(x * 3 + 1) % 2 === 0 && row[x] === BLANK && row[x + 1] === BLANK) {
          row[x] = { ch: '▗', color: SNOW }
          row[x + 1] = { ch: '▖', color: SNOW }
        }
      })
    }

    // The red roof's lowest row, hung with lights that chase once a turn,
    // like the garland.
    const putEaves = (row: Cell[], col: number, cells: number) => {
      row[col] = { ch: '◢', color: ROOF }
      for (let i = 1; i < cells - 1; i += 1) {
        row[col + i] =
          i % 2 === 1 ? { ch: '•', color: BULBS[(i + offset) % BULBS.length], bg: ROOF, bold: true } : { ch: ' ', bg: ROOF }
      }
      row[col + cells - 1] = { ch: '◣', color: ROOF }
    }

    // The roof row: more snow, the hut's roof, the top of the decorated tree,
    // the snowman's head when there are six rows, snow on the near trees, the snowball
    // high in its throw, and the top of the hill.
    if (hasHut) {
      const roof = blankRow()

      if (isBig) {
        // The upper roof, with snow lying on it.
        roof[hutX + 1] = { ch: '◢', color: ROOF }
        for (let i = 2; i < hutCells - 2; i += 1) {
          roof[hutX + i] = { ch: '▀', color: SNOW, bg: ROOF }
        }
        roof[hutX + hutCells - 2] = { ch: '◣', color: ROOF }
      } else {
        putEaves(roof, hutX, hutCells)
      }

      // With no sky row, the chimney stands in the roof and smokes beside it.
      if (!hasSanta) {
        roof[chimney] = { ch: '▐', color: CHIMNEY, bg: ROOF }
        smoke
          .filter(puff => puff.dx >= 3)
          .forEach(puff => {
            if (roof[chimney + puff.dx] === BLANK) {
              put(roof, chimney + puff.dx, { ch: puff.ch, color: SMOKE, dim: puff.dim })
            }
          })
      }

      // The decorated tree's top tier, with one bauble.
      if (hasDeco) {
        putAll(roof, decoX + (isBig ? 2 : 1), [
          { ch: '▟', color: PINE },
          isBig ? twinkle(0) : { ch: '•', color: bauble(0), bg: PINE, bold: true },
          { ch: '▙', color: PINE },
        ])
      }

      // The big snowman's head: a black hat over a white face, and a carrot nose.
      if (isBig) {
        putAll(roof, snowmanX + 2, [
          { ch: '▀', color: HAT, bg: SNOW },
          { ch: '▀', color: HAT, bg: SNOW },
          { ch: '▸', color: CARROT, bold: true },
        ])
      } else {
        putTreeSnow(roof)
      }

      putMark(roof, 'roof')
      putSled(roof, 'roof')
      flurry(roof, 1)

      scene.push(draw('roof', roof))
    }

    // The eaves row, from six rows on: the hut's lower roof with its lights, the
    // tree's middle tier, the snowman's scarf and stick arms, snow on the near
    // trees, and the snowball and the sled at their middle height.
    if (isBig) {
      const eaves = blankRow()

      putEaves(eaves, hutX, hutCells)

      if (hasDeco) {
        putAll(eaves, decoX + 1, [{ ch: '▟', color: SNOW }, TINSEL, TINSEL, twinkle(1), { ch: '▙', color: SNOW }])
      }

      // Now and then the snowman waves his right arm.
      const isWaving = step % 6 === 0

      putAll(eaves, snowmanX, [
        { ch: '╲', color: STICK },
        { ch: '▐', color: SNOW },
        { ch: '▀', color: SCARF, bg: SNOW },
        { ch: '▀', color: SCARF, bg: SNOW },
        { ch: '▌', color: SNOW },
        { ch: isWaving ? '─' : '╱', color: STICK },
      ])

      putTreeSnow(eaves)
      putMark(eaves, 'eaves')
      putSled(eaves, 'eaves')
      flurry(eaves, 2)

      scene.push(draw('eaves', eaves))
    }

    // The treeline, with the children, the snowman, the hut's walls, the
    // delivered gifts and the hill standing in clearings of it.
    if (rows >= 2) {
      const trees = blankRow()

      // Block glyphs the terminal draws to the cell's bottom edge, so each
      // tree stands on the snow in the row below instead of floating.
      pines.forEach(({ x, isNear }) => {
        const [left, right] = isNear ? ['▟', '▙'] : ['▗', '▖']
        const look = isNear ? { color: PINE } : { color: FAR_PINE, dim: true }

        trees[x] = { ch: left, ...look }
        trees[x + 1] = { ch: right, ...look }
      })

      if (isBig) {
        // The big snowman's lowest and widest ball.
        putAll(trees, snowmanX, [
          { ch: '▐', color: SNOW },
          { ch: ' ', bg: SNOW },
          { ch: ' ', bg: SNOW },
          { ch: ' ', bg: SNOW },
          { ch: ' ', bg: SNOW },
          { ch: '▌', color: SNOW },
        ])
      } else {
        putWide(trees, snowmanX, SNOWMAN)
      }

      // The decorated tree's lowest tier: baubles and gold tinsel, which on
      // the big tree winds down from the tier above.
      if (hasDeco) {
        putAll(
          trees,
          decoX,
          isBig
            ? [{ ch: '▟', color: SNOW }, twinkle(2), { ch: ' ', bg: PINE }, TINSEL, TINSEL, twinkle(3), { ch: '▙', color: SNOW }]
            : [
                { ch: '▟', color: PINE },
                { ch: '•', color: bauble(1), bg: PINE, bold: true },
                { ch: '•', color: GOLD, bg: PINE, bold: true },
                { ch: '•', color: bauble(3), bg: PINE, bold: true },
                { ch: '▙', color: PINE },
              ],
        )
      }

      if (fight !== null) {
        fight.poses.forEach((pose, n) => putWide(trees, kidsX[n] as number, pose))
        putMark(trees, 'trees')
      }

      if (hasHut && isBig) {
        const fire = FIRE[step % FIRE.length]

        // An icicle under the roof's left edge, and firewood stacked under its right.
        trees[hutX] = { ch: '╵', color: ICE }
        // Two framed warm windows, a lantern by the door, and the door with
        // its wreath; the hearth window's fire flickers each step.
        putAll(trees, hutX + 1, [
          { ch: ' ', bg: WALL },
          { ch: '▐', color: WINDOW, bg: WALL },
          { ch: '┼', color: FRAME, bg: WINDOW },
          { ch: '▌', color: WINDOW, bg: WALL },
          { ch: '¡', color: WINDOW, bg: WALL, bold: true },
          { ch: '◎', color: PINE, bg: DOOR, bold: true },
          { ch: '·', color: GOLD, bg: DOOR },
          { ch: ' ', bg: WALL },
          { ch: '▐', color: fire, bg: WALL },
          { ch: '┼', color: FRAME, bg: fire },
          { ch: '▌', color: fire, bg: WALL },
        ])
        trees[hutX + hutCells - 1] = { ch: '▤', color: WOOD }
      } else if (hasHut) {
        // Window, door, and the hearth window, whose fire flickers each step.
        putAll(trees, hutX + 1, [
          { ch: ' ', bg: WALL },
          { ch: '■', color: WINDOW, bg: WALL },
          { ch: ' ', bg: WALL },
          { ch: '▮', color: DOOR, bg: WALL },
          { ch: ' ', bg: WALL },
          { ch: '■', color: FIRE[step % FIRE.length], bg: WALL },
          { ch: ' ', bg: WALL },
        ])
      }

      giftsX.forEach((col, n) => {
        if (giftAt(n) === 'door') {
          putWide(trees, col, GIFT)
        }
      })

      if (hasFence) {
        Array.from(FENCE).forEach((ch, i) => {
          trees[fenceX + i] = { ch, color: WOOD }
        })
      }

      if (hasHill) {
        HILL.forEach((ch, k) => {
          trees[hillX + k] = { ch, color: SNOW }
        })
        putSled(trees, 'trees')
      }

      flurry(trees, isBig ? 3 : 2, true)

      scene.push(draw('trees', trees))
    }

    // Snow lying under the trees. Its top is flush with the top of the cell,
    // so it always meets the trees; it deepens downward, into a second row
    // once the window is filling up. Above the pond it lies as one flat bank,
    // so it meets the ice with no gap. Now and then the moonlight catches it.
    if (hasGround) {
      const ground = depths.map((depth, x): Cell => {
        const d = hasPond ? 6 : depth

        if (hash(x * 29 + step * 7919) % 47 === 0) {
          return d >= 3 ? { ch: '✧', color: GOLD, bg: SNOW, bold: true } : { ch: '✧', color: SNOW, bold: true }
        }

        // Thin snow is one flat line; only the deep row shows the drifts.
        return { ch: d <= 2 ? '▀' : '█', color: SNOW }
      })

      if (isBig) {
        // Warm light from the windows and the lantern on the snow, and the
        // path trodden from the door.
        // A glint keeps its own colour, so it does not vanish in the light.
        for (const k of [2, 3, 4, 5, 9, 10, 11]) {
          const cell = ground[hutX + k] as Cell

          if (cell.ch !== '✧') {
            ground[hutX + k] = { ...cell, color: LIT_SNOW }
          }
        }
        for (const k of [6, 7]) {
          const d = hasPond ? 6 : (depths[hutX + k] ?? 1)

          ground[hutX + k] = d >= 3 ? { ch: '▒', color: PATH, bg: SNOW } : { ch: '▀', color: PATH }
        }
        // The big tree's trunk, standing in the snow.
        if (hasDeco) {
          ground[starX] = { ch: '▀', color: TRUNK, bg: hasPond || (depths[starX] ?? 0) >= 3 ? SNOW : undefined }
        }
      }

      scene.push(draw('ground', ground))
      if (hasDeep) {
        scene.push(draw('deep', depths.map(d => ({ ch: d === 4 ? '▔' : d === 5 ? '▀' : d === 6 ? '█' : ' ', color: SNOW }))))
      }
    }

    // In front, a frozen pond in the snow: a stone bridge with a lamp at each
    // end, the moon shining on the ice, a fence on the far bank, and a child
    // pulling a sled across the ice with the dog running ahead.
    if (hasPond) {
      const pond: Cell[] = Array.from({ length: columns }, () => BANK)
      const left = 3
      const right = columns - 9

      for (let x = left; x <= right; x += 1) {
        pond[x] = hash(x * 5 + 1) % 9 === 0 ? { ch: '╌', color: ICE_LINE, bg: POND } : { ch: ' ', bg: POND }
      }

      const moonX = left + Math.floor((right - left) * 0.72)

      for (let i = 0; i < 3; i += 1) {
        pond[moonX + i] = { ch: (step + i) % 2 === 0 ? '─' : '╌', color: MOON, bg: POND }
      }
      Array.from('┼─┼─┼').forEach((ch, i) => {
        pond[columns - 7 + i] = { ch, color: WALL, bg: SNOW }
      })

      const bridgeX = left + Math.floor((right - left) * 0.18)
      const start = right - 6
      const end = bridgeX + 1

      // They walk under the bridge, are out of sight for a while, then come
      // back from the right. The dog trots a cell ahead every other tick.
      if (start > end) {
        const k = Math.floor(at / 2) % (start - end + 1 + 6)

        if (k <= start - end) {
          const x = start - k
          const ice = { bg: POND }

          putWide(pond, x + 1 - (at % 2), DOG, ice)
          putWide(pond, x + 3, WALKER, ice)
          putWide(pond, x + 5, SLED, ice)
        }
      }

      // The bridge and its lamps, drawn over the walkers. A wide glyph the
      // bridge cuts in half goes too, so the row keeps its width.
      const from = bridgeX - 3
      const to = bridgeX + BRIDGE.length + 2

      if (pond[from]?.ch === '') {
        pond[from - 1] = { ch: ' ', bg: POND }
      }
      if (pond[to + 1]?.ch === '') {
        pond[to + 1] = { ch: ' ', bg: POND }
      }
      BRIDGE.forEach((ch, i) => {
        pond[bridgeX + i] = { ch, color: STONE, bg: POND }
      })
      for (const lamp of [bridgeX - 2, bridgeX + BRIDGE.length + 1]) {
        pond[lamp - 1] = { ch: ' ', bg: GLOW }
        pond[lamp] = { ch: '¡', color: WINDOW, bg: GLOW, bold: true }
        pond[lamp + 1] = { ch: ' ', bg: GLOW }
      }

      scene.push(draw('pond', pond))
    }

    return <Box flexDirection="column">{scene}</Box>
  })

  // The countdown, on its own row under whatever the status line already says.
  on('ui.render', { component: 'StatusLine' }, async ($, e, next) => {
    // Every mod shares this site, so keep what the ones beneath draw.
    const beneath = await next(e)

    if (!(await read($, isOn))) {
      return beneath
    }

    if (e.props.maxRows < 1) {
      return beneath
    }

    const { Box, Text } = $.ui.resolve(e)
    const line = `🎄 ${countdown(await $.clock.now())}`

    return (
      <Box flexDirection="column">
        {beneath}
        <Text color={GOLD}>{line}</Text>
      </Box>
    )
  })
}
