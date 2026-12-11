import { hash } from '../cells'
import type { Backdrop } from '../types'
import { cowsOut, herdSize } from './band'

// Almabtrieb on the desktop: an alpine valley in autumn. Cows with flower
// crowns and bells walk along the road from the alp into the village; a girl
// leads, a dog and the herder follow. At night the cows rest by the road.

const r1 = (n: number): number => Math.round(n * 10) / 10
const FLOWERS = ['#d7263d', '#e3b23c', '#f4f0e6', '#9fd8ef', '#c45ab3'] as const
const ROAD_Y = 820

// A mountain range: peaks [x, top y, half width]. Snow on the top third of tall peaks.
const range = (peaks: ReadonlyArray<readonly [number, number, number]>, base: number, rock: string, snow: boolean): string => {
  const body = peaks.map(([x, y, half]) => `M${x - half},${base} L${x},${y} L${x + half},${base} Z`).join(' ')
  const caps = snow
    ? peaks
        .filter(([, y]) => y < 420)
        .map(([x, y, half]) => {
          const d = (base - y) * 0.28
          const k = (d / (base - y)) * half

          return `M${r1(x - k)},${r1(y + d)} L${x},${y} L${r1(x + k)},${r1(y + d)} L${r1(x + k * 0.4)},${r1(y + d * 0.75)} L${r1(x - k * 0.1)},${r1(y + d * 1.05)} L${r1(x - k * 0.5)},${r1(y + d * 0.8)} Z`
        })
        .join(' ')
    : ''

  return `<path d="${body}" fill="${rock}"/>${caps ? `<path d="${caps}" fill="#e9eef4"/>` : ''}`
}

// Larches (gold) and spruces (dark) scattered over the lower slopes on the right.
const trees = (): string => {
  const gold: string[] = []
  const dark: string[] = []

  for (let i = 0; i < 90; i += 1) {
    const h = hash(i * 41 + 17)
    const x = 790 + (h % 830)
    // Below the top of the green slope, which rises to the right.
    const y = Math.max(540, 610 - (x - 790) * 0.12) + 24 + ((h >>> 10) % 120)
    const s = 6 + ((h >>> 20) % 5) + (y - 540) * 0.03
    const tri = `M${r1(x - s)},${r1(y)} L${r1(x)},${r1(y - s * 2.6)} L${r1(x + s)},${r1(y)} Z`

    ;(h % 3 === 0 ? dark : gold).push(tri)
  }

  return `<path d="${gold.join(' ')}" fill="#d9a531"/><path d="${dark.join(' ')}" fill="#1f5c3a"/>`
}

// Windows [x, y, width, height] of a chalet and of the church, in their own coordinates.
const CHALET_WINDOWS = [[-44, -44, 18, 22], [26, -44, 18, 22], [-30, -98, 16, 20], [14, -98, 16, 20]] as const
const CHURCH_WINDOWS = [[-36, -120, 16, 28], [14, -56, 14, 30], [60, -56, 14, 30]] as const
const rects = (wins: ReadonlyArray<readonly [number, number, number, number]>): string =>
  wins.map(([x, y, w, h]) => `<rect x="${x}" y="${y}" width="${w}" height="${h}"/>`).join('')

// The village: chalets [x, y, scale] and the church [x, y].
const CHALETS = [[120, 770, 0.9], [560, 772, 0.85], [760, 778, 0.8]] as const
const CHURCH = [330, 770] as const

// The lit windows at night, at the same places as the dark ones by day.
const litWindows = (): string =>
  CHALETS.map(([x, y, s]) => `<g transform="translate(${x},${y}) scale(${s})">${rects(CHALET_WINDOWS)}</g>`).join('') +
  `<g transform="translate(${CHURCH[0]},${CHURCH[1]})">${rects(CHURCH_WINDOWS)}</g>`

// A chalet: plaster below, wood above, a wide roof, geraniums on the balcony.
// Origin at the bottom middle.
const chalet = (x: number, y: number, s: number): string =>
  `<g transform="translate(${x},${y}) scale(${s})"><rect x="-60" y="-60" width="120" height="60" fill="#ece2cc"/>` +
  '<rect x="-60" y="-110" width="120" height="50" fill="#8a5a34"/><path d="M-80,-106 L0,-160 L80,-106 L70,-100 L0,-146 L-70,-100 Z" fill="#6b3a26"/>' +
  '<path d="M-70,-100 L0,-146 L70,-100 Z" fill="#8a5a34"/>' +
  '<rect x="-66" y="-68" width="132" height="8" fill="#5a3418"/>' +
  `<g fill="#d7263d">${[-56, -40, -24, -8, 8, 24, 40, 56].map(cx => `<circle cx="${cx}" cy="-72" r="5"/>`).join('')}</g>` +
  `<g fill="#2a2f45">${rects(CHALET_WINDOWS)}</g>` +
  '<rect x="-10" y="-40" width="20" height="40" fill="#4a2c14"/></g>'

