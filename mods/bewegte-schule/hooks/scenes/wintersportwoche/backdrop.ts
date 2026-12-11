import { hash } from '../cells'
import type { Backdrop } from '../types'

// Wintersportwoche on the desktop: the school ski course in flat colours.
// Mountains behind, a slope rising to the right with a T-bar lift, a line
// of kids in the snowplough following the instructor across the foot of the
// slope, pines, the ski hut with its sign, a snowman, and falling snow.
// The middle stays calm for the chat. At night the slope is empty, the moon
// is up and the hut glows. More context, more snow.

const BLUE = '#0065ae'
const GREEN = '#68b022'
const YELLOW = '#dedc00'
const RED = '#c50c1f'
const MAGENTA = '#B5007C'
const GREY = '#4A4A4A'
const JACKETS = [BLUE, GREEN, YELLOW, MAGENTA] as const

const r1 = (n: number): string => (Math.round(n * 10) / 10).toString()

// The slope's snow line: low on the left, high on the right.
const surface = (x: number): number => 840 - 0.3 * x

// A far mountain range as a smooth wave.
const range = (base: number, height: number, a: number, b: number): string => {
  const points: string[] = []

  for (let x = 0; x <= 1600; x += 40) {
    points.push(`${x},${r1(base - height * (0.55 + 0.3 * Math.sin(x * a) + 0.15 * Math.sin(x * b + 2)))}`)
  }

  return `M${points.join(' L')} L1600,900 L0,900 Z`
}

// A pine: three stacked triangles on a short trunk.
const pine = (x: number, y: number, s: number, color: string): string =>
  `<g transform="translate(${r1(x)} ${r1(y)}) scale(${r1(s)})"><rect x="-4" y="-8" width="8" height="12" fill="#5a3a1f"/><path d="M0 -70L-22 -30H22ZM0 -52L-28 -8H28ZM0 -36L-34 2H34Z" fill="${color}"/></g>`

// A kid on skis in the snowplough: skis in a wedge, jacket, helmet.
// The instructor is taller and wears red.
const skier = (x: number, y: number, seed: number, lead: boolean): string => {
  const h = hash(seed)
  const s = lead ? 1.25 : 1
  const jacket = lead ? RED : (JACKETS[h % JACKETS.length] as string)
  const helmet = lead ? '#ffffff' : (JACKETS[(h >>> 3) % JACKETS.length] as string)
  const skin = ['#f2c9a0', '#d9a37a', '#a8714a'][(h >>> 6) % 3] as string

  return `<g transform="translate(${r1(x)} ${r1(y)}) scale(${s})">
<path d="M-22 0L-3 -12M22 0L3 -12" stroke="${GREY}" stroke-width="5" stroke-linecap="round"/>
<path d="M-7 -10L-11 -30M7 -10L11 -30" stroke="#1f3550" stroke-width="7" stroke-linecap="round"/>
<rect x="-13" y="-56" width="26" height="30" rx="9" fill="${jacket}"/>
<path d="M-12 -48L-24 -22M12 -48L24 -22" stroke="${jacket}" stroke-width="6" stroke-linecap="round"/>
<circle cx="0" cy="-66" r="11" fill="${skin}"/>
<path d="M-12 -66C-12 -82 12 -82 12 -66Z" fill="${helmet}"/>
<rect x="-9" y="-70" width="18" height="6" rx="3" fill="${GREY}" opacity=".7"/>
</g>`
}

