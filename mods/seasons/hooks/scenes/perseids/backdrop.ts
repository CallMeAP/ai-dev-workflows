import { hash } from '../cells'
import type { Backdrop } from '../types'
import { timeOf } from './band'

// Perseids night on the desktop: the milky way, shooting stars that fly away
// from Perseus in the upper right, rolling hills with a farm light, and two
// people on a blanket in the meadow. By day the same meadow under a blue sky.

const r1 = (n: number): number => Math.round(n * 10) / 10

const SKY = {
  night: ['#0b1024', '#1b2138', '#303a58'],
  dusk: ['#1f2442', '#5a3d5c', '#c27a6e'],
  day: ['#2e5d8f', '#4f81b0', '#9cc0da'],
}
const HILL_FAR = { night: '#141c26', dusk: '#2a2436', day: '#4d7a5e' }
const HILL_NEAR = { night: '#0f1712', dusk: '#1b2420', day: '#3a6a3f' }
const MEADOW = { night: '#16241b', dusk: '#1d2c22', day: '#2f5a33' }
const BLADE = { night: '#2b4532', dusk: '#34503a', day: '#4f8a4a' }

// Where the meteors seem to come from (Perseus).
const RADIANT = { x: 1480, y: 60 }
// Meteor starts kept to the edges and the top, away from the chat.
const SPOTS = [
  [1180, 150], [260, 120], [1300, 330], [120, 300], [700, 70], [1450, 420], [420, 230], [980, 110],
] as const

// The height of a hill line at x.
const hillY = (x: number, base: number, amp: number, seed: number): number =>
  base - amp * (Math.sin(x / 210 + seed) * 0.6 + Math.sin(x / 90 + seed * 2) * 0.25)

// A hill line from y around `base`, as a closed path down to the bottom.
const hills = (base: number, amp: number, seed: number): string => {
  let d = `M0 900 L0 ${r1(base)}`
  for (let x = 0; x <= 1600; x += 40) {
    d += ` L${x} ${r1(hillY(x, base, amp, seed))}`
  }

  return `${d} L1600 900 Z`
}

