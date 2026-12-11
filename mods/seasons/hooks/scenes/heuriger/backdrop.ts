// The Heuriger on the desktop: a summer evening over vineyard hills, the
// whitewashed house, the gate with its Buschen, a chestnut tree, string
// lights, and wooden tables with guests along the bottom.
// Motion is slow CSS only; with reduced motion everything rests in place.
import { hash } from '../cells'
import type { Backdrop } from '../types'
import { seated, timeOf } from './band'

const r1 = (n: number): number => Math.round(n * 10) / 10

const STYLE = `<style>
.tw{animation:tw 8s ease-in-out infinite alternate}
.tw2{animation:tw 8s ease-in-out -4s infinite alternate}
@keyframes tw{to{opacity:.3}}
.gl{animation:gl 6s ease-in-out infinite alternate}
.gl2{animation:gl 6s ease-in-out -3s infinite alternate}
@keyframes gl{to{opacity:.55}}
.ff{animation:ff 9s ease-in-out infinite alternate}
@keyframes ff{0%{opacity:.1;transform:translate(0,0)}50%{opacity:.9}100%{opacity:.2;transform:translate(18px,-14px)}}
.sw{transform-box:fill-box;transform-origin:50% 0;animation:sw 7s ease-in-out infinite alternate}
@keyframes sw{from{transform:rotate(-3deg)}to{transform:rotate(3deg)}}
.nt{animation:nt 12s linear infinite;opacity:0}
@keyframes nt{0%{opacity:0;transform:translateY(0)}20%{opacity:.8}100%{opacity:0;transform:translateY(-80px)}}
@media (prefers-reduced-motion: reduce){
.tw,.tw2,.gl,.gl2,.sw{animation:none}
.ff{animation:none;opacity:.5}
.nt{animation:none;opacity:0}
}
</style>`

// lit: lights, lamps and windows glow; open: guests, wine and music.
type Look = { sky: string[]; hill: string[]; vine: string; wall: string; lit: boolean; open: boolean; stars: number }

const LOOKS: Record<'day' | 'dusk' | 'night' | 'closed', Look> = {
  day: {
    sky: ['#35598a', '#4f74a3', '#6f93bb', '#9dbbd8', '#c4d7df'],
    hill: ['#5a7a6a', '#3f6a48', '#355f3a'],
    vine: '#5a9a4e',
    wall: '#ece2c6',
    lit: false,
    open: true,
    stars: 0,
  },
  dusk: {
    sky: ['#1f2442', '#2c2a4c', '#46385a', '#6a4a5e', '#8a5a58'],
    hill: ['#3a4a52', '#2f4a3a', '#264030'],
    vine: '#4f8a46',
    wall: '#e2d6b8',
    lit: true,
    open: true,
    stars: 30,
  },
  night: {
    sky: ['#1b2138', '#20283f', '#262f4a', '#2c3653', '#303a58'],
    hill: ['#252f48', '#1f3428', '#1a2e22'],
    vine: '#2f5a2e',
    wall: '#a89c80',
    lit: true,
    open: true,
    stars: 80,
  },
  closed: {
    sky: ['#1b2138', '#20283f', '#262f4a', '#2c3653', '#303a58'],
    hill: ['#252f48', '#1f3428', '#1a2e22'],
    vine: '#2f5a2e',
    wall: '#8e8470',
    lit: false,
    open: false,
    stars: 90,
  },
}

const sky = (look: Look): string => {
  const stops = look.sky.map((c, i) => `<stop offset="${r1(i / (look.sky.length - 1))}" stop-color="${c}"/>`).join('')

  return `<defs><linearGradient id="hs" x1="0" y1="0" x2="0" y2="1">${stops}</linearGradient>
<radialGradient id="hg"><stop offset="0" stop-color="#ffd36b" stop-opacity=".55"/><stop offset="1" stop-color="#ffd36b" stop-opacity="0"/></radialGradient>
<pattern id="hv" width="22" height="12" patternUnits="userSpaceOnUse" patternTransform="rotate(-8)"><path d="M0 9h22" stroke="${look.vine}" stroke-width="4" stroke-dasharray="3 2"/></pattern></defs>
<rect width="1600" height="620" fill="url(#hs)"/>`
}

