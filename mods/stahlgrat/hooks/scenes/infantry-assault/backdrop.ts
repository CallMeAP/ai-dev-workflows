import { hash } from '../cells'
import { blocOf, CONCRETE, dayPart, FLASH, FLASH_HOT, LAMP, mix, STEEL, TUNDRA } from '../palette'
import type { DayPart } from '../palette'
import type { SceneBackdrop } from '../scene'

// The Rotmoor Line fields on the desktop: long strips under an overcast sky,
// Rotmoor's church and roofs on the left, Signal Hill's mast on the right. A
// PAX IFV and a squad of small figures on the left, a hedgerow on the right.
// More context: a smoke screen, fire from the hedge, the IFV's cannon, mortar
// smoke, a Bergfried behind the hedge and a Corvid overhead. The middle stays calm.

export const ALT =
  'Low-poly farm fields under an overcast sky: a vehicle and a few small figures on the left, a dark hedgerow on the right, a village church on the skyline.'

const SKIES: Record<DayPart, readonly [string, string, string]> = {
  day: ['#3a3f45', '#58616a', '#7f888e'],
  dusk: ['#1f2027', '#4f3f3a', '#9a6444'],
  night: ['#0b0c0f', '#14171b', '#262c31'],
}
const FIELD = ['#7a7a4c', '#6b6a42', '#5c5638', '#66653f'] as const
const HEDGE = ['#2f3d24', '#38492b', '#26321e', '#3f5230'] as const
const HAZE = '#6a5a4a'

const r1 = (n: number): string => (Math.round(n * 10) / 10).toString()

const shade = (color: string, part: DayPart): string =>
  part === 'night' ? mix(color, '#0b0c0e', 0.55) : part === 'dusk' ? mix(color, '#3a2a20', 0.25) : color

// A running figure, a small neutral silhouette; origin at the feet.
const figure = (x: number, y: number, color: string, delay: number): string =>
  `<g transform="translate(${x} ${y})"><g class="rn" style="animation-delay:-${delay}s"><circle cx="2" cy="-30" r="5" fill="${color}"/><polygon points="-4,-24 8,-24 6,-10 -2,-10" fill="${color}"/><polygon points="-2,-10 2,-10 -6,0 -10,0" fill="${color}"/><polygon points="2,-10 6,-10 12,0 8,0" fill="${color}"/><rect x="6" y="-22" width="14" height="3" fill="${color}"/></g></g>`

