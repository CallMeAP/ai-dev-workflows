import { hash } from '../cells'
import type { Backdrop } from '../types'

// Happy Birthday banner on the desktop: a letter banner hangs under a string
// of lights at the top; sparkle fireworks pop at the edges, balloons bob in
// the lower corners, and confetti on the lawn grows with the context fill.

export const alt =
  'A night sky with a string of coloured lights and a banner of flags spelling Happy Birthday, small sparkle fireworks at the edges, balloons in the corners and confetti on the lawn.'

const BULBS = ['#d7263d', '#2e8b57', '#e3b23c', '#9fd8ef', '#c45ab3'] as const
const FLAGS = ['#b8334a', '#2f7d5b', '#c9972e', '#3d84a8', '#9b4d93'] as const
const CONFETTI = ['#ff4d5e', '#4fd1a0', '#e3b23c', '#9fd8ef', '#e07ad0'] as const
const SPARKS = ['#fff4c2', '#e3b23c', '#e07ad0', '#9fd8ef', '#4fd1a0'] as const

const r1 = (n: number): number => Math.round(n * 10) / 10

// A point on a hanging cord from (x0, y0) to (x1, y0) that sags `sag` at its middle.
const cord = (x0: number, x1: number, y0: number, sag: number, t: number): [number, number] => [
  x0 + (x1 - x0) * t,
  y0 + sag * 4 * t * (1 - t),
]

// The string of lights: two swags across the top, a bulb every few steps.
const lights = (): string => {
  const parts: string[] = []
  let i = 0

  for (const [x0, x1] of [
    [-20, 800],
    [800, 1620],
  ] as const) {
    parts.push(`<path d="M${x0} 26 Q${(x0 + x1) / 2} ${26 + 2 * 50} ${x1} 26" stroke="#55614f" stroke-width="2.5" fill="none"/>`)
    for (let k = 1; k < 18; k += 1) {
      const [x, y] = cord(x0, x1, 26, 50, k / 18)
      const color = BULBS[i % BULBS.length] as string

      parts.push(`<g class="b${i % 3}"><circle cx="${r1(x)}" cy="${r1(y + 9)}" r="14" fill="${color}" opacity=".25"/><ellipse cx="${r1(x)}" cy="${r1(y + 9)}" rx="5.5" ry="7.5" fill="${color}"/></g>`)
      i += 1
    }
  }

  return parts.join('')
}

// The banner: one flag per letter, hanging from a cord, a little gap between the words.
const banner = (): string => {
  const letters = Array.from('HAPPY BIRTHDAY')
  const x0 = 230
  const x1 = 1370
  const parts = [`<path d="M${x0 - 40} 120 Q800 ${120 + 2 * 95} ${x1 + 40} 120" stroke="#c9b48a" stroke-width="2" fill="none"/>`]

  letters.forEach((ch, i) => {
    if (ch === ' ') {
      return
    }
    const t = (i + 0.5) / letters.length
    const u = (40 + (x1 - x0) * t) / (x1 - x0 + 80)
    const [x, y] = cord(x0 - 40, x1 + 40, 120, 95, u)
    // Tilt the flag a little with the cord.
    const tilt = r1((Math.atan(((1 - 2 * u) * 95 * 4) / (x1 - x0 + 80)) * 180) / Math.PI * 0.5)
    const color = FLAGS[i % FLAGS.length] as string

    parts.push(
      `<g transform="translate(${r1(x)} ${r1(y)}) rotate(${tilt})"><g class="f${i % 2}">` +
        `<path d="M-36 0 L36 0 L0 96 Z" fill="${color}"/><path d="M-36 0 L36 0 L33 6 L-33 6 Z" fill="#000" opacity=".18"/>` +
        `<text y="48" text-anchor="middle" font-family="Georgia, serif" font-weight="bold" font-size="40" fill="#f6e7c8">${ch}</text></g></g>`,
    )
  })

  return parts.join('')
}

// One sparkle burst: rays and dots round a bright middle.
const burst = (x: number, y: number, size: number, n: number): string => {
  const color = SPARKS[n % SPARKS.length] as string
  const rays = Array.from({ length: 12 }, (_, k) => {
    const a = (k / 12) * Math.PI * 2
    const long = k % 2 === 0 ? 1 : 0.7
    const c = Math.cos(a)
    const s = Math.sin(a)

    return (
      `<line x1="${r1(c * size * 0.35)}" y1="${r1(s * size * 0.35)}" x2="${r1(c * size * long)}" y2="${r1(s * size * long)}"/>` +
      `<circle cx="${r1(c * size * (long + 0.18))}" cy="${r1(s * size * (long + 0.18))}" r="2.6"/>`
    )
  }).join('')

  return (
    `<g transform="translate(${x} ${y})"><g class="s" style="animation-delay:-${(n * 2.3) % 9}s" stroke="${color}" fill="${color}" stroke-width="2.2" stroke-linecap="round">` +
    `${rays}<circle r="5" fill="#fff4c2" stroke="none"/></g></g>`
  )
}

