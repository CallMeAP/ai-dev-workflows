import { hash } from '../cells'
import type { Backdrop } from '../types'
import { isNight } from './band'

// Rainy October day on the desktop: an old city street in the rain. Tall
// houses at the edges with lit windows and shop fronts, a far spire in the
// middle, a red tram that rolls past slowly, people under umbrellas, and
// every light shines back from the wet cobblestones. CSS motion only.

const r1 = (n: number): number => Math.round(n * 10) / 10

const WALLS = ['#4e4658', '#54493c', '#3f4a5c', '#56443f', '#45503f', '#4a4f63']
const ROOFS = ['#5a3434', '#363d52', '#4a3a30']
const AWNINGS = ['#8a2f35', '#2e5e4a', '#6a4a7a', '#7a5a2a']

// Rain streaks for one tile; the tile repeats over the sky.
const streaks = (count: number, seed: number, len: number): string =>
  Array.from({ length: count }, (_, i) => {
    const h = hash(i * 17 + seed)

    return `M${h % 240} ${(h >>> 9) % 240}l-${r1(len * 0.2)} ${len}`
  }).join('')

// The houses: [x, width, top]. Tall at the edges, the middle stays open.
const HOUSES: [number, number, number][] = [
  [-20, 170, 130],
  [150, 150, 210],
  [300, 140, 280],
  [440, 120, 360],
  [1050, 120, 350],
  [1170, 140, 270],
  [1310, 150, 190],
  [1460, 160, 120],
]

// One house: wall, roof, rows of windows, and a lit shop on the ground floor.
const house = ([x, w, top]: [number, number, number], i: number, night: boolean): string => {
  const h = hash(i + 900)
  const wall = WALLS[h % WALLS.length]
  const roof = ROOFS[(h >>> 4) % ROOFS.length]
  const ground = 640
  const gable = (h >>> 8) % 2 === 0
  let out = `<rect x="${x}" y="${top}" width="${w}" height="${ground + 60 - top}" fill="${wall}"/>`

  out += gable
    ? `<path d="M${x - 6} ${top}L${x + w / 2} ${top - 46}L${x + w + 6} ${top}Z" fill="${roof}"/>`
    : `<rect x="${x - 6}" y="${top - 14}" width="${w + 12}" height="14" fill="${roof}"/><rect x="${x + w * 0.7}" y="${top - 40}" width="14" height="26" fill="#2a2430"/>`
  // A cornice line under every floor.
  for (let y = top + 70; y < ground - 20; y += 70) {
    out += `<rect x="${x}" y="${y - 4}" width="${w}" height="3" fill="#000" opacity=".15"/>`
  }
  // Windows: three per floor, lit at random (more at night).
  for (let y = top + 18; y < ground - 50; y += 70) {
    for (let k = 0; k < 3; k += 1) {
      const wx = x + w * (0.14 + k * 0.29)
      const lit = hash(i * 97 + y + k) % 100 < (night ? 55 : 18)

      out += `<rect x="${r1(wx)}" y="${y}" width="${r1(w * 0.16)}" height="34" rx="2" fill="${lit ? 'url(#win)' : '#262b3b'}"/>`
    }
  }
  // Ground floor: awning, glowing shop window and a door.
  const aw = AWNINGS[(h >>> 12) % AWNINGS.length]
  out += `<rect x="${x + 8}" y="${ground - 2}" width="${w * 0.62}" height="52" fill="${night ? '#e0a64a' : '#a8946a'}" opacity=".9"/>
<path d="M${x + 4} ${ground - 4}h${r1(w * 0.62 + 8)}l-8 -16h${r1(-w * 0.62 + 8)}z" fill="${aw}"/>
<rect x="${r1(x + w * 0.74)}" y="${ground + 4}" width="${r1(w * 0.18)}" height="56" fill="#2a1a10"/>`

  return out
}

// A street lamp: post, lantern, a soft glow (weaker by day).
const lamp = (x: number, night: boolean): string => `<circle cx="${x}" cy="540" r="90" fill="url(#glow)"${night ? '' : ' opacity=".45"'}/>
<path d="M${x} 706V548" stroke="#22283a" stroke-width="6"/><path d="M${x - 12} 548h24l-6 -18h-12z" fill="#22283a"/><circle cx="${x}" cy="540" r="6" fill="#ffd36b"/>`

// A walker under an open umbrella, feet at 0,0.
const walker = (id: string, coat: string, brolly: string): string => `<g id="${id}">
<path d="M-3 -28L-8 0M3 -28L6 0" stroke="#1d2235" stroke-width="5" stroke-linecap="round"/>
<path d="M-9 -30Q-10 -56 0 -60Q10 -56 9 -30Z" fill="${coat}"/>
<circle cx="0" cy="-66" r="7" fill="#e8c4a2"/>
<path d="M4 -52L10 -74V-92" stroke="#2a2a2a" stroke-width="2" fill="none"/>
<path d="M-28 -88Q10 -122 48 -88Q38 -94 29 -88Q19 -95 10 -88Q0 -95 -9 -88Q-19 -94 -28 -88Z" fill="${brolly}"/>
</g>`

