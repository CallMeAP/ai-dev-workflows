import { atom, read, update } from 'claude-code'
import type { EngineInterface, Register, RenderChildren, ThemeSetArgs, Timer } from 'claude-code'

import { makeColors } from './make-colors.js'
import { nightScene } from './night-scene'

// How far the lights have chased along the wire. A write redraws the band.
const phase = atom({ plugin: 'christmas-lights', key: 'phase' } as const, 0)
// The scene's own clock. Santa, the snowball, the singers and the dog move by
// it; the rest of the scene takes a step every STEP_TICKS ticks.
const tick = atom({ plugin: 'christmas-lights', key: 'tick' } as const, 0)
// Off until /christmas turns it on, for this session only.
const isOn = atom({ plugin: 'christmas-lights', key: 'isOn' } as const, false)
// How full the context window is, 0 to 100, read after each turn.
const percent = atom({ plugin: 'christmas-lights', key: 'percent' } as const, 0)

// Santa glides a cell every 0.75 s. Smoke, fire and baubles take a step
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
// The frozen pond: pale blue ice, brighter where the moon shines on it,
// white cracks, and warm light round the lamps.
const POND = '#93c1d8'
const SHINE = '#c6e5f3'
const CRACK = '#f6fcff'
const LAMP_ICE = '#d9c99a'
// Short cracks in the ice, one cell each.
const CRACKS = ['╱', '╲', '∙', '╌'] as const
// The soft light round the moon.
const HALO = '#262f4a'
// Warm lamp light on the snow.
const GLOW = '#4a4030'
// Window light lying on the snow, and the path trodden from the door.
const LIT_SNOW = '#f3dfa6'
const PATH = '#aab4c0'
const FRAME = '#4a2c14'
const WOOD = '#9a6a3a'
const TRUNK = '#5a3a1f'
// The big red bauble on the decorated tree.
const BAUBLE = '#ff4d5e'
// The snowman: hat, carrot nose, scarf and stick arms.
const HAT = '#1b1b22'
const CARROT = '#ff8c1a'
const SCARF = '#d7263d'
const STICK = '#8b5a2b'
const NOSE = '#ff3b3b'
const SACK = '#9a5b2e'
const REIN = '#8b5a2b'
// The neighbour's house down the lane.
const NEIGHBOUR_ROOF = '#3d5a80'

const DAY_MS = 86_400_000

const SNOWMAN = '⛄'
const GIFT = '🎁'
const SNOWBALL = '●'
const SPLASH = '✶'
const SPLAT = '∴'
const SPARKLE = '✨'
const FULL_MOON = '🌕'
// The children at the snowball fight: standing, throwing, ducking, knocked over.
const STAND = '🧍'
const THROWING = '🤾'
const DUCK = '🙇'
const TUMBLE = '🤸'
// The child pulling a sled across the pond, and the dog that runs over the ice.
const WALKER = '🚶'
const SLED = '🛷'
const DOG = '🐕'
// The star singers: three kings, a star on a pole, and their song.
const KING = '🤴'
const NOTES = ['♪', '♫'] as const
// The stone arch bridge over the pond.
const BRIDGE = Array.from('▗▟▀▀▀▙▖')
// Santa stays on the roof this many ticks (24 s): long enough for two gifts.
const STOP_TICKS = 32
// What he calls out when he lands, and for how many ticks.
const HO = 'Ho ho ho!'
const HO_TICKS = 10
// Gifts he sends down the chimney each round.
const GIFTS = 2
// The decorated tree outside the hut: as wide as its lower tier.
const DECO_CELLS = 5
// Cells from one child's left edge to the other's.
const KIDS_APART = 12
// The hut: a roof two cells wider than its seven-cell walls.
const HUT_CELLS = 9
// With the eaves row the hut and the decorated tree grow; the snowman stays small.
const BIG_HUT_CELLS = 13
const BIG_DECO_CELLS = 7
const BIG_SNOWMAN_CELLS = 3
// The neighbour's house: a roof over five cells of wall.
const NEIGHBOUR_CELLS = 7
// Chimney smoke, by how many steps ago the puff left the chimney: it thins as it rises.
const SMOKE_GLYPHS = ['°', '°', '∘', '˚', '⁘', '·'] as const

