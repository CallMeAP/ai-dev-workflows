import { hash } from '../cells'
import { BARREL, blocOf, CONCRETE, dayPart, FIRE, FLASH, FLASH_HOT, LAMP, mix, MUD, TRACER_GEC, TRACER_PAX, TRACK, TUNDRA } from '../palette'
import type { DayPart } from '../palette'
import type { SceneBackdrop } from '../scene'

// Rotmoor Line on the desktop: a low-poly moor at sunset below the spruce ridge.
// The PAX Stockade hull-down behind its berm on the left, the GEC Bergfried behind
// its berm on the right, Rotmoor church and the low sun between them. More context,
// more haze, tracers, smoke, artillery and helicopters on both flanks.

export const ALT =
  'Low-poly moor at sunset below a spruce ridge: two tanks behind earth berms on the left and right trade tracer shots, a church and a low sun between them.'

const SKIES: Record<DayPart, readonly [string, string, string]> = {
  day: ['#2c2f3a', '#6a5650', '#c08a5c'],
  dusk: ['#1f2027', '#4f3f3a', '#a2643f'],
  night: ['#0b0c0f', '#14171b', '#262c31'],
}
const SPRUCE = ['#24362a', '#1d2c22', '#18241c'] as const
const HEATHER = '#6a4f5c'
const SUN = '#ffcf8a'

const r1 = (n: number): string => (Math.round(n * 10) / 10).toString()

const shade = (color: string, part: DayPart): string =>
  part === 'night' ? mix(color, '#0b0c0e', 0.55) : part === 'dusk' ? mix(color, '#3a2a20', 0.25) : mix(color, '#3a2a20', 0.12)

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

// A tank facing right, its origin at the front of the tracks. `low` draws the GEC turret.
const tank = (hull: readonly string[], accent: string, low: boolean): string =>
  `<polygon points="-160,0 -10,0 6,-22 -174,-22" fill="${TRACK}"/>` +
  `<polygon points="-178,-22 8,-22 -4,-46 -166,-46" fill="${hull[1]}"/>` +
  (low
    ? `<polygon points="-112,-46 -38,-46 -48,-66 -102,-66" fill="${hull[0]}"/><rect x="-36" y="-60" width="104" height="6" fill="${BARREL}"/><rect x="-40" y="-64" width="8" height="8" fill="#b04a3a"/><rect x="-92" y="-70" width="22" height="5" fill="${accent}"/>`
    : `<polygon points="-150,-46 -30,-46 -42,-70 -140,-70" fill="${hull[0]}"/><rect x="-32" y="-62" width="104" height="6" fill="${BARREL}"/><rect x="-118" y="-74" width="26" height="5" fill="${accent}"/>`) +
  `<polygon points="-166,-46 -178,-22 -158,-22" fill="${hull[2]}"/>`

const heli = (hull: readonly string[], accent: string, coax: boolean): string =>
  `<polygon points="-150,-6 -60,-12 -60,4 -150,0" fill="${hull[2]}"/>` +
  `<polygon points="-160,-26 -146,-26 -140,0 -152,0" fill="${hull[2]}"/>` +
  `<polygon points="-70,-16 0,-24 34,-8 30,10 -66,12" fill="${hull[1]}"/>` +
  `<polygon points="2,-22 32,-8 10,-8" fill="${accent}" opacity=".85"/>` +
  `<rect x="-28" y="-38" width="6" height="14" fill="#3a3b36"/>` +
  `<rect class="ro" x="-110" y="-40" width="180" height="3" fill="#3a3b36"/>` +
  (coax ? `<rect class="ro r2" x="-110" y="-32" width="180" height="3" fill="#3a3b36"/>` : '')

