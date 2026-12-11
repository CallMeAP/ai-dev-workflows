import { hash } from '../cells'
import type { Backdrop } from '../types'
import { lightOf } from './band'

// Weinlese on the desktop: a vineyard on rolling hills in golden light.
// A table with glasses of Sturm on the left, baskets of grapes, a tractor
// with a trailer full of grapes on the right, starlings and falling leaves.
// At night: the moon, stars and a lantern on the table.

const r1 = (n: number): number => Math.round(n * 10) / 10

// The top edge of the vineyard hill.
const edge = (x: number): number => 650 - 30 * Math.sin(x * 0.0035 + 0.4) - 12 * Math.sin(x * 0.009 + 1)

const hillPath = (top: (x: number) => number): string => {
  const points: string[] = []

  for (let x = 0; x <= 1600; x += 40) {
    points.push(`${x},${r1(top(x))}`)
  }

  return `M${points.join(' L')} L1600,900 L0,900 Z`
}

// Vine rows run down the hill towards the viewer, dashed so they read as stocks.
const vineRows = (): string => {
  const parts: string[] = []

  for (let x = -400; x <= 2000; x += 70) {
    const top = x < 0 ? edge(0) : x > 1600 ? edge(1600) : edge(x)

    parts.push(`<path d="M${x},${r1(top + 6)} L${r1(x * 0.6 + 330)},900"/>`)
  }

  return parts.join('')
}

const stars = (): string =>
  Array.from({ length: 70 }, (_, i) => {
    const h = hash(i * 11 + 5)

    return `<circle cx="${h % 1600}" cy="${(h >>> 11) % 480}" r="${1 + ((h >>> 21) % 3) * 0.4}"${i % 4 === 0 ? ' class="tw"' : ''}/>`
  }).join('')

// A grape bunch: rows of berries narrowing downwards, origin at the stem.
const BUNCH =
  '<g id="bunch"><path d="M0,0 L0,-8" stroke="#4a2c14" stroke-width="2"/>' +
  [[-9, 6], [0, 6], [9, 6], [-5, 14], [5, 14], [-9, 14], [9, 14], [0, 22], [-5, 22], [5, 22], [0, 30]]
    .map(([x, y]) => `<circle cx="${x}" cy="${y}" r="5.5"/>`)
    .join('') +
  '</g>'

// A vine leaf in one of four autumn colours.
const LEAF_COLOURS = ['#6b7a2e', '#b08a2a', '#c9a23a', '#a8462e'] as const
const leaf = (x: number, y: number, s: number, i: number): string =>
  `<path transform="translate(${r1(x)},${r1(y)}) rotate(${(hash(i * 7) % 90) - 45}) scale(${s})" fill="${LEAF_COLOURS[i % 4]}" d="M0,0 L-14,-6 L-10,-16 L-18,-24 L-6,-24 L0,-34 L6,-24 L18,-24 L10,-16 L14,-6 Z"/>`

// A vine stock up close: a twisted trunk, a wire, leaves and bunches.
const vine = (x: number, y: number): string => {
  const parts = [`<path d="M${x},${y} q-8,-60 4,-110 q10,-30 -4,-60" fill="none" stroke="#4a2c14" stroke-width="10" stroke-linecap="round"/>`]

  for (let i = 0; i < 9; i += 1) {
    const h = hash(x + i * 31)

    parts.push(leaf(x - 60 + (h % 120), y - 150 - ((h >>> 8) % 80), 1.4, i + x))
  }
  parts.push(`<g fill="#5b2a6a"><use href="#bunch" x="${x - 30}" y="${y - 150}"/><use href="#bunch" x="${x + 26}" y="${y - 138}"/></g>`)

  return parts.join('')
}