// The church: a white nave, a tower with a clock and a green onion dome.
const church = (x: number, y: number): string =>
  `<g transform="translate(${x},${y})"><rect x="-10" y="-80" width="110" height="80" fill="#f1ead8"/><path d="M-16,-80 L45,-120 L106,-80 Z" fill="#a33a3a"/>` +
  '<rect x="-50" y="-190" width="44" height="190" fill="#f1ead8"/><circle cx="-28" cy="-160" r="12" fill="#e3b23c"/><path d="M-28,-160 L-28,-168 M-28,-160 L-22,-158" stroke="#3a2212" stroke-width="2"/>' +
  '<path d="M-54,-190 Q-54,-215 -28,-232 Q-2,-215 -2,-190 Z M-28,-232 Q-38,-240 -28,-252 Q-18,-240 -28,-232 Z" fill="#2f5a3a"/>' +
  '<path d="M-28,-252 L-28,-276 M-36,-266 L-20,-266" stroke="#e3b23c" stroke-width="3"/>' +
  `<g fill="#2a2f45">${rects(CHURCH_WINDOWS)}</g></g>`

// A flower crown on a cow's head: a ring of flowers, and for the lead cow
// tall spruce twigs, a gold heart and long ribbons.
const crown = (lead: boolean, seed: number): string => {
  const n = lead ? 11 : 7
  const rad = lead ? 26 : 19
  const flowers = Array.from({ length: n }, (_, k) => {
    const a = Math.PI * (0.05 + (0.9 * k) / (n - 1))
    const color = FLOWERS[(k + seed) % FLOWERS.length] as string

    return `<circle cx="${r1(-58 - Math.cos(a) * rad)}" cy="${r1(-92 - Math.sin(a) * rad * 0.8)}" r="${lead ? 6 : 5}" fill="${color}"/>`
  }).join('')

  return lead
    ? '<path d="M-84,-96 L-74,-124 L-64,-96 Z M-64,-98 L-56,-128 L-48,-98 Z M-48,-96 L-38,-122 L-28,-96 Z" fill="#2e6b3f"/>' +
        `<g fill="none" stroke-width="4"><path d="M-40,-92 Q-24,-72 -22,-46" stroke="#9fd8ef"/><path d="M-36,-92 Q-12,-78 -8,-54" stroke="#e3b23c"/></g>${flowers}` +
        '<path d="M-56,-124 C-64,-134 -74,-122 -56,-110 C-38,-122 -48,-134 -56,-124 Z" fill="#e3b23c"/>'
    : `<path d="M-74,-102 L-66,-124 L-58,-102 Z M-56,-102 L-48,-120 L-40,-102 Z" fill="#2e6b3f"/>${flowers}`
}

// A note that floats up from a bell and fades: gold with a dark outline, so it shows on sky and meadow.
const NOTE =
  '<g><path d="M11,0 L11,-34 L26,-24" fill="none" stroke="#5a3418" stroke-width="8" stroke-linecap="round"/>' +
  '<path d="M11,0 L11,-34 L26,-24" fill="none" stroke="#f2d27a" stroke-width="5" stroke-linecap="round"/>' +
  '<circle cx="0" cy="0" r="12" stroke="#5a3418" stroke-width="2.5"/></g>'

