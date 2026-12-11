import { hash } from '../cells'
import type { Backdrop } from '../types'

// Pausenhof on the desktop: the school with its bell on the right, a big
// tree on the left, the yard at the bottom with a chalk Himmel-und-Hölle
// field, kids skipping rope, passing a ball and playing tag. The middle
// stays open sky for the chat. At night the yard is empty and a few windows
// glow. More context, more chalk drawings.

const BLUE = '#0065ae'
const GREEN = '#68b022'
const YELLOW = '#dedc00'
const RED = '#c50c1f'
const MAGENTA = '#B5007C'
const GREY = '#4A4A4A'
const SKIN = ['#f2c9a0', '#d9a37a', '#a8714a'] as const
const HAIR = ['#4a2c14', '#2a1a0e', '#c8902e', '#7a3b1a'] as const
const SHIRTS = [BLUE, GREEN, RED, MAGENTA, YELLOW] as const
const CHALK = ['#ffffff', YELLOW, '#f2a6d4', '#9fd0ff', '#b9f28a'] as const

const r1 = (n: number): string => (Math.round(n * 10) / 10).toString()

// A generic kid: head, hair, shirt, legs. `lift` raises the whole kid (a jump).
const kid = (x: number, y: number, seed: number, lift = 0, cls = ''): string => {
  const h = hash(seed)
  const skin = SKIN[h % SKIN.length] as string
  const hair = HAIR[(h >>> 4) % HAIR.length] as string
  const shirt = SHIRTS[(h >>> 8) % SHIRTS.length] as string
  const top = y - 92 - lift

  return `<g${cls === '' ? '' : ` class="${cls}"`}>
<path d="M${x - 8} ${y - 34 - lift}L${x - 12} ${y - lift}M${x + 8} ${y - 34 - lift}L${x + 12} ${y - lift}" stroke="#2f3a4a" stroke-width="8" stroke-linecap="round"/>
<rect x="${x - 17}" y="${top + 30}" width="34" height="34" rx="12" fill="${shirt}"/>
<path d="M${x - 15} ${top + 38}L${x - 28} ${top + 58}M${x + 15} ${top + 38}L${x + 28} ${top + 58}" stroke="${skin}" stroke-width="7" stroke-linecap="round"/>
<circle cx="${x}" cy="${top + 16}" r="16" fill="${skin}"/>
<path d="M${x - 16} ${top + 14}C${x - 16} ${top - 4} ${x + 16} ${top - 4} ${x + 16} ${top + 14}C${x + 8} ${top + 6} ${x - 8} ${top + 6} ${x - 16} ${top + 14}Z" fill="${hair}"/>
</g>`
}

// Clouds: three soft lumps each.
const cloud = (x: number, y: number, s: number): string =>
  `<g transform="translate(${x} ${y}) scale(${s})"><ellipse cx="0" cy="0" rx="70" ry="26"/><ellipse cx="-34" cy="-14" rx="34" ry="24"/><ellipse cx="22" cy="-22" rx="40" ry="30"/></g>`

// The school: wall, red roof, windows, blue door, the bell in a little tower.
const school = (night: boolean): string => {
  const windows = Array.from({ length: 10 }, (_, i) => {
    const col = i % 5
    const row = Math.floor(i / 5)
    const x = 1150 + col * 82
    const y = 470 + row * 110
    const lit = night && hash(i * 7 + 3) % 3 === 0
    const glass = night ? (lit ? '#ffd36b' : '#24324c') : '#bfe0f5'

    if (row === 1 && col === 2) {
      return ''
    }

    return `<rect x="${x}" y="${y}" width="50" height="62" rx="4" fill="${glass}"/><path d="M${x + 25} ${y}V${y + 62}M${x} ${y + 31}H${x + 50}" stroke="#ffffff" stroke-width="4"/>`
  }).join('')

  return `<g>
<rect x="1120" y="420" width="440" height="300" fill="${night ? '#b8ae9a' : '#f1e6cf'}"/>
<path d="M1095 425L1340 300L1585 425Z" fill="${RED}"/>
<rect x="1310" y="230" width="60" height="90" fill="${night ? '#b8ae9a' : '#f1e6cf'}"/>
<path d="M1298 236L1340 196L1382 236Z" fill="${RED}"/>
<g class="bell"><path d="M1326 300C1326 270 1354 270 1354 300L1358 306H1322Z" fill="${YELLOW}"/><circle cx="1340" cy="310" r="5" fill="${YELLOW}"/></g>
${windows}
<rect x="1318" y="600" width="64" height="120" rx="6" fill="${BLUE}"/>
<circle cx="1370" cy="664" r="4" fill="${YELLOW}"/>
<rect x="1286" y="366" width="106" height="28" rx="14" fill="#f1e6cf"/>
<g>${[GREEN, YELLOW, RED, MAGENTA].map((c, i) => `<circle cx="${1300 + i * 26}" cy="380" r="9" fill="${c}"/>`).join('')}</g>
<rect x="1255" y="436" width="170" height="20" rx="4" fill="${GREY}" opacity=".85"/>
</g>`
}

