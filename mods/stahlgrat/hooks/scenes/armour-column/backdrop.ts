import { hash } from '../cells'
import { BARREL, blocOf, CONCRETE, dayPart, FLASH, FLASH_HOT, LAMP, mix, MUD, SAND, STEEL, TRACK, TUNDRA } from '../palette'
import type { Bloc, DayPart } from '../palette'
import type { SceneBackdrop } from '../scene'

// Grenzwald column on the desktop: low-poly hills and border forest, the wall with
// a watchtower, and an armour column on the Long fields road with dust behind it.
// The middle stays open for the chat. More context, more haze, distant flashes,
// an enemy helicopter under AA fire and a jet pass.

export const ALT =
  'Low-poly border forest in Grenzwald: an armour column with a mobile AA escort drives along a road below wooded hills and a border wall.'

const SKIES: Record<DayPart, readonly [string, string, string]> = {
  day: ['#2f3439', '#4d555e', '#7a8389'],
  dusk: ['#1f2027', '#4f3f3a', '#9a6444'],
  night: ['#0b0c0f', '#14171b', '#262c31'],
}
const HAZE = '#6a5a4a'
const FOREST = ['#35523a', '#2a4430', '#203626'] as const
const HILL = ['#566049', '#4b5540', '#3f4836'] as const

const r1 = (n: number): string => (Math.round(n * 10) / 10).toString()

const shade = (color: string, part: DayPart): string =>
  part === 'night' ? mix(color, '#0b0c0e', 0.55) : part === 'dusk' ? mix(color, '#3a2a20', 0.25) : color

// A ridge line as a filled polygon: straight facets between hashed knots.
const ridge = (y: number, amp: number, knots: number, seed: number, fill: string): string => {
  const pts = ['0,900']
  for (let i = 0; i <= knots; i += 1) {
    pts.push(`${r1((1600 * i) / knots)},${r1(y - (hash(seed + i * 13) % amp))}`)
  }
  pts.push('1600,900')

  return `<polygon points="${pts.join(' ')}" fill="${fill}"/>`
}

// Facets under a ridge: triangles in three shades for the low-poly look.
const facets = (y0: number, y1: number, count: number, colors: readonly string[], seed: number, x0 = 0, x1 = 1600): string => {
  const step = (x1 - x0) / count
  let out = ''
  for (let i = 0; i < count; i += 1) {
    const a = x0 + i * step
    const top = y0 - (hash(seed + i) % 30)
    const next = y0 - (hash(seed + i + 1) % 30)
    out += `<path d="M${r1(a)} ${top}L${r1(a + step)} ${next}L${r1(a + step * 0.5)} ${y1}Z" fill="${colors[hash(seed + i * 3) % colors.length]}"/>`
    out += `<path d="M${r1(a)} ${top}L${r1(a + step * 0.5)} ${y1}L${r1(a)} ${y1}Z" fill="${colors[hash(seed + i * 5 + 1) % colors.length]}"/>`
    out += `<path d="M${r1(a + step)} ${next}L${r1(a + step)} ${y1}L${r1(a + step * 0.5)} ${y1}Z" fill="${colors[hash(seed + i * 9 + 2) % colors.length]}"/>`
  }

  return out
}

// A conifer: two stacked triangles, lit side and shade side.
const conifer = (x: number, base: number, h: number, lit: string, dark: string): string =>
  `<polygon points="${x},${base - h} ${r1(x - h * 0.28)},${base} ${x},${base}" fill="${lit}"/>` +
  `<polygon points="${x},${base - h} ${x},${base} ${r1(x + h * 0.28)},${base}" fill="${dark}"/>`

const cloud = (x: number, y: number, w: number, seed: number): string => {
  const peaks = 4 + (hash(seed) % 3)
  const pts = [`${r1(x)},${y}`]
  for (let i = 1; i < peaks; i += 1) pts.push(`${r1(x + (w * i) / peaks)},${y - 16 - (hash(seed + i * 11) % 36)}`)
  pts.push(`${r1(x + w)},${y}`)

  return `<polygon points="${pts.join(' ')}"/>`
}

