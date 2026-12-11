import { hash } from '../cells'
import type { Backdrop } from '../types'
import { isOpen, kidsOut, krapfenLeft } from './band'

// The Krapfen bakery on the desktop: a shop front at dusk with a striped
// awning, a warm window full of Krapfen, masks and paper garlands, and kids
// in costumes walking past. Motion is CSS only and slow.

const r1 = (n: number): number => Math.round(n * 10) / 10

const BULBS = ['#d7263d', '#2e8b57', '#e3b23c', '#9fd8ef', '#c45ab3']

// Stars in the strip of sky above the roofs, mostly at the edges.
const stars = (): string =>
  Array.from({ length: 50 }, (_, i) => {
    const h = hash(i + 511)
    const x = h % 1600
    const y = 10 + ((h >>> 11) % 250)

    if (x > 450 && x < 1150 && i % 3 !== 0) {
      return ''
    }

    return `<circle cx="${x}" cy="${y}" r="${r1(0.8 + ((h >>> 20) % 3) * 0.5)}"${i % 4 === 0 ? ' class="tw"' : ''}/>`
  }).join('')

// Paper pennants along a sagging string from (x0, y) to (x1, y).
const bunting = (x0: number, x1: number, y: number, sag: number, size: number, seed: number): string => {
  const count = Math.floor((x1 - x0) / (size * 1.6))
  let out = `<path d="M${x0} ${y}Q${(x0 + x1) / 2} ${y + sag * 2} ${x1} ${y}" stroke="#8a6a4a" stroke-width="2" fill="none"/>`

  for (let i = 0; i < count; i += 1) {
    const t = (i + 0.5) / count
    const x = x0 + (x1 - x0) * t
    // Height of the quadratic curve at t.
    const yy = y + sag * 4 * t * (1 - t)
    const color = BULBS[(i + seed) % BULBS.length] as string

    out += `<path d="M${r1(x - size / 2)} ${r1(yy)}H${r1(x + size / 2)}L${r1(x)} ${r1(yy + size * 1.2)}Z" fill="${color}"/>`
  }

  return out
}

// A Krapfen: golden dough, the pale ring round its middle, sugar on top.
const KRAPFEN = `<g id="kr">
<ellipse cx="0" cy="0" rx="26" ry="15" fill="#b8732e"/>
<path d="M-25 2Q0 12 25 2" stroke="#f3e0b5" stroke-width="4" fill="none"/>
<ellipse cx="0" cy="-5" rx="20" ry="8" fill="#d39350"/>
<ellipse cx="-2" cy="-8" rx="14" ry="4.5" fill="#fffaf0" opacity=".85"/>
</g>`

// A carnival mask, centred at 0,0, with a feather on the left.
const mask = (id: string, color: string, trim: string): string => `<g id="${id}">
<path d="M-26 -6Q-44 -40 -30 -56Q-26 -30 -20 -10Z" fill="${trim}"/>
<path d="M-30 0Q-30 -16 -14 -14Q0 -10 14 -14Q30 -16 30 0Q28 14 12 12Q0 6 -12 12Q-28 14 -30 0Z" fill="${color}"/>
<path d="M-30 0Q-30 -16 -14 -14Q0 -10 14 -14Q30 -16 30 0" stroke="${trim}" stroke-width="2.5" fill="none"/>
<ellipse cx="-13" cy="0" rx="7" ry="4" fill="#3a2212"/><ellipse cx="13" cy="0" rx="7" ry="4" fill="#3a2212"/>
</g>`

// A kid in costume, feet at 0,0, facing right; arms in the costume colour.
const kid = (id: string, arms: string, costume: string): string => `<g id="${id}">
<ellipse cx="0" cy="2" rx="20" ry="3" fill="#0d1226" opacity=".3"/>
<path d="M-6 -36V-2M6 -36V-2" stroke="#2a2438" stroke-width="7" stroke-linecap="round"/>
<path d="M-8 -57L-15 -38M8 -57L16 -40" stroke="${arms}" stroke-width="5" stroke-linecap="round"/>
${costume}
<circle cx="0" cy="-74" r="12" fill="#f0c9a6"/>
<circle cx="4" cy="-76" r="1.6" fill="#3a2212"/>
</g>`

