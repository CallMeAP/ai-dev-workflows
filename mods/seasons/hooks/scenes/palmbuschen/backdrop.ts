import { hash } from '../cells'
import type { Backdrop } from '../types'
import { procession } from './band'

// Palmsonntag on the desktop: the village walks along a path to a church
// with an onion dome, each person holding up a Palmbuschen with ribbons.
// The bell swings. At night the path is empty and the windows glow.

const r1 = (n: number): number => Math.round(n * 10) / 10

// The path: a curve from the lower left to the church door.
const P0 = [-60, 880]
const P1 = [640, 720]
const P2 = [1150, 768]
const onPath = (t: number): [number, number] => {
  const a = (1 - t) * (1 - t)
  const b = 2 * (1 - t) * t
  const c = t * t

  return [r1(a * P0[0]! + b * P1[0]! + c * P2[0]!), r1(a * P0[1]! + b * P1[1]! + c * P2[1]!)]
}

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
    const h = hash(i * 7 + 3)

    return `<circle cx="${h % 1600}" cy="${(h >>> 11) % 420}" r="${1 + ((h >>> 21) % 3) * 0.5}"${i % 4 === 0 ? ' class="tw"' : ''}/>`
  }).join('')

// One soft cloud; drawn twice one screen apart so the drift loops.
const cloud = (x: number, y: number, s: number): string =>
  `<g transform="translate(${x},${y}) scale(${s})"><ellipse rx="70" ry="20"/><circle cx="-26" cy="-12" r="22"/><circle cx="12" cy="-22" r="30"/><circle cx="42" cy="-8" r="18"/></g>`
const clouds = (): string => {
  const one = Array.from({ length: 5 }, (_, i) => {
    const h = hash(i * 17 + 9)

    return cloud((h % 1500) + 50, 70 + ((h >>> 11) % 180), r1(0.7 + ((h >>> 20) % 5) * 0.15))
  }).join('')

  return `${one}<g transform="translate(-1600,0)">${one}</g>`
}

// Meadow flowers; more of them as the context fills.
const flowers = (count: number): string =>
  ['#e3b23c', '#f4f8fb', '#c45ab3']
    .map(
      (color, c) =>
        `<g fill="${color}">${Array.from({ length: count }, (_, i) => {
          const h = hash(i * 31 + c * 977 + 5)

          return `<circle cx="${h % 1600}" cy="${790 + ((h >>> 12) % 105)}" r="${2 + ((h >>> 22) % 2)}"/>`
        }).join('')}</g>`,
    )
    .join('')

// A willow bush with silver catkins (Palmkätzchen). Origin at the foot.
const willow = (x: number, y: number, s: number): string => {
  const twigs = Array.from({ length: 9 }, (_, i) => {
    const a = -1.2 + i * 0.3
    const len = 90 + (hash(i + x) % 50)

    return [r1(Math.sin(a) * len), r1(-Math.cos(a) * len)]
  })
  const catkins = twigs
    .flatMap(([dx, dy], i) =>
      [0.35, 0.55, 0.75, 0.95].map(f => `<ellipse cx="${r1(dx! * f)}" cy="${r1(dy! * f)}" rx="3.5" ry="5" transform="rotate(${Math.round((i - 4) * 15)} ${r1(dx! * f)} ${r1(dy! * f)})"/>`),
    )
    .join('')

  return (
    `<g transform="translate(${x},${y}) scale(${s})"><g stroke="#6b4a32" stroke-width="3" fill="none">` +
    twigs.map(([dx, dy]) => `<path d="M0,0 Q${r1(dx! * 0.3)},${r1(dy! * 0.6)} ${dx},${dy}"/>`).join('') +
    `</g><g fill="#e4e0d4">${catkins}</g></g>`
  )
}

