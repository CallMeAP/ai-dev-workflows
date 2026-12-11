// The Christmas market on the desktop: wooden stalls along the bottom, a
// carousel, a small brass band, people strolling, steam from the Glühwein.
// Motion is slow CSS only; with reduced motion everything rests in place.
import { hash } from '../cells'
import type { Backdrop } from '../types'

const BULBS = ['#d7263d', '#2e8b57', '#e3b23c', '#9fd8ef', '#c45ab3']
const r1 = (n: number): number => Math.round(n * 10) / 10

const STYLE = `<style>
.tw{animation:tw 7s ease-in-out infinite alternate}
.tw2{animation:tw 7s ease-in-out -3.5s infinite alternate}
@keyframes tw{to{opacity:.35}}
.bl{animation:bl 7s ease-in-out infinite alternate}
.bl2{animation:bl 7s ease-in-out -3.5s infinite alternate}
@keyframes bl{to{opacity:.45}}
.st{animation:st 9s ease-out infinite;opacity:0}
@keyframes st{0%{opacity:0;transform:translateY(0)}30%{opacity:.5}100%{opacity:0;transform:translateY(-70px)}}
.sw{transform-box:fill-box;transform-origin:50% 0;animation:sw 6s ease-in-out infinite alternate}
@keyframes sw{from{transform:rotate(-4deg)}to{transform:rotate(4deg)}}
.bob{animation:bob 5s ease-in-out infinite alternate}
@keyframes bob{to{transform:translateY(14px)}}
.spin{animation:spin 18s ease-in-out infinite alternate}
@keyframes spin{from{transform:translateX(-24px)}to{transform:translateX(24px)}}
.nt{animation:nt 24s linear infinite;opacity:0}
@keyframes nt{0%,55%{opacity:0;transform:translateY(0)}62%{opacity:.85}90%{opacity:0;transform:translateY(-90px)}100%{opacity:0}}
.wr{animation:wr 140s linear infinite}
.wl{animation:wl 170s linear infinite}
@keyframes wr{from{transform:translateX(-200px)}to{transform:translateX(1800px)}}
@keyframes wl{from{transform:translateX(1800px)}to{transform:translateX(-200px)}}
@media (prefers-reduced-motion: reduce){
.tw,.tw2,.bl,.bl2,.sw,.bob,.spin,.wr,.wl{animation:none}
.st{animation:none;opacity:.3}
.nt{animation:none;opacity:0}
}
</style>`

// Stars in the upper sky, a few of them twinkling.
const stars = (): string =>
  Array.from({ length: 70 }, (_, i) => {
    const h = hash(i * 3 + 101)
    const cls = i % 4 === 0 ? ' class="tw"' : i % 4 === 1 ? ' class="tw2"' : ''

    return `<circle cx="${h % 1600}" cy="${(h >>> 11) % 470}" r="${1 + ((h >>> 21) % 3) * 0.4}"${cls}/>`
  }).join('')

// Rooftops and a church far behind the market, with a few lit windows.
const town = (): string => {
  let roofs = 'M0 640 '
  const windows: string[] = []

  for (let x = 0; x < 1600; x += 80) {
    const h = hash(x + 5)
    const top = 560 + (h % 50)

    roofs += `L${x} ${top} L${x + 40} ${top - 30 - (h >>> 8) % 20} L${x + 80} ${top} `
    if (h % 3 === 0) {
      windows.push(`<rect x="${x + 30}" y="${top + 20}" width="9" height="12"/>`)
    }
  }
  roofs += 'L1600 800 L0 800 Z'

  const church = `<path d="M1190 800 V470 L1230 430 L1270 470 V800 Z M1214 434 L1230 300 L1246 434 Z" />`

  return `<g fill="#171d33">${church}<path d="${roofs}"/></g>
<g fill="#ffd36b" opacity=".4">${windows.join('')}<rect x="1222" y="480" width="16" height="30" rx="8"/></g>`
}

