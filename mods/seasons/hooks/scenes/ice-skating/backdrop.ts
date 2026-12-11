import { hash } from '../cells'
import type { Backdrop } from '../types'
import { isLate } from './band'

// Ice skating on the desktop: a frozen lake at night under the moon, pines and
// far mountains behind it, skaters gliding slowly across, and a hot drink
// stand steaming on the snowy bank. Motion is CSS only and slow.

const r1 = (n: number): number => Math.round(n * 10) / 10

// Stars, mostly near the edges so the middle stays calm behind the chat.
const stars = (): string =>
  Array.from({ length: 70 }, (_, i) => {
    const h = hash(i + 301)
    const x = h % 1600
    const y = (h >>> 11) % 420
    const middle = x > 420 && x < 1180 && y > 120

    if (middle && i % 3 !== 0) {
      return ''
    }

    return `<circle cx="${x}" cy="${y}" r="${r1(0.8 + ((h >>> 20) % 3) * 0.5)}"${i % 4 === 0 ? ' class="tw"' : ''}/>`
  }).join('')

// A pine: a dark triangle with two tiers and a little snow.
const pine = (x: number, base: number, size: number, color: string): string => {
  const w = size * 0.42
  const top = base - size

  return `<path d="M${r1(x)} ${r1(top)}L${r1(x + w)} ${r1(base - size * 0.35)}H${r1(x + w * 0.5)}L${r1(x + w * 1.15)} ${r1(base)}H${r1(x - w * 1.15)}L${r1(x - w * 0.5)} ${r1(base - size * 0.35)}H${r1(x - w)}Z" fill="${color}"/>`
}

// The tree line on the far shore, lower and sparser in the middle.
const treeLine = (): string => {
  let out = ''

  for (let i = 0; i < 46; i += 1) {
    const h = hash(i + 77)
    const x = i * 36 + (h % 20) - 10
    const middle = x > 500 && x < 1100
    const size = (middle ? 34 : 50) + ((h >>> 8) % 30)

    out += pine(x, 628 + ((h >>> 16) % 8), size, i % 2 === 0 ? '#16301f' : '#1a3a26')
  }

  return out
}

// One skater, feet at 0,0, facing right. Coat and hat colours vary.
const skater = (id: string, coat: string, hat: string, scarf: string): string => `<g id="${id}">
<ellipse cx="0" cy="3" rx="22" ry="3" fill="#0d1a2a" opacity=".25"/>
<path d="M-4 -30L-14 -2M4 -30L10 -1" stroke="#1d2235" stroke-width="5" stroke-linecap="round"/>
<path d="M-22 0H-8M4 1H18" stroke="#cfd8e3" stroke-width="2" stroke-linecap="round"/>
<path d="M-10 -32Q-12 -54 -2 -62H6Q14 -54 10 -32Z" fill="${coat}"/>
<path d="M-6 -56L-22 -42M6 -56L22 -46" stroke="${coat}" stroke-width="5" stroke-linecap="round"/>
<rect x="-6" y="-63" width="14" height="5" rx="2" fill="${scarf}"/>
<circle cx="1" cy="-70" r="7" fill="#f0c9a6"/>
<path d="M-6 -72Q1 -84 8 -72Z" fill="${hat}"/><circle cx="1" cy="-82" r="3" fill="${hat}"/>
</g>`

// The skaters: [figure, x, y, scale, seconds per crossing, goes left].
// x is where each one is at the start and where it rests without motion.
const SKATERS: [string, number, number, number, number, boolean][] = [
  ['s1', 260, 742, 0.8, 70, false],
  ['s2', 900, 770, 0.95, 85, true],
  ['s3', 600, 812, 1.1, 64, false],
  ['s4', 1020, 846, 1.2, 96, true],
  ['s3', 330, 836, 1.15, 78, false],
  ['s4', 760, 722, 0.7, 90, true],
  ['s2', 1080, 734, 0.75, 74, false],
  ['s1', 470, 760, 0.85, 88, true],
]
// At night, after the stand closes, only two skaters are left.
const LATE_SKATERS = [0, 3]

