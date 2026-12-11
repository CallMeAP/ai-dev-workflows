import { hash } from '../cells'
import type { Backdrop } from '../types'

// Bewegtes Lernen on the desktop: the school on the left, trees, a wide
// meadow with number fields 1 to 10 in the brand colours, kids hopping, a
// wobble board, a Sitzball and the teacher with a clipboard on the right.
// The middle stays open sky and grass for the chat. More context, more
// flowers. At night the meadow is empty under the moon.

const FIELDS = ['#0065ae', '#68b022', '#dedc00', '#c50c1f', '#B5007C'] as const
const SKIN = ['#f1c9a5', '#d9a57a', '#a8754f', '#f6d7bd'] as const
const HAIR = ['#3a2212', '#e3b23c', '#5e3a20', '#2a2a2a'] as const

const r1 = (n: number): string => (Math.round(n * 10) / 10).toString()

// A simple figure, feet at (x, y): legs, body, arms, head with hair.
const kid = (x: number, y: number, s: number, body: string, i: number, arms: 'up' | 'out' | 'down', cls = ''): string => {
  const skin = SKIN[i % SKIN.length] as string
  const hair = HAIR[(i * 3 + 2) % HAIR.length] as string
  const arm =
    arms === 'up'
      ? `M${-16 * s} ${-60 * s}L${-26 * s} ${-100 * s}M${16 * s} ${-60 * s}L${26 * s} ${-100 * s}`
      : arms === 'out'
        ? `M${-16 * s} ${-60 * s}L${-44 * s} ${-62 * s}M${16 * s} ${-60 * s}L${44 * s} ${-58 * s}`
        : `M${-16 * s} ${-60 * s}L${-22 * s} ${-28 * s}M${16 * s} ${-60 * s}L${22 * s} ${-28 * s}`

  // The animated class sits on an inner group, so its transform does not replace the position.
  return `<g transform="translate(${x} ${y})"><g${cls === '' ? '' : ` class="${cls}"`}>
<path d="M${-10 * s} 0V${-30 * s}M${10 * s} 0V${-30 * s}" stroke="#2b3550" stroke-width="${r1(9 * s)}" stroke-linecap="round"/>
<path d="${arm}" stroke="${body}" stroke-width="${r1(8 * s)}" stroke-linecap="round"/>
<rect x="${-18 * s}" y="${-70 * s}" width="${36 * s}" height="${42 * s}" rx="${11 * s}" fill="${body}"/>
<circle cy="${-86 * s}" r="${16 * s}" fill="${skin}"/>
<path d="M${-16 * s} ${-88 * s}A${16 * s} ${16 * s} 0 0 1 ${16 * s} ${-88 * s}Z" fill="${hair}"/>
</g></g>`
}

// The number fields: ten squares along the bottom left, in perspective rows.
const fields = (): string =>
  Array.from({ length: 10 }, (_, i) => {
    const x = 70 + i * 62
    const y = 800 - (i % 2) * 18
    const color = FIELDS[i % FIELDS.length] as string
    const ink = color === '#dedc00' ? '#4A4A4A' : '#ffffff'

    return `<rect x="${x}" y="${y}" width="56" height="40" rx="4" fill="${color}" opacity=".92"/><text x="${x + 28}" y="${y + 29}" text-anchor="middle" font-family="sans-serif" font-size="24" font-weight="700" fill="${ink}">${i + 1}</text>`
  }).join('')

// Round trees along the horizon, left and right of the middle.
const trees = (): string =>
  Array.from({ length: 14 }, (_, i) => {
    const left = i < 7
    const h = hash(i * 23 + 9)
    const x = left ? 420 + i * 46 + (h % 20) : 1010 + (i - 7) * 72 + (h % 30)
    const s = 0.7 + ((h >>> 8) % 5) / 10
    const y = 560

    return `<rect x="${r1(x - 5 * s)}" y="${r1(y - 30 * s)}" width="${r1(10 * s)}" height="${r1(30 * s)}" fill="#5a3a22"/><circle cx="${x}" cy="${r1(y - 52 * s)}" r="${r1(34 * s)}" fill="${i % 2 === 0 ? '#2e7d32' : '#43a047'}"/>`
  }).join('')

// Flowers on the meadow; more with a fuller context.
const flowers = (count: number, night: boolean): string =>
  Array.from({ length: count }, (_, i) => {
    const h = hash(i * 31 + 5)
    const x = h % 1600
    const y = 600 + ((h >>> 11) % 280)
    const color = night ? '#9aa6b8' : (['#ffffff', '#dedc00', '#f29ac0'][(h >>> 20) % 3] as string)

    return `<circle cx="${x}" cy="${y}" r="${r1(3 + ((h >>> 4) % 3))}" fill="${color}"/>`
  }).join('')

