import { hash } from '../cells'
import type { Backdrop } from '../types'

// Turnsaal on the desktop: a bright gym hall. High windows under the roof,
// the Sprossenwand on the left with a kid climbing, a climbing rope, the
// basket on the right, a long bench and blue mats on the wooden floor, and
// balls in the brand colours bouncing. The middle of the back wall stays
// plain for the chat. At night the windows are dark and the lamps glow.
// More context, more balls.

const BLUE = '#0065ae'
const GREEN = '#68b022'
const YELLOW = '#dedc00'
const RED = '#c50c1f'
const MAGENTA = '#B5007C'
const GREY = '#4A4A4A'
const BRAND = [GREEN, YELLOW, RED, MAGENTA, BLUE] as const
const SKIN = ['#f2c9a0', '#d9a37a', '#a8714a'] as const
const HAIR = ['#4a2c14', '#2a1a0e', '#c8902e', '#7a3b1a'] as const

const r1 = (n: number): string => (Math.round(n * 10) / 10).toString()

// A generic kid standing at (x, y): legs, shirt, arms, head, hair.
const kid = (x: number, y: number, seed: number, armsUp = false): string => {
  const h = hash(seed)
  const skin = SKIN[h % SKIN.length] as string
  const hair = HAIR[(h >>> 4) % HAIR.length] as string
  const shirt = BRAND[(h >>> 8) % BRAND.length] as string
  const top = y - 92
  const arms = armsUp
    ? `M${x - 14} ${top + 36}L${x - 24} ${top + 6}M${x + 14} ${top + 36}L${x + 24} ${top + 6}`
    : `M${x - 15} ${top + 38}L${x - 26} ${top + 60}M${x + 15} ${top + 38}L${x + 26} ${top + 60}`

  return `<g>
<path d="M${x - 8} ${y - 34}L${x - 11} ${y}M${x + 8} ${y - 34}L${x + 11} ${y}" stroke="#2f3a4a" stroke-width="8" stroke-linecap="round"/>
<rect x="${x - 17}" y="${top + 30}" width="34" height="34" rx="12" fill="${shirt}"/>
<path d="${arms}" stroke="${skin}" stroke-width="7" stroke-linecap="round"/>
<circle cx="${x}" cy="${top + 16}" r="16" fill="${skin}"/>
<path d="M${x - 16} ${top + 14}C${x - 16} ${top - 4} ${x + 16} ${top - 4} ${x + 16} ${top + 14}C${x + 8} ${top + 6} ${x - 8} ${top + 6} ${x - 16} ${top + 14}Z" fill="${hair}"/>
</g>`
}

// The Sprossenwand: posts and many rungs.
const wallBars = (): string => {
  const posts = [40, 120, 200, 280].map(x => `<rect x="${x}" y="230" width="14" height="510" rx="4"/>`).join('')
  const rungs = Array.from({ length: 16 }, (_, i) => `<rect x="40" y="${250 + i * 30}" width="254" height="7" rx="3"/>`).join('')

  return `<g fill="#b07a3c">${posts}</g><g fill="#c8955a">${rungs}</g>`
}

// High windows under the roof, with stars at night.
const windows = (night: boolean): string =>
  Array.from({ length: 7 }, (_, i) => {
    const x = 60 + i * 220
    const glass = night ? '#16233d' : '#a8d4f0'
    const stars = night
      ? Array.from({ length: 4 }, (_, k) => {
          const h = hash(i * 17 + k * 5)

          return `<circle cx="${x + 10 + (h % 140)}" cy="${70 + ((h >>> 9) % 70)}" r="1.6" fill="#fff4c2"/>`
        }).join('')
      : `<ellipse cx="${x + 40 + (hash(i) % 60)}" cy="${100 + (hash(i + 3) % 30)}" rx="30" ry="9" fill="#ffffff" opacity=".7"/>`

    return `<rect x="${x}" y="60" width="160" height="90" fill="${glass}"/>${stars}<path d="M${x + 80} 60V150M${x} 105H${x + 160}" stroke="#6f7883" stroke-width="6"/><rect x="${x}" y="60" width="160" height="90" fill="none" stroke="#6f7883" stroke-width="6"/>`
  }).join('')

// Lamps between the windows; brighter at night.
const lamps = (night: boolean): string =>
  Array.from({ length: 6 }, (_, i) => {
    const x = 250 + i * 220

    return `<rect x="${x - 26}" y="168" width="52" height="12" rx="6" fill="#d8dde2"/><ellipse cx="${x}" cy="186" rx="${night ? 90 : 50}" ry="${night ? 30 : 14}" fill="#fff2a8" opacity="${night ? 0.35 : 0.2}"/>`
  }).join('')

// Bouncing balls on the floor; more as the context fills.
const balls = (count: number): string =>
  Array.from({ length: count }, (_, i) => {
    const h = hash(i * 29 + 3)
    const x = 380 + (h % 860)
    const y = 820 + ((h >>> 10) % 50)
    const r = 13 + ((h >>> 20) % 8)
    const color = BRAND[i % BRAND.length] as string

    return `<g class="b b${i % 3}"><circle cx="${x}" cy="${y - r}" r="${r}" fill="${color}"/><path d="M${x - r * 0.6} ${r1(y - r * 1.4)}q${r * 0.6} ${r * 0.3} ${r * 1.2} 0" stroke="#ffffff" stroke-width="2" fill="none" opacity=".6"/></g>`
  }).join('')

