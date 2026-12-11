import { hash } from '../cells'
import { BARREL, blocOf, CONCRETE, dayPart, FLASH, FLASH_HOT, FOAM, LAMP, mix, MUTED, TUNDRA, WATER } from '../palette'
import type { Bloc, DayPart } from '../palette'
import type { SceneBackdrop } from '../scene'

// Harrow Dam LZ on the desktop: the dam and its spillway on the left, Cairn Moor
// in the middle, a transport helicopter hovering over a smoke marker on the right
// with ropes down, a birch edge beyond. The middle stays open for the chat. More
// context, more haze, door gun tracers, return fire, an escort and rockets.

export const ALT =
  'Low-poly Cairn Moor below Harrow Dam: a transport helicopter hovers over a smoke marker with ropes down, the dam and its spillway on the left.'

const SKIES: Record<DayPart, readonly [string, string, string]> = {
  day: ['#2f3439', '#4d555e', '#7a8389'],
  dusk: ['#1f2027', '#4f3f3a', '#9a6444'],
  night: ['#0b0c0f', '#14171b', '#262c31'],
}
const HAZE = '#6a5a4a'
const MOOR = ['#6b6f55', '#5c6049', '#4E5440'] as const
const BIRCH = ['#9a9a4a', '#7f8a44', '#b0a45a'] as const
const MARKER = '#c9d16a'

const r1 = (n: number): string => (Math.round(n * 10) / 10).toString()

const shade = (color: string, part: DayPart): string =>
  part === 'night' ? mix(color, '#0b0c0e', 0.55) : part === 'dusk' ? mix(color, '#3a2a20', 0.25) : color

const ridge = (y: number, amp: number, knots: number, seed: number, fill: string): string => {
  const pts = ['0,900']
  for (let i = 0; i <= knots; i += 1) pts.push(`${r1((1600 * i) / knots)},${r1(y - (hash(seed + i * 13) % amp))}`)
  pts.push('1600,900')

  return `<polygon points="${pts.join(' ')}" fill="${fill}"/>`
}

const facets = (y0: number, y1: number, count: number, colors: readonly string[], seed: number): string => {
  const step = 1600 / count
  let out = ''
  for (let i = 0; i < count; i += 1) {
    const a = i * step
    const top = y0 - (hash(seed + i) % 24)
    const next = y0 - (hash(seed + i + 1) % 24)
    const c = (k: number): string => colors[hash(seed + i * 7 + k) % colors.length] as string
    out += `<path d="M${r1(a)} ${top}L${r1(a + step)} ${next}L${r1(a + step * 0.5)} ${y1}Z" fill="${c(0)}"/>`
    out += `<path d="M${r1(a)} ${top}L${r1(a + step * 0.5)} ${y1}L${r1(a)} ${y1}Z" fill="${c(1)}"/>`
    out += `<path d="M${r1(a + step)} ${next}L${r1(a + step)} ${y1}L${r1(a + step * 0.5)} ${y1}Z" fill="${c(2)}"/>`
  }

  return out
}

const cloud = (x: number, y: number, w: number, seed: number): string => {
  const peaks = 4 + (hash(seed) % 3)
  const pts = [`${r1(x)},${y}`]
  for (let i = 1; i < peaks; i += 1) pts.push(`${r1(x + (w * i) / peaks)},${y - 16 - (hash(seed + i * 11) % 36)}`)
  pts.push(`${r1(x + w)},${y}`)

  return `<polygon points="${pts.join(' ')}"/>`
}

// A birch: pale trunk and a faceted crown.
const birch = (x: number, base: number, h: number, crown: string, dark: string, trunk: string): string =>
  `<rect x="${x - 2}" y="${base - h}" width="4" height="${h}" fill="${trunk}"/>` +
  `<polygon points="${x},${base - h - 30} ${x - 16},${base - h + 8} ${x},${base - h + 14}" fill="${crown}"/>` +
  `<polygon points="${x},${base - h - 30} ${x},${base - h + 14} ${x + 16},${base - h + 8}" fill="${dark}"/>`

// Transport helicopter facing left, origin at the cabin centre.
const transport = (hull: readonly string[], accent: string): string =>
  `<polygon points="-80,-26 40,-30 60,-10 54,18 -70,18 -96,0" fill="${hull[1]}"/>` +
  `<polygon points="-96,0 -80,-26 -60,-24 -74,2" fill="${hull[0]}"/>` +
  `<rect x="-40" y="-20" width="30" height="32" fill="#1b1c19"/>` +
  `<polygon points="54,-14 200,-8 200,0 54,6" fill="${hull[2]}"/>` +
  `<rect x="120" y="-8" width="22" height="6" fill="${accent}"/>` +
  `<polygon points="196,-30 210,-30 206,6 196,6" fill="${hull[2]}"/>` +
  `<path d="M-70 34H40M-60 18V34M30 18V34" stroke="${BARREL}" stroke-width="4"/>` +
  `<rect x="-6" y="-44" width="8" height="14" fill="#3a3b36"/>` +
  `<rect class="ro" x="-140" y="-48" width="280" height="5" fill="#3a3b36"/>` +
  `<g transform="translate(203 -12)"><rect class="tr2" x="-3" y="-22" width="6" height="44" fill="#3a3b36"/></g>`

