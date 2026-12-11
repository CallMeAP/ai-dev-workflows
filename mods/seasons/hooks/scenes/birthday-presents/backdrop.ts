import { hash } from '../cells'
import type { Backdrop } from '../types'

// Birthday presents on the desktop: a warm room at night with a window on
// each side, bunting along the top, balloons at the edges and a row of
// presents on the floor. One after another, left to right, a lid flies off
// outward, paper scraps and ribbon curls burst up and the gift peeks out in a
// glow; later the lid comes back. Lids fly low so the middle stays calm for
// the chat. More context, more paper on the floor. After midnight all presents
// stand open, lids leaning beside them, and only the balloons and stars move.

const GOLD = '#e3b23c'
const STAR = '#fff4c2'
// Wrapping paper: main, pattern, ribbon.
const PAPERS: [string, string, string][] = [
  ['#d7263d', '#f07a88', GOLD],
  ['#2e8b57', '#6fc493', GOLD],
  ['#3b6fd1', '#9fd8ef', STAR],
  ['#c45ab3', '#e9a6de', GOLD],
  ['#e3b23c', '#fff4c2', '#d7263d'],
  ['#1f8a8a', '#7fd6cf', '#f07a88'],
]
// Presents: left x, width, height. They stand on the floor line.
const BOXES: [number, number, number][] = [
  [170, 150, 120], [380, 110, 90], [560, 170, 140], [880, 130, 100], [1080, 160, 130], [1300, 120, 95],
]
const FLOOR = 800
// Seconds per round and between two presents.
const CYCLE = 36
const GAP = 5

const r1 = (n: number): string => (Math.round(n * 10) / 10).toString()

// Stars inside a window.
const stars = (seed: number, x: number, y: number, w: number, h: number): string =>
  Array.from({ length: 22 }, (_, i) => {
    const v = hash(seed + i * 7)
    const cls = i % 4 === 0 ? ` class="tw t${i % 3}"` : ''

    return `<circle cx="${x + (v % w)}" cy="${y + ((v >>> 10) % h)}" r="${r1(0.8 + ((v >>> 20) % 3) * 0.5)}"${cls}/>`
  }).join('')

// A window: night sky, stars, frame and cross bars.
const win = (x: number, y: number, w: number, h: number, seed: number, moon: boolean): string => `
<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="url(#sky)"/>
<g fill="${STAR}">${stars(seed, x + 6, y + 6, w - 12, h - 12)}</g>
${moon ? `<circle cx="${x + w * 0.7}" cy="${y + 70}" r="60" fill="url(#halo)"/><circle cx="${x + w * 0.7}" cy="${y + 70}" r="30" fill="${STAR}"/>` : ''}
<g fill="none" stroke="#4a2c14" stroke-width="14"><rect x="${x}" y="${y}" width="${w}" height="${h}"/><path d="M${x + w / 2} ${y}V${y + h}M${x} ${y + h / 2}H${x + w}"/></g>
<rect x="${x - 20}" y="${y + h + 4}" width="${w + 40}" height="14" rx="3" fill="#5e3a20"/>`

// One balloon on a string.
const balloon = (x: number, y: number, color: string, i: number): string =>
  `<g class="bl b${i % 3}"><path d="M${x} ${y + 46}q-12 60 6 120t-4 110" fill="none" stroke="#c7d0d8" stroke-opacity=".5" stroke-width="2"/><ellipse cx="${x}" cy="${y}" rx="36" ry="44" fill="${color}"/><ellipse cx="${x - 12}" cy="${y - 16}" rx="8" ry="12" fill="#fff" opacity=".25"/><path d="M${x - 6} ${y + 50}h12l-6 -8z" fill="${color}"/></g>`

