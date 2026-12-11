import { hash } from '../cells'
import { BARREL, blocOf, CONCRETE, dayPart, FLASH, FLASH_HOT, FOAM, LAMP, mix, SAND, STEEL, TRACER_GEC, TRACER_PAX, TRACK, WATER } from '../palette'
import type { DayPart } from '../palette'
import type { SceneBackdrop } from '../scene'

// Saltspur Atoll on the desktop: the north beach under low cloud. The sea, the
// carrier and the landing hovercraft with the swimming APC on the left; Signal
// Dune with the casemate and the beacon tower on the right. The middle stays open
// water. More context, more haze, tracers, shell hits, a helicopter and a jet.

export const ALT =
  'Low-poly beach landing under low cloud: a carrier on the horizon, a hovercraft and an amphibious APC in the surf, a dune with a casemate and a beacon tower.'

const SKIES: Record<DayPart, readonly [string, string, string]> = {
  day: ['#2f3439', '#4d555e', '#7a8389'],
  dusk: ['#1f2027', '#4f3f3a', '#9a6444'],
  night: ['#0b0c0f', '#14171b', '#262c31'],
}
const GRASS = '#5f6b45'

const r1 = (n: number): string => (Math.round(n * 10) / 10).toString()

const shade = (color: string, part: DayPart): string =>
  part === 'night' ? mix(color, '#0b0c0e', 0.55) : part === 'dusk' ? mix(color, '#3a2a20', 0.25) : color

const facets = (x0: number, x1: number, y0: number, y1: number, count: number, colors: readonly string[], seed: number): string => {
  const step = (x1 - x0) / count
  const jitter = (i: number): number => y0 + ((hash(seed + i * 7) % 13) - 6)
  let out = ''
  for (let i = 0; i < count; i += 1) {
    const a = x0 + i * step
    const b = a + step
    out += `<path d="M${r1(a)} ${r1(jitter(i))}L${r1(b)} ${r1(jitter(i + 1))}L${r1(a)} ${y1}Z" fill="${colors[hash(seed + i * 3) % colors.length]}"/>`
    out += `<path d="M${r1(b)} ${r1(jitter(i + 1))}L${r1(b)} ${y1}L${r1(a)} ${y1}Z" fill="${colors[hash(seed + i * 5 + 1) % colors.length]}"/>`
  }
  return out
}

const cloud = (x: number, y: number, w: number, seed: number): string => {
  const peaks = 4 + (hash(seed) % 3)
  const pts = [`${r1(x)},${y}`]
  for (let i = 1; i < peaks; i += 1) pts.push(`${r1(x + (w * i) / peaks)},${y - 18 - (hash(seed + i * 11) % 40)}`)
  pts.push(`${r1(x + w)},${y}`)
  return `<polygon points="${pts.join(' ')}"/>`
}

// Mudlark HL-5 facing right: skirt, deck, two ducted fans, cabin on the right.
const hover = (hull: readonly string[], accent: string): string =>
  `<polygon points="-230,0 10,0 24,-22 -240,-22" fill="${TRACK}"/>` +
  `<polygon points="-236,-22 20,-22 12,-40 -228,-40" fill="${hull[1]}"/>` +
  `<polygon points="-236,-22 -228,-40 -214,-22" fill="${hull[2]}"/>` +
  `<circle cx="-206" cy="-70" r="30" fill="${hull[2]}"/><circle cx="-206" cy="-70" r="20" fill="#3a3b36"/>` +
  `<circle cx="-140" cy="-70" r="30" fill="${hull[2]}"/><circle cx="-140" cy="-70" r="20" fill="#3a3b36"/>` +
  `<rect class="ro" x="-208" y="-90" width="4" height="40" fill="${BARREL}"/><rect class="ro" x="-142" y="-90" width="4" height="40" fill="${BARREL}"/>` +
  `<polygon points="-40,-40 4,-40 -6,-76 -36,-76" fill="${hull[0]}"/><rect x="-32" y="-70" width="20" height="10" fill="#3a3d3b"/>` +
  `<rect x="-30" y="-84" width="18" height="6" fill="${accent}"/>`

// Seawall SW-7 swimming, facing right: only the upper hull and turret show.
const apc = (hull: readonly string[], accent: string): string =>
  `<polygon points="-140,0 10,0 26,-18 -136,-30" fill="${hull[1]}"/>` +
  `<polygon points="-30,-30 6,-30 2,-48 -26,-48" fill="${hull[0]}"/><rect x="2" y="-42" width="30" height="4" fill="${BARREL}"/>` +
  `<rect x="-24" y="-54" width="16" height="5" fill="${accent}"/>`

// Corvid VK-9 facing right.
const heli = (hull: readonly string[], accent: string): string =>
  `<polygon points="-150,-6 -60,-12 -60,4 -150,0" fill="${hull[2]}"/>` +
  `<polygon points="-160,-26 -146,-26 -140,0 -152,0" fill="${hull[2]}"/>` +
  `<polygon points="-70,-14 -10,-26 30,-12 40,6 -66,12" fill="${hull[1]}"/>` +
  `<polygon points="-8,-24 28,-12 6,-12" fill="${accent}" opacity=".85"/>` +
  `<rect x="-50" y="2" width="40" height="6" fill="${hull[2]}"/>` +
  `<rect x="-28" y="-36" width="6" height="12" fill="#3a3b36"/>` +
  `<rect class="ro" x="-110" y="-38" width="180" height="4" fill="#3a3b36"/>`