// A sagging string of lights between two points.
const garland = (x1: number, y1: number, x2: number, y2: number, sag: number, seed: number): string => {
  const mx = (x1 + x2) / 2
  const my = (y1 + y2) / 2 + sag
  const bulbs: string[] = []

  for (let i = 1; i < 18; i += 1) {
    const t = i / 18
    const x = (1 - t) * (1 - t) * x1 + 2 * (1 - t) * t * mx + t * t * x2
    const y = (1 - t) * (1 - t) * y1 + 2 * (1 - t) * t * my + t * t * y2
    const cls = i % 2 === 0 ? 'bl' : 'bl2'

    bulbs.push(`<circle cx="${r1(x)}" cy="${r1(y + 5)}" r="4.5" fill="${BULBS[(i + seed) % 5]}" class="${cls}"/>`)
  }

  return `<path d="M${x1} ${y1} Q${mx} ${r1(my * 2 - (y1 + y2) / 2)} ${x2} ${y2}" fill="none" stroke="#3a3346" stroke-width="2"/>${bulbs.join('')}`
}

// A heart-shaped Lebkuchen with white icing, centred on 0,0.
const HEART = 'M0 10 C-18 -2 -16 -18 -6 -18 C-2 -18 0 -14 0 -12 C0 -14 2 -18 6 -18 C16 -18 18 -2 0 10 Z'

const wares = (kind: string): string => {
  if (kind === 'heart') {
    return [30, 70, 110, 150]
      .map((x, i) => `<g class="sw" style="animation-delay:-${i * 1.5}s"><line x1="${x}" y1="108" x2="${x}" y2="${122 + (i % 2) * 8}" stroke="#4a2c14"/><g transform="translate(${x} ${140 + (i % 2) * 8})"><path d="${HEART}" fill="${i % 2 ? '#9a5a2a' : '#b5672e'}" stroke="#f4ead8" stroke-width="1.6"/><circle r="2.5" cy="-4" fill="${BULBS[i]}"/></g></g>`)
      .join('')
  }
  if (kind === 'punsch') {
    return [36, 66, 96, 126, 156]
      .map((x, i) => `<rect x="${x - 8}" y="150" width="16" height="15" rx="3" fill="${i % 2 ? '#d7263d' : '#2e8b57'}"/><path d="M${x + 8} 153 q7 4 0 9" fill="none" stroke="${i % 2 ? '#d7263d' : '#2e8b57'}" stroke-width="2"/>`)
      .join('')
  }
  if (kind === 'maroni') {
    const nuts = Array.from({ length: 14 }, (_, i) => `<circle cx="${60 + (i % 7) * 11}" cy="${158 - Math.floor(i / 7) * 7}" r="5" fill="#6b3a1a"/>`).join('')

    return `<rect x="135" y="130" width="36" height="34" rx="6" fill="#2b2b2b"/><circle cx="153" cy="160" r="9" fill="#ff8c1a" class="bl"/>${nuts}`
  }

  return [30, 55, 80, 105, 130, 155]
    .map((x, i) => `<rect x="${x - 4}" y="${140 - (i % 3) * 6}" width="8" height="${25 + (i % 3) * 6}" fill="#f4ead8"/><ellipse cx="${x}" cy="${134 - (i % 3) * 6}" rx="3" ry="6" fill="#ffb347" class="${i % 2 ? 'bl' : 'bl2'}"/>`)
    .join('')
}