// Shared figures, drawn once in defs and placed with <use>.
const DEFS =
  // A Fleckvieh cow facing left; the coat takes `color`. Origin at the feet.
  '<g id="cow"><path d="M50,-70 Q62,-50 56,-26" fill="none" stroke="currentColor" stroke-width="4"/><circle cx="56" cy="-24" r="5" fill="#3a2a20"/>' +
  '<g fill="currentColor"><rect x="-40" y="-40" width="10" height="38"/><rect x="-24" y="-40" width="10" height="36"/><rect x="26" y="-40" width="10" height="36"/><rect x="40" y="-40" width="10" height="38"/></g>' +
  '<g fill="#3a2a20"><rect x="-40" y="-6" width="10" height="6"/><rect x="-24" y="-6" width="10" height="6"/><rect x="26" y="-6" width="10" height="6"/><rect x="40" y="-6" width="10" height="6"/></g>' +
  '<rect x="-46" y="-80" width="100" height="46" rx="22" fill="currentColor"/><ellipse cx="8" cy="-46" rx="26" ry="10" fill="#f3ece0"/><ellipse cx="30" cy="-66" rx="12" ry="9" fill="#f3ece0"/>' +
  '<path d="M-46,-72 L-36,-80 L-36,-42 L-56,-58 Z" fill="currentColor"/>' +
  '<ellipse cx="-58" cy="-76" rx="17" ry="15" fill="#f3ece0"/><ellipse cx="-70" cy="-68" rx="10" ry="8" fill="#e9b7a3"/><circle cx="-58" cy="-80" r="2.5" fill="#1b2138"/>' +
  '<ellipse cx="-42" cy="-86" rx="9" ry="4" fill="currentColor"/><path d="M-66,-88 Q-74,-98 -68,-106 M-52,-88 Q-46,-98 -50,-106" fill="none" stroke="#efe3c2" stroke-width="4" stroke-linecap="round"/>' +
  '<path d="M-52,-62 L-40,-46" stroke="#d7263d" stroke-width="6"/></g>' +
  // A big bell on its strap; it swings from the top.
  '<path id="bell" d="M-8,0 L8,0 L12,22 Q0,26 -12,22 Z" fill="#e3b23c" stroke="#a07a20" stroke-width="1.5"/>' +
  // The girl in a dirndl, a switch in her hand.
  '<g id="girl"><rect x="-8" y="-30" width="6" height="30" fill="#f1c9a5"/><rect x="2" y="-30" width="6" height="30" fill="#f1c9a5"/>' +
  '<path d="M-22,-28 L22,-28 L14,-70 L-14,-70 Z" fill="#2e8b57"/><path d="M-8,-30 L8,-30 L6,-66 L-6,-66 Z" fill="#c45ab3"/>' +
  '<rect x="-14" y="-96" width="28" height="30" rx="6" fill="#f4f0e6"/><rect x="-12" y="-90" width="24" height="22" fill="#d7263d"/>' +
  '<circle cy="-108" r="12" fill="#f1c9a5"/><path d="M-12,-110 Q0,-126 12,-110 L12,-104 Q0,-116 -12,-104 Z" fill="#b5651d"/>' +
  '<path d="M10,-104 Q18,-96 14,-82" fill="none" stroke="#b5651d" stroke-width="4"/><path d="M-14,-84 L-40,-118" stroke="#5a3418" stroke-width="3"/></g>' +
  // The herder: lederhosen, a green hat with a feather, a long staff.
  '<g id="herder"><rect x="-10" y="-40" width="8" height="40" fill="#5a6478"/><rect x="2" y="-40" width="8" height="40" fill="#5a6478"/>' +
  '<rect x="-14" y="-62" width="28" height="26" rx="4" fill="#6b4226"/><rect x="-14" y="-100" width="28" height="40" rx="6" fill="#f4f0e6"/>' +
  '<path d="M-10,-100 L-10,-62 M10,-100 L10,-62" stroke="#6b4226" stroke-width="4"/><circle cy="-112" r="12" fill="#f1c9a5"/>' +
  '<path d="M-20,-118 L20,-118 L12,-132 L-12,-132 Z" fill="#2f5a3a"/><path d="M12,-130 Q24,-150 30,-146" fill="none" stroke="#e6eef5" stroke-width="3"/>' +
  '<path d="M-26,0 L-20,-140" stroke="#7a4a2a" stroke-width="4" stroke-linecap="round"/></g>' +
  // A sheepdog.
  '<g id="dog"><rect x="-22" y="-26" width="8" height="26" fill="#3a2a20"/><rect x="14" y="-26" width="8" height="26" fill="#3a2a20"/>' +
  '<rect x="-26" y="-42" width="54" height="22" rx="11" fill="#3a2a20"/><ellipse cx="-6" cy="-24" rx="14" ry="6" fill="#f3ece0"/>' +
  '<circle cx="-30" cy="-46" r="11" fill="#3a2a20"/><ellipse cx="-38" cy="-42" rx="7" ry="5" fill="#f3ece0"/><path d="M-28,-56 L-22,-46 L-32,-48 Z" fill="#3a2a20"/>' +
  '<path d="M28,-36 Q42,-48 40,-58" fill="none" stroke="#3a2a20" stroke-width="5" stroke-linecap="round"/></g>'