// A Palmbuschen on a stick: a tall boxwood bundle, catkin twigs on top, an apple
// and ribbons hanging from the binding. Origin at the hand.
const palm = (h: number): string => {
  const ribbon = ['#d7263d', '#e3b23c', '#9fd8ef', '#c45ab3', '#f4f8fb']
  const a = ribbon[h % 5]!
  const b = ribbon[(h >>> 3) % 5]!

  return (
    `<g class="sway" style="animation-delay:-${h % 7}s">` +
    '<path d="M0,0 L0,-46" stroke="#7a4a2a" stroke-width="3"/>' +
    // Catkin twigs sticking out above the bundle.
    '<path d="M0,-80 L-9,-112 M0,-80 L-2,-118 M0,-80 L6,-116 M0,-80 L12,-106" stroke="#6b4a32" stroke-width="2"/>' +
    '<g fill="#e4e0d4"><ellipse cx="-8" cy="-108" rx="2.5" ry="4.5"/><ellipse cx="-2" cy="-114" rx="2.5" ry="4.5"/>' +
    '<ellipse cx="5" cy="-112" rx="2.5" ry="4.5"/><ellipse cx="11" cy="-102" rx="2.5" ry="4.5"/><ellipse cx="-5" cy="-96" rx="2.5" ry="4.5"/></g>' +
    '<ellipse cx="0" cy="-68" rx="10" ry="22" fill="#2e8b57"/>' +
    '<g fill="#1f5c3a"><circle cx="-4" cy="-78" r="4"/><circle cx="5" cy="-66" r="4"/><circle cx="-3" cy="-58" r="3.5"/></g>' +
    '<circle cx="7" cy="-56" r="4.5" fill="#d7263d"/>' +
    // The binding, with ribbons hanging from it.
    '<rect x="-6" y="-48" width="12" height="4" fill="#e3b23c"/>' +
    `<g class="flut" style="animation-delay:-${(h >>> 5) % 5}s"><path d="M-2,-45 q-10,10 -4,20 q6,10 -4,18" stroke="${a}" stroke-width="3" fill="none"/>` +
    `<path d="M2,-45 q-4,12 4,22 q6,8 0,16" stroke="${b}" stroke-width="3" fill="none"/></g></g>`
  )
}

// A walker. Origin at the feet; the right hand holds up a Palmbuschen.
const walker = (coat: string, hair: string, small: boolean, h: number): string => {
  const k = small ? 0.75 : 1

  return (
    `<g transform="scale(${k})"><rect x="-7" y="-22" width="5" height="22" rx="2" fill="#2a3048"/><rect x="2" y="-22" width="5" height="22" rx="2" fill="#2a3048"/>` +
    `<path d="M-12,-20 L-10,-58 Q0,-64 10,-58 L12,-20 Z" fill="${coat}"/>` +
    '<circle cy="-68" r="10" fill="#f1c9a5"/>' +
    `<path d="M-10,-70 Q0,-84 10,-70 Q6,-76 0,-76 Q-6,-76 -10,-70 Z" fill="${hair}"/>` +
    `<path d="M8,-52 L16,-64" stroke="${coat}" stroke-width="5" stroke-linecap="round"/>` +
    `<g transform="translate(16,-64)">${palm(h)}</g></g>`
  )
}

// The one in front carries the cross.
const crossBearer = (): string =>
  '<rect x="-7" y="-22" width="5" height="22" rx="2" fill="#2a3048"/><rect x="2" y="-22" width="5" height="22" rx="2" fill="#2a3048"/>' +
  '<path d="M-13,-20 L-10,-58 Q0,-64 10,-58 L13,-20 Z" fill="#f4f8fb"/><path d="M-3,-60 L-3,-20 M3,-60 L3,-20" stroke="#d7263d" stroke-width="3"/>' +
  '<circle cy="-68" r="10" fill="#f1c9a5"/><path d="M-10,-70 Q0,-82 10,-70 Z" fill="#5a3a22"/>' +
  '<path d="M8,-54 L14,-64" stroke="#f4f8fb" stroke-width="5" stroke-linecap="round"/>' +
  '<path d="M14,-10 L14,-200 M2,-176 L26,-176" stroke="#e3b23c" stroke-width="4" stroke-linecap="round"/>'

const COATS = ['#3d7fd7', '#d7263d', '#2e8b57', '#c45ab3', '#e3b23c', '#7a4a2a', '#5b6a8a', '#9fd8ef']
const HAIR = ['#3a2212', '#e3b23c', '#c9d1dc', '#5a3a22', '#2a2a2a']

