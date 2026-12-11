import { hash } from '../cells'
import type { Backdrop, LocalTime } from '../types'
import { hikerCount, timeOf } from './band'

// Alpine hike on the desktop: snowy peaks on the left, the highest with a
// summit cross; an alm meadow with cows and bells; a mountain hut with a
// red-white-red flag on the right, and a trail with hikers zigzagging up
// to it. Evening brings alpenglow, night lit windows and stars.
// Motion is slow CSS only: clouds, the flag, swinging bells, hikers' steps.

const r1 = (n: number): number => Math.round(n * 10) / 10

// The evening sun's height: from `from` at 18:00 down to `to` (behind the
// hills) at 19:30, when the sun clock says the real sun sets.
const sinking = (local: LocalTime | null, from: number, to: number): number => {
  const past = local === null ? 0 : local.hour * 60 + local.minute - 18 * 60

  return Math.round(from + (to - from) * Math.min(1, Math.max(0, past / 90)))
}

type Look = {
  sky: [string, string, string]
  sun: string
  far: string
  rock: [string, string]
  snow: string
  alm: [string, string]
  meadow: string
  path: string
  pine: string
}

const LOOKS: Record<'day' | 'evening' | 'night', Look> = {
  day: {
    sky: ['#35598a', '#4f6c9e', '#b9c6d4'],
    sun: '#ffe9a8',
    far: '#7d8bb0',
    rock: ['#6f7896', '#555e7c'],
    snow: '#eef3f8',
    alm: ['#4d8048', '#3a6a3e'],
    meadow: '#33603a',
    path: '#cdb88c',
    pine: '#1f4a30',
  },
  evening: {
    sky: ['#222647', '#5a4a72', '#e0a070'],
    sun: '#ffb46b',
    far: '#8a6a8a',
    rock: ['#a06a7e', '#7a5068'],
    snow: '#f6c8b4',
    alm: ['#3f6a40', '#30573a'],
    meadow: '#2b5232',
    path: '#a8946e',
    pine: '#1a3d28',
  },
  night: {
    sky: ['#141a30', '#1f2844', '#2c3653'],
    sun: '#f4f0d8',
    far: '#2f3854',
    rock: ['#3a4462', '#2c3450'],
    snow: '#6a7490',
    alm: ['#1f3a26', '#1a3020'],
    meadow: '#162a1c',
    path: '#4e4a40',
    pine: '#0f2016',
  },
}

const pts = (points: [number, number][]): string => points.map(([x, y]) => `${r1(x)},${r1(y)}`).join(' ')

// A jagged ridge from left to right, closed at the bottom.
const ridge = (seed: number, base: number, peaks: [number, number][]): string => {
  const points: [number, number][] = [[0, 900]]

  for (let x = 0; x <= 1600; x += 40) {
    let y = base + (hash(x + seed) % 30)

    for (const [px, py] of peaks) {
      y = Math.min(y, py + Math.abs(x - px) * (0.9 + (hash(px + seed) % 5) / 10) + (hash(x * 3 + seed) % 14))
    }
    points.push([x, y])
  }
  points.push([1600, 900])

  return pts(points)
}

// A snow cap under a peak top.
const cap = (x: number, y: number, w: number): string =>
  `M${x - w} ${y + w * 1.1}L${x} ${y}L${x + w} ${y + w * 1.1}L${x + w * 0.4} ${y + w * 0.8}L${x - w * 0.1} ${y + w * 1.3}L${x - w * 0.5} ${y + w * 0.85}Z`

// A cow: body, head, spots, legs and a bell that swings.
const cow = (x: number, y: number, flip: boolean, i: number, night: boolean): string => {
  const s = flip ? -1 : 1
  const body = night ? '#8a8a90' : '#f2eee6'
  const spot = night ? '#3a3030' : '#6b3f26'

  return (
    `<g transform="translate(${x} ${y}) scale(${s} 1)">` +
    `<path d="M-30 0V18M-20 0V20M14 0V20M24 0V18" stroke="${spot}" stroke-width="5"/>` +
    `<rect x="-36" y="-26" width="66" height="30" rx="12" fill="${body}"/>` +
    `<ellipse cx="-14" cy="-14" rx="9" ry="7" fill="${spot}"/><ellipse cx="12" cy="-8" rx="7" ry="5" fill="${spot}"/>` +
    `<path d="M-36 -14Q-44 -10 -40 4" stroke="${spot}" stroke-width="3" fill="none"/>` +
    `<g transform="translate(36 -18)"><rect x="0" y="-8" width="20" height="18" rx="6" fill="${body}"/>` +
    `<ellipse cx="14" cy="6" rx="7" ry="5" fill="#d9a0a0"/><path d="M2 -8L-4 -14M16 -8L20 -14" stroke="#d8c8a0" stroke-width="3"/></g>` +
    `<g class="bell" style="animation-delay:-${i * 1.7}s"><path d="M40 -2V6" stroke="#7a4a2a" stroke-width="2"/><path d="M35 14Q40 2 45 14Z" fill="#e3b23c"/></g>` +
    `</g>`
  )
}

