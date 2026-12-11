import { hash } from '../cells'
import type { Backdrop } from '../types'
import { LANTERN_COLORS, kidsFor, walkOn } from './band'

// Martini on the desktop: a small town at dusk under a crescent moon. A
// church on the left, a timbered house on the right with the roast goose in
// its lit window, and along the wet cobbles a lantern walk: St. Martin on a
// white horse in his red cloak, children behind him with paper lanterns.
// Outside the walk hours St. Martin rides alone.

export const alt =
  'Martini: a lantern walk at dusk through a small town. St. Martin in a red cloak rides a white horse, ' +
  'children follow with glowing paper lanterns, a church stands on the left and a roast goose sits in a lit window.'

const r1 = (n: number): number => Math.round(n * 10) / 10

const COATS = ['#3b5b8c', '#6b3a5c', '#2e6b4f', '#7a4a2a', '#4a4f7a', '#8a3a3a'] as const
const CAPS = ['#d7263d', '#e3b23c', '#2e8b57', '#c45ab3', '#9fd8ef', '#ff8c1a'] as const
// The walk crosses the screen in this many seconds.
const LOOP = 150
// The street line where feet stand.
const GROUND = 846
// At rest St. Martin stands here; his horse's nose reaches 140 px further right,
// so it stays clear of the goose house (x 1180).
export const REST_HEAD = 1000
// Space between children in the walk, so eight still clear the church door.
const KID_GAP = 66

// `from`/`to` move the walk from just off the left edge to just off the right.
const style = (from: number, to: number): string =>
  '<style>' +
  // A negative delay starts the loop at the resting place.
  `.walk{animation:walk ${LOOP}s linear ${r1((from / (from - to)) * -LOOP)}s infinite}` +
  `@keyframes walk{from{transform:translateX(${from}px)}to{transform:translateX(${to}px)}}` +
  '.tw{animation:tw 7s ease-in-out infinite alternate}' +
  '@keyframes tw{from{opacity:.35}to{opacity:1}}' +
  '.sw{animation:sw 5s ease-in-out infinite alternate}' +
  '@keyframes sw{from{transform:rotate(-7deg)}to{transform:rotate(7deg)}}' +
  '.glow{animation:glow 6s ease-in-out infinite alternate}' +
  '@keyframes glow{from{opacity:.45}to{opacity:.8}}' +
  '.steam{animation:steam 8s ease-in-out infinite}' +
  '@keyframes steam{0%{opacity:0;transform:translateY(6px)}50%{opacity:.6}100%{opacity:0;transform:translateY(-14px)}}' +
  '.cloud{animation:cloud 60s ease-in-out infinite alternate}' +
  '@keyframes cloud{from{transform:translateX(-30px)}to{transform:translateX(40px)}}' +
  '@media (prefers-reduced-motion: reduce){.tw,.walk,.sw,.glow,.steam,.cloud{animation:none}.steam{opacity:.4}}' +
  '</style>'

const defs = (): string =>
  '<defs>' +
  '<linearGradient id="sky" x1="0" y1="0" x2="0" y2="1">' +
  '<stop offset="0" stop-color="#1b2138"/><stop offset=".6" stop-color="#29324e"/><stop offset="1" stop-color="#3a3a5c"/>' +
  '</linearGradient>' +
  '<radialGradient id="halo"><stop offset="0" stop-color="#ffd36b" stop-opacity=".9"/><stop offset="1" stop-color="#ffd36b" stop-opacity="0"/></radialGradient>' +
  '<radialGradient id="win"><stop offset="0" stop-color="#ffe7a0"/><stop offset="1" stop-color="#f0b84a"/></radialGradient>' +
  '<mask id="moon"><rect width="1600" height="900" fill="#fff"/><circle cx="1432" cy="128" r="46" fill="#000"/></mask>' +
  '<pattern id="cob" width="44" height="22" patternUnits="userSpaceOnUse">' +
  '<rect width="44" height="22" fill="#2a3045"/>' +
  '<ellipse cx="11" cy="6" rx="9" ry="4" fill="#323a52"/><ellipse cx="33" cy="17" rx="9" ry="4" fill="#323a52"/>' +
  '</pattern>' +
  '</defs>'