// The table with two glasses of Sturm and a jug; a Buschen (pine bunch)
// hangs from a pole above it. Origin at the table's left foot.
const TABLE =
  '<path d="M-60,-300 L-60,40" stroke="#4a2c14" stroke-width="8"/><path d="M-60,-290 L10,-290" stroke="#4a2c14" stroke-width="6"/>' +
  '<g fill="#2e5a34"><ellipse cx="10" cy="-262" rx="20" ry="26"/><ellipse cx="-2" cy="-250" rx="14" ry="18"/><ellipse cx="22" cy="-246" rx="12" ry="16"/></g>' +
  '<rect x="-20" y="-110" width="250" height="16" rx="3" fill="#7a4a2a"/><rect x="-10" y="-94" width="12" height="94" fill="#5a3a1a"/><rect x="200" y="-94" width="12" height="94" fill="#5a3a1a"/>' +
  // Two glasses of cloudy Sturm with a pale top, and a jug; scaled to fit the table.
  '<g transform="translate(20,-110) scale(.6) translate(0,110)"><g><path d="M40,-170 L44,-110 L74,-110 L78,-170 Z" fill="#e8c46a" opacity=".9"/><path d="M40,-170 L78,-170 L77,-160 L41,-160 Z" fill="#f6e3a8"/><path d="M40,-176 L44,-110 L74,-110 L78,-176" fill="none" stroke="#f3ead2" stroke-width="2.5" opacity=".7"/></g>' +
  '<g><path d="M100,-160 L103,-110 L127,-110 L130,-160 Z" fill="#e8c46a" opacity=".9"/><path d="M100,-160 L130,-160 L129,-152 L101,-152 Z" fill="#f6e3a8"/><path d="M100,-166 L103,-110 L127,-110 L130,-166" fill="none" stroke="#f3ead2" stroke-width="2.5" opacity=".7"/></g>' +
  '<path d="M160,-200 Q150,-200 152,-186 Q140,-160 150,-112 L198,-112 Q208,-160 196,-186 Q198,-200 188,-200 Z" fill="#c9b48a"/><path d="M198,-180 Q218,-172 202,-140" fill="none" stroke="#c9b48a" stroke-width="6"/>' +
  '<path d="M152,-170 L196,-170" stroke="#7a3a8a" stroke-width="4"/></g>' +
  '<use href="#bunch" x="-4" y="-124" fill="#5b2a6a"/>'

// A lantern standing on the table top (y 770), right of the jug.
const LANTERN =
  '<circle class="fl" cx="310" cy="745" r="210" fill="url(#lantern)"/>' +
  '<path d="M298,770 L322,770 L320,764 L300,764 Z" fill="#3a2212"/><path d="M301,764 L319,764 L317,738 L303,738 Z" fill="#ffd36b"/>' +
  '<path d="M299,738 L321,738 L310,728 Z" fill="#3a2212"/><path d="M306,728 Q310,720 314,728" fill="none" stroke="#3a2212" stroke-width="2"/>'

// A harvest basket (Butte) with a heap of grapes. Origin at the bottom middle.
const BASKET =
  '<g id="basket"><g fill="#5b2a6a">' +
  [[-30, -78], [-14, -86], [2, -88], [18, -84], [32, -76], [-22, -70], [8, -74], [26, -68]]
    .map(([x, y]) => `<circle cx="${x}" cy="${y}" r="11"/>`)
    .join('') +
  '</g><path d="M-48,-72 L-38,0 L38,0 L48,-72 Z" fill="#a0703a"/>' +
  '<path d="M-46,-56 L46,-56 M-44,-38 L44,-38 M-42,-20 L42,-20 M-24,-72 L-20,0 M0,-72 L0,0 M24,-72 L20,0" stroke="#7a4f24" stroke-width="3"/></g>'

