// A calm night sky with the scene's title: what a scene shows until it is built.
import { fill, hash, putText } from './cells'
import type { BackdropInput, BandInput, BandRow } from './types'

const SKY = ['#1b2138', '#20283f', '#262f4a', '#29324e']
const STAR = '#fff4c2'
const TITLE = '#e3b23c'

export const placeholderBand = (title: string, input: BandInput): BandRow[] | null => {
  const { columns, maxRows } = input

  if (columns < 24) {
    return null
  }

  const rows = Math.min(maxRows, SKY.length)
  const middle = Math.floor((rows - 1) / 2)

  return Array.from({ length: rows }, (_, r) => {
    const bg = SKY[r] as string
    const cells = fill(columns, { ch: ' ', bg })

    // A few stars, the same each redraw; one twinkles each step.
    for (let x = 0; x < columns; x += 1) {
      const h = hash(r * 1000 + x)

      if (h % 23 === 0) {
        cells[x] = { ch: '⋆', color: STAR, bg, dim: (h + input.step) % 5 !== 0 }
      }
    }
    if (r === middle) {
      const text = ` ${title} `.slice(0, columns)

      putText(cells, Math.floor((columns - text.length) / 2), text, { color: TITLE, bg, bold: true })
    }

    return { key: `sky${r}`, cells }
  })
}

const escape = (text: string): string => text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')

export const placeholderBackdrop = (title: string, _input: BackdropInput): string => {
  const stars = Array.from({ length: 60 }, (_, i) => {
    const h = hash(i + 7)
    const x = h % 1600
    const y = (h >>> 11) % 600
    const r = 1 + ((h >>> 21) % 3) * 0.5

    return `<circle cx="${x}" cy="${y}" r="${r}" class="${i % 3 === 0 ? 'tw' : ''}"/>`
  }).join('')

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1600 900" preserveAspectRatio="xMidYMid slice">
<defs><linearGradient id="sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#0d1226"/><stop offset="1" stop-color="#29324e"/></linearGradient></defs>
<style>.tw{animation:tw 6s ease-in-out infinite alternate}@keyframes tw{to{opacity:.3}}@media (prefers-reduced-motion: reduce){.tw{animation:none}}</style>
<rect width="1600" height="900" fill="url(#sky)"/>
<g fill="#fff4c2">${stars}</g>
<rect y="760" width="1600" height="140" fill="#e6eef5" opacity=".9"/>
<text x="800" y="460" text-anchor="middle" font-family="Georgia, serif" font-size="56" fill="#e3b23c" opacity=".8">${escape(title)}</text>
</svg>`
}
