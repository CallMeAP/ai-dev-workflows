// Quiet at night (22:00 to 06:00): dimmer colours. The clock in register.tsx also runs at half speed then.
import { mix } from './scenes/palette'
import type { BandRow } from './scenes/types'

// How far colours move towards black at night.
export const QUIET_DIM = 0.3
const BLACK = '#000000'

// A #rrggbb colour moved towards black; any other colour stays.
const dim = (color: string | undefined): string | undefined =>
  color !== undefined && /^#[0-9a-f]{6}$/i.test(color) ? mix(color, BLACK, QUIET_DIM) : color

// The band with every colour dimmed.
export const quietBand = (rows: BandRow[]): BandRow[] =>
  rows.map(row => ({ key: row.key, cells: row.cells.map(cell => ({ ...cell, color: dim(cell.color), bg: dim(cell.bg) })) }))

// The backdrop under a dark veil, laid last so it covers the whole scene.
export const quietBackdrop = (svg: string): string => {
  const end = svg.lastIndexOf('</svg>')
  const veil = `<rect width="1600" height="900" fill="${BLACK}" opacity="${QUIET_DIM}" pointer-events="none"/>`

  return end < 0 ? svg : `${svg.slice(0, end)}${veil}${svg.slice(end)}`
}
