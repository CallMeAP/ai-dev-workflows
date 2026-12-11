import { hash } from '../cells'
import type { Backdrop } from '../types'
import { kidsOut } from './band'

// Windy spring day on the desktop: two children fly kites from a green hill,
// clouds drift by, cherry trees bend in the wind and petals blow across.
// At night the hill is empty under the moon.

const r1 = (n: number): number => Math.round(n * 10) / 10

// The hill on the left: top near x 320, the meadow at y 770.
const HILL_X = 320
const HILL_Y = 600
const GROUND_Y = 770
const hill = (x: number): number => {
  const d = Math.abs(x - HILL_X) / 520

  return d >= 1 ? GROUND_Y : GROUND_Y - ((GROUND_Y - HILL_Y) * (1 + Math.cos(Math.PI * d))) / 2
}

const hillPath = (): string => {
  const points: string[] = []

  for (let x = 0; x <= 1600; x += 25) {
    points.push(`${x},${r1(hill(x))}`)
  }

  return `M${points.join(' L')} L1600,900 L0,900 Z`
}

// Far hills behind, drawn as smooth waves.
const range = (base: number, height: number, a: number, b: number): string => {
  const points: string[] = []

  for (let x = 0; x <= 1600; x += 40) {
    points.push(`${x},${r1(base - height * (Math.sin(x * a) * 0.6 + Math.sin(x * b + 1) * 0.4))}`)
  }

  return `M0,900 L${points.join(' L')} L1600,900 Z`
}

const stars = (): string =>
  Array.from({ length: 60 }, (_, i) => {
    const h = hash(i * 7 + 3)

    return `<circle cx="${h % 1600}" cy="${(h >>> 11) % 420}" r="${1 + ((h >>> 21) % 3) * 0.5}"${i % 4 === 0 ? ' class="tw"' : ''}/>`
  }).join('')

// One soft cloud of overlapping circles, `s` wide-ish.
const cloud = (x: number, y: number, s: number): string =>
  `<g transform="translate(${x},${y}) scale(${s})"><ellipse cx="0" cy="0" rx="70" ry="22"/><circle cx="-28" cy="-14" r="24"/><circle cx="12" cy="-24" r="32"/><circle cx="44" cy="-8" r="20"/></g>`

// A strip of clouds 1600 wide, drawn twice one screen apart so it loops.
const clouds = (seed: number, count: number, y0: number, y1: number, shift: number): string => {
  const one = Array.from({ length: count }, (_, i) => {
    const h = hash(i * 17 + seed)

    // Evenly spaced across the strip, moved by `shift` and a little jitter, so clouds do not stack.
    return cloud(Math.round(((i + 0.5) * 1600) / count) + shift + ((h % 120) - 60), y0 + ((h >>> 11) % (y1 - y0)), r1(0.7 + ((h >>> 20) % 6) * 0.15))
  }).join('')

  return `${one}<g transform="translate(-1600,0)">${one}</g>`
}

// Petals blowing across: a field 1600 wide, drawn twice so it loops.
const petals = (count: number): string => {
  const one = Array.from({ length: count }, (_, i) => {
    const h = hash(i * 13 + 101)
    const x = (h >>> 16) % 1600
    // In the air only, above the hill top (they drift across it), so they do not mix with the fallen ones.
    const zone = h % 10
    const y = zone < 6 ? HILL_Y - 10 - ((h >>> 8) % 220) : 40 + ((h >>> 8) % 330)
    const a = (h >>> 4) % 180

    return `<ellipse cx="${x}" cy="${y}" rx="5" ry="2.6" transform="rotate(${a} ${x} ${y})"/>`
  }).join('')

  return `${one}<g transform="translate(-1600,0)">${one}</g>`
}

// Fallen petals on the meadow: more as the context fills.
const fallen = (count: number): string =>
  Array.from({ length: count }, (_, i) => {
    const h = hash(i * 29 + 7)
    const x = h % 1600
    const y = r1(Math.max(hill(x) + 8, 780) + ((h >>> 11) % 110))

    return `<ellipse cx="${x}" cy="${y}" rx="4" ry="2"/>`
  }).join('')

// Meadow flowers: small dots in three colours, dimmer at night.
const flowers = (day: boolean): string =>
  (day ? ['#e3b23c', '#f4f8fb', '#c45ab3'] : ['#8a7a4a', '#8f99a6', '#7d4f78'])
    .map(
      (color, c) =>
        `<g fill="${color}">${Array.from({ length: 28 }, (_, i) => {
          const h = hash(i * 31 + c * 977 + 5)
          const x = h % 1600

          return `<circle cx="${x}" cy="${r1(hill(x) + 14 + ((h >>> 12) % 110))}" r="${2 + ((h >>> 22) % 2)}"/>`
        }).join('')}</g>`,
    )
    .join('')