// One wooden stall, 190 wide, its base on y=200 of its own group.
const stall = (x: number, sign: string, kind: string, snow: number, seed: number): string => {
  const stripes = Array.from({ length: 10 }, (_, i) => `<rect x="${-10 + i * 21}" y="60" width="21" height="16" fill="${i % 2 ? '#f4ead8' : '#a33a3a'}"/>`).join('')
  const lights = Array.from({ length: 10 }, (_, i) => `<circle cx="${i * 21}" cy="77" r="4" fill="${BULBS[(i + seed) % 5]}" class="${i % 2 ? 'bl' : 'bl2'}"/>`).join('')
  const steam =
    kind === 'punsch'
      ? [60, 95, 130].map((sx, i) => `<path class="st" style="animation-delay:-${i * 3}s" d="M${sx} 40 q-10 -18 0 -36 q10 -18 0 -36" fill="none" stroke="#dfe6ef" stroke-width="5" stroke-linecap="round"/>`).join('')
      : ''

  return `<g transform="translate(${x} 590)">${steam}
<path d="M-14 62 L95 0 L204 62 Z" fill="#7d2a2a"/><path d="M-14 62 L95 0 L204 62 L196 62 L95 ${snow} L-6 62 Z" fill="#e6eef5"/>
${stripes}
<rect x="0" y="76" width="190" height="124" fill="#7a4a2a"/>${lights}
<rect x="12" y="104" width="166" height="62" fill="#ffd36b" opacity=".85"/><rect x="12" y="104" width="166" height="62" fill="#ff9a3c" opacity=".35"/>
<rect x="40" y="82" width="110" height="20" rx="3" fill="#4a2c14"/>
<text x="95" y="97" text-anchor="middle" font-family="Georgia, serif" font-size="15" fill="#e3b23c">${sign}</text>
${wares(kind)}
<rect x="4" y="164" width="182" height="10" fill="#4a2c14"/>
<path d="M0 180 H190 M0 190 H190" stroke="#5e3a20" stroke-width="2"/>
<path d="M-12 200 Q95 ${192 - snow / 3} 202 200 Z" fill="#e6eef5"/>
</g>`
}

// A small horse with its brass pole, centred on 0,0.
const horse = (fill: string, saddle: string): string =>
  `<line x1="0" y1="-90" x2="0" y2="40" stroke="#e3b23c" stroke-width="3"/>
<path d="M-26 0 Q-24 -12 -10 -12 L12 -12 Q18 -26 26 -28 L32 -24 L30 -18 Q34 -12 32 -8 L24 -10 Q22 0 16 4 L16 20 L11 20 L10 6 L-12 6 L-14 20 L-19 20 L-18 4 Q-26 6 -30 14 Q-32 6 -26 0 Z" fill="${fill}"/>
<rect x="-6" y="-14" width="14" height="8" rx="2" fill="${saddle}"/>`

const carousel = (): string => {
  const cx = 1040
  const panels = Array.from({ length: 8 }, (_, i) => {
    const a = -150 + i * 37.5
    const b = a + 37.5

    return `<path d="M${cx} 560 L${cx + a} 640 L${cx + b} 640 Z" fill="${i % 2 ? '#f4ead8' : '#a33a3a'}"/>`
  }).join('')
  const scallop = Array.from({ length: 12 }, (_, i) => `<path d="M${cx - 150 + i * 25} 640 q12.5 18 25 0 Z" fill="${i % 2 ? '#a33a3a' : '#e3b23c'}"/>`).join('')
  const lights = Array.from({ length: 13 }, (_, i) => `<circle cx="${cx - 150 + i * 25}" cy="642" r="4.5" fill="#ffd36b" class="${i % 2 ? 'bl' : 'bl2'}"/>`).join('')
  const horses = [
    [-100, '#f4ead8', '#d7263d', 0],
    [-35, '#c9a27a', '#2e8b57', -2.5],
    [35, '#f4ead8', '#c45ab3', -1.2],
    [100, '#8a6a52', '#9fd8ef', -3.7],
  ]
    .map(([x, f, s, d]) => `<g class="bob" style="animation-delay:${d}s"><g transform="translate(${cx + Number(x)} 720)">${horse(String(f), String(s))}</g></g>`)
    .join('')
  // The horses slide slowly side to side under the canopy, so the ride seems to turn.
  const ride = `<clipPath id="ride"><rect x="${cx - 145}" y="560" width="290" height="205"/></clipPath><g clip-path="url(#ride)"><g class="spin">${horses}</g></g>`

  return `<g>
<rect x="${cx - 145}" y="640" width="290" height="125" fill="#2a2140" opacity=".9"/>
<rect x="${cx - 14}" y="640" width="28" height="125" fill="#b8862b"/>
<rect x="${cx - 10}" y="650" width="20" height="40" fill="#ffd36b" opacity=".6"/>
${ride}
${panels}${scallop}${lights}
<path d="M${cx} 560 L${cx} 538" stroke="#e3b23c" stroke-width="3"/><circle cx="${cx}" cy="534" r="7" fill="#e3b23c"/>
<path d="M${cx} 520 V496 L${cx + 26} 503 L${cx} 510" fill="#d7263d" stroke="#e3b23c" stroke-width="2"/>
<ellipse cx="${cx}" cy="770" rx="165" ry="18" fill="#b8862b"/><ellipse cx="${cx}" cy="764" rx="160" ry="14" fill="#7a4a2a"/>
</g>`
}

