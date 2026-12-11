import { hash } from '../cells'
import type { Backdrop } from '../types'
import { dancing } from './band'

// 1 May on the desktop: a tall blue and white Maibaum on the village square,
// with a spruce top, a wreath, guild signs and ribbons down to the dancers.
// A brass band plays on the left, the inn is on the right. At night the
// dance is over: two lads guard the pole by a fire, the windows glow.

const r1 = (n: number): number => Math.round(n * 10) / 10

const RIBBON = ['#d7263d', '#e3b23c', '#9fd8ef', '#c45ab3', '#f4f8fb', '#2e8b57']
// The pole stands right of the middle, so the chat area stays calm.
const PX = 1150
const TOP = 90
const BASE = 790
const WREATH = 300

// Far hills, drawn as smooth waves.
const range = (base: number, height: number, a: number, b: number): string => {
  const points: string[] = []

  for (let x = 0; x <= 1600; x += 40) {
    points.push(`${x},${r1(base - height * (Math.sin(x * a) * 0.6 + Math.sin(x * b + 1) * 0.4))}`)
  }

  return `M0,900 L${points.join(' L')} L1600,900 Z`
}

const stars = (): string =>
  Array.from({ length: 60 }, (_, i) => {
    const h = hash(i * 7 + 5)

    return `<circle cx="${h % 1600}" cy="${(h >>> 11) % 420}" r="${1 + ((h >>> 21) % 3) * 0.5}"${i % 4 === 0 ? ' class="tw"' : ''}/>`
  }).join('')

// Soft clouds; drawn twice one screen apart so the drift loops.
const clouds = (): string => {
  const one = Array.from({ length: 4 }, (_, i) => {
    const h = hash(i * 19 + 3)
    const s = r1(0.7 + ((h >>> 20) % 5) * 0.15)

    return `<g transform="translate(${(h % 1500) + 50},${60 + ((h >>> 11) % 160)}) scale(${s})"><ellipse rx="70" ry="20"/><circle cx="-26" cy="-12" r="22"/><circle cx="12" cy="-22" r="30"/><circle cx="42" cy="-8" r="18"/></g>`
  }).join('')

  return `${one}<g transform="translate(-1600,0)">${one}</g>`
}

// A house with a red roof and windows. Origin at the lower left corner.
const house = (x: number, w: number, h: number, wall: string, night: boolean, sign = ''): string => {
  const glass = night ? '#ffd36b' : '#5b6a8a'
  const cols = Math.floor((w - 30) / 50)
  const windows = Array.from({ length: cols }, (_, i) =>
    [h - 50, h - 120]
      .filter(y => y > 40)
      .map(y => `<rect x="${x + 25 + i * 50}" y="${BASE - y}" width="24" height="30" rx="3" fill="${glass}"/>`)
      .join(''),
  ).join('')

  return (
    `<rect x="${x}" y="${BASE - h}" width="${w}" height="${h}" fill="${wall}"/>` +
    `<path d="M${x - 14},${BASE - h + 4} L${x + w / 2},${BASE - h - 70} L${x + w + 14},${BASE - h + 4} Z" fill="#a33a3a"/>` +
    windows +
    (sign === '' ? '' : `<text x="${x + w / 2}" y="${BASE - h + 26}" text-anchor="middle" font-family="serif" font-size="20" font-weight="bold" fill="${night ? '#3a2212' : '#7a4a2a'}">${sign}</text>`)
  )
}

// A person. Origin at the feet. `arm` lifts the right hand to a ribbon.
const person = (coat: string, skirt: boolean, arm: boolean): string =>
  (skirt
    ? `<path d="M-14,0 L-8,-34 L8,-34 L14,0 Z" fill="${coat}"/><path d="M-6,-34 L-8,-60 L8,-60 L6,-34 Z" fill="#f4f8fb"/>`
    : `<rect x="-7" y="-26" width="5" height="26" fill="#3a2212"/><rect x="2" y="-26" width="5" height="26" fill="#3a2212"/><path d="M-9,-26 L-9,-60 L9,-60 L9,-26 Z" fill="${coat}"/>`) +
  '<circle cy="-70" r="10" fill="#f1c9a5"/>' +
  (arm ? `<path d="M6,-56 L16,-76" stroke="${skirt ? '#f4f8fb' : coat}" stroke-width="5" stroke-linecap="round"/>` : '')

