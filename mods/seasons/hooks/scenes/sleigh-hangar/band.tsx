// Sleigh hangar: elves repair the sleigh, the reindeer eat, and now and then
// a countdown runs and the sleigh rolls out through the open door.
import { fill, hash, put, putText, putWide } from '../cells'
import type { Band, BandInput, BandRow, Cell, LocalTime } from '../types'

const SKY = ['#1b2138', '#20283f', '#262f4a', '#29324e', '#2c3653', '#303a58']
const STAR = '#fff4c2'
const GOLD = '#e3b23c'
const SNOW = '#e6eef5'
const BULBS = ['#d7263d', '#2e8b57', '#e3b23c', '#9fd8ef', '#c45ab3']
const FIRE = ['#ff8c1a', '#ff5a1f', '#ffb347']
const ROOF = '#24170d'
const BEAM = '#5a3a1c'
const WALL = '#3a2616'
const PLANK = '#2a1a0e'
const FLOOR = '#2e2016'
const GLOW = '#3f2c1b'
const FRAME = '#4a2c14'
const BOARD = '#1f3a2c'
const HAY = '#c9a13a'

// Work, then 3-2-1, then the roll-out, then a short empty hangar.
const WORK = 160
const COUNT = 12
const EMPTY = 16

type Role = 'roof' | 'wall' | 'loft' | 'bells' | 'floor'

// Rows from top to bottom for each height; more rows, more detail.
const ROLES: Record<number, Role[]> = {
  1: ['floor'],
  2: ['wall', 'floor'],
  3: ['roof', 'wall', 'floor'],
  4: ['roof', 'wall', 'bells', 'floor'],
  5: ['roof', 'wall', 'loft', 'bells', 'floor'],
}

// Where things stand, worked out from the width.
const layoutOf = (columns: number) => {
  const doorW = Math.max(7, Math.min(40, Math.round(columns * 0.22)))
  const door = columns - doorW
  const compact = door < 44
  const hayMax = compact ? 1 : 3
  const deerX = 1 + hayMax * 2 + 1
  const deer = compact ? 1 : 2
  const bucketX = deerX + deer * 2 + 1
  const stallEnd = compact ? deerX + deer * 2 : bucketX + 2
  const sleigh = Math.min(door - 9, Math.max(stallEnd + (compact ? 2 : 8), Math.floor(door * 0.55)))
  // The walking elf goes between the stall and the sleigh.
  const walkFrom = stallEnd + 1
  const walkSpan = compact ? 0 : sleigh - 4 - walkFrom

  return { door, compact, hayMax, deerX, deer, bucketX, sleigh, walkFrom, walkSpan }
}

// After Christmas Eve the sleigh is back home.
const back = (local: LocalTime | null): boolean => local !== null && local.month === 12 && local.day > 24

// Days until Christmas Eve, shown on the board in December.
const daysLeft = (local: LocalTime | null): number | null =>
  local !== null && local.month === 12 && local.day <= 24 ? 24 - local.day : null

// Which part of the launch cycle we are in, and the ticks into it.
export const launchAt = (tick: number, columns: number): { part: 'work' | 'count' | 'roll' | 'gone'; t: number } => {
  const { sleigh } = layoutOf(columns)
  // The sleigh moves 2 cells a tick and is drawn while x + 1 < columns.
  const roll = Math.floor((columns - 2 - sleigh) / 2) + 1
  const t = tick % (WORK + COUNT + roll + EMPTY)

  if (t < WORK) return { part: 'work', t }
  if (t < WORK + COUNT) return { part: 'count', t: t - WORK }
  if (t < WORK + COUNT + roll) return { part: 'roll', t: t - WORK - COUNT }

  return { part: 'gone', t: t - WORK - COUNT - roll }
}

