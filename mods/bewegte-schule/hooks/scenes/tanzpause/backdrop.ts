// Tanzpause on the desktop: a classroom in flat colours with the desks pushed
// to both walls and the chairs stacked on them. A radio stands on the left
// stack, music notes float up from it, and the class dances in the middle of
// the floor: arms up, swaying, jumping. Soft light spots in the brand colours
// lie on the floor. The kids and notes move (CSS only, still under reduced
// motion). At night the room is empty and dark. The middle of the wall stays
// plain for the chat.
import { hash } from '../cells'
import type { Backdrop } from '../types'
import { isNight } from './band'

const BRAND = ['#0065ae', '#68b022', '#dedc00', '#c50c1f', '#B5007C']
const SKIN = ['#e8c4a2', '#c99a74', '#f0d2b4', '#a8764e']
const HAIR = ['#3a2a1a', '#a8642a', '#d9b25a', '#2a1a10', '#5a3a22']
const MOVES = ['j', 's', 'w'] as const

// A dancing kid seen from the front: arms up, or one arm out.
const kid = (x: number, y: number, i: number): string => {
  const top = BRAND[i % BRAND.length] as string
  const skin = SKIN[hash(i + 3) % SKIN.length] as string
  const hair = HAIR[hash(i + 9) % HAIR.length] as string
  const move = MOVES[hash(i * 11 + 5) % MOVES.length] as string
  const arms =
    hash(i * 7) % 2 === 0
      ? `M-14 -96L-34 -150M14 -96L34 -150`
      : `M-14 -96L-46 -112M14 -96L30 -146`

  return `<g transform="translate(${x} ${y})"><g class="${move}" style="animation-delay:-${(hash(i) % 20) / 10}s">
<path d="M-8 -50L-16 0M8 -50L16 0" stroke="#3a4a6a" stroke-width="11" stroke-linecap="round"/>
<path d="M-20 -46L-16 -104H16L20 -46Z" fill="${top}"/>
<path d="${arms}" stroke="${top}" stroke-width="9" stroke-linecap="round"/>
<circle cx="0" cy="-126" r="20" fill="${skin}"/>
<path d="M-21 -126Q-21 -150 0 -150Q21 -150 21 -128Q10 -138 -4 -136Q-14 -134 -21 -126Z" fill="${hair}"/>
<circle cx="-7" cy="-126" r="2.2" fill="#2a2a2a"/><circle cx="7" cy="-126" r="2.2" fill="#2a2a2a"/><path d="M-7 -117Q0 -110 7 -117" stroke="#2a2a2a" stroke-width="2" fill="none"/></g></g>`
}

// Desks stacked at a wall, chairs upside down on top.
const stack = (x: number): string =>
  `<rect x="${x}" y="700" width="200" height="16" fill="#b8895a"/><path d="M${x + 12} 716V840M${x + 188} 716V840" stroke="#9a6a3a" stroke-width="10"/>
<rect x="${x + 10}" y="610" width="180" height="14" fill="#b8895a"/><path d="M${x + 20} 624V700M${x + 180} 624V700" stroke="#9a6a3a" stroke-width="8"/>
<path d="M${x + 30} 610V560M${x + 70} 610V560M${x + 130} 610V560M${x + 170} 610V560" stroke="#6a6a72" stroke-width="6"/><rect x="${x + 24}" y="592" width="52" height="8" fill="#6a6a72"/><rect x="${x + 124}" y="592" width="52" height="8" fill="#6a6a72"/>`