// One cell of a row: its glyph and how it is drawn. A wide glyph is followed
// by a cell whose glyph is '', so a row keeps one entry per terminal cell.
// `catches` marks a cell of the tree that falling snow settles on.
type Cell = { ch: string; color?: string; bg?: string; dim?: boolean; bold?: boolean; catches?: boolean }

const BLANK: Cell = { ch: ' ' }
// The snowy bank round the pond, and the gold tinsel on the big tree.
const BANK: Cell = { ch: '█', color: SNOW }
const TINSEL: Cell = { ch: '~', color: GOLD, bg: PINE, bold: true }
// Bare branches of the big tree, where snow can settle.
const BRANCH: Cell = { ch: ' ', bg: PINE, catches: true }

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

// The star singers walk a cell every PACE ticks, sing SING_TICKS at each
// door, and stay away SINGERS_AWAY ticks between rounds.
const PACE = 2
const SING_TICKS = 16
const SINGERS_AWAY = 80

// The star singers at tick `at`: the lead singer's left cell (null while they
// are away) and whether they stand singing. They sing beside the neighbour's
// house first (or walk in at the right edge), walk to the hut and sing beside
// it, then walk on to the right and out of the band.
const singersAt = (columns: number, stopX: number, home: number | null, at: number): { x: number | null; isSinging: boolean } => {
  // From columns - 2 on, only the first king still fits in the row.
  const edge = columns - 2
  const start = home ?? edge
  const atHome = home === null ? 0 : SING_TICKS
  const walkIn = (start - stopX) * PACE
  const walkOut = (edge - stopX + 1) * PACE
  const round = SINGERS_AWAY + atHome + walkIn + SING_TICKS + walkOut
  let k = (at % round) - SINGERS_AWAY

  if (k < 0) {
    return { x: null, isSinging: false }
  }
  if (k < atHome) {
    return { x: start, isSinging: true }
  }
  k -= atHome
  if (k < walkIn) {
    return { x: start - Math.floor(k / PACE), isSinging: false }
  }
  k -= walkIn
  if (k < SING_TICKS) {
    return { x: stopX, isSinging: true }
  }
  k -= SING_TICKS

  const x = stopX + Math.floor(k / PACE)

  return x <= edge ? { x, isSinging: false } : { x: null, isSinging: false }
}