const stars = (look: Look): string =>
  Array.from({ length: look.stars }, (_, i) => {
    const h = hash(i * 7 + 211)
    const x = h % 1600
    const y = (h >>> 11) % 380
    const cls = i % 3 === 0 ? ' class="tw"' : i % 3 === 1 ? ' class="tw2"' : ''

    return `<circle cx="${x}" cy="${y}" r="${r1(0.8 + ((h >>> 21) % 3) * 0.5)}"${cls}/>`
  }).join('')

// A rolling hill line from left to right.
const hill = (base: number, amp: number, seed: number): string => {
  let d = `M0 ${base}`

  for (let x = 0; x <= 1600; x += 100) {
    const y = base - amp * Math.sin((x + seed) / 260) - (hash(x + seed) % 14)

    d += `L${x} ${r1(y)}`
  }

  return `${d}L1600 900L0 900Z`
}

// The house on the right: whitewashed wall, red roof, lit windows, the sign.
const house = (look: Look): string => {
  const win = look.lit ? '#ffd36b' : '#4a4038'
  const glow = look.lit ? `<ellipse cx="1365" cy="700" rx="200" ry="80" fill="url(#hg)" class="gl"/>` : ''

  return `${glow}<path d="M1200 620L1365 540L1530 620Z" fill="#a33a3a"/><path d="M1200 620H1530" stroke="#7a2a2a" stroke-width="6"/>
<rect x="1215" y="620" width="300" height="190" fill="${look.wall}"/>
<rect x="1470" y="550" width="22" height="48" fill="#8a3030"/>
<g fill="${win}"><rect x="1240" y="650" width="44" height="52" rx="3"/><rect x="1440" y="650" width="44" height="52" rx="3"/></g>
<g stroke="#5a3418" stroke-width="3" fill="none"><path d="M1262 650v52M1240 676h44M1462 650v52M1440 676h44"/></g>
<rect x="1340" y="700" width="52" height="110" rx="4" fill="#3a2212"/>
<rect x="1318" y="640" width="96" height="30" rx="4" fill="#5a3418"/>
<text x="1366" y="661" fill="#e3b23c" font-family="Georgia,serif" font-size="17" text-anchor="middle">Heuriger</text>`
}

// The gate on the left with a lantern and the Buschen hung over it.
const gate = (look: Look): string => {
  const lamp = look.lit ? '#ffb347' : '#5a4a3a'
  const halo = look.lit ? `<circle cx="276" cy="583" r="60" fill="url(#hg)" class="gl2"/>` : ''

  return `<g fill="#4a2c14"><rect x="120" y="560" width="18" height="260"/><rect x="300" y="560" width="18" height="260"/><rect x="104" y="548" width="230" height="16" rx="4"/></g>
${halo}<g class="sw"><path d="M210 564v20" stroke="#3a2212" stroke-width="3"/>
${buschen()}<path d="M198 586h24" stroke="#e3b23c" stroke-width="6"/></g>
<path d="M276 564v8" stroke="#3a2212" stroke-width="2"/><rect x="268" y="572" width="16" height="22" rx="3" fill="${lamp}"/>
<path d="M266 572h20M266 594h20" stroke="#3a2212" stroke-width="3" stroke-linecap="round"/>`
}

