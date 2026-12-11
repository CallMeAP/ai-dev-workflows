import { hash } from '../cells'
import type { Backdrop } from '../types'

// The award on the desktop: a hall stage with red curtains, a blue banner, the
// presenter handing the green Gütesiegel plaque to a school delegation, and
// confetti in the brand colours. The middle stays calm for the chat. More
// context, more confetti. At night the high windows are dark with stars.

const BRAND = ['#0065ae', '#68b022', '#dedc00', '#c50c1f', '#B5007C'] as const
const SKIN = ['#f1c9a5', '#d9a57a', '#a8754f', '#f6d7bd'] as const
const HAIR = ['#3a2212', '#e3b23c', '#5e3a20', '#2a2a2a'] as const

const r1 = (n: number): string => (Math.round(n * 10) / 10).toString()

// Confetti pieces in a tile that drifts down; denser as the context fills.
const confetti = (seed: number, size: number, count: number): string =>
  Array.from({ length: count }, (_, i) => {
    const h = hash(seed + i * 13)
    const x = h % size
    const y = (h >>> 10) % size
    const color = BRAND[(h >>> 20) % BRAND.length] as string
    const turn = (h >>> 8) % 180

    return `<rect x="${x}" y="${y}" width="9" height="5" rx="1" fill="${color}" transform="rotate(${turn} ${x} ${y})"/>`
  }).join('')

// One standing figure, feet at (x, y): head, hair, body in a colour.
const person = (x: number, y: number, s: number, body: string, i: number, arms: 'down' | 'up' | 'out'): string => {
  const skin = SKIN[i % SKIN.length] as string
  const hair = HAIR[(i * 3 + 1) % HAIR.length] as string
  const armPath =
    arms === 'up'
      ? `M${-18 * s} ${-64 * s}L${-26 * s} ${-108 * s}M${18 * s} ${-64 * s}L${26 * s} ${-108 * s}`
      : arms === 'out'
        ? `M${-18 * s} ${-64 * s}L${-34 * s} ${-36 * s}M${18 * s} ${-64 * s}L${44 * s} ${-60 * s}`
        : `M${-18 * s} ${-64 * s}L${-24 * s} ${-30 * s}M${18 * s} ${-64 * s}L${24 * s} ${-30 * s}`

  return `<g transform="translate(${x} ${y})">
<path d="M${-14 * s} 0V${-34 * s}M${14 * s} 0V${-34 * s}" stroke="#2b3550" stroke-width="${r1(10 * s)}" stroke-linecap="round"/>
<path d="${armPath}" stroke="${body}" stroke-width="${r1(9 * s)}" stroke-linecap="round"/>
<rect x="${-20 * s}" y="${-76 * s}" width="${40 * s}" height="${46 * s}" rx="${12 * s}" fill="${body}"/>
<circle cy="${-92 * s}" r="${17 * s}" fill="${skin}"/>
<path d="M${-17 * s} ${-94 * s}A${17 * s} ${17 * s} 0 0 1 ${17 * s} ${-94 * s}Z" fill="${hair}"/>
</g>`
}

// The plaque: white frame, green field, yellow stars.
const plaque = (x: number, y: number, stars: number): string => {
  const w = 56 + stars * 30

  return `<g transform="translate(${x} ${y})"><rect x="${-w / 2}" y="-34" width="${w}" height="56" rx="6" fill="#ffffff"/><rect x="${-w / 2 + 6}" y="-28" width="${w - 12}" height="44" rx="4" fill="#68b022"/>${Array.from(
    { length: stars },
    (_, i) => `<path transform="translate(${r1((i - (stars - 1) / 2) * 30)} -6) scale(.9)" d="M0 -14L4 -4L15 -4L6 3L9 14L0 7L-9 14L-6 3L-15 -4L-4 -4Z" fill="#dedc00"/>`,
  ).join('')}</g>`
}

