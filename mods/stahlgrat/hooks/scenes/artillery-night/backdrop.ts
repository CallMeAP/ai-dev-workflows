import { hash } from '../cells'
import { blocOf, CONCRETE, dayPart, FIRE, FLASH, FLASH_HOT, LAMP, mix, MUD, STEEL, TRACER_GEC, TUNDRA, WATER } from '../palette'
import type { DayPart } from '../palette'
import type { SceneBackdrop } from '../scene'

// The Quarry battery on the desktop: Harrow Dam under a night sky. The quarry
// benches and the three guns on the left, the dam and its lamps low in the
// middle, Mast Knoll and the far ridge on the right, where the shells land.
// The middle stays dark and still for the chat. More context, more glow,
// flares, the far side's guns, AA fire and counter-battery hits.

export const ALT =
  'Low-poly night over Harrow Dam: three guns in the quarry on the left fire in turn, shell arcs land as flashes and smoke on the far ridge with its relay mast.'

const NIGHT_INK = '#08090b'
const SKIES: Record<DayPart, readonly [string, string, string]> = {
  day: ['#101216', '#1b1f25', '#3a3434'],
  dusk: ['#0e1014', '#181b20', '#33292a'],
  night: ['#08090c', '#10131a', '#1f2328'],
}
const ROCK = ['#5a5a52', '#46463f', '#34342f'] as const
const GLOW = '#c8763a'

const r1 = (n: number): string => (Math.round(n * 10) / 10).toString()
const shade = (color: string, part: DayPart): string => mix(color, NIGHT_INK, part === 'night' ? 0.6 : 0.5)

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

// A towed gun facing right, its origin at the wheel's foot; the barrel at 34 degrees.
const gun = (hull: readonly string[]): string =>
  `<polygon points="-130,0 -60,-14 -40,-6 -120,6" fill="${hull[2]}"/>` +
  `<polygon points="-14,-30 104,-110 112,-98 -4,-18" fill="#6e7068"/>` +
  `<polygon points="-46,-44 6,-56 14,-14 -40,-10" fill="${hull[1]}"/>` +
  `<polygon points="-40,-44 4,-54 0,-48 -38,-40" fill="${hull[0]}"/>` +
  `<circle cx="-10" cy="-14" r="14" fill="#1c1d1a"/><circle cx="-10" cy="-14" r="5" fill="${hull[2]}"/>`

// An eight-point stylised flash.
const star = (r: number): string => {
  const pts = Array.from({ length: 16 }, (_, i) => {
    const a = (i * Math.PI) / 8
    const d = i % 2 === 0 ? r : r * 0.38
    return `${r1(Math.cos(a) * d)},${r1(Math.sin(a) * d)}`
  })

  return `<polygon points="${pts.join(' ')}" fill="${FLASH_HOT}"/><circle r="${r1(r * 0.3)}" fill="${FLASH}"/>`
}

