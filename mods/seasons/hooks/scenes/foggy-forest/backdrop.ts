import { hash } from '../cells'
import type { Backdrop } from '../types'

// A misty forest on the desktop: pale trunks far back, dark trunks at the
// edges, fog drifting slowly between them, a lantern low on the left with a
// warm glow, fallen leaves. The middle stays soft for the chat. More context,
// thicker fog.

const WARM = '#ffd36b'
const LEAVES = ['#b5651d', '#c98a2b', '#8b3a1f', '#a0522d'] as const

const r1 = (n: number): string => (Math.round(n * 10) / 10).toString()

// A row of trunks: count trunks at hashed spots, each a slightly tapered rect.
const trunks = (seed: number, count: number, width: number, foot: number, skipFrom: number, skipTo: number): string =>
  Array.from({ length: count }, (_, i) => {
    const h = hash(seed + i * 23)
    const x = (i * 1600) / count + (h % 80) - 40
    if (x > skipFrom && x < skipTo) {
      return ''
    }
    const w = width * (0.7 + ((h >>> 8) % 6) / 10)
    const y = foot + ((h >>> 14) % 30)

    return `<path d="M${r1(x - w / 2)} ${y}L${r1(x - w * 0.38)} 0H${r1(x + w * 0.38)}L${r1(x + w / 2)} ${y}Z"/>`
  }).join('')

// Near trunks, dark, at the left and right edges, with a few bare branches.
// x, width, branch length: each branch stops before the next trunk.
const NEAR: [number, number, number][] = [[60, 64, 70], [210, 44, 130], [1330, 50, 130], [1470, 70, 60], [1570, 40, 40]]
const near = (): string =>
  NEAR.map(([x, w, len], i) => {
    const b = hash(i * 19 + 2)
    const by = 220 + (b % 260)
    const dir = x < 800 ? 1 : -1
    const branch = `M${x + (dir * w) / 2} ${by}q${r1(dir * len * 0.46)} ${r1(-len * 0.23)} ${dir * len} ${r1(-len * 0.7)}`

    return `<path d="M${x - w / 2} 900L${r1(x - w * 0.4)} 0H${r1(x + w * 0.4)}L${x + w / 2} 900Z"/><path d="${branch}" stroke="#1d1712" stroke-width="9" fill="none" stroke-linecap="round"/>`
  }).join('')

// Fallen leaves, spread over the whole floor.
const leaves = (): string =>
  Array.from({ length: 90 }, (_, i) => {
    const h = hash(i * 29 + 5)
    const x = h % 1600
    const y = 805 + ((h >>> 11) % 90)
    const rot = (h >>> 18) % 180

    return `<ellipse cx="${x}" cy="${y}" rx="6" ry="3" fill="${LEAVES[i % 4]}" transform="rotate(${rot} ${x} ${y})" opacity=".8"/>`
  }).join('')

// A few leaves falling slowly near the edges.
const falling = (): string =>
  Array.from({ length: 6 }, (_, i) => {
    const h = hash(i * 41 + 9)
    const x = i < 3 ? 80 + (h % 300) : 1220 + (h % 320)

    return `<ellipse class="lf" style="animation-delay:-${(h % 14) + 1}s" cx="${x}" cy="${100 + ((h >>> 9) % 200)}" rx="6" ry="3" fill="${LEAVES[i % 4]}"/>`
  }).join('')

// Mist bands: wide ellipses that fade out to their edges (no blur filter, no hard ends),
// in three groups, each group drifting on its own slow loop.
const mist = (strength: number, seed: number): string =>
  [0, 1, 2]
    .map(g => {
      const bands = Array.from({ length: 3 }, (_, k) => {
        const i = g + k * 3
        const h = hash(seed + i * 53 + 17)
        const y = 360 + i * 55 + ((h >>> 6) % 30)
        const cx = (h % 1600) - 100
        const o = r1(Math.min(0.9, (0.18 + (i / 9) * 0.32) * strength))

        return `<ellipse cx="${cx}" cy="${y}" rx="${1000 + (h % 400)}" ry="${70 + ((h >>> 12) % 50)}" opacity="${o}"/>`
      }).join('')

      return `<g class="m m${g}">${bands}</g>`
    })
    .join('')

