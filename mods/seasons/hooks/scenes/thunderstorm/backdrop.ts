import { hash } from '../cells'
import type { Backdrop } from '../types'

// Summer thunderstorm on the desktop: dark clouds over green hills, rain
// curtains, a bolt now and then on the far left and far right, and a house
// with warm windows low on the right. The middle stays dark and quiet for the
// chat. More context, heavier rain and bigger puddles.

const WARM = '#ffd36b'
const RAIN = '#9fb0d0'

const r1 = (n: number): string => (Math.round(n * 10) / 10).toString()

// Storm clouds: soft blobs along the top. With a top colour, each blob gets
// a lighter top over its dark belly.
const clouds = (seed: number, count: number, y: number, spread: number, size: number, top = ''): string =>
  Array.from({ length: count }, (_, i) => {
    const h = hash(seed + i * 29)
    const x = (i * 1800) / count - 100 + (h % 80)
    const cy = y + ((h >>> 8) % spread)
    const rx = size * (0.8 + ((h >>> 16) % 50) / 100)
    const blob = `<ellipse cx="${r1(x)}" cy="${cy}" rx="${r1(rx)}" ry="${r1(rx * 0.45)}"/>`

    if (top === '') {
      return blob
    }
    // Three puffs on top, lit from above, of different sizes.
    const puffs = [-0.45, 0, 0.42].map((dx, k) => {
      const pr = rx * (0.26 + ((h >>> (k * 3 + 4)) % 14) / 100)

      return `<ellipse cx="${r1(x + dx * rx)}" cy="${r1(cy - rx * 0.12 - pr * 0.35)}" rx="${r1(pr)}" ry="${r1(pr * 0.62)}"/>`
    })

    return `${blob}<g fill="${top}" fill-opacity=".6">${puffs.join('')}</g>`
  }).join('')

// A tile of rain streaks; more streaks as the context fills. They are drawn
// straight down and fully inside the tile; the pattern's skew slants them.
const streaks = (seed: number, size: number, count: number, length: number): string =>
  Array.from({ length: count }, (_, i) => {
    const h = hash(seed + i * 13)
    const x = h % size
    const y = (h >>> 10) % (size - length)

    return `M${x} ${y}v${length}`
  }).join('')

// A rolling hill line as one closed path.
const hill = (seed: number, base: number, rise: number, count: number): string => {
  const parts = [`M0 ${base}`]
  for (let i = 1; i <= count; i += 1) {
    const h = hash(seed + i * 7)
    const x = (i * 1600) / count
    const y = base - rise * (0.3 + ((h >>> 4) % 70) / 100)
    parts.push(`S${r1(x - 1600 / count / 2)} ${r1(y)} ${r1(x)} ${r1(base - rise * 0.4)}`)
  }

  return `${parts.join('')}V900H0Z`
}

// A deciduous tree: trunk and a round crown, swaying a little.
const tree = (x: number, y: number, s: number, delay: number): string =>
  `<g transform="translate(${x} ${y}) scale(${s})"><rect x="-5" y="-40" width="10" height="42" fill="#3a2414"/><g class="sw" style="animation-delay:-${delay}s"><circle cx="0" cy="-62" r="34" fill="#21503a"/><circle cx="-20" cy="-48" r="24" fill="#245a3f"/><circle cx="20" cy="-50" r="24" fill="#1d4632"/><circle cx="4" cy="-86" r="20" fill="#2a6146"/></g></g>`

// A lightning bolt: a jagged path with one branch.
const bolt = (x: number, top: number, bottom: number, seed: number): string => {
  const steps = 7
  const points: string[] = [`M${x} ${top}`]
  let cx = x
  let branch = ''
  for (let i = 1; i <= steps; i += 1) {
    const h = hash(seed + i * 11)
    cx += (h % 60) - 30
    const y = top + ((bottom - top) * i) / steps
    points.push(`L${r1(cx)} ${r1(y)}`)
    if (i === 3) {
      branch = `M${r1(cx)} ${r1(y)}l${(h % 2 === 0 ? 1 : -1) * 46} 40l-8 44`
    }
  }

  return `${points.join('')}${branch}`
}