// The drink stand on the right bank: wooden hut, striped awning, warm counter.
const stand = (late: boolean): string => {
  const stripes = Array.from({ length: 10 }, (_, i) => `<path d="M${1296 + i * 24} 612h24v14a12 12 0 0 1 -24 0z" fill="${i % 2 === 0 ? '#a33a3a' : '#e6eef5'}"/>`).join('')
  const counter = late
    ? '<rect x="1318" y="640" width="190" height="52" fill="#5a3a1f"/><path d="M1318 653H1508M1318 666H1508M1318 679H1508" stroke="#3a2212" stroke-width="2"/>'
    : `<rect x="1318" y="640" width="190" height="52" fill="#ffd36b"/>
<rect x="1318" y="640" width="190" height="52" fill="url(#warm)"/>
<circle cx="1440" cy="652" r="9" fill="#5a3a1f"/><path d="M1426 692Q1428 664 1440 662Q1452 664 1454 692Z" fill="#7a2f2f"/>
<path d="M1336 692v-14h12v14zM1360 692v-12h11v12zM1380 692v-14h12v14z" fill="#e6eef5"/>
<path d="M1348 683a4 4 0 0 1 0 8M1371 685a4 4 0 0 1 0 6M1392 683a4 4 0 0 1 0 8" stroke="#e6eef5" stroke-width="2" fill="none"/>`
  const steam = late
    ? ''
    : `<g fill="none" stroke="#e6eef5" stroke-width="3" stroke-linecap="round" opacity=".55">
<path class="st" d="M1342 676q-4 -8 0 -16t0 -16"/><path class="st st2" d="M1366 678q4 -8 0 -16t0 -16"/><path class="st st3" d="M1386 676q-4 -8 0 -16t0 -16"/></g>`

  return `<g>
<ellipse cx="1410" cy="720" rx="210" ry="60" fill="url(#lampGlow)" opacity="${late ? 0.25 : 0.7}"/>
<rect x="1300" y="600" width="226" height="118" fill="#7a4a2a"/>
<path d="M1300 640H1526M1300 700H1526" stroke="#5d3820" stroke-width="2"/>
<path d="M1286 612L1314 572H1512L1540 612Z" fill="#4a2c14"/>
<path d="M1284 614Q1300 596 1316 576H1510Q1526 596 1542 614Q1500 604 1410 606Q1320 604 1284 614Z" fill="#e6eef5"/>
${stripes}
${counter}
<rect x="1328" y="580" width="170" height="26" rx="4" fill="#3a2212"/>
<text x="1413" y="598" text-anchor="middle" font-family="Georgia, serif" font-size="14" fill="#e3b23c">Punsch · Tee · Maroni</text>
<path d="M1300 718H1526" stroke="#3a2212" stroke-width="4"/>
${steam}
</g>`
}

// A street lamp with a soft warm glow.
const lamp = (x: number, base: number): string => `<circle cx="${x}" cy="${base - 96}" r="60" fill="url(#lampGlow)"/>
<path d="M${x} ${base}V${base - 90}" stroke="#2a3048" stroke-width="5"/>
<path d="M${x - 9} ${base - 92}h18l-4 -12h-10z" fill="#2a3048"/><circle cx="${x}" cy="${base - 96}" r="5" fill="#ffd36b"/>`

// Snow flakes for one tile; the tile repeats over the whole sky.
const flakes = (count: number, seed: number, size: number): string =>
  Array.from({ length: count }, (_, i) => {
    const h = hash(i * 13 + seed)

    return `<circle cx="${h % 200}" cy="${(h >>> 10) % 200}" r="${r1(size + ((h >>> 20) % 3) * 0.5)}"/>`
  }).join('')

