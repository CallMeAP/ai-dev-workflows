// Klassenzimmer on the desktop: a classroom in flat colours. The green Tafel
// on the left with chalk writing and the teacher beside it, a window on the
// right, bunting in the brand colours under the ceiling, and two rows of
// desks with kids at the bottom, some on Sitzbälle. Every 40 s the kids stand
// up and stretch their arms (CSS only, still under reduced motion). At night
// the room is empty and dark. The middle of the wall stays plain for the chat.
import { hash } from '../cells'
import type { Backdrop } from '../types'
import { isNight } from './band'

const BRAND = ['#0065ae', '#68b022', '#dedc00', '#c50c1f', '#B5007C']
const SKIN = ['#e8c4a2', '#c99a74', '#f0d2b4', '#a8764e']
const HAIR = ['#3a2a1a', '#a8642a', '#d9b25a', '#2a1a10', '#5a3a22']

// A seated kid seen from the front, behind a desk; the arms go up in the pause.
const kid = (x: number, y: number, i: number, ball: boolean): string => {
  const top = BRAND[i % BRAND.length] as string
  const skin = SKIN[hash(i + 3) % SKIN.length] as string
  const hair = HAIR[hash(i + 9) % HAIR.length] as string
  const seat = ball
    ? `<circle cx="0" cy="34" r="30" fill="${BRAND[(i + 2) % BRAND.length]}"/><path d="M-20 26Q0 16 20 26" stroke="#fff" stroke-width="3" fill="none" opacity=".5"/>`
    : `<rect x="-26" y="20" width="52" height="10" fill="#6a6a72"/><path d="M-22 30V62M22 30V62" stroke="#6a6a72" stroke-width="5"/>`

  return `<g transform="translate(${x} ${y})">${seat}<g class="kid">
<path d="M-20 22L-16 -34H16L20 22Z" fill="${top}"/>
<path class="dn" d="M-16 -24L-30 12M16 -24L30 12" stroke="${top}" stroke-width="9" stroke-linecap="round"/>
<path class="up" d="M-16 -28L-28 -82M16 -28L28 -82" stroke="${top}" stroke-width="9" stroke-linecap="round"/>
<circle cx="0" cy="-54" r="19" fill="${skin}"/>
<path d="M-20 -54Q-20 -78 0 -78Q20 -78 20 -56Q10 -66 -4 -64Q-14 -62 -20 -54Z" fill="${hair}"/>
<circle cx="-7" cy="-54" r="2.2" fill="#2a2a2a"/><circle cx="7" cy="-54" r="2.2" fill="#2a2a2a"/><path d="M-6 -45Q0 -41 6 -45" stroke="#2a2a2a" stroke-width="2" fill="none"/></g></g>`
}

// A desk in front of a kid.
const desk = (x: number, y: number, w: number): string =>
  `<rect x="${x - w / 2}" y="${y}" width="${w}" height="14" fill="#b8895a"/><rect x="${x - w / 2 + 6}" y="${y + 14}" width="${w - 12}" height="40" fill="#9a6a3a"/>`