export const backdrop: Backdrop = ({ fill, local }) => {
  const night = local !== null && (local.hour >= 19 || local.hour < 7)

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1600 900" preserveAspectRatio="xMidYMid slice">
<defs>
<linearGradient id="wall" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${night ? '#d9d1c0' : '#f3eee2'}"/><stop offset="1" stop-color="${night ? '#cbc2b0' : '#e6dfcf'}"/></linearGradient>
<linearGradient id="floor" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#d9ad70"/><stop offset="1" stop-color="#bf8f52"/></linearGradient>
</defs>
<style>
.b{animation:b 1.6s cubic-bezier(.5,0,.5,1) infinite alternate}.b1{animation-duration:1.2s}.b2{animation-duration:2s;animation-delay:-.7s}
@keyframes b{to{transform:translateY(-120px)}}
.climb{animation:climb 14s ease-in-out infinite alternate}
@keyframes climb{to{transform:translateY(-200px)}}
.up{animation:up 10s ease-in-out infinite alternate}
@keyframes up{to{transform:translateY(-260px)}}
.sh{animation:sh 4s ease-in infinite}
@keyframes sh{0%{transform:translate(0,0)}45%{transform:translate(150px,-410px)}60%{transform:translate(170px,-375px)}100%{transform:translate(170px,90px)}}
@media (prefers-reduced-motion: reduce){.b,.climb,.up,.sh{animation:none}}
</style>
<rect width="1600" height="900" fill="url(#wall)"/>
<rect width="1600" height="190" fill="#8e98a3"/>
<g stroke="#6f7883" stroke-width="8" fill="none">${Array.from({ length: 9 }, (_, i) => `<path d="M${i * 200} 0L${i * 200 + 100} 40L${i * 200 + 200} 0"/>`).join('')}</g>
${windows(night)}
${lamps(night)}
<g>${Array.from({ length: 40 }, (_, i) => `<path d="M${i * 40} 200l20 30l20 -30z" fill="${BRAND[i % BRAND.length]}"/>`).join('')}</g>
<rect y="640" width="1600" height="110" fill="${BLUE}"/>
<g stroke="#0b5a96" stroke-width="4">${Array.from({ length: 16 }, (_, i) => `<path d="M${i * 100 + 50} 640V750"/>`).join('')}</g>
${wallBars()}
<g class="climb">${kid(160, 700, 41, true)}</g>
<path d="M470 190V720" stroke="#8b5a2b" stroke-width="10"/>
<circle cx="470" cy="190" r="10" fill="#6f7883"/>
<g class="up">${kid(470, 760, 47, true)}</g>
<rect x="1480" y="360" width="16" height="400" fill="#9aa3ad"/>
<rect x="1400" y="300" width="130" height="90" rx="6" fill="#ffffff" stroke="${GREY}" stroke-width="4"/>
<rect x="1440" y="330" width="50" height="40" fill="none" stroke="${RED}" stroke-width="4"/>
<ellipse cx="1420" cy="392" rx="40" ry="8" fill="none" stroke="${RED}" stroke-width="6"/>
<path d="M1382 392L1392 440H1448L1458 392M1400 392L1410 440M1440 392L1430 440" stroke="#ffffff" stroke-width="3" fill="none"/>
<path d="M0 750H1600V900H0Z" fill="url(#floor)"/>
<g stroke="#bf8f52" stroke-width="2" opacity=".6">${Array.from({ length: 6 }, (_, i) => `<path d="M0 ${770 + i * 22}H1600"/>`).join('')}</g>
<path d="M0 800H1600" stroke="${RED}" stroke-width="5" opacity=".75"/>
<path d="M0 860H1600" stroke="${BLUE}" stroke-width="5" opacity=".75"/>
<path d="M800 750V900" stroke="${GREEN}" stroke-width="5" opacity=".75"/>
<rect x="560" y="820" width="300" height="40" rx="6" fill="#2f5f9e"/>
<path d="M635 820V860M710 820V860M785 820V860" stroke="#244c80" stroke-width="4"/>
<rect x="940" y="774" width="300" height="16" rx="4" fill="#c8955a"/>
<path d="M970 790V818M1210 790V818" stroke="#b07a3c" stroke-width="10"/>
${kid(1090, 774, 53, true)}
${kid(1250, 880, 59, true)}
<g class="sh"><circle cx="1250" cy="770" r="18" fill="#e07a1f"/><path d="M1232 770H1268M1250 752V788" stroke="#7a3b1a" stroke-width="2"/></g>
${kid(700, 820, 61, true)}
${balls(2 + Math.round(fill / 15))}
</svg>`
}

// What the desktop backdrop shows, for screen readers.
export const alt = 'Turnsaal: Kinder klettern an der Sprossenwand und am Seil, balancieren auf der Langbank, turnen auf blauen Matten und werfen Körbe; bunte Bälle springen'