export const backdrop: SceneBackdrop = input => {
  const { intensity, local } = input
  const part = dayPart(local)
  const sky = SKIES[part]
  const night = part === 'night'
  const s = (c: string): string => shade(c, part)
  const pax = blocOf('pax')
  const gec = blocOf('gec')
  const hullOf = (h: readonly string[]): string[] => h.map(s)

  // The spruce ridge: a jagged band of tree tips over a dark base.
  const tips = Array.from({ length: 54 }, (_, i) => {
    const x = i * 30 + (hash(i + 7) % 12)
    const h = 40 + (hash(i * 3 + 1) % 50) + (i > 18 && i < 34 ? 30 : 0)
    return `<polygon points="${x - 16},${600} ${x},${600 - h} ${x + 16},${600}" fill="${s(SPRUCE[hash(i) % 3] as string)}"/>`
  }).join('')

  // Shots across the moor: more and faster with the mood.
  const lanes = [1, 2, 3, 5][intensity] as number
  const tracers = Array.from({ length: lanes }, (_, k) => {
    const fromPax = k % 2 === 0
    const d = fromPax ? `M418 ${662 - (k % 3) * 3}L1206 ${676 + (k % 3) * 4}` : `M1182 662L${400 + (k % 3) * 10} ${684 + (k % 3) * 3}`
    return `<path class="tr" style="animation-delay:-${(hash(k + 11) % 40) / 10}s" d="${d}" stroke="${fromPax ? TRACER_PAX : TRACER_GEC}" stroke-width="3" stroke-dasharray="60 1600"/>`
  }).join('')

  const burstAt = (x: number, y: number, delay: number): string =>
    `<g class="fl" style="animation-delay:-${delay}s" transform="translate(${x} ${y})"><polygon points="0,-40 10,-10 38,-12 14,6 22,34 0,16 -22,34 -14,6 -38,-12 -10,-10" fill="${FLASH_HOT}"/><circle r="12" fill="${FLASH}"/></g>`
  const puffs = (x: number, y: number, n: number, cls: string): string =>
    Array.from({ length: n }, (_, i) => `<circle class="${cls}" style="animation-delay:-${(i * 9) / n}s" cx="${x}" cy="${y}" r="${20 + i * 4}"/>`).join('')

  const hits = intensity >= 1 ? burstAt(1214, 690, 0) + burstAt(388, 700, 3) : ''
  const screens = intensity >= 2 ? puffs(470, 690, 4, 'sm') + puffs(1130, 690, 4, 'sm') : ''
  const artillery = intensity === 3 ? burstAt(220, 820, 1.5) + burstAt(1440, 800, 4.5) + puffs(1440, 770, 3, 'sh') : ''
  const wreck =
    intensity === 3
      ? `<g transform="translate(1360 760)"><polygon points="-40,0 40,0 30,-22 -30,-22" fill="${s('#2e3328')}"/><polygon class="fi" points="-8,-22 4,-52 14,-22" fill="${FIRE}"/></g>${puffs(1364, 700, 4, 'sh')}`
      : ''
  const copters =
    intensity === 3
      ? `<g transform="translate(260 300)"><g class="hl">${heli(hullOf(pax.hull), pax.accent, false)}</g></g><g transform="translate(1340 280) scale(-1 1)"><g class="hl">${heli(hullOf(gec.hull), gec.accent, true)}</g></g>`
      : ''
  const flares =
    intensity >= 2 && night
      ? `<g class="fr"><circle cx="560" cy="220" r="36" fill="${LAMP}" opacity=".18"/><circle cx="560" cy="220" r="7" fill="${FLASH}"/></g>`
      : ''
  const crows =
    intensity <= 1
      ? [0, 1, 2].map(i => `<path class="cr" style="animation-delay:-${i * 0.7}s" d="M${380 + i * 380} ${260 + i * 40}l12 6l12 -6" stroke="#1d1e1c" stroke-width="3" fill="none"/>`).join('')
      : ''
  const sun = night
    ? `<circle cx="1040" cy="200" r="16" fill="#d8d4c8" opacity=".7"/>`
    : `<circle cx="1090" cy="560" r="130" fill="${SUN}" opacity=".14"/><circle cx="1090" cy="560" r="62" fill="${SUN}" opacity=".9"/>`

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1600 900" preserveAspectRatio="xMidYMid slice">
<defs>
<linearGradient id="sk" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${sky[0]}"/><stop offset=".6" stop-color="${sky[1]}"/><stop offset="1" stop-color="${sky[2]}"/></linearGradient>
<linearGradient id="hz" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#5a4a40" stop-opacity="0"/><stop offset="1" stop-color="${s('#5a4a40')}" stop-opacity="${r1(intensity * 0.14)}"/></linearGradient>
</defs>
<style>
.tr{animation:tr 3.4s linear infinite}
.fl{opacity:0;animation:fl 6s linear infinite}
.sm{fill:${s('#8f9188')};opacity:0;transform-box:fill-box;transform-origin:50% 50%;animation:sm 10s linear infinite}
.sh{fill:${s('#3a3b36')};opacity:0;transform-box:fill-box;transform-origin:50% 50%;animation:sm 7s linear infinite}
.fi{transform-box:fill-box;transform-origin:50% 100%;animation:fi 3s ease-in-out infinite alternate}
.hl{animation:hl 5s ease-in-out infinite alternate}
.ro{transform-box:fill-box;transform-origin:50% 50%;animation:ro .9s linear infinite}
.r2{animation-direction:reverse}
.fr{animation:fr 12s ease-in infinite}
.cr{animation:cr 40s linear infinite}
@keyframes tr{from{stroke-dashoffset:0}to{stroke-dashoffset:-1600}}
@keyframes fl{0%,40%{opacity:0}42%{opacity:1}55%,100%{opacity:0}}
@keyframes sm{0%{opacity:0;transform:translate(0,0)}15%{opacity:.5}100%{opacity:0;transform:translate(60px,-150px) scale(1.8)}}
@keyframes fi{to{transform:scaleY(.7)}}
@keyframes hl{to{transform:translate(30px,-14px)}}
@keyframes ro{50%{transform:scaleX(.3)}}
@keyframes fr{to{transform:translate(30px,240px)}}
@keyframes cr{to{transform:translate(400px,-60px)}}
@media (prefers-reduced-motion: reduce){.tr,.fi,.hl,.ro,.fr,.cr{animation:none}.fl,.sm,.sh{animation:none;opacity:0}}
</style>
<rect width="1600" height="900" fill="url(#sk)"/>
${sun}
<g fill="${mix(SUN, sky[1], 0.55)}" opacity="${night ? 0.15 : 0.5}"><polygon points="80,170 520,156 640,166 220,178"/><polygon points="900,120 1400,108 1520,118 1000,130"/><polygon points="600,250 1100,240 1180,250 700,258"/></g>
${crows}
${copters}
${flares}
${tips}
<rect y="596" width="1600" height="40" fill="${s(SPRUCE[2])}"/>
<polygon points="60,632 640,622 640,640 60,640" fill="${s('#3a3730')}"/>
<g fill="${s('#3a3730')}">${[0, 1, 2, 3, 4, 5].map(i => `<rect x="${90 + i * 100}" y="590" width="4" height="40"/>`).join('')}</g>
<g transform="translate(470 600)"><rect x="-26" y="-60" width="52" height="60" fill="${s(CONCRETE[0])}"/><polygon points="-34,-60 34,-60 0,-90" fill="${s('#3a3d3b')}"/><rect x="18" y="-120" width="16" height="60" fill="${s(CONCRETE[0])}"/><polygon points="14,-120 38,-120 26,-160" fill="${s('#3a3d3b')}"/><rect x="-8" y="-40" width="14" height="20" fill="${night ? LAMP : s('#4a4f52')}"/></g>
<rect y="380" width="1600" height="260" fill="url(#hz)"/>
${facets(0, 1600, 636, 760, 24, [s(TUNDRA[0]), s(mix(TUNDRA[0], TUNDRA[1], 0.5)), s(TUNDRA[1])], 13)}
${facets(0, 1600, 760, 900, 20, [s(TUNDRA[1]), s(HEATHER), s(mix(TUNDRA[1], HEATHER, 0.5)), s(TUNDRA[2])], 29)}
<g fill="${mix(sky[2], '#1b2e37', 0.4)}" opacity=".8"><polygon points="560,820 700,812 760,826 620,834"/><polygon points="980,850 1120,842 1160,856 1010,862"/></g>
<g transform="translate(440 706) scale(1.25)">${tank(hullOf(pax.hull), pax.accent, false)}</g>
<polygon points="300,704 470,704 500,680 440,660 330,664" fill="${s(MUD[1])}"/>
<g transform="translate(1160 706) scale(-1.25 1.25)">${tank(hullOf(gec.hull), gec.accent, true)}</g>
<polygon points="1300,704 1130,704 1100,680 1160,660 1270,664" fill="${s(MUD[1])}"/>
${screens}
${hits}
${tracers}
${wreck}
${artillery}
</svg>`
}
