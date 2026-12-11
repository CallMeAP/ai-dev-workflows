import { fill, hash, put, putWide } from '../cells'
import type { Band, BandRow, Cell, LocalTime } from '../types'

// Golden forest walk: autumn trees in gold, orange and red over a path full of
// fallen leaves. Leaves drift down, a walker strolls along the path, a deer
// stands by the trees, mushrooms grow at their feet. More leaves pile up on
// the path as the context fills. At night: moon, stars and an owl.

export type Time = 'day' | 'evening' | 'night'

// Night 20:00-05:59, evening 17:00-19:59, else (and without a clock) day.
export const timeOf = (local: LocalTime | null): Time => {
  if (local === null) {
    return 'day'
  }
  if (local.hour >= 20 || local.hour < 6) {
    return 'night'
  }

  return local.hour >= 17 ? 'evening' : 'day'
}

// Share of path cells covered with leaves: a few at first, most when the context is full.
export const leafShare = (fillPct: number): number => 0.15 + (Math.max(0, Math.min(100, fillPct)) / 100) * 0.6

type Look = {
  sky: readonly string[]
  crowns: readonly string[]
  // Shade under the canopy, between the trunks.
  under: string
  far: string
  trunk: string
  floor: string
  path: string
  moss: string
}

const LOOKS: Record<Time, Look> = {
  day: {
    sky: ['#1f2a48', '#243152', '#29375a', '#2e3d61', '#334367', '#38496d'],
    crowns: ['#e3b23c', '#f0c419', '#e07a22', '#c8452c', '#a8322a'],
    under: '#4a3a22',
    far: '#7e5a2c',
    trunk: '#3a2212',
    floor: '#4e3620',
    path: '#8a6a44',
    moss: '#5a6a2e',
  },
  evening: {
    sky: ['#1f2442', '#28294a', '#332e50', '#3e3352', '#4a3852', '#553d50'],
    crowns: ['#c99a32', '#d6a82c', '#c4661c', '#a83a26', '#8c2c24'],
    under: '#3e2e1c',
    far: '#6a4a2a',
    trunk: '#2e1a0e',
    floor: '#3e2a18',
    path: '#6e5438',
    moss: '#4a5426',
  },
  night: {
    sky: ['#1b2138', '#20283f', '#262f4a', '#29324e', '#2c3653', '#303a58'],
    crowns: ['#6a5424', '#74602a', '#6a4220', '#5e2a20', '#4e2420'],
    under: '#1e1a16',
    far: '#2e2a20',
    trunk: '#140c06',
    floor: '#221a12',
    path: '#3a3024',
    moss: '#262e18',
  },
}

const STAR = '#fff4c2'
const SUN = '#ffd36b'
const LEAVES = ['#e3b23c', '#f0c419', '#e07a22', '#c8452c'] as const

type Tree = { cx: number; w: number; top: number; color: string; shade: string }

