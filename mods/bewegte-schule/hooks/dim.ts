// Calmer colours for a dark screen: every band colour is mixed toward the darkest panel colour,
// and the desktop scene gets a dark layer on top.
const BASE = [0x0d, 0x1a, 0x26] // #0d1a26, surface-0 in look.ts

// Share of the original colour that stays: less for backgrounds, more for glyphs so they stay readable.
export const KEEP_BG = 0.45
export const KEEP_FG = 0.7

const HEX = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i

// "#rgb" or "#rrggbb" mixed toward BASE; anything else comes back unchanged.
export const dimHex = (color: string | undefined, keep: number): string | undefined => {
  if (color === undefined || !HEX.test(color)) {
    return color
  }
  const h = color.length === 4 ? color.slice(1).replace(/./g, c => c + c) : color.slice(1)
  const out = [0, 1, 2].map(i => {
    const c = parseInt(h.slice(i * 2, i * 2 + 2), 16)
    const base = BASE[i] as number

    return Math.round(base + (c - base) * keep)
      .toString(16)
      .padStart(2, '0')
  })

  return `#${out.join('')}`
}

// The dark layer over the desktop scene (viewBox 0 0 1600 900).
export const DIM_LAYER = '<rect x="0" y="0" width="1600" height="900" fill="#0d1a26" opacity="0.55" pointer-events="none"/>'

// The scene SVG with the dark layer added last, so it covers everything.
export const dimSvg = (svg: string): string => {
  const end = svg.lastIndexOf('</svg>')

  return end < 0 ? svg : svg.slice(0, end) + DIM_LAYER + svg.slice(end)
}