export const backdrop: Backdrop = ({ fill, local }) => {
  // By day a grey misty light, the lantern burns lower and the owl is gone.
  const night = local === null || local.hour >= 17 || local.hour < 7
  const strength = 0.75 + (fill / 100) * 0.6

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1600 900" preserveAspectRatio="xMidYMid slice">
<defs>
<linearGradient id="sky" x1="0" y1="0" x2="0" y2="1">${night ? '<stop offset="0" stop-color="#121830"/><stop offset=".55" stop-color="#262f4a"/><stop offset="1" stop-color="#3a4560"/>' : '<stop offset="0" stop-color="#4c5a76"/><stop offset=".55" stop-color="#6c7890"/><stop offset="1" stop-color="#8691a6"/>'}</linearGradient>
<radialGradient id="glow"><stop offset="0" stop-color="${WARM}" stop-opacity="${night ? '.6' : '.35'}"/><stop offset=".4" stop-color="#e8a94a" stop-opacity="${night ? '.22' : '.12'}"/><stop offset="1" stop-color="#e8a94a" stop-opacity="0"/></radialGradient>
<radialGradient id="pool"><stop offset="0" stop-color="#ffcf7a" stop-opacity=".35"/><stop offset="1" stop-color="#ffcf7a" stop-opacity="0"/></radialGradient>
<linearGradient id="low" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#9aa5bb" stop-opacity="0"/><stop offset="1" stop-color="#9aa5bb" stop-opacity="${r1(0.35 * strength)}"/></linearGradient>
<radialGradient id="mg"><stop offset="0" stop-color="#c3cad8"/><stop offset=".55" stop-color="#c3cad8" stop-opacity=".6"/><stop offset="1" stop-color="#c3cad8" stop-opacity="0"/></radialGradient>
<filter id="blur" filterUnits="userSpaceOnUse" x="-400" y="0" width="2400" height="900"><feGaussianBlur stdDeviation="28"/></filter>
<filter id="soft" x="-.5" y="-.5" width="2" height="2"><feGaussianBlur stdDeviation="3"/></filter>
</defs>
<style>
.m{animation:m 70s ease-in-out infinite alternate}.m1{animation-duration:90s;animation-delay:-30s}.m2{animation-duration:55s;animation-delay:-12s}
@keyframes m{from{transform:translateX(-80px)}to{transform:translateX(80px)}}
.gl{animation:gl 7s ease-in-out infinite alternate}
@keyframes gl{to{opacity:.75}}
.lf{animation:lf 16s linear infinite;opacity:0}
@keyframes lf{0%{transform:translate(0,0) rotate(0);opacity:0}10%{opacity:.85}90%{opacity:.85}100%{transform:translate(40px,520px) rotate(300deg);opacity:0}}
@media (prefers-reduced-motion: reduce){.m,.gl{animation:none}.lf{animation:none;opacity:0}}
</style>
<rect width="1600" height="900" fill="url(#sky)"/>
<circle cx="1180" cy="150" r="70" fill="#d8deea" opacity=".08" filter="url(#blur)"/>
<g fill="#4a5572" opacity=".55">${trunks(3, 26, 16, 700, -1, -1)}</g>
<g fill="url(#mg)">${mist(strength * 0.7, 0)}</g>
<g fill="#323b55" opacity=".8">${trunks(71, 14, 26, 760, 560, 1040)}</g>
<g fill="url(#mg)">${mist(strength, 0)}</g>
<path d="M0 790C300 770 600 800 900 785S1400 770 1600 792V900H0Z" fill="#2a241e"/>
<path d="M300 900C340 862 420 836 520 822S720 806 820 796L860 798C770 810 640 826 580 842S460 880 450 900Z" fill="#3b3229" opacity=".8"/>
${leaves()}
<g fill="#1d1712">${near()}</g>
${night ? `<g id="owl" transform="translate(1250 0)"><path d="M56 330H-30" stroke="#1d1712" stroke-width="8" stroke-linecap="round"/><path d="M-14 330C-16 300 -10 290 0 288C10 290 16 300 14 330Z" fill="#3a2c20"/><path d="M-12 292L-8 282L-4 292ZM4 292L8 282L12 292Z" fill="#3a2c20"/><circle cx="-5" cy="300" r="3" fill="#ffd36b"/><circle cx="5" cy="300" r="3" fill="#ffd36b"/></g>` : ''}
<ellipse cx="380" cy="808" rx="220" ry="34" fill="url(#pool)"/>
<circle class="gl" cx="380" cy="655" r="230" fill="url(#glow)"/>
<rect x="374" y="672" width="12" height="136" fill="#5a3a20"/>
<path d="M360 630H400L392 618H368Z" fill="#4a2c14"/>
<rect x="364" y="630" width="32" height="42" rx="3" fill="#4a2c14"/>
<rect x="369" y="635" width="22" height="32" rx="2" fill="${WARM}" opacity="${night ? 1 : 0.7}"/>
<circle cx="380" cy="651" r="9" fill="#fff4c2" filter="url(#soft)" opacity="${night ? 0.9 : 0.5}"/>
<rect x="378" y="612" width="4" height="8" fill="#4a2c14"/>
<g>${falling()}</g>
<rect y="640" width="1600" height="260" fill="url(#low)"/>
</svg>`
}

// What the desktop backdrop shows, for screen readers.
export const alt =
  'A quiet forest in the mist at dusk: tall dark trunks at the edges, pale trees far back, fog drifting between them, a lantern on a post glowing warm, fallen autumn leaves on the floor and an owl on a branch at night'