// Vehicles facing right, origin at the front of the tracks on the ground.
const tracks = (len: number): string =>
  `<polygon points="${-len},0 -8,0 4,-18 ${-len - 12},-18" fill="${TRACK}"/>` +
  Array.from({ length: 5 }, (_, i) => `<circle cx="${r1(-len + 10 + (i * (len - 18)) / 4)}" cy="-8" r="6" fill="#3a3b36"/>`).join('')
const tank = (hull: readonly string[], accent: string): string =>
  tracks(150) +
  `<polygon points="-168,-18 8,-18 -6,-40 -156,-40" fill="${hull[1]}"/>` +
  `<polygon points="-126,-40 -44,-40 -54,-64 -118,-64" fill="${hull[0]}"/>` +
  `<rect x="-44" y="-58" width="100" height="6" fill="${BARREL}"/>` +
  `<rect x="-104" y="-62" width="24" height="6" fill="${accent}"/>`
const ifv = (hull: readonly string[], accent: string): string =>
  tracks(140) +
  `<polygon points="-160,-18 6,-18 -4,-60 -156,-60" fill="${hull[1]}"/>` +
  `<polygon points="-6,-60 6,-18 -4,-18" fill="${hull[2]}"/>` +
  `<polygon points="-96,-60 -44,-60 -50,-80 -92,-80" fill="${hull[0]}"/>` +
  `<rect x="-112" y="-78" width="16" height="14" fill="${hull[2]}"/>` +
  `<rect x="-46" y="-74" width="50" height="5" fill="${BARREL}"/>` +
  `<rect x="-86" y="-78" width="16" height="5" fill="${accent}"/>`
const spaa = (hull: readonly string[], accent: string): string =>
  tracks(140) +
  `<polygon points="-158,-18 6,-18 -6,-40 -150,-40" fill="${hull[1]}"/>` +
  `<polygon points="-110,-40 -40,-40 -46,-76 -104,-76" fill="${hull[0]}"/>` +
  `<path d="M-44 -66L30 -120M-44 -54L36 -112" stroke="${BARREL}" stroke-width="5"/>` +
  `<rect x="-130" y="-104" width="4" height="30" fill="${BARREL}"/>` +
  `<g transform="translate(-128 -106)"><g class="ds"><polygon points="-26,0 26,0 18,-10 -18,-10" fill="${STEEL[5]}"/></g></g>` +
  `<rect x="-92" y="-72" width="20" height="6" fill="${accent}"/>`

