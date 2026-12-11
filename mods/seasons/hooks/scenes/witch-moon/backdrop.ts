import { hash } from '../cells'
import type { Backdrop } from '../types'

// Halloween on the desktop: a witch on her broom in front of a huge moon on
// the right, a black cat on a fence low on the left, a bare tree, stars and
// autumn leaves drifting by. The middle stays dark and quiet for the chat.
// More context, more fallen leaves on the ground.

const STAR = '#fff4c2'
const INK = '#0b0a12'
const FENCE = '#2b2433'
const LEAVES = ['#d9772b', '#b8452a', '#e3b23c', '#c8622a'] as const

const r1 = (n: number): string => (Math.round(n * 10) / 10).toString()

// Stars in the upper sky, away from the moon; every fourth one twinkles.
const stars = (): string =>
  Array.from({ length: 130 }, (_, i) => {
    const h = hash(i * 11 + 7)
    const x = h % 1600
    const y = ((h >>> 11) % 560) + 10
    if (Math.hypot(x - 1180, y - 330) < 300) {
      return ''
    }
    const r = 0.8 + ((h >>> 21) % 4) * 0.4
    const cls = i % 4 === 0 ? ` class="tw t${i % 3}"` : ''

    return `<circle cx="${x}" cy="${y}" r="${r1(r)}"${cls}/>`
  }).join('')

// Leaves drifting down and to the left, near the edges and the bottom.
const drifting = (): string =>
  Array.from({ length: 12 }, (_, i) => {
    const h = hash(i * 17 + 3)
    // Start along the right edge, at different points of the drift.
    const x = 1450 + (h % 200)
    const y = -40 + ((h >>> 9) % 420)
    const s = 0.7 + ((h >>> 18) % 5) / 10
    const time = 26 + (h % 14)

    return `<g transform="translate(${x} ${y})"><g class="lf" style="animation-duration:${time}s;animation-delay:-${(h >>> 4) % time}s"><use href="#leaf" fill="${LEAVES[i % 4]}" transform="scale(${s}) rotate(${(h >>> 3) % 360})"/></g></g>`
  }).join('')

// Fallen leaves on the ground; more as the context fills.
const fallen = (count: number): string =>
  Array.from({ length: count }, (_, i) => {
    const h = hash(i * 23 + 9)
    const x = (h % 1560) + 20
    const y = 842 + ((h >>> 10) % 50)

    return `<use href="#leaf" fill="${LEAVES[i % 4]}" opacity=".8" transform="translate(${x} ${y}) rotate(${(h >>> 4) % 360}) scale(.8 .45)"/>`
  }).join('')

// Fence pickets with pointed tops, from x0 to x1.
const pickets = (x0: number, x1: number, foot: number): string => {
  const parts: string[] = []
  for (let x = x0; x <= x1; x += 46) {
    const tall = 96 + (hash(x) % 14)
    parts.push(`M${x} ${foot}V${foot - tall}L${x + 11} ${foot - tall - 16}L${x + 22} ${foot - tall}V${foot}Z`)
  }

  return parts.join('')
}