const COATS = ['#8b4a2b', '#a0582e', '#6e3b22', '#9a6a3a'] as const
const STEP = 170
// The figures are drawn at this size, so they fit the village.
const HERD_SCALE = 0.65

// The procession in its own coordinates, walking left from x 0.
const procession = (cows: number): string => {
  const parts: string[] = [`<g class="walk"><use href="#girl" x="0" y="0"/></g>`]

  for (let i = 0; i < cows; i += 1) {
    const x = 130 + i * STEP

    parts.push(
      `<g transform="translate(${x},0)"><g class="walk${i % 2 ? ' w2' : ''}"><use href="#cow" color="${COATS[i % COATS.length]}"/>` +
        `<g transform="translate(-44,-44)"><use class="bell${i % 2 ? ' b2' : ''}" href="#bell"/></g>${crown(i === 0, i)}</g>` +
        `<g transform="translate(-30,-200)" fill="#f2d27a"><g class="rise${i % 3 === 1 ? ' r2' : i % 3 === 2 ? ' r3' : ''}">${NOTE}</g></g></g>`,
    )
  }

  const end = 130 + cows * STEP

  parts.push(`<g transform="translate(${end - 20},0)"><g class="walk w2"><use href="#dog"/></g></g>`)
  parts.push(`<g transform="translate(${end + 70},0)"><g class="walk"><use href="#herder"/></g></g>`)

  return parts.join('')
}

const stars = (): string =>
  Array.from({ length: 80 }, (_, i) => {
    const h = hash(i * 7 + 5)

    return `<circle cx="${h % 1600}" cy="${(h >>> 11) % 380}" r="${1 + ((h >>> 21) % 3) * 0.5}"${i % 4 === 0 ? ' class="tw"' : ''}/>`
  }).join('')

// Meadow flowers in the front strip.
const meadow = (): string =>
  Array.from({ length: 70 }, (_, i) => {
    const h = hash(i * 23 + 9)

    return `<circle cx="${h % 1600}" cy="${862 + ((h >>> 11) % 36)}" r="${3 + ((h >>> 20) % 3)}" fill="${FLOWERS[h % FLOWERS.length]}"/>`
  }).join('')