const stars = (): string =>
  Array.from({ length: 70 }, (_, i) => {
    const h = hash(i * 13 + 7)
    const x = h % 1600
    const y = (h >>> 11) % 460

    return `<circle cx="${x}" cy="${y}" r="${1 + ((h >>> 21) % 3) * 0.5}"${i % 4 === 0 ? ' class="tw"' : ''}/>`
  }).join('')

// The church: a stone nave, a tall tower with a spire and a golden cross,
// lit arched windows.
const church = (): string =>
  '<g>' +
  '<rect x="60" y="560" width="300" height="290" fill="#59607a"/>' +
  '<path d="M44 566 L210 450 L360 555 V566 Z" fill="#3d4560"/>' +
  '<rect x="250" y="330" width="110" height="520" fill="#4e556e"/>' +
  '<path d="M240 334 L305 180 L370 334 Z" fill="#3d4560"/>' +
  '<path d="M305 132 V182 M290 148 H320" stroke="#e3b23c" stroke-width="6" stroke-linecap="round"/>' +
  '<circle cx="305" cy="390" r="22" fill="#e9dcb5" stroke="#e3b23c" stroke-width="4"/>' +
  '<path d="M305 390 V374 M305 390 L316 396" stroke="#3a2212" stroke-width="3" stroke-linecap="round"/>' +
  '<path d="M285 470 h40 v-30 a20 20 0 0 0 -40 0 Z" fill="#ffd36b" opacity=".75"/>' +
  [90, 160].map(x => `<path d="M${x} 690 h36 v-50 a18 18 0 0 0 -36 0 Z" fill="#ffd36b" opacity=".8"/>`).join('') +
  '<path d="M272 850 v-110 a33 33 0 0 1 66 0 v110 Z" fill="#3a2212"/>' +
  '</g>'

// A row of small gabled roofs, each with a short wall step, built from hash.
const farRoofs = (): string => {
  let d = 'M0 850 V640'
  for (let x = 0; x < 1600; ) {
    const h = hash(x * 7 + 3)
    const wd = 70 + (h % 5) * 14
    const eave = 616 + ((h >>> 5) % 4) * 8
    const peak = eave - 20 - ((h >>> 9) % 3) * 8

    d += ` V${eave} L${x + wd / 2} ${peak} L${x + wd} ${eave}`
    x += wd
  }

  return `${d} V850 Z`
}

// Two small houses in the middle distance, low and quiet.
const houses = (): string =>
  [
    [430, 640, 190, '#4a3f52', '#5b2f34'],
    [690, 670, 150, '#3f4457', '#4c3240'],
  ]
    .map(([x, y, wd, wall, roof]) => {
      const X = x as number
      const Y = y as number
      const W = wd as number

      return (
        `<rect x="${X}" y="${Y}" width="${W}" height="${850 - Y}" fill="${wall}"/>` +
        `<path d="M${X - 14} ${Y + 4} L${X + W / 2} ${Y - 80} L${X + W + 14} ${Y + 4} Z" fill="${roof}"/>` +
        `<rect x="${X + 30}" y="${Y + 40}" width="34" height="40" fill="#ffd36b" opacity=".55"/>` +
        `<rect x="${X + W - 64}" y="${Y + 40}" width="34" height="40" fill="#ffd36b" opacity=".3"/>`
      )
    })
    .join('')