export const backdrop: Backdrop = ({ fill }) => {
  const many = 8 + Math.round(fill / 3)

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1600 900" preserveAspectRatio="xMidYMid slice">
<defs>
<linearGradient id="sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#0b1024"/><stop offset=".55" stop-color="#1b2138"/><stop offset=".85" stop-color="#2c2a4a"/></linearGradient>
<radialGradient id="moon" cx=".42" cy=".4" r=".65"><stop offset="0" stop-color="#fbe7a6"/><stop offset=".7" stop-color="#f4d27a"/><stop offset="1" stop-color="#e2a94e"/></radialGradient>
<radialGradient id="halo"><stop offset=".45" stop-color="#f4d27a" stop-opacity=".22"/><stop offset="1" stop-color="#f4d27a" stop-opacity="0"/></radialGradient>
<symbol id="leaf" overflow="visible"><path d="M0 -14C9 -8 11 4 0 14C-11 4 -9 -8 0 -14ZM0 -14V17" stroke="#5a2a12" stroke-width="1.2"/></symbol>
</defs>
<style>
.tw{animation:tw 7s ease-in-out infinite alternate}.t1{animation-delay:-2.5s}.t2{animation-delay:-5s}
@keyframes tw{to{opacity:.3}}
.wi{animation:wi 16s ease-in-out infinite alternate}
@keyframes wi{0%{transform:translate(-60px,12px)}50%{transform:translate(0,-10px)}100%{transform:translate(60px,8px)}}
.lf{animation:lf 30s linear infinite}
@keyframes lf{0%{transform:translate(0,0) rotate(0);opacity:0}8%{opacity:.9}100%{transform:translate(-520px,620px) rotate(540deg);opacity:0}}
.ey{transform-box:fill-box;transform-origin:center;animation:ey 9s infinite}
@keyframes ey{0%,94%,100%{transform:scaleY(1)}97%{transform:scaleY(.1)}}
.tl{transform-box:fill-box;transform-origin:0 0;animation:tl 8s ease-in-out infinite alternate}
@keyframes tl{to{transform:rotate(8deg)}}
@media (prefers-reduced-motion: reduce){.tw,.wi,.lf,.ey,.tl{animation:none}.lf{opacity:0}}
</style>
<rect width="1600" height="900" fill="url(#sky)"/>
<g fill="${STAR}">${stars()}</g>
<circle cx="1180" cy="330" r="420" fill="url(#halo)"/>
<circle cx="1180" cy="330" r="250" fill="url(#moon)"/>
<g fill="#d9a955" opacity=".35"><circle cx="1110" cy="260" r="38"/><circle cx="1260" cy="390" r="52"/><circle cx="1230" cy="220" r="20"/><circle cx="1090" cy="420" r="26"/><circle cx="1330" cy="290" r="16"/></g>
${drifting()}
<g class="wi"><g transform="translate(1170 330) rotate(-8)" fill="${INK}">
<path d="M-200 38L-262 12L-252 40L-274 52L-248 62L-262 86L-196 52Z"/>
<path d="M-205 44L150 -6" stroke="${INK}" stroke-width="9" stroke-linecap="round"/>
<path d="M-10 -36C-48 -30 -96 -6 -132 22C-96 22 -50 18 -8 14Z"/>
<path d="M-14 22C-30 -6 -24 -40 4 -52L28 -46C38 -20 38 4 30 22Z"/>
<path d="M18 18L46 40L66 34L70 42L40 52L10 30Z"/>
<path d="M8 -30L58 2" stroke="${INK}" stroke-width="9" stroke-linecap="round"/>
<circle cx="16" cy="-62" r="15"/>
<path d="M28 -66L44 -58L28 -54Z"/>
<path d="M-24 -72C-6 -78 30 -78 48 -70C30 -66 -6 -66 -24 -72Z"/>
<path d="M-6 -74Q0 -110 -28 -132Q-12 -122 6 -110Q20 -96 30 -74Z"/>
</g></g>
<path d="M0 820C220 790 460 806 700 816S1240 800 1600 818V900H0Z" fill="#121426"/>
<path d="M0 846C300 832 640 852 980 844S1400 836 1600 850V900H0Z" fill="#0d0f1c"/>
<g stroke="${INK}" stroke-linecap="round" fill="none">
<path d="M70 850C76 760 64 660 92 560" stroke-width="26"/>
<path d="M88 600C130 560 170 548 214 508M214 508C236 470 240 440 262 420M214 508C250 500 280 506 310 490M84 660C50 620 30 600 0 590M92 560C84 510 100 470 90 420M90 420C70 400 54 380 40 350M90 420C118 396 130 370 150 350" stroke-width="9"/>
<path d="M262 420L276 398M310 490L336 492M150 350L166 330M40 350L30 330M0 590L-10 584" stroke-width="5"/>
</g>
<g fill="${FENCE}">
<path d="${pickets(150, 760, 860)}"/>
<rect x="140" y="790" width="650" height="12" rx="3"/><rect x="140" y="830" width="650" height="12" rx="3"/>
<rect x="404" y="720" width="34" height="140"/><rect x="398" y="712" width="46" height="10" rx="3"/>
</g>
<g fill="${INK}">
<path class="tl" d="M438 708C470 712 476 744 458 770C452 780 460 790 470 786" stroke="${INK}" stroke-width="8" fill="none" stroke-linecap="round"/>
<path d="M392 712C386 680 396 650 412 638C428 650 440 680 434 712Z"/>
<ellipse cx="420" cy="690" rx="24" ry="30"/>
<circle cx="420" cy="628" r="22"/>
<path d="M400 620L402 590L418 610ZM440 620L438 590L422 610Z"/>
</g>
<g fill="#f2e13a"><ellipse class="ey" cx="411" cy="626" rx="5" ry="6"/><ellipse class="ey" cx="429" cy="626" rx="5" ry="6"/></g>
<g>${fallen(many)}</g>
</svg>`
}

// What the desktop backdrop shows, for screen readers.
export const alt =
  'A witch on a broomstick flying across a huge golden moon at night, a black cat with yellow eyes sitting on a wooden fence below, a bare tree, stars and autumn leaves drifting on the wind'