// The procession along the path, the front walker nearest the church.
const people = (): string => {
  const count = 13

  return Array.from({ length: count }, (_, i) => {
    const t = 0.92 - i * 0.062
    const [x, y] = onPath(t)
    // Nearer the viewer (further from the church) is bigger.
    const s = r1((1.35 - t * 0.55) * 10) / 10
    const h = hash(i * 41 + 7)
    const body = i === 0 ? crossBearer() : walker(COATS[h % COATS.length]!, HAIR[(h >>> 4) % HAIR.length]!, h % 3 === 0, h)

    return `<g transform="translate(${x},${y}) scale(${s})"><g class="bob" style="animation-delay:-${(i * 0.7).toFixed(1)}s">${body}</g></g>`
  })
    .reverse()
    .join('')
}

// The church: an onion-dome tower on the left, the nave to the right.
const church = (night: boolean): string => {
  const glass = night ? '#ffd36b' : '#5b6a8a'
  const windows = [1270, 1340, 1410, 1480]
    .map(x => `<path d="M${x},700 L${x},652 Q${x + 14},632 ${x + 28},652 L${x + 28},700 Z" fill="${glass}"/>`)
    .join('')

  return (
    // Nave and roof.
    '<rect x="1200" y="600" width="360" height="170" fill="#e8e0cc"/><rect x="1200" y="600" width="360" height="12" fill="#d4cab2"/>' +
    '<path d="M1190,604 L1230,520 L1580,520 L1572,604 Z" fill="#a33a3a"/><path d="M1230,520 L1580,520 L1576,534 L1224,534 Z" fill="#8a2f2f"/>' +
    windows +
    // Tower, its door, clock and the bell window.
    '<rect x="1110" y="330" width="96" height="440" fill="#efe8d6"/><rect x="1104" y="330" width="108" height="14" fill="#d4cab2"/>' +
    `<path d="M1140,770 L1140,722 Q1158,700 1176,722 L1176,770 Z" fill="${night ? '#ffd36b' : '#3a2212'}"/>` +
    '<circle cx="1158" cy="470" r="22" fill="#f4f8fb" stroke="#e3b23c" stroke-width="4"/><path d="M1158,470 L1158,456 M1158,470 L1168,476" stroke="#3a2212" stroke-width="3" stroke-linecap="round"/>' +
    `<path d="M1138,420 L1138,380 Q1158,356 1178,380 L1178,420 Z" fill="${night ? '#2a2012' : '#3a2212'}"/>` +
    `<g transform="translate(1158,374)"><g${night ? '' : ' class="bell"'}><path d="M0,0 L0,8 M-11,34 Q-11,10 0,8 Q11,10 11,34 Z" stroke="#e3b23c" stroke-width="2" fill="#e3b23c"/><circle cy="36" r="3" fill="#b8892a"/></g></g>` +
    // Onion dome, lantern and cross.
    '<path d="M1104,330 Q1100,290 1130,268 Q1158,248 1158,226 Q1158,248 1186,268 Q1216,290 1212,330 Z" fill="#4f9a7a"/>' +
    '<path d="M1120,314 Q1158,300 1196,314" stroke="#3d7d62" stroke-width="3" fill="none"/>' +
    '<rect x="1150" y="200" width="16" height="30" fill="#4f9a7a"/><circle cx="1158" cy="196" r="8" fill="#4f9a7a"/>' +
    '<path d="M1158,190 L1158,140 M1144,156 L1172,156" stroke="#e3b23c" stroke-width="5" stroke-linecap="round"/>'
  )
}

// Music notes from the bell, rising slowly at the tower's side.
const notes = (): string =>
  [0, 1, 2]
    .map(i => `<text class="note" style="animation-delay:-${i * 3}s" x="${1060 - i * 22}" y="${400 + i * 10}">${i % 2 === 0 ? '♪' : '♫'}</text>`)
    .join('')

