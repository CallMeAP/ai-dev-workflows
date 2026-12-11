import { hash } from '../cells'
import type { Backdrop } from '../types'
import { candleCount } from './band'

// Birthday on the desktop: a cake with candles low in the middle, on a table
// with presents; night windows at the edges, bunting along the top and
// balloons. Every 36 s the flames go out from left to right, smoke rises,
// and they light again. More context, more candles. Late, a slice is cut.

const BULBS = ['#d7263d', '#2e8b57', '#e3b23c', '#9fd8ef', '#c45ab3'] as const
const CANDLES = ['#9fd8ef', '#f7c6d9', '#fff4c2', '#b6e3b0', '#c9b6f2'] as const
const ICING = '#fff1dc'
const SPONGE = '#d9779c'

const r1 = (n: number): string => (Math.round(n * 10) / 10).toString()

// Stars inside one window: x from, width, top, height.
const stars = (seed: number, x: number, w: number, y: number, h: number): string =>
  Array.from({ length: 22 }, (_, i) => {
    const k = hash(seed + i * 11)
    const cls = i % 3 === 0 ? ` class="tw t${i % 2}"` : ''

    return `<circle cx="${x + (k % w)}" cy="${y + ((k >>> 10) % h)}" r="${r1(0.8 + ((k >>> 20) % 4) * 0.4)}"${cls}/>`
  }).join('')

// A window with night sky, a cross of bars and a sill.
const windowAt = (x: number, seed: number, moon: boolean): string => `<rect x="${x}" y="130" width="280" height="380" fill="url(#sky)"/>
<g fill="#fff4c2">${stars(seed, x + 10, 260, 140, 360)}</g>
${moon ? `<circle cx="${x + 80}" cy="210" r="60" fill="url(#halo)"/><circle cx="${x + 80}" cy="210" r="30" fill="#fff4c2"/>` : ''}
<g fill="none" stroke="#4a2c14" stroke-width="14"><rect x="${x}" y="130" width="280" height="380"/><path d="M${x + 140} 130V510M${x} 320H${x + 280}"/></g>
<rect x="${x - 20}" y="510" width="320" height="18" rx="4" fill="#5e3a20"/>`

// Bunting: a sagging string with flags; each half sways gently.
const bunting = (): string => {
  const flags = (from: number, to: number, side: number): string => {
    const out: string[] = []
    for (let x = from; x <= to; x += 64) {
      const t = (x - from) / (to - from)
      const y = 40 + Math.sin(t * Math.PI) * 50
      out.push(`<path d="M${r1(x - 22)} ${r1(y)}L${r1(x + 22)} ${r1(y)}L${r1(x)} ${r1(y + 44)}Z" fill="${BULBS[(x / 64 + side) % BULBS.length | 0]}"/>`)
    }

    return out.join('')
  }

  return `<g class="sw"><path d="M0 36Q400 136 800 36" fill="none" stroke="#8a7a6a" stroke-width="3"/>${flags(32, 768, 0)}</g>
<g class="sw s1"><path d="M800 36Q1200 136 1600 36" fill="none" stroke="#8a7a6a" stroke-width="3"/>${flags(832, 1568, 2)}</g>`
}

// A balloon on a string, bobbing slowly.
const balloon = (x: number, y: number, color: string, delay: number): string => `<g class="bb" style="animation-delay:-${delay}s" opacity=".85">
<path d="M${x} ${y + 72}c-10 40 14 80 0 120s10 80 0 140" fill="none" stroke="#8a7a6a" stroke-width="2"/>
<ellipse cx="${x}" cy="${y}" rx="52" ry="64" fill="${color}"/>
<ellipse cx="${x - 18}" cy="${y - 24}" rx="10" ry="18" fill="#fff" opacity=".3"/>
<path d="M${x - 8} ${y + 72}L${x + 8} ${y + 72}L${x} ${y + 62}Z" fill="${color}"/></g>`

// A present with a ribbon and a bow.
const gift = (x: number, w: number, h: number, box: string, ribbon: string): string => `<rect x="${x}" y="${790 - h}" width="${w}" height="${h}" fill="${box}"/>
<rect x="${x - 4}" y="${790 - h}" width="${w + 8}" height="16" fill="${box}" opacity=".85"/>
<rect x="${x + w / 2 - 7}" y="${790 - h}" width="14" height="${h}" fill="${ribbon}"/>
<path d="M${x + w / 2} ${790 - h}c-30-30-46 0-4 0ZM${x + w / 2} ${790 - h}c30-30 46 0 4 0Z" fill="${ribbon}" stroke="${ribbon}" stroke-width="6"/>`