// A person, centred on 0 at the feet: coat, scarf, hat.
const person = (coat: string, scarf: string, hat: string, tall: number): string =>
  `<path d="M-11 ${-tall} Q0 ${-tall - 6} 11 ${-tall} L14 -10 L-14 -10 Z" fill="${coat}"/>
<rect x="-9" y="-10" width="6" height="10" fill="#1a1f33"/><rect x="3" y="-10" width="6" height="10" fill="#1a1f33"/>
<rect x="-10" y="${-tall - 4}" width="20" height="6" rx="3" fill="${scarf}"/>
<circle cy="${-tall - 13}" r="9" fill="#e8c4a0"/><path d="M-10 ${-tall - 15} Q0 ${-tall - 32} 10 ${-tall - 15} Z" fill="${hat}"/>`

// The brass band by the market tree: four players and drifting notes.
const brassBand = (): string => {
  const x0 = 680
  const players = [
    [0, '#2b3a6b', '#d7263d'],
    [55, '#2e5a3a', '#e3b23c'],
    [110, '#2b3a6b', '#d7263d'],
    [165, '#5a2a3a', '#9fd8ef'],
  ]
    .map(([dx, c, s], i) => {
      const x = x0 + Number(dx)
      const horn =
        i === 1
          ? `<line x1="${x + 4}" y1="706" x2="${x + 9}" y2="712" stroke="#e3b23c" stroke-width="2"/><circle cx="${x + 18}" cy="716" r="11" fill="none" stroke="#e3b23c" stroke-width="5"/>`
          : i === 3
            ? `<ellipse cx="${x}" cy="742" rx="14" ry="10" fill="#d7263d" stroke="#f4ead8" stroke-width="2"/>`
            : `<path d="M${x + 4} 728 L${x + 30} 720 L${x + 34} 712 L${x + 34} 730 Z" fill="#e3b23c"/>`

      return `<g transform="translate(${x} 770)">${person(String(c), String(s), '#1a1f33', 52)}</g>${horn}`
    })
    .join('')
  const notes = Array.from({ length: 6 }, (_, i) => {
    const h = hash(i + 404)

    return `<text class="nt" style="animation-delay:-${i * 2.2}s" x="${x0 + (h % 200)}" y="${690 - (h >>> 9) % 30}" font-size="${22 + (h % 10)}" fill="#e3b23c">${i % 2 ? '♪' : '♫'}</text>`
  }).join('')

  return `${players}${notes}`
}

