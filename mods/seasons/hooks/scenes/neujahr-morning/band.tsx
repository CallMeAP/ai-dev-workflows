// New Year's morning: spent rocket sticks in the snow outside the window;
// inside, the Neujahrskonzert on TV, a cup of coffee and a sleepy cat.
import { fill, hash, put, putText, putWide } from '../cells'
import type { Band, BandRow, Cell } from '../types'

// Dawn sky, top to horizon: night navy, a little lighter and warmer low down.
const SKY = ['#1b2138', '#20283f', '#262f4a', '#2c3653', '#363b5a', '#433f62']
const STAR = '#fff4c2'
const SNOW = ['#e6eef5', '#d6dfe9']
const STICK = '#7a4a2a'
const TUBE = '#a33a3a'
const SMOKE = '#5e6280'
const FAR_PINE = '#1f5c3a'
const SUN = '#ffcf8a'
const ROSE = '#7a5a6a'
const FRAME = '#4a2c14'
const WALL = '#3a2a22'
const FLOOR = '#5a3a22'
const RUG = '#7a2e2e'
const TV = '#151515'
const HALL = '#6b4a1a'
const HALL_TOP = '#7d5a22'
const GOLD = '#e3b23c'
const LAMP = '#ffd36b'
const STEAM = '#c8d0dc'
const SLEEP = '#9fd8ef'
const BULBS = ['#d7263d', '#2e8b57', '#e3b23c', '#9fd8ef', '#c45ab3']

// Most rows the scene uses; more rows than this add nothing.
const MOST_ROWS = 8

export const band: Band = input => {
  const { columns, maxRows, tick, step, fill: full } = input

  if (columns < 24) {
    return null
  }

  const rows = Math.max(1, Math.min(maxRows, MOST_ROWS))
  const grid: Cell[][] = []
  const snowRows = rows >= 4 ? 2 : 1
  const skyRows = Math.max(0, rows - snowRows)
  const frameX = Math.floor(columns * 0.42)

  // Outside: the dawn sky over the snow.
  for (let r = 0; r < rows; r += 1) {
    const isSky = r < skyRows
    const bg = isSky ? (SKY[Math.max(0, SKY.length - skyRows + r)] as string) : (SNOW[r - skyRows] as string)

    grid.push(fill(columns, { ch: ' ', bg }))
  }
  drawOutside(grid, frameX, skyRows, tick)

  // Inside: the wall, the floor and what stands on it.
  for (let r = 0; r < rows; r += 1) {
    const row = grid[r] as Cell[]
    const bg = r === rows - 1 ? FLOOR : WALL

    for (let x = frameX; x < columns; x += 1) {
      row[x] = { ch: ' ', bg }
    }
    // The window frame.
    row[frameX] = { ch: '▐', color: '#6a4426', bg: FRAME }
  }
  drawInside(grid, frameX + 1, columns, rows, tick, step, full)

  return grid.map((cells, r): BandRow => ({ key: `morning${r}`, cells }))
}