export const band: Band = input => {
  const { columns, maxRows, tick, step, fill: full, local } = input

  if (columns < 24) {
    return null
  }

  const time = timeOf(local)
  const look = LOOKS[time]
  const total = Math.max(1, Math.min(maxRows, 8))
  // Rows top to bottom: sky, crowns, trunks, forest floor, path.
  const pathRows = 1
  const floorRows = total >= 6 ? 1 : 0
  const trunkRows = total >= 3 ? 1 : 0
  const skyRows = total >= 6 ? 1 : 0
  const crownRows = Math.max(0, total - pathRows - floorRows - trunkRows - skyRows)
  const crownFrom = skyRows
  const trunkFrom = crownFrom + crownRows
  const floorRow = trunkFrom + trunkRows
  const pathRow = total - 1

  // Sky colour per row, lightest at the horizon.
  const skyOf = (r: number): string => look.sky[Math.max(0, 5 - (trunkFrom - 1 - r))] as string
  const rows: Cell[][] = Array.from({ length: total }, (_, r) => {
    if (r === pathRow) {
      return fill(columns, { ch: ' ', bg: look.path })
    }
    if (r === floorRow && floorRows > 0) {
      return fill(columns, { ch: ' ', bg: look.floor })
    }

    return fill(columns, { ch: ' ', bg: r >= trunkFrom ? look.under : skyOf(r) })
  })

  // Stars at night in open sky, the same each redraw; a few twinkle.
  if (time === 'night') {
    for (let r = 0; r < trunkFrom; r += 1) {
      for (let x = 0; x < columns; x += 1) {
        const h = hash(r * 977 + x + 3)

        if (h % 11 === 0) {
          put(rows[r] as Cell[], x, { ch: h % 3 === 0 ? '✧' : '·', color: STAR, bg: skyOf(r), dim: (h + step) % 6 !== 0 })
        }
      }
    }
  }

  // Far canopy behind the trees: an uneven line of round tops over the lower crown rows.
  if (crownRows >= 2) {
    for (let x = 0; x < columns; x += 1) {
      // Height in half rows above the trunks.
      const halves = Math.max(1, Math.round(crownRows * 0.9 + Math.abs(Math.sin(x * 0.55 + 1)) * 1.6))
      for (let r = trunkFrom - 1; r >= crownFrom && (trunkFrom - r) * 2 <= halves + 1; r -= 1) {
        const half = (trunkFrom - r) * 2 > halves
        const h = hash(x * 23 + r * 5)
        put(rows[r] as Cell[], x, half ? { ch: '▄', color: look.far, bg: skyOf(r) } : { ch: h % 6 === 0 ? '•' : ' ', color: look.under, bg: look.far, dim: true })
      }
    }
  }

  // The trees, spread along the band with a little room between them.
  const trees: Tree[] = []
  for (let x = 1 + (hash(7) % 3), i = 0; x < columns; i += 1) {
    const h = hash(i * 131 + 9)
    const w = columns >= 60 ? 1 + (h % 3) : 1 + (h % 2)
    const cx = x + w
    const short = crownRows >= 3 ? h % 3 : crownRows === 2 ? h % 2 : 0
    const c = h % LOOKS.day.crowns.length

    trees.push({ cx, w, top: crownFrom + short, color: look.crowns[c] as string, shade: look.crowns[(c + 2) % look.crowns.length] as string })
    // At least one sky cell between crowns, so single trees stay apart.
    x = cx + w + 1 + ((h >>> 8) % 2)
  }

  // Crowns: a rounded top in half cells, a wider middle, dappled with clumps of leaves.
  for (const tree of trees) {
    const { cx, w, top, color, shade } = tree
    const tall = trunkFrom - top

    for (let r = top; r < trunkFrom; r += 1) {
      const cells = rows[r] as Cell[]
      const first = r === top && tall >= 2
      const wide = tall >= 3 && r > top && r < trunkFrom - 1 ? 1 : 0
      const half = w + wide

      for (let x = cx - half; x <= cx + half; x += 1) {
        const behind = cells[x]?.bg ?? skyOf(r)
        const edge = x === cx - half ? 'left' : x === cx + half ? 'right' : ''
        const h = hash(x * 53 + r * 11 + 1)

        if (first) {
          put(cells, x, { ch: edge === 'left' ? '▗' : edge === 'right' ? '▖' : '▄', color, bg: behind })
        } else if (edge !== '' && (r === top || wide === 1)) {
          put(cells, x, { ch: edge === 'left' ? '▐' : '▌', color, bg: behind })
        } else {
          // Leaves rustle: the clumps shift now and then.
          const rustle = (h + Math.floor(step / 2) * (h % 3 === 0 ? 1 : 0)) % 8
          const clump = ['•', '∗', '˙', ' ', ' ', ' ', ' ', ' '][rustle] as string
          put(cells, x, { ch: clump, color: shade, bg: color })
        }
      }
    }
  }

  // Trunks with two branches, and a few thin far trunks in the shade.
  for (let r = trunkFrom; r < trunkFrom + trunkRows; r += 1) {
    const cells = rows[r] as Cell[]

    for (let x = 0; x < columns; x += 1) {
      if (hash(x * 29 + r) % 7 === 0) {
        put(cells, x, { ch: '│', color: look.far, bg: look.under, dim: true })
      }
    }
    for (const tree of trees) {
      put(cells, tree.cx, { ch: '█', color: look.trunk, bg: look.trunk })
      if (r === trunkFrom && tree.w >= 2) {
        put(cells, tree.cx - 1, { ch: '╲', color: look.trunk, bg: look.under })
        put(cells, tree.cx + 1, { ch: '╱', color: look.trunk, bg: look.under })
      }
    }
  }

  // Forest floor: moss, trunk bases and mushrooms.
  if (floorRows > 0) {
    const cells = rows[floorRow] as Cell[]

    for (let x = 0; x < columns; x += 1) {
      const h = hash(x * 41 + 77)
      if (h % 4 === 0) {
        put(cells, x, { ch: h % 3 === 0 ? '‿' : '·', color: look.moss, bg: look.floor })
      }
    }
    for (const tree of trees) {
      put(cells, tree.cx, { ch: '█', color: look.trunk, bg: look.trunk })
    }
  }

  // Path: fallen leaves, more as the context fills; trunks end on it as stubs.
  const path = rows[pathRow] as Cell[]
  const share = leafShare(full)
  for (let x = 0; x < columns; x += 1) {
    const h = hash(x * 61 + 3)

    if ((h % 1000) / 1000 < share) {
      put(path, x, { ch: h % 3 === 0 ? '•' : h % 3 === 1 ? '∗' : '˙', color: LEAVES[(h >>> 4) % LEAVES.length] as string, bg: look.path, dim: time === 'night' })
    }
  }
  if (floorRows === 0) {
    for (const tree of trees) {
      put(path, tree.cx, { ch: '▀', color: look.trunk, bg: look.path })
    }
  }

  // Trunk bases and stubs ('█' or '▀') must not be drawn over.
  const isTrunk = (cell: Cell | undefined): boolean => cell?.color === look.trunk

  // Mushrooms at the feet of every fifth tree.
  const shroomRow = floorRows > 0 ? (rows[floorRow] as Cell[]) : path
  trees.forEach((tree, i) => {
    if (i % 5 === 1 && !isTrunk(shroomRow[tree.cx + 1]) && !isTrunk(shroomRow[tree.cx + 2])) {
      putWide(shroomRow, tree.cx + 1, '🍄', { bg: shroomRow[tree.cx + 1]?.bg })
    }
  })

  // Falling leaves: they drift down through the shade under the trees, one row
  // every three redraws, swaying left and right.
  const fallRows = trunkRows + floorRows
  if (fallRows > 0) {
    const count = Math.max(2, Math.floor(columns / 14))
    const life = fallRows * 3 + 6
    for (let i = 0; i < count; i += 1) {
      const t = (tick + hash(i + 300) % life) % life
      const r = trunkFrom + Math.floor(t / 3)

      if (r < trunkFrom + fallRows) {
        const x = Math.floor(((i + 0.5) * columns) / count) + (hash(i) % 5) + Math.round(Math.sin(t / 2) * 1.5)
        const cells = rows[r] as Cell[]

        // Leaves only cross the shade, moss and far trunks, never a tree or an animal.
        const open = (cell: Cell | undefined): boolean => cell !== undefined && ' │·‿'.includes(cell.ch) && cell.ch !== ''

        if (open(cells[x]) && open(cells[x + 1]) && i % 2 === 0) {
          putWide(cells, x, i % 4 === 0 ? '🍁' : '🍂', { bg: cells[x]?.bg })
        } else if (open(cells[x])) {
          put(cells, x, { ch: '•', color: LEAVES[i % LEAVES.length] as string, bg: cells[x]?.bg, bold: true })
        }
      }
    }
  }

  // Sun, low evening sun or moon in the open sky.
  if (skyRows > 0) {
    const top = rows[0] as Cell[]
    const x = Math.round(columns * 0.86)

    if (time === 'night') {
      putWide(top, x, '🌙', { bg: skyOf(0) })
    } else {
      put(top, x, { ch: '●', color: time === 'day' ? SUN : '#ffb46b', bg: skyOf(0), bold: true })
    }
  }

  // The deer stands by the trees on the left; now and then it takes a step.
  const deerRow = floorRows > 0 ? (rows[floorRow] as Cell[]) : path
  let deerX = Math.round(columns * 0.2) + ([0, 0, 1, 2, 2, 1][Math.floor(step / 5) % 6] as number)
  // Step aside from a trunk so the deer never covers one.
  while (deerX < columns - 2 && (isTrunk(deerRow[deerX]) || isTrunk(deerRow[deerX + 1]))) {
    deerX += 1
  }
  if (time !== 'night') {
    putWide(deerRow, deerX, '🦌', { bg: deerRow[deerX]?.bg })
  }

  // The walker strolls left along the path, one cell every two redraws; at night an owl keeps watch.
  // On low bands the walker passes over the deer and mushrooms for a moment: that is fine, it walks past them.
  if (time === 'night') {
    const owlRow = trunkRows > 0 ? (rows[trunkFrom] as Cell[]) : path
    const owlTree = trees[Math.floor(trees.length * 0.6)]
    if (owlTree !== undefined) {
      putWide(owlRow, owlTree.cx + 1, '🦉', { bg: owlRow[owlTree.cx + 1]?.bg })
    }
  } else {
    const span = columns + 4
    const x = columns - 1 - (Math.floor(tick / 2) % span)
    putWide(path, x, '🚶', { bg: look.path })
  }

  return rows.map((cells, r) => ({ key: `gf${r}`, cells }) satisfies BandRow)
}