// The tram, front at 0, wheels on the rail at y 0.
const tram = (night: boolean): string => {
  let windows = ''
  for (let x = 40; x < 470; x += 54) {
    windows += `<rect x="${x}" y="-108" width="40" height="44" rx="4" fill="${night ? '#f0d48a' : '#8fa3b8'}"/>`
  }

  return `<g id="tram">
<path d="M520 -14V-122Q520 -128 512 -128H40Q8 -128 2 -96L0 -14Z" fill="#b8262f"/>
<rect x="0" y="-58" width="520" height="14" fill="#e8e0c8"/>
${windows}
<rect x="10" y="-112" width="26" height="18" rx="2" fill="#1a1a22"/><text x="23" y="-98" font-family="sans-serif" font-size="14" font-weight="bold" fill="#e3b23c" text-anchor="middle">D</text>
<circle cx="10" cy="-28" r="6" fill="#fff4c2"/>
<rect x="0" y="-14" width="520" height="10" fill="#1e1e26"/>
<path d="M240 -128L290 -176L262 -222M248 -222H278" stroke="#6b7388" stroke-width="3" fill="none"/>
</g>`
}

// The walkers: [figure, x at rest, y, scale, seconds per crossing].
const WALKERS: [string, number, number, number, number][] = [
  ['w1', 300, 712, 0.68, 120],
  ['w2', 1250, 716, 0.71, 140],
  ['w3', 700, 708, 0.65, 130],
  ['w1', 1500, 714, 0.68, 150],
]