export const backdrop: Backdrop = ({ fill, local }) => {
  // Late at night only the right window is still lit.
  const late = local !== null && local.hour < 5
  const heavy = 30 + Math.round(fill * 0.6)
  const puddle = 1 + fill / 100

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1600 900" preserveAspectRatio="xMidYMid slice">
<defs>
<linearGradient id="sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#080b19"/><stop offset=".45" stop-color="#161b30"/><stop offset=".72" stop-color="#2c3653"/></linearGradient>
<radialGradient id="glow"><stop offset="0" stop-color="${WARM}" stop-opacity=".5"/><stop offset="1" stop-color="${WARM}" stop-opacity="0"/></radialGradient>
<radialGradient id="flare"><stop offset="0" stop-color="#cfd8ff" stop-opacity=".55"/><stop offset="1" stop-color="#cfd8ff" stop-opacity="0"/></radialGradient>
<linearGradient id="veil" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#5a6688" stop-opacity="0"/><stop offset=".5" stop-color="#5a6688" stop-opacity=".3"/><stop offset="1" stop-color="#5a6688" stop-opacity="0"/></linearGradient>
<linearGradient id="down" x1="0" y1="0" x2="0" y2="1"><stop offset=".2" stop-color="#fff"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient>
<linearGradient id="path" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#5a5744" stop-opacity=".7"/><stop offset="1" stop-color="#5a5744" stop-opacity="0"/></linearGradient>
<mask id="fade" maskUnits="userSpaceOnUse" x="0" y="0" width="1600" height="900"><rect width="1600" height="900" fill="url(#down)"/></mask>
<linearGradient id="edges" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#fff"/><stop offset=".3" stop-color="#fff" stop-opacity=".28"/><stop offset=".7" stop-color="#fff" stop-opacity=".28"/><stop offset="1" stop-color="#fff"/></linearGradient>
<mask id="calm"><rect width="1600" height="900" fill="url(#edges)"/></mask>
<filter id="soft" x="-.3" y="-.5" width="1.6" height="2"><feGaussianBlur stdDeviation="18"/></filter>
<filter id="haze" x="-.2" y="-.2" width="1.4" height="1.4"><feGaussianBlur stdDeviation="6"/></filter>
<filter id="front" x="-.3" y="-.5" width="1.6" height="2"><feGaussianBlur stdDeviation="12"/></filter>
<filter id="wide" x="-1" y="-.5" width="3" height="2"><feGaussianBlur stdDeviation="40"/></filter>
<pattern id="ra" width="300" height="300" patternUnits="userSpaceOnUse" patternTransform="skewX(-16.7)"><path d="${streaks(17, 300, heavy, 22)}" stroke="${RAIN}" stroke-width="1.2" opacity=".35"/></pattern>
<pattern id="rb" width="420" height="420" patternUnits="userSpaceOnUse" patternTransform="skewX(-16.7)"><path d="${streaks(503, 420, Math.ceil(heavy / 2), 34)}" stroke="${RAIN}" stroke-width="1.8" opacity=".45"/></pattern>
</defs>
<style>
.bo{opacity:0;animation:bo 14s linear infinite}.b2{animation-duration:23s;animation-delay:-9s}
@keyframes bo{0%,90%{opacity:0}91%{opacity:.95}92%{opacity:.15}93%{opacity:.8}96%,100%{opacity:0}}
.cl{animation:cl 50s ease-in-out infinite alternate}.c2{animation-duration:70s}
@keyframes cl{to{transform:translateX(-70px)}}
.ve{animation:ve 9s ease-in-out infinite alternate}
@keyframes ve{to{opacity:.55}}
.sw{transform-box:fill-box;transform-origin:50% 100%;animation:sw 6s ease-in-out infinite alternate}
@keyframes sw{from{transform:rotate(-2deg)}to{transform:rotate(2deg)}}
.gl{animation:gl 7s ease-in-out infinite alternate}
@keyframes gl{to{opacity:.75}}
.rp{transform-box:fill-box;transform-origin:center;animation:rp 4s ease-out infinite;opacity:0}
@keyframes rp{0%{transform:scale(.3);opacity:.7}100%{transform:scale(1.4);opacity:0}}
.ra{animation:ra 4s linear infinite}.rb{animation:rb 4s linear infinite}
@keyframes ra{to{transform:translate(-90px,300px)}}
@keyframes rb{to{transform:translate(-126px,420px)}}
@media (prefers-reduced-motion: reduce){.cl,.ve,.sw,.gl,.ra,.rb{animation:none}.bo,.rp{animation:none;opacity:0}}
</style>
<rect width="1600" height="900" fill="url(#sky)"/>
<path d="${hill(41, 640, 120, 6)}" fill="#18293a"/>
<g class="bo"><path d="${bolt(200, 150, 600, 3)}" stroke="#fff4c2" stroke-width="5" fill="none" stroke-linejoin="round" filter="url(#haze)"/><path d="${bolt(200, 150, 600, 3)}" stroke="#ffffff" stroke-width="2.2" fill="none" stroke-linejoin="round"/></g>
<g class="bo b2"><path d="${bolt(1480, 140, 560, 77)}" stroke="#fff4c2" stroke-width="4" fill="none" stroke-linejoin="round" filter="url(#haze)"/><path d="${bolt(1480, 140, 560, 77)}" stroke="#ffffff" stroke-width="1.8" fill="none" stroke-linejoin="round"/></g>
<g filter="url(#soft)">
<g class="cl c2" fill="#141a2e">${clouds(301, 12, -40, 80, 220, '#2c3452')}</g>
<g class="cl" fill="#1e243c">${clouds(5, 14, 40, 90, 190, '#3d466a')}</g>
</g>
<g filter="url(#front)">
<g class="cl" fill="#1a2036" opacity=".9">${clouds(901, 9, 170, 60, 150, '#4a5478')}</g>
</g>
<circle class="bo" cx="190" cy="150" r="260" fill="url(#flare)"/><circle class="bo b2" cx="1470" cy="140" r="240" fill="url(#flare)"/>
<g class="ve" filter="url(#wide)" mask="url(#fade)">
<path d="M40 200L260 200L170 720L-60 720Z" fill="url(#veil)"/>
<path d="M1320 190L1560 190L1500 700L1250 700Z" fill="url(#veil)"/>
</g>
<path d="${hill(7, 700, 110, 5)}" fill="#1a3530"/>
${([[58, 686], [366, 682], [1540, 680]] as const).map(([x, y]) => `<path d="M${x} ${y}h22v-10l-11-7l-11 7Z" fill="#14241f"/><rect x="${x + 4}" y="${y - 8}" width="5" height="4" fill="${WARM}" opacity=".6"/>`).join('')}
<path d="${hill(113, 760, 90, 4)}" fill="#1f4334"/>
${tree(180, 760, 1.3, 0)}${tree(1040, 726, 1.0, 2)}${tree(1470, 742, 1.4, 4)}
<g>
<circle cx="1215" cy="660" r="150" fill="url(#glow)" class="gl"/>
<rect x="1100" y="610" width="230" height="110" fill="#7a4a2a"/>
<rect x="1272" y="520" width="26" height="70" fill="#5d6478"/>
<path d="M1080 616L1215 520L1350 616Z" fill="#a33a3a"/>
<path d="M1074 618L1215 516L1356 618L1346 624L1215 530L1084 624Z" fill="#7d2b2b"/>
<path d="M1110 600L1215 526L1320 600" stroke="#d9a0a0" stroke-width="2" fill="none" opacity=".25"/>
<rect x="1124" y="640" width="44" height="40" fill="${late ? '#3a2a1a' : WARM}"/>
<rect x="1262" y="640" width="44" height="40" fill="${WARM}" opacity="${late ? 0.75 : 1}"/>
<g stroke="#4a2c14" stroke-width="4" fill="none"><rect x="1124" y="640" width="44" height="40"/><rect x="1262" y="640" width="44" height="40"/><path d="M1146 640V680M1124 660H1168M1284 640V680M1262 660H1306"/></g>
<rect x="1198" y="642" width="36" height="78" fill="#3a2212"/>
<circle cx="1227" cy="684" r="3" fill="#e3b23c"/>
<circle cx="1248" cy="634" r="22" fill="url(#glow)" class="gl"/>
<rect x="1244" y="626" width="8" height="12" rx="2" fill="#e3b23c"/>
</g>
<path d="${hill(211, 830, 70, 4)}" fill="#22472f"/>
<ellipse cx="1216" cy="760" rx="170" ry="40" fill="url(#glow)" opacity=".7"/>
<path d="M1200 720H1232L1262 800H1186Z" fill="url(#path)"/>
<g stroke="#3a2a1c" stroke-width="4">${Array.from({ length: 6 }, (_, i) => `<path d="M${1350 + i * 18} 714v26"/>`).join('')}<path d="M1346 722H1444M1346 732H1444" stroke-width="3"/></g>
<g fill="#2f4a63">
<ellipse cx="1150" cy="840" rx="${r1(70 * puddle)}" ry="${r1(12 * puddle)}"/>
<ellipse cx="360" cy="860" rx="${r1(90 * puddle)}" ry="${r1(14 * puddle)}"/>
<ellipse cx="1460" cy="872" rx="${r1(60 * puddle)}" ry="${r1(10 * puddle)}"/>
</g>
<ellipse cx="1150" cy="840" rx="${r1(30 * puddle)}" ry="5" fill="${WARM}" opacity=".25"/>
<g fill="none" stroke="#9fd8ef" stroke-width="1.5">
${[[1130, 840], [1175, 842], [340, 858], [395, 864], [1450, 872]].map(([x, y], i) => `<ellipse class="rp" style="animation-delay:-${(i * 1.3).toFixed(1)}s" cx="${x}" cy="${y}" rx="14" ry="3.5"/>`).join('')}
</g>
<g mask="url(#calm)">
<rect class="ra" x="0" y="-300" width="1800" height="1200" fill="url(#ra)"/>
<rect class="rb" x="0" y="-420" width="1800" height="1320" fill="url(#rb)"/>
</g>
</svg>`
}

// What the desktop backdrop shows, for screen readers.
export const alt =
  'A summer thunderstorm in the evening: dark clouds over green hills, slanting rain curtains, lightning flashing now and then far left and right, and a house with warm lit windows, a lamp by the door, a path and a small fence, far farmhouses with one lit window each, trees and rain rippling the puddles'