// The pole: stripes, spruce top, wreath and guild signs. Drawn between the
// dancers behind it and those in front.
const pole = (): string => {
  const signs = [380, 470, 560, 650]
    .map((y, i) => {
      const side = i % 2 === 0 ? -1 : 1
      const sx = PX + side * 34

      return `<path d="M${PX},${y} L${sx},${y}" stroke="#3a2212" stroke-width="3"/><rect x="${sx - 16}" y="${y - 4}" width="32" height="26" rx="4" fill="#f4f8fb" stroke="#3c6fb0" stroke-width="3"/><circle cx="${sx}" cy="${y + 9}" r="6" fill="${RIBBON[i]}"/>`
    })
    .join('')
  const twigs = Array.from({ length: 7 }, (_, i) => {
    const y = TOP - 5 + i * 14
    const s = 12 + i * 6

    return `<path d="M${PX},${y - 10} L${PX - s},${y + 10} L${PX + s},${y + 10} Z"/>`
  }).join('')

  return (
    '<pattern id="stripe" width="16" height="16" patternUnits="userSpaceOnUse" patternTransform="rotate(35)"><rect width="16" height="16" fill="#e6eef5"/><rect width="8" height="16" fill="#3c6fb0"/></pattern>' +
    `<path d="M${PX - 7},${BASE} L${PX - 4},${TOP + 80} L${PX + 4},${TOP + 80} L${PX + 7},${BASE} Z" fill="url(#stripe)"/>` +
    `<g fill="#2e8b57">${twigs}</g>` +
    signs +
    // The wreath, seen a little from below, with gold and flowers.
    `<ellipse cx="${PX}" cy="${WREATH}" rx="62" ry="16" fill="none" stroke="#2e8b57" stroke-width="12"/>` +
    `<ellipse cx="${PX}" cy="${WREATH}" rx="62" ry="16" fill="none" stroke="#e3b23c" stroke-width="3" stroke-dasharray="4 14"/>`
  )
}

// The dancers stand on a ring round the pole; each holds a ribbon from the wreath.
// The ribbon bobs with its dancer, so it stays in the hand.
const dance = (back: boolean): string => {
  const coats = ['#d7263d', '#2e6b4f', '#c45ab3', '#3c6fb0', '#e3b23c', '#7a4a2a', '#d7263d', '#2e6b4f']

  return coats
    .map((coat, i) => {
      const a = (i / coats.length) * Math.PI * 2 + 0.3
      const x = r1(PX + Math.cos(a) * 160)
      const y = r1(BASE + 6 + Math.sin(a) * 34)
      const s = r1(0.9 + Math.sin(a) * 0.15)
      const hx = r1(x + 16 * s)
      const hy = r1(y - 76 * s)
      const wx = r1(PX + Math.cos(a) * 58)
      const wy = r1(WREATH + 4 + Math.sin(a) * 14)

      const delay = `animation-delay:-${(i * 0.6).toFixed(1)}s`

      return {
        back: Math.sin(a) < 0,
        svg:
          `<g class="hop" style="${delay}"><path d="M${wx},${wy} Q${r1((wx + hx) / 2 + 10)},${r1((wy + hy) / 2)} ${hx},${hy}" stroke="${RIBBON[i % RIBBON.length]}" stroke-width="3" fill="none"/></g>` +
          `<g transform="translate(${x},${y}) scale(${s})"><g class="hop" style="${delay}">${person(coat, i % 2 === 0, true)}</g></g>`,
      }
    })
    .filter(p => p.back === back)
    .map(p => p.svg)
    .join('')
}

