import { hash } from '../cells'
import type { Backdrop } from '../types'

// Schwimmen on the desktop: an indoor pool in flat colours. Pennants under
// the ceiling, two big windows, a tiled wall, the teacher with a whistle on
// the deck, starting blocks, lane ropes and kids swimming with caps,
// Schwimmflügel, a kickboard or a noodle. The middle stays calm for the chat.
// At night the hall is dim, the windows show stars and the pool is empty.
// More context, more kids in the water.

const BLUE = '#0065ae'
const GREEN = '#68b022'
const YELLOW = '#dedc00'
const RED = '#c50c1f'
const MAGENTA = '#B5007C'
const GREY = '#4A4A4A'
const BRAND = [BLUE, GREEN, YELLOW, RED, MAGENTA] as const
const SKIN = ['#f2c9a0', '#d9a37a', '#a8714a'] as const
const WINGS = '#f28c28'

const r1 = (n: number): string => (Math.round(n * 10) / 10).toString()

// The lane ropes' heights; swimmers keep between them.
const ROPES = [580, 690, 810] as const
// Lanes: the water between the deck and the ropes.
const LANES = [535, 635, 750, 860] as const

// One lane rope: red floats near the walls, yellow and white between.
const rope = (y: number): string => {
  const out: string[] = []

  for (let x = 10; x < 1600; x += 22) {
    const color = x < 160 || x > 1440 ? RED : (x / 22) % 2 < 1 ? YELLOW : '#f4f8fb'
    out.push(`<ellipse cx="${x}" cy="${y}" rx="10" ry="7" fill="${color}"/>`)
  }

  return `<g class="bob">${out.join('')}</g>`
}

// A kid in the water: a cap, a face, an arm in the stroke, the splash behind.
// kind 0 crawl, 1 Schwimmflügel, 2 kickboard, 3 noodle. dir 1 swims right.
const swimmer = (x: number, y: number, seed: number, kind: number, dir: 1 | -1): string => {
  const h = hash(seed)
  const skin = SKIN[h % SKIN.length] as string
  const cap = BRAND[(h >>> 4) % BRAND.length] as string
  const back = x - dir * 46
  const extra =
    kind === 1
      ? `<rect x="${x - 34}" y="${y - 6}" width="18" height="24" rx="9" fill="${WINGS}"/><rect x="${x + 16}" y="${y - 6}" width="18" height="24" rx="9" fill="${WINGS}"/>`
      : kind === 2
        ? `<rect x="${x + dir * 30 - 22}" y="${y + 2}" width="44" height="16" rx="7" fill="${BLUE}"/>`
        : kind === 3
          ? `<rect x="${x - 70}" y="${y + 10}" width="140" height="14" rx="7" fill="${MAGENTA}"/>`
          : `<path d="M${x - dir * 6} ${y + 4}Q${x + dir * 20} ${y - 40} ${x + dir * 46} ${y + 2}" stroke="${skin}" stroke-width="9" fill="none" stroke-linecap="round"/>`

  return `<g class="swim">
<ellipse cx="${back}" cy="${y + 12}" rx="34" ry="8" fill="#ffffff" opacity=".55"/>
<circle cx="${back - dir * 22}" cy="${y + 4}" r="5" fill="#ffffff" opacity=".7"/>
<circle cx="${x}" cy="${y}" r="17" fill="${skin}"/>
<path d="M${x - 18} ${y - 2}C${x - 18} ${y - 24} ${x + 18} ${y - 24} ${x + 18} ${y - 2}Z" fill="${cap}"/>
${extra}
<ellipse cx="${x}" cy="${y + 16}" rx="30" ry="6" fill="#bfe9fa" opacity=".6"/>
</g>`
}

