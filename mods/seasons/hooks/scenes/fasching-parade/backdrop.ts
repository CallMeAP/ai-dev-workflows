// The Fasching parade on the desktop: a row of colourful town houses, bunting
// across the top corners, confetti drifting at the edges, a brass band and
// costumed marchers crossing the square, and a Krapfen stand in front of them.
// Motion is slow CSS only; with reduced motion everything rests in place.
import { hash } from '../cells'
import type { Backdrop } from '../types'

const COLORS = ['#d7263d', '#e3b23c', '#2e8b57', '#9fd8ef', '#c45ab3', '#ff8c1a']
const HOUSES = [
  ['#c97b63', '#7a3a2a'],
  ['#d9b26a', '#a33a3a'],
  ['#8fae8b', '#5a3a2a'],
  ['#b37da6', '#7a3a2a'],
  ['#7fa3c4', '#a33a3a'],
]
const r1 = (n: number): number => Math.round(n * 10) / 10
const pick = (i: number): string => COLORS[i % COLORS.length] as string

const STYLE = `<style>
.tw{animation:tw 7s ease-in-out infinite alternate}
@keyframes tw{to{opacity:.35}}
.sw{transform-box:fill-box;transform-origin:50% 0;animation:sw 6s ease-in-out infinite alternate}
@keyframes sw{from{transform:rotate(-5deg)}to{transform:rotate(5deg)}}
.cf{animation:cf 16s linear infinite}
@keyframes cf{0%{transform:translateY(-120px);opacity:0}10%,90%{opacity:1}100%{transform:translateY(260px);opacity:0}}
.bob{animation:bob 5s ease-in-out infinite alternate}
@keyframes bob{to{transform:translateY(-16px)}}
.march{animation:march 90s linear infinite}
@keyframes march{from{transform:translateX(-720px)}to{transform:translateX(1800px)}}
.step{animation:step 4s ease-in-out infinite alternate}
@keyframes step{to{transform:translateY(-4px)}}
.nt{animation:nt 12s linear infinite;opacity:0}
@keyframes nt{0%{opacity:0;transform:translateY(0)}20%{opacity:.85}100%{opacity:0;transform:translateY(-80px)}}
@media (prefers-reduced-motion: reduce){
.tw,.sw,.cf,.bob,.march,.step{animation:none}
.march{transform:translateX(400px)}
.nt{animation:none;opacity:.6}
}
</style>`

const stars = (): string =>
  Array.from({ length: 60 }, (_, i) => {
    const h = hash(i * 5 + 211)

    return `<circle cx="${h % 1600}" cy="${(h >>> 11) % 380}" r="${r1(1 + ((h >>> 21) % 3) * 0.4)}"${i % 3 === 0 ? ' class="tw"' : ''}/>`
  }).join('')

// Bunting: a string with small triangle pennants, sagging between two points.
const bunting = (x1: number, y1: number, x2: number, y2: number, sag: number, seed: number): string => {
  const mx = (x1 + x2) / 2
  // Control point of the curve; the string's middle then hangs `sag` below the ends.
  const cy = (y1 + y2) / 2 + 2 * sag
  const flags: string[] = []
  const n = Math.max(6, Math.round(Math.abs(x2 - x1) / 34))

  for (let i = 1; i < n; i += 1) {
    const t = i / n
    const x = (1 - t) * (1 - t) * x1 + 2 * (1 - t) * t * mx + t * t * x2
    const y = (1 - t) * (1 - t) * y1 + 2 * (1 - t) * t * cy + t * t * y2

    flags.push(`<path class="sw" style="animation-delay:-${(i % 5) * 1.2}s" d="M${r1(x - 11)} ${r1(y)} H${r1(x + 11)} L${r1(x)} ${r1(y + 26)} Z" fill="${pick(i + seed)}"/>`)
  }

  return `<path d="M${x1} ${y1} Q${mx} ${r1(cy)} ${x2} ${y2}" fill="none" stroke="#3a3346" stroke-width="2"/>${flags.join('')}`
}

// Confetti drifting down near the left and right edges and low over the square.
const confetti = (): string =>
  Array.from({ length: 70 }, (_, i) => {
    const h = hash(i * 13 + 77)
    const left = i % 2 === 0
    const x = left ? h % 330 : 1270 + (h % 330)
    const y = 60 + ((h >>> 9) % 420)
    const rot = (h >>> 3) % 180

    // The group falls; the rect inside keeps its own tilt.
    return `<g class="cf" style="animation-delay:-${(h >>> 5) % 16}s"><rect x="${x}" y="${y}" width="7" height="4" fill="${pick(h >>> 13)}" transform="rotate(${rot} ${x} ${y})" opacity=".85"/></g>`
  }).join('')

