import { hash } from '../cells'
import type { Backdrop } from '../types'
import { isNight } from './band'

// April showers on the desktop: a dark park in the evening light. A shower
// falls from a cloud bank, rings spread in the puddles, people walk under
// umbrellas; then the rain fades, the sun breaks through on the left and a
// soft rainbow shows. One slow 72 s loop, CSS only.

const r1 = (n: number): number => Math.round(n * 10) / 10

// Soft rainbow, outside to inside.
const BOW = ['#c4544f', '#d4844a', '#d8c060', '#5ea86a', '#4f80c4', '#8466b8']

// Rain streaks for one tile; the tile repeats over the sky.
const streaks = (count: number, seed: number, len: number): string =>
  Array.from({ length: count }, (_, i) => {
    const h = hash(i * 17 + seed)
    const x = h % 240
    const y = (h >>> 9) % 240

    return `M${x} ${y}l-${r1(len * 0.3)} ${len}`
  }).join('')

// A blossom tree: trunk and a few round crowns, pink on green.
const tree = (x: number, base: number, size: number, seed: number): string => {
  let crowns = ''

  for (let i = 0; i < 6; i += 1) {
    const h = hash(seed * 31 + i)
    const cx = x + ((h % 100) / 100 - 0.5) * size * 1.3
    const cy = base - size * 1.25 + (((h >>> 8) % 100) / 100 - 0.5) * size * 0.7
    const r = size * (0.32 + ((h >>> 16) % 20) / 100)

    crowns += `<circle cx="${r1(cx)}" cy="${r1(cy)}" r="${r1(r)}" fill="${i % 3 === 0 ? '#2f6b45' : i % 3 === 1 ? '#c98aa8' : '#e3a9c2'}" opacity="${i % 3 === 0 ? 0.9 : 0.75}"/>`
  }
  // A few petals on the grass under it.
  let petals = ''
  for (let i = 0; i < 8; i += 1) {
    const h = hash(seed * 97 + i)
    petals += `<circle cx="${r1(x + ((h % 200) - 100) * size * 0.012)}" cy="${r1(base + 4 + ((h >>> 8) % 12))}" r="2" fill="#e8a3c0" opacity=".7"/>`
  }

  return `<path d="M${x - size * 0.07} ${base}L${x - size * 0.04} ${base - size}H${x + size * 0.04}L${x + size * 0.07} ${base}Z" fill="#3a2414"/>
<path d="M${x} ${base - size * 0.6}l${r1(size * 0.3)} -${r1(size * 0.35)}M${x} ${base - size * 0.75}l-${r1(size * 0.28)} -${r1(size * 0.3)}" stroke="#3a2414" stroke-width="${r1(size * 0.05)}"/>
<g class="sw">${crowns}</g>${petals}`
}

// A street lamp with a warm glow.
const lamp = (x: number, base: number, bright: boolean): string => `<circle cx="${x}" cy="${base - 118}" r="70" fill="url(#glow)" opacity="${bright ? 1 : 0.5}"/>
<path d="M${x} ${base}V${base - 110}" stroke="#2a3048" stroke-width="5"/>
<path d="M${x - 10} ${base - 112}h20l-5 -14h-10z" fill="#2a3048"/><circle cx="${x}" cy="${base - 118}" r="5" fill="#ffd36b"/>`

// A walker under an open umbrella, feet at 0,0.
const walker = (id: string, coat: string, brolly: string): string => `<g id="${id}">
<ellipse cx="0" cy="2" rx="18" ry="3" fill="#0d1a2a" opacity=".3"/>
<path d="M-3 -28L-8 0M3 -28L6 0" stroke="#1d2235" stroke-width="5" stroke-linecap="round"/>
<path d="M-9 -30Q-10 -56 0 -60Q10 -56 9 -30Z" fill="${coat}"/>
<circle cx="0" cy="-66" r="7" fill="#e8c4a2"/>
<path d="M4 -52L10 -74V-92" stroke="#2a2a2a" stroke-width="2" fill="none"/>
<path d="M-28 -88Q10 -122 48 -88Q38 -94 29 -88Q19 -95 10 -88Q0 -95 -9 -88Q-19 -94 -28 -88Z" fill="${brolly}"/>
<path d="M10 -112V-116" stroke="#2a2a2a" stroke-width="2"/>
</g>`

// The walkers: [figure, x at rest, y, scale, seconds per crossing].
const WALKERS: [string, number, number, number, number][] = [
  ['w1', 260, 808, 1.05, 110],
  ['w2', 1240, 842, 1.2, 130],
  ['w3', 760, 786, 0.9, 120],
  ['w4', 1460, 800, 1, 140],
]

