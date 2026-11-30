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

    // Where everything stands. The hut sits right of centre with room beside
    // it for two gifts; the snowman just left of it; the children further left;
    // the sledding hill right of the gifts when the band is wide enough.
    const hutX = Math.min(Math.floor(columns * 0.62), columns - HUT_CELLS - 5)
    const chimney = hutX + 6
    const snowmanX = hutX - 4
    const giftsX = [hutX + HUT_CELLS, hutX + HUT_CELLS + 2]
    // The hut needs the roof row; Santa needs the sky above it.
    const hasHut = rows >= 3
    const hasSanta = rows >= 4
    // The decorated tree stands outside, left of the snowman, when it fits.
    const decoX = snowmanX - DECO_CELLS - 2
    const hasDeco = hasHut && decoX >= 1
    const kidsX = [Math.max(3, Math.floor(columns * 0.1)), 0]
    kidsX[1] = (kidsX[0] as number) + KIDS_APART
    const hasKids = (kidsX[1] as number) + 5 < (hasDeco ? decoX : snowmanX) - 2
    const hillX = hutX + HUT_CELLS + 6
    const hasHill = hasHut && hillX + HILL_RUN <= columns
    // The tree's baubles take the next light colour each step.
    const bauble = (n: number) => BULBS[(step + n) % BULBS.length]

    // How deep the snow lies under the trees at each column, in sixths of two
    // rows: 1 is a dusting, 6 fills both. Deeper the fuller the context window is.
    const base = 1 + (Math.max(0, Math.min(100, full)) / 100) * 4.5
    const depths = Array.from({ length: columns }, (_, x) => {
      const drift = Math.sin(x / 7) + Math.sin(x / 3.1 + 1.3) * 0.5

      return Math.max(1, Math.min(6, Math.round(base + drift * 0.8)))
    })
    const hasGround = rows >= 5
    const hasDeep = rows >= 6 && depths.some(d => d >= 4)
    // Rows to spare go to the far mountains first, then to the pond.
    const spare = rows - [true, hasSanta, hasHut, rows >= 2, hasGround, hasDeep].filter(Boolean).length
    const hasRidge = spare >= 1
    const hasPond = spare >= 2 && columns >= 40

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
    // The ball's row, lowered to the roof row when the band has no sky.
    const mark =
      fight?.mark === null || fight === null
        ? null
        : { ...fight.mark, row: fight.mark.row === 'sky' && !hasSanta ? ('roof' as const) : fight.mark.row }
    const putMark = (row: Cell[], name: Row) => {
      if (mark !== null && mark.row === name) {
        put(row, mark.col, { ch: mark.ch, color: mark.color, dim: mark.dim, bold: mark.bold })
      }
    }
    const sled = hasHill ? sledAt(hillX, at) : []
    // The sledder and the sled first; spray and puffs only on empty cells.
    const putSled = (row: Cell[], name: Row) => {
      for (const piece of sled) {
        if (piece.row !== name) {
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

    // The treeline, with clearings for the children, the snowman, the hut,
    // the delivered gifts and the hill.
    const clearings: (readonly [number, number])[] = [[(hasDeco ? decoX : snowmanX) - 2, hutX + HUT_CELLS + 4]]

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

    // The garland, strung across the top of the scene.
    const garland: Cell[] = [{ ch: '🎄' }, { ch: '' }]
    const bulbs = Math.max(4, Math.floor((columns - 8) / 4))

    for (let i = 0; i < bulbs; i += 1) {
      const colour = BULBS[(i + offset) % BULBS.length]
      // Every third bulb rests, so the string reads as lights and not as a rule.
      const isLit = (i + offset) % 3 !== 2

      garland.push(...Array.from('─╌─', ch => ({ ch, color: WIRE, dim: true })))
      garland.push({ ch: isLit ? '●' : '○', color: colour, dim: !isLit, bold: isLit })
    }
    garland.push(...Array.from('─╌─', ch => ({ ch, color: WIRE, dim: true })))
    garland.push({ ch: '❄', color: ICE })
    scene.push(draw('garland', garland))

    // Far mountains behind everything, snow on the peaks, a village's lights
    // and a cottage in the valleys, and the hut's smoke drifting across them.
    if (hasRidge) {
      const ridge: Cell[] = Array.from({ length: columns }, (_, x) => {
        const height = ridgeAt(x)

        if (height === 0) {
          return BLANK
        }

        return { ch: ' ▁▂▃▄▅▆▇'[height] as string, color: RIDGE[height >= 6 ? 2 : height >= 4 ? 1 : 0], dim: height < 6 }
      })

      for (let x = 0; x < columns; x += 1) {
        if (ridgeAt(x) <= 1 && hash(x * 17 + 3) % 4 === 0) {
          ridge[x] = { ch: '·', color: WINDOW, dim: (hash(x) + step) % 5 === 0 }
        }
      }

      for (let x = Math.floor(columns * 0.15); x < columns * 0.5; x += 1) {
        if (ridgeAt(x) <= 1 && ridgeAt(x + 1) <= 1 && ridgeAt(x + 2) <= 2) {
          ridge[x] = { ch: '⌂', color: WINDOW, bold: true }
          put(ridge, x + 1 + (step % 2), { ch: step % 2 === 0 ? '°' : '˚', color: SMOKE, dim: true })
          break
        }
      }

      if (hasSanta) {
        smoke.filter(puff => puff.level === 1).forEach(puff => {
          put(ridge, chimney + puff.dx, { ch: puff.ch, color: SMOKE, dim: puff.dim })
        })
        if (isBurst) {
          put(ridge, chimney + 2, { ch: '°', color: SMOKE })
          put(ridge, chimney + 3, { ch: '∘', color: SMOKE })
        }
      }

      scene.push(draw('ridge', ridge))
    }

    // The sky: snow, the chimney smoking, and Santa on his round.
    if (hasSanta) {
      const sky: Cell[] = Array.from({ length: columns }, () => BLANK)

      // Snow lying on the hut's roof.
      for (let i = 1; i < HUT_CELLS - 1; i += 1) {
        sky[hutX + i] = { ch: '▁', color: SNOW }
      }
      sky[chimney] = { ch: '▐', color: CHIMNEY }
      smoke.filter(puff => puff.level === 0).forEach(puff => {
        put(sky, chimney + puff.dx, { ch: puff.ch, color: SMOKE, dim: puff.dim })
      })
      if (isBurst) {
        put(sky, chimney + 3, { ch: '⁘', color: SMOKE, bold: true })
        put(sky, chimney + 4, { ch: '∘', color: SMOKE })
      }

      // The star on top of the decorated tree.
      if (hasDeco) {
        sky[decoX + 2] = { ch: '★', color: GOLD, bold: true }
      }

      // A gift going down the chimney covers it; the sparkle sits beside it.
      giftsX.forEach((_, n) => {
        const where = giftAt(n)

        if (where === 'chimney') {
          putWide(sky, chimney, GIFT)
        } else if (where === 'sparkle') {
          sky[chimney] = { ch: '▐', color: CHIMNEY }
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
        if (isLanded && santa.sinceLanding < HO_TICKS && x - HO.length - 2 >= 0) {
          Array.from(HO).forEach((ch, i) => {
            sky[x - HO.length - 2 + i] = { ch, color: GOLD, bold: true }
          })
        }
      }

      scene.push(draw('sky', sky))
    }

    // The roof row: more snow, the hut's roof with its lights, the top of the
    // decorated tree, snow on the near trees, the snowball high in its throw,
    // and the top of the hill.
    if (hasHut) {
      const roof: Cell[] = Array.from({ length: columns }, () => BLANK)

      // A red roof hung with lights that chase once a turn, like the garland.
      roof[hutX] = { ch: '◢', color: ROOF }
      for (let i = 1; i < HUT_CELLS - 1; i += 1) {
        const isBulb = i % 2 === 1

        roof[hutX + i] = isBulb
          ? { ch: '•', color: BULBS[(i + offset) % BULBS.length], bg: ROOF, bold: true }
          : { ch: ' ', bg: ROOF }
      }
      roof[hutX + HUT_CELLS - 1] = { ch: '◣', color: ROOF }

      // The decorated tree's upper tier, with one bauble.
      if (hasDeco) {
        roof[decoX + 1] = { ch: '▟', color: PINE }
        roof[decoX + 2] = { ch: '•', color: bauble(0), bg: PINE, bold: true }
        roof[decoX + 3] = { ch: '▙', color: PINE }
      }

      // Snow on the tips of some of the near trees.
      pines.forEach(({ x, isNear }) => {
        if (isNear && hash(x * 3 + 1) % 2 === 0 && roof[x] === BLANK && roof[x + 1] === BLANK) {
          roof[x] = { ch: '▗', color: SNOW }
          roof[x + 1] = { ch: '▖', color: SNOW }
        }
      })

      putMark(roof, 'roof')
      putSled(roof, 'roof')
      flurry(roof, 1)

      scene.push(draw('roof', roof))
    }

    // The treeline, with the children, the snowman, the hut's walls, the
    // delivered gifts and the hill standing in clearings of it.
    if (rows >= 2) {
      const trees: Cell[] = Array.from({ length: columns }, () => BLANK)

      // Block glyphs the terminal draws to the cell's bottom edge, so each
      // tree stands on the snow in the row below instead of floating.
      pines.forEach(({ x, isNear }) => {
        const [left, right] = isNear ? ['▟', '▙'] : ['▗', '▖']
        const look = isNear ? { color: PINE } : { color: FAR_PINE, dim: true }

        trees[x] = { ch: left, ...look }
        trees[x + 1] = { ch: right, ...look }
      })

      putWide(trees, snowmanX, SNOWMAN)

      // The decorated tree's lower tier: two baubles and a bead of gold tinsel.
      if (hasDeco) {
        trees[decoX] = { ch: '▟', color: PINE }
        trees[decoX + 1] = { ch: '•', color: bauble(1), bg: PINE, bold: true }
        trees[decoX + 2] = { ch: '•', color: GOLD, bg: PINE, bold: true }
        trees[decoX + 3] = { ch: '•', color: bauble(3), bg: PINE, bold: true }
        trees[decoX + 4] = { ch: '▙', color: PINE }
      }

      if (fight !== null) {
        fight.poses.forEach((pose, n) => putWide(trees, kidsX[n] as number, pose))
        putMark(trees, 'trees')
      }

      if (hasHut) {
        // Window, door, and the hearth window, whose fire flickers each step.
        const walls: Cell[] = [
          { ch: ' ', bg: WALL },
          { ch: '■', color: WINDOW, bg: WALL },
          { ch: ' ', bg: WALL },
          { ch: '▮', color: DOOR, bg: WALL },
          { ch: ' ', bg: WALL },
          { ch: '■', color: FIRE[step % FIRE.length], bg: WALL },
          { ch: ' ', bg: WALL },
        ]

        walls.forEach((cell, k) => {
          trees[hutX + 1 + k] = cell
        })
      }

      giftsX.forEach((col, n) => {
        if (giftAt(n) === 'door') {
          putWide(trees, col, GIFT)
        }
      })

      if (hasHill) {
        HILL.forEach((ch, k) => {
          trees[hillX + k] = { ch, color: SNOW }
        })
        putSled(trees, 'trees')
      }

      flurry(trees, 2, true)

      scene.push(draw('trees', trees))
    }

    // Snow lying under the trees. Its top is flush with the top of the cell,
    // so it always meets the trees; it deepens downward, into a second row
    // once the window is filling up. Now and then the moonlight catches it.
    if (hasGround) {
      const ground = depths.map((depth, x): Cell => {
        if (hash(x * 29 + step * 7919) % 47 === 0) {
          return depth >= 3 ? { ch: '✧', color: GOLD, bg: SNOW, bold: true } : { ch: '✧', color: SNOW, bold: true }
        }

        return { ch: depth === 1 ? '▔' : depth === 2 ? '▀' : '█', color: SNOW }
      })

      scene.push(draw('ground', ground))
      if (hasDeep) {
        scene.push(draw('deep', depths.map(d => ({ ch: d === 4 ? '▔' : d === 5 ? '▀' : d === 6 ? '█' : ' ', color: SNOW }))))
      }
    }

    // In front, a frozen pond: a stone bridge with a lamp at each end, the
    // moon shining on the ice, a fence on the far bank, and a child pulling
    // a sled across the ice with the dog running ahead.
    if (hasPond) {
      const pond: Cell[] = Array.from({ length: columns }, () => BLANK)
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
        pond[columns - 7 + i] = { ch, color: WALL }
      })

      const bridgeX = left + Math.floor((right - left) * 0.18)

      BRIDGE.forEach((ch, i) => {
        pond[bridgeX + i] = { ch, color: STONE, bg: POND }
      })
      for (const lamp of [bridgeX - 2, bridgeX + BRIDGE.length + 1]) {
        pond[lamp - 1] = { ch: ' ', bg: GLOW }
        pond[lamp] = { ch: '¡', color: WINDOW, bg: GLOW, bold: true }
        pond[lamp + 1] = { ch: ' ', bg: GLOW }
      }

      const start = right - 6
      const end = bridgeX + BRIDGE.length + 3

      if (start > end) {
        const x = start - (Math.floor(at / 2) % (start - end + 1))
        const ice = { bg: POND }

        putWide(pond, x + (at % 2), DOG, ice)
        putWide(pond, x + 3, WALKER, ice)
        putWide(pond, x + 5, SLED, ice)
      }

      scene.push(draw('pond', pond))
    }

    return <Box flexDirection="column">{scene}</Box>
  })