// The Buschen: a bundle of pine twigs, tied at the top, hanging down.
const buschen = (): string => {
  let twigs = ''

  for (let i = 0; i < 22; i += 1) {
    const h = hash(i + 400)
    const a = ((i / 21) - 0.5) * 1.5
    const len = 50 + (h % 40)
    const x = r1(210 + Math.sin(a) * len)
    const y = r1(588 + Math.cos(a) * len)

    twigs += `<path d="M210 588L${x} ${y}" stroke="${i % 3 === 0 ? '#1f5c3a' : i % 3 === 1 ? '#2e8b57' : '#2a6e40'}" stroke-width="${3 + (h >>> 8) % 4}" stroke-linecap="round"/>`
  }

  return `<g fill="none">${twigs}</g>`
}

// A chestnut tree on the far left, its crown over the garden.
const tree = (): string => {
  let leaves = ''

  for (let i = 0; i < 26; i += 1) {
    const h = hash(i + 70)

    leaves += `<circle cx="${(h % 240) - 40}" cy="${330 + ((h >>> 9) % 220)}" r="${40 + ((h >>> 17) % 30)}"/>`
  }

  return `<path d="M30 900V520q10-40 0-90" stroke="#3a2212" stroke-width="34" fill="none"/><g fill="#1f4a2c" opacity=".95">${leaves}</g>`
}

// A sagging string of lights between two points, bulbs glowing slowly.
const garland = (x1: number, y1: number, x2: number, y2: number, sag: number, n: number, lit: boolean): string => {
  const mx = (x1 + x2) / 2
  const my = (y1 + y2) / 2 + sag
  let bulbs = ''

  for (let i = 1; i < n; i += 1) {
    const t = i / n
    const x = (1 - t) * (1 - t) * x1 + 2 * (1 - t) * t * mx + t * t * x2
    const y = (1 - t) * (1 - t) * y1 + 2 * (1 - t) * t * my + t * t * y2

    bulbs += lit
      ? `<g class="${i % 2 ? 'gl' : 'gl2'}"><circle cx="${r1(x)}" cy="${r1(y + 6)}" r="14" fill="url(#hg)"/><circle cx="${r1(x)}" cy="${r1(y + 6)}" r="4.5" fill="#fff4c2"/></g>`
      : `<circle cx="${r1(x)}" cy="${r1(y + 6)}" r="4" fill="#4a4048"/>`
  }

  return `<path d="M${x1} ${y1}Q${r1(mx)} ${r1(my)} ${x2} ${y2}" stroke="#2a2430" stroke-width="2" fill="none"/>${bulbs}`
}

const GUEST = ['#c45ab3', '#2e6fb0', '#d7263d', '#e3b23c', '#2e8b57', '#9fd8ef', '#e6eef5']

// One table with benches; guests and wine by the context fill.
const table = (x: number, t: number, look: Look, full: number): string => {
  let people = ''
  let glasses = ''

  for (let k = 0; k < 4; k += 1) {
    if (!look.open || !seated(t * 4 + k, full)) {
      continue
    }
    const px = x + 10 + k * 52
    const color = GUEST[hash(t * 4 + k) % GUEST.length]
    people += `<g transform="translate(${px} 0)"><path d="M-16 820q0-40 16-42q16 2 16 42Z" fill="${color}"/><circle cy="762" r="13" fill="#e8c0a0"/></g>`
    // A stemmed glass of wine on the table in front of the guest.
    glasses += `<path d="M${px + 13} 777h10q0 11-5 11q-5 0-5-11Z" fill="#a8263a" stroke="#fff4c2" stroke-opacity=".5"/><path d="M${px + 18} 788v9M${px + 14} 797.5h8" stroke="#e6eef5" stroke-width="1.5"/>`
  }
  // A white jug of wine and a Brettljause (board with bread and cheese).
  const jug = `<path d="M${x + 88} 772h16l2 5v19q0 2-2 2h-16q-2 0-2-2v-19Z" fill="#e2d6b8"/><path d="M${x + 106} 778q8 0 8 8t-8 8" stroke="#e2d6b8" stroke-width="3" fill="none"/><path d="M${x + 86} 781h20" stroke="#5a7ab0" stroke-width="2"/>`
  const board = `<rect x="${x + 34}" y="793" width="38" height="5" rx="2" fill="#b07a42"/><path d="M${x + 38} 793q8-10 16 0Z" fill="#c08a4a"/><path d="M${x + 56} 793h12l-6-8Z" fill="#f0c860"/>`

  return `<g><rect x="${x - 20}" y="822" width="230" height="10" fill="#6b4424"/>${people}
<rect x="${x - 10}" y="798" width="210" height="12" rx="2" fill="#8a5a32"/><path d="M${x} 810v60M${x + 190} 810v60" stroke="#6b4424" stroke-width="8"/>
${look.open ? jug + board + glasses : ''}</g>`
}