// A hiker: legs, body, backpack, head and a stick. Faces left; mirrored when the leg goes right.
const hiker = (x: number, y: number, right: boolean, coat: string, i: number): string =>
  `<g transform="translate(${r1(x)} ${r1(y)})${right ? ' scale(-1 1)' : ''}"><g class="step" style="animation-delay:-${i * 0.9}s">` +
  `<path d="M-3 -14L-7 0M3 -14L5 0" stroke="#2a2f3e" stroke-width="3.5" stroke-linecap="round"/>` +
  `<rect x="-5" y="-30" width="10" height="17" rx="3" fill="${coat}"/>` +
  `<rect x="3" y="-29" width="7" height="13" rx="2" fill="#7a4a2a"/>` +
  `<circle cy="-35" r="5" fill="#f0c9a6"/><path d="M-6 -37H6V-40H-6Z" fill="#7a4a2a"/>` +
  `<path d="M-6 -22L-12 0" stroke="#c8ccd4" stroke-width="1.5"/></g></g>`

const COATS = ['#d7263d', '#2e6fb0', '#e3b23c', '#c45ab3', '#2e8b57']

// Where the trail goes: from the bottom right, zigzag up to the hut door.
const TRAIL: [number, number][] = [
  [1640, 880],
  [1420, 840],
  [1500, 790],
  [1300, 750],
  [1380, 705],
  [1162, 668],
]

// A point on the trail, t from 0 (bottom) to 1 (hut), and whether that leg goes right.
const along = (t: number): [number, number, boolean] => {
  const legs = TRAIL.length - 1
  const at = Math.min(legs - 0.001, t * legs)
  const k = Math.floor(at)
  const [x0, y0] = TRAIL[k] as [number, number]
  const [x1, y1] = TRAIL[k + 1] as [number, number]
  const f = at - k

  return [x0 + (x1 - x0) * f, y0 + (y1 - y0) * f, x1 > x0]
}