// The brass band on the left: tuba, accordion and drum, notes rising.
const music = (): string => {
  const at = (x: number, inner: string, i: number): string =>
    `<g transform="translate(${x},${BASE + 20})"><g class="hop" style="animation-delay:-${i * 1.3}s">${person(['#2e6b4f', '#3a2212', '#2e6b4f'][i]!, false, false)}${inner}</g></g>`
  const notes = [0, 1, 2, 3]
    .map(i => `<text class="note" style="animation-delay:-${i * 2.5}s" x="${470 + i * 40}" y="${BASE - 80}">${i % 2 === 0 ? '♪' : '♫'}</text>`)
    .join('')

  return (
    at(460, '<circle cx="10" cy="-40" r="16" fill="none" stroke="#e3b23c" stroke-width="6"/><path d="M18,-52 L26,-80" stroke="#e3b23c" stroke-width="8"/><ellipse cx="28" cy="-84" rx="12" ry="5" fill="#e3b23c"/>', 0) +
    at(540, '<rect x="-16" y="-54" width="32" height="22" fill="#d7263d"/><path d="M-16,-50 L16,-50 M-16,-43 L16,-43 M-16,-36 L16,-36" stroke="#3a2212" stroke-width="2"/>', 1) +
    at(620, '<ellipse cx="0" cy="-34" rx="18" ry="14" fill="#f4f8fb" stroke="#d7263d" stroke-width="4"/>', 2) +
    notes
  )
}

// Long table by the inn: more beer mugs as the context fills.
const table = (full: number): string => {
  const mugs = 3 + Math.round(full / 12)
  // Spread evenly along the table.
  const cups = Array.from({ length: mugs }, (_, i) => {
    const x = 1330 + Math.round((i * 230) / mugs)

    return `<rect class="mug" x="${x}" y="${BASE - 22}" width="12" height="18" rx="2" fill="#e3b23c"/><rect x="${x}" y="${BASE - 26}" width="12" height="6" rx="3" fill="#f4f8fb"/>`
  }).join('')

  return `<rect x="1320" y="${BASE - 4}" width="260" height="10" fill="#7a4a2a"/><rect x="1330" y="${BASE + 6}" width="8" height="40" fill="#5a3418"/><rect x="1562" y="${BASE + 6}" width="8" height="40" fill="#5a3418"/>${cups}`
}

// Night: the Maibaumwache, two lads by a fire at the foot of the pole.
const watch = (): string =>
  `<circle cx="${PX - 130}" cy="${BASE + 10}" r="120" fill="url(#glow)"/>` +
  `<g transform="translate(${PX - 130},${BASE + 22})"><path d="M-22,0 L22,0" stroke="#5a3418" stroke-width="8"/><path class="fl" d="M-14,-2 Q-10,-40 0,-56 Q10,-40 14,-2 Z" fill="#ff8c1a"/><path class="fl" style="animation-delay:-2s" d="M-7,-2 Q-4,-24 0,-34 Q4,-24 7,-2 Z" fill="#ffb347"/></g>` +
  `<g transform="translate(${PX - 190},${BASE + 22}) scale(.9)">${person('#2e6b4f', false, false)}</g>` +
  `<g transform="translate(${PX - 70},${BASE + 22}) scale(.9)">${person('#7a4a2a', false, false)}</g>`