// Gravel and tufts of grass in the garden.
const gravel = (): string => {
  let d = ''

  for (let i = 0; i < 160; i += 1) {
    const h = hash(i + 600)

    d += `M${h % 1600} ${770 + ((h >>> 11) % 125)}h${2 + ((h >>> 20) % 4)}`
  }

  return `<path d="${d}" stroke="#3a4232" stroke-width="3" stroke-linecap="round"/>`
}

// Fireflies drifting over the vineyard and the garden.
const fireflies = (n: number): string =>
  Array.from({ length: n }, (_, i) => {
    const h = hash(i * 31 + 5)
    const x = h % 1600
    const y = 560 + ((h >>> 12) % 200)

    return `<circle cx="${x}" cy="${y}" r="2.4" class="ff" style="animation-delay:-${(h >>> 20) % 9}s"/>`
  }).join('')

// Notes rising from the accordion player.
const notes = (x: number): string =>
  [0, 4, 8]
    .map((d, i) => `<text x="${x + i * 14}" y="740" class="nt" style="animation-delay:-${d}s" font-size="22">${i % 2 ? '♫' : '♪'}</text>`)
    .join('')

export const backdrop: Backdrop = input => {
  const time = timeOf(input.local)
  const look = LOOKS[time]
  const moon = time === 'dusk' || time === 'day' ? '' : `<path d="M1440 216a34 34 0 1 0 34 50a27 27 0 1 1 -34 -50Z" fill="#fff4c2" opacity=".9"/>`
  const tables = [420, 700, 960].map((x, t) => table(x, t, look, input.fill)).join('')
  const player = look.open
    ? `<g transform="translate(655 0)"><path d="M-14 822q0-44 14-46q14 2 14 46Z" fill="#2e2e3a"/><circle cy="762" r="13" fill="#e8c0a0"/><rect x="-16" y="784" width="32" height="20" rx="3" fill="#d7263d"/><path d="M-8 784v20M0 784v20M8 784v20" stroke="#fff4c2" stroke-width="1.5"/></g><g fill="#fff4c2">${notes(663)}</g>`
    : ''

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1600 900" preserveAspectRatio="xMidYMid slice">${STYLE}
${sky(look)}
<g fill="#fff4c2">${stars(look)}</g>${moon}
<path d="${hill(500, 30, 40)}" fill="${look.hill[0]}"/>
<path d="${hill(560, 40, 400)}" fill="${look.hill[1]}"/><path d="${hill(560, 40, 400)}" fill="url(#hv)" opacity=".9"/>
<path d="${hill(640, 26, 900)}" fill="${look.hill[2]}"/><path d="${hill(640, 26, 900)}" fill="url(#hv)" opacity=".7"/>
<rect y="760" width="1600" height="140" fill="#1e2a20"/>${gravel()}
${tree()}
${house(look)}
${gate(look)}
${garland(-20, 80, 1620, 70, 90, 34, look.lit)}
${garland(318, 560, 1200, 600, 60, 18, look.lit)}
${tables}${player}
<g fill="#e8f07a">${time === 'day' ? '' : fireflies(time === 'closed' ? 18 : 12)}</g>
</svg>`
}

export const alt = 'A Heuriger garden on a summer evening: string lights, wooden tables with guests and wine, vineyard hills, the whitewashed house and the Buschen over the gate'