export const backdrop: Backdrop = ({ fill, local }) => {
  const night = isNight(local)
  // The wall clock shows Vienna time; with no clock, ten o'clock.
  const hour = local?.hour ?? 10
  const minute = local?.minute ?? 0
  const wall = night ? '#363444' : '#f1e6cc'
  const low = night ? '#302e3c' : '#e2d2ae'
  const floor = night ? '#4a3a2c' : '#b8895a'
  const pane = night ? '#1b2138' : '#8ec5ea'
  // The fuller the context, the more Sitzbälle.
  const share = 20 + Math.round(fill * 0.6)
  const back = [680, 840, 1000, 1160, 1320, 1480]
  const front = [760, 920, 1080, 1240, 1400]
  const kids = night
    ? ''
    : [...back.map((x, i) => ({ x, y: 690, i })), ...front.map((x, i) => ({ x, y: 790, i: i + 6 }))]
        .map(({ x, y, i }) => kid(x, y, i, (hash(i * 41 + 7) >>> 8) % 100 < share) + desk(x, y + 4, 120))
        .join('\n')
  const empty = night ? [...back.map(x => desk(x, 694, 120)), ...front.map(x => desk(x, 794, 120))].join('') : ''
  const bunting = Array.from({ length: 27 }, (_, i) => {
    const x = 20 + i * 60
    const y = 60 + Math.round(Math.sin((i / 26) * Math.PI * 3) * 6)

    return `<path d="M${x} ${y}L${x + 40} ${y}L${x + 20} ${y + 34}Z" fill="${BRAND[i % BRAND.length]}"/>`
  }).join('')
  const stars = night
    ? Array.from({ length: 14 }, (_, i) => {
        const h = hash(i * 13 + 5)
        return `<circle cx="${1180 + (h % 320)}" cy="${170 + ((h >>> 9) % 280)}" r="2"/>`
      }).join('')
    : ''

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1600 900" preserveAspectRatio="xMidYMid slice">
<style>
.up{opacity:0}
.kid{animation:st 40s ease-in-out infinite}
.up{animation:up 40s ease-in-out infinite}.dn{animation:dn 40s ease-in-out infinite}
@keyframes st{0%,82%{transform:translateY(0)}84%,96%{transform:translateY(-34px)}98%,100%{transform:translateY(0)}}
@keyframes up{0%,83%{opacity:0}85%,95%{opacity:1}97%,100%{opacity:0}}
@keyframes dn{0%,83%{opacity:1}85%,95%{opacity:0}97%,100%{opacity:1}}
.cl{animation:cl 70s linear infinite}@keyframes cl{to{transform:translateX(260px)}}
.tch{animation:tch 12s ease-in-out infinite alternate}@keyframes tch{to{transform:translateX(40px)}}
@media (prefers-reduced-motion: reduce){.kid,.up,.dn,.cl,.tch{animation:none}}
</style>
<rect width="1600" height="900" fill="${wall}"/>
<rect width="1600" height="40" fill="${night ? '#2c2c38' : '#ece7dc'}"/>
<path d="M0 60Q400 76 800 60T1600 60" stroke="#9a9a9a" stroke-width="2" fill="none"/>
<g opacity="${night ? 0.4 : 1}">${bunting}</g>
<g fill="${night ? '#5a5a66' : '#fff1b8'}"><rect x="360" y="40" width="160" height="10" rx="4"/><rect x="1080" y="40" width="160" height="10" rx="4"/></g>
<rect y="560" width="1600" height="140" fill="${low}"/>
<rect y="700" width="1600" height="200" fill="${floor}"/>
<g stroke="${night ? '#3c2f24' : '#a2774c'}" stroke-width="2">${[740, 790, 850].map(y => `<line x1="0" x2="1600" y1="${y}" y2="${y}"/>`).join('')}</g>
<g>
<rect x="50" y="150" width="440" height="300" fill="#7a4a2a"/>
<rect x="62" y="162" width="416" height="276" fill="${night ? '#22402b' : '#2f5d3a'}"/>
<rect x="50" y="450" width="440" height="12" fill="#7a4a2a"/>
<g font-family="sans-serif" fill="#f4f4f4" opacity="${night ? 0.5 : 0.9}">
<text x="92" y="230" font-size="44">${night ? 'Bis morgen!' : '1 + 1 = 2'}</text>
${night ? '' : '<text x="92" y="300" font-size="36">ABC</text><path d="M300 360L340 290L380 360Z M410 330m-26 0a26 26 0 1 0 52 0a26 26 0 1 0 -52 0" stroke="#f4f4f4" stroke-width="4" fill="none"/>'}
</g>
<rect x="160" y="454" width="40" height="6" fill="#f4f4f4"/>
</g>
${night ? '' : `<g class="tch"><g transform="translate(540 660)">
<path d="M-12 -70L-16 0M12 -70L16 0" stroke="#2a3048" stroke-width="12" stroke-linecap="round"/>
<path d="M-28 -70L-22 -170H22L28 -70Z" fill="#0065ae"/>
<path d="M-20 -160L-60 -200" stroke="#0065ae" stroke-width="11" stroke-linecap="round"/>
<circle cx="0" cy="-196" r="24" fill="#e8c4a2"/><path d="M-26 -196Q-28 -228 0 -228Q28 -228 26 -196Q22 -170 30 -150Q14 -170 14 -206Q-6 -214 -18 -200Q-20 -170 -30 -150Q-24 -170 -26 -196Z" fill="#5a3a22"/></g></g>`}
<g>
<rect x="1150" y="140" width="380" height="330" fill="#f4f4f4"/>
<rect x="1166" y="156" width="166" height="298" fill="${pane}"/><rect x="1348" y="156" width="166" height="298" fill="${pane}"/>
${night ? `<g fill="#fff4c2">${stars}</g><circle cx="1440" cy="210" r="22" fill="#fff4c2"/>` : `<g class="cl" fill="#ffffff" opacity=".9"><ellipse cx="1210" cy="220" rx="40" ry="14"/><ellipse cx="1230" cy="208" rx="24" ry="14"/></g><path d="M1166 454V400Q1240 370 1332 396V454ZM1348 454V392Q1430 372 1514 400V454Z" fill="#7fae6a"/>`}
<rect x="1140" y="466" width="400" height="14" fill="#f4f4f4"/>
</g>
<g transform="translate(800 120)"><circle r="40" fill="#fff" stroke="#4A4A4A" stroke-width="6"/>
<path d="M0 0V-28" transform="rotate(${minute * 6})" stroke="#4A4A4A" stroke-width="4" stroke-linecap="round"/><path d="M0 0V-18" transform="rotate(${(hour % 12) * 30 + minute / 2})" stroke="#4A4A4A" stroke-width="6" stroke-linecap="round"/></g>
${empty}
${kids}
</svg>`
}

// What the desktop backdrop shows, for screen readers.
export const alt =
  'Ein Klassenzimmer: links die grüne Tafel mit Kreideschrift und die Lehrerin, rechts ein Fenster, unter der Decke Wimpel in den Farben der Bewegten Schule, unten Bänke mit Kindern, manche auf Sitzbällen, die sich in der Bewegungspause strecken'