// Streamers hanging from the left and right edges, curling down.
const streamers = (): string =>
  [40, 120, 210, 1390, 1480, 1560]
    .map((x, i) => `<path class="sw" style="animation-delay:-${i}s" d="M${x} 0 q-18 40 0 80 q18 40 0 80 q-18 40 0 80" fill="none" stroke="${pick(i * 2 + 1)}" stroke-width="5" stroke-linecap="round"/>`)
    .join('')

// The town houses around the square, from x 0 to 1600, base at y 740.
const town = (): string => {
  const parts: string[] = []
  let x = 0

  for (let i = 0; x < 1600; i += 1) {
    const h = hash(i * 17 + 9)
    const w = 150 + (h % 40)
    const tall = 170 + ((h >>> 6) % 60)
    const top = 740 - tall
    const [wall, roof] = HOUSES[i % HOUSES.length] as [string, string]
    const roofPath = `M${x - 6} ${top} L${x + w / 2} ${top - 58 - (h % 25)} L${x + w + 6} ${top} Z`
    const windows: string[] = []

    for (let fy = top + 28; fy < 680; fy += 56) {
      for (let fx = x + 22; fx + 26 < x + w - 10; fx += 44) {
        windows.push(`<rect x="${fx}" y="${fy}" width="22" height="32" rx="2"/>`)
      }
    }
    parts.push(
      `<rect x="${x}" y="${top}" width="${w}" height="${tall}" fill="${wall}"/>` +
        `<path d="${roofPath}" fill="${roof}"/>` +
        `<g fill="#ffd36b" opacity=".7">${windows.join('')}</g>` +
        `<rect x="${x + w / 2 - 16}" y="694" width="32" height="46" rx="14" fill="#3a2212"/>` +
        // Evening shade on the house only, so the sky between the roofs keeps its own light.
        `<g fill="#1b2138" opacity=".45"><rect x="${x}" y="${top}" width="${w}" height="${tall}"/><path d="${roofPath}"/></g>`,
    )
    x += w + 6
  }

  return `<g>${parts.join('')}</g><rect y="740" width="1600" height="6" fill="#1f2438"/>`
}

// A marcher centred on 0 at the feet: legs, body in costume colour, head, hat.
const marcher = (body: string, hat: string, extra: string): string =>
  `<rect x="-10" y="-22" width="7" height="22" fill="#1a1f33"/><rect x="3" y="-22" width="7" height="22" fill="#1a1f33"/>
<path d="M-15 -22 L-12 -66 Q0 -72 12 -66 L15 -22 Z" fill="${body}"/>
<circle cy="-80" r="12" fill="#e8c4a0"/>${hat}${extra}`

const HATS = {
  cap: (c: string) => `<path d="M-13 -86 Q0 -104 13 -86 Z" fill="${c}"/><rect x="-15" y="-88" width="30" height="5" fill="${c}"/>`,
  cone: (c: string) => `<path d="M-11 -88 L0 -124 L11 -88 Z" fill="${c}"/><circle cy="-126" r="5" fill="#f4ead8"/>`,
  crown: () => `<path d="M-12 -88 V-104 L-6 -96 L0 -108 L6 -96 L12 -104 V-88 Z" fill="#e3b23c"/>`,
  wizard: (c: string) => `<path d="M-18 -88 H18 L4 -132 Z" fill="${c}"/><circle cx="2" cy="-108" r="3" fill="#fff4c2"/>`,
  clown: () => `<circle cx="-12" cy="-86" r="8" fill="#d7263d"/><circle cx="12" cy="-86" r="8" fill="#d7263d"/><circle cy="-80" r="3.5" fill="#d7263d"/>`,
  cowboy: () => `<path d="M-22 -88 Q0 -82 22 -88 L14 -90 Q12 -106 0 -104 Q-12 -106 -14 -90 Z" fill="#7a4a2a"/>`,
}

