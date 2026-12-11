import { hash } from '../cells'
import type { Backdrop } from '../types'
import { lightOf, type Light } from './band'

// Crocuses in the park on the desktop: soft morning light over a city park,
// blossom trees at both edges, a bench and a lamp, crocuses along the bottom,
// birds flying home. Motion is CSS only and slow. More crocuses bloom as the
// context fills.

const r1 = (n: number): number => Math.round(n * 10) / 10

// Sky gradient top to horizon, and the light near the horizon.
const SKY: Record<Light, [string, string, string]> = {
  morning: ['#2d3f66', '#5a6a8e', '#b08a8a'],
  day: ['#35598a', '#6f93bb', '#c4d7df'],
  night: ['#141a30', '#1f2742', '#2c3653'],
}
const CROCUS = ['#9a6ad0', '#c3a3e8', '#e6eef5', '#e3b23c', '#7d4fc0']

// A crocus: three petals in a cup on a short stem, the base at 0,0.
const crocusDefs = (night: boolean): string =>
  CROCUS.map((c, i) => {
    const cup = night
      ? `<path d="M-4 -30Q0 -44 4 -30Q4 -22 0 -20Q-4 -22 -4 -30Z" fill="${c}"/>`
      : `<path d="M0 -20Q-11 -26 -9 -40Q-3 -34 0 -24Z" fill="${c}"/><path d="M0 -20Q11 -26 9 -40Q3 -34 0 -24Z" fill="${c}"/><path d="M0 -20Q-6 -32 0 -44Q6 -32 0 -20Z" fill="${c}" opacity=".9"/><circle cx="0" cy="-28" r="2" fill="#ff9a3c"/>`

    return `<g id="c${i}"><path d="M0 0V-20" stroke="#4f8a5a" stroke-width="2.5"/><path d="M-1 0Q-8 -10 -6 -22M1 0Q8 -10 7 -20" stroke="#3f7a4a" stroke-width="1.5" fill="none"/>${cup}</g>`
  }).join('')

// Lower edge of the gravel path, [x, y] from left to right.
const PATH_EDGE = [[160, 900], [258, 872], [352, 847], [442, 825], [528, 808], [609, 793], [687, 782], [760, 774], [830, 770], [912, 769], [999, 770], [1091, 774], [1188, 780], [1289, 789], [1394, 800], [1505, 814], [1620, 830]] as const

// The y of the path's lower edge at x; left of the path's end it reaches the bottom.
const pathBottom = (x: number): number => {
  for (let k = 1; k < PATH_EDGE.length; k += 1) {
    const [x0, y0] = PATH_EDGE[k - 1] as readonly [number, number]
    const [x1, y1] = PATH_EDGE[k] as readonly [number, number]

    if (x <= x1) {
      return x < x0 ? 900 : y0 + ((y1 - y0) * (x - x0)) / (x1 - x0)
    }
  }

  return 830
}

// Crocuses along the bottom, in clumps, more towards the edges; only below the path.
const crocuses = (fillPct: number): string => {
  const count = 70 + Math.round(fillPct * 0.9)
  let out = ''

  for (let i = 0; i < count; i += 1) {
    const h = hash(i + 41)
    const clump = hash(Math.floor(i / 6) + 900) % 1600
    const x = (clump + ((h % 90) - 45) + 1600) % 1600
    const lo = Math.ceil(pathBottom(x)) + 12

    if (lo > 892) {
      continue
    }
    const y = lo + ((h >>> 9) % (896 - lo))
    const s = r1(Math.min(0.9, 0.45 + ((h >>> 16) % 4) * 0.08 + (y - 780) / 400))

    out += `<use href="#c${h % CROCUS.length}" transform="translate(${x} ${y}) scale(${s})"/>`
  }

  return out
}

// A blossom tree: trunk and a round crown of pink blooms, base at 0,0.
const tree = (x: number, y: number, s: number, seed: number, [dark, light]: readonly [string, string]): string => {
  let blooms = ''

  for (let i = 0; i < 26; i += 1) {
    const h = hash(seed * 100 + i)
    const a = ((h % 360) * Math.PI) / 180
    const d = 30 + ((h >>> 9) % 70)

    blooms += `<circle cx="${r1(Math.cos(a) * d * 1.2)}" cy="${r1(-190 + Math.sin(a) * d * 0.8)}" r="${8 + ((h >>> 18) % 10)}"/>`
  }

  return `<g transform="translate(${x} ${y}) scale(${s})">
<path d="M-9 0L-6 -120Q-30 -160 -60 -170M-6 -120Q0 -170 20 -200M-4 -110Q30 -140 70 -150" stroke="#4a2f1c" stroke-width="14" fill="none" stroke-linecap="round"/>
<path d="M-12 0Q-8 -60 -6 -120H6Q8 -60 12 0Z" fill="#4a2f1c"/>
<g fill="${dark}">${blooms}</g><g fill="${light}" opacity=".7" transform="translate(-6 -8)">${blooms}</g>
</g>`
}