export const backdrop: Backdrop = ({ fill, local }) => {
  const night = local !== null && (local.hour >= 18 || local.hour < 7)
  const pane = night ? '#2c3653' : '#8ec5ea'
  const many = 18 + Math.round(fill / 3)
  // Stars on the plaque: one to three, by the day of the month.
  const stars = local === null ? 3 : 1 + (local.day % 3)
  const windowStars = night
    ? Array.from({ length: 14 }, (_, i) => {
        const h = hash(i * 5 + 77)
        const left = i % 2 === 0
        return `<circle cx="${(left ? 120 : 1380) + (h % 100)}" cy="${120 + ((h >>> 9) % 130)}" r="1.6" fill="#fff4c2"/>`
      }).join('')
    : ''
  const bunting = Array.from({ length: 33 }, (_, i) => {
    const x = i * 50
    const sag = 40 * Math.sin((i / 32) * Math.PI)
    const color = BRAND[i % BRAND.length] as string

    return `<path d="M${x} ${r1(60 + sag)}L${x + 40} ${r1(60 + sag)}L${x + 20} ${r1(100 + sag)}Z" fill="${color}" opacity=".85"/>`
  }).join('')
  const audience = Array.from({ length: 34 }, (_, i) => {
    const h = hash(i * 11 + 5)
    const x = 20 + i * 48 + (h % 14)
    const y = 860 + ((h >>> 6) % 20)

    return `<circle cx="${x}" cy="${y}" r="26" fill="${HAIR[h % HAIR.length] as string}" opacity=".9"/>`
  }).join('')

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1600 900" preserveAspectRatio="xMidYMid slice">
<defs>
<linearGradient id="hall" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#141c30"/><stop offset=".6" stop-color="#22314f"/><stop offset="1" stop-color="#1c2740"/></linearGradient>
<radialGradient id="spot"><stop offset="0" stop-color="#fff4c2" stop-opacity=".22"/><stop offset="1" stop-color="#fff4c2" stop-opacity="0"/></radialGradient>
<linearGradient id="curtain" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#8e0a18"/><stop offset=".5" stop-color="#c50c1f"/><stop offset="1" stop-color="#8e0a18"/></linearGradient>
<pattern id="ca" width="420" height="420" patternUnits="userSpaceOnUse"><g opacity=".75">${confetti(5, 420, many)}</g></pattern>
<pattern id="cb" width="560" height="560" patternUnits="userSpaceOnUse"><g opacity=".55">${confetti(901, 560, Math.ceil(many / 2))}</g></pattern>
</defs>
<style>
.ca{animation:ca 50s linear infinite}.cb{animation:cb 34s linear infinite}
@keyframes ca{to{transform:translate(30px,420px)}}
@keyframes cb{to{transform:translate(-40px,560px)}}
.sp{animation:sp 9s ease-in-out infinite alternate}
@keyframes sp{to{opacity:.6}}
@media (prefers-reduced-motion: reduce){.ca,.cb,.sp{animation:none}}
</style>
<rect width="1600" height="900" fill="url(#hall)"/>
<rect x="110" y="110" width="120" height="160" rx="6" fill="${pane}"/>
<rect x="1370" y="110" width="120" height="160" rx="6" fill="${pane}"/>
${windowStars}
<path d="M110 190H230M170 110V270M1370 190H1490M1430 110V270" stroke="#4A4A4A" stroke-width="6"/>
<path d="M0 60Q800 140 1600 60" stroke="#7d8aa3" stroke-width="3" fill="none"/>
${bunting}
<rect x="560" y="170" width="480" height="70" rx="8" fill="#0065ae"/>
<text x="800" y="217" text-anchor="middle" font-family="sans-serif" font-size="34" font-weight="700" fill="#ffffff">Gütesiegel Bewegte Schule</text>
<circle cx="540" cy="205" r="10" fill="#68b022"/><circle cx="1060" cy="205" r="10" fill="#c50c1f"/>
<ellipse class="sp" cx="330" cy="640" rx="230" ry="260" fill="url(#spot)"/>
<ellipse class="sp" cx="1250" cy="640" rx="300" ry="260" fill="url(#spot)"/>
<path d="M0 0H90C120 260 70 520 110 760H0Z" fill="url(#curtain)"/>
<path d="M1600 0H1510C1480 260 1530 520 1490 760H1600Z" fill="url(#curtain)"/>
<path d="M0 760H1600V800H0Z" fill="#8b5a2b"/>
<path d="M0 760H1600" stroke="#c08a52" stroke-width="5"/>
<path d="M0 800H1600V900H0Z" fill="#141c2e"/>
${person(300, 760, 1.5, '#4A4A4A', 0, 'out')}
${plaque(400, 650, stars)}
${person(1120, 760, 1.15, '#68b022', 1, 'up')}
${person(1220, 760, 1.2, '#dedc00', 2, 'down')}
${person(1330, 760, 1.5, '#0065ae', 3, 'down')}
${person(1430, 760, 1.15, '#B5007C', 4, 'up')}
${audience}
<rect class="ca" x="0" y="-420" width="1600" height="1320" fill="url(#ca)"/>
<rect class="cb" x="0" y="-560" width="1600" height="1460" fill="url(#cb)"/>
</svg>`
}

// What the desktop backdrop shows, for screen readers.
export const alt =
  'Gütesiegel-Verleihung auf einer Bühne: rote Vorhänge, ein blaues Banner, eine Person überreicht die grüne Plakette mit gelben Sternen an eine jubelnde Schulabordnung, Konfetti in den Farben des Gütesiegels und Publikum vor der Bühne'
