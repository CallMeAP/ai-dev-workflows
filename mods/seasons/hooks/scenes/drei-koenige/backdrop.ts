// Heilige Drei Könige on the desktop: the great star over a snowy house with
// C+M+B on the door, the Sternsinger at the door, and the three kings on
// their camels coming over the hill from the left.
import { hash } from '../cells'
import type { Backdrop } from '../types'
import { chalk } from './band'

const r1 = (n: number): number => Math.round(n * 10) / 10

// Small stars, the same every time; every third one twinkles.
const stars = (): string =>
  Array.from({ length: 110 }, (_, i) => {
    const h = hash(i + 501)
    const x = h % 1600
    const y = (h >>> 11) % 640
    const r = 0.8 + ((h >>> 21) % 4) * 0.4

    return `<circle cx="${x}" cy="${y}" r="${r1(r)}"${i % 3 === 0 ? ` class="tw" style="animation-delay:-${i % 9}s"` : ''}/>`
  }).join('')

// One camel facing right, feet on y=0, with a high hump in the middle.
const camel = `<g id="camel">
<path d="M-48,-62 Q-60,-58 -62,-40" stroke="#3b2f2a" stroke-width="4" fill="none"/>
<ellipse cx="0" cy="-66" rx="46" ry="20"/>
<ellipse cx="8" cy="-92" rx="22" ry="26"/>
<path d="M34,-72 Q62,-80 58,-116 L70,-118 Q78,-80 44,-54 Z"/>
<ellipse cx="74" cy="-116" rx="15" ry="7"/>
<rect x="-36" y="-52" width="7" height="52" rx="3"/><rect x="-22" y="-52" width="7" height="52" rx="3"/>
<rect x="22" y="-52" width="7" height="52" rx="3"/><rect x="34" y="-52" width="7" height="52" rx="3"/>
</g>`

// A king riding behind the hump: a robe, a head in skin tone `skin` and a gold crown.
const king = (robe: string, skin: string): string =>
  `<g transform="translate(-28 0)"><path d="M-20,-92 L12,-92 L2,-140 L-10,-140 Z" fill="${robe}"/>` +
  `<path d="M-30,-96 Q-6,-108 22,-96 L18,-84 L-26,-84 Z" fill="#c9a24a" opacity=".8"/>` +
  `<circle cx="-4" cy="-148" r="9" fill="${skin}"/>` +
  `<rect x="8" y="-124" width="14" height="12" rx="2" fill="#e3b23c"/>` +
  `<path d="M-13,-155 L-13,-168 L-8,-161 L-4,-171 L0,-161 L5,-168 L5,-155 Z" fill="#e3b23c"/></g>`

// A Sternsinger child: robe, head, crown.
const child = (x: number, robe: string): string =>
  `<g transform="translate(${x} 806)"><path d="M-16,0 L16,0 L7,-52 L-7,-52 Z" fill="${robe}"/>` +
  `<circle cy="-60" r="10" fill="#e8c9a8"/>` +
  `<path d="M-10,-66 L-10,-78 L-5,-72 L0,-81 L5,-72 L10,-78 L10,-66 Z" fill="#e3b23c"/></g>`

// An eight-pointed star of radius r around 0,0.
const starPoints = (r: number): string =>
  Array.from({ length: 16 }, (_, i) => {
    const a = (Math.PI * i) / 8
    const d = i % 2 === 0 ? r : r * 0.42

    return `${r1(Math.sin(a) * d)},${r1(-Math.cos(a) * d)}`
  }).join(' ')

