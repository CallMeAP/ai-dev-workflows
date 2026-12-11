import { hash } from '../cells'
import { blocOf, dayPart, FLASH_HOT, FOAM, LAMP, mix, SAND, STEEL, WATER } from '../palette'
import type { DayPart } from '../palette'
import type { SceneBackdrop } from '../scene'

// The PAX carrier off Saltspur Atoll at dawn, on the desktop. The sun comes up
// behind the atoll on the left; the carrier lies across the lower third with its
// island on the right, helicopters on their spots, a Godwit on the bow. More
// context: rotors turn, helicopters lift off, a Mudlark leaves the well deck,
// boats race past, jets cross, flashes over the atoll. The middle stays calm.

export const ALT =
  'Low-poly carrier at dawn off a low atoll: the sun rising over the sea, helicopters on the flight deck, the island with its radar on the right.'

const SKIES: Record<DayPart, readonly [string, string, string, string]> = {
  dusk: ['#232838', '#4f4258', '#b0705e', '#f0aa70'],
  day: ['#3a4250', '#6a6878', '#c08a70', '#f2c08a'],
  night: ['#111318', '#262634', '#5a4048', '#9a6050'],
}
const HULL = ['#5a5f63', '#4a4e52', '#3a3d40'] as const
const DECK = '#2c2f31'
const SUN = '#ffd08a'

const r1 = (n: number): string => (Math.round(n * 10) / 10).toString()

// Helicopters facing left; origin at the rotor hub. `ro` spins the blades.
const blades = (w: number, y: number, cls: string): string => `<rect class="${cls}" x="${-w / 2}" y="${y}" width="${w}" height="4" fill="#2e3328"/>`

const plover = (hull: readonly string[], accent: string, cls: string): string =>
  `<polygon points="150,22 60,16 60,32 150,28" fill="${hull[2]}"/><polygon points="162,0 148,0 140,28 154,28" fill="${hull[2]}"/>` +
  `<polygon points="70,8 -14,4 -48,24 -34,46 64,46" fill="${hull[1]}"/><polygon points="-14,6 -46,24 -24,24" fill="#9fb6bd"/>` +
  `<rect x="10" y="22" width="30" height="5" fill="${accent}"/><rect x="-30" y="50" width="90" height="4" fill="#2e3328"/>` +
  `<rect x="-3" y="-6" width="6" height="12" fill="#2e3328"/>${blades(190, -8, cls)}`

const corvid = (hull: readonly string[], accent: string, cls: string): string =>
  `<polygon points="140,16 40,14 40,26 140,22" fill="${hull[2]}"/><polygon points="150,0 138,0 132,22 146,22" fill="${hull[2]}"/>` +
  `<polygon points="46,6 -30,10 -56,26 -40,36 46,36" fill="${hull[1]}"/><polygon points="0,4 -26,10 -34,22 -4,22" fill="#9fb6bd"/>` +
  `<polygon points="28,30 -8,30 -4,40 24,40" fill="${hull[2]}"/><rect x="18" y="18" width="18" height="4" fill="${accent}"/>` +
  `<rect x="-3" y="-6" width="6" height="12" fill="#2e3328"/>${blades(170, -8, cls)}`

// The tandem-rotor heavy lifter: two hubs, at -70 and +70.
const drayman = (hull: readonly string[], accent: string, cls: string): string =>
  `<path d="M-100 6H96L110 40L100 56H-96L-112 30Z" fill="${hull[1]}"/><polygon points="-98,8 -112,30 -84,30" fill="#9fb6bd"/>` +
  `<polygon points="70,-14 96,-14 104,8 66,8" fill="${hull[2]}"/><rect x="-20" y="30" width="40" height="5" fill="${accent}"/>` +
  `<rect x="-73" y="-6" width="6" height="12" fill="#2e3328"/><rect x="77" y="-20" width="6" height="8" fill="#2e3328"/>` +
  `<g transform="translate(-70 0)">${blades(150, -8, cls)}</g><g transform="translate(80 -14)">${blades(150, -8, cls)}</g>`