export const backdrop: Backdrop = ({ fill, local }) => {
  const night = local !== null && (local.hour >= 18 || local.hour < 7)
  const top = night ? '#0b1a33' : '#3f8fd2'
  const low = night ? '#1f3a60' : '#b8dbf4'
  const snow = night ? '#a9b6c8' : '#f4f8fc'
  const shade = night ? '#8c9bb0' : '#dbe7f3'
  const pineColor = night ? '#1f4a2c' : '#2e6b3f'

  const stars = night
    ? Array.from({ length: 80 }, (_, i) => {
        const h = hash(i * 13 + 7)

        return `<circle cx="${h % 1600}" cy="${(h >>> 11) % 330}" r="${r1(0.8 + ((h >>> 21) % 4) * 0.4)}"${i % 4 === 0 ? ' class="tw"' : ''}/>`
      }).join('')
    : ''

  // The T-bar lift: cable from the valley station up to the top on the right.
  const base = { x: 1130, y: surface(1130) - 70 }
  const peak = { x: 1560, y: surface(1560) - 70 }
  const bars = Array.from({ length: 7 }, (_, i) => {
    const t = (i + 0.5) / 7
    const x = base.x + (peak.x - base.x) * t
    const y = base.y + (peak.y - base.y) * t
    const rider = !night && i % 2 === 0

    return `<g><path d="M${r1(x)} ${r1(y)}V${r1(y + 46)}M${r1(x - 12)} ${r1(y + 46)}H${r1(x + 12)}" stroke="${GREY}" stroke-width="4"/>${rider ? skier(x + 6, surface(x) + 6, i * 17 + 3, false) : ''}</g>`
  }).join('')
  const masts = [0.33, 0.66]
    .map(t => {
      const x = base.x + (peak.x - base.x) * t
      const y = base.y + (peak.y - base.y) * t

      return `<path d="M${r1(x)} ${r1(y - 10)}V${r1(surface(x) + 8)}M${r1(x - 18)} ${r1(y - 10)}H${r1(x + 18)}" stroke="${GREY}" stroke-width="8"/>`
    })
    .join('')

  // The ski course: the instructor in front, the kids behind, in a wide curve
  // across the foot of the slope, below the middle.
  const line = night
    ? ''
    : Array.from({ length: 7 }, (_, i) => {
        const x = 1000 - i * 115
        const y = surface(x) + 110 - (1000 - x) * 0.12 + 40 * Math.sin(x / 120)

        return skier(x, y, i * 29 + 11, i === 0)
      })
        .reverse()
        .join('')
  // Their tracks: a wavy line behind them.
  const track = night
    ? ''
    : `<path d="M1000 ${r1(surface(1000) + 110 + 40 * Math.sin(1000 / 120))}${Array.from({ length: 24 }, (_, k) => {
        const x = 1000 - (k + 1) * 40

        return `L${x} ${r1(surface(x) + 110 - (1000 - x) * 0.12 + 40 * Math.sin(x / 120))}`
      }).join('')}" stroke="${shade}" stroke-width="10" fill="none" stroke-linecap="round" opacity=".8"/>`

  // Pines along the edges, kept out of the middle.
  const pines = Array.from({ length: 22 }, (_, i) => {
    const h = hash(i * 31 + 9)
    const left = i % 2 === 0
    const x = left ? 20 + (h % 340) : 1240 + (h % 340)
    const y = Math.max(surface(x) + 30, 640) + ((h >>> 9) % 200)
    const s = 0.8 + ((h >>> 18) % 6) * 0.12

    return y < 890 && !(left && x < 300 && y > 700) ? pine(x, y, s, pineColor) : ''
  }).join('')

  // Falling snow: more flakes as the context fills.
  const flakes = Array.from({ length: 40 + Math.round(fill * 1.2) }, (_, i) => {
    const h = hash(i * 7 + 1)

    return `<circle cx="${h % 1600}" cy="${(h >>> 11) % 900}" r="${r1(1.6 + ((h >>> 22) % 4) * 0.8)}" class="f${i % 3}"/>`
  }).join('')

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1600 900" preserveAspectRatio="xMidYMid slice">
<defs>
<linearGradient id="sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${top}"/><stop offset=".8" stop-color="${low}"/></linearGradient>
<linearGradient id="slope" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${snow}"/><stop offset="1" stop-color="${shade}"/></linearGradient>
</defs>
<style>
.f0{animation:fa 14s linear infinite}
.f1{animation:fa 19s linear infinite;animation-delay:-6s}
.f2{animation:fa 24s linear infinite;animation-delay:-12s}
@keyframes fa{from{transform:translate(0,-60px)}to{transform:translate(-40px,60px)}}
.tw{animation:tw 6s ease-in-out infinite alternate}
@keyframes tw{to{opacity:.3}}
.cl{animation:cl 140s linear infinite alternate}
@keyframes cl{to{transform:translateX(-120px)}}
.smoke{animation:sm 8s ease-in-out infinite alternate}
@keyframes sm{to{transform:translate(18px,-14px);opacity:.3}}
@media (prefers-reduced-motion: reduce){.f0,.f1,.f2,.tw,.cl,.smoke{animation:none}}
</style>
<rect width="1600" height="900" fill="url(#sky)"/>
<g fill="#fff4c2">${stars}</g>
${night ? `<circle cx="1360" cy="120" r="40" fill="#fff4c2"/><circle cx="1378" cy="108" r="36" fill="${top}"/>` : `<circle cx="1360" cy="130" r="56" fill="${YELLOW}"/><circle cx="1360" cy="130" r="84" fill="${YELLOW}" opacity=".18"/>`}
<g class="cl" fill="#ffffff" opacity="${night ? 0.07 : 0.8}"><ellipse cx="300" cy="140" rx="90" ry="26"/><ellipse cx="340" cy="120" rx="50" ry="28"/><ellipse cx="900" cy="90" rx="70" ry="20"/></g>
<path d="${range(560, 300, 0.006, 0.013)}" fill="${night ? '#2b3a58' : '#9bb4d0'}"/>
<path d="${range(640, 220, 0.009, 0.004)}" fill="${night ? '#33445f' : '#c3d4e6'}"/>
<path d="M0 ${surface(0)} L1600 ${surface(1600)} V900 H0Z" fill="url(#slope)"/>
<path d="M0 ${surface(0) + 40}C400 ${surface(0) + 10} 900 ${surface(900) + 160} 1600 ${surface(1600) + 300}V900H0Z" fill="${snow}" opacity=".7"/>
${track}
${masts}
<path d="M${base.x} ${r1(base.y)}L${peak.x} ${r1(peak.y)}" stroke="${GREY}" stroke-width="3"/>
<rect x="${base.x - 40}" y="${r1(surface(base.x) - 70)}" width="70" height="80" fill="${night ? '#5a6a80' : '#e1e6ec'}"/>
<path d="M${base.x - 50} ${r1(surface(base.x) - 70)}L${base.x - 5} ${r1(surface(base.x) - 104)}L${base.x + 40} ${r1(surface(base.x) - 70)}Z" fill="${BLUE}"/>
${bars}
${pines}
<g>
<rect x="60" y="760" width="170" height="110" fill="#7a4a2a"/>
<path d="M40 765L145 690L250 765Z" fill="${RED}"/>
<path d="M48 762L145 696L242 762" stroke="#ffffff" stroke-width="10" fill="none"/>
<rect x="190" y="680" width="22" height="50" fill="#5a3a1f"/>
${night ? `<g class="smoke" fill="#c7d0d8" opacity=".6"><circle cx="204" cy="660" r="10"/><circle cx="216" cy="640" r="13"/><circle cx="230" cy="616" r="16"/></g>` : ''}
<rect x="88" y="790" width="40" height="34" fill="${night ? '#ffd36b' : '#bfe0f5'}"/>
<rect x="160" y="790" width="40" height="34" fill="${night ? '#ffd36b' : '#bfe0f5'}"/>
<rect x="72" y="832" width="146" height="30" rx="6" fill="${BLUE}"/>
<text x="145" y="854" font-family="sans-serif" font-size="20" font-weight="bold" fill="#ffffff" text-anchor="middle">Skikurs</text>
<g>${[GREEN, YELLOW, RED, MAGENTA].map((c, i) => `<circle cx="${106 + i * 26}" cy="776" r="7" fill="${c}"/>`).join('')}</g>
</g>
<g>
<g transform="translate(1130 10)"><circle cx="320" cy="850" r="34" fill="#ffffff"/><circle cx="320" cy="796" r="24" fill="#ffffff"/>
<circle cx="312" cy="790" r="3" fill="${GREY}"/><circle cx="328" cy="790" r="3" fill="${GREY}"/>
<path d="M320 798l18 5l-18 4z" fill="#f28c28"/>
<path d="M298 814Q320 826 342 814" stroke="${RED}" stroke-width="7" fill="none"/></g>
</g>
${[0, 1, 2].map(i => `<path d="M${400 + i * 110} ${r1(surface(400 + i * 110) + 120)}v-50" stroke="${i % 2 === 0 ? RED : BLUE}" stroke-width="6"/><path d="M${400 + i * 110} ${r1(surface(400 + i * 110) + 70)}l22 8l-22 8z" fill="${i % 2 === 0 ? RED : BLUE}"/>`).join('')}
${line}
<g fill="#ffffff" opacity="${night ? 0.75 : 0.9}">${flakes}</g>
</svg>`
}

// What the desktop backdrop shows, for screen readers.
export const alt = 'Wintersportwoche: Skikurs am Hang, Kinder fahren im Schneepflug hinter dem Skilehrer, rechts ein Schlepplift, unten die Skihütte und ein Schneemann, es schneit'