export const backdrop: Backdrop = ({ fill, local }) => {
  const text = chalk(local, true)
  // More snow on the ground as the context fills.
  const snow = r1(806 - fill * 0.3)

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1600 900" preserveAspectRatio="xMidYMid slice">
<defs>
<linearGradient id="sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#0d1226"/><stop offset=".6" stop-color="#1e2640"/><stop offset="1" stop-color="#3a4566"/></linearGradient>
<radialGradient id="glow"><stop offset="0" stop-color="#fff4c2" stop-opacity=".55"/><stop offset="1" stop-color="#fff4c2" stop-opacity="0"/></radialGradient>
<linearGradient id="beam" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff4c2" stop-opacity=".16"/><stop offset="1" stop-color="#fff4c2" stop-opacity="0"/></linearGradient>
<radialGradient id="win"><stop offset="0" stop-color="#ffd36b" stop-opacity=".5"/><stop offset="1" stop-color="#ffd36b" stop-opacity="0"/></radialGradient>
${camel}
</defs>
<style>
.tw{animation:tw 7s ease-in-out infinite alternate}
@keyframes tw{to{opacity:.25}}
.pulse{animation:pulse 9s ease-in-out infinite alternate}
@keyframes pulse{from{opacity:.65}to{opacity:1}}
.walk{animation:walk 20s ease-in-out infinite alternate}
@keyframes walk{to{transform:translateX(12px)}}
.turn{animation:turn 24s linear infinite;transform-box:fill-box;transform-origin:center}
@keyframes turn{to{transform:rotate(360deg)}}
@media (prefers-reduced-motion: reduce){.tw,.pulse,.walk,.turn{animation:none}}
</style>
<rect width="1600" height="900" fill="url(#sky)"/>
<g fill="#fff4c2">${stars()}</g>
<path d="M1340,184 L1200,640 L1520,640 Z" fill="url(#beam)"/>
<g transform="translate(1340 150)">
<circle r="150" fill="url(#glow)" class="pulse"/>
<polygon points="${starPoints(34)}" fill="#fff4c2"/>
<polygon points="${starPoints(20)}" fill="#e3b23c" transform="rotate(22.5)"/>
<path d="M-10,8 Q-150,60 -300,74 Q-160,46 -14,-2 Z" fill="#fff4c2" opacity=".12"/>
</g>
<path d="M0,700 Q180,640 380,670 Q560,700 720,690 Q960,672 1200,700 Q1420,724 1600,690 L1600,900 L0,900 Z" fill="#2c3653"/>
<path d="M0,742 Q150,700 330,716 Q520,734 640,760 Q900,800 1600,${snow} L1600,900 L0,900 Z" fill="#e6eef5" opacity=".92"/>
<g fill="#aab4c0" opacity=".7">${Array.from({ length: 8 }, (_, i) => `<ellipse cx="${4 + i * 11}" cy="${748 + (i % 2) * 6}" rx="5" ry="2.5"/>`).join('')}</g>
<g class="walk" fill="#5b4636">
<g transform="translate(110 730) scale(.78)"><use href="#camel"/>${king('#3b4f8a', '#e8c9a8')}</g>
<g transform="translate(270 722) scale(.82)"><use href="#camel"/>${king('#2f6f4f', '#c68e5f')}</g>
<g transform="translate(440 742) scale(.86)"><use href="#camel"/>${king('#8a2b3a', '#7a4a32')}</g>
</g>
<g transform="translate(1250 806)">
<rect x="0" y="-170" width="270" height="170" fill="#7a4a2a"/>
<path d="M-24,-166 L135,-270 L294,-166 Z" fill="#a33a3a"/>
<path d="M-28,-162 L135,-272 L298,-162 L280,-160 L135,-256 L-10,-160 Z" fill="#e6eef5"/>
<rect x="196" y="-258" width="26" height="48" fill="#5a2e2e"/><rect x="192" y="-264" width="34" height="10" fill="#e6eef5"/>
<circle cx="225" cy="-80" r="70" fill="url(#win)" class="pulse"/>
<rect x="196" y="-110" width="56" height="48" fill="#ffd36b"/>
<path d="M224,-110 V-62 M196,-86 H252" stroke="#4a2c14" stroke-width="5"/>
<rect x="28" y="-124" width="132" height="124" fill="#4a2c14"/>
<rect x="38" y="-114" width="112" height="114" fill="#3a2212"/>
<circle cx="136" cy="-56" r="4" fill="#e3b23c"/>
<text x="94" y="-136" text-anchor="middle" font-family="Segoe Print, Bradley Hand, Comic Sans MS, cursive" font-size="20" fill="#f4f1e8" opacity=".95">${text}</text>
</g>
${child(1110, '#f4f1e8')}${child(1160, '#8a2b3a')}${child(1210, '#2f6f4f')}
<line x1="1096" y1="806" x2="1096" y2="670" stroke="#4a2c14" stroke-width="5"/>
<path d="M1108,770 L1097,764" stroke="#e8c9a8" stroke-width="5" stroke-linecap="round"/>
<g transform="translate(1096 660)"><circle r="40" fill="url(#glow)" class="pulse"/><polygon points="${starPoints(22)}" fill="#e3b23c" class="turn"/></g>
<g fill="#f4f1e8" opacity=".85" font-family="Georgia, serif" font-size="26"><text x="1132" y="700">♪</text><text x="1180" y="684">♫</text></g>
</svg>`
}

// What the desktop backdrop shows, for screen readers.
export const alt =
  'Heilige Drei Könige: the three kings on camels follow a great star over the snow to a house with C+M+B chalked on the door, where the Sternsinger stand with their star'