// A tall market tree at the right edge.
const tree = (x: number): string => {
  const tiers = [0, 1, 2, 3]
    .map(i => `<path d="M${x} ${470 + i * 70} L${x - 50 - i * 22} ${560 + i * 70} L${x + 50 + i * 22} ${560 + i * 70} Z" fill="${i % 2 ? '#1f5c3a' : '#2e8b57'}"/>`)
    .join('')
  const balls = Array.from({ length: 22 }, (_, i) => {
    const h = hash(i + 909)
    const y = 500 + (h % 265)
    // Half the tree width at this height: the widest tier that reaches y, less a margin.
    let half = 0
    for (let t = 0; t < 4; t += 1) {
      const d = y - 470 - t * 70
      if (d >= 0 && d <= 90) {
        half = Math.max(half, ((50 + t * 22) * d) / 90)
      }
    }
    half = Math.max(0, half - 6)

    return `<circle cx="${r1(x - half + ((h >>> 10) % 100) / 100 * 2 * half)}" cy="${y}" r="5" fill="${BULBS[i % 5]}" class="${i % 2 ? 'bl' : 'bl2'}"/>`
  }).join('')

  return `<rect x="${x - 12}" y="770" width="24" height="30" fill="#4a2c14"/>${tiers}${balls}<path d="M${x} 446 l7 16 l17 1 l-13 11 l5 17 l-16 -10 l-16 10 l5 -17 l-13 -11 l17 -1 Z" fill="#e3b23c" class="tw"/>`
}

// People strolling across the front, slowly, in both directions.
const strollers = (): string => {
  const looks = [
    ['#3a2a5a', '#d7263d', '#2e8b57'],
    ['#5a3a2a', '#e3b23c', '#a33a3a'],
    ['#22405a', '#9fd8ef', '#e6eef5'],
    ['#2e4a3a', '#c45ab3', '#3a2212'],
    ['#4a2a2a', '#2e8b57', '#d7263d'],
  ]

  return looks
    .map(([c, s, h], i) => {
      const cls = i % 2 ? 'wl' : 'wr'
      const tall = 46 + (i % 3) * 6

      // Leftward walkers 15 s later, so no two stand on top of each other at the start.
      return `<g class="${cls}" style="animation-delay:-${i * 29 + (i % 2) * 15}s"><g transform="translate(0 ${862 + (i % 3) * 10})">${person(String(c), String(s), String(h), tall)}</g></g>`
    })
    .join('')
}

export const backdrop: Backdrop = input => {
  const fill = Math.max(0, Math.min(100, input.fill))
  // Roof snow and the ground snow grow with the context fill.
  const roofSnow = r1(10 + fill * 0.08)
  const ground = r1(790 - fill * 0.2)

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1600 900" preserveAspectRatio="xMidYMid slice">
<defs><linearGradient id="sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#0d1226"/><stop offset=".7" stop-color="#262f4a"/><stop offset="1" stop-color="#303a58"/></linearGradient>
<radialGradient id="glow"><stop offset="0" stop-color="#ffd36b" stop-opacity=".35"/><stop offset="1" stop-color="#ffd36b" stop-opacity="0"/></radialGradient></defs>
${STYLE}
<rect width="1600" height="900" fill="url(#sky)"/>
<g fill="#fff4c2">${stars()}</g>
${town()}
<ellipse cx="400" cy="720" rx="520" ry="150" fill="url(#glow)"/><ellipse cx="1150" cy="720" rx="420" ry="140" fill="url(#glow)"/>
<path d="M0 ${ground} Q400 ${ground - 14} 800 ${ground} T1600 ${ground} V900 H0 Z" fill="#dfe7f0"/>
<path d="M0 840 Q800 820 1600 845 V900 H0 Z" fill="#c4cdda"/>
${garland(0, 470, 330, 500, 40, 0)}${garland(1200, 490, 1440, 470, 30, 2)}
${stall(20, 'Glühwein', 'punsch', roofSnow, 0)}
${stall(235, 'Lebkuchen', 'heart', roofSnow, 1)}
${stall(450, 'Maroni', 'maroni', roofSnow, 2)}
${brassBand()}
${carousel()}
${stall(1230, 'Kerzen', 'candles', roofSnow, 3)}
${tree(1540)}
${strollers()}
</svg>`
}

// What the desktop backdrop shows, for screen readers.
export const alt =
  'Christmas market at night: lit wooden stalls selling Glühwein, Lebkuchen hearts, chestnuts and candles, a turning carousel, a small brass band and people strolling in the snow'
