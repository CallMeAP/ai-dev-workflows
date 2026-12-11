// Schulweg on the desktop: a morning street in flat colours. The sun rises
// on the left over houses and trees, the school with its blue roof and a
// brand-colour flag stands on the right, a crossing guard holds a stop sign
// at the zebra crossing and kids with backpacks walk and ride scooters
// towards the school. At night the street is empty and the windows glow.
// The middle stays open sky for the chat.
import { hash } from '../cells'
import type { Backdrop } from '../types'
import { isNight } from './band'

const BLUE = '#0065ae'
const GREEN = '#68b022'
const YELLOW = '#dedc00'
const RED = '#c50c1f'
const MAGENTA = '#B5007C'
const GREY = '#4A4A4A'
const WARM = '#ffd36b'

const HOUSES = [
  { x: 40, w: 150, h: 150, wall: '#e8d6a8', roof: '#a33a3a' },
  { x: 215, w: 120, h: 120, wall: '#d9e4ec', roof: '#6a4a3a' },
  { x: 360, w: 140, h: 170, wall: '#f0c9a8', roof: '#8a3a2a' },
  { x: 1500, w: 120, h: 130, wall: '#e4ecd6', roof: '#7a4a5a' },
]
const GROUND = 700

// A house: wall, roof, windows (lit at night) and a door.
const house = (x: number, w: number, h: number, wall: string, roof: string, night: boolean, seed: number): string => {
  const top = GROUND - h
  const windows = [0, 1]
    .flatMap(row => [0, 1, 2].map(col => ({ col, row })))
    .filter(({ col, row }) => !(row === 1 && col === 1))
    .map(({ col, row }) => {
      const lit = night && hash(seed * 11 + col * 3 + row) % 4 !== 0
      return `<rect x="${x + 18 + col * ((w - 50) / 2)}" y="${top + 22 + row * 52}" width="18" height="24" fill="${night ? (lit ? WARM : '#2f3446') : '#9fd0ee'}"/>`
    })
    .join('')

  return `<rect x="${x}" y="${top}" width="${w}" height="${h}" fill="${wall}"/>
<path d="M${x - 12} ${top}L${x + w / 2} ${top - 60}L${x + w + 12} ${top}Z" fill="${roof}"/>
${windows}<rect x="${x + w / 2 - 14}" y="${GROUND - 50}" width="28" height="50" fill="#5e3a20"/>`
}

// A round tree.
const tree = (x: number, s: number): string =>
  `<g transform="translate(${x} ${GROUND}) scale(${s})"><rect x="-6" y="-60" width="12" height="60" fill="#5a3a22"/><circle cx="0" cy="-90" r="42" fill="#3f8a3a"/><circle cx="-22" cy="-70" r="26" fill="#4f9a44"/><circle cx="24" cy="-74" r="28" fill="#4f9a44"/></g>`

// A kid seen from the side, walking right, with a backpack.
const kid = (x: number, top: string, hair: string, pack: string, cls: string): string => `<g transform="translate(${x} 790)"><g class="${cls}">
<ellipse cx="0" cy="4" rx="26" ry="5" fill="#000" opacity=".2"/>
<path d="M-6 -36L-12 0M6 -36L12 0" stroke="#2a3048" stroke-width="8" stroke-linecap="round"/>
<rect x="-30" y="-88" width="18" height="36" rx="6" fill="${pack}"/>
<path d="M-16 -36L-12 -92H12L16 -36Z" fill="${top}"/>
<circle cx="2" cy="-108" r="17" fill="#e8c4a2"/>
<path d="M-15 -108Q-16 -128 2 -128Q18 -128 18 -114Q6 -122 -6 -116Z" fill="${hair}"/>
<circle cx="10" cy="-108" r="2.2" fill="#2a2a2a"/></g></g>`

// A kid on a scooter, rolling right.
const scooter = (x: number): string => `<g transform="translate(${x} 790)"><g class="roll">
<circle cx="-30" cy="-6" r="7" fill="${GREY}"/><circle cx="34" cy="-6" r="7" fill="${GREY}"/>
<path d="M-34 -12H30L34 -70" stroke="${GREY}" stroke-width="6" fill="none" stroke-linecap="round"/><path d="M26 -70H42" stroke="${GREY}" stroke-width="6" stroke-linecap="round"/>
<path d="M-6 -48L-8 -12M6 -48L14 -24" stroke="#2a3048" stroke-width="8" stroke-linecap="round"/>
<rect x="-26" y="-98" width="18" height="34" rx="6" fill="${YELLOW}"/>
<path d="M-12 -48L-8 -104H14L18 -48Z" fill="${GREEN}"/>
<path d="M12 -96L32 -72" stroke="${GREEN}" stroke-width="7" stroke-linecap="round"/>
<circle cx="4" cy="-120" r="16" fill="#e8c4a2"/><path d="M-13 -120Q-14 -140 4 -140Q20 -140 20 -126Q8 -134 -4 -128Z" fill="#3a2a1a"/></g></g>`