// The teacher on the deck: track suit, cap, whistle in the mouth, one arm up.
const teacher = (x: number, y: number): string => `<g>
<path d="M${x - 10} ${y - 60}L${x - 14} ${y}M${x + 10} ${y - 60}L${x + 14} ${y}" stroke="#1f3550" stroke-width="12" stroke-linecap="round"/>
<rect x="${x - 24}" y="${y - 120}" width="48" height="66" rx="14" fill="${BLUE}"/>
<path d="M${x - 24} ${y - 96}H${x + 24}" stroke="#ffffff" stroke-width="4"/>
<path d="M${x + 20} ${y - 112}L${x + 44} ${y - 150}M${x - 20} ${y - 112}L${x - 34} ${y - 70}" stroke="#d9a37a" stroke-width="10" stroke-linecap="round"/>
<circle cx="${x}" cy="${y - 142}" r="21" fill="#d9a37a"/>
<path d="M${x - 22} ${y - 146}C${x - 22} ${y - 172} ${x + 22} ${y - 172} ${x + 22} ${y - 146}H${x + 34}V${y - 152}H${x - 22}Z" fill="${RED}"/>
<path d="M${x - 10} ${y - 132}L${x - 2} ${y - 112}" stroke="${GREY}" stroke-width="2"/>
<circle cx="${x + 10}" cy="${y - 132}" r="6" fill="${YELLOW}" stroke="${GREY}" stroke-width="2"/>
<g class="note" fill="${YELLOW}"><path d="M${x + 40} ${y - 170}v-26l14 -4v26" stroke="${YELLOW}" stroke-width="3" fill="none"/><circle cx="${x + 36}" cy="${y - 170}" r="5"/><circle cx="${x + 50}" cy="${y - 174}" r="5"/></g>
</g>`

// A big window with the sky: clouds by day, stars and the moon by night.
const hallWindow = (x: number, night: boolean, seed: number): string => {
  const sky = night ? '#13233d' : '#8cc8ee'
  const inside = night
    ? Array.from({ length: 22 }, (_, i) => {
        const h = hash(seed * 100 + i)

        return `<circle cx="${x + 10 + (h % 380)}" cy="${130 + ((h >>> 10) % 220)}" r="${r1(1 + ((h >>> 20) % 3) * 0.6)}" fill="#fff4c2"${i % 4 === 0 ? ' class="tw"' : ''}/>`
      }).join('') + (seed === 2 ? `<circle cx="${x + 300}" cy="190" r="28" fill="#fff4c2"/><circle cx="${x + 314}" cy="180" r="25" fill="${sky}"/>` : '')
    : `<g fill="#ffffff" opacity=".9" class="cl"><ellipse cx="${x + 120}" cy="200" rx="60" ry="20"/><ellipse cx="${x + 150}" cy="186" rx="34" ry="22"/><ellipse cx="${x + 290}" cy="290" rx="50" ry="16"/></g>`

  return `<g>
<rect x="${x}" y="120" width="400" height="240" fill="${sky}"/>
${inside}
<path d="M${x + 100} 120V360M${x + 200} 120V360M${x + 300} 120V360M${x} 240H${x + 400}" stroke="${GREY}" stroke-width="6"/>
<rect x="${x}" y="120" width="400" height="240" fill="none" stroke="${GREY}" stroke-width="10"/>
</g>`
}

// Pennants on a string under the ceiling, in the brand colours.
const pennants = (): string => {
  const out: string[] = []

  for (let i = 0; i < 40; i += 1) {
    const x = 20 + i * 40
    const sag = 14 * Math.sin(((i % 10) / 10) * Math.PI)
    out.push(`<path d="M${x} ${r1(78 + sag)}h28l-14 30z" fill="${BRAND[i % BRAND.length]}"/>`)
  }

  return `<path d="M0 78${Array.from({ length: 4 }, (_, k) => `Q${k * 400 + 200} 106 ${(k + 1) * 400} 78`).join('')}" stroke="#d0d6dc" stroke-width="2" fill="none"/><g class="flag">${out.join('')}</g>`
}

