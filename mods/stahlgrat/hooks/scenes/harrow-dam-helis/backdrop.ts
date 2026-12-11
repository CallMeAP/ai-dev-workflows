import { hash } from '../cells'
import { blocOf, CONCRETE, dayPart, FLASH, FLASH_HOT, FOAM, LAMP, mix, STEEL, TUNDRA, WATER } from '../palette'
import type { DayPart } from '../palette'
import type { SceneBackdrop } from '../scene'

// Harrow Dam on the desktop: the dam seen from the river below. Rock abutments
// with pines and the Millrace houses on the left, the intake tower on the
// crest, the spillway pouring on the right, Mast Knoll beyond. A Corvid hovers
// on the left, a Plover on the right; more context adds a Sturmfalke pass, a
// Kranich, cannon and AA fire, rockets, flares and smoke. The middle stays calm.

export const ALT =
  'Low-poly Harrow Dam from the river below: a concrete wall with a pouring spillway between rocky slopes, helicopters hovering on both sides.'

const SKIES: Record<DayPart, readonly [string, string, string]> = {
  day: ['#3a4047', '#59626b', '#8f979c'],
  dusk: ['#1f2027', '#4f3f3a', '#9a6444'],
  night: ['#0b0c0f', '#14171b', '#262c31'],
}
const ROCK = ['#4f524b', '#45483f', '#5a5c54'] as const
const PINE = ['#2f3a2c', '#26301f'] as const
const ROOF = '#7a3b30'
const HAZE = '#6a5a4a'

const r1 = (n: number): string => (Math.round(n * 10) / 10).toString()

const shade = (color: string, part: DayPart): string =>
  part === 'night' ? mix(color, '#0b0c0e', 0.55) : part === 'dusk' ? mix(color, '#3a2a20', 0.25) : color

// A low-poly ridge: triangles between a jagged top line and a base line.
const ridge = (x0: number, x1: number, top: (x: number) => number, base: number, count: number, colors: readonly string[], seed: number): string => {
  let out = ''
  const step = (x1 - x0) / count
  for (let i = 0; i < count; i += 1) {
    const a = x0 + i * step
    const b = a + step
    const ya = top(a) + ((hash(seed + i) % 17) - 8)
    const yb = top(b) + ((hash(seed + i + 1) % 17) - 8)
    out += `<path d="M${r1(a)} ${r1(ya)}L${r1(b)} ${r1(yb)}L${r1(a)} ${base}Z" fill="${colors[hash(seed + i * 3) % colors.length]}"/>`
    out += `<path d="M${r1(b)} ${r1(yb)}L${r1(b)} ${base}L${r1(a)} ${base}Z" fill="${colors[hash(seed + i * 5 + 1) % colors.length]}"/>`
  }

  return out
}

const pine = (x: number, y: number, h: number, color: string): string =>
  `<polygon points="${r1(x)},${r1(y - h)} ${r1(x + h * 0.32)},${r1(y)} ${r1(x - h * 0.32)},${r1(y)}" fill="${color}"/>`

// Helicopters facing right; origin at the rotor hub. `ro` spins the blades.
const blades = (w: number, y: number): string => `<rect class="ro" x="${-w / 2}" y="${y}" width="${w}" height="4" fill="#2e3328"/>`

const plover = (hull: readonly string[], accent: string): string =>
  `<polygon points="-150,22 -60,16 -60,32 -150,28" fill="${hull[2]}"/><polygon points="-162,0 -148,0 -140,28 -154,28" fill="${hull[2]}"/>` +
  `<circle class="tr" cx="-156" cy="8" r="13" fill="none" stroke="#2e3328" stroke-width="3" stroke-dasharray="6 8"/>` +
  `<polygon points="-70,8 14,4 48,24 34,46 -64,46" fill="${hull[1]}"/><polygon points="14,6 46,24 24,24" fill="#9fb6bd"/>` +
  `<rect x="-40" y="22" width="30" height="5" fill="${accent}"/><rect x="-60" y="50" width="90" height="4" fill="#2e3328"/>` +
  `<rect x="-3" y="-6" width="6" height="12" fill="#2e3328"/>${blades(190, -8)}`