// The parade: brass band in front, costumes behind. Notes rise over the band.
const parade = (): string => {
  const horn = `<path d="M10 -58 L34 -64 L40 -74 L40 -54 Z" fill="#e3b23c"/>`
  const drum = `<ellipse cx="0" cy="-42" rx="17" ry="12" fill="#d7263d" stroke="#f4ead8" stroke-width="2"/>`
  const tuba = `<circle cx="16" cy="-70" r="13" fill="none" stroke="#e3b23c" stroke-width="6"/>`
  const band = [
    marcher('#2b3a6b', HATS.cap('#2b3a6b'), horn),
    marcher('#2b3a6b', HATS.cap('#2b3a6b'), drum),
    marcher('#2b3a6b', HATS.cap('#2b3a6b'), tuba),
    marcher('#2b3a6b', HATS.cap('#2b3a6b'), horn),
  ]
  const costumes = [
    marcher('#e3b23c', HATS.clown(), `<circle cy="-50" r="4" fill="#d7263d"/><circle cy="-36" r="4" fill="#2e8b57"/>`),
    marcher('#c45ab3', HATS.crown(), ''),
    marcher('#3a4a8a', HATS.wizard('#3a4a8a'), `<line x1="16" y1="-70" x2="22" y2="0" stroke="#7a4a2a" stroke-width="4"/>`),
    marcher('#2e8b57', HATS.cone('#d7263d'), ''),
    marcher('#a3683a', HATS.cowboy(), ''),
    marcher('#9fd8ef', HATS.cone('#c45ab3'), ''),
  ]
  const all = [...band, ...costumes]
  const people = all
    .map((g, i) => `<g transform="translate(${600 - i * 62} 0)"><g class="step" style="animation-delay:-${r1((i * 1.3) % 4)}s">${g}</g></g>`)
    .join('')
  const notes = Array.from({ length: 5 }, (_, i) => `<text class="nt" style="animation-delay:-${i * 2.4}s" x="${420 + i * 40}" y="${-130 - (i % 2) * 14}" font-size="26" fill="#e3b23c">${i % 2 ? '♪' : '♫'}</text>`).join('')
  // The last marcher holds a balloon.
  const balloon = `<g class="bob"><line x1="58" y1="-52" x2="58" y2="-160" stroke="#f4ead8"/><ellipse cx="58" cy="-182" rx="20" ry="25" fill="#d7263d"/></g>`

  return `<g transform="translate(0 850)"><g class="march" style="animation-delay:-40s">${people}${notes}${balloon}</g></g>`
}

// The Krapfen stand right of centre: striped awning, sign, counter with Krapfen.
// Drawn after the parade, so the marchers pass behind it.
const stand = (): string => {
  const x = 1180
  const stripes = Array.from({ length: 11 }, (_, i) => `<rect x="${x - 10 + i * 22}" y="690" width="22" height="34" fill="${i % 2 ? '#f4ead8' : '#d7263d'}"/>`).join('')
  const scallop = Array.from({ length: 11 }, (_, i) => `<path d="M${x - 10 + i * 22} 724 q11 14 22 0 Z" fill="${i % 2 ? '#f4ead8' : '#d7263d'}"/>`).join('')
  const krapfen = Array.from({ length: 7 }, (_, i) => {
    const cx = x + 22 + i * 30
    return `<ellipse cx="${cx}" cy="790" rx="9" ry="6" fill="#c8823a"/><ellipse cx="${cx}" cy="787" rx="7" ry="3" fill="#f4ead8" opacity=".9"/><circle cx="${cx}" cy="790" r="2" fill="#d7263d"/>`
  }).join('')

  return `<rect x="${x}" y="724" width="220" height="70" fill="#ffd36b" opacity=".9"/>
<rect x="${x + 4}" y="660" width="8" height="140" fill="#4a2c14"/><rect x="${x + 208}" y="660" width="8" height="140" fill="#4a2c14"/>
<rect x="${x + 40}" y="640" width="140" height="34" rx="4" fill="#4a2c14"/>
<text x="${x + 110}" y="664" text-anchor="middle" font-family="Georgia, serif" font-size="20" fill="#e3b23c">Krapfen</text>
${stripes}${scallop}
<rect x="${x - 6}" y="794" width="232" height="60" fill="#7a4a2a"/><rect x="${x - 6}" y="794" width="232" height="8" fill="#4a2c14"/>${krapfen}`
}

export const backdrop: Backdrop = input => {
  const fill = Math.max(0, Math.min(100, input.fill))
  // Confetti on the cobbles grows with the context fill.
  const lying = Math.round(30 + fill * 1.5)
  const ground = Array.from({ length: lying }, (_, i) => {
    const h = hash(i * 7 + 501)

    return `<rect x="${h % 1600}" y="${750 + ((h >>> 11) % 145)}" width="6" height="3" fill="${pick(h >>> 4)}" opacity=".8"/>`
  }).join('')

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1600 900" preserveAspectRatio="xMidYMid slice">
<defs><linearGradient id="sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#0d1226"/><stop offset=".6" stop-color="#262f4a"/><stop offset="1" stop-color="#303a58"/></linearGradient>
<pattern id="cob" width="40" height="20" patternUnits="userSpaceOnUse"><rect width="40" height="20" fill="#3c4156"/><path d="M0 10 H40 M10 0 V10 M30 10 V20" stroke="#2c3044" stroke-width="2"/></pattern></defs>
${STYLE}
<rect width="1600" height="900" fill="url(#sky)"/>
<g fill="#fff4c2">${stars()}</g>
${town()}
<rect y="746" width="1600" height="154" fill="url(#cob)"/>
${ground}
${bunting(0, 120, 380, 60, 60, 0)}${bunting(1220, 60, 1600, 130, 60, 3)}
${streamers()}
${confetti()}
${parade()}
${stand()}
</svg>`
}

// What the desktop backdrop shows, for screen readers.
export const alt =
  'Fasching parade in a town square at dusk: colourful houses, bunting and confetti, a brass band and costumed marchers, and a Krapfen stand'