export const backdrop: Backdrop = input => {
  const day = cowsOut(input.local)
  const cows = herdSize(input.fill)
  const length = Math.round((130 + cows * STEP + 120) * HERD_SCALE)
  // Where the herd stands when motion is off (the whole herd in view), and how far it walks in one loop.
  const rest = Math.max(40, Math.round((1600 - length) / 2))
  const from = 1700 - rest
  const to = -rest - length - 60
  // About 18 px a second, a slow walk.
  const seconds = Math.round((from - to) / 18)

  const sky = day
    ? '<stop offset="0" stop-color="#2d4374"/><stop offset=".55" stop-color="#5f84bd"/><stop offset="1" stop-color="#e6d3b0"/>'
    : '<stop offset="0" stop-color="#0d1226"/><stop offset=".6" stop-color="#20283f"/><stop offset="1" stop-color="#303a58"/>'
  const light = day
    ? '<circle cx="300" cy="170" r="200" fill="url(#glow)"/><circle cx="300" cy="170" r="54" fill="#fff1c4"/>' +
      '<g fill="#e8edf5" opacity=".85"><g class="cloud"><ellipse cx="620" cy="130" rx="130" ry="26"/><ellipse cx="660" cy="110" rx="70" ry="28"/></g>' +
      '<g class="cloud c2"><ellipse cx="1150" cy="90" rx="110" ry="22"/><ellipse cx="1120" cy="74" rx="60" ry="24"/></g></g>'
    : `<g fill="#fff4c2">${stars()}</g><mask id="moon"><rect width="1600" height="900" fill="#fff"/><circle cx="320" cy="148" r="40" fill="#000"/></mask>` +
      '<circle cx="300" cy="160" r="42" fill="#fff4c2" opacity=".9" mask="url(#moon)"/>'
  // At night three cows rest by the road, the crowns hung up for the year.
  const herd = day
    ? `<g transform="translate(${rest},${ROAD_Y + 18})"><g class="herd"><g transform="scale(${HERD_SCALE})">${procession(cows)}</g></g></g>`
    : [0, 1, 2]
        .map(
          i =>
            `<g transform="translate(${900 + i * 160},${ROAD_Y + 20 + (i % 2) * 14}) scale(${HERD_SCALE})"><use href="#cow" color="${COATS[i]}"/></g>`,
        )
        .join('')

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1600 900" preserveAspectRatio="xMidYMid slice">
<defs><linearGradient id="sky" x1="0" y1="0" x2="0" y2="1">${sky}</linearGradient>
<radialGradient id="glow"><stop offset="0" stop-color="#fff1c4" stop-opacity=".5"/><stop offset="1" stop-color="#fff1c4" stop-opacity="0"/></radialGradient>
<linearGradient id="alp" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#5e8a4c"/><stop offset="1" stop-color="#3f6e3a"/></linearGradient>
${DEFS}</defs>
<style>
.tw{animation:tw 7s ease-in-out infinite alternate}@keyframes tw{to{opacity:.3}}
.cloud{animation:cloud 90s ease-in-out infinite alternate}.c2{animation-duration:120s}@keyframes cloud{to{transform:translateX(-140px)}}
.herd{animation:herd ${seconds}s linear -70s infinite}@keyframes herd{from{transform:translateX(${from}px)}to{transform:translateX(${to}px)}}
.walk{animation:walk 4s ease-in-out infinite}.w2{animation-delay:-2s}@keyframes walk{50%{transform:translateY(-3px)}}
.bell{transform-box:fill-box;transform-origin:50% 0;animation:bell 4s ease-in-out infinite alternate;transform:rotate(-10deg)}.b2{animation-delay:-2s}@keyframes bell{to{transform:rotate(10deg)}}
.rise{animation:rise 8s ease-out infinite;opacity:0}.r2{animation-delay:-3s}.r3{animation-delay:-5.5s}@keyframes rise{0%{opacity:0;transform:translate(0,10px)}20%{opacity:.9}100%{opacity:0;transform:translate(14px,-50px)}}
@media (prefers-reduced-motion: reduce){.tw,.cloud,.herd,.walk,.bell,.rise{animation:none}.bell{transform:none}.rise{opacity:.8}}
</style>
<rect width="1600" height="900" fill="url(#sky)"/>
${light}
${range([[700, 330, 260], [980, 250, 300], [1260, 170, 320], [1500, 260, 260], [1680, 210, 240]], 640, day ? '#7d8bab' : '#3a4462', true)}
${range([[560, 470, 220], [860, 420, 260], [1140, 380, 260], [1420, 400, 280]], 660, day ? '#5d6884' : '#2c3450', true)}
<path d="M0,690 Q200,640 420,650 Q620,640 760,600 Q1000,520 1240,540 Q1440,520 1600,500 L1600,900 L0,900 Z" fill="url(#alp)"/>
${trees()}
<g transform="translate(1330,548)"><rect x="-30" y="-26" width="60" height="26" fill="#6b4226"/><path d="M-38,-24 L0,-48 L38,-24 Z" fill="#4a2c14"/><rect x="-6" y="-16" width="10" height="16" fill="#2a1a0c"/></g>
<path d="M1330,552 Q1240,610 1320,660 Q1400,720 1290,790" fill="none" stroke="#a8916a" stroke-width="6" stroke-linecap="round" opacity=".8"/>
<path d="M0,720 Q400,690 800,730 Q1200,760 1600,720 L1600,900 L0,900 Z" fill="#4b7a3e"/>
${CHALETS.map(([x, y, s]) => chalet(x, y, s)).join('')}${church(CHURCH[0], CHURCH[1])}
<path d="M0,${ROAD_Y - 22} L1600,${ROAD_Y - 30} L1600,${ROAD_Y + 40} L0,${ROAD_Y + 46} Z" fill="#8a7352"/>
<path d="M0,${ROAD_Y + 46} L1600,${ROAD_Y + 40} L1600,900 L0,900 Z" fill="#3f6e3a"/>
${meadow()}
${day ? '' : `${herd}<rect width="1600" height="900" fill="#0d1226" opacity=".35"/><g fill="#ffd36b" opacity=".85">${litWindows()}</g>`}
${day ? herd : ''}
</svg>`
}

// What the desktop backdrop shows, for screen readers.
export const alt =
  'Almabtrieb: an alpine valley in autumn with snowy peaks and golden larches above a village with chalets and an onion-dome church. By day, cows with flower crowns and big bells walk along the road into the village, led by a girl and followed by a dog and the herder; at night three cows rest by the road under the stars and the windows glow'