export const backdrop: Backdrop = ({ fill, local }) => {
  const late = isLate(local)
  // More snow falls as the context fills.
  const snow = 3 + Math.round(fill / 12)
  const skaters = SKATERS.filter((_, i) => !late || LATE_SKATERS.includes(i))
    .map(([id, x, y, scale, secs, left]) => {
      const flip = left ? ' scale(-1 1)' : ''

      // All start from x 800; the delay puts each one at its own place.
      const done = (left ? 900 - (x - 800) : x - 800 + 900) / 1800
      const delay = r1(done * secs)

      return `<g transform="translate(800 ${y})"><g class="${left ? 'gl' : 'gr'}" style="--x:${x - 800}px;animation-duration:${secs}s;animation-delay:-${delay}s"><use href="#${id}" transform="scale(${scale})${flip}"/></g></g>`
    })
    .join('')

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1600 900" preserveAspectRatio="xMidYMid slice">
<defs>
<linearGradient id="sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#0d1226"/><stop offset=".55" stop-color="#1b2138"/><stop offset="1" stop-color="#303a58"/></linearGradient>
<linearGradient id="ice" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#3f5873"/><stop offset=".4" stop-color="#5f84a0"/><stop offset="1" stop-color="#93c1d8"/></linearGradient>
<linearGradient id="aur" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#4fd1a0" stop-opacity="0"/><stop offset=".4" stop-color="#4fd1a0"/><stop offset="1" stop-color="#4fd1a0" stop-opacity="0"/></linearGradient>
<radialGradient id="lampGlow"><stop offset="0" stop-color="#ffd36b" stop-opacity=".55"/><stop offset="1" stop-color="#ffd36b" stop-opacity="0"/></radialGradient>
<radialGradient id="moonGlow"><stop offset="0" stop-color="#fff4c2" stop-opacity=".35"/><stop offset="1" stop-color="#fff4c2" stop-opacity="0"/></radialGradient>
<linearGradient id="warm" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffb347" stop-opacity=".1"/><stop offset="1" stop-color="#ff8c1a" stop-opacity=".45"/></linearGradient>
<pattern id="snowA" width="200" height="200" patternUnits="userSpaceOnUse"><g fill="#e6eef5" opacity=".7">${flakes(snow, 1, 1.2)}</g></pattern>
<pattern id="snowB" width="200" height="200" patternUnits="userSpaceOnUse"><g fill="#e6eef5" opacity=".45">${flakes(snow, 2, 0.8)}</g></pattern>
${skater('s1', '#a33a3a', '#e3b23c', '#e6eef5')}
${skater('s2', '#2e8b57', '#d7263d', '#e3b23c')}
${skater('s3', '#c45ab3', '#9fd8ef', '#e6eef5')}
${skater('s4', '#355c9a', '#e6eef5', '#d7263d')}
</defs>
<style>
.tw{animation:tw 7s ease-in-out infinite alternate}
@keyframes tw{to{opacity:.3}}
.aur{animation:aur 24s ease-in-out infinite alternate}
@keyframes aur{from{opacity:.1}to{opacity:.24}}
.gr,.gl{animation:gr 80s linear infinite}
.gl{animation-name:gl}
@keyframes gr{from{transform:translateX(-900px)}to{transform:translateX(900px)}}
@keyframes gl{from{transform:translateX(900px)}to{transform:translateX(-900px)}}
.st{animation:st 8s ease-in-out infinite}
.st2{animation-delay:-3s}.st3{animation-delay:-5.5s}
@keyframes st{0%{opacity:0;transform:translateY(6px)}40%{opacity:1}100%{opacity:0;transform:translateY(-12px)}}
.sa{animation:fall 26s linear infinite}.sb{animation:fall 40s linear infinite}
@keyframes fall{from{transform:translateY(-200px)}to{transform:translateY(0)}}
@media (prefers-reduced-motion: reduce){.tw,.aur,.gr,.gl,.st,.sa,.sb{animation:none}.st{opacity:.6}.gr,.gl{transform:translateX(var(--x))}}
</style>
<rect width="1600" height="900" fill="url(#sky)"/>
<path class="aur" d="M-40 170Q260 60 560 150T1100 110T1660 160V230Q1300 180 1100 200T560 230T-40 250Z" fill="url(#aur)" opacity=".16"/>
<g fill="#fff4c2">${stars()}</g>
<circle cx="1000" cy="150" r="120" fill="url(#moonGlow)"/>
<circle cx="1000" cy="150" r="42" fill="#fff4c2"/>
<circle cx="986" cy="140" r="8" fill="#e8dca8" opacity=".6"/><circle cx="1014" cy="164" r="5" fill="#e8dca8" opacity=".6"/>
<path d="M0 560L120 470L210 520L330 430L470 530L560 490L700 560L860 520L980 560L1120 480L1240 540L1380 440L1500 510L1600 470V640H0Z" fill="#26304b"/>
<path d="M330 430L300 452L318 450L338 462L356 448ZM1380 440L1352 462L1372 458L1390 470L1406 458ZM120 470L100 486L118 484L134 492Z" fill="#c9d3e3" opacity=".55"/>
<rect y="600" width="1600" height="40" fill="#cdd8e4"/>
${treeLine()}
<rect y="640" width="1600" height="260" fill="url(#ice)"/>
<path d="M0 640H1600V648Q800 660 0 648Z" fill="#e6eef5" opacity=".8"/>
<ellipse cx="1000" cy="720" rx="40" ry="90" fill="#fff4c2" opacity=".12"/>
<g fill="none" stroke="#e6eef5" stroke-width="1.5" opacity=".25">
<path d="M80 780Q400 740 760 790T1300 800"/><path d="M200 840Q520 800 900 850T1500 860"/><path d="M40 720Q300 700 620 730"/><path d="M700 880Q900 860 1180 880"/>
</g>
${lamp(110, 644)}${lamp(420, 644)}${lamp(1160, 644)}
<g>${skaters}</g>
<path d="M1150 900Q1200 760 1290 716Q1420 700 1600 690V900Z" fill="#e6eef5"/>
<path d="M0 900V862Q60 846 140 868Q190 884 210 900Z" fill="#dfe8f1"/>
${stand(late)}
<g class="sb"><rect y="0" width="1600" height="1100" fill="url(#snowB)"/></g>
<g class="sa"><rect y="0" width="1600" height="1100" fill="url(#snowA)"/></g>
</svg>`
}

// What the desktop backdrop shows, for screen readers.
export const alt = 'Ice skating at night: skaters glide over a frozen lake under the moon, with pines and mountains behind and a steaming Punsch stand on the snowy bank'