// Puddles on the path: [cx, cy, rx].
const PUDDLES: [number, number, number][] = [
  [180, 842, 90],
  [560, 812, 70],
  [930, 846, 110],
  [1330, 818, 80],
  [1500, 846, 60],
]

export const backdrop: Backdrop = ({ fill, local }) => {
  const night = isNight(local)
  // Puddles grow a little as the context fills.
  const grow = 1 + fill / 250
  const puddles = PUDDLES.map(([cx, cy, rx], i) => {
    const w = r1(rx * grow)
    const rings = [0, 1, 2]
      .map(k => {
        const h = hash(i * 7 + k)
        const x = r1(cx + ((h % 100) / 100 - 0.5) * w)

        return `<ellipse class="rp" cx="${x}" cy="${cy}" rx="16" ry="4" style="animation-delay:-${r1((h >>> 8) % 50 / 10)}s;transform-origin:${x}px ${cy}px"/>`
      })
      .join('')

    return `<ellipse cx="${cx}" cy="${cy}" rx="${w}" ry="${r1(w * 0.16)}" fill="url(#pud)"/><g class="wet">${rings}</g>`
  }).join('')

  const walkers = WALKERS.map(([id, x, y, scale, secs]) => {
    const done = (900 - (x - 800)) / 1800
    const delay = r1(done * secs)

    return `<g transform="translate(800 ${y})"><g class="wk" style="--x:${x - 800}px;animation-duration:${secs}s;animation-delay:-${delay}s"><use href="#${id}" transform="scale(${scale})"/></g></g>`
  }).join('')

  const bow = BOW.map((c, i) => `<path d="M${560 + i * 9} 760A${590 - i * 9} ${470 - i * 9} 0 0 1 ${1740 - i * 9} 760" stroke="${c}"/>`).join('')

  // Round bumps along the cloud bank's lower edge.
  const puffs = Array.from({ length: 14 }, (_, i) => {
    const h = hash(i + 801)
    const x = 330 + i * 98 + (h % 40)

    return `<circle cx="${x}" cy="${92 + ((h >>> 8) % 22)}" r="${34 + ((h >>> 16) % 26)}" />`
  }).join('')

  const flowers = Array.from({ length: 46 }, (_, i) => {
    const h = hash(i + 501)
    const x = h % 1600
    const y = 890 + ((h >>> 10) % 8)
    const c = ['#9a6ad0', '#e3b23c', '#e6eef5', '#c45ab3'][i % 4]

    return `<path d="M${x} ${y}v-10" stroke="#3f7a4a" stroke-width="2"/><ellipse cx="${x}" cy="${y - 13}" rx="3.5" ry="6" fill="${c}"/>`
  }).join('')

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1600 900" preserveAspectRatio="xMidYMid slice">
<defs>
<linearGradient id="sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#111729"/><stop offset=".6" stop-color="${night ? '#1b2138' : '#222c4a'}"/><stop offset="1" stop-color="${night ? '#303a58' : '#3a4a6c'}"/></linearGradient>
<linearGradient id="lawn" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#1e3527"/><stop offset="1" stop-color="#2c4a34"/></linearGradient>
<linearGradient id="path" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#3a3f4e"/><stop offset="1" stop-color="#4a4f5f"/></linearGradient>
<radialGradient id="pud"><stop offset="0" stop-color="#4f6f94"/><stop offset=".8" stop-color="#2e4a6b"/><stop offset="1" stop-color="#2e4a6b" stop-opacity="0"/></radialGradient>
<radialGradient id="glow"><stop offset="0" stop-color="#ffd36b" stop-opacity=".5"/><stop offset="1" stop-color="#ffd36b" stop-opacity="0"/></radialGradient>
<radialGradient id="sun"><stop offset="0" stop-color="${night ? '#fff4c2' : '#ffe08a'}" stop-opacity=".55"/><stop offset="1" stop-color="#ffe08a" stop-opacity="0"/></radialGradient>
<pattern id="rainA" width="240" height="240" patternUnits="userSpaceOnUse"><path d="${streaks(26, 1, 22)}" stroke="#8fb0d8" stroke-width="1.4" opacity=".45"/></pattern>
<pattern id="rainB" width="240" height="240" patternUnits="userSpaceOnUse"><path d="${streaks(20, 2, 14)}" stroke="#8fb0d8" stroke-width="1" opacity=".35"/></pattern>
${walker('w1', '#a33a3a', '#2e6fa8')}
${walker('w2', '#355c9a', '#e3b23c')}
${walker('w3', '#2e8b57', '#c45ab3')}
${walker('w4', '#c98a2e', '#3f8f6f')}
<linearGradient id="ray" gradientUnits="userSpaceOnUse" x1="200" y1="170" x2="760" y2="520"><stop offset="0" stop-color="#ffe08a" stop-opacity=".07"/><stop offset="1" stop-color="#ffe08a" stop-opacity="0"/></linearGradient>
</defs>
<style>
.rain{animation:rain 72s ease-in-out infinite}
@keyframes rain{0%,50%{opacity:1}62%,92%{opacity:0}100%{opacity:1}}
.ra{animation:fall 3.2s linear infinite}.rb{animation:fall 4.6s linear infinite}
@keyframes fall{from{transform:translate(72px,-240px)}to{transform:translate(0,0)}}
.bow{animation:bow 72s ease-in-out infinite}
@keyframes bow{0%,55%{opacity:0}68%,88%{opacity:.4}100%{opacity:0}}
.sunny{animation:sunny 72s ease-in-out infinite}
@keyframes sunny{0%,50%{opacity:.15}65%,90%{opacity:1}100%{opacity:.15}}
.cl{animation:cl 72s ease-in-out infinite}
@keyframes cl{0%,50%{transform:translateX(0);opacity:1}70%,90%{transform:translateX(320px);opacity:.35}100%{transform:translateX(0);opacity:1}}
.wet{animation:rain 72s ease-in-out infinite}
.rp{fill:none;stroke:#b8d4ee;stroke-width:1.4;animation:rp 5s ease-out infinite}
@keyframes rp{from{transform:scale(.2);opacity:.9}to{transform:scale(1.6);opacity:0}}
.wk{animation:wk 120s linear infinite}
@keyframes wk{from{transform:translateX(900px)}to{transform:translateX(-900px)}}
.sw{animation:sw 9s ease-in-out infinite alternate}
@keyframes sw{to{transform:translateX(3px)}}
@media (prefers-reduced-motion: reduce){.rain,.ra,.rb,.bow,.sunny,.cl,.wet,.rp,.wk,.sw{animation:none}.rain{opacity:.25}.bow{opacity:.35}.sunny{opacity:.9}.rp{opacity:.5}.wk{transform:translateX(var(--x))}}
</style>
<rect width="1600" height="900" fill="url(#sky)"/>
<g class="sunny">
<circle cx="200" cy="170" r="260" fill="url(#sun)"/>
${night
    ? ''
    : `<circle cx="200" cy="170" r="40" fill="#ffd36b" opacity=".85"/>
<path d="M220 200L700 520L620 600ZM200 210L420 640L330 650ZM240 180L860 380L820 450Z" fill="url(#ray)"/>`}
</g>
${night ? '<circle class="sunny" cx="200" cy="170" r="34" fill="#fff4c2"/>' : ''}
${night ? '' : `<g class="bow" fill="none" stroke-width="10" opacity=".4">${bow}</g>`}
<g class="cl" fill="#2b3249">
<path d="M-40 0H1660V110Q1560 150 1470 120Q1400 170 1300 130Q1210 175 1120 128Q1030 160 940 120Q840 165 760 118Q680 150 600 112Q500 140 420 100Q330 60 300 100Q250 104 244 70Q206 64 214 30Q190 0 140 0Z"/>
${puffs}
</g>
<path d="M0 640Q120 600 260 622Q420 590 560 626Q720 598 880 630Q1040 596 1200 624Q1360 592 1600 620V700H0Z" fill="#17291f"/>
<rect y="660" width="1600" height="240" fill="url(#lawn)"/>
<path d="M0 790Q400 760 800 790T1600 780V866Q800 874 0 864Z" fill="url(#path)"/>
${puddles}
${tree(90, 700, 150, 1)}${tree(1490, 690, 170, 2)}${tree(330, 680, 100, 3)}${tree(1280, 676, 96, 4)}
${lamp(470, 760, night)}${lamp(1130, 760, night)}
<path d="M640 742h120M640 730h120" stroke="#8b5a2b" stroke-width="6"/><path d="M650 760v-30M750 760v-30" stroke="#3a2212" stroke-width="5"/>
<g>${walkers}</g>
${flowers}
<g class="rain"><g class="rb"><rect x="-80" y="0" width="1780" height="1140" fill="url(#rainB)"/></g><g class="ra"><rect x="-80" y="0" width="1780" height="1140" fill="url(#rainA)"/></g></g>
</svg>`
}

// What the desktop backdrop shows, for screen readers.
export const alt = 'April showers in a park: rain falls on blossom trees, puddles ripple and people walk under umbrellas, then the sun breaks through and a soft rainbow shows'
