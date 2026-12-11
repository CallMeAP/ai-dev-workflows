import { hash } from '../cells'
import { blocOf, dayPart, FLASH, FLASH_HOT, LAMP, mix } from '../palette'
import type { SceneBackdrop } from '../scene'

// Grenzwald at night on the desktop: the border wall across a forest valley,
// seen from the PAX side. Tall pines on the left and right, the fire tower on
// the left ridge, the casemate hill on the right, the moon and stars above.
// Flares drift down over the trees; more context adds muzzle flashes, tracers,
// more flares, mortar smoke and a goggle view on the right. The middle stays calm.

export const ALT =
  'Low-poly Grenzwald forest at night: a border fence across a valley of pines under the moon, flares drifting down over the treeline.'

const SKY = ['#07080b', '#0e1116', '#1a2027'] as const
const FOREST = ['#0d130c', '#121b11', '#1a2618', '#22311f'] as const
const RIDGE = '#0f1310'
const MOON = '#e8e4cc'

const r1 = (n: number): string => (Math.round(n * 10) / 10).toString()

// A pine: stacked low-poly triangles, light side and dark side.
const pine = (x: number, y: number, h: number, light: string, dark: string): string => {
  const w = h * 0.3
  let out = `<rect x="${r1(x - 2)}" y="${r1(y - h * 0.15)}" width="4" height="${r1(h * 0.15)}" fill="#17120e"/>`
  for (let k = 0; k < 3; k += 1) {
    const top = y - h + k * h * 0.25
    const base = top + h * 0.45
    const half = w * (0.55 + k * 0.22)
    out += `<polygon points="${r1(x)},${r1(top)} ${r1(x + half)},${r1(base)} ${r1(x)},${r1(base)}" fill="${dark}"/>`
    out += `<polygon points="${r1(x)},${r1(top)} ${r1(x)},${r1(base)} ${r1(x - half)},${r1(base)}" fill="${light}"/>`
  }

  return out
}