export const backdrop: SceneBackdrop = input => {
  const { intensity, local } = input
  const part = dayPart(local)
  const sky = SKIES[part]
  const dark = part !== 'day'
  const night = part === 'night'
  const s = (c: string): string => shade(c, part)
  const bloc: Bloc = (local?.hour ?? 0) % 2 === 0 ? 'pax' : 'gec'
  const enemy: Bloc = bloc === 'pax' ? 'gec' : 'pax'
  const own = blocOf(bloc)
  const foe = blocOf(enemy)
  const hull = [s(own.hull[0]), s(own.hull[1]), s(own.hull[2])]

  const clouds = Array.from({ length: 8 }, (_, i) => cloud(-100 + i * 220 + (hash(i + 2) % 60), 110 + (hash(i + 8) % 70), 240 + (hash(i + 4) % 120), i * 17)).join('')

  // Forest: dense on the left and right thirds, thin in the middle.
  const trees = Array.from({ length: 90 }, (_, i) => {
    const x = Math.round((i * 1600) / 90 + (hash(i * 7) % 14))
    const middle = x > 560 && x < 1040
    if (middle && hash(i) % 3 !== 0) return ''
    const h = (middle ? 34 : 56) + (hash(i * 3 + 1) % (middle ? 20 : 48))
    const c = hash(i * 5) % 3
    return conifer(x, 650 + (hash(i * 11) % 10), h, s(FOREST[c] as string), s(FOREST[(c + 1) % 3] as string))
  }).join('')

  // Distant fire on the hills, more spots as the context fills.
  const spots = [0, 2, 4, 6][intensity] as number
  const fire = Array.from({ length: spots }, (_, k) => {
    const x = k % 2 === 0 ? 120 + (hash(k + 3) % 400) : 1080 + (hash(k + 3) % 420)
    const y = 560 + (hash(k + 9) % 40)
    const delay = (hash(k + 21) % 60) / 10
    const smoke = intensity >= 2 ? Array.from({ length: 3 }, (_, i) => `<circle class="sm" style="animation-delay:-${r1(delay + i * 2.6)}s" cx="${x}" cy="${y - 10}" r="${14 + i * 4}"/>`).join('') : ''
    return `<g transform="translate(${x} ${y})"><polygon class="fl" style="animation-delay:-${delay}s" points="0,-22 6,-6 22,-8 8,3 12,20 0,9 -12,20 -8,3 -22,-8 -6,-6" fill="${FLASH_HOT}"/></g>${smoke}`
  }).join('')

  // The column on the road: left third and right third.
  const dust = (x: number): string =>
    Array.from({ length: 4 }, (_, i) => `<circle class="du" style="animation-delay:-${r1(i * 1.5)}s" cx="${x}" cy="700" r="${16 + i * 5}"/>`).join('')
  const lights = (x: number): string => (night ? `<polygon points="${x},694 ${x + 160},706 ${x + 160},716" fill="${LAMP}" opacity=".18"/><circle cx="${x}" cy="694" r="4" fill="${LAMP}"/>` : '')
  const at = (x: number, body: string): string => `<g transform="translate(${x} 712)">${body}</g>${lights(x + 6)}`
  const column =
    dust(150) + at(330, ifv(hull, own.accent)) +
    dust(370) + at(540, spaa(hull, own.accent)) +
    dust(1150) + at(1310, tank(hull, own.accent)) +
    (intensity >= 2 ? dust(1360) + at(1530, ifv(hull, own.accent)) : '')

  const heli =
    intensity >= 2
      ? `<g transform="translate(1180 300)"><g class="hl"><polygon points="150,-6 60,-12 60,4 150,0" fill="${s(foe.hull[2])}"/>` +
        `<polygon points="70,-20 -10,-24 -40,-6 -26,14 66,14" fill="${s(foe.hull[1])}"/><polygon points="-10,-22 -38,-6 -18,-6" fill="${foe.accent}" opacity=".85"/>` +
        `<rect class="ro" x="-80" y="-38" width="180" height="4" fill="#3a3b36"/><rect x="18" y="-34" width="6" height="12" fill="#3a3b36"/></g></g>`
      : ''
  const aa =
    intensity >= 2
      ? `<path class="tr" d="M570 590L1150 300" stroke="${own.tracer}" stroke-width="3" stroke-dasharray="30 1400"/>` +
        `<path class="tr" style="animation-delay:-1.3s" d="M576 598L1210 280" stroke="${own.tracer}" stroke-width="3" stroke-dasharray="30 1400"/>` +
        `<g class="fk" transform="translate(1250 250)"><circle r="16" fill="${FLASH}"/><circle r="30" fill="${FLASH_HOT}" opacity=".35"/></g>`
      : ''
  const drone = intensity >= 1 ? `<g class="dr"><polygon points="0,0 30,-4 40,0 30,4" fill="${s(STEEL[5])}"/><rect x="18" y="-2" width="8" height="4" fill="${foe.accent}"/></g>` : ''
  const jet =
    intensity >= 3
      ? `<g class="jt"><polygon points="0,0 90,-6 120,-24 112,0 126,6 60,10" fill="${s(STEEL[5])}"/><rect x="60" y="-3" width="16" height="5" fill="${foe.accent}"/><path d="M130 2H520" stroke="#c9ccc6" stroke-width="2" opacity=".5"/></g>`
      : ''

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1600 900" preserveAspectRatio="xMidYMid slice">
<defs>
<linearGradient id="sk" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${sky[0]}"/><stop offset=".55" stop-color="${sky[1]}"/><stop offset="1" stop-color="${sky[2]}"/></linearGradient>
<linearGradient id="hz" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${HAZE}" stop-opacity="0"/><stop offset="1" stop-color="${s(HAZE)}" stop-opacity="${r1(intensity * 0.14)}"/></linearGradient>
</defs>
<style>
.cl{animation:cl 100s ease-in-out infinite alternate}
.fl{opacity:0;transform-box:fill-box;transform-origin:50% 50%;animation:fl 6s linear infinite}
.sm{fill:${s('#5d5f57')};opacity:0;animation:sm 8s linear infinite}
.du{fill:${s(mix(SAND[2], MUD[0], 0.4))};opacity:0;animation:du 6s linear infinite}
.ds{transform-box:fill-box;transform-origin:50% 50%;animation:ds 4s linear infinite}
.hl{animation:hl 6s ease-in-out infinite alternate}
.ro{transform-box:fill-box;transform-origin:50% 50%;animation:ro 1.2s linear infinite}
.tr{animation:tr 3s linear infinite}
.fk{opacity:0;animation:fk 3s linear infinite}
.dr{transform:translate(1500px,200px);animation:dr 60s linear infinite}
.jt{transform:translate(1800px,140px);animation:jt 18s linear infinite}
@keyframes cl{to{transform:translateX(-80px)}}
@keyframes fl{0%,70%{opacity:0;transform:scale(.4)}74%{opacity:1;transform:scale(1)}86%,100%{opacity:0;transform:scale(1.2)}}
@keyframes sm{0%{opacity:0;transform:translate(0,0)}15%{opacity:.5}100%{opacity:0;transform:translate(60px,-160px) scale(1.8)}}
@keyframes du{0%{opacity:0;transform:translate(0,0)}10%{opacity:.55}100%{opacity:0;transform:translate(-150px,-40px) scale(2)}}
@keyframes ds{50%{transform:scaleX(.2)}}
@keyframes hl{to{transform:translate(-40px,-14px)}}
@keyframes ro{50%{transform:scaleX(.3)}}
@keyframes tr{from{stroke-dashoffset:0}to{stroke-dashoffset:-1400}}
@keyframes fk{0%,60%{opacity:0}64%{opacity:.9}80%,100%{opacity:0}}
@keyframes dr{to{transform:translate(-200px,180px)}}
@keyframes jt{0%{transform:translate(1800px,140px)}30%,100%{transform:translate(-700px,100px)}}
@media (prefers-reduced-motion: reduce){.cl,.ds,.hl,.ro,.tr,.dr,.jt{animation:none}.fl,.sm,.du,.fk{animation:none;opacity:0}}
</style>
<rect width="1600" height="900" fill="url(#sk)"/>
<g class="cl" fill="${s('#7d848b')}" opacity=".5">${clouds}</g>
${drone}
${jet}
${ridge(520, 70, 14, 5, mix(sky[2], s(TUNDRA[2]), 0.45))}
<rect y="380" width="1600" height="280" fill="url(#hz)"/>
${ridge(600, 90, 11, 41, s(HILL[1]))}
${facets(600, 660, 16, [s(HILL[0]), s(HILL[1]), s(HILL[2])], 77)}
${fire}
${trees}
<g fill="${s(CONCRETE[1])}"><rect x="1080" y="628" width="420" height="30"/></g><g fill="${s(CONCRETE[2])}">${[0, 1, 2, 3, 4, 5, 6].map(i => `<rect x="${1080 + i * 70}" y="622" width="8" height="36"/>`).join('')}</g>
<rect x="1440" y="560" width="10" height="70" fill="${s(CONCRETE[2])}"/><polygon points="1426,540 1464,540 1458,566 1432,566" fill="${s(CONCRETE[1])}"/><rect x="1438" y="548" width="14" height="8" fill="${dark ? LAMP : s(STEEL[3])}"/>
${facets(660, 690, 20, [s(TUNDRA[0]), s(mix(TUNDRA[0], TUNDRA[1], 0.5)), s(TUNDRA[1])], 9)}
<rect y="684" width="1600" height="40" fill="${s('#3b3c37')}"/><rect y="684" width="1600" height="3" fill="${s(STEEL[4])}"/>
${heli}
${aa}
${column}
${facets(724, 900, 18, [s(TUNDRA[1]), s(mix(TUNDRA[1], TUNDRA[2], 0.25)), s(mix(TUNDRA[1], TUNDRA[2], 0.45))], 33)}
</svg>`
}