// City roofs on the horizon, quiet and dark; a few lit windows at dawn and night.
const city = (light: Light): string => {
  let roofs = ''
  let windows = ''

  for (let x = 0; x < 1600; ) {
    const h = hash(x + 7)
    const w = 60 + (h % 90)
    const top = 520 + ((h >>> 8) % 80)

    roofs += `<rect x="${x}" y="${top}" width="${w + 1}" height="${640 - top}"/>`
    if ((h >>> 4) % 4 === 0) {
      roofs += `<path d="M${x + w / 2 - 6} ${top}L${x + w / 2} ${top - 46}L${x + w / 2 + 6} ${top}Z"/>`
    }
    if (light !== 'day') {
      for (let k = 0; k < 3; k += 1) {
        const g = hash(x * 3 + k)
        if (g % 3 === 0) {
          windows += `<rect x="${x + 10 + (g % Math.max(1, w - 24))}" y="${top + 14 + ((g >>> 6) % 50)}" width="6" height="8"/>`
        }
      }
    }
    x += w
  }

  return `<g fill="${light === 'night' ? '#161c30' : '#252c47'}">${roofs}</g><g fill="#ffd36b" opacity="${light === 'night' ? 0.7 : 0.35}">${windows}</g>`
}

// A flock of birds, flying right in a loose V.
const flock = (cls: string, x: number, y: number, n: number): string => {
  let out = `<g class="${cls}" transform="translate(${x} ${y})">`

  for (let i = 0; i < n; i += 1) {
    const bx = -i * 26
    const by = (i % 2 === 0 ? 1 : -1) * Math.ceil(i / 2) * 14
    out += `<path class="wing" style="animation-delay:-${r1(i * 0.7)}s" d="M${bx - 9} ${by - 4}Q${bx - 4} ${by - 6} ${bx} ${by}Q${bx + 4} ${by - 6} ${bx + 9} ${by - 4}"/>`
  }

  return out + '</g>'
}