const corvid = (hull: readonly string[], accent: string): string =>
  `<polygon points="-140,16 -40,14 -40,26 -140,22" fill="${hull[2]}"/><polygon points="-150,0 -138,0 -132,22 -146,22" fill="${hull[2]}"/>` +
  `<circle class="tr" cx="-144" cy="8" r="11" fill="none" stroke="#2e3328" stroke-width="3" stroke-dasharray="5 7"/>` +
  `<polygon points="-46,6 30,10 56,26 40,36 -46,36" fill="${hull[1]}"/><polygon points="0,4 26,10 34,22 4,22" fill="#9fb6bd"/>` +
  `<polygon points="-28,30 8,30 4,40 -24,40" fill="${hull[2]}"/><rect x="-30" y="40" width="20" height="8" fill="#3a3b36"/>` +
  `<rect x="44" y="36" width="20" height="3" fill="#5d5f57"/><rect x="-36" y="18" width="18" height="4" fill="${accent}"/>` +
  `<rect x="-3" y="-6" width="6" height="12" fill="#2e3328"/>${blades(170, -8)}`

const kranich = (hull: readonly string[], accent: string): string =>
  `<polygon points="-170,18 -70,12 -70,30 -170,26" fill="${hull[2]}"/><polygon points="-182,-4 -168,-4 -160,26 -174,26" fill="${hull[2]}"/>` +
  `<circle class="tr" cx="-176" cy="6" r="14" fill="none" stroke="#2e3328" stroke-width="3" stroke-dasharray="6 8"/>` +
  `<path d="M-80 6H20Q60 8 66 34L56 52H-80Z" fill="${hull[1]}"/><polygon points="22,8 54,20 60,32 26,32" fill="#9fb6bd"/>` +
  `<g fill="#1d2226"><circle cx="-56" cy="26" r="5"/><circle cx="-36" cy="26" r="5"/><circle cx="-16" cy="26" r="5"/></g>` +
  `<rect x="-64" y="40" width="28" height="5" fill="${accent}"/><rect x="-3" y="-6" width="6" height="12" fill="#2e3328"/>${blades(220, -8)}`

const sturmfalke = (hull: readonly string[], accent: string): string =>
  `<polygon points="-140,16 -40,12 -40,24 -140,22" fill="${hull[2]}"/><polygon points="-150,-6 -140,-6 -134,22 -146,22" fill="${hull[2]}"/>` +
  `<polygon points="-46,4 30,6 60,24 44,38 -46,38" fill="${hull[1]}"/><polygon points="10,6 34,10 46,24 12,24" fill="#9fb6bd"/>` +
  `<polygon points="-30,30 10,30 6,38 -26,38" fill="${hull[2]}"/><rect x="-32" y="16" width="18" height="4" fill="${accent}"/>` +
  `<rect x="-3" y="-18" width="6" height="24" fill="#2e3328"/>${blades(170, -20)}${blades(150, -8)}`