// A cherry tree: a trunk curving right and a pink crown. Origin at the foot.
const tree = (x: number, s: number, delay: number, day: boolean): string => {
  // Muted pinks at night, so the crowns do not glow.
  const [pinkA, pinkB, spot] = day ? ['#f2b6c8', '#e9a3bd', '#fbe1ea'] : ['#a77a8e', '#946a7e', '#c9a3b3']
  const crown = [
    [0, -170, 52], [-44, -150, 38], [44, -150, 40], [-20, -205, 36], [26, -200, 34], [60, -180, 26], [-58, -175, 24],
  ]
    .map(([cx, cy, r], i) => `<circle cx="${cx}" cy="${cy}" r="${r}" fill="${i % 2 === 0 ? pinkA : pinkB}"/>`)
    .join('')
  const spots = Array.from({ length: 14 }, (_, i) => {
    const h = hash(i * 11 + x)

    return `<circle cx="${((h % 120) - 60)}" cy="${-140 - ((h >>> 8) % 90)}" r="4" fill="${spot}"/>`
  }).join('')

  return (
    `<g transform="translate(${x},${r1(hill(x) + 6)}) scale(${s})"><g class="bend" style="animation-delay:${delay}s">` +
    '<path d="M-9,0 Q-6,-80 6,-150 L14,-150 Q4,-80 9,0 Z" fill="#7a4a2a"/><path d="M2,-100 Q24,-118 40,-150" stroke="#7a4a2a" stroke-width="6" fill="none"/>' +
    `${crown}${spots}</g></g>`
  )
}

// A child standing, one arm up to hold the kite string. Origin at the feet.
const child = (coat: string, hat: string): string =>
  `<rect x="-7" y="-16" width="5" height="16" rx="2" fill="#2a3048"/><rect x="2" y="-16" width="5" height="16" rx="2" fill="#2a3048"/>` +
  `<rect x="-10" y="-42" width="20" height="28" rx="7" fill="${coat}"/>` +
  '<circle cy="-50" r="9" fill="#f1c9a5"/>' +
  `<path d="M-9,-52 Q0,-64 9,-52 Z" fill="${hat}"/>` +
  `<path d="M6,-36 L18,-54" stroke="${coat}" stroke-width="5" stroke-linecap="round"/>`

// A kite on its string. The whole thing sways around the hand (0,0);
// the kite sits at (dx,dy), a bit smaller as it is far away, and its tail streams downwind.
const kite = (dx: number, dy: number, a: string, b: string, sway: string): string =>
  `<g class="${sway}"><path d="M0,0 Q${r1(dx * 0.55)},${r1(dy * 0.35 + 40)} ${dx},${dy + 8}" fill="none" stroke="#e6eef5" stroke-width="1.5" opacity=".75"/>` +
  `<g transform="translate(${dx},${dy}) rotate(18) scale(.7)">` +
  `<g transform="translate(0,48) rotate(-60)"><g class="tail"><path d="M0,0 q14,22 0,44 q-14,22 0,44" fill="none" stroke="#e6eef5" stroke-width="2"/>` +
  `<path d="M-12,14 L12,30 L12,14 L-12,30 Z M-12,54 L12,70 L12,54 L-12,70 Z" fill="${b}"/></g></g>` +
  `<path d="M0,-34 L26,0 L0,48 Z" fill="${a}"/><path d="M0,-34 L-26,0 L0,48 Z" fill="${b}"/>` +
  '<path d="M0,-34 L0,48 M-26,0 L26,0" stroke="#3a2212" stroke-width="1.5"/></g></g>'