// Bunting along the top: small flags on a sagging string.
const bunting = (): string => {
  const flags = Array.from({ length: 26 }, (_, i) => {
    const x = 20 + i * 61
    const t = (x - 800) / 800
    const y = 34 + 38 * (1 - t * t)
    const [main] = PAPERS[i % PAPERS.length] as [string, string, string]

    return `<path d="M${r1(x)} ${r1(y)}h40l-20 44z" fill="${main}" opacity=".7"/>`
  }).join('')

  return `<path d="M0 34Q800 110 1600 34" fill="none" stroke="#c7d0d8" stroke-opacity=".4" stroke-width="2"/>${flags}`
}

// Paper scraps on the floor, more as the context fills.
const scraps = (count: number): string =>
  Array.from({ length: count }, (_, i) => {
    const h = hash(i * 29 + 3)
    const [main, pattern] = PAPERS[h % PAPERS.length] as [string, string, string]
    const x = 40 + ((h >>> 4) % 1520)
    const y = FLOOR + 12 + ((h >>> 14) % 80)

    return `<rect x="${x}" y="${y}" width="${10 + (h % 14)}" height="${6 + ((h >>> 8) % 6)}" fill="${(h >>> 3) % 2 ? main : pattern}" transform="rotate(${(h >>> 20) % 90 - 45} ${x} ${y})"/>`
  }).join('')

// The gift that peeks out of an open box: a teddy, a ball or a book.
const gift = (i: number, cx: number, top: number): string => {
  if (i % 3 === 0) {
    return `<g fill="#a8743f"><circle cx="${cx - 20}" cy="${top - 34}" r="10"/><circle cx="${cx + 20}" cy="${top - 34}" r="10"/><circle cx="${cx}" cy="${top - 14}" r="24"/></g><ellipse cx="${cx}" cy="${top - 6}" rx="11" ry="8" fill="#e8c9a0"/><g fill="#2a1610"><circle cx="${cx - 9}" cy="${top - 20}" r="3"/><circle cx="${cx + 9}" cy="${top - 20}" r="3"/><circle cx="${cx}" cy="${top - 9}" r="3"/></g>`
  }
  if (i % 3 === 1) {
    return `<circle cx="${cx}" cy="${top - 14}" r="24" fill="#3b6fd1"/><path d="M${cx - 24} ${top - 14}h48" stroke="${STAR}" stroke-width="7"/><circle cx="${cx - 8}" cy="${top - 26}" r="5" fill="#fff" opacity=".35"/>`
  }

  return `<rect x="${cx - 22}" y="${top - 40}" width="44" height="48" rx="3" fill="#2e8b57"/><rect x="${cx + 14}" y="${top - 36}" width="6" height="42" fill="${STAR}"/><rect x="${cx - 12}" y="${top - 30}" width="20" height="5" fill="${GOLD}"/>`
}

