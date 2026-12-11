import { hash } from '../cells'
import type { Backdrop } from '../types'
import { swimmerCount, timeOf } from './band'

// Lake swimming on the desktop: an alpine lake on a hot afternoon, mountains
// and their reflection, a village with a chapel on the far shore, a wooden
// jetty with a diver, swimmers, a pedal boat and the meadow with towels.
// At night the lake is empty and still under the moon. Motion is slow CSS only.

const r1 = (n: number): number => Math.round(n * 10) / 10

type Look = {
  sky: [string, string, string]
  sun: string
  rock: [string, string]
  forest: string
  water: [string, string]
  grass: string
}

const LOOKS: Record<'day' | 'evening' | 'night', Look> = {
  day: {
    sky: ['#35598a', '#4f6c9e', '#cdbfa6'],
    sun: '#ffd36b',
    rock: ['#7684a6', '#5b6889'],
    forest: '#2c5a3c',
    water: ['#3a7d98', '#1f5670'],
    grass: '#3d6e3c',
  },
  evening: {
    sky: ['#222647', '#5a4a72', '#e0a070'],
    sun: '#ffb46b',
    rock: ['#6a6488', '#4f4b6c'],
    forest: '#25462f',
    water: ['#4a6a8a', '#24405a'],
    grass: '#2f5530',
  },
  night: {
    sky: ['#141a30', '#1f2844', '#2c3653'],
    sun: '#f4f0d8',
    rock: ['#3a4462', '#2c3450'],
    forest: '#16291e',
    water: ['#1d3550', '#122238'],
    grass: '#1a3020',
  },
}

// Mountain ridge from left to right: tall at the edges, low in the middle.
const ridge = (base: number, seed: number, lift: number): [number, number][] => {
  const points: [number, number][] = [[0, base]]

  const height = (x: number): number => (hash(x + seed) % 90) + lift * (0.35 + Math.abs(x - 800) / 800)

  for (let x = 0; x < 1560; x += 70 + (hash(x + seed + 1) % 70)) {
    points.push([x, base - height(x)])
  }
  points.push([1600, base - height(1600)])
  points.push([1600, base])

  return points
}

const path = (points: [number, number][]): string => `M${points.map(([x, y]) => `${r1(x)} ${r1(y)}`).join('L')}Z`

// Snow on the higher peaks: a small cap under each top.
const caps = (points: [number, number][], below: number): string =>
  points
    .slice(1, -1)
    .filter(([, y]) => y < below)
    .map(([x, y]) => `M${r1(x - 26)} ${r1(y + 30)}L${r1(x)} ${r1(y)}L${r1(x + 26)} ${r1(y + 30)}L${r1(x + 8)} ${r1(y + 22)}L${r1(x - 6)} ${r1(y + 32)}Z`)
    .join('')

// A pine on the far shore.
const pine = (x: number, base: number, size: number): string =>
  `M${r1(x)} ${r1(base - size)}L${r1(x + size * 0.32)} ${r1(base)}H${r1(x - size * 0.32)}Z`

// Short shimmer lines on the water.
const shimmer = (night: boolean): string =>
  Array.from({ length: 70 }, (_, i) => {
    const h = hash(i + 900)
    const y = 520 + ((h >>> 4) % 250)
    const x = h % 1600
    const w = 14 + ((h >>> 12) % 40) * (y / 600)

    return `<path d="M${x} ${y}h${r1(w)}" class="${i % 3 === 0 ? 'sh b' : 'sh'}" opacity="${night ? 0.25 : 0.45}"/>`
  }).join('')

// One swimmer: head, arm, and a ring of ripples. Bobs slowly.
const swimmer = (x: number, y: number, cap: string, i: number): string =>
  `<g class="sw" transform="translate(${x} ${y})"><g class="bob" style="animation-delay:-${i * 1.3}s">` +
  `<ellipse rx="26" ry="5" fill="none" stroke="#cfe8f2" stroke-opacity=".5"/>` +
  `<circle cy="-6" r="7" fill="#f0c9a6"/><path d="M-7 -8Q0 -16 7 -8Z" fill="${cap}"/>` +
  `<path d="M6 -2Q14 -14 22 -6" stroke="#f0c9a6" stroke-width="4" fill="none" stroke-linecap="round"/></g></g>`

const CAPS = ['#d7263d', '#e3b23c', '#2e6fb0', '#e6eef5', '#c45ab3', '#2e8b57']