export const backdrop: Backdrop = ({ fill, local }) => {
  const time = timeOf(local)
  const [top, middle, bottom] = SKY[time]
  const night = time === 'night'

  // Stars, more of them high up.
  const stars = time === 'day' ? '' : Array.from({ length: night ? 170 : 60 }, (_, i) => {
    const h = hash(i + 31)
    const x = h % 1600
    const y = Math.floor(((h >>> 11) % 1000) ** 2 / 1000 * (night ? 0.68 : 0.4))
    const r = 0.6 + ((h >>> 21) % 4) * 0.35

    return `<circle cx="${x}" cy="${y}" r="${r1(r)}"${i % 4 === 0 ? ' class="tw"' : ''}/>`
  }).join('')

  // The milky way: a soft band of light and dust, leaning across the upper right.
  // The dark rift is a soft gradient, not a blur: a blur on so thin a shape shows hard stripes.
  const dust = night ? Array.from({ length: 150 }, (_, i) => {
    const h = hash(i + 4001)
    const along = (h % 1700) - 850
    // Three hashes summed: most dust near the middle of the band.
    const across = (((h >>> 10) % 60) + ((hash(i + 77) % 60)) + ((hash(i + 99) % 60)) - 90) * 1.1

    return `<circle cx="${r1(along)}" cy="${r1(across)}" r="${r1(0.5 + ((h >>> 20) % 3) * 0.3)}"/>`
  }).join('') : ''
  const milky = night
    ? `<g transform="translate(1100 120) rotate(-20)"><ellipse rx="900" ry="95" fill="url(#mw)" filter="url(#blur)"/><ellipse rx="700" ry="42" fill="url(#rift)"/><g fill="#c9cfe6" opacity=".7">${dust}</g></g>`
    : ''

  // Shooting stars: more when the context is fuller; at dusk just two.
  const count = night ? 3 + Math.round(Math.min(Math.max(fill, 0), 100) / 20) : time === 'dusk' ? 2 : 0
  const meteors = SPOTS.slice(0, count).map(([x, y], i) => {
    const angle = (Math.atan2(y - RADIANT.y, x - RADIANT.x) * 180) / Math.PI
    const h = hash(i + 61)
    const period = 13 + (h % 9)
    const delay = (h >>> 8) % period

    return `<g transform="translate(${x} ${y}) rotate(${r1(angle)})"><g class="m${i < 2 ? ' r' : ''}" style="animation-duration:${period}s;animation-delay:-${delay}s"><line x2="-190" stroke="url(#mt)" stroke-width="2.5"/><circle r="2.2" fill="#fff4c2"/></g></g>`
  }).join('')

  // Grass blades along the front.
  const grass = Array.from({ length: 110 }, (_, i) => {
    const h = hash(i + 7001)
    const x = r1(i * 14.6 + (h % 10))
    const y = 900 - ((h >>> 5) % 30)
    const tall = 18 + ((h >>> 10) % 26)
    const lean = ((h >>> 16) % 15) - 7

    return `M${x} ${y} q${r1(lean / 2)} ${-tall / 2} ${lean} ${-tall}`
  }).join(' ')

  // The blanket with two people lying head to head, and the basket.
  const people = `<g transform="translate(250 838)">
<clipPath id="bk"><path d="M-10 18 L250 18 L232 -4 L8 -4 Z"/></clipPath><path d="M-10 18 L250 18 L232 -4 L8 -4 Z" fill="#7a2f36"/><path d="M40 18 L60 -4 M100 18 L110 -4 M160 18 L160 -4 M210 18 L205 -4" stroke="#8a3a40" stroke-width="10" clip-path="url(#bk)"/>
<rect x="14" y="-4" width="52" height="9" rx="4" fill="#3a4a7a"/><rect x="62" y="-8" width="48" height="14" rx="6" fill="#4f8fa8"/><circle cx="117" cy="-4" r="9" fill="#c89a74"/>
<circle cx="135" cy="-4" r="9" fill="#c89a74"/><rect x="142" y="-8" width="48" height="14" rx="6" fill="#b08a34"/><rect x="186" y="-4" width="52" height="9" rx="4" fill="#3a4a7a"/>
<path d="M100 -6 l-14 -20 M150 -6 l12 -22" stroke="#c89a74" stroke-width="4" stroke-linecap="round"/>
<path d="M270 12 h44 l-5 -22 h-34 Z" fill="#8b5a2b"/><path d="M276 -10 q16 -22 32 0" stroke="#5a3a1f" stroke-width="3" fill="none"/></g>`

  // Crickets: a few notes fading in and out in the grass at night.
  const crickets = time === 'day' ? '' : [[120, 860], [640, 872], [1240, 850], [1500, 878]]
    .map(([x, y], i) => `<text x="${x}" y="${y}" class="c" style="animation-delay:-${i * 2}s">♪</text>`).join('')

  // The farmhouse at night: drawn before the far hill, which covers its foot.
  const foot = r1(Math.max(...[1318, 1331, 1344].map(x => hillY(x, 700, 60, 1))) + 6)
  const farm = `<g fill="#0e151d"><rect x="1318" y="${r1(foot - 22)}" width="26" height="22"/><path d="M1314 ${r1(foot - 20)} l17 -12 l17 12 Z"/></g><rect x="1324" y="${r1(foot - 17)}" width="6" height="6" fill="#ffd36b"/>`

  const sun = time === 'day'
    ? `<circle cx="1360" cy="150" r="60" fill="#ffd36b" opacity=".9"/><circle cx="1360" cy="150" r="110" fill="#fff4c2" opacity=".15"/>
<g fill="#e6eef5" opacity=".75"><g class="cl"><ellipse cx="220" cy="140" rx="110" ry="26"/><ellipse cx="270" cy="120" rx="60" ry="30"/></g><g class="cl" style="animation-delay:-30s"><ellipse cx="1080" cy="230" rx="90" ry="20"/><ellipse cx="1110" cy="214" rx="46" ry="24"/></g></g>`
    : ''

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1600 900" preserveAspectRatio="xMidYMid slice">
<defs><linearGradient id="sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${top}"/><stop offset=".6" stop-color="${middle}"/><stop offset="1" stop-color="${bottom}"/></linearGradient>
<radialGradient id="mw"><stop offset="0" stop-color="#9aa3c8" stop-opacity=".32"/><stop offset=".6" stop-color="#6c7499" stop-opacity=".14"/><stop offset="1" stop-color="#6c7499" stop-opacity="0"/></radialGradient>
<radialGradient id="rift"><stop offset="0" stop-color="#0b1024" stop-opacity=".4"/><stop offset=".45" stop-color="#0b1024" stop-opacity=".25"/><stop offset="1" stop-color="#0b1024" stop-opacity="0"/></radialGradient>
<linearGradient id="mt" gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="-190" y2="0"><stop offset="0" stop-color="#fff4c2"/><stop offset="1" stop-color="#9ea6c8" stop-opacity="0"/></linearGradient>
<filter id="blur" x="-20%" y="-50%" width="140%" height="200%"><feGaussianBlur stdDeviation="18"/></filter></defs>
<style>.tw{animation:tw 7s ease-in-out infinite alternate}@keyframes tw{to{opacity:.35}}
.m{opacity:0;animation:m 15s linear infinite}@keyframes m{0%{opacity:0;transform:translateX(0)}2%{opacity:1}7%{opacity:0;transform:translateX(260px)}100%{opacity:0;transform:translateX(260px)}}
.c{fill:#9fbf8a;font-size:18px;opacity:.15;animation:c 6s ease-in-out infinite alternate}@keyframes c{to{opacity:.5}}
.cl{animation:cl 60s ease-in-out infinite alternate}@keyframes cl{to{transform:translateX(80px)}}
@media (prefers-reduced-motion: reduce){.tw,.m,.c,.cl{animation:none}.m.r{opacity:.6}.c{opacity:.3}}</style>
<rect width="1600" height="900" fill="url(#sky)"/>
${milky}<g fill="#fff4c2">${stars}</g>${sun}${meteors}
${time === 'day' ? '' : farm}
<path d="${hills(700, 60, 1)}" fill="${HILL_FAR[time]}"/>
<path d="${hills(790, 30, 4)}" fill="${HILL_NEAR[time]}"/>
<rect y="820" width="1600" height="80" fill="${MEADOW[time]}"/>
<path d="${grass}" stroke="${BLADE[time]}" stroke-width="2" fill="none" stroke-linecap="round"/>
${people}${crickets}
</svg>`
}

export const alt = 'Two people lie on a blanket in a summer meadow and watch shooting stars cross the milky way'