export const backdrop: Backdrop = ({ fill, local }) => {
  const late = local !== null && (local.hour >= 21 || local.hour < 5)
  const n = candleCount(fill, 160)
  // Candles stand across the top tier, 240 wide, centred on 800, 12 from each end.
  const gap = Math.min(34, 216 / Math.max(1, n - 1))
  const first = 800 - (gap * (n - 1)) / 2
  const candles = Array.from({ length: n }, (_, i) => {
    const x = first + i * gap
    const d = r1(i * 0.35)
    const h = 46 + (hash(i + 3) % 3) * 6

    return `<g style="animation-delay:${d}s" class="bo">
<circle cx="${r1(x)}" cy="${592 - h}" r="26" fill="url(#flame)"/>
<path class="fl" style="animation-delay:-${r1((hash(i) % 40) / 10)}s" d="M${r1(x)} ${562 - h}c8 12 10 20 0 28c-10-8-8-16 0-28Z" fill="#ffb347"/>
<path class="fl" style="animation-delay:-${r1((hash(i) % 40) / 10)}s" d="M${r1(x)} ${574 - h}c4 7 5 11 0 16c-5-5-4-9 0-16Z" fill="#fff4c2"/></g>
<rect x="${r1(x - 6)}" y="${600 - h}" width="12" height="${h}" rx="2" fill="${CANDLES[i % CANDLES.length]}"/>
<path d="M${r1(x - 6)} ${612 - h}l12 8M${r1(x - 6)} ${628 - h}l12 8" stroke="#fff" stroke-width="3" opacity=".5"/>
<line x1="${r1(x)}" y1="${600 - h}" x2="${r1(x)}" y2="${592 - h}" stroke="#3a2212" stroke-width="2"/>
<circle class="sm" style="animation-delay:${d}s" cx="${r1(x)}" cy="${582 - h}" r="7"/>`
  }).join('')

  // Icing drips along the top of a tier: x from, width, y.
  const drips = (x: number, w: number, y: number, seed: number): string => {
    const parts = [`M${x} ${y}H${x + w}V${y + 16}`]
    for (let dx = w; dx > 0; dx -= 24) {
      const deep = 14 + (hash(seed + dx) % 4) * 8
      parts.push(`Q${x + dx - 6} ${y + 16 + deep} ${x + dx - 12} ${y + 16}`, `Q${x + dx - 18} ${y + 24} ${x + dx - 24} ${y + 16}`)
    }

    return `<path d="${parts.join('')}Z" fill="${ICING}"/>`
  }
  const sprinkles = Array.from({ length: 40 }, (_, i) => {
    const k = hash(i * 29 + 5)
    const top = i % 2 === 0
    const x = top ? 690 + (k % 220) : 630 + (k % 340)
    const y = top ? 630 + ((k >>> 9) % 34) : 712 + ((k >>> 9) % 64)

    return `<rect x="${x}" y="${y}" width="9" height="3" rx="1.5" fill="${BULBS[k % BULBS.length]}" transform="rotate(${(k >>> 4) % 180} ${x} ${y})"/>`
  }).join('')
  const confetti = Array.from({ length: 36 }, (_, i) => {
    const k = hash(i * 17 + 9)
    const x = (k % 2) === 0 ? 40 + (k % 500) : 1060 + (k % 500)

    return `<circle cx="${x}" cy="${806 + ((k >>> 8) % 80)}" r="${3 + ((k >>> 16) % 3)}" fill="${BULBS[k % BULBS.length]}" opacity=".8"/>`
  }).join('')

  // Late: a notch is cut from the bottom tier and the slice lies on its own plate.
  const slice = `<path d="M930 690H980V790H930Z" fill="#a9506f"/><rect x="930" y="752" width="50" height="12" fill="#5a3520"/><rect x="930" y="690" width="50" height="8" fill="${ICING}"/>
<ellipse cx="1086" cy="790" rx="52" ry="10" fill="#e6eef5"/>
<path d="M1044 786H1124V732H1044Z" fill="${SPONGE}"/><rect x="1044" y="754" width="80" height="10" fill="#7a4a2a"/>
<path d="M1044 732L1124 714V732Z" fill="${ICING}"/><rect x="1044" y="728" width="80" height="8" fill="${ICING}"/>
<path d="M1124 714V786" stroke="${ICING}" stroke-width="8"/>`

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1600 900" preserveAspectRatio="xMidYMid slice">
<defs>
<linearGradient id="wall" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#241a2c"/><stop offset=".7" stop-color="#3a2a40"/></linearGradient>
<linearGradient id="sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#1b2138"/><stop offset="1" stop-color="#303a58"/></linearGradient>
<radialGradient id="halo"><stop offset="0" stop-color="#fff4c2" stop-opacity=".2"/><stop offset="1" stop-color="#fff4c2" stop-opacity="0"/></radialGradient>
<radialGradient id="flame"><stop offset="0" stop-color="#ffd36b" stop-opacity=".6"/><stop offset="1" stop-color="#ffd36b" stop-opacity="0"/></radialGradient>
<radialGradient id="glow"><stop offset="0" stop-color="#ffb347" stop-opacity=".22"/><stop offset="1" stop-color="#ffb347" stop-opacity="0"/></radialGradient>
</defs>
<style>
.tw{animation:tw 7s ease-in-out infinite alternate}.t1{animation-delay:-3s}
@keyframes tw{to{opacity:.3}}
.sw{transform-origin:400px 36px;animation:sw 12s ease-in-out infinite alternate}.s1{transform-origin:1200px 36px;animation-delay:-6s}
@keyframes sw{from{transform:rotate(-.6deg)}to{transform:rotate(.6deg)}}
.bb{animation:bb 9s ease-in-out infinite alternate}
@keyframes bb{to{transform:translateY(-18px)}}
.fl{transform-box:fill-box;transform-origin:50% 100%;animation:fl 4s ease-in-out infinite alternate}
@keyframes fl{50%{transform:scale(.9,1.08)}to{transform:scale(1.06,.94)}}
.bo,.gw{animation:bo 36s ease-in-out infinite}
@keyframes bo{0%,76%{opacity:1}79%,90%{opacity:0}94%,100%{opacity:1}}
.gw{animation-name:gw}
@keyframes gw{0%,76%{opacity:1}80%,90%{opacity:.2}94%,100%{opacity:1}}
.sm{opacity:0;transform-box:fill-box;transform-origin:center;animation:sm 36s ease-out infinite}
@keyframes sm{0%,77%{opacity:0;transform:translate(0,0)}80%{opacity:.5}92%{opacity:0;transform:translate(14px,-110px) scale(2.4)}100%{opacity:0}}
@media (prefers-reduced-motion: reduce){.tw,.sw,.bb,.fl,.bo,.gw,.sm{animation:none}}
</style>
<rect width="1600" height="900" fill="url(#wall)"/>
${windowAt(70, 11, true)}
${windowAt(1250, 77, false)}
${bunting()}
${balloon(470, 300, '#d7263d', 0)}${balloon(560, 360, '#e3b23c', 3)}${balloon(1060, 340, '#9fd8ef', 5)}${balloon(1150, 290, '#c45ab3', 2)}
<ellipse class="gw" cx="800" cy="640" rx="460" ry="300" fill="url(#glow)"/>
<rect x="0" y="790" width="1600" height="110" fill="#5e3a20"/>
<rect x="0" y="782" width="1600" height="14" fill="#7a4a2a"/>
<path d="M0 796${Array.from({ length: 40 }, (_, i) => `q20 22 40 0`).join('')}" fill="#e6eef5" opacity=".9"/>
${confetti}
${gift(250, 120, 110, '#2e8b57', '#e3b23c')}${gift(390, 80, 70, '#c45ab3', '#fff4c2')}
${gift(1150, 130, 90, '#d7263d', '#fff4c2')}${gift(1300, 90, 130, '#9fd8ef', '#c45ab3')}
<ellipse cx="800" cy="796" rx="230" ry="18" fill="#e6eef5"/>
<rect x="620" y="690" width="360" height="100" rx="8" fill="${SPONGE}"/>
<rect x="620" y="752" width="360" height="12" fill="#7a4a2a"/>
${drips(620, 360, 690, 1)}
<rect x="680" y="600" width="240" height="92" rx="8" fill="${SPONGE}"/>
<rect x="680" y="652" width="240" height="10" fill="#7a4a2a"/>
${drips(680, 240, 600, 2)}
${sprinkles}
<g fill="#c7d0d8">${candles}</g>
${late ? slice : ''}
</svg>`
}

// What the desktop backdrop shows, for screen readers.
export const alt =
  'A birthday cake with candles on a table with presents, in a room with bunting, balloons and night windows; now and then the candles are blown out, smoke rises, and they are lit again'