export const backdrop: Backdrop = ({ fill, local }) => {
  const night = isNight(local)
  // Puddles spread a little as the context fills.
  const grow = 1 + fill / 200

  const houses = HOUSES.map((h, i) => house(h, i, night)).join('')

  // Light from shops and lamps, mirrored on the wet cobbles.
  const glows = [...HOUSES.map(([x, w]) => x + 8 + w * 0.31), 560, 990].map((cx, i) => {
    const w = i < HOUSES.length ? 70 : 34

    return `<ellipse class="sh" cx="${r1(cx)}" cy="736" rx="${w / 2}" ry="${130 + (hash(i) % 30)}" fill="url(#refl)" style="animation-delay:-${hash(i + 5) % 6}s"/>`
  }).join('')

  const puddles = [180, 520, 860, 1180, 1440].map((cx, i) => {
    const cy = 800 + (hash(i + 30) % 70)
    const rx = r1((60 + (hash(i + 40) % 50)) * grow)

    return `<ellipse cx="${cx}" cy="${cy}" rx="${rx}" ry="${r1(rx * 0.14)}" fill="#2e4a6b" opacity=".8"/><ellipse class="rp" cx="${cx}" cy="${cy}" rx="18" ry="3" style="animation-delay:-${hash(i) % 5}s;transform-origin:${cx}px ${cy}px"/>`
  }).join('')

  const walkers = WALKERS.map(([id, x, y, scale, secs]) => {
    const delay = r1(((900 - (x - 800)) / 1800) * secs)

    return `<g transform="translate(800 ${y})"><g class="wk" style="--x:${x - 800}px;animation-duration:${secs}s;animation-delay:-${delay}s"><use href="#${id}" transform="scale(${scale})"/></g></g>`
  }).join('')

  const far = Array.from({ length: 9 }, (_, i) => {
    const x = 560 + i * 56
    const top = 470 + (hash(i + 70) % 60)

    return `<rect x="${x}" y="${top}" width="58" height="${700 - top}"/>`
  }).join('')

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1600 900" preserveAspectRatio="xMidYMid slice">
<defs>
<linearGradient id="sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${night ? '#121829' : '#232a3d'}"/><stop offset=".6" stop-color="${night ? '#1b2138' : '#262e45'}"/><stop offset="1" stop-color="${night ? '#2c3653' : '#3b4763'}"/></linearGradient>
<linearGradient id="road" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#20263a"/><stop offset="1" stop-color="#2a3145"/></linearGradient>
<radialGradient id="refl"><stop offset="0" stop-color="#ffc861" stop-opacity="${night ? '.4' : '.18'}"/><stop offset=".6" stop-color="#ffc861" stop-opacity="${night ? '.15' : '.07'}"/><stop offset="1" stop-color="#ffc861" stop-opacity="0"/></radialGradient>
<linearGradient id="win" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffd36b"/><stop offset="1" stop-color="#ffb347"/></linearGradient>
<radialGradient id="glow"><stop offset="0" stop-color="#ffd36b" stop-opacity=".45"/><stop offset="1" stop-color="#ffd36b" stop-opacity="0"/></radialGradient>
<pattern id="stones" width="36" height="18" patternUnits="userSpaceOnUse"><rect x="1" y="1" width="16" height="7" rx="3" fill="#323a50"/><rect x="19" y="1" width="16" height="7" rx="3" fill="#2e364b"/><rect x="10" y="10" width="16" height="7" rx="3" fill="#30384e"/><rect x="-8" y="10" width="16" height="7" rx="3" fill="#2c3448"/><rect x="28" y="10" width="16" height="7" rx="3" fill="#2c3448"/></pattern>
<clipPath id="wet"><rect y="732" width="1600" height="168"/></clipPath>
<pattern id="rainA" width="240" height="240" patternUnits="userSpaceOnUse"><path d="${streaks(28, 1, 24)}" stroke="#8fb0d8" stroke-width="1.3" opacity=".4"/></pattern>
<pattern id="rainB" width="240" height="240" patternUnits="userSpaceOnUse"><path d="${streaks(22, 2, 14)}" stroke="#8fb0d8" stroke-width="1" opacity=".3"/></pattern>
${tram(night)}
${walker('w1', '#3a4a6a', '#a33a3a')}
${walker('w2', '#5a3a3a', '#e3b23c')}
${walker('w3', '#2e5e4a', '#2e6fa8')}
</defs>
<style>
.ra{animation:fall 4s linear infinite}.rb{animation:fall 5.5s linear infinite}
@keyframes fall{from{transform:translate(48px,-240px)}to{transform:translate(0,0)}}
.cl{animation:cl 60s ease-in-out infinite alternate}
@keyframes cl{to{transform:translateX(-120px)}}
.tr{animation:tr 70s linear -20s infinite}
@keyframes tr{0%{transform:translateX(1700px)}55%,100%{transform:translateX(-640px)}}
.sh{animation:sh 6s ease-in-out infinite alternate}
@keyframes sh{from{opacity:.65}to{opacity:1}}
.rp{fill:none;stroke:#b8d4ee;stroke-width:1.4;animation:rp 5s ease-out infinite}
@keyframes rp{from{transform:scale(.2);opacity:.9}to{transform:scale(1.8);opacity:0}}
.wk{animation:wk 130s linear infinite}
@keyframes wk{from{transform:translateX(900px)}to{transform:translateX(-900px)}}
@media (prefers-reduced-motion: reduce){.ra,.rb,.cl,.tr,.sh,.rp,.wk{animation:none}.ra,.rb{opacity:.5}.tr{transform:translateX(1120px)}.rp{opacity:.5}.wk{transform:translateX(var(--x))}}
</style>
<rect width="1600" height="900" fill="url(#sky)"/>
<g class="cl" fill="#2b3249" opacity=".9"><path d="M-200 0H1800V70Q1680 110 1560 80Q1440 120 1320 86Q1200 116 1080 84Q960 112 840 80Q720 108 600 78Q480 110 360 80Q240 112 120 82Q0 108 -200 80Z"/></g>
<g fill="#20273c" opacity=".9">${far}<path d="M826 470V330L846 250L866 330V470Z"/><path d="M846 250V226" stroke="#20273c" stroke-width="3"/></g>
${houses}
<path d="M0 584H1600" stroke="#5a6278" stroke-width="2" fill="none" opacity=".8"/>
<rect y="700" width="1600" height="32" fill="#2b3142"/>
<rect y="728" width="1600" height="6" fill="#3a4256"/>
<rect y="732" width="1600" height="168" fill="url(#road)"/>
<rect y="732" width="1600" height="168" fill="url(#stones)" opacity=".8"/>
<path d="M0 806H1600M0 830H1600" stroke="#6b7388" stroke-width="3" opacity=".5"/>
<g clip-path="url(#wet)">${glows}</g>
${puddles}
${lamp(560, night)}${lamp(990, night)}
<g>${walkers}</g>
<g class="tr"><use href="#tram" transform="translate(0 806)"/><use href="#tram" transform="translate(0 808) scale(1 -.6)" opacity=".22"/></g>
<g><g class="rb"><rect x="-60" y="0" width="1760" height="1140" fill="url(#rainB)"/></g><g class="ra"><rect x="-60" y="0" width="1760" height="1140" fill="url(#rainA)"/></g></g>
</svg>`
}

// What the desktop backdrop shows, for screen readers.
export const alt = 'A rainy October evening in an old city street: lit windows and shop fronts, people under umbrellas, a red tram rolling past, and the lights shining back from the wet cobblestones'