const KIDS = [
  // Superhero: red cape, blue suit, yellow belt, black eye mask.
  kid('k1', '#355c9a', `<path d="M-4 -62L-22 -28L-6 -30Z" fill="#d7263d"/><path d="M-10 -34Q-12 -58 0 -62Q12 -58 10 -34Z" fill="#355c9a"/>
<rect x="-10" y="-40" width="20" height="5" fill="#e3b23c"/><rect x="-11" y="-80" width="22" height="5" rx="2" fill="#1b2138"/>`),
  // Princess: pink dress, gold crown, wand with a star.
  kid('k2', '#f2a7b8', `<path d="M0 -62L-18 -24H18Z" fill="#f2a7b8"/><path d="M-8 -88L-5 -82L0 -90L5 -82L8 -88V-82H-8Z" fill="#e3b23c"/>
<path d="M10 -54L22 -66" stroke="#e6eef5" stroke-width="2"/><circle cx="23" cy="-67" r="4" fill="#fff4c2"/>`),
  // Clown: yellow suit with red dots, cone hat, red nose.
  kid('k3', '#e3b23c', `<path d="M-11 -34Q-13 -58 0 -62Q13 -58 11 -34Z" fill="#e3b23c"/><circle cx="-4" cy="-52" r="2.5" fill="#d7263d"/><circle cx="4" cy="-44" r="2.5" fill="#2e8b57"/>
<path d="M-9 -84L0 -108L9 -84Z" fill="#c45ab3"/><circle cx="0" cy="-108" r="3.5" fill="#e6eef5"/><circle cx="11" cy="-73" r="3" fill="#d7263d"/>`),
  // Witch: purple dress, black hat with a brim.
  kid('k4', '#6a3d8a', `<path d="M0 -62L-16 -28H16Z" fill="#6a3d8a"/><path d="M-18 -84H18" stroke="#1b1b22" stroke-width="4" stroke-linecap="round"/>
<path d="M-9 -84L2 -110L9 -84Z" fill="#1b1b22"/>`),
  // Cowboy: brown vest, hat.
  kid('k5', '#7a4a2a', `<path d="M-10 -34Q-12 -58 0 -62Q12 -58 10 -34Z" fill="#9fd8ef"/><path d="M-10 -34Q-12 -58 -2 -61V-34ZM10 -34Q12 -58 2 -61V-34Z" fill="#7a4a2a"/>
<path d="M-17 -84Q0 -78 17 -84" stroke="#7a4a2a" stroke-width="4" fill="none"/><path d="M-9 -84Q-8 -98 0 -96Q8 -98 9 -84Z" fill="#7a4a2a"/>`),
]

// The walkers: [figure, x, scale, seconds per crossing, goes left].
// x is where each one is at the start and where it rests without motion.
const WALKERS: [string, number, number, number, boolean][] = [
  ['k1', 240, 1.5, 110, false],
  ['k3', 310, 1.4, 110, false],
  ['k2', 1300, 1.55, 130, true],
  ['k4', 1380, 1.45, 130, true],
  ['k5', 760, 1.5, 150, false],
]

// The upper windows at the edges of the facade, softly lit.
const upperWindows = (): string =>
  [170, 300, 1220, 1350]
    .map((x, i) => `<rect x="${x}" y="410" width="70" height="90" rx="6" fill="${i % 3 === 0 ? '#ffd36b' : '#3a2a26'}" opacity="${i % 3 === 0 ? 0.55 : 1}"/>
<path d="M${x + 35} 410V500M${x} 455H${x + 70}" stroke="#4a2c14" stroke-width="4"/>`)
    .join('')

// The Krapfen on one shelf; some are sold as the day goes on.
const shelf = (y: number, left: number, seed: number): string => {
  let out = `<rect x="160" y="${y + 12}" width="1280" height="10" fill="#7a4a2a"/>`

  // Krapfen are drawn at .62 size, about 32 px wide; skip the door and the pane frame.
  for (let x = 184; x <= 1420; x += 38) {
    if ((x + 19 > 1030 && x - 19 < 1200) || Math.abs(x - 560) < 24) {
      continue
    }
    const h = hash(x + seed)
    if (h % 100 >= left * 100) {
      continue
    }
    out += `<use href="#kr" transform="translate(${x + (h % 5) - 2} ${y}) scale(.62)"/>`
  }

  return out
}