// The tree: trunk and a round, layered crown.
const tree = (night: boolean): string => {
  const leaf = night ? '#3f6b1a' : GREEN
  const dark = night ? '#2c4c12' : '#4f8a1a'

  return `<g>
<path d="M190 730C196 640 186 560 200 470H236C246 560 238 640 248 730Z" fill="#6b4423"/>
<path d="M214 560L160 500M226 520L290 470" stroke="#6b4423" stroke-width="16" stroke-linecap="round"/>
<g class="sway">
<circle cx="140" cy="430" r="110" fill="${dark}"/>
<circle cx="290" cy="420" r="120" fill="${dark}"/>
<circle cx="215" cy="330" r="140" fill="${leaf}"/>
<circle cx="110" cy="360" r="80" fill="${leaf}"/>
<circle cx="320" cy="360" r="90" fill="${leaf}"/>
</g>
</g>`
}

// Himmel und Hölle: eight chalk squares and the arc of Himmel at the top.
const hopscotch = (): string => {
  // Column offset and row of each square, 1 to 8.
  const cells: [number, number][] = [[0, 0], [0, 1], [0, 2], [-0.5, 3], [0.5, 3], [0, 4], [-0.5, 5], [0.5, 5]]
  const ox = 470
  const oy = 870
  const size = 44

  return `<g stroke="#ffffff" stroke-width="4" fill="none" opacity=".9">${cells
    .map(([c, r]) => `<rect x="${r1(ox + c * size - size / 2)}" y="${r1(oy - (r + 1) * size * 0.55)}" width="${size}" height="${r1(size * 0.55)}"/>`)
    .join('')}<path d="M${ox - size} ${r1(oy - 6 * size * 0.55)}Q${ox} ${r1(oy - 8.4 * size * 0.55)} ${ox + size} ${r1(oy - 6 * size * 0.55)}"/></g>`
}

// Chalk doodles on the yard; more as the context fills.
const doodles = (count: number): string =>
  Array.from({ length: count }, (_, i) => {
    const h = hash(i * 37 + 71)
    const x = 80 + (h % 1440)
    const y = 790 + ((h >>> 11) % 90)
    const color = CHALK[(h >>> 20) % CHALK.length] as string
    const kind = (h >>> 5) % 3

    if (kind === 0) {
      return `<circle cx="${x}" cy="${y}" r="${8 + ((h >>> 9) % 10)}" stroke="${color}"/>`
    }
    if (kind === 1) {
      return `<path d="M${x} ${y}l6 -14l6 14l-16 -9h20z" stroke="${color}"/>`
    }

    return `<path d="M${x} ${y}q10 -14 20 0t20 0" stroke="${color}"/>`
  }).join('')

