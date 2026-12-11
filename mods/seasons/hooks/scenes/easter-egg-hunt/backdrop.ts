import { hash } from '../cells'
import type { Backdrop } from '../types'
import { isNight } from './band'

// Easter egg hunt on the desktop: a spring garden with a blossom tree, a
// picket fence and a shed; coloured eggs lie in the grass, the Osterhase
// sits by the shed and two kids hunt with baskets. At night the kids are
// gone and the moon is out. Slow CSS motion only.

const r1 = (n: number): number => Math.round(n * 10) / 10

const EGGS = ['#d7263d', '#e3b23c', '#9fd8ef', '#c45ab3', '#f29ac0', '#7fd36b']

// One egg with a white zigzag band, at x,y, tilted a little.
const egg = (x: number, y: number, color: string, tilt: number, s = 1): string =>
  `<g transform="translate(${r1(x)} ${r1(y)}) rotate(${tilt}) scale(${s})"><ellipse rx="11" ry="14" fill="${color}"/><use href="#zz"/></g>`

// The blossom tree: a trunk with two branches and round pink crowns, a few
// green leaf circles behind them.
const tree = (x: number, base: number): string => {
  const circles: { cx: number; cy: number; r: number }[] = []

  for (let i = 0; i < 16; i += 1) {
    const h = hash(i * 13 + 2)

    circles.push({ cx: x + ((h % 300) - 150), cy: base - 330 + ((h >>> 9) % 160) - 60, r: 46 + ((h >>> 18) % 30) })
  }

  const draw = (keep: (i: number) => boolean, fill: (i: number) => string): string =>
    circles
      .filter((_, i) => keep(i))
      .map((c, i) => `<circle cx="${r1(c.cx)}" cy="${r1(c.cy)}" r="${c.r}" fill="${fill(i)}"/>`)
      .join('')
  // Leaves first, so the pink blossoms sit in front.
  const crowns =
    draw(i => i % 4 === 3, () => '#2f6b45') + draw(i => i % 4 !== 3, i => ['#c98aa8', '#e3a9c2', '#f0c4d6'][i % 3] as string)

  // White blooms, each inside one of the pink crown circles.
  let blooms = ''
  for (let i = 0; i < 40; i += 1) {
    const h = hash(i * 7 + 77)
    const c = circles.filter((_, j) => j % 4 !== 3)[h % 12] ?? { cx: x, cy: base - 330, r: 40 }
    const angle = ((h >>> 6) % 360) * (Math.PI / 180)
    const d = (((h >>> 15) % 80) / 100) * c.r

    blooms += `<circle cx="${r1(c.cx + Math.cos(angle) * d)}" cy="${r1(c.cy + Math.sin(angle) * d)}" r="${2 + ((h >>> 20) % 3)}"/>`
  }

  // Petals on the grass under the tree.
  let petals = ''
  for (let i = 0; i < 18; i += 1) {
    const h = hash(i * 5 + 300)
    petals += `<ellipse cx="${r1(x + (h % 360) - 180)}" cy="${r1(base + 10 + ((h >>> 9) % 60))}" rx="3" ry="2"/>`
  }

  return `<path d="M${x - 16} ${base}C${x - 10} ${base - 120} ${x - 14} ${base - 200} ${x} ${base - 260}C${x + 12} ${base - 200} ${x + 10} ${base - 120} ${x + 18} ${base}Z" fill="#4a2e1a"/>
<path d="M${x - 4} ${base - 170}Q${x - 70} ${base - 220} ${x - 110} ${base - 290}M${x + 6} ${base - 190}Q${x + 70} ${base - 240} ${x + 120} ${base - 300}" stroke="#4a2e1a" stroke-width="10" fill="none" stroke-linecap="round"/>
<g class="sway">${crowns}<g fill="#fff4f8" opacity=".85">${blooms}</g></g>
<g fill="#f0c4d6" opacity=".7">${petals}</g>`
}