// The window: a few last stars, far pines and a low sun at the horizon,
// the morning haze of last night's fireworks, rocket sticks in the snow.
const drawOutside = (grid: Cell[][], end: number, skyRows: number, tick: number): void => {
  const sky = (r: number) => (grid[r]?.[0]?.bg ?? SKY[0]) as string

  for (let r = 0; r < skyRows; r += 1) {
    const row = grid[r] as Cell[]
    const bg = sky(r)
    const isHorizon = r === skyRows - 1
    const sunX = Math.max(1, Math.floor(end * 0.7))

    for (let x = 0; x < end; x += 1) {
      const h = hash(r * 977 + x * 31 + 5)

      if (isHorizon) {
        if (h % 11 === 0 && x + 1 < end) {
          // A pine needs two cells; none at the frame.
          row[x] = { ch: '◢', color: FAR_PINE, bg }
          row[x + 1] = { ch: '◣', color: FAR_PINE, bg }
          x += 1
        } else if (Math.abs(x - sunX) <= 3) {
          // Rose morning haze around the sun.
          row[x] = { ch: '░', color: ROSE, bg }
        } else if (h % 7 === 0) {
          row[x] = { ch: '░', color: SMOKE, bg, dim: true }
        }
      } else if (r < skyRows - 2 || skyRows <= 2) {
        if (h % 29 === 0) {
          // The last stars fade one by one.
          row[x] = { ch: '⋆', color: STAR, bg, dim: (h + Math.floor(tick / 4)) % 4 !== 0 }
        }
      } else if (h % 9 === 0) {
        row[x] = { ch: '~', color: SMOKE, bg, dim: true }
      }
    }
    if (isHorizon) {
      // The sun goes on the first free cell, never on half a pine.
      let x = sunX

      while (x < end && row[x]?.ch !== ' ' && row[x]?.ch !== '░') {
        x += 1
      }
      if (x < end) {
        row[x] = { ch: '◓', color: SUN, bg, bold: true }
      }
    }
  }

  // Now and then a late rocket somebody kept for the morning.
  if (skyRows >= 2 && tick % 40 < 3) {
    const x = 2 + (hash(Math.floor(tick / 40)) % Math.max(1, end - 4))
    const row = grid[0] as Cell[]

    row[x] = { ch: tick % 40 === 1 ? '✶' : '·', color: BULBS[Math.floor(tick / 40) % BULBS.length], bg: sky(0) }
  }

  // Rocket sticks stuck in the snow, some with the burnt tube still on.
  const snowTop = skyRows
  const snow = grid[snowTop] as Cell[]
  const snowBg = snow[0]?.bg as string

  for (let x = 1; x < end - 1; x += 1) {
    const h = hash(x * 131 + 17)

    if (h % 6 === 0) {
      const lean = ['╱', '│', '╲', '│'][(h >>> 8) % 4] as string

      snow[x] = { ch: lean, color: STICK, bg: snowBg }
      const above = grid[snowTop - 1]
      const free = above?.[x]?.ch === ' ' || above?.[x]?.ch === '░'

      // A small burnt tube on top, only where the sky behind is empty.
      if (lean === '│' && above !== undefined && free && (h >>> 12) % 2 === 0) {
        above[x] = { ch: '╻', color: (h >>> 14) % 3 === 0 ? GOLD : TUBE, bg: above[x]?.bg }
      }
      x += 1
    } else if (h % 5 === 0) {
      // Bits of paper from last night.
      snow[x] = { ch: '·', color: BULBS[(h >>> 9) % BULBS.length], bg: snowBg }
    }
  }

  // Deeper snow: footprints to the door.
  const deep = grid[snowTop + 1]

  if (deep !== undefined) {
    const bg = deep[0]?.bg as string

    for (let x = 2; x < end - 1; x += 4) {
      deep[x] = { ch: '‿', color: '#aab4c0', bg }
    }
  }
}