// What the chalkboard says, in at most `room` cells.
const boardText = (input: BandInput, part: ReturnType<typeof launchAt>['part'], t: number, hay: number, room: number): { text: string; color: string } => {
  if (part === 'count') return { text: `START IN ${3 - Math.floor(t / 4)}`, color: '#ff6b6b' }
  if (part === 'roll') return { text: 'LOS LOS LOS', color: GOLD }
  if (part === 'gone') return { text: 'GUTEN FLUG', color: GOLD }
  if (hay === 0) return { text: 'MEHR HEU!', color: '#ffb347' }
  const left = daysLeft(input.local)
  const head = back(input.local) ? 'DAHEIM' : left === null ? 'STARTCHECK' : left === 0 ? 'HEUTE NACHT' : `T-${left} TAGE`
  const items = ['Kufen ok', 'Glocken ok', 'Heu ok', 'Karotten ok', 'Wasser ok', 'Karte ok']
  const full = `${head} · ${items[input.step % items.length]}`

  // Drop the item rather than cut it.
  return { text: full.length <= room ? full : head, color: SNOW }
}

// The row back to front; a wide glyph keeps its '' cell after it.
const mirror = (cells: Cell[]): Cell[] => {
  const out = [...cells].reverse()
  for (let i = 0; i < out.length - 1; i += 1) {
    if (out[i]?.ch === '') {
      const glyph = out[i + 1] as Cell
      out[i + 1] = out[i] as Cell
      out[i] = glyph
      i += 1
    }
  }

  return out
}

