// Prints a scene's band in colour in a terminal, outside Claude Code.
//   node /home/alex/.claude/mods/stahlgrat/tools/preview.mjs <scene> [--i 0|1|2|3|all] [--w 80] [--h 6]
//        [--ticks 0,4,8] [--burst 0,2] [--hour 12] [--phase 1] [--plain]
// Needs Node 22.18 or newer (it runs the .ts files directly).
import { registerHooks } from 'node:module'

// Scene files import './cells' without '.ts', as the engine allows: add it here.
registerHooks({
  resolve(specifier, context, next) {
    try {
      return next(specifier, context)
    } catch (error) {
      if (specifier.startsWith('.')) {
        for (const ext of ['.ts', '/index.ts']) {
          try {
            return next(specifier + ext, context)
          } catch {}
        }
      }
      throw error
    }
  },
})

const { SCENES } = await import('../hooks/scenes/index.ts')
const { MOOD } = await import('../hooks/scenes/scene.ts')

const args = process.argv.slice(2)
const id = args.find(arg => !arg.startsWith('--') && !args[args.indexOf(arg) - 1]?.startsWith('--'))
const flag = (name, fallback) => {
  const i = args.indexOf(`--${name}`)

  return i >= 0 ? args[i + 1] : fallback
}
const scene = SCENES.find(s => s.id === id)

if (scene === undefined) {
  console.log(`Usage: preview.mjs <scene> [--i 0-3|all] [--w 80] [--h 6] [--ticks 0,4,8] [--burst 0,2] [--hour 12] [--plain]\nScenes: ${SCENES.map(s => s.id).join(', ')}`)
  process.exit(1)
}
const levels = flag('i', 'all') === 'all' ? [0, 1, 2, 3] : [Number(flag('i'))]
const columns = Number(flag('w', '80'))
const maxRows = Number(flag('h', '6'))
const ticks = flag('ticks', '0,4,8').split(',').map(Number)
const bursts = flag('burst', '').split(',').filter(Boolean).map(Number)
const hour = flag('hour', undefined)
const phase = Number(flag('phase', '1'))
const plain = args.includes('--plain')
const local = hour === undefined ? null : { year: 2026, month: 12, day: 11, hour: Number(hour), minute: 0 }

const rgb = hex => [1, 3, 5].map(i => Number.parseInt(hex.slice(i, i + 2), 16)).join(';')
const paint = cell => {
  if (plain) return cell.ch
  const fg = cell.color === undefined ? '' : `\x1b[38;2;${rgb(cell.color)}m`
  const bg = cell.bg === undefined ? '' : `\x1b[48;2;${rgb(cell.bg)}m`
  const weight = cell.bold ? '\x1b[1m' : cell.dim ? '\x1b[2m' : ''

  return `${weight}${fg}${bg}${cell.ch}\x1b[0m`
}

for (const intensity of levels) {
  const frames = [...ticks.map(tick => ({ tick, burst: null })), ...bursts.map(age => ({ tick: 12 + age, burst: age }))]

  for (const { tick, burst } of frames) {
    const rows = scene.band({ columns, maxRows, tick, step: Math.floor(tick / 4), phase, fill: intensity * 25 + 12, local, intensity, burst })

    console.log(`-- ${scene.id}: intensity ${intensity} (${MOOD[intensity]}), tick ${tick}${burst === null ? '' : `, burst ${burst}`}, ${columns}x${maxRows}`)
    console.log(rows === null ? '(nothing drawn)' : rows.map(row => row.cells.map(paint).join('')).join('\n'))
  }
}
