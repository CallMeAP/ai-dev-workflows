import { hash } from '../cells'
import type { Backdrop } from '../types'
import { flameScale } from './band'

// Osterfeuer on the desktop: a big bonfire low on the right of a dark field,
// sparks rising, people round it as dark shapes in its light, a nearly full
// moon, stars, far hills with a small church. The middle stays dark for the
// chat. The fuller the context, the lower the flames.

const FIRE = ['#ff5a1f', '#ff8c1a', '#ffb347', '#ffe08a'] as const
const FX = 1170
const FY = 800

const r1 = (n: number): string => (Math.round(n * 10) / 10).toString()

// Stars in the upper sky; every fourth one twinkles.
const stars = (): string =>
  Array.from({ length: 130 }, (_, i) => {
    const h = hash(i * 7 + 303)
    const x = h % 1600
    const y = ((h >>> 11) % 540) + 10
    const r = 0.7 + ((h >>> 21) % 4) * 0.4
    const cls = i % 4 === 0 ? ` class="tw t${i % 3}"` : ''

    return `<circle cx="${x}" cy="${y}" r="${r1(r)}"${cls}/>`
  }).join('')

// One flame layer: rounded tongues of hashed height, tallest in the middle.
const flame = (seed: number, w: number, tall: number): string => {
  const n = 6
  const step = (2 * w) / n
  const parts = [`M${-w} 0`]
  let x = -w
  let y = 0

  for (let i = 0; i < n; i += 1) {
    const mid = x + step / 2
    const edge = 1 - Math.abs(mid / w)
    const h = tall * (0.3 + edge * 0.7) * (0.75 + (hash(seed + i * 11) % 25) / 100)
    const next = i === n - 1 ? 0 : -h * (0.3 + edge * 0.25)
    parts.push(
      `C${r1(x - step * 0.1)} ${r1(y - h * 0.35)} ${r1(mid - step * 0.2)} ${r1(-h * 0.7)} ${r1(mid + step * 0.05)} ${r1(-h)}`,
      `C${r1(mid + step * 0.15)} ${r1(-h * 0.7)} ${r1(x + step * 1.1)} ${r1(next * 0.5 - h * 0.25)} ${r1(x + step)} ${r1(next)}`,
    )
    x += step
    y = next
  }

  return `${parts.join('')}Z`
}

// The wood pile: a cone of sticks, drawn round the fire's foot at 0,0.
const sticks = (count: number, spread: number, tall: number): string =>
  Array.from({ length: count }, (_, i) => {
    const h = hash(i * 31 + 77)
    const foot = -spread + ((2 * spread * i) / (count - 1)) + ((h % 20) - 10)
    const top = ((h >>> 8) % 60) - 30

    return `M${r1(foot)} 4L${top} ${-tall - ((h >>> 16) % 40)}`
  }).join('')

// Smoke puffs drifting up from the fire, at uneven times and places.
const smoke = (): string =>
  Array.from({ length: 8 }, (_, i) => {
    const h = hash(i * 19 + 41)

    return `<circle class="sm" style="animation-delay:-${r1((i * 2.75 + (h % 20) / 10) % 22)}s" cx="${FX - 20 + (h >>> 6) % 50}" cy="${FY - 290 - (h >>> 12) % 30}" r="${20 + (h >>> 18) % 12}"/>`
  }).join('')

// Sparks over the fire, spread in height so the resting look has them too.
const sparks = (): string =>
  Array.from({ length: 34 }, (_, i) => {
    const h = hash(i * 17 + 9)
    const x = FX + ((h % 220) - 110)
    const y = FY - 200 - ((h >>> 8) % 260)
    const r = 1.4 + ((h >>> 16) % 3) * 0.6
    const color = FIRE[(h >>> 20) % 3] ?? FIRE[1]

    return `<circle class="sp s${i % 4}" style="animation-delay:-${(h >>> 4) % 9}s" cx="${x}" cy="${y}" r="${r1(r)}" fill="${color}"/>`
  }).join('')

// People: x, foot y, scale, child-sized or waving.
const PEOPLE: [number, number, number, string][] = [
  [905, 812, 0.85, 'p'], [945, 818, 0.56, 'p'], [980, 806, 0.82, 'w'], [1365, 806, 0.85, 'p'], [1400, 815, 0.55, 'p'],
  [1432, 810, 0.86, 'p'], [1478, 818, 0.8, 'w'], [860, 822, 0.9, 'p'],
  // Nearer, in front of the fire: larger.
  [1010, 858, 1.15, 'p'], [1330, 862, 1.2, 'p'], [1048, 866, 0.75, 'p'],
]