// Confetti on the pavement, more as the context fills.
const pavementConfetti = (fill: number): string =>
  Array.from({ length: Math.round(fill * 1.2) }, (_, i) => {
    const h = hash(i * 17 + 3)

    return `<rect x="${h % 1600}" y="${872 + ((h >>> 12) % 24)}" width="5" height="3" fill="${BULBS[(h >>> 4) % BULBS.length]}" transform="rotate(${(h >>> 8) % 90} ${h % 1600} ${872 + ((h >>> 12) % 24)})"/>`
  }).join('')

// Confetti bits for one tile; the tile drifts down over the whole picture.
const confettiTile = (): string =>
  Array.from({ length: 6 }, (_, i) => {
    const h = hash(i * 29 + 7)

    return `<rect x="${h % 240}" y="${(h >>> 10) % 240}" width="5" height="3" fill="${BULBS[i % BULBS.length]}" transform="rotate(${(h >>> 6) % 90} ${h % 240} ${(h >>> 10) % 240})"/>`
  }).join('')

export const backdrop: Backdrop = ({ fill, local }) => {
  const open = isOpen(local)
  const left = krapfenLeft(local)
  const walkers = kidsOut(local)
    ? WALKERS.map(([id, x, scale, secs, goesLeft]) => {
        const flip = goesLeft ? ' scale(-1 1)' : ''
        // All start from x 800; the delay puts each one at its own place.
        const done = (goesLeft ? 900 - (x - 800) : x - 800 + 900) / 1800
        const delay = r1(done * secs)

        return `<g transform="translate(800 894)"><g class="${goesLeft ? 'gl' : 'gr'}" style="--x:${x - 800}px;animation-duration:${secs}s;animation-delay:-${delay}s"><use href="#${id}" transform="scale(${scale})${flip}"/></g></g>`
      }).join('')
    : ''
  const masks = [
    ['m1', 250],
    ['m2', 470],
    ['m3', 700],
    ['m1', 900],
    ['m2', 1300],
  ]
    .map(([id, x], i) => `<g class="sw sw${i % 3}" style="transform-origin:${x}px 640px"><path d="M${x} 640V680" stroke="#8a6a4a" stroke-width="1.5"/><use href="#${id}" transform="translate(${x} 690) scale(.7)"/></g>`)
    .join('')

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1600 900" preserveAspectRatio="xMidYMid slice">
<defs>
<linearGradient id="sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#0d1226"/><stop offset="1" stop-color="#303a58"/></linearGradient>
<linearGradient id="glass" x1="0" y1="0" x2="0" y2="1">${
    open
      ? '<stop offset="0" stop-color="#ffe2a0"/><stop offset=".6" stop-color="#f1c27a"/><stop offset="1" stop-color="#d9964a"/>'
      : '<stop offset="0" stop-color="#4a3a2c"/><stop offset="1" stop-color="#2e241c"/>'
  }</linearGradient>
<radialGradient id="glow"><stop offset="0" stop-color="#ffd36b" stop-opacity=".5"/><stop offset="1" stop-color="#ffd36b" stop-opacity="0"/></radialGradient>
<pattern id="conf" width="240" height="240" patternUnits="userSpaceOnUse"><g opacity=".4">${confettiTile()}</g></pattern>
${KRAPFEN}
${mask('m1', '#e3b23c', '#d7263d')}
${mask('m2', '#c45ab3', '#e3b23c')}
${mask('m3', '#2e8b57', '#9fd8ef')}
${KIDS.join('')}
</defs>
<style>
.tw{animation:tw 7s ease-in-out infinite alternate}
@keyframes tw{to{opacity:.3}}
.sw{animation:sw 6s ease-in-out infinite alternate}
.sw1{animation-duration:7s;animation-delay:-2s}.sw2{animation-duration:8s;animation-delay:-4s}
@keyframes sw{from{transform:rotate(-3deg)}to{transform:rotate(3deg)}}
.gr,.gl{animation:gr 120s linear infinite}
.gl{animation-name:gl}
@keyframes gr{from{transform:translateX(-900px)}to{transform:translateX(900px)}}
@keyframes gl{from{transform:translateX(900px)}to{transform:translateX(-900px)}}
.cf{animation:cf 40s linear infinite}
@keyframes cf{from{transform:translateY(-240px)}to{transform:translateY(0)}}
@media (prefers-reduced-motion: reduce){.tw,.sw,.gr,.gl,.cf{animation:none}.sw{transform:none}.gr,.gl{transform:translateX(var(--x))}}
</style>
<rect width="1600" height="900" fill="url(#sky)"/>
<g fill="#fff4c2">${stars()}</g>
<circle cx="1330" cy="170" r="90" fill="#fff4c2" opacity=".06"/><circle cx="1330" cy="170" r="34" fill="#fff4c2"/>
<path d="M0 360V170H70V130H150V200H180V360ZM1420 360V180H1460V140H1530V190H1600V360Z" fill="#161b2e"/>
<rect x="30" y="220" width="30" height="40" fill="#ffd36b" opacity=".5"/><rect x="1480" y="220" width="30" height="40" fill="#ffd36b" opacity=".5"/>
${bunting(0, 1600, 40, 50, 20, 0)}
<rect x="100" y="370" width="1400" height="500" fill="#5a3820"/>
<rect x="90" y="360" width="1420" height="18" fill="#4a2c14"/>
${upperWindows()}
<rect x="590" y="470" width="420" height="52" rx="6" fill="#3a2212"/>
<text x="800" y="505" text-anchor="middle" font-family="Georgia, serif" font-size="26" letter-spacing="3" fill="${open ? '#e3b23c' : '#9a8050'}">Bäckerei · Krapfen</text>
<path d="M120 536H1480L1500 590H100Z" fill="#a33a3a"/>
<path d="${Array.from({ length: 34 }, (_, i) => `M${140 + i * 40} 536h20v54h-20z`).join('')}" fill="#e8d6a8"/>
<path d="${Array.from({ length: 35 }, (_, i) => `M${100 + i * 40} 590a20 12 0 0 0 40 0`).join('')}Z" fill="#a33a3a"/>
<rect x="150" y="606" width="1300" height="252" fill="#4a2c14"/>
<rect x="160" y="616" width="1280" height="232" fill="url(#glass)"/>
<g${open ? '' : ' opacity=".45"'}>
${bunting(170, 1430, 626, 14, 18, 2)}
${masks}
<text x="330" y="724" text-anchor="middle" font-family="Georgia, serif" font-style="italic" font-size="20" fill="${open ? '#7a4a2a' : '#6a5a48'}">Faschingskrapfen</text>
${shelf(752, left, 11)}
${shelf(828, left, 37)}
</g>
<rect x="555" y="616" width="10" height="232" fill="#4a2c14"/>
<rect x="1030" y="606" width="170" height="252" fill="#4a2c14"/>
<rect x="1046" y="620" width="138" height="238" fill="#3a2212"/>
<rect x="1060" y="634" width="110" height="120" fill="url(#glass)" opacity=".8"/>
<path d="M1095 650L1115 640L1135 650" stroke="#8a6a4a" stroke-width="1.5" fill="none"/>
<rect x="1080" y="650" width="70" height="30" rx="3" fill="#e8d6a8"/>
<text x="1115" y="671" text-anchor="middle" font-family="Georgia, serif" font-size="15" font-weight="bold" fill="${open ? '#2e8b57' : '#a33a3a'}">${open ? 'OFFEN' : 'ZU'}</text>
<circle cx="1166" cy="790" r="6" fill="#e3b23c"/>
<rect x="140" y="850" width="1320" height="16" fill="#3a2212"/>
<rect y="866" width="1600" height="34" fill="#3a4058"/>
<ellipse cx="800" cy="880" rx="700" ry="30" fill="#ffd36b" opacity="${open ? 0.12 : 0.03}"/>
<circle cx="50" cy="560" r="80" fill="url(#glow)"/>
<path d="M50 900V570" stroke="#2a3048" stroke-width="7"/><path d="M38 572h24l-5 -16h-14z" fill="#2a3048"/><circle cx="50" cy="566" r="6" fill="#ffd36b"/>
${pavementConfetti(fill)}
<g>${walkers}</g>
<g class="cf"><rect y="0" width="1600" height="1140" fill="url(#conf)"/></g>
</svg>`
}

// What the desktop backdrop shows, for screen readers.
export const alt =
  'A Krapfen bakery at Fasching: a striped awning, a warm shop window with trays of Krapfen, carnival masks and paper garlands, and kids in costumes walking past'
