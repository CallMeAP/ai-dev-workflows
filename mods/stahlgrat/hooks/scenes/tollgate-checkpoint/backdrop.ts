import { hash } from '../cells'
import { BARREL, blocOf, CONCRETE, dayPart, FIRE, FLASH, FLASH_HOT, LAMP, mix, STEEL, TRACER_GEC, TRACER_PAX, TRACK, WATER } from '../palette'
import type { DayPart } from '../palette'
import type { SceneBackdrop } from '../scene'

// Tollgate 9 on the desktop: low-poly customs town in the first snow. The lake,
// Lynghaug chapel and the PAX IFV on the left; the canopy lanes with the barrier,
// the GEC sandbag nest and the spruce forest on the right. The middle stays open.
// More context, more haze, tracers, flares, smoke and a helicopter.

export const ALT =
  'Low-poly border checkpoint in falling snow: a lake and chapel on the left, a customs canopy with a striped barrier on the right, tracers across the square.'

const SKIES: Record<DayPart, readonly [string, string, string]> = {
  day: ['#5a6268', '#8a9399', '#b9c1c5'],
  dusk: ['#262630', '#5a4842', '#a07a62'],
  night: ['#0b0c10', '#15181d', '#2a3036'],
}
const SNOW = ['#e6eaec', '#cbd2d6', '#a7b0b6'] as const
const SPRUCE = ['#2f4a3a', '#25392e', '#1c2b23'] as const
const SANDBAG = '#9a8a66'
const BOOM = '#a8443a'

const r1 = (n: number): string => (Math.round(n * 10) / 10).toString()

const shade = (color: string, part: DayPart): string =>
  part === 'night' ? mix(color, '#0b0c0e', 0.6) : part === 'dusk' ? mix(color, '#3a2a20', 0.28) : color

// A row of facets between two heights, each triangle a slightly different shade.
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

// One spruce: three stacked triangles, the light side on the left.
const spruce = (x: number, base: number, h: number, dark: string, light: string): string => {
  const w = h * 0.36
  let out = `<rect x="${r1(x - 2)}" y="${r1(base - h * 0.12)}" width="4" height="${r1(h * 0.12)}" fill="#2b2420"/>`
  for (let k = 0; k < 3; k += 1) {
    const top = base - h + k * h * 0.26
    const bottom = top + h * 0.42
    const half = w * (0.55 + k * 0.22)
    out += `<polygon points="${r1(x)},${r1(top)} ${r1(x + half)},${r1(bottom)} ${r1(x)},${r1(bottom)}" fill="${dark}"/>`
    out += `<polygon points="${r1(x)},${r1(top)} ${r1(x)},${r1(bottom)} ${r1(x - half)},${r1(bottom)}" fill="${light}"/>`
  }
  return out
}

// Fieldguard IFV-3 facing right, origin at the front of the tracks.
const ifv = (hull: readonly string[], accent: string): string =>
  `<polygon points="-170,0 -12,0 4,-20 -184,-20" fill="${TRACK}"/>` +
  `<polygon points="-188,-20 6,-20 -8,-62 -176,-62" fill="${hull[1]}"/>` +
  `<polygon points="-188,-20 -176,-62 -168,-20" fill="${hull[2]}"/>` +
  `<polygon points="-130,-62 -50,-62 -58,-86 -122,-86" fill="${hull[0]}"/>` +
  `<rect x="-136" y="-90" width="22" height="20" fill="${hull[2]}"/>` +
  `<rect x="-52" y="-78" width="72" height="5" fill="${BARREL}"/>` +
  `<rect x="-112" y="-84" width="20" height="5" fill="${accent}"/>`

// Sturmfalke TK-7 facing left, two rotor discs.
const heli = (hull: readonly string[], accent: string): string =>
  `<polygon points="150,-4 60,-10 60,6 150,2" fill="${hull[2]}"/>` +
  `<polygon points="156,-24 146,-24 140,4 150,4" fill="${hull[2]}"/>` +
  `<polygon points="70,-20 -14,-22 -40,-4 -24,16 66,16" fill="${hull[1]}"/>` +
  `<polygon points="-12,-20 -38,-4 -16,-4" fill="${accent}" opacity=".85"/>` +
  `<rect x="20" y="-40" width="6" height="20" fill="#3a3b36"/>` +
  `<rect class="ro" x="-70" y="-42" width="186" height="3" fill="#3a3b36"/>` +
  `<rect class="ro r2" x="-70" y="-34" width="186" height="3" fill="#3a3b36"/>`