// A balloon on a string, the knot at the bottom.
const balloon = (x: number, y: number, color: string, n: number): string =>
  `<g class="l${n % 2}"><path d="M${x} ${y + 46} q-14 40 4 80 t-6 90" stroke="#aab4c0" stroke-width="1.5" fill="none"/>` +
  `<ellipse cx="${x}" cy="${y}" rx="36" ry="44" fill="${color}"/><ellipse cx="${x - 12}" cy="${y - 16}" rx="8" ry="13" fill="#fff" opacity=".3"/>` +
  `<path d="M${x - 6} ${y + 50} L${x + 6} ${y + 50} L${x} ${y + 42} Z" fill="${color}"/></g>`

export const backdrop: Backdrop = ({ fill }) => {
  const stars = Array.from({ length: 70 }, (_, i) => {
    const h = hash(i * 13 + 5)

    return `<circle cx="${h % 1600}" cy="${200 + ((h >>> 11) % 520)}" r="${1 + ((h >>> 21) % 3) * 0.5}"${i % 4 === 0 ? ' class="tw"' : ''}/>`
  }).join('')
  // Confetti on the lawn: more the fuller the context.
  const pieces = Array.from({ length: 40 + Math.round(fill * 1.6) }, (_, i) => {
    const h = hash(i * 7 + 1)
    const x = h % 1600
    const y = 820 + ((h >>> 11) % 75)

    return `<rect x="${x}" y="${y}" width="7" height="3.5" fill="${CONFETTI[(h >>> 5) % CONFETTI.length]}" transform="rotate(${(h >>> 17) % 180} ${x} ${y})"/>`
  }).join('')
  const bursts = [
    [150, 330, 46],
    [1450, 300, 52],
    [300, 560, 34],
    [1320, 560, 38],
    [90, 470, 28],
    [1530, 450, 30],
  ]
    .map(([x, y, size], n) => burst(x as number, y as number, size as number, n))
    .join('')
  const balloons = [
    balloon(110, 650, '#d7263d', 0),
    balloon(190, 610, '#e3b23c', 1),
    balloon(1420, 620, '#3d84a8', 0),
    balloon(1500, 660, '#c45ab3', 1),
  ].join('')

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1600 900" preserveAspectRatio="xMidYMid slice">
<defs><linearGradient id="sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#0d1226"/><stop offset=".7" stop-color="#20283f"/><stop offset="1" stop-color="#303a58"/></linearGradient></defs>
<style>
.tw{animation:tw 7s ease-in-out infinite alternate}@keyframes tw{to{opacity:.3}}
.b0,.b1,.b2{animation:bl 6s ease-in-out infinite}.b1{animation-delay:-2s}.b2{animation-delay:-4s}@keyframes bl{50%{opacity:.45}}
.f0,.f1{transform-origin:0 0;animation:sw 8s ease-in-out infinite alternate}.f1{animation-delay:-4s}@keyframes sw{from{transform:rotate(-2deg)}to{transform:rotate(2deg)}}
.s{opacity:.8;transform-box:fill-box;transform-origin:center;animation:sp 9s ease-out infinite}@keyframes sp{0%{opacity:0;transform:scale(.3)}12%{opacity:.95;transform:scale(1)}45%{opacity:.15;transform:scale(1.15)}100%{opacity:0;transform:scale(1.15)}}
.l0,.l1{animation:bo 9s ease-in-out infinite alternate}.l1{animation-delay:-4.5s}@keyframes bo{to{transform:translateY(-10px)}}
@media (prefers-reduced-motion: reduce){.tw,.b0,.b1,.b2,.f0,.f1,.s,.l0,.l1{animation:none}}
</style>
<rect width="1600" height="900" fill="url(#sky)"/>
<g fill="#fff4c2" opacity=".8">${stars}</g>
${bursts}
<path d="M0 830 Q400 795 800 818 T1600 812 V900 H0 Z" fill="#1f2f2a"/>
${balloons}
<g opacity=".9">${pieces}</g>
${lights()}
${banner()}
</svg>`
}
