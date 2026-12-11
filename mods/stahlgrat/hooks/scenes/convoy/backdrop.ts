import { hash } from '../cells'
import { blocOf, dayPart, FLASH, FLASH_HOT, LAMP, mix, STEEL, TRACK, WATER } from '../palette'
import type { DayPart } from '../palette'
import type { SceneBackdrop } from '../scene'

// The slope road on the desktop: Tollgate 9 in low poly. Snowy peaks far off,
// the lake calm in the middle, the hairpin road on the left with the convoy
// grinding up it, the heath and the weigh-bridge mast of the Truck Park on the
// right. More context, more haze, shots from the heath, an ambush from the
// rocks above the road, a roadside blast and an escort helicopter.

export const ALT =
  'Low-poly Tollgate 9 slope: a supply convoy of trucks and armoured escorts climbs a hairpin road on the left under snowy peaks, a calm lake in the middle, heath and a mast on the right.'

const SKIES: Record<DayPart, readonly [string, string, string]> = {
  day: ['#3a4148', '#56606a', '#8a9296'],
  dusk: ['#24262e', '#4f3f3a', '#9a6444'],
  night: ['#0b0c0f', '#14171b', '#262c31'],
}
const HILL = ['#4a5236', '#3f472f', '#353c29', '#55603e'] as const
const PEAK = ['#5d6168', '#4c5056', '#6c7076'] as const
const SNOW = '#d9dcd6'
const ROAD = '#8a7f68'
const ROCK = ['#6b6a60', '#5a5a52'] as const
const CANVAS = '#cdbb8a'
const HAZE = '#8a8f88'

const r1 = (n: number): string => (Math.round(n * 10) / 10).toString()
const shade = (color: string, part: DayPart): string =>
  part === 'night' ? mix(color, '#0b0c0e', 0.55) : part === 'dusk' ? mix(color, '#3a2a20', 0.25) : color

// A row of facets between two heights, each triangle its own shade.
const facets = (x0: number, x1: number, y0: number, y1: number, count: number, colors: readonly string[], seed: number): string => {
  const step = (x1 - x0) / count
  const jitter = (i: number): number => y0 + ((hash(seed + i * 7) % 15) - 7)
  let out = ''
  for (let i = 0; i < count; i += 1) {
    const a = x0 + i * step
    const b = a + step
    out += `<path d="M${r1(a)} ${r1(jitter(i))}L${r1(b)} ${r1(jitter(i + 1))}L${r1(a)} ${y1}Z" fill="${colors[hash(seed + i * 3) % colors.length]}"/>`
    out += `<path d="M${r1(b)} ${r1(jitter(i + 1))}L${r1(b)} ${y1}L${r1(a)} ${y1}Z" fill="${colors[hash(seed + i * 5 + 1) % colors.length]}"/>`
  }
  return out
}

const star = (r: number): string => {
  const pts = Array.from({ length: 16 }, (_, i) => {
    const a = (i * Math.PI) / 8
    const d = i % 2 === 0 ? r : r * 0.38
    return `${r1(Math.cos(a) * d)},${r1(Math.sin(a) * d)}`
  })
  return `<polygon points="${pts.join(' ')}" fill="${FLASH_HOT}"/><circle r="${r1(r * 0.3)}" fill="${FLASH}"/>`
}

// Convoy vehicles facing right, origin at the rear wheel's foot.
const escort = (hull: readonly string[], accent: string): string =>
  `<polygon points="-6,-10 60,-10 66,-26 54,-46 0,-46 -6,-30" fill="${hull[1]}"/><polygon points="40,-44 54,-44 62,-28 40,-28" fill="#8fa3a8"/>` +
  `<rect x="18" y="-54" width="14" height="8" fill="#5d5f57"/><rect x="4" y="-44" width="14" height="4" fill="${accent}"/>` +
  `<circle cx="8" cy="-6" r="8" fill="${TRACK}"/><circle cx="48" cy="-6" r="8" fill="${TRACK}"/>`
const truck = (hull: readonly string[], canvas: string): string =>
  `<polygon points="-8,-12 54,-12 54,-50 -8,-50" fill="${canvas}"/><polygon points="56,-12 84,-12 86,-36 76,-44 56,-44" fill="${hull[1]}"/><polygon points="70,-42 78,-42 84,-32 70,-32" fill="#8fa3a8"/>` +
  `<rect x="-10" y="-14" width="96" height="6" fill="${hull[2]}"/><circle cx="6" cy="-6" r="8" fill="${TRACK}"/><circle cx="30" cy="-6" r="8" fill="${TRACK}"/><circle cx="72" cy="-6" r="8" fill="${TRACK}"/>`