export const backdrop: Backdrop = input => {
  const day = procession(input.local)
  const skyTop = day ? '#35598a' : '#0d1226'
  const skyMid = day ? '#6f93bb' : '#20283f'
  const skyLow = day ? '#c4d7df' : '#303a58'
  const leaning = [1080, 1100]
    .map((x, i) => `<g transform="translate(${x},770) rotate(${i === 0 ? -8 : 6}) scale(.9)">${palm(i * 5 + 3)}</g>`)
    .join('')

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1600 900" preserveAspectRatio="xMidYMid slice">
<defs><linearGradient id="sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${skyTop}"/><stop offset=".6" stop-color="${skyMid}"/><stop offset="1" stop-color="${skyLow}"/></linearGradient>
<linearGradient id="grass" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${day ? '#62ad5e' : '#2f5e3c'}"/><stop offset="1" stop-color="${day ? '#3a7d47' : '#1f4430'}"/></linearGradient>
<radialGradient id="glow"><stop offset="0" stop-color="#fff4c2" stop-opacity=".55"/><stop offset="1" stop-color="#fff4c2" stop-opacity="0"/></radialGradient></defs>
<style>
.tw{animation:tw 7s ease-in-out infinite alternate}@keyframes tw{to{opacity:.3}}
.drift{animation:drift 200s linear infinite}@keyframes drift{to{transform:translateX(1600px)}}
.bob{animation:bob 5s ease-in-out infinite alternate}@keyframes bob{to{transform:translateY(-3px)}}
.sway{animation:sway 6s ease-in-out infinite alternate}@keyframes sway{from{transform:rotate(-4deg)}to{transform:rotate(4deg)}}
.flut{transform-origin:0 -45px;animation:flut 4s ease-in-out infinite alternate}@keyframes flut{from{transform:rotate(-8deg)}to{transform:rotate(10deg)}}
.bell{animation:bell 4s ease-in-out infinite alternate}@keyframes bell{from{transform:rotate(-14deg)}to{transform:rotate(14deg)}}
.note{fill:#e3b23c;font:28px serif;opacity:0;animation:note 9s ease-out infinite}@keyframes note{20%{opacity:.8}to{opacity:0;transform:translate(-30px,-90px)}}
@media (prefers-reduced-motion: reduce){.tw,.drift,.bob,.sway,.flut,.bell,.note{animation:none}.note{opacity:.6}}
</style>
<rect width="1600" height="900" fill="url(#sky)"/>
${day ? '' : `<g fill="#fff4c2">${stars()}</g>`}
${
  day
    ? '<circle cx="190" cy="150" r="140" fill="url(#glow)"/><circle cx="190" cy="150" r="48" fill="#fff4c2"/>'
    : '<mask id="moon"><rect width="1600" height="900" fill="#fff"/><circle cx="210" cy="138" r="44" fill="#000"/></mask><circle cx="190" cy="150" r="46" fill="#fff4c2" opacity=".9" mask="url(#moon)"/>'
}
<g fill="${day ? '#f2f5f8' : '#262e48'}" opacity="${day ? 0.75 : 1}"><g class="drift">${clouds()}</g></g>
<path d="${range(650, 55, 0.004, 0.011)}" fill="${day ? '#6a957a' : '#24383a'}"/>
<path d="${range(705, 35, 0.006, 0.017)}" fill="${day ? '#55965f' : '#2a4a3c'}"/>
<path d="M0,900 L0,760 Q400,730 800,750 Q1200,770 1600,756 L1600,900 Z" fill="url(#grass)"/>
${flowers(18 + Math.round(input.fill * 0.4))}
<path d="M-60,880 Q640,720 1150,768" stroke="${day ? '#b59b72' : '#4a4236'}" stroke-width="46" fill="none" stroke-linecap="round"/>
<path d="M-60,880 Q640,720 1150,768" stroke="${day ? '#c7b08a' : '#564d3f'}" stroke-width="30" fill="none" stroke-linecap="round"/>
${willow(1590, 800, 0.8)}
${church(!day)}
${willow(60, 790, 1.2)}
${day ? `<g>${people()}</g>${notes()}` : leaning}
</svg>`
}

// What the desktop backdrop shows, for screen readers.
export const alt =
  'Palmsonntag: villagers carry Palmbuschen with coloured ribbons along a path to a church with an onion dome while the bell rings'