export const backdrop: SceneBackdrop = input => {
  const { intensity, local } = input
  const dusk = dayPart(local) === 'dusk'
  const gec = blocOf('gec')
  const pax = blocOf('pax')

  const stars = Array.from({ length: 70 }, (_, i) => {
    const x = hash(i * 7 + 1) % 1600
    const y = hash(i * 11 + 3) % 420
    const tw = i % 5 === 0 ? ` class="tw" style="animation-delay:-${i % 7}s"` : ''

    return `<circle${tw} cx="${x}" cy="${y}" r="${i % 9 === 0 ? 2 : 1.2}" fill="#c9ccc6" opacity="${0.4 + (hash(i) % 5) / 10}"/>`
  }).join('')

  // Far ridge with the fire tower and the casemate hill.
  const ridge = `<polygon points="0,560 200,520 420,548 640,510 860,540 1080,500 1300,530 1600,505 1600,640 0,640" fill="${RIDGE}"/>`
  const tower = `<g fill="#20231f"><polygon points="500,520 506,520 530,420 524,420"/><polygon points="556,520 550,520 526,420 532,420"/><rect x="510" y="396" width="38" height="26"/><polygon points="504,396 554,396 529,380"/></g>`
  const casemate = `<polygon points="1000,560 1070,500 1150,486 1230,506 1290,560" fill="#141914"/><rect x="1118" y="516" width="40" height="10" fill="#2a2d28"/>`

  // Three layers of pines: far and small, then the treeline, then tall ones on the sides.
  const saw = (y: number, step: number, tall: number, seed: number): string => {
    const pts = [`0,${y + 40}`]
    for (let x = 0; x <= 1600; x += step) {
      pts.push(`${x},${y}`, `${x + step / 2},${y - tall + (hash(seed + x) % Math.round(tall * 0.6))}`)
    }
    pts.push(`1600,${y + 40}`)
    return pts.join(' ')
  }
  const far = `<polygon points="${saw(600, 26, 56, 3)}" fill="${FOREST[0]}"/><polygon points="${saw(622, 34, 60, 9)}" fill="${FOREST[1]}"/>`
  const mid = Array.from({ length: 24 }, (_, i) => pine(i * 68 + (hash(i + 40) % 30), 650, 90 + (hash(i * 5) % 50), FOREST[2], FOREST[1])).join('')
  const sides = [30, 120, 210, 1390, 1480, 1570].map((x, i) => pine(x + (hash(i) % 30), 900, 300 + (hash(i * 7) % 120), FOREST[1], FOREST[0])).join('')

  // The strip, the fence on its footing, the patrol road.
  const posts = Array.from({ length: 33 }, (_, i) => `<rect x="${i * 50}" y="648" width="5" height="54" fill="#4a4f52"/>`).join('')
  const strip =
    `<rect y="640" width="1600" height="80" fill="#2f2a20"/>` +
    `<rect y="700" width="1600" height="10" fill="#3a3b38"/>${posts}` +
    `<g stroke="#4a4f52" stroke-width="1.5" opacity=".7"><path d="M0 660H1600M0 676H1600M0 692H1600"/></g>` +
    `<rect y="710" width="1600" height="190" fill="#141513"/>` +
    `<polygon points="0,760 1600,742 1600,900 0,900" fill="#181917"/>`

  // The PAX IFV on the road at the left, dark, with its blackout light.
  const { hull } = pax
  const ifv =
    `<g transform="translate(470 800)"><polygon points="-110,0 110,0 124,-24 -118,-24" fill="#151614"/>` +
    `<polygon points="-124,-24 128,-24 116,-56 -110,-56" fill="${mix(hull[1], '#07080a', 0.62)}"/>` +
    `<polygon points="-30,-56 50,-56 40,-80 -20,-80" fill="${mix(hull[0], '#07080a', 0.62)}"/>` +
    `<rect x="40" y="-72" width="110" height="6" fill="#2a2b28"/><rect x="-14" y="-78" width="20" height="5" fill="${mix(pax.accent, '#07080a', 0.35)}"/>` +
    `<rect x="118" y="-40" width="8" height="5" fill="#8a6a30" opacity=".7"/></g>`

  // Flares under parachutes, falling slowly with a soft glow.
  const flareCount = [1, 2, 3, 4][intensity] as number
  const flares = Array.from({ length: flareCount }, (_, i) => {
    const x = i % 2 === 0 ? 230 + i * 70 : 1260 + i * 40
    return `<g class="fa" style="animation-delay:-${(i * 13) % 20}s"><g transform="translate(${x} 120)">` +
      `<circle r="90" fill="#d6caa0" opacity=".05"/><circle r="46" fill="#d6caa0" opacity=".08"/><circle r="20" fill="#fff4d0" opacity=".18"/>` +
      `<path d="M-10 -26Q0 -40 10 -26" stroke="#8f9188" stroke-width="2" fill="none"/><circle r="6" fill="${FLASH}"/></g></g>`
  }).join('')

  // Muzzle flashes in the far trees (GEC) and from the road (PAX).
  const shots = [0, 4, 8, 12][intensity] as number
  const flashes = Array.from({ length: shots }, (_, i) => {
    const right = i % 3 !== 0
    const x = right ? 1100 + (hash(i * 5) % 460) : 60 + (hash(i * 5) % 380)
    const y = right ? 600 + (hash(i * 3) % 30) : 640 + (hash(i * 3) % 40)

    return `<g class="mf" style="animation-delay:-${(hash(i * 9) % 40) / 10}s" transform="translate(${x} ${y})"><polygon points="0,-12 4,-3 14,0 4,3 0,12 -4,3 -14,0 -4,-3" fill="${FLASH_HOT}"/><circle r="4" fill="${FLASH}"/></g>`
  }).join('')
  const tracers = intensity >= 1
    ? Array.from({ length: intensity * 2 }, (_, i) => {
      const gecShot = i % 2 === 0
      const d = gecShot ? `M${1200 + (i % 3) * 80} 612L${1460 - i * 20} 760` : `M${560 + i * 24} 740L${300 + (i % 3) * 60} 616`
      return `<path class="tc" style="animation-delay:-${(i * 0.7) % 3}s" d="${d}" stroke="${gecShot ? gec.tracer : pax.tracer}" stroke-width="3" stroke-dasharray="24 600"/>`
    }).join('')
    : ''

  // Mortar smoke on the strip under heavy assault.
  const smoke = intensity >= 3
    ? [1290, 1450].map((x, i) => Array.from({ length: 3 }, (_, k) => `<circle class="sm" style="animation-delay:-${i * 3 + k * 2.6}s" cx="${x}" cy="660" r="${20 + k * 6}"/>`).join('')).join('')
    : ''

  // From a firefight on, a goggle view on the right: green and bright.
  const goggles = intensity >= 2
    ? `<g opacity=".55"><circle cx="1400" cy="360" r="130" fill="#0f2a12"/><circle cx="1400" cy="360" r="130" fill="none" stroke="#000" stroke-width="22"/>` +
      `<polygon points="1280,420 1330,360 1380,390 1440,340 1520,410 1520,440 1280,440" fill="#3d6a35"/><path d="M1280 440H1520" stroke="#8fd48a" stroke-width="2"/>` +
      `<path class="ir" d="M1300 470L1440 360" stroke="#e4ffdc" stroke-width="2" opacity=".7"/></g>`
    : ''

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1600 900" preserveAspectRatio="xMidYMid slice">
<defs>
<linearGradient id="sk" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${SKY[0]}"/><stop offset=".7" stop-color="${SKY[1]}"/><stop offset="1" stop-color="${dusk ? '#3c2a26' : SKY[2]}"/></linearGradient>
<linearGradient id="hz" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#3a3b36" stop-opacity="0"/><stop offset="1" stop-color="#3a3b36" stop-opacity="${r1(intensity * 0.12)}"/></linearGradient>
</defs>
<style>
.tw{animation:tw 5s ease-in-out infinite alternate}
.fa{transform:translate(0,120px);animation:fa 20s linear infinite}
.mf{opacity:0;animation:mf 4s steps(1) infinite}
.tc{animation:tc 3s linear infinite}
.sm{fill:#3a3b36;opacity:0;animation:sm 8s linear infinite}
.ir{animation:ir 6s ease-in-out infinite alternate}
@keyframes tw{to{opacity:.15}}
@keyframes fa{0%{transform:translate(0,0);opacity:0}5%{opacity:1}85%{opacity:1}100%{transform:translate(60px,380px);opacity:0}}
@keyframes mf{0%{opacity:1}6%,100%{opacity:0}}
@keyframes tc{from{stroke-dashoffset:0}to{stroke-dashoffset:-624}}
@keyframes sm{0%{opacity:0;transform:translate(0,0)}15%{opacity:.6}100%{opacity:0;transform:translate(50px,-170px) scale(1.8)}}
@keyframes ir{to{transform:translate(20px,-6px)}}
@media (prefers-reduced-motion: reduce){.tw,.tc,.ir{animation:none}.fa{animation:none;transform:translate(0,120px)}.mf,.sm{animation:none;opacity:0}}
</style>
<rect width="1600" height="900" fill="url(#sk)"/>
${stars}
<circle cx="1180" cy="150" r="40" fill="${MOON}"/><circle cx="1180" cy="150" r="70" fill="${MOON}" opacity=".06"/>
${ridge}${tower}${casemate}
<rect y="400" width="1600" height="250" fill="url(#hz)"/>
${far}${mid}
${flares}
${strip}
${smoke}
${sides}
${flashes}${tracers}
${ifv}
${goggles}
<circle cx="531" cy="410" r="3" fill="${LAMP}" opacity=".5"/>
</svg>`
}