// One present. `open` draws it already open, still (late night).
const present = (i: number, open: boolean): string => {
  const [x, w, h] = BOXES[i] as [number, number, number]
  const [main, pattern, ribbon] = PAPERS[i] as [string, string, string]
  const top = FLOOR - h
  const cx = x + w / 2
  // Presents open left to right, GAP seconds apart.
  const delay = `animation-delay:-${(CYCLE - i * GAP) % CYCLE}s`
  // Lids fly outward: the left half to the left, the right half to the right.
  const out = i < BOXES.length / 2 ? -1 : 1
  const lid = `<rect x="${x - 8}" y="${top - 22}" width="${w + 16}" height="24" rx="3" fill="${main}"/><rect x="${x - 8}" y="${top - 6}" width="${w + 16}" height="6" fill="#000" opacity=".15"/><rect x="${cx - 7}" y="${top - 22}" width="14" height="24" fill="${ribbon}"/><path d="M${cx} ${top - 22}c-30 -34 -52 -6 -40 2c10 6 30 0 40 -2zM${cx} ${top - 22}c30 -34 52 -6 40 2c-10 6 -30 0 -40 -2z" fill="${ribbon}"/>`
  const body = `<rect x="${x}" y="${top}" width="${w}" height="${h}" fill="${main}"/><rect x="${x}" y="${top}" width="${w}" height="${h}" fill="url(#p${i % 2})" style="color:${pattern}" opacity=".5"/><rect x="${cx - 7}" y="${top}" width="14" height="${h}" fill="${ribbon}"/><rect x="${x + w - 18}" y="${top}" width="18" height="${h}" fill="#000" opacity=".18"/>`
  const glow = `<ellipse cx="${cx}" cy="${top - 30}" rx="${w * 0.6}" ry="60" fill="url(#gold)"/><path d="M${cx} ${top - 90}l6 18l18 6l-18 6l-6 18l-6 -18l-18 -6l18 -6z" fill="${STAR}"/>`
  // For the still late look: the lid lies on the floor in front of the box.
  const lx = r1(x - w * 0.3)
  const leaning = `<g transform="rotate(-3 ${lx} ${FLOOR + 30})"><rect x="${lx}" y="${FLOOR + 12}" width="${w + 16}" height="20" rx="3" fill="${main}"/><rect x="${lx}" y="${FLOOR + 26}" width="${w + 16}" height="6" rx="2" fill="#000" opacity=".2"/><rect x="${r1(x - w * 0.3 + w / 2 + 1)}" y="${FLOOR + 12}" width="14" height="20" fill="${ribbon}"/></g>`
  const inside = `<rect x="${x}" y="${top}" width="${w}" height="10" fill="#2a1610"/>`

  if (open) {
    return `<g>${body}${gift(i, cx, top)}${inside}${leaning}</g>`
  }

  // Scraps and curls that burst up when the lid flies.
  const burst = Array.from({ length: 10 }, (_, n) => {
    const v = hash(n * 13 + i * 101)
    const dx = ((v % 240) - 120)
    const dy = -(60 + ((v >>> 8) % 100))
    const color = n % 3 === 0 ? ribbon : n % 3 === 1 ? main : pattern
    const shape = n % 4 === 0
      ? `<path d="M0 0c8 -10 16 10 24 0s16 10 24 0" fill="none" stroke="${color}" stroke-width="4"/>`
      : `<rect width="${10 + (v % 10)}" height="8" fill="${color}"/>`

    return `<g transform="translate(${r1(cx)} ${top})"><g class="bs" style="${delay};--x:${dx}px;--y:${dy}px">${shape}</g></g>`
  }).join('')

  return `<g>
${body}<g class="gw" style="${delay}">${glow}${gift(i, cx, top)}${inside}</g>
<g class="ld" style="${delay};--d:${out}">${lid}</g>
${burst}
</g>`
}