export const backdrop: Backdrop = ({ fill, local }) => {
  const night = local !== null && (local.hour >= 19 || local.hour < 7)
  const top = night ? '#0b1a33' : '#2f7fc0'
  const low = night ? '#1f3a60' : '#a9d2ef'
  const stars = night
    ? Array.from({ length: 90 }, (_, i) => {
        const h = hash(i * 11 + 5)

        return `<circle cx="${h % 1600}" cy="${(h >>> 11) % 380}" r="${r1(0.8 + ((h >>> 21) % 4) * 0.4)}"${i % 4 === 0 ? ' class="tw"' : ''}/>`
      }).join('')
    : ''
  const kids = night
    ? ''
    : [
        // Skipping rope: two turn it, one jumps.
        kid(620, 800, 3),
        kid(820, 800, 8),
        kid(720, 800, 5, 0, 'jump'),
        `<path class="rope" d="M648 742Q720 840 792 742" stroke="${MAGENTA}" stroke-width="5" fill="none"/>`,
        // Passing a ball.
        kid(960, 820, 12),
        kid(1160, 830, 17),
        `<circle class="ball" cx="1060" cy="790" r="14" fill="#ffffff" stroke="${GREY}" stroke-width="3"/>`,
        // Tag, at the front.
        kid(300, 860, 21),
        kid(390, 870, 26),
      ].join('')

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1600 900" preserveAspectRatio="xMidYMid slice">
<defs>
<linearGradient id="sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${top}"/><stop offset=".85" stop-color="${low}"/></linearGradient>
<linearGradient id="yard" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${night ? '#454a52' : '#9aa0a8'}"/><stop offset="1" stop-color="${night ? '#363a40' : '#7b8088'}"/></linearGradient>
</defs>
<style>
.cl{animation:cl 120s linear infinite alternate}
@keyframes cl{to{transform:translateX(120px)}}
.tw{animation:tw 6s ease-in-out infinite alternate}
@keyframes tw{to{opacity:.3}}
.jump{animation:jump 1.2s ease-in-out infinite}
@keyframes jump{50%{transform:translateY(-26px)}}
.rope{animation:rope 1.2s ease-in-out infinite}
@keyframes rope{50%{opacity:.25}}
.ball{animation:ball 3s ease-in-out infinite alternate}
@keyframes ball{0%{transform:translate(-70px,20px)}50%{transform:translate(0,-40px)}100%{transform:translate(70px,20px)}}
.bell{transform-box:fill-box;transform-origin:top;animation:bell 30s ease-in-out infinite}
@keyframes bell{0%,90%,100%{transform:rotate(0)}92%{transform:rotate(14deg)}94%{transform:rotate(-14deg)}96%{transform:rotate(10deg)}98%{transform:rotate(-8deg)}}
.sway{transform-box:fill-box;transform-origin:bottom;animation:sway 9s ease-in-out infinite alternate}
@keyframes sway{to{transform:rotate(1.2deg)}}
@media (prefers-reduced-motion: reduce){.cl,.tw,.jump,.rope,.ball,.bell,.sway{animation:none}}
</style>
<rect width="1600" height="900" fill="url(#sky)"/>
<g fill="#fff4c2">${stars}</g>
${night ? '<circle cx="1000" cy="130" r="38" fill="#fff4c2"/><circle cx="1018" cy="118" r="34" fill="' + top + '"/>' : `<circle cx="980" cy="140" r="54" fill="${YELLOW}"/><circle cx="980" cy="140" r="80" fill="${YELLOW}" opacity=".18"/>`}
<g class="cl" fill="#ffffff" opacity="${night ? 0.08 : 0.85}">${cloud(260, 150, 1)}${cloud(700, 90, 0.7)}${cloud(1300, 170, 0.9)}</g>
<path d="M0 700C400 680 1200 690 1600 700V900H0Z" fill="${night ? '#2c4c12' : '#5b9a2c'}"/>
<path d="M0 720H1600V900H0Z" fill="url(#yard)"/>
${tree(night)}
${school(night)}
<g opacity="${night ? 0.5 : 1}">${hopscotch()}</g>
<g fill="none" stroke-width="4" stroke-linecap="round" opacity="${night ? 0.4 : 0.85}">${doodles(4 + Math.round(fill / 5))}</g>
${night ? `<circle cx="1060" cy="840" r="14" fill="#cfd3d8"/><path d="M640 860q40 -12 80 0t80 0" stroke="${MAGENTA}" stroke-width="5" fill="none" opacity=".7"/>` : ''}
${kids}
</svg>`
}

// What the desktop backdrop shows, for screen readers.
export const alt = 'Pausenhof: Kinder springen Seil, spielen Ball, Fangen und Himmel und Hölle vor der Schule mit Glocke, links ein großer Baum'