export const backdrop: SceneBackdrop = input => {
  const { intensity, local } = input
  const part = dayPart(local)
  const sky = SKIES[part]
  const dark = part !== 'day'
  const s = (c: string): string => shade(c, part)
  const bloc = (local?.hour ?? 0) % 2 === 0 ? 'pax' : 'gec'
  const own = blocOf(bloc)
  const foe = blocOf(bloc === 'pax' ? 'gec' : 'pax')
  const hull = own.hull.map(s)
  const canvas = s(bloc === 'pax' ? CANVAS : '#5f6b45')

  const clouds = Array.from({ length: 6 }, (_, i) => {
    const x = -80 + i * 300 + (hash(i + 2) % 80)
    const y = 120 + (hash(i + 7) % 70)
    const w = 260 + (hash(i + 4) % 120)
    const pts = [`${x},${y}`, ...Array.from({ length: 4 }, (_, k) => `${r1(x + (w * (k + 1)) / 5)},${y - 14 - (hash(i * 9 + k) % 34)}`), `${x + w},${y}`]
    return `<polygon points="${pts.join(' ')}"/>`
  }).join('')

  // Snowy peaks: a facet each side and a cap.
  const peaks = Array.from({ length: 9 }, (_, k) => {
    const x = -60 + k * 210 + (hash(k * 3) % 70)
    const h = 150 + (hash(k * 5 + 1) % 120)
    const w = 160 + (hash(k * 7) % 80)
    const top = 560 - h
    const cap = top + h * 0.28
    return (
      `<polygon points="${x - w},560 ${x},${top} ${x},560" fill="${s(PEAK[k % 3]!)}"/><polygon points="${x},${top} ${x + w},560 ${x},560" fill="${s(PEAK[(k + 1) % 3]!)}"/>` +
      `<polygon points="${r1(x - w * 0.28)},${r1(cap)} ${x},${top} ${r1(x + w * 0.28)},${r1(cap)} ${x},${r1(cap - 10)}" fill="${s(SNOW)}"/>`
    )
  }).join('')

  // The hairpin road on the left: three legs, the convoy on the lowest two.
  const road = `<path d="M-20 842L470 790L150 712L430 650L230 600" stroke="${s(ROAD)}" stroke-width="22" fill="none" stroke-linejoin="round"/><path d="M-20 842L470 790L150 712L430 650L230 600" stroke="${s('#6f6656')}" stroke-width="2" stroke-dasharray="14 18" fill="none"/>`
  const lowLeg = Math.atan2(790 - 842, 470 + 20) * (180 / Math.PI)
  const nearConvoy =
    `<g transform="translate(-20 842) rotate(${r1(lowLeg)})"><g class="cv">` +
    `<g transform="translate(0 0)">${escort(hull, own.accent)}</g><g transform="translate(-110 0)">${truck(hull, canvas)}</g>` +
    `<g transform="translate(-230 0)">${truck(hull, canvas)}</g><g transform="translate(-330 0)">${escort(hull, own.accent)}</g>` +
    (dark ? `<circle cx="68" cy="-16" r="4" fill="${LAMP}"/>` : '') +
    `</g></g>`
  // The middle leg runs to the left: mirror the trucks so they face that way.
  const midLeg = Math.atan2(712 - 790, 470 - 150) * (180 / Math.PI)
  const farConvoy = `<g transform="translate(470 784) scale(-.6 .6) rotate(${r1(midLeg)})"><g class="cw">${truck(hull, canvas)}<g transform="translate(-110 0)">${truck(hull, canvas)}</g></g></g>`

  // Rocks above the road where the ambush waits, and the action by mood.
  const rocks = `<polygon points="250,700 300,664 340,676 360,706" fill="${s(ROCK[0])}"/><polygon points="300,664 330,640 352,660 340,676" fill="${s(ROCK[1])}"/>`
  const contact =
    intensity >= 1
      ? Array.from({ length: intensity === 1 ? 1 : 2 }, (_, k) => `<path class="sh" style="animation-delay:-${k * 2.2}s" d="M${1250 + k * 160} 600L${300 + k * 60} 800" stroke="${foe.tracer}" stroke-width="2" stroke-dasharray="40 1400"/>`).join('')
      : ''
  const ambush =
    intensity >= 2
      ? `<g class="am" transform="translate(320 670)">${star(22)}</g><path class="rk" d="M320 670L230 808" stroke="${FLASH_HOT}" stroke-width="4" stroke-dasharray="16 300"/>` +
        `<g class="hit" transform="translate(222 812)"><circle r="40" fill="${FLASH_HOT}" opacity=".25"/>${star(26)}</g>` +
        `<path class="rf" d="M120 790L320 672" stroke="${own.tracer}" stroke-width="3" stroke-dasharray="26 60"/>`
      : ''
  const blast =
    intensity === 3
      ? `<g class="bl" transform="translate(80 836)"><circle r="56" fill="${FLASH_HOT}" opacity=".22"/>${star(34)}</g>` +
        Array.from({ length: 4 }, (_, i) => `<circle class="sm" style="animation-delay:-${i * 2.5}s" cx="80" cy="820" r="${26 + i * 5}"/>`).join('')
      : ''
  const heli =
    intensity === 3
      ? `<g transform="translate(380 420)"><g class="hl"><polygon points="-90,-4 0,-10 0,8 -90,2" fill="${hull[2]}"/><polygon points="0,-20 70,-26 96,-6 84,16 0,16" fill="${hull[1]}"/><rect x="40" y="-36" width="6" height="12" fill="#3a3b36"/><rect class="ro" x="-40" y="-40" width="170" height="4" fill="#3a3b36"/><rect x="60" y="-22" width="20" height="5" fill="${own.accent}"/></g></g>`
      : ''

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1600 900" preserveAspectRatio="xMidYMid slice">
<defs>
<linearGradient id="sk" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${sky[0]}"/><stop offset=".6" stop-color="${sky[1]}"/><stop offset="1" stop-color="${sky[2]}"/></linearGradient>
<linearGradient id="hz" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${HAZE}" stop-opacity="0"/><stop offset="1" stop-color="${s(HAZE)}" stop-opacity="${r1(0.15 + intensity * 0.1)}"/></linearGradient>
</defs>
<style>
.cl{animation:cl 120s ease-in-out infinite alternate}
.cv{transform:translateX(300px);animation:cv 60s linear infinite}
.cw{transform:translateX(200px);animation:cw 60s linear infinite}
.sh{opacity:0;animation:sh 6s linear infinite}
.am,.hit{opacity:0;animation:am 7s linear infinite}
.hit{animation-name:hi}
.rk{opacity:0;animation:rk 7s linear infinite}
.rf{animation:rf 3s linear infinite}
.bl{opacity:0;animation:am 9s linear infinite}
.sm{fill:${s('#76786f')};opacity:0;animation:sm 10s linear infinite}
.hl{animation:hl 6s ease-in-out infinite alternate}
.ro{transform-box:fill-box;transform-origin:50% 50%;animation:ro .9s linear infinite}
@keyframes cl{to{transform:translateX(-90px)}}
@keyframes cv{from{transform:translateX(0)}to{transform:translateX(400px)}}
@keyframes cw{from{transform:translateX(0)}to{transform:translateX(440px)}}
@keyframes sh{0%{opacity:1;stroke-dashoffset:0}15%{opacity:1;stroke-dashoffset:-1100}16%,100%{opacity:0}}
@keyframes am{0%{opacity:1}8%,100%{opacity:0}}
@keyframes hi{0%,14%{opacity:0}16%{opacity:1}26%,100%{opacity:0}}
@keyframes rk{0%{opacity:1;stroke-dashoffset:0}15%{opacity:1;stroke-dashoffset:-170}16%,100%{opacity:0}}
@keyframes rf{to{stroke-dashoffset:-172}}
@keyframes sm{0%{opacity:0;transform:translate(0,0)}15%{opacity:.5}100%{opacity:0;transform:translate(50px,-200px) scale(1.8)}}
@keyframes hl{to{transform:translate(50px,-14px)}}
@keyframes ro{50%{transform:scaleX(.3)}}
@media (prefers-reduced-motion: reduce){.cl,.cv,.cw,.sh,.am,.hit,.rk,.rf,.bl,.sm,.hl,.ro{animation:none}.sh,.am,.hit,.rk,.bl,.sm{opacity:0}}
</style>
<rect width="1600" height="900" fill="url(#sk)"/>
<g class="cl" fill="${s(dark ? '#2a2f34' : '#9aa1a5')}" opacity=".5">${clouds}</g>
${peaks}
<rect y="400" width="1600" height="200" fill="url(#hz)"/>
${facets(0, 1600, 560, 640, 24, [s(HILL[0]), s(HILL[3]), s(HILL[1])], 9)}
<polygon points="520,640 1180,640 1240,700 460,700" fill="${s(WATER[1])}"/><path d="M600 664H760M860 680H1060" stroke="${s('#cfe3e8')}" stroke-width="2" opacity=".35"/>
${facets(1100, 1600, 620, 740, 14, [s(HILL[0]), s(HILL[1]), s(HILL[3])], 33)}
${facets(1100, 1600, 740, 900, 12, [s(HILL[1]), s(HILL[2]), s(HILL[0])], 47)}
<rect x="1400" y="470" width="6" height="170" fill="${s(STEEL[4])}"/><rect x="1386" y="470" width="34" height="8" fill="${s(STEEL[4])}"/><circle cx="1403" cy="464" r="5" fill="${dark ? '#ff5a4a' : s('#5d5f57')}"/>
${facets(0, 1100, 700, 900, 18, [s(HILL[1]), s(HILL[2]), s(HILL[0])], 61)}
<polygon points="0,580 200,560 520,640 560,900 0,900" fill="${s(HILL[1])}"/>
<polygon points="0,580 200,560 360,600 120,700 0,680" fill="${s(HILL[3])}"/>
<polygon points="120,700 360,600 520,640 480,760" fill="${s(HILL[0])}"/>
<polygon points="0,680 120,700 480,760 560,900 0,900" fill="${s(HILL[2])}"/>
${road}
${rocks}
${farConvoy}
${nearConvoy}
${contact}
${ambush}
${blast}
${heli}
</svg>`
}