export const backdrop: SceneBackdrop = input => {
  const { intensity, local } = input
  const part = dayPart(local)
  const sky = SKIES[part]
  const dark = part !== 'day'
  const s = (c: string): string => shade(c, part)
  const pax = blocOf('pax')
  const gec = blocOf('gec')

  const clouds = Array.from({ length: 8 }, (_, i) => {
    const x = -100 + i * 230 + (hash(i + 3) % 70)
    const y = 120 + (hash(i + 9) % 90)
    const w = 260 + (hash(i + 5) % 120)
    return `<polygon points="${x},${y} ${x + w * 0.25},${y - 24 - (hash(i) % 30)} ${x + w * 0.55},${y - 14 - (hash(i * 3) % 30)} ${x + w * 0.8},${y - 26 - (hash(i * 5) % 20)} ${x + w},${y}"/>`
  }).join('')

  // The skyline: tree rows, the village, Signal Hill with its mast.
  const treeRow = (y: number, color: string, seed: number): string => {
    const pts = [`0,${y + 30}`]
    for (let x = 0; x <= 1600; x += 40) pts.push(`${x},${y - (hash(seed + x) % 26)}`)
    pts.push(`1600,${y + 30}`)
    return `<polygon points="${pts.join(' ')}" fill="${color}"/>`
  }
  const village =
    `<polygon points="300,600 360,560 420,600" fill="${s('#7a3b30')}"/><rect x="310" y="600" width="100" height="30" fill="${s(CONCRETE[1])}"/>` +
    `<rect x="440" y="540" width="26" height="90" fill="${s(CONCRETE[1])}"/><polygon points="436,540 453,480 470,540" fill="${s(CONCRETE[2])}"/>` +
    `<polygon points="490,606 540,576 590,606" fill="${s('#7a3b30')}"/><rect x="500" y="606" width="80" height="24" fill="${s(CONCRETE[0])}"/>` +
    `<g fill="${dark ? LAMP : s('#3a3d3b')}"><rect x="330" y="610" width="12" height="10"/><rect x="520" y="612" width="12" height="9"/></g>`
  const hill = `<polygon points="1300,630 1420,560 1500,550 1600,580 1600,640" fill="${s(TUNDRA[1])}"/><rect x="1458" y="440" width="6" height="112" fill="${s(STEEL[4])}"/><circle class="bl" cx="1461" cy="436" r="5" fill="#ff5a4a"/>`

  // The strips: long bands running away, ditches between them.
  const strips = [640, 680, 730, 790, 860].map((y, i) => {
    const next = [680, 730, 790, 860, 900][i] as number
    return `<polygon points="0,${y} 1600,${y - 6 + (i % 2) * 8} 1600,${next} 0,${next}" fill="${s(FIELD[i % 4] as string)}"/>` +
      `<path d="M0 ${y}L1600 ${y - 6 + (i % 2) * 8}" stroke="${s('#4a5a5e')}" stroke-width="${2 + i}" opacity=".6"/>`
  }).join('')
  const furrows = Array.from({ length: 18 }, (_, i) => `<path d="M${i * 90} 900L${560 + i * 30} 640" stroke="${s(FIELD[2])}" stroke-width="2" opacity=".35"/>`).join('')

  // The hedgerow on the right: low-poly clumps, two willows above it.
  const hedge = Array.from({ length: 9 }, (_, i) => {
    const x = 1150 + i * 50
    const y = 600 - (hash(i * 7) % 40)
    return `<polygon points="${x - 40},760 ${x - 30},${y + 20} ${x},${y} ${x + 34},${y + 14} ${x + 44},760" fill="${s(HEDGE[i % 4] as string)}"/>`
  }).join('') +
    `<rect x="1272" y="540" width="10" height="70" fill="${s('#3a3228')}"/><rect x="1522" y="540" width="10" height="70" fill="${s('#3a3228')}"/>` +
    `<polygon points="1220,560 1260,470 1310,460 1340,520 1300,580" fill="${s(HEDGE[3])}"/><polygon points="1470,560 1500,480 1560,476 1580,540 1530,580" fill="${s(HEDGE[1])}"/>`

  // The PAX IFV and the squad on the left.
  const { hull } = pax
  const ifv =
    `<g transform="translate(200 800)"><polygon points="-110,0 110,0 124,-24 -118,-24" fill="#2B2D29"/>` +
    `<polygon points="-124,-24 128,-24 116,-56 -110,-56" fill="${s(hull[1])}"/><polygon points="-30,-56 50,-56 40,-80 -20,-80" fill="${s(hull[0])}"/>` +
    `<rect x="40" y="-72" width="110" height="6" fill="#5d5f57"/><rect x="-14" y="-78" width="20" height="5" fill="${pax.accent}"/></g>`
  const squad = Array.from({ length: 6 }, (_, i) => figure(380 + i * 46 + (hash(i) % 16), 770 + (i % 2) * 34, s('#2a2c26'), (i * 0.37) % 1)).join('')

  // Smoke screen before the hedge, from a firefight on.
  const screen = intensity >= 2
    ? Array.from({ length: 4 + intensity * 2 }, (_, i) => `<circle class="sc" style="animation-delay:-${(i * 13) % 12}s" cx="${1060 + (i % 4) * 30}" cy="${720 - (i % 3) * 40}" r="${50 + (i % 3) * 16}" fill="${s(['#a9aaa2', '#8f9188', '#76786f'][i % 3] as string)}"/>`).join('')
    : intensity === 1
      ? `<circle class="sc" cx="1080" cy="740" r="46" fill="${s('#a9aaa2')}"/>`
      : ''

  // Fire: flashes in the hedge, tracers both ways, the IFV's cannon.
  const shots = [1, 3, 5, 7][intensity] as number
  const hedgeFire = Array.from({ length: shots }, (_, i) => {
    const x = 1160 + (hash(i * 5) % 360)
    const y = 640 + (hash(i * 3) % 90)
    return `<g transform="translate(${x} ${y})"><g class="mf" style="animation-delay:-${(hash(i * 9) % 40) / 10}s"><polygon points="0,-12 4,-3 14,0 4,3 0,12 -4,3 -14,0 -4,-3" fill="${FLASH_HOT}"/><circle r="4" fill="${FLASH}"/></g></g>`
  }).join('')
  const tracers = intensity >= 1
    ? Array.from({ length: intensity * 2 }, (_, i) => {
      const fromHedge = i % 2 === 0
      const d = fromHedge ? `M${1180 + (i % 3) * 40} ${660 + (i % 3) * 30}L${700 - i * 30} ${760 - (i % 2) * 20}` : `M${340} ${724}L${1180 + (i % 3) * 50} ${650 + (i % 3) * 30}`
      return `<path class="tc" style="animation-delay:-${(i * 0.8) % 3}s" d="${d}" stroke="${fromHedge ? gec.tracer : pax.tracer}" stroke-width="3" stroke-dasharray="30 1200"/>`
    }).join('')
    : ''
  const mortar = intensity >= 3
    ? [760, 900].map((x, i) => Array.from({ length: 3 }, (_, k) => `<circle class="sm" style="animation-delay:-${i * 4 + k * 2.6}s" cx="${x}" cy="${740 + i * 30}" r="${20 + k * 6}"/>`).join('')).join('')
    : ''
  const tank = intensity >= 3
    ? `<g transform="translate(1440 600)"><polygon points="-60,0 60,0 50,-26 -50,-26" fill="${s(gec.hull[1])}"/><rect x="-150" y="-20" width="96" height="6" fill="#5d5f57"/><rect x="-10" y="-30" width="24" height="5" fill="${gec.accent}"/></g>`
    : ''
  const heli = intensity >= 3
    ? `<g class="hl"><polygon points="-150,-6 -60,-12 -60,4 -150,0" fill="${s(hull[2])}"/><polygon points="-46,-20 30,-16 56,0 40,10 -46,10" fill="${s(hull[1])}"/><rect x="-36" y="-6" width="18" height="4" fill="${pax.accent}"/><rect class="ro" x="-90" y="-30" width="170" height="4" fill="#2e3328"/></g>`
    : ''

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1600 900" preserveAspectRatio="xMidYMid slice">
<defs>
<linearGradient id="sk" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${sky[0]}"/><stop offset=".6" stop-color="${sky[1]}"/><stop offset="1" stop-color="${sky[2]}"/></linearGradient>
<linearGradient id="hz" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${HAZE}" stop-opacity="0"/><stop offset="1" stop-color="${s(HAZE)}" stop-opacity="${r1(intensity * 0.13)}"/></linearGradient>
</defs>
<style>
.cl{animation:cl 100s ease-in-out infinite alternate}
.bl{animation:bl 3s steps(1) infinite}
.rn{animation:rn 1.2s ease-in-out infinite alternate}
.sc{opacity:.75;animation:sc 12s ease-in-out infinite alternate}
.mf{opacity:0;animation:mf 4s steps(1) infinite}
.tc{animation:tc 3.2s linear infinite}
.sm{fill:${s('#5d5f57')};opacity:0;animation:sm 8s linear infinite}
.hl{transform:translate(-200px,230px);animation:hl 26s linear infinite}
.ro{transform-box:fill-box;transform-origin:50% 50%;animation:ro .8s linear infinite}
@keyframes cl{to{transform:translateX(-80px)}}
@keyframes bl{50%{opacity:.15}}
@keyframes rn{to{transform:translate(6px,-3px)}}
@keyframes sc{to{opacity:.55;transform:translate(26px,-18px)}}
@keyframes mf{0%{opacity:1}6%,100%{opacity:0}}
@keyframes tc{from{stroke-dashoffset:0}to{stroke-dashoffset:-1230}}
@keyframes sm{0%{opacity:0;transform:translate(0,0)}15%{opacity:.6}100%{opacity:0;transform:translate(60px,-180px) scale(1.8)}}
@keyframes hl{0%{transform:translate(-200px,230px)}40%,100%{transform:translate(1900px,200px)}}
@keyframes ro{50%{transform:scaleX(.25)}}
@media (prefers-reduced-motion: reduce){.cl,.bl,.rn,.sc,.tc,.hl,.ro{animation:none}.mf,.sm{animation:none;opacity:0}}
</style>
<rect width="1600" height="900" fill="url(#sk)"/>
<g class="cl" fill="${s('#7d848b')}" opacity=".55">${clouds}</g>
${heli}
<rect y="380" width="1600" height="260" fill="url(#hz)"/>
${treeRow(610, s(TUNDRA[2]), 3)}${village}${hill}${treeRow(632, s(TUNDRA[1]), 11)}
${strips}${furrows}
${tank}${hedge}
${mortar}${screen}
${hedgeFire}${tracers}
${ifv}${squad}
</svg>`
}