export const backdrop: Backdrop = ({ fill, local }) => {
  const night = isNight(local)
  const wall = night ? '#363444' : '#f1e6cc'
  const low = night ? '#302e3c' : '#e2d2ae'
  const floor = night ? '#4a3a2c' : '#c49a68'
  const pane = night ? '#1b2138' : '#8ec5ea'
  // The fuller the context, the more notes in the air.
  const notes = night
    ? ''
    : Array.from({ length: 6 + Math.round(fill / 10) }, (_, i) => {
        const h = hash(i * 29 + 3)
        const x = 150 + (h % 1300)
        const y = 520 + ((h >>> 8) % 160)
        const glyph = ['♪', '♫', '♬'][i % 3]

        return `<text class="n" style="animation-delay:-${(h >>> 4) % 9}s" x="${x}" y="${y}" font-size="${36 + (h % 20)}" fill="${BRAND[i % BRAND.length]}">${glyph}</text>`
      }).join('')
  const kids = night
    ? ''
    : [
        ...[420, 560, 700, 840, 980, 1120].map((x, i) => ({ x, y: 800, i })),
        ...[490, 630, 770, 910, 1050].map((x, i) => ({ x, y: 860, i: i + 6 })),
      ]
        .map(({ x, y, i }) => kid(x, y, i))
        .join('\n')
  const spots = night
    ? ''
    : BRAND.map((c, i) => `<ellipse class="sp" style="animation-delay:-${i * 2}s" cx="${360 + i * 200}" cy="${850 - (i % 2) * 20}" rx="110" ry="24" fill="${c}" opacity=".18"/>`).join('')
  const bunting = Array.from({ length: 27 }, (_, i) => {
    const x = 20 + i * 60
    const y = 60 + Math.round(Math.sin((i / 26) * Math.PI * 3) * 6)

    return `<path d="M${x} ${y}L${x + 40} ${y}L${x + 20} ${y + 34}Z" fill="${BRAND[i % BRAND.length]}"/>`
  }).join('')
  const stars = night
    ? Array.from({ length: 14 }, (_, i) => {
        const h = hash(i * 13 + 5)
        return `<circle cx="${1180 + (h % 320)}" cy="${170 + ((h >>> 9) % 250)}" r="2"/>`
      }).join('')
    : ''

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1600 900" preserveAspectRatio="xMidYMid slice">
<style>
.j{animation:j 1.2s ease-in-out infinite}@keyframes j{0%,100%{transform:translateY(0)}50%{transform:translateY(-26px)}}
.s{animation:s 1.6s ease-in-out infinite}@keyframes s{0%,100%{transform:rotate(-6deg)}50%{transform:rotate(6deg)}}
.w{animation:w 2s ease-in-out infinite}@keyframes w{0%,100%{transform:translateX(-10px)}50%{transform:translateX(10px)}}
.n{animation:n 9s linear infinite;font-family:sans-serif}@keyframes n{0%{transform:translateY(0);opacity:0}15%{opacity:.9}100%{transform:translateY(-200px);opacity:0}}
.sp{animation:sp 10s ease-in-out infinite alternate}@keyframes sp{to{transform:translateX(160px)}}
.cl{animation:cl 70s linear infinite}@keyframes cl{to{transform:translateX(260px)}}
@media (prefers-reduced-motion: reduce){.j,.s,.w,.n,.sp,.cl{animation:none}.n{opacity:.8}}
</style>
<rect width="1600" height="900" fill="${wall}"/>
<rect width="1600" height="40" fill="${night ? '#2c2c38' : '#ece7dc'}"/>
<path d="M0 60Q400 76 800 60T1600 60" stroke="#9a9a9a" stroke-width="2" fill="none"/>
<g opacity="${night ? 0.4 : 1}">${bunting}</g>
<g fill="${night ? '#5a5a66' : '#fff1b8'}"><rect x="360" y="40" width="160" height="10" rx="4"/><rect x="1080" y="40" width="160" height="10" rx="4"/></g>
<rect y="560" width="1600" height="160" fill="${low}"/>
<rect y="720" width="1600" height="180" fill="${floor}"/>
<g stroke="${night ? '#3c2f24' : '#a87e50'}" stroke-width="2">${[760, 810, 870].map(y => `<line x1="0" x2="1600" y1="${y}" y2="${y}"/>`).join('')}</g>
${spots}
<g>
<rect x="50" y="150" width="440" height="300" fill="#7a4a2a"/>
<rect x="62" y="162" width="416" height="276" fill="${night ? '#22402b' : '#2f5d3a'}"/>
<rect x="50" y="450" width="440" height="12" fill="#7a4a2a"/>
<g font-family="sans-serif" fill="#f4f4f4" opacity="${night ? 0.5 : 0.9}"><text x="92" y="240" font-size="52">${night ? 'Bis morgen!' : 'Tanzpause ♪'}</text>${night ? '' : '<text x="92" y="320" font-size="34">Bewegungspause</text>'}</g>
</g>
<g>
<rect x="1150" y="140" width="380" height="330" fill="#f4f4f4"/>
<rect x="1166" y="156" width="166" height="298" fill="${pane}"/><rect x="1348" y="156" width="166" height="298" fill="${pane}"/>
${night ? `<g fill="#fff4c2">${stars}</g><circle cx="1440" cy="210" r="22" fill="#fff4c2"/>` : `<g class="cl" fill="#ffffff" opacity=".9"><ellipse cx="1210" cy="220" rx="40" ry="14"/><ellipse cx="1230" cy="208" rx="24" ry="14"/></g><path d="M1166 454V400Q1240 370 1332 396V454ZM1348 454V392Q1430 372 1514 400V454Z" fill="#7fae6a"/>`}
<rect x="1140" y="466" width="400" height="14" fill="#f4f4f4"/>
</g>
${stack(20)}${stack(1380)}
<g transform="translate(70 540)"><rect width="100" height="52" rx="8" fill="${night ? '#5a5a66' : '#c50c1f'}"/><circle cx="30" cy="26" r="15" fill="#4A4A4A"/><rect x="58" y="14" width="30" height="6" fill="#f4f4f4"/><rect x="58" y="28" width="30" height="6" fill="#f4f4f4"/><path d="M20 0L40 -26" stroke="#4A4A4A" stroke-width="4"/></g>
${notes}
${kids}
</svg>`
}

// What the desktop backdrop shows, for screen readers.
export const alt =
  'Tanzpause im Klassenzimmer: die Bänke sind an die Wände geschoben, die Sessel daraufgestapelt, ein Radio spielt, Noten schweben durch den Raum und die Kinder tanzen in der Mitte, auf dem Boden liegen bunte Lichtflecken'