export const backdrop: Backdrop = ({ fill, local }) => {
  const night = local !== null && (local.hour >= 19 || local.hour < 7)
  const top = night ? '#141a30' : '#5b9fd6'
  const low = night ? '#2c3653' : '#b8dcf2'
  const grass = night ? '#24502c' : '#68b022'
  const grassNear = night ? '#1d4425' : '#4f8f26'
  const stars = night
    ? Array.from({ length: 90 }, (_, i) => {
        const h = hash(i * 7 + 41)
        return `<circle cx="${h % 1600}" cy="${10 + ((h >>> 11) % 460)}" r="${r1(0.8 + ((h >>> 21) % 3) * 0.5)}" fill="#fff4c2"/>`
      }).join('')
    : ''
  const people = night
    ? ''
    : `${kid(225, 770, 1.1, '#0065ae', 0, 'up', 'hop')}
${kid(475, 790, 1.0, '#c50c1f', 1, 'out', 'hop h2')}
<g transform="translate(1180 820)"><g class="wob"><rect x="-70" y="-14" width="140" height="14" rx="6" fill="#c08a52"/>${kid(0, -14, 1.15, '#dedc00', 2, 'out')}</g><path d="M-22 0A22 22 0 0 1 22 0Z" fill="#8b5a2b"/></g>
<g transform="translate(1340 830)"><circle cy="-46" r="46" fill="#B5007C"/><ellipse cx="-14" cy="-62" rx="14" ry="9" fill="#ffffff" opacity=".25"/>${kid(0, -86, 1.05, '#68b022', 3, 'up', 'bob')}</g>
<g transform="translate(1480 830)">${kid(0, 0, 1.45, '#4A4A4A', 0, 'down')}<rect x="20" y="-104" width="40" height="52" rx="4" fill="#c08a52"/><rect x="26" y="-96" width="28" height="38" fill="#ffffff"/><path d="M30 -86H50M30 -76H50M30 -66H44" stroke="#0065ae" stroke-width="3"/></g>`

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1600 900" preserveAspectRatio="xMidYMid slice">
<defs>
<linearGradient id="sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${top}"/><stop offset="1" stop-color="${low}"/></linearGradient>
</defs>
<style>
.hop{animation:hop 1.6s ease-in-out infinite alternate}.h2{animation-delay:-.8s}
@keyframes hop{to{transform:translateY(-34px)}}
.wob{transform-box:fill-box;transform-origin:50% 100%;animation:wob 3s ease-in-out infinite alternate}
@keyframes wob{from{transform:rotate(-6deg)}to{transform:rotate(6deg)}}
.bob{animation:bob 1.2s ease-in-out infinite alternate}
@keyframes bob{to{transform:translate(0,-72px)}}
.cl{animation:cl 120s linear infinite}
@keyframes cl{from{transform:translateX(-300px)}to{transform:translateX(1900px)}}
@media (prefers-reduced-motion: reduce){.hop,.wob,.bob,.cl{animation:none}}
</style>
<rect width="1600" height="900" fill="url(#sky)"/>
${stars}
${night ? '<circle cx="1320" cy="140" r="44" fill="#fff4c2"/><circle cx="1342" cy="126" r="40" fill="#141a30"/>' : '<circle cx="1320" cy="140" r="56" fill="#ffe27a"/><circle cx="1320" cy="140" r="90" fill="#ffe27a" opacity=".2"/>'}
${night ? '' : `<g fill="#ffffff" opacity=".9"><g class="cl"><ellipse cx="200" cy="130" rx="90" ry="30"/><ellipse cx="250" cy="110" rx="60" ry="34"/></g><g class="cl" style="animation-delay:-60s"><ellipse cx="300" cy="230" rx="110" ry="32"/><ellipse cx="350" cy="208" rx="66" ry="34"/></g></g>`}
<path d="M0 560C300 530 600 560 900 545S1400 520 1600 548V900H0Z" fill="${grass}"/>
<g>
<rect x="40" y="380" width="320" height="180" fill="#efe6d0"/>
<path d="M20 388L200 300L380 388Z" fill="#c50c1f"/>
${Array.from({ length: 8 }, (_, i) => `<rect x="${66 + (i % 4) * 72}" y="${404 + Math.floor(i / 4) * 66}" width="44" height="40" rx="3" fill="${night ? (i === 5 ? '#ffd36b' : '#4A4A4A') : '#0065ae'}" opacity=".85"/>`).join('')}
<rect x="182" y="500" width="36" height="60" fill="#0065ae"/>
<path d="M300 330V270" stroke="#4A4A4A" stroke-width="4"/><path d="M300 270L340 282L300 294Z" fill="#68b022"/>
</g>
${trees()}
<path d="M0 640C400 620 800 660 1200 630S1500 640 1600 636V900H0Z" fill="${grassNear}"/>
${flowers(30 + Math.round(fill * 0.9), night)}
${fields()}
${people}
</svg>`
}

// What the desktop backdrop shows, for screen readers.
export const alt =
  'Bewegtes Lernen auf der Schulwiese: links das Schulhaus, Bäume am Rand, Zahlenfelder von 1 bis 10 in den Farben des Gütesiegels mit hüpfenden Kindern, ein Kind auf dem Wackelbrett, eines auf dem Sitzball und eine Lehrkraft mit Klemmbrett'
