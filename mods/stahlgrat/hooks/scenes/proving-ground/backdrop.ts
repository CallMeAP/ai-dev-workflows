import { hash } from '../cells'
import { blocOf, CONCRETE, dayPart, FLASH, FLASH_HOT, LAMP, mix, MUD, SAND, STEEL, TRACK, TUNDRA, WATER } from '../palette'
import type { DayPart } from '../palette'
import type { SceneBackdrop } from '../scene'

// Proving Ground on the desktop: low-poly Saltspur Atoll under an overcast sky.
// Range Control and the lagoon on the left, the lanes, hulks and berm on the right,
// the vehicle course along the foot. The middle stays open for the chat. More
// context, more haze, tracers, rockets, a helicopter and a jet pass.

export const ALT =
  'Low-poly Saltspur Atoll under an overcast sky: Range Control by the lagoon, a firing line, target lanes and a berm, a vehicle on the test course.'

const SKIES: Record<DayPart, readonly [string, string, string]> = {
  day: ['#2f3439', '#4d555e', '#7a8389'],
  dusk: ['#1f2027', '#4f3f3a', '#9a6444'],
  night: ['#0b0c0f', '#14171b', '#262c31'],
}
const HAZE = '#6a5a4a'
const RUST = '#6A4E3E'
const RUST_DARK = '#4A3530'

const r1 = (n: number): string => (Math.round(n * 10) / 10).toString()

// Darker at night and warmer at dusk, like the band.
const shade = (color: string, part: DayPart): string =>
  part === 'night' ? mix(color, '#0b0c0e', 0.55) : part === 'dusk' ? mix(color, '#3a2a20', 0.25) : color

// A row of facets between two heights, each triangle a slightly different shade.
const facets = (x0: number, x1: number, y0: number, y1: number, count: number, colors: readonly string[], seed: number): string => {
  const step = (x1 - x0) / count
  const jitter = (i: number, y: number): number => y + ((hash(seed + i * 7) % 13) - 6)
  let out = ''
  for (let i = 0; i < count; i += 1) {
    const a = x0 + i * step
    const b = a + step
    const c1 = colors[hash(seed + i * 3) % colors.length] as string
    const c2 = colors[hash(seed + i * 5 + 1) % colors.length] as string
    out += `<path d="M${r1(a)} ${r1(jitter(i, y0))}L${r1(b)} ${r1(jitter(i + 1, y0))}L${r1(a)} ${y1}Z" fill="${c1}"/>`
    out += `<path d="M${r1(b)} ${r1(jitter(i + 1, y0))}L${r1(b)} ${y1}L${r1(a)} ${y1}Z" fill="${c2}"/>`
  }

  return out
}

// One low-poly cloud: a flat-bottomed polygon with a few peaks.
const cloud = (x: number, y: number, w: number, seed: number): string => {
  const peaks = 4 + (hash(seed) % 3)
  const pts = [`${r1(x)},${y}`]
  for (let i = 1; i < peaks; i += 1) {
    const h = 18 + (hash(seed + i * 11) % 40)
    pts.push(`${r1(x + (w * i) / peaks)},${y - h}`)
  }
  pts.push(`${r1(x + w)},${y}`)

  return `<polygon points="${pts.join(' ')}"/>`
}

// A tank facing right, its origin at the front of the tracks on the ground.
const tank = (hull: readonly string[], accent: string): string =>
  `<polygon points="-150,0 -10,0 6,-22 -164,-22" fill="${TRACK}"/>` +
  `<polygon points="-168,-22 8,-22 -4,-44 -156,-44" fill="${hull[1]}"/>` +
  `<polygon points="-120,-44 -40,-44 -50,-70 -110,-70" fill="${hull[0]}"/>` +
  `<rect x="-40" y="-62" width="96" height="6" fill="#5d5f57"/>` +
  `<rect x="-96" y="-66" width="26" height="6" fill="${accent}"/>` +
  `<polygon points="-156,-44 -168,-22 -150,-22" fill="${hull[2]}"/>`