// A kid seen from the side: hair, face, top, legs and a basket with eggs.
const kid = (x: number, y: number, top: string, hair: string, flip: boolean, cls: string): string => `<g transform="translate(${x} ${y})${flip ? ' scale(-1 1)' : ''}"><g class="${cls}">
<ellipse cx="0" cy="4" rx="34" ry="6" fill="#123018" opacity=".35"/>
<path d="M-8 -40L-12 0M8 -40L12 0" stroke="#2a3048" stroke-width="9" stroke-linecap="round"/>
<path d="M-22 -40L-14 -100H14L22 -40Z" fill="${top}"/>
<path d="M12 -92Q30 -72 34 -58" stroke="${top}" stroke-width="9" stroke-linecap="round" fill="none"/>
<circle cx="0" cy="-118" r="20" fill="#e8c4a2"/>
<path d="M-21 -116Q-22 -142 0 -142Q20 -142 21 -122Q8 -132 -6 -126Q-14 -120 -21 -116Z" fill="${hair}"/>
<circle cx="9" cy="-118" r="2.5" fill="#2a2a2a"/>
<g transform="translate(40 -48)"><path d="M-18 0Q0 -30 18 0" stroke="#8a5a2c" stroke-width="3.5" fill="none"/>
${egg(-8, -2, '#e3b23c', -15, 0.75)}${egg(6, -4, '#c45ab3', 12, 0.75)}
<path d="M-22 0H22L16 22H-16Z" fill="#a8763e"/><path d="M-20 7H20M-18 14H18" stroke="#7a5228" stroke-width="2"/></g>
</g></g>`

// The Osterhase sitting up, facing left, ears up.
const bunny = (x: number, y: number): string => `<g transform="translate(${x} ${y})"><g class="hop">
<ellipse cx="0" cy="6" rx="58" ry="9" fill="#123018" opacity=".35"/>
<ellipse cx="6" cy="-38" rx="44" ry="42" fill="#c9a27a"/>
<circle cx="48" cy="-22" r="14" fill="#f4efe6"/>
<ellipse cx="-22" cy="-2" rx="22" ry="9" fill="#b58d66"/>
<g class="ears"><ellipse cx="-30" cy="-138" rx="11" ry="40" fill="#c9a27a" transform="rotate(-10 -30 -138)"/><ellipse cx="-30" cy="-136" rx="5" ry="30" fill="#e8a3c0" transform="rotate(-10 -30 -136)"/>
<ellipse cx="-6" cy="-136" rx="11" ry="40" fill="#c9a27a" transform="rotate(12 -6 -136)"/><ellipse cx="-6" cy="-134" rx="5" ry="30" fill="#e8a3c0" transform="rotate(12 -6 -134)"/></g>
<circle cx="-22" cy="-86" r="30" fill="#c9a27a"/>
<circle cx="-34" cy="-92" r="4" fill="#2a2a2a"/><circle cx="-50" cy="-80" r="4" fill="#d77a8c"/>
<path d="M-50 -76l-14 -3M-50 -74l-14 4" stroke="#f4efe6" stroke-width="1.5"/>
<path d="M-26 -58L-8 -20" stroke="#b58d66" stroke-width="10" stroke-linecap="round"/>
${egg(-30, -24, '#9fd8ef', -20, 1.1)}
</g></g>`

// A butterfly; its wings beat slowly.
const butterfly = (x: number, y: number, color: string, delay: number): string => `<g transform="translate(${x} ${y})"><g class="fly" style="animation-delay:-${delay}s">
<g class="wing"><path d="M0 0C-20 -26 -34 -10 -24 2C-30 12 -14 20 0 4Z" fill="${color}"/><path d="M0 0C20 -26 34 -10 24 2C30 12 14 20 0 4Z" fill="${color}"/></g>
<path d="M0 -8V8" stroke="#2a2a2a" stroke-width="3" stroke-linecap="round"/></g></g>`

// Twelve short sun rays around (1380, 150).
const rays = (): string => {
  let d = ''

  for (let i = 0; i < 12; i += 1) {
    const a = (i * Math.PI) / 6
    d += `M${r1(1380 + Math.cos(a) * 66)} ${r1(150 + Math.sin(a) * 66)}L${r1(1380 + Math.cos(a) * 88)} ${r1(150 + Math.sin(a) * 88)}`
  }

  return d
}

const stars = (): string => {
  let out = ''

  for (let i = 0; i < 70; i += 1) {
    const h = hash(i + 11)
    out += `<circle cx="${h % 1600}" cy="${(h >>> 11) % 520}" r="${1 + ((h >>> 21) % 3) * 0.5}"${i % 4 === 0 ? ' class="tw"' : ''}/>`
  }

  return `<g fill="#fff4c2">${out}</g>`
}