export const backdrop: SceneBackdrop = input => {
  const { intensity, local } = input
  const part = dayPart(local)
  const sky = SKIES[part]
  const dark = part !== 'day'
  const s = (c: string): string => shade(c, part)
  const pax = blocOf('pax')
  const gec = blocOf('gec')
  const paxHull = pax.hull.map(s)
  const gecHull = gec.hull.map(s)
  const lamp = dark ? LAMP : s('#5d5f57')

  const clouds = Array.from({ length: 7 }, (_, i) => {
    const x = -100 + i * 260 + (hash(i + 3) % 80)
    const y = 110 + (hash(i + 9) % 90)
    const w = 280 + (hash(i + 5) % 140)
    const peaks = Array.from({ length: 4 }, (_, k) => `${r1(x + (w * (k + 1)) / 5)},${y - 20 - (hash(i * 7 + k) % 40)}`).join(' ')

    return `<polygon points="${x},${y} ${peaks} ${x + w},${y}"/>`
  }).join('')

  // Mountains beyond the reservoir with snow on the tops.
  const far = ridge(0, 1600, x => 470 + 60 * Math.sin(x / 210) + 30 * Math.sin(x / 77), 640, 24, [s('#5f666b'), s('#6b7277'), s('#565d62')], 7)
  const moor = ridge(420, 1320, () => 588, 610, 12, [s(TUNDRA[2]), s(TUNDRA[1])], 31)

  // Abutments: rock slopes running down to the crest, pines on them.
  const leftRock = `<polygon points="0,380 180,420 360,500 480,580 500,610 470,790 0,790" fill="${s(ROCK[1])}"/>` + ridge(0, 480, x => 380 + x * 0.42, 790, 8, ROCK.map(s), 51)
  const rightRock = `<polygon points="1600,400 1440,440 1320,520 1270,590 1290,790 1600,790" fill="${s(ROCK[1])}"/>` + ridge(1300, 1600, x => 560 - (x - 1300) * 0.5, 790, 6, ROCK.map(s), 63)
  const pines = Array.from({ length: 26 }, (_, i) => {
    const left = i < 15
    const x = left ? 20 + (hash(i * 3) % 420) : 1320 + (hash(i * 3) % 270)
    const top = left ? 400 + x * 0.42 : 560 - (x - 1300) * 0.5
    const y = top + 30 + (hash(i * 5) % 120)

    return pine(x, y, 26 + (hash(i) % 22), s(PINE[i % 2] as string))
  }).join('')

  // Millrace: red-roofed houses low on the left slope.
  const houses = [60, 140, 230, 320].map((x, i) => {
    const y = 700 + (i % 2) * 34
    return `<rect x="${x}" y="${y}" width="52" height="34" fill="${s('#8a8478')}"/><polygon points="${x - 6},${y} ${x + 26},${y - 22} ${x + 58},${y}" fill="${s(ROOF)}"/><rect x="${x + 18}" y="${y + 12}" width="12" height="10" fill="${dark ? LAMP : '#3a3d3b'}"/>`
  }).join('')

  // The dam: face, crest, intake tower, lamps, turbine hall and spillway.
  const joints = Array.from({ length: 13 }, (_, i) => `<path d="M${520 + i * 60} 612V788" stroke="${s(CONCRETE[2])}" stroke-width="2" opacity=".5"/>`).join('')
  const lamps = Array.from({ length: 9 }, (_, i) => `<rect x="${508 + i * 92}" y="574" width="4" height="26" fill="${s(STEEL[4])}"/><circle cx="${510 + i * 92}" cy="572" r="${dark ? 6 : 3}" fill="${lamp}"/>`).join('')
  const dam =
    `<polygon points="480,606 1290,606 1318,790 452,790" fill="${s(CONCRETE[1])}"/>` +
    `<polygon points="480,606 860,606 840,790 452,790" fill="${s(mix(CONCRETE[1], CONCRETE[0], 0.25))}"/>` +
    joints +
    `<rect x="470" y="596" width="830" height="14" fill="${s(CONCRETE[0])}"/>` +
    `<g fill="${s('#d9d6cc')}">${Array.from({ length: 20 }, (_, i) => `<rect x="${484 + i * 41}" y="588" width="6" height="8"/>`).join('')}</g>` +
    lamps +
    `<rect x="600" y="500" width="64" height="98" fill="${s(CONCRETE[2])}"/><rect x="592" y="490" width="80" height="12" fill="${s(STEEL[3])}"/>` +
    `<rect x="470" y="730" width="140" height="60" fill="${s('#6b675e')}"/><g fill="${dark ? LAMP : '#3a3d3b'}">${[0, 1, 2, 3].map(i => `<rect x="${488 + i * 32}" y="748" width="16" height="12"/>`).join('')}</g>`

  const spill =
    `<rect x="1106" y="590" width="10" height="22" fill="${s(CONCRETE[2])}"/><rect x="1186" y="590" width="10" height="22" fill="${s(CONCRETE[2])}"/>` +
    `<polygon points="1116,606 1186,606 1200,790 1110,790" fill="${s(WATER[0])}"/>` +
    `<g stroke="${s(FOAM)}" stroke-width="6" opacity=".75">${[0, 1, 2, 3].map(i => `<path class="sp" style="animation-delay:-${i * 0.4}s" d="M${1124 + i * 18} 606L${1124 + i * 20} 790" stroke-dasharray="30 26"/>`).join('')}</g>` +
    Array.from({ length: 6 }, (_, i) => `<circle class="mi" style="animation-delay:-${i}s" cx="${1110 + i * 18}" cy="792" r="${16 + (i % 3) * 6}" fill="${s(FOAM)}"/>`).join('')

  const river =
    `<rect y="790" width="1600" height="110" fill="${s(WATER[1])}"/>` +
    `<polygon points="0,820 700,812 1600,826 1600,900 0,900" fill="${s(WATER[2])}"/>` +
    `<polygon points="1060,792 1250,792 1300,830 1010,830" fill="${s(mix(WATER[1], FOAM, 0.35))}"/>`

  // Mast Knoll's mast and its lamp.
  const mast = `<rect x="1520" y="330" width="6" height="110" fill="${s(STEEL[4])}"/><circle class="bl" cx="1523" cy="326" r="6" fill="#ff5a4a"/>`

  // The helicopters, each in a slow hover.
  const corvidG = `<g transform="translate(300 330)"><g class="hv">${corvid(paxHull, pax.accent)}</g></g>`
  const ploverG = `<g transform="translate(1340 470) scale(-1 1)"><g class="hv2">${plover(paxHull, pax.accent)}</g></g>`
  const kranichG = intensity >= 2 ? `<g transform="translate(1250 300) scale(-.8 .8)"><g class="hv">${kranich(gecHull, gec.accent)}</g></g>` : ''
  const sturmG = intensity >= 1 ? `<g class="pass"><g transform="scale(-.7 .7)">${sturmfalke(gecHull, gec.accent)}</g></g>` : ''

  // Cannon fire from the Corvid at the south slope; AA back from the crest.
  const cannon = intensity >= 1
    ? Array.from({ length: intensity }, (_, k) => `<path class="tc" style="animation-delay:-${k * 1.1}s" d="M362 366L${540 + k * 70} ${598 - (k % 2) * 6}" stroke="${pax.tracer}" stroke-width="3" stroke-dasharray="40 1600"/>`).join('')
    : ''
  const aa = intensity >= 2
    ? Array.from({ length: intensity === 3 ? 4 : 2 }, (_, k) => `<path class="ta" style="animation-delay:-${k * 0.9}s" d="M${1450 - k * 26} 560L${1210 + k * 50} ${230 + k * 40}" stroke="${gec.tracer}" stroke-width="3" stroke-dasharray="34 1400"/>`).join('') +
      `<g class="fl"><polygon points="1260,210 1272,232 1296,230 1276,244 1284,268 1260,252 1236,268 1244,244 1224,230 1248,232" fill="${FLASH_HOT}"/></g>`
    : ''
  const rockets = intensity >= 3
    ? `<path class="rk" d="M330 372L610 592" stroke="${FLASH_HOT}" stroke-width="4" stroke-dasharray="16 1200"/>` +
      `<g class="fl2" transform="translate(620 590)"><polygon points="0,-50 14,-14 48,-16 18,6 28,44 0,20 -28,44 -18,6 -48,-16 -14,-14" fill="${FLASH_HOT}"/><circle r="16" fill="${FLASH}"/></g>` +
      Array.from({ length: 5 }, (_, i) => `<circle class="fr" style="animation-delay:-${i * 1.2}s" cx="${1190 + i * 26}" cy="320" r="5" fill="${FLASH}"/>`).join('')
    : ''
  const smoke = intensity >= 2
    ? Array.from({ length: 2 + intensity }, (_, i) => `<circle class="sm" style="animation-delay:-${(i * 8) / (2 + intensity)}s" cx="${1380 + (i % 2) * 60}" cy="560" r="${22 + i * 4}"/>`).join('')
    : ''

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1600 900" preserveAspectRatio="xMidYMid slice">
<defs>
<linearGradient id="sk" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${sky[0]}"/><stop offset=".6" stop-color="${sky[1]}"/><stop offset="1" stop-color="${sky[2]}"/></linearGradient>
<linearGradient id="hz" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${HAZE}" stop-opacity="0"/><stop offset="1" stop-color="${s(HAZE)}" stop-opacity="${r1(intensity * 0.13)}"/></linearGradient>
</defs>
<style>
.cl{animation:cl 100s ease-in-out infinite alternate}
.ro{transform-box:fill-box;transform-origin:50% 50%;animation:ro .8s linear infinite}
.tr{transform-box:fill-box;transform-origin:50% 50%;animation:tr .6s linear infinite}
.hv{animation:hv 6s ease-in-out infinite alternate}
.hv2{animation:hv 7s ease-in-out infinite alternate-reverse}
.sp{animation:sp 1.2s linear infinite}
.mi{opacity:.35;animation:mi 4s ease-in-out infinite}
.bl{animation:bl 3s steps(1) infinite}
.pass{transform:translate(1900px,190px);animation:pass 22s linear infinite}
.tc{animation:tc 3.2s linear infinite}
.ta{animation:tc 3.6s linear infinite}
.fl{opacity:0;animation:fl 3.6s linear infinite}
.rk{animation:rk 7s linear infinite}
.fl2{opacity:0;animation:fl2 7s linear infinite}
.fr{opacity:0;animation:fr 6s linear infinite}
.sm{fill:${s('#5d5f57')};opacity:0;animation:sm 8s linear infinite}
@keyframes cl{to{transform:translateX(-90px)}}
@keyframes ro{50%{transform:scaleX(.25)}}
@keyframes tr{to{transform:rotate(360deg)}}
@keyframes hv{to{transform:translate(18px,-14px)}}
@keyframes sp{to{stroke-dashoffset:-56}}
@keyframes mi{50%{opacity:.6;transform:translateY(-14px)}}
@keyframes bl{50%{opacity:.15}}
@keyframes pass{0%{transform:translate(1900px,190px)}45%,100%{transform:translate(-300px,150px)}}
@keyframes tc{from{stroke-dashoffset:0}to{stroke-dashoffset:-1600}}
@keyframes fl{0%,60%{opacity:0}64%{opacity:1}80%,100%{opacity:0}}
@keyframes rk{0%{stroke-dashoffset:0;opacity:1}40%{stroke-dashoffset:-360;opacity:1}41%,100%{opacity:0}}
@keyframes fl2{0%,40%{opacity:0}42%{opacity:1}56%,100%{opacity:0}}
@keyframes fr{0%{opacity:0;transform:translate(0,0)}10%{opacity:1}100%{opacity:0;transform:translate(-60px,220px)}}
@keyframes sm{0%{opacity:0;transform:translate(0,0)}15%{opacity:.55}100%{opacity:0;transform:translate(-80px,-190px) scale(1.8)}}
@media (prefers-reduced-motion: reduce){.cl,.ro,.tr,.hv,.hv2,.sp,.mi,.bl,.pass,.tc,.ta,.rk{animation:none}.fl,.fl2,.fr,.sm{animation:none;opacity:0}}
</style>
<rect width="1600" height="900" fill="url(#sk)"/>
<g class="cl" fill="${s('#80878d')}" opacity=".5">${clouds}</g>
${far}
<rect y="360" width="1600" height="280" fill="url(#hz)"/>
${moor}
${sturmG}
${leftRock}${rightRock}${pines}${houses}${mast}
${dam}${spill}
${river}
${smoke}
${kranichG}${corvidG}${ploverG}
${cannon}${aa}${rockets}
</svg>`
}