const godwit = (accent: string, s: (c: string) => string): string =>
  `<polygon points="-80,0 70,-6 110,4 70,12 -80,12" fill="${s(STEEL[5])}"/><polygon points="-60,-2 -80,-40 -56,-40 -30,-2" fill="${s('#9fa3a0')}"/>` +
  `<polygon points="40,-6 70,-16 84,-4" fill="#9fb6bd"/><rect x="-20" y="2" width="24" height="5" fill="${accent}"/>` +
  `<polygon points="-10,10 30,10 10,28 -26,28" fill="${s('#8a8f8c')}"/>`

export const backdrop: SceneBackdrop = input => {
  const { intensity, local } = input
  const part = dayPart(local)
  const sky = SKIES[part]
  const s = (c: string): string => (part === 'night' ? mix(c, '#0b0c0e', 0.45) : c)
  const pax = blocOf('pax')
  const hull = pax.hull.map(s)
  const lit = part !== 'day'

  const clouds = Array.from({ length: 6 }, (_, i) => {
    const x = -60 + i * 290 + (hash(i + 2) % 80)
    const y = 200 + (hash(i + 7) % 160)
    const w = 240 + (hash(i) % 160)

    return `<polygon points="${x},${y} ${x + w * 0.3},${y - 10 - (hash(i * 3) % 14)} ${x + w * 0.7},${y - 6 - (hash(i * 5) % 12)} ${x + w},${y} ${x + w * 0.6},${y + 8}"/>`
  }).join('')

  // The sea: dawn-tinted facets and a glitter path under the sun.
  const water = (k: number): string => s(mix(WATER[k] as string, '#b0705e', 0.14))
  const sea = Array.from({ length: 12 }, (_, i) => {
    const y = 620 + i * 24
    return `<polygon class="sw" style="animation-delay:-${(i * 1.3) % 9}s" points="-80,${y} ${400 + (hash(i) % 200)},${y - 6} 900,${y + 4} ${1300 + (hash(i + 3) % 200)},${y - 5} 1680,${y + 2} 1680,${y + 24} -80,${y + 24}" fill="${water(Math.min(3, 1 + Math.floor(i / 4)))}"/>`
  }).join('')
  const glitter = Array.from({ length: 14 }, (_, i) => {
    const y = 618 + i * 20
    const w = 30 + i * 9
    return `<rect class="gl" style="animation-delay:-${(hash(i) % 30) / 10}s" x="${r1(170 - w / 2 + (hash(i * 7) % 20))}" y="${y}" width="${w}" height="3" fill="${SUN}" opacity=".55"/>`
  }).join('')

  // Saltspur Atoll on the horizon: Signal Dune and the beacon tower.
  const atoll = `<polygon points="-20,612 40,602 100,592 140,578 180,592 260,604 360,612" fill="${s(mix(SAND[3], '#5a4048', 0.5))}"/><rect x="298" y="560" width="4" height="46" fill="${s('#4a4b45')}"/><circle class="bl" cx="300" cy="556" r="4" fill="#ff5a4a"/>`
  const atollFire = intensity >= 2
    ? Array.from({ length: intensity }, (_, i) => `<circle class="af" style="animation-delay:-${i * 1.4}s" cx="${60 + i * 80}" cy="${598 - (i % 2) * 8}" r="7" fill="${FLASH_HOT}"/>`).join('')
    : ''

  // The ship: hull, boot line, deck, well deck gate, island, mast and radar.
  const ship =
    `<polygon points="400,640 1520,640 1580,630 1530,770 430,770" fill="${s(HULL[1])}"/>` +
    Array.from({ length: 7 }, (_, i) => `<polygon points="${430 + i * 160},648 ${590 + i * 160},648 ${580 + i * 160},${700 + (hash(i) % 30)} ${436 + i * 160},${690 + (hash(i + 4) % 30)}" fill="${s(HULL[i % 2 === 0 ? 0 : 2])}" opacity=".35"/>`).join('') +
    `<rect x="430" y="754" width="1106" height="16" fill="${s('#3b2e2c')}"/>` +
    `<rect x="420" y="648" width="1140" height="8" fill="${s(HULL[2])}"/>` +
    `<g fill="${lit ? s('#8a7a50') : s('#2a2d2f')}">${Array.from({ length: 20 }, (_, i) => `<rect x="${520 + i * 50}" y="672" width="8" height="6"/>`).join('')}</g>` +
    `<polygon points="390,624 1586,624 1580,640 396,640" fill="${s(DECK)}"/>` +
    `<rect x="410" y="690" width="60" height="64" fill="${s('#101214')}"/>` +
    `<g fill="${s('#d9d6cc')}" opacity=".35">${Array.from({ length: 14 }, (_, i) => `<rect x="${470 + i * 76}" y="630" width="30" height="3"/>`).join('')}</g>` +
    `<polygon points="1180,624 1180,530 1210,500 1320,500 1330,624" fill="${s('#5f6468')}"/>` +
    `<g fill="${lit ? LAMP : '#2a2f33'}">${[0, 1, 2, 3].map(i => `<rect x="${1196 + i * 30}" y="540" width="16" height="10"/>`).join('')}</g>` +
    `<rect x="1252" y="400" width="8" height="100" fill="${s(STEEL[4])}"/><circle class="bl" cx="1256" cy="396" r="5" fill="#ff6a5a"/>` +
    `<g transform="translate(1256 440)"><rect class="rd" x="-34" y="-3" width="68" height="6" fill="${s(STEEL[5])}"/></g>`

  // Deck crew lights by the spots: wands that wave slowly.
  const crew = [440, 610, 1000].map((x, i) => `<g transform="translate(${x} 620)"><g class="wv" style="animation-delay:-${i}s"><rect x="-1" y="-22" width="3" height="16" fill="${LAMP}"/><rect x="8" y="-22" width="3" height="16" fill="${i === 2 ? '#7ee08a' : LAMP}"/></g></g>`).join('')

  // Helicopters: still on calm patrol, spinning and lifting with the mood.
  const spin = (on: boolean): string => (on ? 'ro' : 'still')
  const lift = (on: boolean): string => (on ? 'lf' : '')
  const heliD = `<g transform="translate(540 560)"><g class="${lift(intensity >= 3)}">${drayman(hull, pax.accent, spin(intensity >= 3))}</g></g>`
  const heliP = `<g transform="translate(720 568)"><g class="${lift(intensity >= 1)}">${plover(hull, pax.accent, intensity >= 1 ? 'ro' : 'slow')}</g></g>`
  const heliC = `<g transform="translate(1060 576)"><g class="${lift(intensity >= 2)}" style="animation-delay:-4s">${corvid(hull, pax.accent, spin(intensity >= 2))}</g></g>`
  const jet = `<g transform="translate(1440 612)"><g class="${intensity >= 2 ? 'ln' : ''}">${godwit(pax.accent, s)}</g></g>`

  // The Mudlark leaving the well deck, from contact on.
  const mudlark = intensity >= 1
    ? `<g class="hc"><polygon points="0,0 90,0 96,-20 6,-26" fill="${s(HULL[0])}"/><rect x="58" y="-40" width="26" height="16" fill="${s(HULL[2])}"/><path d="M96 -4H190" stroke="${FOAM}" stroke-width="8" opacity=".6" stroke-dasharray="20 10"/></g>`
    : ''
  // Skerry boats racing on the right, from a firefight on.
  const boats = intensity >= 2
    ? Array.from({ length: intensity - 1 }, (_, i) => `<g class="bt" style="animation-delay:-${i * 5}s"><g transform="translate(0 ${820 + i * 34})"><polygon points="0,0 70,0 84,-14 10,-14" fill="${s(HULL[1])}"/><rect x="30" y="-26" width="22" height="12" fill="${s(HULL[0])}"/><rect x="40" y="-30" width="6" height="4" fill="${pax.accent}"/><path d="M84 -4H220" stroke="${FOAM}" stroke-width="5" opacity=".55"/></g></g>`).join('')
    : ''
  // Two jets crossing high under heavy assault.
  const jets = intensity >= 3
    ? `<g class="jt"><polygon points="0,0 -80,-5 -110,-22 -100,0 -112,5 -50,9" fill="${s(STEEL[5])}"/><polygon points="40,40 -40,35 -70,18 -60,40 -72,45 -10,49" fill="${s(STEEL[4])}"/></g>`
    : ''

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1600 900" preserveAspectRatio="xMidYMid slice">
<defs>
<linearGradient id="sk" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${sky[0]}"/><stop offset=".45" stop-color="${sky[1]}"/><stop offset=".8" stop-color="${sky[2]}"/><stop offset="1" stop-color="${sky[3]}"/></linearGradient>
<linearGradient id="hz" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#6a5a4a" stop-opacity="0"/><stop offset="1" stop-color="#6a5a4a" stop-opacity="${r1(intensity * 0.1)}"/></linearGradient>
</defs>
<style>
.cl{animation:cl 120s ease-in-out infinite alternate}
.sw{animation:sw 9s ease-in-out infinite alternate}
.gl{animation:gl 3s ease-in-out infinite alternate}
.bl{animation:bl 3s steps(1) infinite}
.af{opacity:0;animation:af 4.2s steps(1) infinite}
.rd{transform-box:fill-box;transform-origin:50% 50%;animation:rd 4s linear infinite}
.wv{animation:wv 3s ease-in-out infinite alternate}
.ro{transform-box:fill-box;transform-origin:50% 50%;animation:ro .7s linear infinite}
.slow{transform-box:fill-box;transform-origin:50% 50%;animation:ro 3s linear infinite}
.lf{animation:lf 14s ease-in-out infinite}
.ln{animation:ln 18s ease-in infinite}
.hc{transform:translate(400px,740px);animation:hc 40s linear infinite}
.bt{transform:translateX(1700px);animation:bt 16s linear infinite}
.jt{transform:translate(-200px,160px);animation:jt 20s linear infinite}
@keyframes cl{to{transform:translateX(-70px)}}
@keyframes sw{to{transform:translateX(-36px)}}
@keyframes gl{to{opacity:.15}}
@keyframes bl{50%{opacity:.15}}
@keyframes af{0%{opacity:1}8%,100%{opacity:0}}
@keyframes rd{50%{transform:scaleX(.15)}}
@keyframes wv{to{transform:translateY(-4px)}}
@keyframes ro{50%{transform:scaleX(.25)}}
@keyframes lf{0%,30%{transform:translate(0,0)}55%{transform:translate(-40px,-120px)}75%{transform:translate(-120px,-170px)}100%{transform:translate(0,0)}}
@keyframes ln{0%,55%{transform:translate(0,0);opacity:1}75%{transform:translate(500px,-120px);opacity:1}76%,95%{opacity:0;transform:translate(0,0)}100%{opacity:1}}
@keyframes hc{to{transform:translate(-300px,760px)}}
@keyframes bt{to{transform:translateX(900px)}}
@keyframes jt{0%{transform:translate(-200px,160px)}30%,100%{transform:translate(1900px,110px)}}
@media (prefers-reduced-motion: reduce){.cl,.sw,.gl,.bl,.rd,.wv,.ro,.slow,.lf,.ln,.hc,.bt,.jt{animation:none}.af{animation:none;opacity:0}}
</style>
<rect width="1600" height="900" fill="url(#sk)"/>
<g class="cl" fill="${s('#c98a72')}" opacity=".45">${clouds}</g>
<circle cx="170" cy="606" r="80" fill="${SUN}" opacity=".18"/><circle cx="170" cy="606" r="42" fill="${SUN}"/>
${jets}
<rect y="420" width="1600" height="200" fill="url(#hz)"/>
${atoll}${atollFire}
<rect y="606" width="1600" height="294" fill="${water(1)}"/>
${sea}${glitter}
${mudlark}
${ship}
${heliD}${heliP}${heliC}${jet}${crew}
${boats}
</svg>`
}