// Eggs in the lawn, mostly towards the edges and the bottom.
// The fuller the context, the more eggs are hidden.
const lawnEggs = (fill: number): string => {
  const count = 14 + Math.round(Math.min(100, Math.max(0, fill)) / 5)
  let out = ''

  for (let i = 0; i < count; i += 1) {
    const h = hash(i * 23 + 501)
    const side = i % 3
    const x0 = side === 0 ? 30 + (h % 470) : side === 1 ? 1100 + (h % 470) : 520 + (h % 560)
    const y = side === 2 ? 840 + ((h >>> 10) % 31) : 730 + ((h >>> 10) % 141)
    // Keep clear of the chick at (1530, 760).
    const x = x0 > 1470 && y < 800 ? x0 - 110 : x0

    out += egg(x, y, EGGS[(h >>> 4) % EGGS.length] as string, ((h >>> 16) % 50) - 25, 0.9 + (y - 730) / 400)
  }

  return out
}

// Tulips along the foot of the fence.
const tulips = (): string => {
  let stems = ''
  let cups = ''

  for (let x = 20; x < 1600; x += 34) {
    const h = hash(x)
    if (h % 4 === 0 || (x > 1290 && x < 1510)) {
      continue
    }
    const tall = 26 + (h >>> 8) % 18
    const y = 712 - tall

    stems += `M${x} 714V${y}`
    cups += `<path d="M${x - 8} ${y}Q${x - 9} ${y - 18} ${x - 4} ${y - 16}L${x} ${y - 10}L${x + 4} ${y - 16}Q${x + 9} ${y - 18} ${x + 8} ${y}Q${x} ${y + 6} ${x - 8} ${y}Z" fill="${['#d7263d', '#e3b23c', '#f29ac0', '#c45ab3'][(h >>> 4) % 4]}"/>`
  }

  return `<path d="${stems}" stroke="#3f8a45" stroke-width="3"/>${cups}`
}