export const band: Band = input => {
  const { columns, maxRows, tick, step, phase } = input

  if (columns < 24) {
    return null
  }

  const L = layoutOf(columns)
  const roles = ROLES[Math.min(maxRows, 5)] as Role[]
  const skyRows = roles.length - 1
  const { part, t } = launchAt(tick, columns)
  const hay = Math.max(0, L.hayMax - Math.floor((input.fill * (L.hayMax + 1)) / 101))
  const santa = input.local !== null && input.local.month === 12 && input.local.day === 24 && input.local.hour >= 18

  return roles.map((role, r): BandRow => {
    const isFloor = role === 'floor'
    const inside = isFloor ? FLOOR : role === 'roof' ? ROOF : WALL
    const sky = SKY[skyRows <= 1 ? 3 : Math.round((r * 5) / (skyRows - 1))] as string
    const cells: Cell[] = fill(columns, { ch: ' ', bg: inside })

    // Inside: planks, beams, lamp light on the floor.
    for (let x = 0; x < L.door; x += 1) {
      if (role === 'wall' || role === 'loft' || role === 'bells') {
        if (x % 8 === 0) cells[x] = { ch: '│', color: PLANK, bg: WALL }
      } else if (role === 'roof') {
        cells[x] = x % 4 === 2 ? { ch: '•', color: BULBS[(Math.floor(x / 4) + phase) % 5], bg: ROOF } : { ch: '─', color: BEAM, bg: ROOF }
      } else if (Math.abs(x - L.sleigh - 3) <= 6) {
        cells[x] = { ch: ' ', bg: GLOW }
      }
    }

    // The open door (drawn on the left after mirroring): night sky with slow snow, and a lit runway on the floor.
    cells[L.door] = { ch: '█', color: FRAME, bg: FRAME }
    for (let x = L.door + 1; x < columns; x += 1) {
      if (isFloor) {
        const lit = (x + tick) % 6 === 0
        cells[x] = x % 3 === 0 ? { ch: '•', color: lit ? GOLD : (x % 2 ? '#d7263d' : '#2e8b57'), bg: SNOW, bold: lit } : { ch: ' ', bg: SNOW }
      } else {
        const h = hash(x * 31 + (r - step) * 977)
        cells[x] = h % 11 === 0 ? { ch: h % 3 ? '·' : '❅', color: SNOW, bg: sky, dim: h % 2 === 0 }
          : hash(x * 7 + r * 131) % 17 === 0 ? { ch: '⋆', color: STAR, bg: sky, dim: (x + step) % 4 !== 0 }
          : { ch: ' ', bg: sky }
      }
    }

    const texts: { x: number; text: string; look: Omit<Cell, 'ch'> }[] = []
    const at = (x: number) => cells[x]?.bg ?? inside
    const wide = (x: number, ch: string) => putWide(cells, x, ch, { bg: at(x) })

    if (role === 'roof') {
      wide(L.sleigh + 2, '💡')
    }

    if (role === 'wall') {
      const board = boardText(input, part, t, hay, L.door - 5)
      const text = ` ${board.text} `.slice(0, Math.max(0, L.door - 3))
      texts.push({ x: 2, text, look: { color: board.color, bg: BOARD, bold: part !== 'work' } })
      // Tools hang on the wall when there is room.
      const rack = L.door - 7
      if (rack > text.length + 4) {
        wide(rack, '🔨')
        wide(rack + 3, '🪛')
      }
    }

    if (role === 'loft') {
      for (let x = 1; x < Math.min(L.bucketX, L.door); x += 1) {
        cells[x] = { ch: x % 3 === 0 ? '≈' : ' ', color: '#a5822a', bg: HAY }
      }
      const sign = ' HANGAR 1 '
      const sx = L.sleigh - 2
      if (sx > L.bucketX + 1 && sx + sign.length < L.door) {
        texts.push({ x: sx, text: sign, look: { color: GOLD, bg: FRAME, bold: true } })
      }
    }

    if (role === 'bells') {
      // Bells over the sleigh's place; they ring now and then.
      wide(L.sleigh + 1, '🔔')
      if (step % 3 === 0 && (L.compact || L.sleigh + 4 < L.door - 5)) put(cells, L.sleigh + 4, { ch: '♪', color: GOLD, bg: WALL })
      // A crate of carrots over the stall and presents on a shelf near the door.
      if (!L.compact) {
        putWide(cells, L.deerX, '🥕', { bg: FRAME })
        putWide(cells, L.deerX + 2, '🥕', { bg: FRAME })
        putWide(cells, L.door - 5, '🎁', { bg: BEAM })
        putWide(cells, L.door - 3, '🎁', { bg: BEAM })
      }
      if (part === 'work' && tick % 3 === 0) {
        put(cells, L.sleigh + 3, { ch: '·', color: FIRE[2], bg: WALL })
      }
    }

    if (isFloor) {
      for (let i = 0; i < hay; i += 1) wide(1 + i * 2, '🌾')
      if (!L.compact) wide(L.bucketX, '🪣')
      if (!L.compact) wide(L.door - 3, '🧰')

      if (part === 'work') {
        // The reindeer eat: a bit of hay at the front one's mouth comes and goes.
        for (let i = 0; i < L.deer; i += 1) wide(L.deerX + i * 2, '🦌')
        put(cells, L.deerX + L.deer * 2, { ch: step % 2 ? '·' : ',', color: HAY, bg: at(L.deerX + L.deer * 2), dim: step % 2 === 1 })
        // One elf carries carrots to the stall, the other mends a runner.
        if (L.walkSpan >= 4) {
          const k = Math.floor(tick / 2) % (L.walkSpan * 2)
          const back = k >= L.walkSpan
          const x = L.walkFrom + 1 + (back ? L.walkSpan * 2 - k : k)
          wide(x, '🧝')
          if (back) wide(x - 2, '🥕')
        }
        wide(L.sleigh, '🛷')
        const h = hash(tick * 13 + 5)
        const spark = ['✶', '∗', '·', ' '][h % 4] as string
        put(cells, L.sleigh + 2, { ch: spark, color: FIRE[h % 3], bg: GLOW, bold: spark === '✶' })
        wide(L.sleigh + 3, '🔧')
        wide(L.sleigh + 5, '🧝')
      } else {
        // The reindeer are hitched; the elves step back and watch.
        if (L.walkSpan >= 4) wide(L.walkFrom + 1, '🧝')
        wide(L.sleigh - 5, '🧝')
        if (part !== 'gone') {
          const x = L.sleigh + (part === 'roll' ? t * 2 : 0)
          wide(x, '🛷')
          if (santa) wide(x - 2, '🎅')
          wide(x + 3, '🦌')
          wide(x + 5, '🦌')
        }
      }
    }

    // The emoji face left, so the hangar is drawn mirrored: door on the left.
    const out = mirror(cells)
    texts.forEach(({ x, text, look }) => putText(out, columns - x - text.length, text, look))

    return { key: `hangar-${role}`, cells: out }
  })
}