// Attack helicopter facing right, origin at the nose.
const escort = (hull: readonly string[], accent: string): string =>
  `<polygon points="-150,-4 -60,-10 -60,4 -150,0" fill="${hull[2]}"/>` +
  `<polygon points="-70,-14 -30,-26 0,-8 -6,8 -66,10" fill="${hull[1]}"/>` +
  `<polygon points="-30,-26 -12,-20 -4,-8 -26,-10" fill="${hull[0]}"/>` +
  `<rect x="-66" y="0" width="40" height="5" fill="${hull[2]}"/><rect x="-110" y="-6" width="14" height="5" fill="${accent}"/>` +
  `<rect class="ro" x="-120" y="-34" width="180" height="4" fill="#3a3b36"/>`

export const backdrop: SceneBackdrop = input => {
  const { intensity, local } = input
  const part = dayPart(local)
  const sky = SKIES[part]
  const dark = part !== 'day'
  const s = (c: string): string => shade(c, part)
  const bloc: Bloc = (local?.hour ?? 0) % 2 === 0 ? 'pax' : 'gec'
  const own = blocOf(bloc)
  const foe = blocOf(bloc === 'pax' ? 'gec' : 'pax')
  const hull = [s(own.hull[0]), s(own.hull[1]), s(own.hull[2])]

  const clouds = Array.from({ length: 8 }, (_, i) => cloud(-100 + i * 220 + (hash(i + 2) % 60), 120 + (hash(i + 8) % 70), 240 + (hash(i + 4) % 120), i * 19)).join('')
  const birches = Array.from({ length: 26 }, (_, i) => {
    const x = 1250 + i * 14 + (hash(i * 5) % 10)
    const c = hash(i * 3) % 3
    return birch(x, 690 + (hash(i) % 8), 50 + (hash(i * 7) % 50), s(BIRCH[c] as string), s(BIRCH[(c + 1) % 3] as string), s('#d8d4c8'))
  }).join('')
  const lamps = [0, 1, 2, 3, 4].map(i => `<circle cx="${40 + i * 80}" cy="480" r="${dark ? 5 : 3}" fill="${dark ? LAMP : s(CONCRETE[0])}"/>`).join('')

  // The smoke marker and the squad on the ropes.
  const marker = Array.from({ length: 5 }, (_, i) => `<circle class="mk" style="animation-delay:-${r1(i * 1.4)}s" cx="1100" cy="712" r="${14 + i * 3}"/>`).join('')
  const squad = [0, 1, 2].map(i => `<rect class="fr" style="animation-delay:-${r1(i * 1.7)}s" x="${1080 + (i % 2) * 34}" y="560" width="8" height="16" fill="${s(MUTED)}"/>`).join('')

  const gun =
    intensity >= 1
      ? Array.from({ length: [0, 1, 2, 3][intensity] as number }, (_, k) =>
          `<path class="tg" style="animation-delay:-${r1(k * 0.9)}s" d="M1080 560L${1300 + k * 60} ${680 - k * 10}" stroke="${own.tracer}" stroke-width="3" stroke-dasharray="26 900"/>`,
        ).join('')
      : ''
  const back =
    intensity >= 2
      ? `<path class="tg" style="animation-delay:-1.5s" d="M1420 660L1160 540" stroke="${foe.tracer}" stroke-width="3" stroke-dasharray="22 900"/>`
      : ''
  const esc =
    intensity >= 2
      ? `<g transform="translate(470 300)"><g class="hl">${escort(hull, own.accent)}</g></g>` +
        (intensity === 3
          ? `<path class="rk" d="M480 304L1390 650" stroke="${FLASH_HOT}" stroke-width="4" stroke-dasharray="14 1200"/>` +
            `<g class="fl" transform="translate(1400 650)"><polygon points="0,-40 10,-10 40,-12 14,6 22,36 0,16 -22,36 -14,6 -40,-12 -10,-10" fill="${FLASH_HOT}"/><circle r="12" fill="${FLASH}"/></g>`
          : '')
      : ''
  const smokes = intensity >= 2 ? Array.from({ length: intensity }, (_, i) => `<circle class="sm" style="animation-delay:-${r1(i * 2.2)}s" cx="${1380 + i * 40}" cy="620" r="${18 + i * 4}"/>`).join('') : ''

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1600 900" preserveAspectRatio="xMidYMid slice">
<defs>
<linearGradient id="sk" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${sky[0]}"/><stop offset=".55" stop-color="${sky[1]}"/><stop offset="1" stop-color="${sky[2]}"/></linearGradient>
<linearGradient id="hz" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${HAZE}" stop-opacity="0"/><stop offset="1" stop-color="${s(HAZE)}" stop-opacity="${r1(intensity * 0.14)}"/></linearGradient>
</defs>
<style>
.cl{animation:cl 100s ease-in-out infinite alternate}
.ro{transform-box:fill-box;transform-origin:50% 50%;animation:ro 1.2s linear infinite}
.tr2{transform-box:fill-box;transform-origin:50% 50%;animation:ro .8s linear infinite}
.hv{animation:hv 7s ease-in-out infinite alternate}
.hl{animation:hl 6s ease-in-out infinite alternate}
.mk{fill:${MARKER};opacity:0;animation:mk 7s linear infinite}
.sm{fill:${s('#5d5f57')};opacity:0;animation:sm 8s linear infinite}
.fr{animation:fr 5s linear infinite}
.sp{animation:sp 3s linear infinite}
.tg{animation:tg 3s linear infinite}
.rk{animation:rk 6s linear infinite}
.fl{opacity:0;animation:fl 6s linear infinite}
@keyframes cl{to{transform:translateX(-80px)}}
@keyframes ro{50%{transform:scaleX(.3)}}
@keyframes hv{to{transform:translateY(-10px)}}
@keyframes hl{to{transform:translate(50px,-16px)}}
@keyframes mk{0%{opacity:0;transform:translate(0,0)}12%{opacity:.6}100%{opacity:0;transform:translate(120px,-90px) scale(2.2)}}
@keyframes sm{0%{opacity:0;transform:translate(0,0)}15%{opacity:.5}100%{opacity:0;transform:translate(-60px,-170px) scale(1.8)}}
@keyframes fr{0%{transform:translateY(0)}60%,100%{transform:translateY(130px)}}
@keyframes sp{to{transform:translateY(24px)}}
@keyframes tg{from{stroke-dashoffset:0}to{stroke-dashoffset:-900}}
@keyframes rk{0%{stroke-dashoffset:0;opacity:1}40%{stroke-dashoffset:-1000;opacity:1}41%,100%{opacity:0}}
@keyframes fl{0%,40%{opacity:0}42%{opacity:1}55%,100%{opacity:0}}
@media (prefers-reduced-motion: reduce){.cl,.ro,.tr2,.hv,.hl,.fr,.sp,.tg,.rk{animation:none}.mk,.sm,.fl{animation:none;opacity:0}}
</style>
<rect width="1600" height="900" fill="url(#sk)"/>
<g class="cl" fill="${s('#7d848b')}" opacity=".5">${clouds}</g>
${ridge(560, 80, 12, 3, mix(sky[2], s(TUNDRA[2]), 0.45))}
<rect y="380" width="1600" height="300" fill="url(#hz)"/>
${ridge(640, 50, 10, 29, s(TUNDRA[1]))}
<polygon points="0,470 440,470 470,690 0,690" fill="${s(CONCRETE[1])}"/>
<polygon points="0,470 440,470 446,486 0,486" fill="${s(CONCRETE[0])}"/>
<g fill="${s(CONCRETE[2])}">${[0, 1, 2, 3, 4].map(i => `<rect x="${60 + i * 80}" y="486" width="6" height="204"/>`).join('')}</g>
<rect x="360" y="486" width="50" height="204" fill="${s(WATER[0])}"/>
<g class="sp" fill="${s(FOAM)}" opacity=".6">${[0, 1, 2, 3, 4, 5, 6, 7].map(i => `<rect x="${364 + (i % 3) * 14}" y="${470 + i * 26}" width="10" height="12"/>`).join('')}</g>
${lamps}
<polygon points="0,690 520,690 560,730 0,730" fill="${s(WATER[1])}"/>
${facets(700, 790, 18, [s(MOOR[0]), s(mix(MOOR[0], MOOR[1], 0.5)), s(MOOR[1])], 7)}
${birches}
${smokes}
<polygon points="860,716 876,690 892,716" fill="${s(CONCRETE[1])}"/>
${marker}
<rect x="1096" y="704" width="8" height="10" fill="${MARKER}"/>
${esc}
<g transform="translate(1100 520)"><g class="hv">${transport(hull, own.accent)}</g></g>
<path d="M1084 540V700M1118 540V700" stroke="${s('#b8b4a4')}" stroke-width="2"/>
${squad}
${gun}
${back}
${facets(790, 900, 16, [s(MOOR[1]), s(mix(MOOR[1], MOOR[2], 0.3)), s(mix(MOOR[1], MOOR[2], 0.5))], 41)}
</svg>`
}