// The room: streamers, the TV with the concert, the cat on the rug,
// coffee on the floor and the lucky charms for the new year.
const drawInside = (grid: Cell[][], start: number, columns: number, rows: number, tick: number, step: number, full: number): void => {
  const width = columns - start
  const floor = grid[rows - 1] as Cell[]
  const tvWidth = Math.max(8, Math.min(24, Math.round(width * 0.4)))
  const tvX = start + 1
  const tvHeight = rows >= 7 ? 3 : rows >= 4 ? 2 : 1
  // The screen's last row, then the TV's bottom edge below it.
  // A one-row band has no room for the TV: only the floor shows.
  const screenEnd = rows >= 3 ? rows - 3 : rows - 2
  const screenTop = screenEnd - tvHeight + 1

  // Paper streamers left from the party.
  if (rows >= 5) {
    const top = grid[0] as Cell[]

    for (let x = start; x < columns; x += 1) {
      top[x] = { ch: x % 2 === 0 ? '⌒' : '‿', color: BULBS[(x >> 1) % BULBS.length], bg: WALL }
    }
  }

  // The label over the TV.
  const label = 'Neujahrskonzert'

  if (screenTop >= 2 && label.length <= width - 2) {
    putText(grid[screenTop - 1] as Cell[], tvX, label, { color: GOLD, bg: WALL })
  }

  // The TV: a golden concert hall with the orchestra, the conductor and the notes.
  const screenWidth = tvWidth - 2

  for (let r = Math.max(0, screenTop); r <= screenEnd; r += 1) {
    const row = grid[r] as Cell[]
    const level = screenEnd - r
    const bg = level === 2 ? HALL_TOP : HALL

    row[tvX] = { ch: ' ', bg: TV }
    row[tvX + tvWidth - 1] = { ch: ' ', bg: TV }
    for (let i = 0; i < screenWidth; i += 1) {
      const x = tvX + 1 + i
      const h = hash(i * 53 + level)
      let cell: Cell = { ch: ' ', bg }

      if (level === 0) {
        cell = { ch: '•', color: h % 3 === 0 ? '#2a1a0a' : '#3d2810', bg }
      } else if (level === 2) {
        if (h % 4 === 0) {
          cell = { ch: '∗', color: h % 3 === 0 ? '#e88aa8' : LAMP, bg }
        }
      }
      row[x] = cell
    }

    // The notes drift across the screen; one slips into the orchestra row on a small TV.
    if (level === 1 || tvHeight === 1) {
      for (let n = 0; n < Math.max(1, Math.floor(screenWidth / 6)); n += 1) {
        const i = (n * 7 + step) % screenWidth

        row[tvX + 1 + i] = { ch: n % 2 === 0 ? '♪' : '♫', color: STAR, bg }
      }
    }
    // The conductor in the middle, his baton in time.
    if (level === 0) {
      const mid = tvX + 1 + Math.floor(screenWidth / 2)

      row[mid] = { ch: '¡', color: '#f0e0c0', bg, bold: true }
      row[mid + 1] = { ch: tick % 2 === 0 ? '╱' : '╲', color: '#f0e0c0', bg }
    }
  }

  // The TV's bottom edge with its little light.
  if (rows >= 3) {
    const edge = grid[rows - 2] as Cell[]

    for (let x = tvX; x < tvX + tvWidth; x += 1) {
      edge[x] = { ch: '▀', color: TV, bg: WALL }
    }
    edge[tvX + tvWidth - 2] = { ch: '•', color: '#d7263d', bg: TV }
  }

  // The rug in front of the TV, the cat asleep on it.
  for (let x = tvX; x < Math.min(columns, tvX + tvWidth); x += 1) {
    floor[x] = { ch: x % 3 === 0 ? '░' : ' ', color: '#8a3a3a', bg: RUG }
  }
  const catX = tvX + 1

  putWide(floor, catX, '🐈', { bg: RUG })
  // The cat sleeps deeper the fuller the context.
  const zs = 'zzZ'.slice(0, 1 + Math.min(2, Math.floor(full / 34)))

  putText(floor, catX + 2, zs, { color: SLEEP, bg: RUG, dim: true })

  // Coffee on the floor beside the rug; it steams until the context is nearly full.
  // The steam and the notes move at the slow step pace; only the baton beats on tick.
  const cupX = tvX + tvWidth + 1

  if (cupX + 1 < columns) {
    putWide(floor, cupX, '☕', { bg: FLOOR })
    if (full < 80) {
      const curl = full < 50 ? ['~', '∘', '˙'] : ['˙', ' ', ' ']
      const near = grid[rows - 2]

      if (near !== undefined && rows >= 2) {
        put(near, cupX + (step % 2), { ch: curl[step % 3] as string, color: STEAM, bg: near[cupX]?.bg ?? WALL, dim: true })
      }
      const far = rows >= 4 ? grid[rows - 3] : undefined

      if (far !== undefined && full < 50) {
        put(far, cupX + ((step + 1) % 2), { ch: curl[(step + 1) % 3] as string, color: STEAM, bg: far[cupX]?.bg ?? WALL, dim: true })
      }
    }
  }

  // A clover and a marzipan pig for luck, when there is room.
  const luckX = columns - 5

  if (luckX > cupX + 3) {
    putWide(floor, luckX, '🍀', { bg: FLOOR })
    putWide(floor, luckX + 2, '🐷', { bg: FLOOR })
  }

  // The wall calendar shows the new day.
  const calX = tvX + tvWidth + 4
  const calRow = grid[screenTop]

  if (rows >= 4 && calRow !== undefined && calX + 6 < columns) {
    putText(calRow, calX, ' 1 JAN ', { color: '#a33a3a', bg: '#e6eef5', bold: true })
  }
}