// A light utility vehicle facing right.
const luv = (hull: readonly string[], accent: string): string =>
  `<circle cx="-100" cy="-12" r="12" fill="${TRACK}"/><circle cx="-24" cy="-12" r="12" fill="${TRACK}"/>` +
  `<polygon points="-130,-14 8,-14 4,-36 -40,-40 -60,-60 -110,-60 -126,-40" fill="${hull[1]}"/>` +
  `<polygon points="-58,-58 -44,-40 -76,-40 -76,-58" fill="${accent}" opacity=".8"/>` +
  `<rect x="-96" y="-74" width="4" height="14" fill="#5d5f57"/>`

// A transport helicopter facing right.
const helicopter = (hull: readonly string[], accent: string): string =>
  `<polygon points="-150,-6 -60,-12 -60,4 -150,0" fill="${hull[2]}"/>` +
  `<polygon points="-160,-26 -146,-26 -140,0 -152,0" fill="${hull[2]}"/>` +
  `<polygon points="-70,-20 10,-24 40,-6 26,14 -66,14" fill="${hull[1]}"/>` +
  `<polygon points="10,-22 38,-6 18,-6" fill="${accent}" opacity=".85"/>` +
  `<rect x="-24" y="-34" width="6" height="12" fill="#3a3b36"/>` +
  `<rect class="ro" x="-110" y="-38" width="180" height="4" fill="#3a3b36"/>`