// The crossing guard: yellow vest, raised stop sign.
const guard = (x: number): string => `<g transform="translate(${x} 800)">
<ellipse cx="0" cy="4" rx="30" ry="6" fill="#000" opacity=".2"/>
<path d="M-8 -50L-10 0M8 -50L10 0" stroke="#2a3048" stroke-width="10" stroke-linecap="round"/>
<path d="M-20 -50L-16 -124H16L20 -50Z" fill="${YELLOW}"/><path d="M-18 -84H18M-19 -66H19" stroke="#f4f4f4" stroke-width="5"/>
<circle cx="0" cy="-142" r="18" fill="#e8c4a2"/><path d="M-20 -150H20L14 -166H-14Z" fill="${BLUE}"/>
<g class="sign"><path d="M14 -116L44 -150" stroke="#e8c4a2" stroke-width="8" stroke-linecap="round"/><rect x="42" y="-152" width="6" height="40" fill="#8a8a8a"/>
<circle cx="45" cy="-176" r="28" fill="${RED}"/><circle cx="45" cy="-176" r="22" fill="none" stroke="#fff" stroke-width="3"/>
<text x="45" y="-170" font-family="sans-serif" font-weight="700" font-size="16" text-anchor="middle" fill="#fff">STOP</text></g></g>`