// The tractor faces left; its trailer of grapes follows on the right. The
// heap grows as the context fills. Origin at the ground under the rear wheel.
const tractor = (fill: number): string => {
  const heap = r1(20 + (Math.max(0, Math.min(100, fill)) / 100) * 46)
  const berries: string[] = []

  for (let i = 0; i < 26; i += 1) {
    const h = hash(i * 13 + 1)
    const x = 150 + (h % 210)
    const y = -96 - ((h >>> 8) % 1000) / 1000 * heap * (1 - Math.abs(x - 255) / 140)

    berries.push(`<circle cx="${x}" cy="${r1(y)}" r="12"/>`)
  }

  return (
    // The trailer.
    `<path d="M140,-96 Q255,${-96 - heap * 1.4} 370,-96 Z" fill="#4a1f55"/><g fill="#6a2c7a">${berries.join('')}</g>` +
    '<rect x="136" y="-100" width="238" height="44" rx="4" fill="#8a5a2e"/><path d="M136,-86 L374,-86 M136,-72 L374,-72" stroke="#6a4220" stroke-width="3"/>' +
    '<path d="M60,-60 L140,-66" stroke="#3a2a1a" stroke-width="6"/><circle cx="210" cy="-30" r="30" fill="#2a2420"/><circle cx="210" cy="-30" r="11" fill="#8a8a8a"/>' +
    '<circle cx="310" cy="-30" r="30" fill="#2a2420"/><circle cx="310" cy="-30" r="11" fill="#8a8a8a"/>' +
    // The tractor.
    '<path d="M-150,-60 L-150,-110 L-40,-120 L-40,-176 L50,-176 L56,-60 Z" fill="#b8322e"/><path d="M-30,-168 L40,-168 L44,-120 L-30,-120 Z" fill="#cfe3ea" opacity=".55"/>' +
    '<path d="M-48,-182 L58,-182" stroke="#8a2420" stroke-width="10" stroke-linecap="round"/><path d="M-120,-112 L-120,-160" stroke="#3a3a3a" stroke-width="7"/>' +
    '<path d="M-150,-92 L-60,-96 M-150,-78 L-60,-80" stroke="#8a2420" stroke-width="3"/>' +
    '<circle cy="-56" r="56" fill="#2a2420"/><circle cy="-56" r="22" fill="#d8a33a"/><circle cx="-120" cy="-26" r="26" fill="#2a2420"/><circle cx="-120" cy="-26" r="10" fill="#d8a33a"/>'
  )
}

// Starlings: a loose flock of small V shapes.
const flock = (): string =>
  Array.from({ length: 14 }, (_, i) => {
    const h = hash(i * 17 + 9)
    const x = (h % 260) - 130
    const y = ((h >>> 9) % 90) - 45

    return `<path d="M${x - 7},${y - 4} L${x},${y} L${x + 7},${y - 4}"/>`
  }).join('')

// Leaves drifting down, each on its own slow path.
const fallingLeaves = (): string =>
  Array.from({ length: 7 }, (_, i) => {
    const h = hash(i * 23 + 2)
    const x = [80, 260, 1340, 1500, 640, 1080, 420][i] as number
    const y = 380 + ((h >>> 4) % 200)

    return `<g class="lf" style="animation-delay:-${(h % 18) + i * 3}s">${leaf(x, y, 0.8, i)}</g>`
  }).join('')

