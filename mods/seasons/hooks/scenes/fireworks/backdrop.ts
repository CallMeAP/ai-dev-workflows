import { hash } from '../cells'
import type { Backdrop } from '../types'
import { SPARKS, yearOf } from './band'

// New Year fireworks on the desktop: bursts open slowly along the top and
// the sides over the Vienna skyline (Riesenrad, Stephansdom, Karlskirche),
// the Danube mirrors them, and the new year glows in gold at the top.
// Smoke over the city grows with the context fill.

const r1 = (n: number): number => Math.round(n * 10) / 10

// Where the bursts open: along the top and the sides, so the middle stays calm.
const BURSTS: readonly [number, number, number][] = [
  [180, 150, 95],
  [420, 90, 70],
  [130, 420, 70],
  [330, 300, 60],
  [1180, 95, 75],
  [1420, 170, 100],
  [1480, 430, 70],
  [1270, 320, 60],
  [520, 230, 50],
  [1080, 230, 55],
]

// One burst shape: 16 rays with a spark at each end, drawn round 0,0 in currentColor.
const burstShape = (): string => {
  let rays = ''

  for (let i = 0; i < 16; i += 1) {
    const a = (i * Math.PI) / 8
    const x = r1(Math.cos(a) * 100)
    const y = r1(Math.sin(a) * 100)

    rays += `<line x1="${r1(x * 0.25)}" y1="${r1(y * 0.25)}" x2="${x}" y2="${y}"/><circle cx="${x}" cy="${r1(y + 6)}" r="3"/>`
  }

  return `<g id="fw-burst" stroke="currentColor" fill="currentColor" stroke-width="2.5" stroke-linecap="round">${rays}<circle r="7" stroke="none"/></g>`
}

// Stars, few and faint.
const stars = (): string => {
  let out = ''

  for (let i = 0; i < 70; i += 1) {
    const x = hash(i * 3 + 1) % 1600
    const y = hash(i * 5 + 2) % 560
    const r = 0.8 + (hash(i * 7 + 3) % 10) / 10

    out += `<circle cx="${x}" cy="${y}" r="${r1(r)}"/>`
  }

  return `<g fill="#c9d2ea" opacity="0.55">${out}</g>`
}

// Houses along the river, each with a few warm windows.
const houses = (): string => {
  let shapes = ''
  let lights = ''
  let x = 0
  let n = 0

  while (x < 1600) {
    const w = 50 + (hash(n * 13 + 1) % 70)
    const h = 70 + (hash(n * 17 + 2) % 90)
    const top = 790 - h

    shapes += `<rect x="${x}" y="${top}" width="${w}" height="${h + 2}"/>`
    for (let wy = top + 14; wy < 770; wy += 22) {
      for (let wx = x + 9; wx < x + w - 12; wx += 18) {
        if (hash(wx * 7 + wy * 13) % 3 === 0) {
          lights += `<rect x="${wx}" y="${wy}" width="7" height="10"/>`
        }
      }
    }
    x += w
    n += 1
  }

  return `<g fill="#141a2e">${shapes}</g><g fill="#ffd36b" opacity="0.75">${lights}</g>`
}

// The Riesenrad: a wheel with spokes and small lit gondolas.
const wheel = (): string => {
  const cx = 300
  const cy = 560
  const r = 120
  let spokes = ''
  let cabins = ''

  for (let i = 0; i < 15; i += 1) {
    const a = (i * 2 * Math.PI) / 15
    const x = r1(cx + Math.cos(a) * r)
    const y = r1(cy + Math.sin(a) * r)

    spokes += `<line x1="${cx}" y1="${cy}" x2="${x}" y2="${y}"/>`
    cabins += `<rect x="${r1(x - 6)}" y="${r1(y)}" width="12" height="10" rx="2"/>`
  }

  return (
    `<g stroke="#4a5578" stroke-width="3" fill="none"><circle cx="${cx}" cy="${cy}" r="${r}"/>${spokes}` +
    `<path d="M${cx} ${cy}L${cx - 70} 792M${cx} ${cy}L${cx + 70} 792" stroke-width="7"/></g>` +
    `<g fill="#e3b23c" opacity="0.8">${cabins}</g>`
  )
}

// The Stephansdom with its tall spire, and the Karlskirche dome with two columns.
const churches = (): string =>
  `<g fill="#10152a">` +
  `<path d="M900 792V640L960 600L1020 640V792Z"/>` +
  `<path d="M1030 792V560L1046 520L1052 380L1058 520L1074 560V792Z"/>` +
  `<path d="M1300 792V680H1330V630Q1370 560 1410 630V680H1440V792Z"/>` +
  `<rect x="1272" y="610" width="16" height="182"/><rect x="1452" y="610" width="16" height="182"/>` +
  `</g>` +
  `<g fill="#ffd36b" opacity="0.7"><rect x="1047" y="600" width="6" height="12"/><rect x="1047" y="660" width="6" height="12"/><circle cx="1370" cy="700" r="8"/></g>`