export const backdrop: Backdrop = ({ fill, local }) => {
  const night = isNight(local)
  // The sun climbs with the clock from 6:00; with no clock it sits low.
  const since = local === null ? 40 : Math.max(0, Math.min(240, (local.hour - 6) * 60 + local.minute))
  const sunY = 560 - since * 1.4
  const sky = night ? ['#0b1024', '#1b2138', '#303a58'] : since < 180 ? ['#3c5a8a', '#c98f8f', '#f4c27a'] : ['#3f7fc0', '#64a2d9', '#a9d2ef']
  // More context, more kids on the way.
  const kids = night ? 0 : 2 + Math.round(fill / 34)
  const KIDS = [
    { x: 150, top: RED, hair: '#3a2a1a', pack: BLUE },
    { x: 300, top: BLUE, hair: '#a8642a', pack: MAGENTA },
    { x: 1230, top: MAGENTA, hair: '#2a1a10', pack: GREEN },
    { x: 470, top: '#e38b2a', hair: '#d9b25a', pack: RED },
    { x: 80, top: GREEN, hair: '#5a3a22', pack: YELLOW },
  ]
  const stars = night
    ? Array.from({ length: 90 }, (_, i) => {
        const h = hash(i * 7 + 31)
        return `<circle cx="${h % 1600}" cy="${(h >>> 11) % 420}" r="${1 + ((h >>> 21) % 3) * 0.5}"${i % 4 === 0 ? ' class="tw"' : ''}/>`
      }).join('')
    : ''

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1600 900" preserveAspectRatio="xMidYMid slice">
<defs>
<linearGradient id="sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${sky[0]}"/><stop offset=".6" stop-color="${sky[1]}"/><stop offset="1" stop-color="${sky[2]}"/></linearGradient>
<radialGradient id="glow"><stop offset="0" stop-color="${WARM}" stop-opacity=".6"/><stop offset="1" stop-color="${WARM}" stop-opacity="0"/></radialGradient>
</defs>
<style>
.cl{animation:cl 90s linear infinite}@keyframes cl{to{transform:translateX(220px)}}
.bob{animation:bob 1.2s ease-in-out infinite alternate}.b2{animation-delay:-.6s}@keyframes bob{to{transform:translateY(-5px)}}
.roll{animation:roll 3s ease-in-out infinite alternate}@keyframes roll{to{transform:translateX(30px)}}
.sun{animation:sun 30s ease-in-out infinite alternate}@keyframes sun{to{transform:translateY(-14px)}}
.flag{transform-box:fill-box;transform-origin:left center;animation:flag 2s ease-in-out infinite alternate}@keyframes flag{to{transform:skewY(6deg)}}
.tw{animation:tw 6s ease-in-out infinite alternate}@keyframes tw{to{opacity:.3}}
@media (prefers-reduced-motion: reduce){.cl,.bob,.roll,.sun,.flag,.tw{animation:none}}
</style>
<rect width="1600" height="900" fill="url(#sky)"/>
<g fill="#fff4c2">${stars}</g>
${night ? '<circle cx="250" cy="140" r="34" fill="#fff4c2"/>' : `<g class="sun"><circle cx="250" cy="${sunY}" r="160" fill="url(#glow)"/><circle cx="250" cy="${sunY}" r="58" fill="${WARM}"/></g>`}
${night ? '' : `<g class="cl" fill="#f3f6fa" opacity=".85"><ellipse cx="520" cy="170" rx="90" ry="26"/><ellipse cx="560" cy="150" rx="50" ry="28"/><ellipse cx="1180" cy="120" rx="80" ry="22"/><ellipse cx="1215" cy="104" rx="44" ry="24"/></g>`}
<path d="M0 640C220 590 420 620 640 600S1100 570 1300 600S1500 620 1600 600V700H0Z" fill="${night ? '#1f2a3e' : '#7fae6a'}"/>
${HOUSES.map((h, i) => house(h.x, h.w, h.h, h.wall, h.roof, night, i)).join('\n')}
${tree(540, 1.1)}${tree(610, 0.8)}${tree(1460, 1)}
<g>
<rect x="1080" y="${GROUND - 260}" width="380" height="260" fill="#f2eee4"/>
<path d="M1060 ${GROUND - 260}L1270 ${GROUND - 350}L1480 ${GROUND - 260}Z" fill="${BLUE}"/>
<text x="1270" y="${GROUND - 278}" font-family="sans-serif" font-weight="700" font-size="30" text-anchor="middle" fill="#fff">SCHULE</text>
<rect x="1266" y="${GROUND - 450}" width="6" height="104" fill="#8a8a8a"/>
<g class="flag"><rect x="1272" y="${GROUND - 448}" width="70" height="14" fill="${GREEN}"/><rect x="1272" y="${GROUND - 434}" width="70" height="14" fill="${YELLOW}"/><rect x="1272" y="${GROUND - 420}" width="70" height="14" fill="${RED}"/></g>
${[1100, 1170, 1320, 1390].flatMap(wx => [0, 1].map(r => `<rect x="${wx}" y="${GROUND - 230 + r * 90}" width="56" height="60" fill="${night ? '#2f3446' : '#9fd0ee'}" stroke="#d8d2c4" stroke-width="4"/>`)).join('')}
<rect x="1240" y="${GROUND - 100}" width="60" height="100" fill="${GREEN}"/>
<circle cx="1270" cy="${GROUND - 122}" r="14" fill="${MAGENTA}"/><circle cx="1270" cy="${GROUND - 122}" r="6" fill="${YELLOW}"/>
</g>
<rect y="${GROUND}" width="1600" height="90" fill="${night ? '#5a5a66' : '#c9c3b8'}"/>
<rect y="${GROUND + 86}" width="1600" height="8" fill="#9a948a"/>
<rect y="${GROUND + 94}" width="1600" height="110" fill="${night ? '#33333b' : GREY}"/>
<g fill="#f4f4f4">${Array.from({ length: 6 }, (_, i) => `<rect x="${860 + i * 34}" y="${GROUND + 100}" width="20" height="100"/>`).join('')}</g>
<g fill="${YELLOW}" opacity=".6">${Array.from({ length: 10 }, (_, i) => `<rect x="${i * 160 + (i >= 5 ? 120 : 0)}" y="${GROUND + 146}" width="70" height="6"/>`).filter((_, i) => i !== 5).join('')}</g>
${night ? `<g><rect x="830" y="${GROUND - 180}" width="8" height="180" fill="#6a6a72"/><circle cx="834" cy="${GROUND - 186}" r="12" fill="${WARM}"/><circle cx="834" cy="${GROUND - 186}" r="80" fill="url(#glow)"/></g>` : guard(800)}
${KIDS.slice(0, Math.min(kids, KIDS.length)).map((k, i) => kid(k.x, k.top, k.hair, k.pack, i % 2 === 0 ? 'bob' : 'bob b2')).join('\n')}
${night ? '' : scooter(660)}
</svg>`
}

// What the desktop backdrop shows, for screen readers.
export const alt =
  'Schulweg am Morgen: Kinder mit Schultaschen gehen und fahren mit dem Roller an Häusern vorbei zur Schule, eine Schülerlotsin hält am Zebrastreifen ein Stoppschild hoch, die Sonne geht auf'