export const backdrop: Backdrop = input => {
  const day = kidsOut(input.local)
  const skyTop = day ? '#2d4b78' : '#0d1226'
  const skyMid = day ? '#5b7fa8' : '#20283f'
  const skyLow = day ? '#a9c3d8' : '#303a58'
  const cloudFill = day ? '#eef3f8' : '#4b5577'
  // The children's feet, and their raised hands (the arm ends at 18,-54 from the feet).
  const footA = HILL_X - 42
  const footB = HILL_X + 38
  const handA = { x: footA + 18, y: r1(hill(footA) - 54) }
  const handB = { x: footB + 18, y: r1(hill(footB) - 54) }

  const kids = day
    ? `<g transform="translate(${footA},${r1(hill(footA))})">${child('#d7263d', '#2e8b57')}</g>` +
      `<g transform="translate(${footB},${r1(hill(footB))})">${child('#3d7fd7', '#e3b23c')}</g>` +
      `<g transform="translate(${handA.x},${handA.y})">${kite(250, -330, '#d7263d', '#e3b23c', 'swayA')}</g>` +
      `<g transform="translate(${handB.x},${handB.y})">${kite(430, -230, '#2e8b57', '#9fd8ef', 'swayB')}</g>`
    : ''

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1600 900" preserveAspectRatio="xMidYMid slice">
<defs><linearGradient id="sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${skyTop}"/><stop offset=".6" stop-color="${skyMid}"/><stop offset="1" stop-color="${skyLow}"/></linearGradient>
<linearGradient id="grass" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${day ? '#5aa65e' : '#2f5e3c'}"/><stop offset="1" stop-color="${day ? '#3a7d47' : '#1f4430'}"/></linearGradient>
<radialGradient id="glow"><stop offset="0" stop-color="#fff4c2" stop-opacity=".55"/><stop offset="1" stop-color="#fff4c2" stop-opacity="0"/></radialGradient></defs>
<style>
.tw{animation:tw 7s ease-in-out infinite alternate}@keyframes tw{to{opacity:.3}}
.far{animation:drift 240s linear infinite}.near{animation:drift 120s linear infinite}@keyframes drift{to{transform:translateX(1600px)}}
.blow{animation:drift 40s linear infinite}.flut{animation:flut 5s ease-in-out infinite alternate}@keyframes flut{to{transform:translateY(-18px)}}
.bend{animation:bend 9s ease-in-out infinite}@keyframes bend{0%,100%{transform:skewX(-2deg)}35%{transform:skewX(-7deg)}50%{transform:skewX(-3deg)}65%{transform:skewX(-6deg)}}
.swayA{animation:swayA 7s ease-in-out infinite alternate}@keyframes swayA{from{transform:rotate(-2deg)}to{transform:rotate(2.5deg)}}
.swayB{animation:swayA 9s ease-in-out -3s infinite alternate}
.tail{animation:tail 4s ease-in-out infinite alternate}@keyframes tail{from{transform:rotate(-10deg)}to{transform:rotate(10deg)}}
@media (prefers-reduced-motion: reduce){.tw,.far,.near,.blow,.flut,.bend,.swayA,.swayB,.tail{animation:none}}
</style>
<rect width="1600" height="900" fill="url(#sky)"/>
${day ? '' : `<g fill="#fff4c2">${stars()}</g>`}
${
  day
    ? '<circle cx="1420" cy="140" r="130" fill="url(#glow)"/><circle cx="1420" cy="140" r="46" fill="#fff4c2"/>'
    : '<mask id="moon"><rect width="1600" height="900" fill="#fff"/><circle cx="1440" cy="128" r="44" fill="#000"/></mask><circle cx="1420" cy="140" r="46" fill="#fff4c2" opacity=".9" mask="url(#moon)"/>'
}
<g fill="${cloudFill}" opacity="${day ? 0.55 : 0.5}"><g class="far">${clouds(3, 4, 60, 200, 0)}</g></g>
<g fill="${cloudFill}" opacity="${day ? 0.85 : 0.6}"><g class="near">${clouds(9, 4, 120, 300, 200)}</g></g>
<path d="${range(660, 60, 0.004, 0.011)}" fill="${day ? '#4f7f6a' : '#24383a'}"/>
<path d="${range(720, 40, 0.006, 0.017)}" fill="${day ? '#468a5a' : '#2a4a3c'}"/>
<path d="${hillPath()}" fill="url(#grass)"/>
<g>${flowers(day)}</g>
<g fill="#f7c6d9" opacity=".9">${fallen(20 + Math.round(input.fill * 1.6))}</g>
${tree(1230, 1.15, 0, day)}${tree(1420, 1.35, -2, day)}${tree(1560, 1, -5, day)}
${kids}
<g fill="#f7c6d9" opacity=".85"><g class="flut"><g class="blow">${petals(70)}</g></g></g>
</svg>`
}

// What the desktop backdrop shows, for screen readers.
export const alt =
  'Windy spring day: two children fly kites from a green hill, clouds drift by, cherry trees bend in the wind and pink petals blow across'