export const backdrop: Backdrop = ({ fill, local }) => {
  const night = local !== null && (local.hour >= 19 || local.hour < 7)
  // Swimmers sit left and right of the middle, so the chat stays calm.
  const spots: [number, number][] = [
    [180, 0], [1380, 0], [360, 1], [1240, 1], [120, 2], [1480, 2], [520, 0], [1080, 2], [300, 2], [1300, 1],
  ]
  const count = night ? 0 : Math.min(spots.length, 4 + Math.round(fill / 16))
  const kids = spots
    .slice(0, count)
    .map(([x, lane], i) => swimmer(x, (LANES[lane + 1] as number) - 30, i * 13 + 5, i % 4, lane % 2 === 0 ? 1 : -1))
    .join('')

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1600 900" preserveAspectRatio="xMidYMid slice">
<defs>
<pattern id="tiles" width="40" height="40" patternUnits="userSpaceOnUse"><rect width="40" height="40" fill="${night ? '#4f5f6b' : '#d7ecf4'}"/><path d="M40 0V40H0" stroke="${night ? '#42515c' : '#bcd9e6'}" stroke-width="2" fill="none"/></pattern>
<linearGradient id="water" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${night ? '#123f60' : '#2aa3d8'}"/><stop offset="1" stop-color="${night ? '#0a2a44' : '#126ea0'}"/></linearGradient>
</defs>
<style>
.rip{animation:rip 14s linear infinite alternate}
@keyframes rip{to{transform:translateX(-60px)}}
.bob{animation:bob 4s ease-in-out infinite alternate}
@keyframes bob{to{transform:translateY(3px)}}
.swim{animation:bob 2.4s ease-in-out infinite alternate}
.note{animation:note 6s ease-in-out infinite}
@keyframes note{0%,70%,100%{opacity:0}78%,92%{opacity:1}}
.cl{animation:cl 90s linear infinite alternate}
@keyframes cl{to{transform:translateX(40px)}}
.tw{animation:tw 6s ease-in-out infinite alternate}
@keyframes tw{to{opacity:.3}}
.flag{animation:bob 7s ease-in-out infinite alternate}
@media (prefers-reduced-motion: reduce){.rip,.bob,.swim,.note,.cl,.tw,.flag{animation:none}}
</style>
<rect width="1600" height="440" fill="url(#tiles)"/>
<rect width="1600" height="70" fill="${night ? '#1e242b' : '#3d4650'}"/>
${[200, 600, 1000, 1400].map(x => `<rect x="${x - 40}" y="60" width="80" height="10" rx="4" fill="${night ? '#5b636d' : '#fff1b8'}"/>`).join('')}
${pennants()}
${hallWindow(60, night, 1)}${hallWindow(1140, night, 2)}
<circle cx="800" cy="170" r="34" fill="#ffffff" stroke="${GREY}" stroke-width="6"/>
<path d="M800 170V146M800 170L816 180" stroke="${GREY}" stroke-width="5" stroke-linecap="round"/>
<g>${[GREEN, YELLOW, RED, MAGENTA].map((c, i) => `<circle cx="${761 + i * 26}" cy="230" r="9" fill="${c}"/>`).join('')}</g>
<circle cx="520" cy="210" r="34" fill="none" stroke="${RED}" stroke-width="16"/>
<circle cx="520" cy="210" r="34" fill="none" stroke="#ffffff" stroke-width="16" stroke-dasharray="18 35.4"/>
<rect x="0" y="440" width="1600" height="66" fill="${night ? '#5e6a74' : '#e6eef2'}"/>
<path d="M0 506H1600" stroke="${night ? '#3c4650' : '#b3c4cf'}" stroke-width="6"/>
${[1300, 1380, 1460].map((x, i) => `<g><rect x="${x}" y="458" width="56" height="40" rx="4" fill="${GREY}"/><text x="${x + 28}" y="487" font-family="sans-serif" font-size="22" font-weight="bold" fill="#ffffff" text-anchor="middle">${i + 1}</text></g>`).join('')}
${[GREEN, YELLOW, MAGENTA].map((c, i) => `<rect x="${980 + i * 18}" y="${470 - i * 6}" width="64" height="12" rx="4" fill="${c}" opacity="${night ? 0.6 : 1}"/>`).join('')}
${night ? '' : teacher(230, 500)}
<rect x="0" y="506" width="1600" height="394" fill="url(#water)"/>
<g class="rip" stroke="${night ? '#3f6f92' : '#8fdcf5'}" stroke-width="3" fill="none" opacity=".6">${Array.from({ length: 26 }, (_, i) => {
    const h = hash(i * 7 + 2)
    const x = h % 1600
    const y = 530 + ((h >>> 10) % 360)

    return `<path d="M${x} ${y}q15 -8 30 0t30 0"/>`
  }).join('')}</g>
${ROPES.map(rope).join('')}
${kids}
${night ? '<rect width="1600" height="900" fill="#0b1426" opacity=".35"/>' : ''}
</svg>`
}

// What the desktop backdrop shows, for screen readers.
export const alt = 'Schwimmen: Hallenbad mit Leinen zwischen den Bahnen, Kinder schwimmen mit Badehauben, Schwimmflügeln, Brett und Schwimmnudel, die Lehrerin mit Pfeife am Beckenrand'