// The dog dashes over the ice a cell a tick, right to left, then is gone a while.
const DOG_AWAY = 40
const dogAt = (left: number, right: number, at: number): number | null => {
  const span = right - left
  const k = at % (span + 1 + DOG_AWAY)

  return k <= span ? right - k : null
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

// Three layers of snow. A column's flake falls through `cycle` rows before it
// starts over, so about one column in `cycle` shows a flake on any row. Far
// flakes are small, dim and slow; near ones big, bright, fewer and fast.
const FAR_FLAKES = ['·', '˙', '·'] as const
const MID_FLAKES = ['∗', '⁎', '∗'] as const
// No '❄': some terminals draw it as a two-cell emoji.
const NEAR_FLAKES = ['❅', '❆'] as const
// Mid flakes are three and near flakes four times sparser than far ones.
const MID_SPARSE = 3
const NEAR_SPARSE = 4

// Now and then a gust: for GUST_TICKS near the end of some GUST_PERIODs the
// wind blows the snow sideways harder, then calms down over GUST_EASE ticks.
const GUST_PERIOD = 40
const GUST_TICKS = 6
const GUST_EASE = 12
// The wind at tick `at`: `gust` is how far into a gust it is, 1 to
// GUST_TICKS, or 0 when it does not blow; `push` is how far it has pushed the
// snow sideways. The push grows a cell a tick in the gust, then drops a cell
// every two ticks, so the snow does not jump back when the gust ends.
const windAt = (at: number): { gust: number; push: number } => {
  const start = GUST_PERIOD - GUST_TICKS - GUST_EASE
  const k = (at % GUST_PERIOD) - start

  if (k < 0 || hash(Math.floor(at / GUST_PERIOD) * 31 + 5) % 3 === 0) {
    return { gust: 0, push: 0 }
  }
  if (k < GUST_TICKS) {
    return { gust: k + 1, push: k + 1 }
  }

  return { gust: 0, push: GUST_TICKS - Math.floor((k - GUST_TICKS) / 2) }
}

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
// `row`. The wind carries each flake `slant` cells right for each row it
// falls, and a gust pushes the whole layer `shift` cells further.
const snowRow = (
  columns: number,
  row: number,
  at: number,
  cycle: number,
  flakes: readonly string[],
  salt: number,
  slant: number,
  shift: number,
): string[] => {
  const cells: string[] = []

  for (let x = 0; x < columns; x += 1) {
    const from = (((x - row * slant - shift) % columns) + columns) % columns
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
      $.ui.toast(`Christmas lights on — ${countdown(await $.clock.now())}`)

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
        alt="A snowy night in the mountains under a full moon: a village of lit chalets with smoking chimneys, a log cabin with warm windows and lanterns along its path, a decorated tree, a small snowman in a scarf, star singers going from house to house, a stone bridge over a frozen pond with a dog running on the ice, Santa crossing the sky, snow falling in the wind"
        isInteractive
      />
    )
  })

  // The scene, hung in the band above the prompt: garland, far mountains,
  // the moon, snow, Santa on his round, the hut he delivers to, a snowman,
  // two children at a snowball fight, star singers, street lamps, the trees,
  // snow on the ground, and a frozen pond with a bridge in front, as many of
  // them as the rows allow.
  on('ui.render', { component: 'AbovePrompt' }, async ($, e, next) => {
    if (e.surface !== 'terminal' || !(await read($, isOn)) || e.props.hasSurvey || e.props.maxRows < 1) {
      return next(e)
    }

    const { Box, Text } = $.ui.resolve(e)
    const offset = await read($, phase)
    const at = await read($, tick)
    const full = await read($, percent)
    // The scene's step, so all but Santa, the snowball and the walkers keep a 3 s pace.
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

    // Before a cell is drawn over, a wide glyph it cuts in half goes, so the
    // row keeps its width.
    const free = (row: Cell[], col: number) => {
      if (row[col]?.ch === '' && col > 0) {
        row[col - 1] = { ch: ' ', bg: row[col - 1]?.bg }
      }
      if (row[col + 1]?.ch === '') {
        row[col + 1] = { ch: ' ', bg: row[col + 1]?.bg }
      }
    }

    // A two-cell glyph, drawn only where both of its cells exist.
    const putWide = (row: Cell[], col: number, ch: string, look: Omit<Cell, 'ch'> = {}) => {
      if (col >= 0 && col + 1 < row.length) {
        free(row, col)
        free(row, col + 1)
        row[col] = { ch, ...look }
        row[col + 1] = { ch: '', ...look }
      }
    }

    // A one-cell glyph, drawn only inside the row.
    const put = (row: Cell[], col: number, cell: Cell) => {
      if (col >= 0 && col < row.length) {
        free(row, col)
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
    // Rows past the first five go to a bigger hut and tree first (the eaves
    // row), then to the far mountains, then to the pond.
    const extra = Math.max(0, rows - 5)
    const isBig = extra >= 1
    const hasPond = extra >= 3 && columns >= 40
    // The pond lies right under the snow, so deep drifts and the pond never show together.
    const hasDeep = !hasPond && extra >= 2 && depths.some(d => d >= 4)
    const hasRidge = extra - [isBig, hasDeep, hasPond].filter(Boolean).length >= 1

    // Where everything stands. The hut sits a little right of centre, with
    // the lane for the star singers on its right; the snowman just left of
    // it; the decorated tree left of the snowman; the children further left.
    const hutCells = isBig ? BIG_HUT_CELLS : HUT_CELLS
    const decoCells = isBig ? BIG_DECO_CELLS : DECO_CELLS
    const manCells = isBig ? BIG_SNOWMAN_CELLS : 2
    // Empty cells between the tree, the snowman and the hut.
    const gap = isBig ? 1 : 2
    const hutX = Math.min(Math.floor(columns * 0.55), columns - hutCells - 10)
    // The chimney stands on the right of the roof.
    const chimney = hutX + (isBig ? 9 : 6)
    const chimneyCell: Cell = isBig ? { ch: '▓', color: CHIMNEY } : { ch: '▐', color: CHIMNEY }
    const snowmanX = hutX - gap - manCells
    const decoX = snowmanX - gap - decoCells
    const hasDeco = hasHut && decoX >= 1
    const starX = decoX + (isBig ? 3 : 2)
    const kidsX = [Math.max(3, Math.floor(columns * 0.1)), 0]
    kidsX[1] = (kidsX[0] as number) + KIDS_APART
    const hasKids = (kidsX[1] as number) + 5 < (hasDeco ? decoX : snowmanX) - 2

    // The star singers sing right of the hut's woodpile and, when there is
    // room for the neighbour's house at the right edge, first just left of it,
    // so they never stand in front of a door or a window.
    const singerX = hutX + hutCells + 1
    const neighbourX = columns - NEIGHBOUR_CELLS - 2
    const hasNeighbour = isBig && neighbourX >= singerX + 12
    const homeX = neighbourX - 6
    const hasSingers = hasSanta && singerX + 6 <= columns
    const singers = hasSingers ? singersAt(columns, singerX, hasNeighbour ? homeX : null, at) : { x: null, isSinging: false }

    // Street lamps: one in the lane right of the singers' stop, one between
    // the children and the tree, where there is room. The lane lamp stays
    // clear of where the singers stand.
    const lamps: number[] = []
    const laneLamp = singerX + 8

    if (laneLamp + 2 < (hasNeighbour ? homeX : columns)) {
      lamps.push(laneLamp)
    }
    if (hasKids && (kidsX[1] as number) + 5 < (hasDeco ? decoX : snowmanX) - 3) {
      lamps.push((kidsX[1] as number) + 5)
    }

    // The moon, high over the lane right of the chimney smoke.
    const moonX = Math.max(chimney + 9, Math.floor(columns * 0.85))
    const hasMoon = hasSanta && moonX + 2 < columns

    // The small tree's baubles take the next light colour each step.
    const bauble = (n: number) => BULBS[(step + n) % BULBS.length]
    // The big tree's baubles each blink on their own beat.
    const twinkle = (n: number): Cell => {
      const isLit = (Math.floor(step / (1 + (n % 3))) + n) % 3 !== 0

      return { ch: '•', color: BULBS[n % BULBS.length], bg: PINE, bold: isLit, dim: !isLit }
    }

    // The row a figure lands in, by how high it is. With the eaves row, the
    // high and middle rows move down one.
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
    // Each gift drops into the chimney, then a sparkle as it goes down.
    const giftAt = (n: number): 'chimney' | 'sparkle' | null => {
      const since = sinceGift(n)

      if (!hasSanta || santa.sinceLanding < 0 || since < 0) {
        return null
      }

      return since < 3 ? 'chimney' : since < 6 ? 'sparkle' : null
    }
    const gifts = Array.from({ length: GIFTS }, (_, n) => n)
    // The fire puffs out a burst of smoke as each gift lands in the hearth.
    const isBurst = hasSanta && isLanded && gifts.some(n => sinceGift(n) >= 3 && sinceGift(n) < 8)
    const smoke = smokeAt(step, hasRidge ? 2 : 1)

    const fight = hasKids ? fightAt(kidsX[0] as number, kidsX[1] as number, at) : null
    const putMark = (row: Cell[], key: string) => {
      const mark = fight?.mark ?? null

      if (mark !== null && rowKey(mark.row) === key) {
        put(row, mark.col, { ch: mark.ch, color: mark.color, dim: mark.dim, bold: mark.bold })
      }
    }

    // The wind: a flake drifts a cell right for each row it falls; in a gust
    // two, and each layer is pushed further the nearer it is.
    const { gust, push } = windAt(at)
    const slant = gust > 0 ? 2 : 1

    // Snow falling past the blank cells of a row, near flakes in front of mid
    // and far ones; `isThin` keeps half of it, so the tree row does not crowd
    // the children, the trees and the hut. A flake that falls on the big
    // tree's bare branches settles there.
    const flurry = (row: Cell[], n: number, isThin = false) => {
      const far = snowRow(columns, n, step, cycle, FAR_FLAKES, 0, slant, 0)
      const mid = snowRow(columns, n, Math.floor(at / 2), cycle * MID_SPARSE, MID_FLAKES, 3, slant, push)
      const near = snowRow(columns, n, at, cycle * NEAR_SPARSE, NEAR_FLAKES, 7, slant, push * 2)

      for (let x = 0; x < columns; x += 1) {
        const cell = row[x] as Cell
        const isFlake = near[x] !== ' ' || mid[x] !== ' ' || far[x] !== ' '

        if (cell.catches === true) {
          if (isFlake) {
            row[x] = { ch: near[x] !== ' ' ? '*' : '˙', color: SNOW, bg: cell.bg, bold: true }
          }
          continue
        }
        if (cell !== BLANK || (isThin && hash(x * 7 + 5) % 2 !== 0)) {
          continue
        }
        if (near[x] !== ' ') {
          row[x] = { ch: near[x] as string, color: SNOW, bold: true }
        } else if (mid[x] !== ' ') {
          row[x] = { ch: mid[x] as string, color: SNOW }
        } else if (far[x] !== ' ') {
          row[x] = { ch: far[x] as string, color: ICE, dim: true }
        }
      }
    }
    const blankRow = (): Cell[] => Array.from({ length: columns }, () => BLANK)

    // The treeline, with clearings for the children, the snowman, the hut,
    // the lamps, the singers' stops and the neighbour's house.
    const clearings: (readonly [number, number])[] = [[(hasDeco ? decoX : snowmanX) - 2, hutX + hutCells + (hasSingers ? 7 : 1)]]

    if (hasKids) {
      clearings.push([(kidsX[0] as number) - 3, (kidsX[1] as number) + 4])
    }
    for (const x of lamps) {
      clearings.push([x - 2, x + 1])
    }
    if (hasNeighbour) {
      clearings.push([homeX - 1, neighbourX + NEIGHBOUR_CELLS])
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

    // The sky: the full moon, snow, the chimney smoking, and Santa on his round.
    if (hasSanta) {
      const sky = blankRow()

      // The full moon in its soft halo.
      if (hasMoon) {
        put(sky, moonX - 1, { ch: ' ', bg: HALO })
        putWide(sky, moonX, FULL_MOON, { bg: HALO })
        put(sky, moonX + 2, { ch: ' ', bg: HALO })
      }

      // Snow lying along the hut's roof, left of the chimney; the smoke is
      // right of it. It gathers in lumps and slides off again, a cell at a time.
      for (let i = isBig ? 2 : 1; i < chimney - hutX; i += 1) {
        const isLump = (step + (hash(i * 11 + 4) % 24)) % 24 >= 12

        sky[hutX + i] = { ch: isLump ? '▂' : '▁', color: SNOW }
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
      // brighter every other step, and now and then sends out a sparkle.
      if (hasDeco) {
        sky[starX] = { ch: '★', color: GOLD, bold: true }
        if (isBig) {
          const glow: Cell = step % 4 === 0 ? { ch: '✦', color: GOLD, dim: true } : { ch: '·', color: GOLD, bold: step % 2 === 0, dim: step % 2 !== 0 }

          put(sky, starX - 1, glow)
          put(sky, starX + 1, glow)
        }
      }

      // A gift going down the chimney covers it; the sparkle sits beside it.
      gifts.forEach(n => {
        const where = giftAt(n)

        if (where === 'chimney') {
          putWide(sky, chimney, GIFT)
        } else if (where === 'sparkle') {
          put(sky, chimney, chimneyCell)
          putWide(sky, chimney + 1, SPARKLE)
        }
      })
      putMark(sky, 'sky')
      flurry(sky, 0)

      // In a gust, a few streaks of wind across the sky.
      if (gust > 0) {
        for (let x = 0; x < columns; x += 1) {
          if (sky[x] === BLANK && hash(x * 13 + Math.floor(at / 2) * 7) % 17 === 0) {
            sky[x] = { ch: '~', color: ICE, dim: true }
          }
        }
      }

      if (santa.x !== null) {
        const x = santa.x

        // A twinkling trail behind the sack while he flies.
        if (!isLanded) {
          const isEven = at % 2 === 0

          put(sky, x + SANTA_CELLS, { ch: isEven ? '✦' : '✧', color: GOLD, bold: true })
          put(sky, x + SANTA_CELLS + 2, { ch: isEven ? '✧' : '✦', color: GOLD, dim: true })
          put(sky, x + SANTA_CELLS + 4, { ch: '⋆', color: GOLD, dim: true })
        }
        // Drawn last but for his greeting, so he flies in front of the snow
        // and the moon. An emoji is two UTF-16 units and two cells.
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
              put(sky, hoX + i, { ch, color: GOLD, bold: true })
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

    // The star singers' star and song, in the row above them: the star held
    // up in front of the first singer, the notes over the others while they
    // sing. Only on empty cells, so they never cover a roof.
    const putSingersAbove = (row: Cell[]) => {
      const putFree = (col: number, cell: Cell) => {
        if (row[col] === BLANK) {
          put(row, col, cell)
        }
      }

      if (singers.x === null) {
        return
      }
      putFree(singers.x, { ch: '★', color: GOLD, bold: true })
      if (singers.isSinging) {
        putFree(singers.x + 3, { ch: NOTES[at % 2] as string, color: SNOW, bold: true })
        putFree(singers.x + 5, { ch: NOTES[(at + 1) % 2] as string, color: GOLD })
      }
    }

    // The roof row: more snow, the hut's roof, the top of the decorated tree,
    // snow on the near trees, the snowball high in its throw, and the singers'
    // star when there is no eaves row.
    if (hasHut) {
      const roof = blankRow()

      if (isBig) {
        // The upper roof, with snow lying on it and a lit window in the gable.
        roof[hutX + 1] = { ch: '◢', color: ROOF }
        for (let i = 2; i < hutCells - 2; i += 1) {
          roof[hutX + i] = { ch: '▀', color: SNOW, bg: ROOF }
        }
        roof[hutX + 6] = { ch: '▪', color: WINDOW, bg: ROOF, bold: true }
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

      // The decorated tree's top tier, with one bauble; on the big tree its
      // edges carry snow.
      if (hasDeco) {
        putAll(roof, decoX + (isBig ? 2 : 1), [
          { ch: '▟', color: isBig ? SNOW : PINE },
          isBig ? twinkle(0) : { ch: '•', color: bauble(0), bg: PINE, bold: true },
          { ch: '▙', color: isBig ? SNOW : PINE },
        ])
      }

      if (!isBig) {
        putTreeSnow(roof)
        putSingersAbove(roof)
      }

      putMark(roof, 'roof')
      flurry(roof, 1)

      scene.push(draw('roof', roof))
    }

    // The eaves row, from six rows on: the hut's lower roof with its lights,
    // the tree's middle tier, the snowman's head with his hat and carrot, the
    // neighbour's roof, the singers' star, snow on the near trees, and the
    // snowball at its middle height.
    if (isBig) {
      const eaves = blankRow()

      putEaves(eaves, hutX, hutCells)

      if (hasDeco) {
        putAll(eaves, decoX + 1, [{ ch: '▟', color: SNOW }, twinkle(1), TINSEL, BRANCH, { ch: '▙', color: SNOW }])
      }

      // The snowman's head: a black hat over a white face, and a carrot nose.
      putAll(eaves, snowmanX + 1, [
        { ch: '▀', color: HAT, bg: SNOW },
        { ch: '▸', color: CARROT, bold: true },
      ])

      if (hasNeighbour) {
        putAll(eaves, neighbourX, [
          { ch: '◢', color: NEIGHBOUR_ROOF },
          ...Array.from({ length: NEIGHBOUR_CELLS - 2 }, (): Cell => ({ ch: '▀', color: SNOW, bg: NEIGHBOUR_ROOF })),
          { ch: '◣', color: NEIGHBOUR_ROOF },
        ])
      }

      putTreeSnow(eaves)
      putSingersAbove(eaves)
      putMark(eaves, 'eaves')
      flurry(eaves, 2)

      scene.push(draw('eaves', eaves))
    }

    // The treeline, with the children, the snowman, the hut's walls, the
    // lamps, the neighbour's house and the star singers in clearings of it.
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

      // Street lamps, each in its own pool of warm light.
      if (hasHut) {
        for (const x of lamps) {
          putAll(trees, x - 1, [
            { ch: ' ', bg: GLOW },
            { ch: '¡', color: WINDOW, bg: GLOW, bold: true },
            { ch: ' ', bg: GLOW },
          ])
        }
      }

      if (isBig) {
        // The snowman's body: a snow ball with a red scarf on top, and stick
        // arms. Now and then he waves his right arm.
        const isWaving = step % 6 === 0

        putAll(trees, snowmanX, [
          { ch: '╲', color: STICK },
          { ch: '▔', color: SCARF, bg: SNOW },
          { ch: isWaving ? '─' : '╱', color: STICK },
        ])
      } else {
        putWide(trees, snowmanX, SNOWMAN)
      }

      // The decorated tree's lowest tier: a red bauble, the gold tinsel winding
      // down from the tier above, lights, and a bare branch the snow settles on.
      if (hasDeco) {
        putAll(
          trees,
          decoX,
          isBig
            ? [{ ch: '▟', color: SNOW }, { ch: '◆', color: BAUBLE, bg: PINE, bold: true }, TINSEL, twinkle(2), BRANCH, twinkle(3), { ch: '▙', color: SNOW }]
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
        // The lantern by the door flickers.
        const lantern: Cell = { ch: '¡', color: at % 3 === 0 ? (FIRE[0] as string) : WINDOW, bg: WALL, bold: at % 3 !== 1 }

        // An icicle under the roof's left edge, and firewood stacked under its right.
        trees[hutX] = { ch: '╵', color: ICE }
        // Two framed warm windows, a lantern by the door, and the door with
        // its wreath; the hearth window's fire flickers each step.
        putAll(trees, hutX + 1, [
          { ch: ' ', bg: WALL },
          { ch: '▐', color: WINDOW, bg: WALL },
          { ch: '┼', color: FRAME, bg: WINDOW },
          { ch: '▌', color: WINDOW, bg: WALL },
          lantern,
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

      // The neighbour's house: two lit windows and a door.
      if (hasNeighbour) {
        putAll(trees, neighbourX + 1, [
          { ch: '■', color: WINDOW, bg: WALL },
          { ch: ' ', bg: WALL },
          { ch: '▮', color: DOOR, bg: WALL },
          { ch: ' ', bg: WALL },
          { ch: '■', color: WINDOW, bg: WALL },
        ])
      }

      // The star singers, in front of whatever they pass.
      if (singers.x !== null) {
        for (let n = 0; n < 3; n += 1) {
          putWide(trees, singers.x + n * 2, KING)
        }
      }

      flurry(trees, isBig ? 3 : 2, true)

      scene.push(draw('trees', trees))
    }

    // Snow lying under the trees. Its top is flush with the top of the cell,
    // so it always meets the trees; it deepens downward, into a second row
    // once the window is filling up. Above the pond it lies as one flat bank,
    // so it meets the ice with no gap. The moonlight catches it now and then,
    // more often right under the moon.
    if (hasGround) {
      const ground = depths.map((depth, x): Cell => {
        const d = hasPond ? 6 : depth
        const odds = hasMoon && Math.abs(x - moonX) <= 6 ? 11 : 47

        if (hash(x * 29 + step * 7919) % odds === 0) {
          return d >= 3 ? { ch: '✧', color: GOLD, bg: SNOW, bold: true } : { ch: '✧', color: SNOW, bold: true }
        }

        // Thin snow is one flat line; only the deep row shows the drifts.
        return { ch: d <= 2 ? '▀' : '█', color: SNOW }
      })
      // Warm light lying on the snow; a glint keeps its own colour, so it
      // does not vanish in the light.
      const light = (x: number) => {
        const cell = ground[x]

        if (cell !== undefined && cell.ch !== '✧') {
          ground[x] = { ...cell, color: LIT_SNOW }
        }
      }

      if (hasHut) {
        for (const x of lamps) {
          for (let k = -2; k <= 2; k += 1) {
            light(x + k)
          }
        }
      }

      if (isBig) {
        // Light from the windows, and the path trodden from the door.
        for (const k of [2, 3, 4, 9, 10, 11]) {
          light(hutX + k)
        }
        for (const k of [6, 7]) {
          const d = hasPond ? 6 : (depths[hutX + k] ?? 1)

          ground[hutX + k] = d >= 3 ? { ch: '▒', color: PATH, bg: SNOW } : { ch: '▀', color: PATH }
        }
        // A flickering lantern each side of the path.
        for (const k of [5, 8]) {
          const d = hasPond ? 6 : (depths[hutX + k] ?? 1)
          const flame = FIRE[(at + k) % FIRE.length] as string

          ground[hutX + k] = { ch: '¡', color: flame, bg: d >= 3 ? SNOW : undefined, bold: (at + k) % 4 !== 0 }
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
    // end, the moon shining on the ice, a fence on the far bank, a child
    // pulling a sled across the ice, and now and then the dog dashing over it.
    if (hasPond) {
      const pond: Cell[] = Array.from({ length: columns }, () => BANK)
      const left = 3
      const right = columns - 9

      // Bare ice with a crack in about one cell in six; now and then a crack
      // catches the light and sparkles for a step.
      for (let x = left; x <= right; x += 1) {
        const crack = hash(x * 5 + 1)

        pond[x] =
          crack % 6 !== 0
            ? { ch: ' ', bg: POND }
            : hash(x * 7 + step) % 9 === 0
              ? { ch: '✧', color: CRACK, bg: POND, bold: true }
              : { ch: CRACKS[(crack >>> 4) % CRACKS.length] as string, color: CRACK, bg: POND }
      }

      // Snow drifted onto the ice at both shores.
      putAll(pond, left, [{ ch: '▌', color: SNOW, bg: POND }, { ch: '∙', color: SNOW, bg: POND }])
      putAll(pond, right - 1, [{ ch: '∙', color: SNOW, bg: POND }, { ch: '▐', color: SNOW, bg: POND }])

      // The moon's path on the ice, right under the moon.
      const shineX = Math.min(right - 3, hasMoon ? moonX - 1 : left + Math.floor((right - left) * 0.72))

      for (let i = 0; i < 4; i += 1) {
        pond[shineX + i] = { ch: (step + i) % 2 === 0 ? '─' : '╌', color: CRACK, bg: SHINE, bold: i === 1 || i === 2 }
      }
      Array.from('┼─┼─┼').forEach((ch, i) => {
        pond[columns - 7 + i] = { ch, color: WALL, bg: SNOW }
      })

      const bridgeX = left + Math.floor((right - left) * 0.18)
      const start = right - 6
      const end = bridgeX + 1
      const ice = { bg: POND }

      // The dog runs twice as fast, behind the child where they meet.
      const dogX = dogAt(left, right - 1, at)

      if (dogX !== null) {
        putWide(pond, dogX, DOG, ice)
      }

      // The child walks under the bridge, is out of sight for a while, then
      // comes back from the right.
      if (start > end) {
        const k = Math.floor(at / 2) % (start - end + 1 + 6)

        if (k <= start - end) {
          const x = start - k

          putWide(pond, x, WALKER, ice)
          putWide(pond, x + 2, SLED, ice)
        }
      }

      // The bridge and its lamps, drawn over the walkers.
      BRIDGE.forEach((ch, i) => {
        put(pond, bridgeX + i, { ch, color: STONE, bg: POND })
      })
      for (const lamp of [bridgeX - 2, bridgeX + BRIDGE.length + 1]) {
        putAll(pond, lamp - 1, [
          { ch: ' ', bg: LAMP_ICE },
          { ch: '¡', color: WALL, bg: LAMP_ICE, bold: true },
          { ch: ' ', bg: LAMP_ICE },
        ])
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