export const backdrop: Backdrop = ({ fill }) => {
  const scale = Math.round(flameScale(fill) * 100) / 100
  // Each person seen twice: a warm copy moved towards the fire, then the dark shape.
  const people = (lit: boolean): string =>
    PEOPLE.map(([x, y, s, id]) => {
      const shift = lit ? (x > FX ? -3 : 3) : 0

      return `<use href="#${id}" transform="translate(${x + shift} ${lit ? y - 2 : y}) scale(${x > FX ? -s : s} ${s})"/>`
    }).join('')

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1600 900" preserveAspectRatio="xMidYMid slice">
<defs>
<linearGradient id="sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#0b1024"/><stop offset=".5" stop-color="#1b2138"/><stop offset=".78" stop-color="#2c3653"/></linearGradient>
<linearGradient id="field" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#1c2619"/><stop offset="1" stop-color="#121a10"/></linearGradient>
<radialGradient id="glow"><stop offset="0" stop-color="#ff9a3a" stop-opacity=".55"/><stop offset=".45" stop-color="#ff7a2a" stop-opacity=".18"/><stop offset="1" stop-color="#ff7a2a" stop-opacity="0"/></radialGradient>
<radialGradient id="halo"><stop offset="0" stop-color="#fff4c2" stop-opacity=".2"/><stop offset="1" stop-color="#fff4c2" stop-opacity="0"/></radialGradient>
<filter id="soft" x="-1" y="-1" width="3" height="3"><feGaussianBlur stdDeviation="18"/></filter>
<symbol id="p" overflow="visible"><circle cx="0" cy="-112" r="11"/><path d="M-17 -96Q0 -104 17 -96L21 -40L14 0H-14L-21 -40Z"/></symbol>
<symbol id="w" overflow="visible"><circle cx="0" cy="-112" r="11"/><path d="M-17 -96Q0 -104 17 -96L21 -40L14 0H-14L-21 -40Z"/><path d="M12 -94L32 -130L42 -124L24 -86Z"/><circle cx="38" cy="-131" r="6"/></symbol>
</defs>
<style>
.tw{animation:tw 7s ease-in-out infinite alternate}.t1{animation-delay:-2.5s}.t2{animation-delay:-5s}
@keyframes tw{to{opacity:.3}}
.fl{transform-box:fill-box;transform-origin:50% 100%;animation:fl 4s ease-in-out infinite alternate}
.f1{animation-duration:5s;animation-delay:-1.5s}.f2{animation-duration:4.5s;animation-delay:-3s}
@keyframes fl{0%{transform:scale(1,1)}50%{transform:scale(1.04,.92)}100%{transform:scale(.97,1.07)}}
.gl{animation:gl 6s ease-in-out infinite alternate}
@keyframes gl{to{opacity:.75}}
.sp{opacity:.8;animation:sp 8s linear infinite}.s1{animation-duration:10s}.s2{animation-duration:12s}.s3{animation-duration:9s}
@keyframes sp{0%{transform:translate(0,120px);opacity:0}15%{opacity:.95}100%{transform:translate(70px,-200px);opacity:0}}
.sm{transform-box:fill-box;transform-origin:center;animation:sm 22s linear infinite;opacity:0}
@keyframes sm{0%{transform:translate(0,0) scale(.6);opacity:0}15%{opacity:.12}100%{transform:translate(160px,-380px) scale(2.8);opacity:0}}
@media (prefers-reduced-motion: reduce){.tw,.fl,.gl,.sp{animation:none}.sm{display:none}}
</style>
<rect width="1600" height="900" fill="url(#sky)"/>
<g fill="#fff4c2">${stars()}</g>
<circle cx="230" cy="140" r="130" fill="url(#halo)"/>
<circle cx="230" cy="140" r="42" fill="#fff4c2"/>
<circle cx="214" cy="130" r="8" fill="#e8dca8" opacity=".5"/><circle cx="244" cy="156" r="6" fill="#e8dca8" opacity=".45"/>
<path d="M0 700C200 640 380 650 560 680S900 640 1100 668S1450 630 1600 660V900H0Z" fill="#1a2133"/>
<g fill="#151b26"><rect x="296" y="610" width="22" height="60"/><path d="M290 612L307 572L324 612Z"/><rect x="318" y="636" width="70" height="34"/><path d="M314 638L353 616L392 638Z"/><path d="M306 552V572M300 560H312" stroke="#151b26" stroke-width="3"/></g>
<rect x="302" y="628" width="8" height="12" fill="#ffd36b" opacity=".7"/>
<path d="M0 712${Array.from({ length: 41 }, (_, i) => `L${i * 40} ${700 - (hash(i * 3 + 1) % 26)}`).join('')}L1600 712V900H0Z" fill="#121822"/>
<path d="M0 730C300 718 600 736 900 726S1400 716 1600 728V900H0Z" fill="url(#field)"/>
<ellipse class="gl" cx="${FX}" cy="${FY - 60}" rx="560" ry="330" fill="url(#glow)"/>
<ellipse cx="${FX}" cy="${FY + 20}" rx="380" ry="90" fill="url(#glow)"/>
<g fill="#c7a088" filter="url(#soft)">${smoke()}</g>
<g transform="translate(${FX} ${FY}) scale(1 ${scale})">
<path d="M-170 6L0 -250L170 6Z" fill="#2a160c"/>
<g stroke="#4a2c14" stroke-width="6" stroke-linecap="round"><path d="${sticks(16, 160, 220)}"/></g>
<path class="fl" d="${flame(1, 175, 470)}" fill="${FIRE[0]}" opacity=".85"/>
<path class="fl f1" d="${flame(2, 140, 380)}" fill="${FIRE[1]}" opacity=".95"/>
<path class="fl f2" d="${flame(3, 100, 270)}" fill="${FIRE[2]}"/>
<path class="fl f1" d="${flame(4, 55, 150)}" fill="${FIRE[3]}"/>
<g stroke="#2a160c" stroke-width="5" stroke-linecap="round" opacity=".55"><path d="${sticks(9, 110, 100)}"/></g>
</g>
<g fill="#ff8c1a" opacity=".85">${Array.from({ length: 14 }, (_, i) => `<circle cx="${FX - 110 + i * 17}" cy="${FY + 6 + (hash(i + 70) % 10)}" r="${2 + (hash(i + 90) % 3)}"/>`).join('')}</g>
<g>${sparks()}</g>
<g fill="#ff8c1a" opacity=".35">${people(true)}</g>
<g fill="#0e0a09">${people(false)}</g>
</svg>`
}

// What the desktop backdrop shows, for screen readers.
export const alt =
  'An Easter bonfire on a dark field at night: tall flames and rising sparks, people standing round it in its warm light, a nearly full moon, stars and far hills with a small church'