export const backdrop: SceneBackdrop = input => {
  const { intensity, local } = input
  const part = dayPart(local)
  const sky = SKIES[part]
  const dark = part !== 'day'
  const s = (c: string): string => shade(c, part)
  const pax = blocOf('pax')
  const ph = [s(pax.hull[0]), s(pax.hull[1]), s(pax.hull[2])]

  const clouds = Array.from({ length: 9 }, (_, i) => cloud(-120 + i * 210 + (hash(i + 3) % 60), 120 + (hash(i + 9) % 80), 260 + (hash(i + 5) % 120), i * 13)).join('')

  // Gulls: fewer as the shooting starts.
  const gulls = Array.from({ length: [6, 4, 3, 2][intensity] as number }, (_, i) => {
    const x = 160 + (hash(i * 5 + 1) % 1300)
    const y = 230 + (hash(i * 3 + 2) % 220)
    return `<g transform="translate(${x} ${y})"><path class="gu" style="animation-delay:-${(hash(i) % 20) / 10}s" d="M-14 -4L0 2L14 -4" stroke="${s('#e4e0d4')}" stroke-width="3" fill="none"/></g>`
  }).join('')

  // Foam lines rolling up the beach.
  const foam = [0, 1, 2].map(k => `<path class="fo" style="animation-delay:-${k * 2}s" d="M${640 + k * 60} ${760 + k * 30}L${1600} ${700 + k * 34}" stroke="${s(FOAM)}" stroke-width="4" opacity=".75"/>`).join('')

  // Casemate fire out to sea and return fire from the landing.
  const lanes = [1, 2, 4, 6][intensity] as number
  const tracers = Array.from({ length: lanes }, (_, k) => {
    const out = k % 2 === 0
    const d = out ? `M1286 620L${220 + (hash(k) % 6) * 50} ${760 + (k % 3) * 10}` : `M${300 + (hash(k + 3) % 4) * 30} 742L1290 626`
    return `<path class="tr" style="animation-delay:-${(hash(k + 11) % 30) / 10}s" d="${d}" stroke="${out ? TRACER_GEC : TRACER_PAX}" stroke-width="3" stroke-dasharray="40 1500"/>`
  }).join('')

  const puffs = (x: number, y: number, n: number, cls: string): string =>
    Array.from({ length: n }, (_, i) => `<circle class="${cls}" style="animation-delay:-${(i * 9) / n}s" cx="${x}" cy="${y}" r="${18 + i * 4}"/>`).join('')
  const shells =
    intensity === 3
      ? [0, 1].map(k => `<g class="fl" style="animation-delay:-${k * 3}s" transform="translate(${1380 + k * 120} ${560 + k * 20})"><polygon points="0,-44 11,-11 40,-13 15,6 24,36 0,17 -24,36 -15,6 -40,-13 -11,-11" fill="${FLASH_HOT}"/><circle r="13" fill="${FLASH}"/></g>`).join('') + puffs(1440, 520, 4, 'sh')
      : ''
  const waterSmoke = intensity >= 2 ? puffs(600, 740, 4, 'sm') : ''
  const copter = intensity >= 2 ? `<g transform="translate(360 320)"><g class="hl">${heli(ph, pax.accent)}</g></g>` : ''
  const jet =
    intensity === 3
      ? `<g class="jt"><polygon points="0,0 -90,-6 -120,-26 -112,0 -126,6 -60,10" fill="${s(STEEL[5])}"/><rect x="-80" y="-3" width="16" height="5" fill="${pax.accent}"/></g>`
      : ''
  const apcs = intensity >= 1 ? `<g class="sw" transform="translate(560 760)">${apc(ph, pax.accent)}</g><path d="M590 760q-10 -14 -30 -6" stroke="${s(FOAM)}" stroke-width="4" fill="none"/>` : ''
  const lamp = dark ? LAMP : '#3a3d3b'

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1600 900" preserveAspectRatio="xMidYMid slice">
<defs>
<linearGradient id="sk" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${sky[0]}"/><stop offset=".55" stop-color="${sky[1]}"/><stop offset="1" stop-color="${sky[2]}"/></linearGradient>
<linearGradient id="hz" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#6a5a4a" stop-opacity="0"/><stop offset="1" stop-color="${s('#6a5a4a')}" stop-opacity="${r1(intensity * 0.13)}"/></linearGradient>
</defs>
<style>
.cl{animation:cl 90s ease-in-out infinite alternate}
.gu{transform-box:fill-box;transform-origin:50% 50%;animation:gu 1.6s ease-in-out infinite alternate}
.fo{animation:fo 6s ease-in-out infinite}
.tr{animation:tr 2.8s linear infinite}
.fl{opacity:0;animation:fl 6s linear infinite}
.sm{fill:${s('#8f9188')};opacity:0;transform-box:fill-box;transform-origin:50% 50%;animation:sm 9s linear infinite}
.sh{fill:${s('#3a3b36')};opacity:0;transform-box:fill-box;transform-origin:50% 50%;animation:sm 7s linear infinite}
.hv{animation:hv 4s ease-in-out infinite alternate}
.sw{animation:sw 3s ease-in-out infinite alternate}
.hl{animation:hl 5s ease-in-out infinite alternate}
.ro{transform-box:fill-box;transform-origin:50% 50%;animation:ro .8s linear infinite}
.jt{transform:translate(-200px,150px);animation:jt 16s linear infinite}
.bl{animation:bl 3s steps(1) infinite}
@keyframes cl{to{transform:translateX(-80px)}}
@keyframes gu{to{transform:scaleY(-.6)}}
@keyframes fo{0%,100%{transform:translate(0,0);opacity:.2}50%{transform:translate(-30px,-14px);opacity:.8}}
@keyframes tr{from{stroke-dashoffset:0}to{stroke-dashoffset:-1500}}
@keyframes fl{0%,40%{opacity:0}42%{opacity:1}55%,100%{opacity:0}}
@keyframes sm{0%{opacity:0;transform:translate(0,0)}15%{opacity:.5}100%{opacity:0;transform:translate(90px,-150px) scale(1.8)}}
@keyframes hv{to{transform:translate(0,-4px)}}
@keyframes sw{to{transform:translate(560px,764px)}}
@keyframes hl{to{transform:translate(40px,-16px)}}
@keyframes ro{50%{transform:scaleX(.3)}}
@keyframes jt{0%{transform:translate(-200px,150px)}30%,100%{transform:translate(1900px,90px)}}
@keyframes bl{50%{opacity:.15}}
@media (prefers-reduced-motion: reduce){.cl,.gu,.fo,.tr,.hv,.sw,.hl,.ro,.jt,.bl{animation:none}.fl,.sm,.sh{animation:none;opacity:0}}
</style>
<rect width="1600" height="900" fill="url(#sk)"/>
<g class="cl" fill="${s('#7d848b')}" opacity=".55">${clouds}</g>
<g fill="${s('#666d74')}" opacity=".45" transform="translate(60 40)">${cloud(1200, 180, 380, 77)}${cloud(-40, 210, 340, 91)}</g>
${gulls}
${jet}
${copter}
<rect y="600" width="1600" height="300" fill="${s(WATER[1])}"/>
<g opacity=".6">${facets(0, 1600, 640, 900, 16, [s(WATER[0]), s(WATER[1]), s(WATER[2])], 5)}</g>
<rect y="596" width="1600" height="10" fill="${s(WATER[2])}"/>
<rect y="380" width="1600" height="260" fill="url(#hz)"/>
<g fill="${s(STEEL[4])}"><polygon points="70,602 360,602 346,620 84,620"/><polygon points="250,602 250,566 268,560 280,602"/><rect x="258" y="548" width="4" height="14"/></g>
<polygon points="1000,640 1120,600 1200,560 1280,540 1360,500 1440,480 1520,470 1600,466 1600,900 1000,900" fill="${s(SAND[3])}"/>
${facets(1060, 1600, 560, 700, 10, [s(SAND[2]), s(SAND[3]), s(mix(SAND[3], GRASS, 0.4))], 41)}
<polygon points="620,900 900,760 1100,700 1600,660 1600,900" fill="${s(SAND[1])}"/>
${facets(900, 1600, 700, 900, 12, [s(SAND[0]), s(SAND[1]), s(mix(SAND[1], SAND[2], 0.4))], 61)}
${foam}
<g transform="translate(1290 640)"><polygon points="-60,0 60,0 52,-50 -52,-50" fill="${s(CONCRETE[1])}"/><polygon points="-66,-50 66,-50 56,-62 -56,-62" fill="${s(CONCRETE[0])}"/><rect x="-30" y="-30" width="60" height="10" fill="${dark ? LAMP : '#1d1e1c'}"/></g>
<g fill="${s(GRASS)}">${[0, 1, 2, 3, 4, 5].map(i => `<polygon points="${1150 + i * 70},${600 - i * 18} ${1160 + i * 70},${580 - i * 18} ${1170 + i * 70},${600 - i * 18}"/>`).join('')}</g>
<rect x="1478" y="300" width="6" height="170" fill="${s(STEEL[4])}"/><rect x="1466" y="300" width="30" height="8" fill="${s(STEEL[4])}"/><circle class="bl" cx="1481" cy="294" r="6" fill="#ff5a4a"/>
<rect x="1200" y="560" width="36" height="22" fill="${s(CONCRETE[2])}"/><rect x="1210" y="566" width="14" height="6" fill="${lamp}"/>
${shells}
${waterSmoke}
${tracers}
${apcs}
<g transform="translate(400 840)"><g class="hv">${hover(ph, pax.accent)}</g></g>
<path d="M140 836q-40 -20 -90 -6M150 820q-50 -30 -110 -24" stroke="${s(FOAM)}" stroke-width="5" fill="none" opacity=".7"/>
</svg>`
}