export const backdrop: SceneBackdrop = input => {
  const { intensity, local } = input
  const part = dayPart(local)
  const sky = SKIES[part]
  const dark = part !== 'day'
  const s = (c: string): string => shade(c, part)
  const pax = blocOf('pax')
  const gec = blocOf('gec')

  // Snow: small flakes that fall across the whole view.
  const flakes = Array.from({ length: 50 }, (_, i) => {
    const x = hash(i * 7 + 3) % 1600
    const y = hash(i * 11 + 1) % 900
    const r = 1.2 + (hash(i) % 3) * 0.6
    return `<circle class="sn" style="animation-delay:-${(hash(i + 5) % 140) / 10}s" cx="${x}" cy="${y - 900}" r="${r}"/>`
  }).join('')

  // Spruce forest: a few on the left slope, thick on the right third.
  const left = Array.from({ length: 9 }, (_, i) => spruce(110 + i * 46 + (hash(i + 1) % 20), 600 + (hash(i + 2) % 14), 70 + (hash(i + 3) % 50), s(SPRUCE[1]), s(SPRUCE[0]))).join('')
  const right = Array.from({ length: 16 }, (_, i) => spruce(1180 + i * 28 + (hash(i + 9) % 18), 610 + (hash(i + 4) % 10), 90 + (hash(i + 6) % 70), s(SPRUCE[2]), s(SPRUCE[0]))).join('')

  // Tracers across the square: PAX from the left, GEC from the nest.
  const lanes = [1, 2, 4, 6][intensity] as number
  const tracers = Array.from({ length: lanes }, (_, k) => {
    const fromLeft = k % 2 === 0
    const color = fromLeft ? TRACER_PAX : TRACER_GEC
    const d = fromLeft ? `M330 ${742 - (k % 3) * 4}L1430 ${690 - (k % 3) * 3}` : `M1428 690L${360 + (hash(k) % 6) * 20} ${720 + (k % 3) * 6}`
    return `<path class="tr" style="animation-delay:-${(hash(k + 11) % 30) / 10}s" d="${d}" stroke="${color}" stroke-width="3" stroke-dasharray="40 1500"/>`
  }).join('')

  // Illumination flares from a firefight on.
  const flares =
    intensity >= 2
      ? Array.from({ length: intensity === 3 ? 2 : 1 }, (_, k) =>
          `<g class="fr" style="animation-delay:-${k * 6}s"><circle cx="${300 + k * 1000}" cy="200" r="34" fill="${LAMP}" opacity=".18"/><circle cx="${300 + k * 1000}" cy="200" r="7" fill="${FLASH}"/></g>`,
        ).join('')
      : ''

  // Smoke from the square, and a burning car by the fuel station under heavy assault.
  const puffs = (x: number, y: number, n: number, cls: string): string =>
    Array.from({ length: n }, (_, i) => `<circle class="${cls}" style="animation-delay:-${(i * 9) / n}s" cx="${x}" cy="${y}" r="${20 + i * 4}"/>`).join('')
  const smoke = intensity >= 2 ? puffs(460, 700, 4, 'sm') : ''
  const fire =
    intensity === 3
      ? `<g transform="translate(1520 700)"><polygon points="-30,0 30,0 22,-18 -22,-18" fill="${s('#3a3b36')}"/><polygon class="fi" points="-10,-18 0,-46 12,-18" fill="${FIRE}"/><polygon points="-4,-18 2,-32 8,-18" fill="${FLASH_HOT}"/></g>${puffs(1520, 660, 4, 'sh')}`
      : ''
  const mortar =
    intensity === 3
      ? `<g class="fl" transform="translate(1180 720)"><polygon points="0,-40 10,-10 38,-12 14,6 22,34 0,16 -22,34 -14,6 -38,-12 -10,-10" fill="${FLASH_HOT}"/><circle r="12" fill="${FLASH}"/></g>`
      : ''
  const copter =
    intensity === 3 ? `<g transform="translate(1260 300)"><g class="hl">${heli([s(gec.hull[0]), s(gec.hull[1]), s(gec.hull[2])], gec.accent)}</g></g>` : ''
  const lamp = dark ? LAMP : '#4a5458'

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1600 900" preserveAspectRatio="xMidYMid slice">
<defs>
<linearGradient id="sk" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${sky[0]}"/><stop offset=".6" stop-color="${sky[1]}"/><stop offset="1" stop-color="${sky[2]}"/></linearGradient>
<linearGradient id="hz" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#5d5a52" stop-opacity="0"/><stop offset="1" stop-color="${s('#5d5a52')}" stop-opacity="${r1(intensity * 0.13)}"/></linearGradient>
</defs>
<style>
.sn{fill:${s(SNOW[0])};opacity:.7;transform:translate(0,900px);animation:sn 14s linear infinite}
.sm{fill:${s('#8f9188')};opacity:0;transform-box:fill-box;transform-origin:50% 50%;animation:sm 9s linear infinite}
.sh{fill:${s('#3a3b36')};opacity:0;transform-box:fill-box;transform-origin:50% 50%;animation:sm 7s linear infinite}
.tr{animation:tr 3s linear infinite}
.fr{animation:fr 12s ease-in infinite}
.fi{transform-box:fill-box;transform-origin:50% 100%;animation:fi 3s ease-in-out infinite alternate}
.fl{opacity:0;animation:fl 6s linear infinite}
.hl{animation:hl 6s ease-in-out infinite alternate}
.ro{transform-box:fill-box;transform-origin:50% 50%;animation:ro 1s linear infinite}
.r2{animation-direction:reverse}
.bl{animation:bl 3s steps(1) infinite}
@keyframes sn{from{transform:translate(0,0)}to{transform:translate(-120px,1800px)}}
@keyframes sm{0%{opacity:0;transform:translate(0,0)}15%{opacity:.5}100%{opacity:0;transform:translate(120px,-140px) scale(1.8)}}
@keyframes tr{from{stroke-dashoffset:0}to{stroke-dashoffset:-1500}}
@keyframes fr{from{transform:translate(0,0)}to{transform:translate(40px,260px)}}
@keyframes fi{to{transform:scaleY(.7)}}
@keyframes fl{0%,40%{opacity:0}42%{opacity:1}55%,100%{opacity:0}}
@keyframes hl{to{transform:translate(-30px,-14px)}}
@keyframes ro{50%{transform:scaleX(.3)}}
@keyframes bl{50%{opacity:.2}}
@media (prefers-reduced-motion: reduce){.sn,.tr,.fr,.fi,.hl,.ro,.bl{animation:none}.sm,.sh,.fl{animation:none;opacity:0}}
</style>
<rect width="1600" height="900" fill="url(#sk)"/>
<polygon points="0,560 160,500 330,530 520,470 720,520 900,490 1080,530 1280,480 1460,520 1600,500 1600,640 0,640" fill="${s(mix(SNOW[2], '#6f7a84', 0.45))}"/>
<polygon points="0,600 220,560 420,590 640,570 860,596 1100,572 1340,590 1600,570 1600,650 0,650" fill="${s(mix(SNOW[1], '#7d868c', 0.3))}"/>
<rect y="620" width="1600" height="200" fill="url(#hz)"/>
<rect y="612" width="300" height="140" fill="${s(WATER[2])}"/>
<g opacity=".5">${facets(0, 300, 640, 752, 6, [s(WATER[1]), s(WATER[2]), s(WATER[3])], 3)}</g>
${left}
<g transform="translate(250 560)"><polygon points="-32,0 32,0 32,-46 -32,-46" fill="${s(CONCRETE[0])}"/><polygon points="-40,-46 40,-46 0,-82" fill="${s('#3a3d3b')}"/><rect x="-6" y="-120" width="12" height="40" fill="${s(CONCRETE[0])}"/><polygon points="-9,-120 9,-120 0,-150" fill="${s('#3a3d3b')}"/><rect x="-6" y="-30" width="12" height="16" fill="${lamp}"/></g>
${right}
${facets(260, 1600, 640, 900, 18, [s(SNOW[0]), s(SNOW[1]), s(mix(SNOW[0], SNOW[1], 0.5))], 31)}
${facets(0, 1600, 790, 900, 14, [s(SNOW[1]), s(SNOW[2]), s(mix(SNOW[1], SNOW[2], 0.5))], 57)}
<g transform="translate(1250 690)">
<rect x="-150" y="-150" width="300" height="22" fill="${s(CONCRETE[1])}"/>
<rect x="-150" y="-156" width="300" height="6" fill="${s(SNOW[0])}"/>
<text x="0" y="-133" text-anchor="middle" font-family="sans-serif" font-size="15" letter-spacing="4" fill="${dark ? LAMP : s('#2b2d29')}">TOLLGATE 9</text>
<g fill="${s(CONCRETE[2])}"><rect x="-140" y="-128" width="8" height="128"/><rect x="-46" y="-128" width="8" height="128"/><rect x="46" y="-128" width="8" height="128"/><rect x="132" y="-128" width="8" height="128"/></g>
<rect x="-30" y="-70" width="46" height="70" fill="${s(CONCRETE[2])}"/><rect x="-22" y="-60" width="30" height="20" fill="${lamp}"/>
<rect x="-110" y="-20" width="6" height="20" fill="${s(STEEL[4])}"/>
<g>${[0, 1, 2, 3, 4, 5].map(i => `<rect x="${-104 + i * 18}" y="-20" width="18" height="6" fill="${i % 2 === 0 ? s(BOOM) : s(SNOW[0])}"/>`).join('')}</g>
${dark ? '<circle class="bl" cx="-107" cy="-26" r="4" fill="#ff5a4a"/>' : ''}
</g>
<g transform="translate(1450 700)"><polygon points="-50,0 50,0 42,-26 -42,-26" fill="${s(SANDBAG)}"/><polygon points="-42,-26 42,-26 30,-40 -30,-40" fill="${s(mix(SANDBAG, '#5e5440', 0.4))}"/><rect x="-82" y="-36" width="44" height="5" fill="${BARREL}"/></g>
<g transform="translate(420 740)"><polygon points="-44,0 44,0 36,-24 -36,-24" fill="${s(SANDBAG)}"/></g>
${smoke}
${fire}
${mortar}
${tracers}
${flares}
${copter}
<g transform="translate(330 830)">${ifv([s(pax.hull[0]), s(pax.hull[1]), s(pax.hull[2])], pax.accent)}</g>
<g fill="${s(SNOW[0])}">${flakes}</g>
</svg>`
}