export const backdrop: Backdrop = input => {
  const night = isNight(input.local)
  const skyTop = night ? '#0d1226' : '#35598a'
  const skyLow = night ? '#29324e' : '#8fb0d4'
  const grassTop = night ? '#24502c' : '#3a7a3f'
  const grassLow = night ? '#183a20' : '#24552b'

  const sky = night
    ? `${stars()}<circle cx="1380" cy="140" r="44" fill="#f4ecd0" mask="url(#cres)"/>`
    : `<circle cx="1380" cy="150" r="190" fill="url(#glow)"/><g class="sun"><circle cx="1380" cy="150" r="52" fill="#ffd36b"/>
<path d="${rays()}" stroke="#ffd36b" stroke-width="6" stroke-linecap="round" opacity=".8"/></g>
<g class="drift" fill="#c9d3e6" opacity=".35"><ellipse cx="260" cy="160" rx="120" ry="30"/><ellipse cx="320" cy="140" rx="70" ry="34"/>
<ellipse cx="900" cy="90" rx="140" ry="26"/><ellipse cx="960" cy="74" rx="70" ry="28"/><ellipse cx="1180" cy="300" rx="90" ry="20"/></g>`

  // Picket fence: one picket in a pattern tile, on two rails.
  const fence = `<rect y="648" width="1600" height="8" fill="#cfd8e3"/><rect y="684" width="1600" height="8" fill="#cfd8e3"/><rect y="620" width="1600" height="94" fill="url(#pk)"/>`

  const shed = `<g transform="translate(1300 714)"><path d="M-10 -150L100 -230L210 -150Z" fill="#a33a3a"/><rect y="-150" width="200" height="150" fill="#7a4a2a"/>
<path d="M0 -112H200M0 -74H200M0 -36H200" stroke="#5e3820" stroke-width="2"/>
<rect x="30" y="-104" width="58" height="104" fill="#3a2212"/><circle cx="78" cy="-50" r="4" fill="#e3b23c"/>
<rect x="120" y="-110" width="52" height="44" fill="#ffd36b" opacity="${night ? 0.95 : 0.75}"/><path d="M146 -110V-66M120 -88H172" stroke="#4a2c14" stroke-width="4"/>
<path d="M90 -196a10 13 0 1 0 20 0a10 13 0 1 0 -20 0" fill="#e3b23c"/></g>`

  const chick = `<g transform="translate(1530 760)"><ellipse rx="22" ry="18" fill="#f4e04a"/><circle cx="-14" cy="-20" r="13" fill="#f4e04a"/>
<path d="M-26 -20l-10 3l10 3Z" fill="#ff8c1a"/><circle cx="-17" cy="-23" r="2" fill="#2a2a2a"/>
<path d="M-24 6Q0 -4 24 6L18 22H-18Z" fill="#f6f2e8"/><path d="M-24 6l8 -8l8 8l8 -8l8 8l8 -8l8 8" stroke="#f6f2e8" stroke-width="4" fill="none"/></g>`

  const people = night
    ? ''
    : `${kid(320, 860, '#d7263d', '#6a3b1e', false, 'walk')}${kid(1060, 880, '#2e8b57', '#e3b23c', true, 'walk2')}
${butterfly(140, 560, '#e3b23c', 0)}${butterfly(1490, 520, '#9fd8ef', 3)}`

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1600 900" preserveAspectRatio="xMidYMid slice">
<defs>
<linearGradient id="sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${skyTop}"/><stop offset=".55" stop-color="${skyLow}"/><stop offset=".72" stop-color="${night ? skyLow : '#c4d7df'}"/></linearGradient>
<mask id="cres"><rect width="1600" height="900" fill="#fff"/><circle cx="1398" cy="130" r="40" fill="#000"/></mask>
<linearGradient id="lawn" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${grassTop}"/><stop offset="1" stop-color="${grassLow}"/></linearGradient>
<radialGradient id="glow"><stop offset="0" stop-color="#ffe9a8" stop-opacity=".45"/><stop offset="1" stop-color="#ffe9a8" stop-opacity="0"/></radialGradient>
<pattern id="pk" width="40" height="94" patternUnits="userSpaceOnUse"><path d="M12 94V12L20 0L28 12V94Z" fill="#e6eef5"/></pattern>
<pattern id="gr" width="60" height="40" patternUnits="userSpaceOnUse"><path d="M6 40l4 -14M10 40l-2 -10M30 30l3 -12M34 30l-3 -9M48 40l2 -13M52 40l-3 -8" stroke="#5fa35a" stroke-width="2" opacity="${night ? 0.35 : 0.6}" fill="none"/></pattern>
<path id="zz" d="M-11 0l4 -4l4 4l4 -4l4 4l4 -4l4 4" stroke="#fff" stroke-width="2.5" fill="none" opacity=".85"/>
</defs>
<style>
.sun{animation:pulse 10s ease-in-out infinite alternate}
@keyframes pulse{to{opacity:.85}}
.drift{animation:drift 60s ease-in-out infinite alternate}
@keyframes drift{to{transform:translateX(70px)}}
.sway{animation:sway 12s ease-in-out infinite alternate;transform-origin:170px 700px}
@keyframes sway{to{transform:rotate(.8deg)}}
.hop{animation:hop 6s ease-in-out infinite}
@keyframes hop{0%,70%,100%{transform:translateY(0)}80%{transform:translateY(-22px)}90%{transform:translateY(0)}}
.ears{animation:ears 8s ease-in-out infinite alternate;transform-origin:-18px -100px}
@keyframes ears{to{transform:rotate(-4deg)}}
.walk{animation:walk 7s ease-in-out infinite alternate}
@keyframes walk{from{transform:rotate(-2deg)}to{transform:rotate(2deg)}}
.walk2{animation:walk 9s ease-in-out infinite alternate}
.fly{animation:fly 16s ease-in-out infinite alternate}
@keyframes fly{50%{transform:translate(30px,-24px)}to{transform:translate(60px,8px)}}
.wing{animation:wing 4s ease-in-out infinite}
@keyframes wing{50%{transform:scaleX(.45)}}
.tw{animation:tw 6s ease-in-out infinite alternate}
@keyframes tw{to{opacity:.3}}
@media (prefers-reduced-motion: reduce){.sun,.drift,.sway,.hop,.ears,.walk,.walk2,.fly,.wing,.tw{animation:none}}
</style>
<rect width="1600" height="900" fill="url(#sky)"/>
${sky}
<path d="M0 600Q260 520 520 590T1040 580T1600 570V720H0Z" fill="${night ? '#1d3a2c' : '#2d5a45'}" opacity=".8"/>
<path d="M0 640Q300 600 640 636T1280 626T1600 620V720H0Z" fill="${night ? '#20452e' : '#2f6b45'}"/>
<path d="M0 640Q40 610 80 636Q120 606 160 634Q200 612 240 638V714H0Z M1180 640Q1230 608 1280 640V714H1180Z" fill="#245c32"/>
${fence}
${tree(170, 712)}
${shed}
<rect y="700" width="1600" height="200" fill="url(#lawn)"/>
<rect y="700" width="1600" height="200" fill="url(#gr)"/>
${tulips()}
${lawnEggs(input.fill)}
${chick}
${bunny(1200, 840)}
${people}
</svg>`
}

export const alt =
  'An Easter egg hunt in a spring garden: a blossom tree, a picket fence and a shed, coloured eggs in the grass, the Easter bunny by the shed, and kids with baskets by day'