export const backdrop: Backdrop = input => {
  const time = timeOf(input.local)
  const night = time === 'night'
  const look = LOOKS[time]
  const sunY = time === 'evening' ? 250 : 120

  const back = ridge(440, 11, 170)
  const front = ridge(475, 53, 100)

  const stars = night
    ? Array.from({ length: 60 }, (_, i) => {
        const h = hash(i + 41)
        const x = h % 1600
        const y = (h >>> 11) % 360
        if (x > 420 && x < 1180 && y > 120 && i % 3 !== 0) {
          return ''
        }

        return `<circle cx="${x}" cy="${y}" r="${r1(0.8 + ((h >>> 20) % 3) * 0.5)}"${i % 4 === 0 ? ' class="tw"' : ''}/>`
      }).join('')
    : ''

  // Trees along the far shore, sparser in the middle.
  let trees = ''
  for (let i = 0; i < 60; i += 1) {
    const h = hash(i + 300)
    const x = i * 27 + (h % 16)
    const middle = x > 520 && x < 1080
    if (middle && i % 2 === 0) {
      continue
    }
    trees += pine(x, 498 + ((h >>> 9) % 6), 22 + ((h >>> 14) % 22))
  }

  // Swimmers in the lake: more as the context fills, none at night.
  // Kept left and right of the middle, where the chat sits.
  const count = Math.min(8, swimmerCount(160, input.fill, time) + (time === 'day' ? 2 : 0))
  const spots = [
    [1180, 650],
    [390, 610],
    [1460, 690],
    [1240, 740],
    [250, 650],
    [1400, 600],
    [1130, 780],
    [470, 570],
  ]
  const swimmers = spots
    .slice(0, count)
    .map(([x, y], i) => swimmer(x as number, y as number, CAPS[i % CAPS.length] as string, i))
    .join('')

  const windows = night
    ? `<g fill="#ffd36b"><rect x="1138" y="478" width="5" height="6"/><rect x="1182" y="482" width="5" height="6"/><rect x="1236" y="484" width="5" height="6"/></g>`
    : ''

  const css = `<style>
.tw{animation:tw 7s ease-in-out infinite alternate}
.sh{stroke:#cfe8f2;stroke-width:2;stroke-linecap:round;animation:sh 6s ease-in-out infinite alternate}
.sh.b{animation-delay:-3s}
.cl{animation:cl 90s ease-in-out infinite alternate}
.bob{animation:bob 4s ease-in-out infinite alternate}
.boat{animation:boat 70s ease-in-out infinite alternate}
.sail{animation:sail 120s ease-in-out infinite alternate}
.gl{animation:gl 5s ease-in-out infinite alternate}
@keyframes tw{from{opacity:.35}to{opacity:1}}
@keyframes sh{from{opacity:.15;transform:translateX(0)}to{opacity:.7;transform:translateX(14px)}}
@keyframes cl{from{transform:translateX(0)}to{transform:translateX(120px)}}
@keyframes bob{from{transform:translateY(-2px)}to{transform:translateY(3px)}}
@keyframes boat{from{transform:translateX(0)}to{transform:translateX(-260px)}}
@keyframes sail{from{transform:translateX(0)}to{transform:translateX(180px)}}
@keyframes gl{from{opacity:.4}to{opacity:.9}}
@media (prefers-reduced-motion: reduce){.tw,.sh,.cl,.bob,.boat,.sail,.gl{animation:none}}
</style>`

  const sky = `<linearGradient id="sk" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${look.sky[0]}"/><stop offset="${time === 'day' ? 0.4 : 0.55}" stop-color="${look.sky[1]}"/><stop offset="1" stop-color="${look.sky[2]}"/></linearGradient>`
  const water = `<linearGradient id="wa" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${look.water[0]}"/><stop offset="1" stop-color="${look.water[1]}"/></linearGradient>`
  const glow = `<radialGradient id="sg"><stop offset="0" stop-color="${look.sun}" stop-opacity=".55"/><stop offset="1" stop-color="${look.sun}" stop-opacity="0"/></radialGradient>`

  // Sun or moon, with a soft glow and its glitter on the water.
  const sun = night
    ? `<circle cx="1280" cy="120" r="120" fill="url(#sg)" opacity=".5"/><mask id="mo"><circle cx="1280" cy="120" r="34" fill="#fff"/><circle cx="1294" cy="110" r="30" fill="#000"/></mask><circle cx="1280" cy="120" r="34" fill="${look.sun}" mask="url(#mo)"/>`
    : `<circle cx="1280" cy="${sunY}" r="260" fill="url(#sg)"/><circle cx="1280" cy="${sunY}" r="44" fill="${look.sun}"/>`
  const glitter = Array.from({ length: 16 }, (_, i) => {
    const y = 510 + i * 16
    const w = 30 + i * 5 + (hash(i + 5) % 30)
    return `<path d="M${1280 - w / 2} ${y}h${w}" stroke="${look.sun}" stroke-width="3" stroke-linecap="round" opacity="${r1(0.55 - i * 0.025)}"/>`
  }).join('')

  const clouds = night
    ? ''
    : `<g class="cl" fill="#e6eef5" opacity=".55"><ellipse cx="220" cy="150" rx="120" ry="24"/><ellipse cx="270" cy="132" rx="70" ry="26"/><ellipse cx="760" cy="90" rx="100" ry="18"/><ellipse cx="800" cy="76" rx="56" ry="20"/></g>`
  const glider = night
    ? ''
    : `<g class="sail"><path d="M380 230Q410 214 440 230" stroke="#d7263d" stroke-width="7" fill="none" stroke-linecap="round"/><path d="M386 232L410 262L434 232" stroke="#1d2235" stroke-width="1" fill="none"/><circle cx="410" cy="266" r="4" fill="#1d2235"/></g>`

  // The village on the far shore: a white chapel with an onion dome and a few houses.
  const village = `<g>
<rect x="1130" y="470" width="30" height="26" fill="#e9e2d0"/><path d="M1126 472L1145 456L1164 472Z" fill="#8a3b2e"/>
<rect x="1172" y="452" width="20" height="44" fill="#f0eadc"/><circle cx="1182" cy="446" r="10" fill="#4a7a5a"/><path d="M1182 430V438" stroke="#e3b23c" stroke-width="2"/>
<rect x="1196" y="474" width="40" height="22" fill="#f0eadc"/><path d="M1192 476L1216 462L1240 476Z" fill="#8a3b2e"/>
<rect x="1230" y="478" width="26" height="18" fill="#e9e2d0"/><path d="M1226 480L1243 468L1260 480Z" fill="#7a4a2a"/>
</g>`

  // A far sailboat drifting across, by day only.
  const sailboat = night ? '' : `<g class="sail" opacity=".8"><path d="M560 540L560 500L586 538Z" fill="#f4f0e6"/><path d="M548 542H592L586 550H554Z" fill="#e6eef5"/></g>`

  // The pedal boat: red hull, white seat back, two people; tied to the jetty at night.
  // Smaller by day, far out on the lake.
  const pedal = (x: number, y: number, people: boolean, scale: number): string =>
    `<g transform="translate(${x} ${y}) scale(${scale})"><ellipse cx="0" cy="8" rx="64" ry="7" fill="#0f2a3a" opacity=".35"/>` +
    `<path d="M-60 -6H60L50 8H-50Z" fill="#d7263d"/><rect x="-36" y="-26" width="72" height="18" rx="6" fill="#e6eef5"/>` +
    (people
      ? `<circle cx="-16" cy="-38" r="9" fill="#f0c9a6"/><path d="M-26 -30Q-16 -46 -6 -30Z" fill="#e3b23c"/><circle cx="16" cy="-36" r="8" fill="#f0c9a6"/><rect x="6" y="-28" width="20" height="4" fill="#2e6fb0"/>`
      : '') +
    `</g>`
  const boat = night ? pedal(632, 740, false, 1) : `<g class="boat">${pedal(1140, 590, true, 0.7)}</g>`

  // The jetty: planks from the bottom left out into the lake, posts in the water.
  let planks = ''
  for (let i = 0; i < 12; i += 1) {
    const x = -20 + i * 44
    planks += `<path d="M${x} ${r1(900 - i * 15)}L${x + 40} ${r1(892 - i * 15)}" stroke="#5a3a1f" stroke-width="2"/>`
  }
  const posts = [60, 180, 300, 420, 500].map(x => `<rect x="${x}" y="${r1(860 - x * 0.33)}" width="10" height="60" fill="#3a2212"/>`).join('')
  const jetty = `<g>${posts}<path d="M-20 870L520 700L560 712L20 900H-20Z" fill="#9a6a3a"/><path d="M20 900L560 712V722L40 900Z" fill="#6a4424"/>${planks}</g>`

  // On the jetty: a towel and a person by day; a diver head-down in the air, the ring where the hands go in.
  // At night a lamp, and the rope from the jetty end to the boat.
  const people = night
    ? `<circle cx="470" cy="700" r="8" fill="#ffd36b" class="gl"/><rect x="467" y="706" width="6" height="22" fill="#3a2212"/><path d="M552 712Q566 728 574 732" stroke="#c9b48a" stroke-width="2" fill="none"/>`
    : `<path d="M120 846L210 818L232 826L142 854Z" fill="#2e6fb0"/><path d="M140 840L222 815" stroke="#e3b23c" stroke-width="4"/>
<g transform="translate(330 758)"><circle cy="-46" r="9" fill="#f0c9a6"/><path d="M-8 -36H8L6 -8H-6Z" fill="#d7263d"/><path d="M-4 -8L-10 22M4 -8L14 20" stroke="#f0c9a6" stroke-width="5" stroke-linecap="round"/></g>
<g transform="translate(596 648) rotate(150)"><circle cy="-30" r="8" fill="#f0c9a6"/><path d="M-5 -22H5L4 6H-4Z" fill="#2e6fb0"/><path d="M-4 -24L-14 -50M4 -24L12 -50M-2 6L-6 30M2 6L6 30" stroke="#f0c9a6" stroke-width="4" stroke-linecap="round"/></g>
<g transform="translate(640 728)" fill="none" stroke="#e6eef5"><ellipse rx="22" ry="4" class="gl"/></g>`

  // Ducks near the jetty.
  const duck = (x: number, y: number): string =>
    `<g transform="translate(${x} ${y})"><g class="bob"><ellipse rx="14" ry="7" fill="#7a5a3a"/><circle cx="12" cy="-8" r="6" fill="#2e6a4a"/><path d="M17 -8l7 2l-7 2Z" fill="#e3b23c"/></g></g>`

  // The meadow on the near shore, bottom right: grass, towels, a parasol.
  const meadow = `<path d="M820 900Q980 820 1600 800V900Z" fill="${look.grass}"/>` +
    (night
      ? ''
      : `<path d="M1040 868L1130 852L1150 864L1060 880Z" fill="#d7263d"/><path d="M1060 866L1140 852" stroke="#e6eef5" stroke-width="5"/>
<path d="M1260 850L1340 838L1356 850L1276 862Z" fill="#c45ab3"/>
<path d="M1420 780V870" stroke="#e6eef5" stroke-width="4"/><path d="M1350 790Q1420 730 1490 790Z" fill="#d7263d"/><path d="M1396 790Q1420 744 1444 790Z" fill="#e6eef5"/>
<circle cx="1200" cy="860" r="10" fill="#e3b23c"/><path d="M1190 860h20M1200 850v20" stroke="#d7263d" stroke-width="2"/>`)

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1600 900" preserveAspectRatio="xMidYMid slice">${css}
<defs>${sky}${water}${glow}</defs>
<rect width="1600" height="900" fill="url(#sk)"/>
${sun}<g fill="#fff4c2">${stars}</g>${clouds}${glider}
<path d="${path(back)}" fill="${look.rock[0]}"/><path d="${caps(back, 320)}" fill="${night ? '#8a94a8' : '#eef2f6'}"/>
<path d="${path(front)}" fill="${look.rock[1]}"/>
<path d="M0 470Q400 440 800 462T1600 452V512H0Z" fill="${look.forest}"/><path d="${trees}" fill="${night ? '#0f1e15' : '#1d4029'}"/>${village}${windows}
<rect y="505" width="1600" height="395" fill="url(#wa)"/>
<g transform="translate(0 757.5) scale(1 -.5)" opacity=".12"><path d="${path(back)}" fill="${look.rock[0]}"/></g>
<g opacity="${night ? 0.5 : 1}">${glitter}</g>${shimmer(night)}
${sailboat}${boat}${swimmers}${night ? '' : duck(640, 820) + duck(676, 832)}
${jetty}${people}${meadow}
</svg>`
}

export const alt = 'An Austrian mountain lake on a hot afternoon: a wooden jetty with a diver, swimmers, a pedal boat and towels on the meadow'