export const backdrop: SceneBackdrop = input => {
  const { intensity, local } = input
  const part = dayPart(local)
  const sky = SKIES[part]
  const s = (c: string): string => shade(c, part)
  const lit = (c: string): string => mix(c, NIGHT_INK, part === 'night' ? 0.42 : 0.32)
  const hull = blocOf('pax').hull.map(lit)

  // Stars, a few of them slowly twinkling.
  const stars = Array.from({ length: 80 }, (_, i) => {
    const x = hash(i * 3 + 1) % 1600
    const y = hash(i * 5 + 2) % 520
    const tw = i % 7 === 0 ? ` class="tw" style="animation-delay:-${hash(i) % 9}s"` : ''
    return `<circle${tw} cx="${x}" cy="${y}" r="${i % 11 === 0 ? 2 : 1.2}" fill="#c9ccc6" opacity="${r1(0.35 + (hash(i * 9) % 50) / 100)}"/>`
  }).join('')

  // The guns, and their flashes in turn: one ranging gun when calm.
  const guns = [150, 290, 430]
  const period = [12, 9, 7.5, 6][intensity] as number
  const shooters = intensity === 0 ? [1] : [0, 1, 2]
  const gunMarks = guns.map(x => `<g transform="translate(${x} 790)">${gun(hull)}</g>`).join('')
  const muzzle = (k: number): [number, number] => [(guns[k] as number) + 116, 690]
  const flashes = shooters
    .map(k => {
      const [x, y] = muzzle(k)
      return `<g class="mf" style="animation-duration:${period}s;animation-delay:-${r1(period - k * 1.2)}s" transform="translate(${x} ${y})">${star(34)}</g>`
    })
    .join('')
  // Shell arcs high over the chat to the far ridge, and their hits.
  const hits = [1230, 1360, 1480]
  const arcs = shooters
    .map(k => {
      const [x, y] = muzzle(k)
      const tx = hits[k] as number
      return `<path class="sa" style="animation-duration:${period}s;animation-delay:-${r1(period - k * 1.2)}s" d="M${x} ${y}Q${r1((x + tx) / 2)} -120 ${tx} 612" stroke="${FLASH_HOT}" stroke-width="3" stroke-dasharray="30 3000" fill="none"/>`
    })
    .join('')
  const impacts = shooters
    .map(k => {
      const tx = hits[k] as number
      return `<g class="ix" style="animation-duration:${period}s;animation-delay:-${r1(period - k * 1.2)}s" transform="translate(${tx} 612)"><circle r="70" fill="${GLOW}" opacity=".18"/><circle r="36" fill="${FIRE}" opacity=".35"/>${star(26)}</g>`
    })
    .join('')
  const smokes = shooters
    .map(k => Array.from({ length: 3 }, (_, i) => `<circle class="sm" style="animation-delay:-${r1((i * 10) / 3 + k)}s" cx="${hits[k]}" cy="600" r="${22 + i * 4}"/>`).join(''))
    .join('')

  // The far side's guns on the ridge, AA fire, flares and counter-battery hits.
  const farGuns =
    intensity >= 2
      ? [1290, 1420, 1540].slice(0, intensity === 3 ? 3 : 2).map((x, k) => `<circle class="fg" style="animation-delay:-${k * 2.3}s" cx="${x}" cy="606" r="7" fill="${FLASH}"/>`).join('')
      : ''
  const aa =
    intensity === 3
      ? [1260, 1400, 1520].map((x, k) => `<path class="aa" style="animation-delay:-${k * 1.1}s" d="M${x} 600L${x - 70 + k * 40} 220" stroke="${TRACER_GEC}" stroke-width="2" stroke-dasharray="10 26" opacity=".8"/>`).join('')
      : ''
  const flares =
    intensity >= 2
      ? [1320, 1470].slice(0, intensity === 3 ? 2 : 1).map((x, k) => `<g transform="translate(${x} 160)"><g class="fr" style="animation-delay:-${k * 9}s"><circle r="90" fill="#d8c690" opacity=".07"/><circle r="40" fill="#d8c690" opacity=".12"/><circle r="6" fill="${FLASH}"/></g></g>`).join('')
      : ''
  const counter =
    intensity === 3
      ? `<g class="cb" transform="translate(560 700)"><circle r="50" fill="${GLOW}" opacity=".2"/>${star(24)}</g>`
      : ''
  const lamps = Array.from({ length: 9 }, (_, i) => `<rect x="${672 + i * 36}" y="626" width="5" height="5" fill="${mix(LAMP, NIGHT_INK, 0.2)}"/>`).join('')

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1600 900" preserveAspectRatio="xMidYMid slice">
<defs>
<linearGradient id="sk" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${sky[0]}"/><stop offset=".6" stop-color="${sky[1]}"/><stop offset="1" stop-color="${sky[2]}"/></linearGradient>
<linearGradient id="hz" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${GLOW}" stop-opacity="0"/><stop offset="1" stop-color="${s(GLOW)}" stop-opacity="${r1(0.12 + intensity * 0.12)}"/></linearGradient>
</defs>
<style>
.tw{animation:tw 9s ease-in-out infinite alternate}
.bl{animation:bl 3s steps(1) infinite}
.mf,.ix{opacity:0;animation-name:fl;animation-timing-function:linear;animation-iteration-count:infinite}
.ix{animation-name:ix}
.sa{opacity:0;stroke-dashoffset:0;animation-name:sa;animation-timing-function:linear;animation-iteration-count:infinite}
.sm{fill:${s('#76786f')};opacity:0;animation:sm 10s linear infinite}
.fg{opacity:0;animation:fg 5s linear infinite}
.aa{animation:aa 4s linear infinite}
.fr{animation:fr 20s linear infinite}
.cb{opacity:0;animation:fg 7s linear infinite}
@keyframes tw{to{opacity:.15}}
@keyframes bl{50%{opacity:.15}}
@keyframes fl{0%{opacity:1}6%{opacity:.4}10%,100%{opacity:0}}
@keyframes sa{0%,4%{opacity:0;stroke-dashoffset:0}5%{opacity:.8}45%{opacity:.8;stroke-dashoffset:-1500}46%,100%{opacity:0;stroke-dashoffset:-1500}}
@keyframes ix{0%,46%{opacity:0}48%{opacity:1}60%,100%{opacity:0}}
@keyframes sm{0%{opacity:0;transform:translate(0,0)}15%{opacity:.5}100%{opacity:0;transform:translate(60px,-180px) scale(1.8)}}
@keyframes fg{0%{opacity:1}8%,100%{opacity:0}}
@keyframes aa{to{stroke-dashoffset:-144}}
@keyframes fr{to{transform:translate(-40px,400px)}}
@media (prefers-reduced-motion: reduce){.tw,.bl,.mf,.ix,.sa,.sm,.fg,.aa,.fr,.cb{animation:none}.mf,.sa,.sm,.fg,.cb{opacity:0}.ix{opacity:.6}}
</style>
<rect width="1600" height="900" fill="url(#sk)"/>
${stars}
<path transform="translate(300 150)" d="M4,-34A34,34 0 1,0 4,34A26,30 0 1,1 4,-34Z" fill="#e8e2c8" opacity=".85"/>
${flares}
${arcs}
${aa}
<rect y="400" width="1600" height="240" fill="url(#hz)"/>
${smokes}
${facets(0, 1600, 612, 700, 26, [s(TUNDRA[2]), s(mix(TUNDRA[2], TUNDRA[1], 0.4)), s(mix(TUNDRA[2], STEEL[1], 0.4))], 31)}
<polygon points="1240,612 1310,560 1350,552 1400,604" fill="${s(TUNDRA[2])}"/>
<rect x="1328" y="440" width="5" height="116" fill="${s(STEEL[4])}"/><circle class="bl" cx="1330" cy="436" r="6" fill="#ff5a4a"/>
${farGuns}
${impacts}
<rect x="440" y="640" width="220" height="40" fill="${s(WATER[2])}"/><path d="M470 656H560M520 668H640" stroke="${mix(s(WATER[0]), '#e8e2c8', 0.3)}" stroke-width="2" opacity=".5"/>
<polygon points="660,632 990,632 1000,676 650,676" fill="${s(CONCRETE[1])}"/><rect x="660" y="630" width="330" height="5" fill="${s(CONCRETE[0])}"/>
${lamps}
${facets(0, 1600, 690, 900, 22, [s(TUNDRA[1]), s(mix(TUNDRA[1], TUNDRA[0], 0.3)), s(mix(TUNDRA[1], MUD[2], 0.4))], 57)}
${counter}
<polygon points="0,520 120,540 180,600 260,610 300,690 380,700 420,780 0,780" fill="${s(ROCK[1])}"/>
<polygon points="0,560 100,580 150,640 230,650 270,720 0,720" fill="${s(ROCK[0])}"/>
<polygon points="0,780 560,780 600,900 0,900" fill="${s(MUD[1])}"/>
${facets(0, 600, 790, 900, 8, [s(MUD[1]), s(MUD[2]), s(mix(MUD[1], MUD[0], 0.3))], 77)}
${gunMarks}
<g fill="${lit('#6f7a4f')}"><rect x="200" y="776" width="20" height="14"/><rect x="340" y="776" width="20" height="14"/><rect x="480" y="776" width="20" height="14"/></g>
${flashes}
</svg>`
}