// The goose house: a timbered wall, a red roof with a chimney, and a big
// lit window with the roast goose, red cabbage and dumplings on the table.
const gooseHouse = (): string =>
  '<g>' +
  '<rect x="1180" y="560" width="400" height="290" fill="#8a6a4a"/>' +
  '<path d="M1160 566 L1380 420 L1600 566 Z" fill="#a33a3a"/>' +
  '<rect x="1480" y="440" width="40" height="80" fill="#7a3030"/>' +
  // Timber beams.
  '<path d="M1180 600 H1580 M1180 800 H1580 M1220 560 V850 M1540 560 V850 M1460 600 L1540 800 M1540 600 L1460 800" stroke="#3a2212" stroke-width="10" fill="none"/>' +
  // The window, its sill and curtains.
  '<rect x="1240" y="630" width="200" height="140" fill="url(#win)"/>' +
  '<path d="M1240 630 h40 q-10 70 -40 140 Z M1440 630 h-40 q10 70 40 140 Z" fill="#a33a3a" opacity=".85"/>' +
  // The table, the platter and the goose.
  '<rect x="1240" y="738" width="200" height="32" fill="#7a4a2a"/>' +
  '<ellipse cx="1340" cy="738" rx="78" ry="12" fill="#eef0f2"/>' +
  '<ellipse cx="1338" cy="716" rx="48" ry="24" fill="#a8551f"/>' +
  '<ellipse cx="1330" cy="708" rx="26" ry="10" fill="#d0782f" opacity=".8"/>' +
  '<path d="M1378 716 l22 -10 M1298 716 l-22 -10" stroke="#a8551f" stroke-width="10" stroke-linecap="round"/>' +
  '<circle cx="1402" cy="705" r="5" fill="#fff"/><circle cx="1274" cy="705" r="5" fill="#fff"/>' +
  '<ellipse cx="1280" cy="734" rx="14" ry="7" fill="#6b2a5c"/>' +
  '<circle cx="1394" cy="730" r="8" fill="#efe3c4"/><circle cx="1408" cy="733" r="7" fill="#efe3c4"/>' +
  '<path d="M1326 690 q-8 -12 0 -24 M1346 690 q8 -12 0 -24" stroke="#fff" stroke-width="3" fill="none" class="steam"/>' +
  // Window cross and frame.
  '<path d="M1340 630 V738 M1240 690 H1440" stroke="#4a2c14" stroke-width="6"/>' +
  '<rect x="1240" y="630" width="200" height="140" fill="none" stroke="#4a2c14" stroke-width="8"/>' +
  '<rect x="1228" y="770" width="224" height="12" fill="#4a2c14"/>' +
  '<rect x="1480" y="690" width="44" height="160" fill="#3a2212"/>' +
  '</g>'

// A paper lantern hanging from a stick, swinging around the hand at (0, 0).
const lantern = (i: number): string => {
  const color = LANTERN_COLORS[hash(i * 71 + 3) % LANTERN_COLORS.length]
  const delay = r1(-((hash(i * 5 + 1) % 50) / 10))

  return (
    `<g class="sw" style="transform-origin:0 0;animation-delay:${delay}s">` +
    '<path d="M0 0 L0 -40 L24 -40 L24 -26" stroke="#4a2c14" stroke-width="3" fill="none"/>' +
    `<circle cx="24" cy="-8" r="34" fill="url(#halo)" class="glow" style="animation-delay:${delay}s"/>` +
    `<circle cx="24" cy="-8" r="15" fill="${color}"/>` +
    '<path d="M14 -20 h20 M14 4 h20" stroke="#4a2c14" stroke-width="3"/>' +
    '<circle cx="24" cy="-8" r="6" fill="#fff4c2" opacity=".8"/>' +
    '</g>'
  )
}

// A child in a coat and a knitted cap, holding a lantern; feet on the ground.
const child = (x: number, i: number): string => {
  const h = hash(i * 31 + 9)
  const coat = COATS[h % COATS.length]
  const cap = CAPS[(h >>> 4) % CAPS.length]
  const s = 0.85 + ((h >>> 8) % 4) * 0.07

  return (
    `<g transform="translate(${x} ${GROUND}) scale(${r1(s)})">` +
    // The lantern's warm light on the wet cobbles below it.
    '<ellipse cx="52" cy="3" rx="34" ry="6" fill="#ffb347" opacity=".3"/>' +
    '<rect x="-12" y="-28" width="9" height="28" rx="3" fill="#2a2030"/><rect x="3" y="-28" width="9" height="28" rx="3" fill="#2a2030"/>' +
    `<path d="M-18 -26 L-14 -78 Q0 -88 14 -78 L18 -26 Z" fill="${coat}"/>` +
    '<circle cx="0" cy="-96" r="16" fill="#f0c9a0"/>' +
    `<path d="M-17 -98 a17 17 0 0 1 34 0 Z" fill="${cap}"/><circle cx="0" cy="-116" r="5" fill="${cap}"/>` +
    `<path d="M10 -70 L26 -58" stroke="${coat}" stroke-width="8" stroke-linecap="round"/>` +
    `<g transform="translate(28 -58)">${lantern(i)}</g>` +
    '</g>'
  )
}

