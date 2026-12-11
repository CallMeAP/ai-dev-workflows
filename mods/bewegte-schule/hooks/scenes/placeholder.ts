// A plain brand-blue band with the scene's title: what a scene shows until it is built.
import { fill, hash, putText } from './cells'
import type { BackdropInput, BandInput, BandRow } from './types'

// Brand blue, darker towards the bottom.
const SKY = ['#0065ae', '#005a9c', '#004f8a', '#004478']
const DOT = '#dedc00'
const TITLE = '#ffffff'
// Green, yellow, red, magenta: the four dots of the ribbon.
const RIBBON = ['#68b022', '#dedc00', '#c50c1f', '#B5007C']

export const placeholderBand = (title: string, input: BandInput): BandRow[] | null => {
  const { columns, maxRows } = input

  if (columns < 24) {
    return null
  }

  const rows = Math.max(1, Math.min(maxRows, SKY.length))
  const middle = Math.floor((rows - 1) / 2)

  return Array.from({ length: rows }, (_, r) => {
    const bg = SKY[r] as string
    const cells = fill(columns, { ch: ' ', bg })

    // A few dots, the same each redraw; one blinks each step.
    for (let x = 0; x < columns; x += 1) {
      const h = hash(r * 1000 + x)

      if (h % 29 === 0) {
        cells[x] = { ch: '·', color: DOT, bg, dim: (h + input.step) % 5 !== 0 }
      }
    }
    if (r === middle) {
      const text = ` ${title} `.slice(0, columns)

      putText(cells, Math.floor((columns - text.length) / 2), text, { color: TITLE, bg, bold: true })
    }
    if (r === rows - 1) {
      RIBBON.forEach((color, i) => {
        const x = (input.tick + i * 3) % columns

        cells[x] = { ch: '●', color, bg }
      })
    }

    return { key: `row${r}`, cells }
  })
}

const escape = (text: string): string => text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')

export const placeholderBackdrop = (title: string, _input: BackdropInput): string => {
  const dots = Array.from({ length: 40 }, (_, i) => {
    const h = hash(i + 7)
    const x = h % 1600
    const y = (h >>> 11) % 600
    const r = 2 + ((h >>> 21) % 3)
    const color = RIBBON[i % RIBBON.length] as string

    return `<circle cx="${x}" cy="${y}" r="${r}" fill="${color}" class="${i % 3 === 0 ? 'tw' : ''}"/>`
  }).join('')

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1600 900" preserveAspectRatio="xMidYMid slice">
<defs><linearGradient id="sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#003a66"/><stop offset="1" stop-color="#0065ae"/></linearGradient></defs>
<style>.tw{animation:tw 6s ease-in-out infinite alternate}@keyframes tw{to{opacity:.3}}@media (prefers-reduced-motion: reduce){.tw{animation:none}}</style>
<rect width="1600" height="900" fill="url(#sky)"/>
<g>${dots}</g>
<rect y="780" width="1600" height="120" fill="#68b022" opacity=".9"/>
<text x="800" y="460" text-anchor="middle" font-family="sans-serif" font-size="56" fill="#ffffff" opacity=".8">${escape(title)}</text>
</svg>`
}