export const backdrop: Backdrop = input => {
  const light = lightOf(input.local)
  const [top, mid, low] = SKY[light]
  const night = light === 'night'
  // Blossom colours, dark and light, for the near and far trees; muted at night.
  const near = night ? (['#6e5468', '#8a6a80'] as const) : (['#c98aa8', '#f3c6d8'] as const)
  const far = night ? (['#5a4658', '#735a6c'] as const) : (['#b07a95', '#d9aec1'] as const)
  let stars = ''

  if (night) {
    for (let i = 0; i < 60; i += 1) {
      const h = hash(i + 77)
      stars += `<circle cx="${h % 1600}" cy="${10 + ((h >>> 11) % 420)}" r="${r1(0.8 + ((h >>> 20) % 3) * 0.4)}"${i % 4 === 0 ? ' class="tw"' : ''}/>`
    }
  }

  const sun = night
    ? `<g transform="translate(1440 120)"><circle r="60" fill="#fff4c2" opacity=".08"/><circle r="26" fill="#fff4c2" opacity=".9" mask="url(#cut)"/></g>`
    : light === 'morning'
      ? `<g class="sun" transform="translate(470 540)"><circle r="230" fill="url(#glow)"/><circle r="46" fill="#ffd9a0"/></g>`
      : `<g transform="translate(1420 140)"><circle r="160" fill="url(#glow)"/><circle r="40" fill="#fff0c8"/></g>`

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1600 900" preserveAspectRatio="xMidYMid slice">
<defs>
<linearGradient id="sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${top}"/><stop offset=".55" stop-color="${mid}"/><stop offset=".72" stop-color="${low}"/></linearGradient>
<radialGradient id="glow"><stop offset="0" stop-color="#ffcf9a" stop-opacity=".55"/><stop offset="1" stop-color="#ffcf9a" stop-opacity="0"/></radialGradient>
<linearGradient id="lawn" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${night ? '#1f3326' : '#2f5236'}"/><stop offset="1" stop-color="${night ? '#16261c' : '#22402a'}"/></linearGradient>
<mask id="cut"><rect x="-40" y="-40" width="80" height="80" fill="#fff"/><circle cx="10" cy="-6" r="22" fill="#000"/></mask>
${crocusDefs(night)}
</defs>
<style>
.tw{animation:tw 7s ease-in-out infinite alternate}
@keyframes tw{to{opacity:.3}}
.sun{animation:sun 14s ease-in-out infinite alternate}
@keyframes sun{to{opacity:.85}}
.f1{animation:f1 90s linear -30s infinite}
.f2{animation:f2 120s linear -80s infinite}
@keyframes f1{from{transform:translate(-200px,150px)}to{transform:translate(1800px,90px)}}
@keyframes f2{from{transform:translate(-300px,250px)}to{transform:translate(1900px,200px)}}
.wing{animation:wing 4s ease-in-out infinite alternate;transform-box:fill-box;transform-origin:center}
@keyframes wing{to{transform:scaleY(.6)}}
.pt{animation:pt 16s linear infinite}
@keyframes pt{0%{transform:translate(0,0);opacity:0}15%{opacity:1}100%{transform:translate(60px,260px);opacity:0}}
@media (prefers-reduced-motion: reduce){.tw,.sun,.f1,.f2,.wing,.pt{animation:none}.f1{transform:translate(380px,110px)}.f2{transform:translate(1110px,210px)}}
</style>
<rect width="1600" height="900" fill="url(#sky)"/>
<g fill="#fff4c2">${stars}</g>
${sun}
${city(light)}
<path d="M0 640H1600V900H0Z" fill="url(#lawn)"/>
<path d="M-20 900Q520 700 820 690Q1150 680 1620 760V830Q1150 760 830 770Q560 780 160 900Z" fill="${night ? '#30364a' : '#5a5f70'}" opacity=".8"/>
${night ? '' : `<g fill="none" stroke="#c9cbd8" stroke-opacity=".7" stroke-width="3" stroke-linecap="round">${flock('f1', 0, 0, 5)}${flock('f2', 0, 0, 3)}</g>`}
${tree(90, 720, 1.25, 1, near)}${tree(300, 690, 0.8, 2, far)}${tree(1300, 690, 0.8, 3, far)}${tree(1510, 730, 1.3, 4, near)}
<g fill="#f3c6d8" opacity=".8">${[60, 210, 330, 1290, 1420, 1540].map((x, i) => `<circle class="pt" style="animation-delay:-${i * 3}s" cx="${x}" cy="${560 + (i % 3) * 30}" r="3.5"/>`).join('')}</g>
<g transform="translate(1110 735)">
<path d="M0 -6V-220" stroke="#3a4258" stroke-width="8"/>
<circle cy="-232" r="${night ? 48 : 0}" fill="#ffd36b" opacity=".18"/><rect x="-13" y="-247" width="26" height="30" rx="4" fill="${night ? '#ffd36b' : '#5b6478'}"/>
</g>
<g transform="translate(1180 760)">
<path d="M8 0V-30M120 0V-30M14 -26V-62M114 -26V-62" stroke="#3a2212" stroke-width="6"/>
<rect x="0" y="-36" width="130" height="10" rx="3" fill="#8b5a2b"/>
<rect x="6" y="-70" width="118" height="9" rx="3" fill="#8b5a2b"/><rect x="6" y="-56" width="118" height="9" rx="3" fill="#7a4a2a"/>
${night ? '' : '<g transform="translate(40 -36)"><path d="M-8 0V-40Q0 -50 8 -40V0Z" fill="#6a5a7a"/><path d="M-6 0H20V26" stroke="#3b3550" stroke-width="7" fill="none"/><path d="M6 -30L26 -14" stroke="#6a5a7a" stroke-width="5" stroke-linecap="round"/><circle cy="-52" r="10" fill="#e0c0a0"/><path d="M-10 -54Q0 -68 10 -54Z" fill="#9a8fa8"/></g>'}
${night ? '' : `<g transform="translate(160 -2)"><ellipse cx="0" cy="0" rx="10" ry="7" fill="#7a5a3c"/><circle cx="8" cy="-6" r="5" fill="#7a5a3c"/><path d="M12 -6L17 -5L12 -4Z" fill="#e3b23c"/></g>`}
</g>
${crocuses(input.fill)}
</svg>`
}

export const alt = 'A city park in soft morning light: the first crocuses bloom along the grass, blossom trees at the edges, a bench where someone feeds a sparrow by day, a lamp and birds flying home'