export const backdrop: SceneBackdrop = input => {
  const { intensity, local } = input
  const part = dayPart(local)
  const sky = SKIES[part]
  const dark = part !== 'day'
  const bloc = (local?.hour ?? 0) % 2 === 0 ? 'pax' : 'gec'
  const { accent, hull, tracer } = blocOf(bloc)
  const s = (c: string): string => shade(c, part)

  // Clouds along the top, two tones.
  const clouds = Array.from({ length: 9 }, (_, i) => cloud(-120 + i * 210 + (hash(i + 3) % 60), 120 + (hash(i + 9) % 80), 260 + (hash(i + 5) % 120), i * 13)).join('')

  // Targets between the firing line and the hulks.
  const targets = Array.from({ length: 7 }, (_, k) => {
    const x = 980 + k * 70
    const pop = intensity >= 1 ? ` class="pu" style="animation-delay:-${(hash(k + 4) % 50) / 10}s"` : ''

    return `<g transform="translate(${x} 676)"><rect x="-1" y="-2" width="2" height="6" fill="${s(CONCRETE[2])}"/><rect${pop} x="-7" y="-30" width="14" height="28" fill="${dark ? '#fff1c2' : '#e9e6dc'}"/></g>`
  }).join('')

  // Tracers from the firing line: more lanes as the context fills.
  const lanes = [1, 2, 4, 6][intensity] as number
  const tracers = Array.from({ length: lanes }, (_, k) => {
    const to = 980 + (hash(k * 7 + 1) % 7) * 70
    const color = k % 2 === 0 ? tracer : blocOf(bloc === 'pax' ? 'gec' : 'pax').tracer

    return `<path class="tr" style="animation-delay:-${(hash(k + 11) % 30) / 10}s" d="M712 662L${to} ${660 - (k % 3) * 2}" stroke="${color}" stroke-width="3" stroke-dasharray="36 1400" stroke-dashoffset="0"/>`
  }).join('')

  // Rockets at the hulks and their flashes in a firefight and heavier.
  const rockets =
    intensity >= 2
      ? `<path class="rk" d="M712 668L1470 664" stroke="${FLASH_HOT}" stroke-width="4" stroke-dasharray="14 2000"/>` +
        `<g class="fl" transform="translate(1492 650)"><polygon points="0,-46 12,-12 44,-14 16,6 26,40 0,18 -26,40 -16,6 -44,-14 -12,-12" fill="${FLASH_HOT}"/><circle r="14" fill="${FLASH}"/></g>`
      : ''

  // Smoke from the chimney, and from the hulks when they are hit.
  const puffs = (x: number, y: number, n: number, cls: string): string =>
    Array.from({ length: n }, (_, i) => `<circle class="${cls}" style="animation-delay:-${(i * 9) / n}s" cx="${x}" cy="${y}" r="${18 + i * 3}"/>`).join('')

  const heli =
    intensity >= 2
      ? `<g transform="translate(300 330)"><g class="hl">${helicopter([s(hull[0]), s(hull[1]), s(hull[2])], accent)}</g></g>`
      : ''
  const jet =
    intensity >= 3
      ? `<g class="jt"><polygon points="0,0 -90,-6 -120,-26 -112,0 -126,6 -60,10" fill="${s(STEEL[5])}"/><rect x="-80" y="-3" width="16" height="5" fill="${accent}"/></g>`
      : ''
  const drone =
    intensity >= 1
      ? `<g class="dr"><circle r="5" fill="#e9e6dc"/><path d="M8 0H60" stroke="#e9e6dc" stroke-width="1"/><rect x="60" y="-6" width="70" height="12" fill="#C8553D" opacity=".8"/></g>`
      : ''
  const vehicle = intensity >= 1 ? tank([s(hull[0]), s(hull[1]), s(hull[2])], accent) : luv([s(hull[0]), s(hull[1]), s(hull[2])], accent)
  const lamp = dark ? LAMP : '#3a3d3b'

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1600 900" preserveAspectRatio="xMidYMid slice">
<defs>
<linearGradient id="sk" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${sky[0]}"/><stop offset=".55" stop-color="${sky[1]}"/><stop offset="1" stop-color="${sky[2]}"/></linearGradient>
<linearGradient id="hz" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${HAZE}" stop-opacity="0"/><stop offset="1" stop-color="${s(HAZE)}" stop-opacity="${r1(intensity * 0.14)}"/></linearGradient>
</defs>
<style>
.cl{animation:cl 90s ease-in-out infinite alternate}
.sm{fill:${s('#76786f')};opacity:0;animation:sm 9s linear infinite}
.sh{fill:${s('#3a3b36')};opacity:0;animation:sm 7s linear infinite}
.bl{animation:bl 3s steps(1) infinite}
.pu{transform-box:fill-box;transform-origin:50% 100%;animation:pu 5s steps(1) infinite}
.tr{animation:tr 2.6s linear infinite}
.rk{animation:rk 6s linear infinite}
.fl{opacity:0;animation:fl 6s linear infinite}
.tk{transform:translateX(330px);animation:tk 70s linear infinite}
.hl{animation:hl 5s ease-in-out infinite alternate}
.ro{transform-box:fill-box;transform-origin:50% 50%;animation:ro .9s linear infinite}
.jt{transform:translate(-200px,150px);animation:jt 16s linear infinite}
.dr{transform:translate(1500px,260px);animation:dr 50s linear infinite}
@keyframes cl{to{transform:translateX(-80px)}}
@keyframes sm{0%{opacity:0;transform:translate(0,0)}15%{opacity:.55}100%{opacity:0;transform:translate(70px,-170px) scale(1.8)}}
@keyframes bl{50%{opacity:.15}}
@keyframes pu{60%{transform:scaleY(.08)}}
@keyframes tr{from{stroke-dashoffset:0}to{stroke-dashoffset:-1400}}
@keyframes rk{0%{stroke-dashoffset:0;opacity:1}40%{stroke-dashoffset:-760;opacity:1}41%,100%{opacity:0}}
@keyframes fl{0%,40%{opacity:0}42%{opacity:1}55%,100%{opacity:0}}
@keyframes tk{from{transform:translateX(-200px)}to{transform:translateX(1850px)}}
@keyframes hl{to{transform:translate(40px,-16px)}}
@keyframes ro{50%{transform:scaleX(.3)}}
@keyframes jt{0%{transform:translate(-200px,150px)}30%,100%{transform:translate(1900px,90px)}}
@keyframes dr{to{transform:translate(-200px,230px)}}
@media (prefers-reduced-motion: reduce){.cl,.bl,.pu,.tr,.rk,.tk,.hl,.ro,.jt,.dr{animation:none}.sm,.sh,.fl{animation:none;opacity:0}}
</style>
<rect width="1600" height="900" fill="url(#sk)"/>
<g class="cl" fill="${s('#7d848b')}" opacity=".55">${clouds}</g>
<g fill="${s('#666d74')}" opacity=".45" transform="translate(60 40)">${cloud(1200, 180, 380, 77)}${cloud(-40, 210, 340, 91)}</g>
${drone}
${jet}
<rect y="380" width="1600" height="260" fill="url(#hz)"/>
<polygon points="420,640 520,612 640,622 760,600 900,616 1040,604 1180,618 1320,606 1460,620 1600,612 1600,640" fill="${s(TUNDRA[2])}"/>
<polygon points="760,640 820,596 860,580 900,586 960,618 1000,640" fill="${s(SAND[3])}"/>
<rect y="610" width="440" height="160" fill="${s(WATER[1])}"/>
<rect y="606" width="440" height="8" fill="${s(WATER[2])}"/>
<polygon points="60,606 330,606 318,624 78,624" fill="${s(STEEL[4])}"/><polygon points="236,606 236,576 252,570 262,606" fill="${s(STEEL[4])}"/>
<g fill="${s(WATER[0])}" opacity=".5">${facets(0, 440, 660, 770, 8, [s(WATER[0]), s(WATER[1]), s(WATER[2])], 4)}</g>
${facets(420, 1600, 640, 780, 22, [s(SAND[1]), s(mix(SAND[1], SAND[0], 0.35)), s(mix(SAND[1], SAND[2], 0.45))], 21)}
${facets(0, 1600, 770, 900, 24, [s(MUD[1]), s(mix(MUD[1], MUD[0], 0.4)), s(mix(MUD[1], MUD[2], 0.35))], 55)}
<polygon points="1520,690 1560,618 1600,606 1600,780 1520,780" fill="${s(SAND[3])}"/>
<g fill="${s(CONCRETE[2])}"><rect x="1078" y="560" width="6" height="80"/><rect x="1104" y="560" width="6" height="80"/></g><rect x="1068" y="532" width="52" height="32" fill="${s(CONCRETE[1])}"/>
<rect x="1388" y="470" width="6" height="170" fill="${s(STEEL[4])}"/><circle class="bl" cx="1391" cy="466" r="6" fill="#ff5a4a"/>
<rect x="476" y="420" width="22" height="130" fill="${s(RUST)}"/>
<g>${puffs(487, 410, 4, 'sm')}</g>
<polygon points="440,560 660,560 676,580 424,580" fill="${s(CONCRETE[1])}"/>
<rect x="430" y="580" width="236" height="80" fill="${s(CONCRETE[2])}"/>
<g fill="${lamp}">${[0, 1, 2, 3, 4, 5].map(i => `<rect x="${452 + i * 34}" y="600" width="16" height="12"/>`).join('')}</g>
<text x="548" y="648" text-anchor="middle" font-family="sans-serif" font-size="13" letter-spacing="3" fill="${s('#cfccc0')}" opacity=".8">RANGE CONTROL</text>
<g fill="${s(CONCRETE[0])}">${[0, 1, 2, 3].map(i => `<rect x="${700 + i * 3}" y="${630 + i * 10}" width="4" height="${48 - i * 10}"/>`).join('')}</g>
<circle cx="702" cy="626" r="${dark ? 6 : 3}" fill="${dark ? LAMP : s(CONCRETE[0])}"/>
<polygon points="712,672 732,656 744,660 736,672" fill="${s(STEEL[3])}"/>
${targets}
<g transform="translate(1470 690)"><polygon points="-40,0 40,0 30,-24 -30,-24" fill="${s(RUST)}"/><polygon points="-18,-24 18,-24 12,-40 -12,-40" fill="${s(RUST_DARK)}"/></g>
<g>${intensity >= 2 ? puffs(1478, 640, 3, 'sh') : ''}</g>
${tracers}
${rockets}
<g fill="${s(MUD[0])}"><polygon points="560,860 620,812 680,860"/><polygon points="1160,860 1220,812 1280,860"/></g>
<g fill="${s(CONCRETE[0])}">${[0, 1, 2].map(i => `<rect x="${880 + i * 60}" y="836" width="22" height="18"/>`).join('')}</g>
<g transform="translate(0 862)"><g class="tk">${vehicle}</g></g>
${heli}
</svg>`
}