export const backdrop: Backdrop = ({ fill, local }) => {
  const late = local !== null && local.hour < 6
  const floor = Array.from({ length: 6 }, (_, i) => `<path d="M0 ${FLOOR + 6 + i * i * 4 + i * 10}H1600" stroke="#4a2c14" stroke-width="2" opacity=".5"/>`).join('')
  // Confetti falls only at the left and right edges.
  const confetti = Array.from({ length: 18 }, (_, i) => {
    const h = hash(i * 41 + 9)
    const x = (h % 300) + (i % 2 ? 1280 : 20)
    const [main] = PAPERS[i % PAPERS.length] as [string, string, string]

    return `<rect class="cf c${i % 3}" style="animation-delay:-${h % 20}s" x="${x}" y="-20" width="8" height="12" fill="${main}"/>`
  }).join('')

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1600 900" preserveAspectRatio="xMidYMid slice">
<defs>
<linearGradient id="wall" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#1f1520"/><stop offset=".8" stop-color="#3a2629"/></linearGradient>
<linearGradient id="sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#0b1024"/><stop offset="1" stop-color="#303a58"/></linearGradient>
<linearGradient id="wood" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#4a2f1c"/><stop offset="1" stop-color="#6b4a2e"/></linearGradient>
<radialGradient id="halo"><stop offset="0" stop-color="${STAR}" stop-opacity=".2"/><stop offset="1" stop-color="${STAR}" stop-opacity="0"/></radialGradient>
<radialGradient id="gold"><stop offset="0" stop-color="#ffd36b" stop-opacity=".6"/><stop offset="1" stop-color="#ffd36b" stop-opacity="0"/></radialGradient>
<radialGradient id="lamp" cx=".5" cy="1" r=".8"><stop offset="0" stop-color="#ffcf7a" stop-opacity=".22"/><stop offset="1" stop-color="#ffcf7a" stop-opacity="0"/></radialGradient>
<pattern id="stripe" width="60" height="60" patternUnits="userSpaceOnUse"><rect width="2" height="60" fill="#fff" opacity=".04"/></pattern>
<pattern id="p0" width="24" height="24" patternUnits="userSpaceOnUse"><circle cx="6" cy="6" r="3.5" fill="currentColor"/><circle cx="18" cy="18" r="3.5" fill="currentColor"/></pattern>
<pattern id="p1" width="22" height="22" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="7" height="22" fill="currentColor"/></pattern>
</defs>
<style>
.tw{animation:tw 7s ease-in-out infinite alternate}.t1{animation-delay:-2.5s}.t2{animation-delay:-5s}
@keyframes tw{to{opacity:.3}}
.bl{animation:bl 9s ease-in-out infinite alternate}.b1{animation-delay:-3s}.b2{animation-delay:-6s}
@keyframes bl{to{transform:translate(6px,-16px)}}
.ld{transform-box:fill-box;transform-origin:20% 100%;animation:ld ${CYCLE}s ease-in-out infinite}
@keyframes ld{0%,2%{transform:none;opacity:1}3%{transform:rotate(-3deg)}4%{transform:rotate(3deg)}5%{transform:translate(0,-30px) rotate(calc(var(--d)*6deg));opacity:1}10%{transform:translate(calc(var(--d)*120px),-150px) rotate(calc(var(--d)*40deg));opacity:0}40%{transform:translate(0,-60px);opacity:0}46%,100%{transform:none;opacity:1}}
.bs{opacity:0;animation:bs ${CYCLE}s ease-out infinite}
@keyframes bs{0%,5%{transform:none;opacity:0}6%{opacity:1}14%{transform:translate(var(--x),var(--y)) rotate(160deg);opacity:1}24%{transform:translate(calc(var(--x)*1.4),40px) rotate(320deg);opacity:0}100%{opacity:0}}
.gw{opacity:0;animation:gw ${CYCLE}s ease-in-out infinite}
@keyframes gw{0%,6%{opacity:0}14%,36%{opacity:1}42%,100%{opacity:0}}
.cf{animation:cf 20s linear infinite}.c1{animation-duration:26s}.c2{animation-duration:32s}
@keyframes cf{from{transform:translate(0,0) rotate(0)}to{transform:translate(40px,940px) rotate(720deg)}}
@media (prefers-reduced-motion: reduce){.tw,.bl,.ld,.bs,.cf{animation:none}.cf,.bs{display:none}.gw{animation:none;opacity:0}}
</style>
<rect width="1600" height="900" fill="url(#wall)"/>
<rect width="1600" height="${FLOOR}" fill="url(#stripe)"/>
${win(70, 150, 300, 340, 17, false)}
${win(1230, 150, 300, 340, 53, true)}
${bunting()}
<rect y="${FLOOR - 10}" width="1600" height="12" fill="#2a180c"/>
<rect y="${FLOOR}" width="1600" height="${900 - FLOOR}" fill="url(#wood)"/>
${floor}
<ellipse cx="800" cy="${FLOOR}" rx="900" ry="200" fill="url(#lamp)"/>
<g>${scraps(8 + Math.round(fill / 3))}</g>
${balloon(90, 590, '#d7263d', 0)}${balloon(165, 560, GOLD, 1)}${balloon(1470, 580, '#3b6fd1', 2)}${balloon(1540, 620, '#c45ab3', 0)}
${BOXES.map((_, i) => present(i, late)).join('')}
${late ? '' : confetti}
</svg>`
}

// What the desktop backdrop shows, for screen readers.
export const alt =
  'A warm room at night with bunting, balloons and two windows full of stars: a row of wrapped birthday presents on the wooden floor, opened one after another as lids fly off and paper scraps and ribbon curls burst into the air'