// St. Martin on a white horse, in a red cloak and a golden helmet.
const martin = (x: number): string =>
  `<g transform="translate(${x} ${GROUND})">` +
  // Legs, body, neck and head of the horse.
  '<path d="M-60 -70 V0 M-40 -70 V0 M40 -70 V0 M60 -70 V-2" stroke="#cfc8b8" stroke-width="12" stroke-linecap="round"/>' +
  '<ellipse cx="0" cy="-96" rx="78" ry="36" fill="#e6e0d2"/>' +
  '<path d="M52 -110 L92 -170 L118 -160 L82 -100 Z" fill="#e6e0d2"/>' +
  '<ellipse cx="114" cy="-162" rx="26" ry="14" fill="#e6e0d2" transform="rotate(25 114 -162)"/>' +
  '<path d="M86 -170 L72 -110" stroke="#b8b0a0" stroke-width="10" stroke-linecap="round"/>' +
  '<path d="M-76 -104 q-26 20 -18 66" stroke="#b8b0a0" stroke-width="12" fill="none" stroke-linecap="round"/>' +
  '<circle cx="118" cy="-168" r="3" fill="#2a2030"/>' +
  // The rider: a red cloak flowing back, a golden helmet.
  '<path d="M-6 -126 L-60 -70 L-10 -86 Z" fill="#b3262e"/>' +
  '<path d="M-14 -124 L-4 -186 L22 -186 L28 -124 Z" fill="#b3262e"/>' +
  '<path d="M20 -170 L58 -150" stroke="#b3262e" stroke-width="10" stroke-linecap="round"/>' +
  '<circle cx="9" cy="-200" r="15" fill="#f0c9a0"/>' +
  '<path d="M-7 -202 a16 16 0 0 1 32 0 Z" fill="#e3b23c"/><path d="M9 -218 V-226" stroke="#d7263d" stroke-width="6" stroke-linecap="round"/>' +
  '</g>'

export const backdrop: Backdrop = ({ fill, local }) => {
  const kids = walkOn(local) ? kidsFor(fill) : 0
  // At rest the walk sits right of the middle, at the bottom.
  const head = REST_HEAD
  const tail = head - 170 - kids * KID_GAP
  const walk = martin(head) + Array.from({ length: kids }, (_, i) => child(head - 170 - i * KID_GAP, i)).join('')

  return (
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1600 900" preserveAspectRatio="xMidYMid slice">' +
    style(-(head + 160), 1640 - tail) +
    defs() +
    '<rect width="1600" height="900" fill="url(#sky)"/>' +
    `<g fill="#fff4c2" opacity=".8">${stars()}</g>` +
    // The crescent moon and a thin cloud drifting past it.
    '<circle cx="1410" cy="140" r="52" fill="#fff4c2" mask="url(#moon)"/>' +
    '<g class="cloud" opacity=".35"><ellipse cx="1330" cy="200" rx="140" ry="14" fill="#5a6488"/><ellipse cx="1240" cy="215" rx="90" ry="10" fill="#4a5478"/></g>' +
    // Far roofs along the horizon: a row of small gabled houses.
    `<path d="${farRoofs()}" fill="#232a42"/>` +
    houses() +
    church() +
    gooseHouse() +
    // The wet street: cobbles; the walk carries the lantern light on them.
    '<rect y="846" width="1600" height="54" fill="url(#cob)"/>' +
    '<rect y="846" width="1600" height="3" fill="#4a5370"/>' +
    `<g class="walk">${walk}</g>` +
    '</svg>'
  )
}