export const backdrop: Backdrop = input => {
  const night = lightOf(input.local) === 'night'
  const high = input.local !== null && input.local.hour < 16
  const sunY = high ? 280 : 560
  // Night navy; early afternoon a clear harvest blue going golden low down; from 16:00 the golden evening.
  const sky = night
    ? '<stop offset="0" stop-color="#0d1226"/><stop offset=".55" stop-color="#20283f"/><stop offset=".8" stop-color="#303a58"/>'
    : high
      ? '<stop offset="0" stop-color="#2c4a78"/><stop offset=".45" stop-color="#5a7fa8"/><stop offset=".64" stop-color="#9aa6a6"/><stop offset=".74" stop-color="#d2b07a"/><stop offset=".8" stop-color="#eec272"/>'
      : '<stop offset="0" stop-color="#252a52"/><stop offset=".4" stop-color="#5a4268"/><stop offset=".62" stop-color="#b8705a"/><stop offset=".74" stop-color="#eaa452"/><stop offset=".8" stop-color="#f6c76a"/>'
  // The crescent is the moon disc with a round bite cut out by a mask, so no dark disc shows.
  const lightBits = night
    ? `<g fill="#fff4c2">${stars()}</g><circle cx="1260" cy="190" r="200" fill="url(#halo)"/><circle cx="1260" cy="190" r="46" fill="#f3ead2" mask="url(#crescent)"/>`
    : `<circle class="sun" cx="1240" cy="${sunY}" r="420" fill="url(#sunglow)"/><circle cx="1240" cy="${sunY}" r="56" fill="#ffe7a0"/>`
  const hillFar = night ? '#1f2740' : high ? '#5c5262' : '#9a6a5e'
  const hillMid = night ? '#1c2330' : '#7a6a4a'
  const vineyard = night ? '#1f281e' : '#7d7432'
  const rowColour = night ? '#151d15' : '#4f5a22'
  const ground = night ? '#1a1712' : '#5a4628'

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1600 900" preserveAspectRatio="xMidYMid slice">
<defs><linearGradient id="sky" x1="0" y1="0" x2="0" y2="1">${sky}</linearGradient>
<radialGradient id="sunglow"><stop offset="0" stop-color="#ffe7a0" stop-opacity=".9"/><stop offset=".25" stop-color="#f6b75a" stop-opacity=".45"/><stop offset="1" stop-color="#f6b75a" stop-opacity="0"/></radialGradient>
<radialGradient id="halo"><stop offset=".2" stop-color="#c3c8de" stop-opacity=".25"/><stop offset="1" stop-color="#c3c8de" stop-opacity="0"/></radialGradient>
<radialGradient id="lantern"><stop offset="0" stop-color="#ffb347" stop-opacity=".6"/><stop offset="1" stop-color="#ff8c1a" stop-opacity="0"/></radialGradient>
<linearGradient id="haze" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${night ? '#000' : '#f6c76a'}" stop-opacity="0"/><stop offset="1" stop-color="${night ? '#000' : '#f6c76a'}" stop-opacity="${night ? '0' : '.18'}"/></linearGradient>
<mask id="crescent"><circle cx="1260" cy="190" r="46" fill="#fff"/><circle cx="1280" cy="176" r="40" fill="#000"/></mask>
${BUNCH}${BASKET}</defs>
<style>
.tw{animation:tw 7s ease-in-out infinite alternate}@keyframes tw{to{opacity:.3}}
.sun{animation:sun 14s ease-in-out infinite alternate}@keyframes sun{to{opacity:.8}}
.fly{animation:fly 120s linear -30s infinite}@keyframes fly{from{transform:translateX(0)}to{transform:translateX(-2300px)}}
.lf{animation:lf 22s linear infinite}@keyframes lf{0%{transform:translate(0,-140px);opacity:0}10%{opacity:1}90%{opacity:1}100%{transform:translate(-90px,300px);opacity:0}}
.fl{animation:fl 6s ease-in-out infinite alternate}@keyframes fl{to{opacity:.65}}
@media (prefers-reduced-motion: reduce){.tw,.sun,.fly,.lf,.fl{animation:none}.fly{transform:translateX(-640px)}.lf{opacity:.9}}
</style>
<rect width="1600" height="900" fill="url(#sky)"/>
${night ? '' : lightBits}
<path d="${hillPath(x => 590 - 40 * Math.sin(x * 0.004 + 2) - 16 * Math.sin(x * 0.013))}" fill="${hillFar}"/>
<path d="${hillPath(x => 625 - 26 * Math.sin(x * 0.006 + 0.8))}" fill="${hillMid}"/>
<path d="${hillPath(edge)}" fill="${vineyard}"/>
<g fill="none" stroke="${rowColour}" stroke-width="7" stroke-dasharray="16 9">${vineRows()}</g>
<rect y="560" width="1600" height="340" fill="url(#haze)"/>
<path d="M0,850 Q800,820 1600,850 L1600,900 L0,900 Z" fill="${ground}"/>
${night ? '' : `<g class="fly"><g transform="translate(1720,${high ? 150 : 230})" fill="none" stroke="${high ? "#9a8a8a" : "#2a1e2a"}" stroke-width="3" stroke-linecap="round">${flock()}</g></g>`}
${vine(380, 870)}${vine(1585, 820)}
<g transform="translate(110,880)">${TABLE}</g>
<use href="#basket" x="560" y="884"/><use href="#basket" transform="translate(680,872) scale(.85)"/>
<g transform="translate(1140,880)">${tractor(input.fill)}</g>
${fallingLeaves()}
${night ? `<rect width="1600" height="900" fill="#0d1226" opacity=".45"/>${lightBits}${LANTERN}` : ''}
</svg>`
}

// What the desktop backdrop shows, for screen readers.
export const alt =
  'Weinlese: a vineyard on rolling hills in golden autumn light, a table with glasses of Sturm and a jug, baskets full of grapes, a red tractor with a trailer of grapes, starlings and falling leaves; at night the moon, stars and a lantern'