export const backdrop: Backdrop = input => {
  const day = dancing(input.local)
  const skyTop = day ? '#35598a' : '#0d1226'
  const skyMid = day ? '#6f93bb' : '#20283f'
  const skyLow = day ? '#c4d7df' : '#303a58'
  const flowers = ['#e3b23c', '#f4f8fb', '#c45ab3', '#d7263d']
    .map(
      (color, c) =>
        `<g fill="${color}">${Array.from({ length: 22 }, (_, i) => {
          const h = hash(i * 31 + c * 977 + 9)

          return `<circle cx="${h % 1600}" cy="${850 + ((h >>> 12) % 50)}" r="${2 + ((h >>> 22) % 2)}"/>`
        }).join('')}</g>`,
    )
    .join('')
  // A string of lights from the house gable to the pole; the bulbs sit on the curve.
  const lights = Array.from({ length: 13 }, (_, i) => {
    const t = (i + 1) / 14
    const x = r1((1 - t) ** 2 * 120 + 2 * (1 - t) * t * 630 + t ** 2 * 1140)
    const y = r1((1 - t) ** 2 * 492 + 2 * (1 - t) * t * 610 + t ** 2 * 520)

    return `<circle cx="${x}" cy="${y}" r="5" fill="${RIBBON[i % 4]}"${i % 3 === 0 ? ' class="tw"' : ''}/>`
  }).join('')

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1600 900" preserveAspectRatio="xMidYMid slice">
<defs><linearGradient id="sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${skyTop}"/><stop offset=".6" stop-color="${skyMid}"/><stop offset="1" stop-color="${skyLow}"/></linearGradient>
<radialGradient id="glow"><stop offset="0" stop-color="#ffd36b" stop-opacity=".5"/><stop offset="1" stop-color="#ffd36b" stop-opacity="0"/></radialGradient></defs>
<style>
.tw{animation:tw 7s ease-in-out infinite alternate}@keyframes tw{to{opacity:.35}}
.drift{animation:drift 220s linear infinite}@keyframes drift{to{transform:translateX(1600px)}}
.hop{animation:hop 4s ease-in-out infinite alternate}@keyframes hop{to{transform:translateY(-5px)}}
.fl{transform-box:fill-box;transform-origin:50% 100%;animation:fl 4s ease-in-out infinite alternate}@keyframes fl{to{transform:scaleY(.8)}}
.note{fill:#e3b23c;font:30px serif;opacity:0;animation:note 10s ease-out infinite}@keyframes note{20%{opacity:.8}to{opacity:0;transform:translate(20px,-110px)}}
@media (prefers-reduced-motion: reduce){.tw,.drift,.hop,.fl,.note{animation:none}.note{opacity:.6}}
</style>
<rect width="1600" height="900" fill="url(#sky)"/>
${day ? '' : `<g fill="#fff4c2">${stars()}</g>`}
${
  day
    ? '<circle cx="190" cy="150" r="140" fill="url(#glow)"/><circle cx="190" cy="150" r="48" fill="#fff4c2"/>'
    : '<mask id="moon"><rect width="1600" height="900" fill="#fff"/><circle cx="210" cy="138" r="44" fill="#000"/></mask><circle cx="190" cy="150" r="46" fill="#fff4c2" opacity=".9" mask="url(#moon)"/>'
}
<g fill="${day ? '#f2f5f8' : '#4b5577'}" opacity="${day ? 0.75 : 0.9}"><g class="drift">${clouds()}</g></g>
<path d="${range(640, 60, 0.004, 0.012)}" fill="${day ? '#6a957a' : '#24383a'}"/>
<path d="${range(700, 35, 0.006, 0.017)}" fill="${day ? '#55965f' : '#2a4a3c'}"/>
${house(20, 200, 230, day ? '#e8e0cc' : '#8a8272', !day)}${house(1330, 250, 260, day ? '#e0c98f' : '#8c7a52', !day, 'GASTHOF')}
<path d="M0,900 L0,${BASE - 10} Q800,${BASE - 30} 1600,${BASE - 10} L1600,900 Z" fill="${day ? '#a8977c' : '#4a4236'}"/>
<rect y="840" width="1600" height="60" fill="${day ? '#4f9a57' : '#244a33'}"/>
${flowers}
${!day ? `<path d="M120,492 Q630,610 1140,520" stroke="#3a2212" stroke-width="2" fill="none"/>${lights}` : ''}
${day ? dance(true) : ''}
${pole()}
${day ? `${dance(false)}${music()}` : watch()}
${table(input.fill)}
</svg>`
}

// What the desktop backdrop shows, for screen readers.
export const alt =
  'Maibaum in May: a tall blue and white maypole with a wreath and ribbons on the village square, couples dancing round it to a brass band, the inn beside it; at night two lads guard the pole by a fire'
