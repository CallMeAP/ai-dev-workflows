// New Year's morning on the desktop: a wide window onto a dawn garden with
// rocket sticks in the snow; below it the room with the concert on TV,
// a steaming coffee and a cat asleep on the rug.
import { hash } from '../cells'
import type { Backdrop } from '../types'

const r1 = (n: number): number => Math.round(n * 10) / 10

// Spent rocket sticks, some with the burnt tube still on.
const sticks = (): string =>
  Array.from({ length: 16 }, (_, i) => {
    const h = hash(i + 301)
    // Keep them to the left and right thirds, away from the middle.
    const x = i < 8 ? 60 + (h % 420) : 1100 + (h % 440)
    const y = 590 + ((h >>> 9) % 40)
    const lean = ((h >>> 13) % 80) - 40
    const top = y - 90 - ((h >>> 19) % 40)
    const tube = (h >>> 5) % 2 === 0
    const tubeColor = (h >>> 7) % 3 === 0 ? '#c9952e' : '#a33a3a'
    const tx = r1(x + lean * ((y - top) / 120))

    return `<line x1="${x}" y1="${y}" x2="${tx}" y2="${top}"/>${
      // A burnt tube: a dark open top over the paper, a small cone above.
      tube
        ? `<g transform="rotate(${r1(lean / 3)} ${tx} ${top})" stroke="none"><path d="M${r1(tx - 4)} ${top - 2}L${tx} ${top - 9}L${r1(tx + 4)} ${top - 2}Z" fill="#5a3a22"/><rect x="${r1(tx - 4)}" y="${top - 2}" width="8" height="22" fill="${tubeColor}"/><rect x="${r1(tx - 4)}" y="${top - 2}" width="8" height="4" fill="#2a1a12"/></g>`
        : ''
    }`
  }).join('')

// Confetti and paper bits on the snow and on the floor.
const confetti = (y0: number, height: number, seed: number, count: number): string => {
  const colors = ['#d7263d', '#2e8b57', '#e3b23c', '#9fd8ef', '#c45ab3']

  return Array.from({ length: count }, (_, i) => {
    const h = hash(i + seed)
    const x = (h % 1600)
    const y = y0 + ((h >>> 11) % height)

    return `<rect x="${x}" y="${y}" width="5" height="3" fill="${colors[i % colors.length]}" transform="rotate(${(h >>> 20) % 90} ${x} ${y})"/>`
  }).join('')
}

// The last few stars, high up at the edges.
const stars = (): string =>
  Array.from({ length: 26 }, (_, i) => {
    const h = hash(i + 41)
    // On the right only high up, away from the sunrise.
    const x = i % 2 === 0 ? h % 480 : 1120 + (h % 480)
    const y = 20 + ((h >>> 10) % (i % 2 === 0 ? 220 : 90))

    return `<circle cx="${x}" cy="${y}" r="${1 + ((h >>> 22) % 2) * 0.6}"${i % 4 === 0 ? ' class="tw"' : ''}/>`
  }).join('')

// The orchestra on the screen: rows of small heads.
const orchestra = (): string =>
  Array.from({ length: 30 }, (_, i) => {
    const row = Math.floor(i / 10)
    const x = 165 + (i % 10) * 28 + (row % 2) * 14
    const y = 786 + row * 10

    return `<circle cx="${x}" cy="${y}" r="4.5"/>`
  }).join('')