export const backdrop: Backdrop = ({ fill, local }) => {
  const year = yearOf(local)
  const title = year === null ? 'Prosit Neujahr' : `Prosit ${year}`
  let bursts = ''
  let trails = ''
  let mirror = ''

  BURSTS.forEach(([x, y, size], i) => {
    const color = SPARKS[hash(i * 11 + 4) % SPARKS.length] ?? '#e3b23c'
    const scale = r1(size / 100)
    const delay = -r1((hash(i * 19 + 7) % 90) / 10)
    const anim = `animation-delay:${delay}s`

    trails += `<path class="t" style="${anim}" d="M${x} 790L${x} ${y + 30}" pathLength="100"/>`
    bursts += `<g transform="translate(${x} ${y}) scale(${scale})"><use class="b" style="${anim};color:${color}" href="#fw-burst"/></g>`
    if (y < 200) {
      mirror += `<rect class="m" style="${anim}" x="${x - 50}" y="${812 + (i % 4) * 18}" width="100" height="3" rx="1.5" fill="${color}"/>`
    }
  })

  // Smoke over the roofs: fuller context, thicker smoke.
  const smoke = r1(0.08 + (fill / 100) * 0.35)

  return (
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1600 900" preserveAspectRatio="xMidYMid slice">` +
    `<defs>` +
    `<linearGradient id="fw-sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#121731"/><stop offset="0.6" stop-color="#1f2742"/><stop offset="0.88" stop-color="#303a58"/></linearGradient>` +
    `<linearGradient id="fw-river" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#1c2540"/><stop offset="1" stop-color="#0f1426"/></linearGradient>` +
    `<radialGradient id="fw-smoke"><stop offset="0" stop-color="#8a93b5" stop-opacity="0.6"/><stop offset="1" stop-color="#8a93b5" stop-opacity="0"/></radialGradient>` +
    burstShape() +
    `</defs>` +
    `<style>` +
    `.b{transform-origin:0 0;animation:fw-pop 9s ease-out infinite}` +
    `.t{fill:none;stroke:#ffd36b;stroke-width:2;stroke-linecap:round;stroke-dasharray:10 200;stroke-dashoffset:-90;opacity:0;animation:fw-rise 9s linear infinite}` +
    `.m{opacity:0.25;animation:fw-glow 9s ease-out infinite}` +
    `.title{animation:fw-shine 8s ease-in-out infinite}` +
    `@keyframes fw-pop{0%,14%{transform:scale(0.1);opacity:0}16%{transform:scale(0.25);opacity:1}48%{transform:scale(1);opacity:0.9}80%{transform:scale(1.06) translateY(8px);opacity:0}100%{transform:scale(0.1);opacity:0}}` +
    `@keyframes fw-rise{0%{stroke-dashoffset:10;opacity:0.9}14%{stroke-dashoffset:-90;opacity:0.9}16%,100%{stroke-dashoffset:-90;opacity:0}}` +
    `@keyframes fw-glow{0%,14%{opacity:0}24%{opacity:0.55}80%,100%{opacity:0}}` +
    `@keyframes fw-shine{0%,100%{opacity:0.75}50%{opacity:1}}` +
    `@media (prefers-reduced-motion: reduce){.b,.t,.m,.title{animation:none}.b{opacity:0.7}.t{opacity:0}.m{opacity:0.3}}` +
    `</style>` +
    `<rect width="1600" height="900" fill="url(#fw-sky)"/>` +
    stars() +
    `<g>${trails}</g>` +
    `<g>${bursts}</g>` +
    `<text class="title" x="800" y="150" text-anchor="middle" font-family="Georgia, serif" font-size="64" font-weight="bold" fill="#e3b23c" letter-spacing="4">${title}</text>` +
    `<g fill="url(#fw-smoke)" opacity="${smoke}"><ellipse cx="260" cy="700" rx="320" ry="90"/><ellipse cx="820" cy="680" rx="380" ry="80"/><ellipse cx="1360" cy="700" rx="330" ry="90"/></g>` +
    wheel() +
    houses() +
    churches() +
    `<rect y="792" width="1600" height="108" fill="url(#fw-river)"/>` +
    `<g>${mirror}</g>` +
    `<g fill="#ffd36b" opacity="0.25"><rect x="200" y="806" width="60" height="2"/><rect x="1020" y="820" width="70" height="2"/><rect x="1330" y="840" width="50" height="2"/></g>` +
    `</svg>`
  )
}

// What the desktop backdrop shows, for screen readers.
export const alt =
  'New Year fireworks: colourful rockets burst over the Vienna skyline with the Riesenrad, the Stephansdom and the Karlskirche; the Danube mirrors them and the new year glows in gold.'