export const backdrop: Backdrop = input => {
  const time = timeOf(input.local)
  const night = time === 'night'
  const look = LOOKS[time]
  const lit = time !== 'day'

  const stars = night
    ? Array.from({ length: 70 }, (_, i) => {
        const h = hash(i + 77)
        const x = h % 1600
        const y = (h >>> 11) % 380
        if (x > 440 && x < 1160 && y > 110 && i % 3 !== 0) {
          return ''
        }

        return `<circle cx="${x}" cy="${y}" r="${r1(0.8 + ((h >>> 20) % 3) * 0.5)}"${i % 4 === 0 ? ' class="tw"' : ''}/>`
      }).join('')
    : ''

  const css = `<style>
.tw{animation:tw 7s ease-in-out infinite alternate}
.cl{animation:cl 100s ease-in-out infinite alternate}
.flag{transform-origin:1262px 476px;animation:flag 5s ease-in-out infinite alternate}
.bell{transform-box:fill-box;transform-origin:50% 0;animation:bell 4s ease-in-out infinite alternate}
.step{animation:step 4s ease-in-out infinite alternate}
.note{animation:note 8s ease-in-out infinite}
.eagle{animation:eagle 60s ease-in-out infinite alternate}
@keyframes tw{from{opacity:.35}to{opacity:1}}
@keyframes cl{from{transform:translateX(0)}to{transform:translateX(-140px)}}
@keyframes flag{from{transform:skewY(-3deg) scaleX(1)}to{transform:skewY(3deg) scaleX(.94)}}
@keyframes bell{from{transform:rotate(-12deg)}to{transform:rotate(12deg)}}
@keyframes step{from{transform:translateY(0)}to{transform:translateY(-2px)}}
@keyframes note{0%,100%{opacity:0;transform:translateY(0)}40%{opacity:.9}80%{opacity:0;transform:translateY(-24px)}}
@keyframes eagle{from{transform:translate(0,0)}to{transform:translate(160px,30px)}}
@media (prefers-reduced-motion: reduce){.tw,.cl,.flag,.bell,.step,.note,.eagle{animation:none}.note{opacity:.7}}
</style>`

  const defs = `<defs>
<linearGradient id="sk" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${look.sky[0]}"/><stop offset=".6" stop-color="${look.sky[1]}"/><stop offset="1" stop-color="${look.sky[2]}"/></linearGradient><linearGradient id="skf" href="#sk" gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="0" y2="900"/>
<linearGradient id="rk" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="${look.rock[0]}"/><stop offset="1" stop-color="${look.rock[1]}"/></linearGradient>
<linearGradient id="al" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${look.alm[0]}"/><stop offset="1" stop-color="${look.alm[1]}"/></linearGradient>
<radialGradient id="sg"><stop offset="0" stop-color="${look.sun}" stop-opacity=".5"/><stop offset="1" stop-color="${look.sun}" stop-opacity="0"/></radialGradient>
</defs>`

  // Sun (low and warm in the evening, setting behind the hills by 19:30) or moon.
  const sunY = time === 'evening' ? sinking(input.local, 300, 640) : 130
  const sun = night
    ? `<circle cx="1380" cy="130" r="110" fill="url(#sg)" opacity=".5"/><path d="M1392 98A34 34 0 1 0 1400 160A28 28 0 1 1 1392 98Z" fill="${look.sun}"/>`
    : `<circle cx="1380" cy="${sunY}" r="220" fill="url(#sg)"/><circle cx="1380" cy="${sunY}" r="48" fill="${look.sun}"/>`

  const clouds = night
    ? ''
    : `<g class="cl" fill="#eef3f8" opacity="${time === 'day' ? 0.6 : 0.35}"><ellipse cx="1180" cy="230" rx="110" ry="20"/><ellipse cx="1220" cy="214" rx="60" ry="22"/><ellipse cx="260" cy="120" rx="90" ry="16"/><ellipse cx="300" cy="106" rx="50" ry="18"/></g>`
  const eagle =
    time === 'day' ? `<g class="eagle"><path d="M520 250Q540 236 556 248Q572 236 592 250Q572 244 556 254Q540 244 520 250Z" fill="#1d2235" opacity=".7"/></g>` : ''

  // Far range across the whole width, then the big peaks on the left.
  const farPoints = ridge(5, 540, [
    [120, 360],
    [700, 470],
    [1000, 430],
    [1480, 380],
  ])
  // A solid copy in the sky's own colours first, so a low sun goes behind the
  // range instead of shining through its haze.
  const far = `<polygon points="${farPoints}" fill="url(#skf)"/><polygon points="${farPoints}" fill="${look.far}" opacity=".7"/>`
  const farCaps = `<path d="${cap(120, 360, 24)}${cap(1480, 380, 22)}${cap(1000, 430, 16)}" fill="${look.snow}" opacity=".7"/>`
  const peaks = `<polygon points="${pts([
    [0, 900],
    [0, 380],
    [90, 300],
    [150, 340],
    [250, 230],
    [330, 290],
    [400, 250],
    [470, 300],
    [560, 380],
    [660, 470],
    [780, 560],
    [900, 650],
    [900, 900],
  ])}" fill="url(#rk)"/>`
  const peakCaps = `<path d="${cap(250, 230, 44)}${cap(400, 250, 34)}${cap(90, 300, 30)}" fill="${look.snow}"/>`
  // The summit cross on the highest peak.
  const cross = `<path d="M250 230V176M238 190H262" stroke="${night ? '#8a7a50' : '#e3b23c'}" stroke-width="4" stroke-linecap="round"/>`

  // Alm meadow: rolls up from the left to the hut's shoulder on the right.
  const alm = `<path d="M0 640Q200 560 420 600T820 600Q1000 590 1120 670Q1230 676 1300 668Q1450 640 1600 700V900H0Z" fill="url(#al)"/>`
  const meadow = `<path d="M0 780Q400 730 800 770T1600 800V900H0Z" fill="${look.meadow}"/>`

  // Pines along the meadow's edges, sparse in the middle.
  let pines = ''
  for (let i = 0; i < 26; i += 1) {
    const h = hash(i + 300)
    const left = i < 14
    // Right of the hut only beyond the trail's top bend.
    const x = left ? 20 + i * 34 + (h % 14) : 1420 + (i - 14) * 15 + (h % 10)
    const base = left ? 640 + Math.abs(x - 300) * 0.05 + (h % 20) : 690 + (h % 24)
    const size = 34 + ((h >>> 8) % 30)
    if (!left && i % 2 === 1) {
      continue
    }
    pines += `M${x} ${r1(base - size)}L${r1(x + size * 0.3)} ${base}H${r1(x - size * 0.3)}Z`
  }

  // The hut on its shoulder, with geraniums, a flagpole and a bench.
  const glass = lit ? '#ffd36b' : '#2a2f3e'
  const hut = `<g>
<path d="M1088 662H1236V676H1088Z" fill="#5a3a1f"/>
<rect x="1100" y="586" width="124" height="80" fill="#7a4a2a"/>
<path d="M1100 600H1224M1100 616H1224M1100 632H1224M1100 648H1224" stroke="#5e3a20" stroke-width="2"/>
<path d="M1084 594L1162 540L1240 594Z" fill="#a33a3a"/><path d="M1084 594L1162 540L1240 594" stroke="#6e2424" stroke-width="4" fill="none"/>
<rect x="1186" y="548" width="12" height="24" fill="#6a6a70"/>
<rect x="1112" y="604" width="24" height="20" fill="${glass}"/><rect x="1188" y="604" width="24" height="20" fill="${glass}"/>
<path d="M1124 604V624M1200 604V624" stroke="#4a2c14" stroke-width="2"/>
<rect x="1110" y="624" width="28" height="7" fill="#5a3a1f"/><rect x="1186" y="624" width="28" height="7" fill="#5a3a1f"/>
<path d="M1113 624h4M1121 623h4M1129 624h4M1189 624h4M1197 623h4M1205 624h4" stroke="#d7263d" stroke-width="5" stroke-linecap="round"/>
<rect x="1150" y="626" width="22" height="40" fill="#3a2212"/><circle cx="1167" cy="648" r="2" fill="#e3b23c"/>
<path d="M1240 650H1262M1244 650V664M1258 650V664" stroke="#5a3a1f" stroke-width="4"/>
<path d="M1262 664V472" stroke="#c8ccd4" stroke-width="3"/>
<g class="flag"${night ? ' opacity=".7"' : ''}><rect x="1263" y="476" width="54" height="12" fill="#d7263d"/><rect x="1263" y="488" width="54" height="12" fill="#f4f4f4"/><rect x="1263" y="500" width="54" height="12" fill="#d7263d"/></g>
</g>`
  const smoke = lit ? `<g fill="#c7d0d8" opacity=".35"><circle cx="1194" cy="530" r="7"/><circle cx="1200" cy="512" r="10"/><circle cx="1210" cy="490" r="13"/></g>` : ''

  // The trail and the hikers on it: more as the context fills, none at night.
  const trail = `<polyline points="${pts(TRAIL)}" fill="none" stroke="${look.path}" stroke-width="7" stroke-linejoin="round" stroke-linecap="round" opacity=".85"/>`
  // One more by day than the band: the desktop trail is long and would look empty.
  const count = Math.min(5, hikerCount(input.fill, time) + (time === 'day' ? 1 : 0))
  const hikers = Array.from({ length: count }, (_, i) => {
    const [x, y, right] = along(0.12 + (i * 0.8) / Math.max(1, count))

    return hiker(x, y, right, COATS[i % COATS.length] as string, i)
  }).join('')

  // A yellow trail sign where the trail leaves the valley.
  const sign = `<path d="M1450 836V790" stroke="#5a3a1f" stroke-width="4"/><path d="M1414 784H1472V800H1414L1406 792Z" fill="${night ? '#8a6a24' : '#e3b23c'}"/>`

  // Cows grazing on the alm, bells swinging; notes float up by day.
  const cows = [
    cow(170, 700, false, 0, night),
    cow(360, 740, true, 1, night),
    cow(560, 700, false, 2, night),
    cow(80, 800, true, 3, night),
  ].join('')
  const notes = night
    ? ''
    : `<g fill="#e3b23c" font-size="22" font-family="serif"><text x="226" y="676" class="note">♪</text><text x="300" y="716" class="note" style="animation-delay:-3s">♫</text><text x="618" y="676" class="note" style="animation-delay:-5s">♪</text></g>`

  // Flowers in the near meadow.
  let flowers = ''
  for (let i = 0; i < 90; i += 1) {
    const h = hash(i + 600)
    const x = h % 1600
    const y = 790 + ((h >>> 10) % 105)
    const color = ['#eef3f8', '#e3b23c', '#c45ab3', '#9fd8ef'][h % 4] as string
    flowers += `<circle cx="${x}" cy="${y}" r="${r1(2 + ((h >>> 20) % 3) * 0.6)}" fill="${color}" opacity="${night ? 0.3 : 0.85}"/>`
  }

  return (
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1600 900" preserveAspectRatio="xMidYMid slice">${css}${defs}` +
    `<rect width="1600" height="900" fill="url(#sk)"/><g fill="#fff4c2">${stars}</g>${sun}${clouds}${eagle}` +
    `${far}${farCaps}${peaks}${peakCaps}${cross}${alm}<path d="${pines}" fill="${look.pine}"/>` +
    `${smoke}${hut}${meadow}${trail}${sign}${flowers}${hikers}${cows}${notes}</svg>`
  )
}

export const alt = 'A trail zigzags up an alm to a mountain hut with a red-white-red flag; cows with bells graze below snowy peaks, the highest with a summit cross'