export const backdrop: Backdrop = ({ fill, local }) => {
  // The coffee cools as the context fills: less steam, then none.
  const steam = fill < 50 ? 1 : fill < 80 ? 0.45 : 0
  // The sun and its glow only from about sunrise to sunset on 1 January.
  const sunUp = local === null || (local.hour >= 7 && local.hour < 17)

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1600 900" preserveAspectRatio="xMidYMid slice">
<defs>
<linearGradient id="sky" x1="0" y1="0" x2="0" y2="580" gradientUnits="userSpaceOnUse"><stop offset="0" stop-color="#121831"/><stop offset=".35" stop-color="#262f4a"/><stop offset=".6" stop-color="#5a4a70"/><stop offset=".85" stop-color="#c48a7c"/><stop offset="1" stop-color="#e8b08a"/></linearGradient>
<radialGradient id="sun" cx="1300" cy="560" r="300" gradientUnits="userSpaceOnUse"><stop offset="0" stop-color="#ffd9a0" stop-opacity=".9"/><stop offset=".25" stop-color="#ffb070" stop-opacity=".35"/><stop offset="1" stop-color="#ffb070" stop-opacity="0"/></radialGradient>
<linearGradient id="snow" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#d6dfe9"/><stop offset="1" stop-color="#aab6c4"/></linearGradient>
<radialGradient id="hz"><stop offset="0" stop-color="#8a7f9a" stop-opacity=".5"/><stop offset="1" stop-color="#8a7f9a" stop-opacity="0"/></radialGradient>
<linearGradient id="hall" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#9a7430"/><stop offset="1" stop-color="#5a3c14"/></linearGradient>
<linearGradient id="room" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#2e221c"/><stop offset="1" stop-color="#1e1612"/></linearGradient>
<g id="note"><ellipse cx="0" cy="0" rx="6" ry="4.5" transform="rotate(-20)"/><rect x="4.5" y="-24" width="2" height="24"/></g>
</defs>
<style>
.tw{animation:tw 7s ease-in-out infinite alternate}
@keyframes tw{to{opacity:.25}}
.haze{animation:haze 60s ease-in-out infinite alternate}
@keyframes haze{to{transform:translateX(60px)}}
.st{animation:st 6s ease-in-out infinite}
.st2{animation:st 6s ease-in-out 3s infinite}
@keyframes st{0%{opacity:0;transform:translateY(10px)}40%{opacity:${steam}}100%{opacity:0;transform:translateY(-30px)}}
.zz{animation:zz 8s ease-in-out infinite}
.zz2{animation:zz 8s ease-in-out 4s infinite}
@keyframes zz{0%{opacity:0;transform:translate(0,0)}30%{opacity:.85}100%{opacity:0;transform:translate(24px,-46px)}}
.nt{animation:nt 9s ease-in-out infinite}
.nt2{animation:nt 9s ease-in-out 4.5s infinite}
@keyframes nt{0%{opacity:0;transform:translate(0,0)}30%{opacity:.9}100%{opacity:0;transform:translate(30px,-60px)}}
.br{animation:br 5s ease-in-out infinite alternate;transform-origin:1400px 850px}
@keyframes br{to{transform:scale(1.025,1.05)}}
@media (prefers-reduced-motion: reduce){.tw,.haze,.st,.st2,.zz,.zz2,.nt,.nt2,.br{animation:none}.st,.st2{opacity:${steam}}.zz,.nt{opacity:.8}.zz2,.nt2{opacity:0}}
</style>
<rect width="1600" height="900" fill="url(#sky)"/>
${sunUp ? '<rect width="1600" height="900" fill="url(#sun)"/>' : ''}
<g fill="#fff4c2">${stars()}</g>
${sunUp ? '<circle cx="1300" cy="555" r="38" fill="#ffe2b0" opacity=".9"/>' : ''}
<path d="M0 560 Q200 520 420 552 T860 548 T1300 556 T1600 540 V600 H0Z" fill="#3e3f5e"/>
<g fill="#1f3a30">${Array.from({ length: 30 }, (_, i) => {
    const h = hash(i + 900)
    const x = (i * 55 + (h % 30)) % 1600
    const s = 18 + (h >>> 8) % 22

    return `<path d="M${x} ${575 - s}L${x - s * 0.45} 580H${x + s * 0.45}Z"/>`
  }).join('')}</g>
<g class="haze" fill="url(#hz)"><ellipse cx="300" cy="470" rx="260" ry="34"/><ellipse cx="1150" cy="430" rx="220" ry="26"/><ellipse cx="760" cy="510" rx="320" ry="22"/></g>
<path d="M0 578 Q400 560 800 574 T1600 566 V660 H0Z" fill="url(#snow)"/>
<g fill="#aab4c0" opacity=".7">${Array.from({ length: 9 }, (_, i) => `<ellipse cx="${200 + i * 26}" cy="${640 - i * 6}" rx="6" ry="3"/>`).join('')}</g>
<g stroke="#9a6a3a" stroke-width="2" stroke-linecap="round">${sticks()}</g>
<g opacity=".85">${confetti(590, 60, 700, 40)}</g>
<g fill="#3a2416"><rect x="0" y="0" width="1600" height="16"/><rect x="527" y="0" width="12" height="660"/><rect x="1061" y="0" width="12" height="660"/><rect x="0" y="652" width="1600" height="22"/></g>
<rect x="0" y="674" width="1600" height="226" fill="url(#room)"/>
<rect x="0" y="846" width="1600" height="54" fill="#3a2618"/>
<g fill="none" stroke-width="3" opacity=".8"><path d="M0 30 Q60 70 120 34 T240 40 T360 30" stroke="#d7263d"/><path d="M1600 34 Q1530 76 1470 40 T1350 44 T1240 30" stroke="#e3b23c"/><path d="M20 20 Q50 90 30 150 T60 260" stroke="#2e8b57"/><path d="M1580 24 Q1550 100 1570 170 T1540 280" stroke="#c45ab3"/></g>
<g opacity=".7">${confetti(852, 40, 1300, 36)}</g>
<rect x="110" y="820" width="470" height="30" rx="4" fill="#4a2c14"/>
<rect x="140" y="692" width="320" height="130" rx="6" fill="#111"/>
<rect x="150" y="702" width="300" height="110" fill="url(#hall)"/>
<g fill="#ffd36b" opacity=".9"><circle cx="200" cy="722" r="5"/><circle cx="300" cy="716" r="6"/><circle cx="400" cy="722" r="5"/></g>
<g fill="#e88aa8"><circle cx="166" cy="768" r="5"/><circle cx="178" cy="772" r="4"/><circle cx="434" cy="768" r="5"/><circle cx="422" cy="772" r="4"/></g>
<g fill="#2a1a0a" opacity=".9">${orchestra()}</g>
<g fill="#f0e0c0"><circle cx="300" cy="768" r="6"/><rect x="295" y="774" width="10" height="20"/><line x1="305" y1="776" x2="326" y2="758" stroke="#f0e0c0" stroke-width="2"/></g>
<g fill="#fff4c2"><use href="#note" x="230" y="770" class="nt"/><use href="#note" x="360" y="766" class="nt2"/></g>
<circle cx="448" cy="816" r="2.5" fill="#d7263d"/>
<g transform="translate(510 808)"><ellipse cx="0" cy="0" rx="20" ry="13" fill="#f2a6b4"/><circle cx="17" cy="-5" r="9" fill="#f2a6b4"/><ellipse cx="25" cy="-3" rx="4" ry="3" fill="#e07c90"/><path d="M12 -13l3 -7 4 6z" fill="#e07c90"/></g>
<g transform="translate(555 808)" fill="#2e8b57"><circle cx="-6" cy="-6" r="6"/><circle cx="6" cy="-6" r="6"/><circle cx="-6" cy="6" r="6"/><circle cx="6" cy="6" r="6"/></g>
<rect x="1080" y="818" width="150" height="14" rx="3" fill="#5a3a22"/><rect x="1095" y="832" width="10" height="50" fill="#4a2c14"/><rect x="1205" y="832" width="10" height="50" fill="#4a2c14"/>
<path d="M1135 788 h40 l-4 30 h-32z" fill="#efe6da"/><path d="M1175 796 q16 2 12 12 q-3 8 -14 6" fill="none" stroke="#efe6da" stroke-width="4"/><ellipse cx="1155" cy="789" rx="19" ry="3.5" fill="#4a2a14"/><ellipse cx="1155" cy="819" rx="30" ry="4" fill="#d8ccbc"/>
<g fill="none" stroke="#c8d0dc" stroke-width="3" stroke-linecap="round"><path class="st" d="M1148 778 q-8 -12 0 -24 t0 -24" opacity="${steam}"/><path class="st2" d="M1162 778 q8 -12 0 -24 t0 -24" opacity="${steam}"/></g>
<ellipse cx="1420" cy="866" rx="150" ry="22" fill="#7a2e2e"/><ellipse cx="1420" cy="866" rx="120" ry="15" fill="none" stroke="#9a4a3a" stroke-width="3"/>
<g class="br"><ellipse cx="1405" cy="852" rx="62" ry="26" fill="#c8884a"/><path d="M1350 860 q-20 10 10 18 q50 8 90 -4" fill="none" stroke="#b07038" stroke-width="12" stroke-linecap="round"/><circle cx="1458" cy="846" r="20" fill="#c8884a"/><path d="M1446 830l4 -16 9 12z M1462 828l9 -13 4 16z" fill="#b07038"/><path d="M1450 848 q4 3 8 0 M1462 848 q4 3 8 0" stroke="#3a2212" stroke-width="2" fill="none"/><path d="M1385 836 q10 -6 20 0 M1395 846 q10 -6 20 0" stroke="#a86a34" stroke-width="3" fill="none"/></g>
<g fill="#9fd8ef" font-family="Georgia, serif" font-style="italic"><text x="1480" y="820" font-size="22" class="zz">z</text><text x="1490" y="806" font-size="28" class="zz2">Z</text></g>
</svg>`
}

// What the desktop backdrop shows, for screen readers.
export const alt =
  "New Year's morning: a wide window onto a dawn garden with spent rocket sticks and confetti in the snow; inside, the Neujahrskonzert on TV, a steaming coffee, a marzipan pig and a clover for luck, and a cat asleep on the rug"
