// Sleigh hangar on the desktop: a big open door onto the night sky in the
// middle (calm under the chat), the sleigh, elves and reindeer at the bottom.
import { hash } from '../cells'
import type { Backdrop, LocalTime } from '../types'

const r1 = (n: number): number => Math.round(n * 10) / 10

// Door opening.
const DX = 380
const DY = 130
const DW = 840
const DH = 560

// A reindeer standing at (x, y) = hooves on the ground, facing left unless flipped.
const deer = (x: number, y: number, s: number, flip: boolean, cls: string): string =>
  `<g transform="translate(${x} ${y}) scale(${flip ? -s : s} ${s})">` +
  '<g fill="#7a4f2e">' +
  '<rect x="-4" y="-52" width="7" height="52" rx="3"/><rect x="10" y="-52" width="7" height="52" rx="3"/>' +
  '<rect x="52" y="-52" width="7" height="52" rx="3"/><rect x="66" y="-52" width="7" height="52" rx="3"/>' +
  '<ellipse cx="36" cy="-62" rx="46" ry="24"/>' +
  '<path d="M72 -72 q8 -4 10 4 l-6 8 z"/>' +
  '</g>' +
  // The whole head turns about the neck base (4, -70).
  `<g transform="translate(4 -70)"><g class="${cls}"><g transform="translate(-4 70)">` +
  '<path d="M4 -70 l-18 -30 l12 -4 l18 28 z" fill="#7a4f2e"/>' +
  '<ellipse cx="-18" cy="-104" rx="17" ry="12" fill="#7a4f2e"/>' +
  '<path d="M-4 -110 l8 -10 l4 3 l-6 9 z" fill="#5c3a20"/>' +
  '<circle cx="-33" cy="-102" r="5" fill="#d7263d"/><circle cx="-14" cy="-108" r="2.4" fill="#1b1209"/>' +
  '<path d="M-14 -116 l-6 -26 M-17 -130 l-10 -6 M-12 -124 l8 -10 M-6 -116 l8 -28 M0 -134 l10 -6" stroke="#d8c3a0" stroke-width="3.5" fill="none" stroke-linecap="round"/>' +
  '</g></g></g>' +
  '<ellipse cx="36" cy="-56" rx="20" ry="7" fill="#d9c1a0" opacity=".5"/>' +
  '</g>'

// An elf at (x, y) = feet on the ground; `hand` is extra drawing in its raised hand.
const elf = (x: number, y: number, s: number, hand: string): string =>
  `<g transform="translate(${x} ${y}) scale(${s})">` +
  '<rect x="-12" y="-30" width="9" height="30" fill="#7a2a2a"/><rect x="3" y="-30" width="9" height="30" fill="#7a2a2a"/>' +
  '<path d="M-20 -30 l6 -44 h28 l6 44 z" fill="#2e8b57"/>' +
  '<rect x="-20" y="-36" width="40" height="6" fill="#4a2c14"/><rect x="-4" y="-37" width="8" height="8" fill="#e3b23c"/>' +
  '<circle cx="0" cy="-86" r="13" fill="#f1c9a5"/>' +
  '<path d="M-13 -88 l-9 -6 l9 0 z M13 -88 l9 -6 l-9 0 z" fill="#f1c9a5"/>' +
  '<path d="M-15 -94 q15 -10 30 0 l-12 -34 z" fill="#d7263d"/><circle cx="3" cy="-128" r="4" fill="#e6eef5"/>' +
  hand +
  '</g>'

// The sleigh, runners on the ground at (x, y).
const sleigh = (x: number, y: number): string =>
  `<g transform="translate(${x} ${y})">` +
  '<path d="M-20 0 h300 q40 0 40 -40" stroke="#e3b23c" stroke-width="8" fill="none" stroke-linecap="round"/>' +
  '<path d="M40 0 v-30 M240 0 v-30" stroke="#e3b23c" stroke-width="6"/>' +
  '<path d="M0 -30 h290 q20 -10 18 -50 q-40 10 -60 -10 l-10 -50 h-150 q-30 0 -50 30 q-30 -10 -40 20 z" fill="#a32a2a"/>' +
  '<path d="M10 -40 h270" stroke="#e3b23c" stroke-width="4"/>' +
  '<path d="M80 -120 q60 -40 120 0" stroke="#e3b23c" stroke-width="4" fill="none"/>' +
  '<path d="M100 -140 q40 -90 100 -20 q-20 30 -100 20 z" fill="#6b4a2a"/>' +
  '<rect x="112" y="-168" width="30" height="26" fill="#2e8b57"/><rect x="124" y="-168" width="6" height="26" fill="#e3b23c"/>' +
  '<rect x="150" y="-180" width="34" height="36" fill="#c45ab3"/><rect x="164" y="-180" width="6" height="36" fill="#e3b23c"/>' +
  '<g fill="#e3b23c"><circle cx="70" cy="-30" r="7"/><circle cx="110" cy="-30" r="7"/><circle cx="150" cy="-30" r="7"/><circle cx="190" cy="-30" r="7"/></g>' +
  '</g>'

// A hay bale.
const bale = (x: number, y: number): string =>
  `<g transform="translate(${x} ${y})"><rect width="90" height="46" rx="6" fill="#c9a13a"/>` +
  '<path d="M6 12 h78 M6 24 h78 M6 36 h78" stroke="#a5822a" stroke-width="2"/>' +
  '<path d="M24 0 v46 M66 0 v46" stroke="#7a4a2a" stroke-width="3"/></g>'

// A carrot lying on the floor.
const carrot = (x: number, y: number, a: number): string =>
  `<g transform="translate(${x} ${y}) rotate(${a})"><path d="M0 0 l40 -6 l0 12 z" fill="#ff8c1a"/>` +
  '<path d="M40 0 l12 -8 M40 0 l14 0 M40 0 l12 8" stroke="#2e8b57" stroke-width="3"/></g>'

// Days until Christmas Eve, for the board; after it the sleigh is back.
const boardLine = (local: LocalTime | null): string => {
  if (local !== null && local.month === 12 && local.day > 24) return 'SICHER DAHEIM'
  if (local === null || local.month !== 12) return 'STARTCHECK'
  if (local.day === 24) return 'START HEUTE NACHT'

  return `START IN ${24 - local.day} ${24 - local.day === 1 ? 'TAG' : 'TAGEN'}`
}

export const backdrop: Backdrop = ({ fill, local }) => {
  // Stars and slow snow, only inside the door.
  const stars = Array.from({ length: 70 }, (_, i) => {
    const h = hash(i + 301)
    const x = DX + 10 + (h % (DW - 20))
    const y = DY + 10 + ((h >>> 10) % 340)
    const r = 0.8 + ((h >>> 20) % 3) * 0.5

    return `<circle cx="${x}" cy="${y}" r="${r1(r)}"${i % 4 === 0 ? ` class="tw" style="animation-delay:-${i % 7}s"` : ''}/>`
  }).join('')
  const flakes = Array.from({ length: 40 }, (_, i) => {
    const h = hash(i + 911)

    return `<circle cx="${DX + 10 + (h % (DW - 20))}" cy="${DY + ((h >>> 9) % DH)}" r="${r1(1.2 + ((h >>> 19) % 3) * 0.6)}"/>`
  }).join('')

  // Runway lights leading out of the door to the horizon.
  const lights = Array.from({ length: 9 }, (_, i) => {
    const k = i / 8
    const y = r1(690 - k * 70)
    const spread = 200 - k * 180
    const r = r1(6 - k * 4)
    const delay = `style="animation-delay:-${i}s"`

    return `<circle cx="${r1(800 - spread)}" cy="${y}" r="${r}" class="rw" ${delay}/><circle cx="${r1(800 + spread)}" cy="${y}" r="${r}" class="rw" ${delay}/>`
  }).join('')

  // Bulbs along the top beam.
  const bulbs = Array.from({ length: 26 }, (_, i) => {
    const x = 30 + i * 60
    const y = r1(118 + Math.sin(i * 0.9) * 4)
    const color = ['#d7263d', '#2e8b57', '#e3b23c', '#9fd8ef', '#c45ab3'][i % 5]

    return `<circle cx="${x}" cy="${y}" r="7" fill="${color}" class="bl" style="animation-delay:-${(i % 5) * 1.6}s"/>`
  }).join('')

  // Roof trusses.
  const truss = Array.from({ length: 9 }, (_, i) => {
    const x = i * 200

    return `<path d="M${x} 110 L${x + 100} 10 L${x + 200} 110 M${x + 100} 10 V110"/>`
  }).join('')

  // The reindeer eat the hay as the chat fills.
  const bales = Math.max(0, 3 - Math.floor((fill * 4) / 101))
  const hay = [bale(40, 790), bale(70, 744), bale(110, 790)].slice(0, bales).join('')

  // Sparks under the sleigh runner, where the elf works.
  const sparks = Array.from({ length: 7 }, (_, i) => {
    const a = -150 + i * 20
    const len = 18 + (hash(i + 5) % 22)
    const x2 = r1(Math.cos((a * Math.PI) / 180) * len)
    const y2 = r1(Math.sin((a * Math.PI) / 180) * len)

    return `<path d="M0 0 L${x2} ${y2}" stroke="${['#ff8c1a', '#ffb347', '#fff4c2'][i % 3]}"/>`
  }).join('')

  const wrench =
    '<g transform="translate(-14 -66) rotate(150)"><rect x="0" y="-4" width="34" height="8" rx="3" fill="#aab4c0"/>' +
    '<path d="M30 -10 a10 10 0 1 1 0 20 l0 -6 l8 0 l0 -8 l-8 0 z" fill="#aab4c0"/></g>'
  const carrotHand = '<g transform="translate(16 -60) rotate(-20)"><path d="M0 0 l34 -5 l0 10 z" fill="#ff8c1a"/><path d="M34 0 l10 -7 M34 0 l12 0 M34 0 l10 7" stroke="#2e8b57" stroke-width="3"/></g>'

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1600 900" preserveAspectRatio="xMidYMid slice">
<defs>
<linearGradient id="sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#121a33"/><stop offset=".7" stop-color="#262f4a"/><stop offset="1" stop-color="#303a58"/></linearGradient>
<linearGradient id="wall" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#22150b"/><stop offset="1" stop-color="#3a2616"/></linearGradient>
<pattern id="planks" width="64" height="900" patternUnits="userSpaceOnUse"><rect width="64" height="900" fill="url(#wall)"/><path d="M0 0 V900" stroke="#1a1008" stroke-width="3"/></pattern>
<pattern id="boards" width="160" height="40" patternUnits="userSpaceOnUse"><rect width="160" height="40" fill="#2e2016"/><path d="M0 0 H160 M80 0 V40" stroke="#22170f" stroke-width="2"/></pattern>
<clipPath id="door"><rect x="${DX}" y="${DY}" width="${DW}" height="${DH}"/></clipPath>
<radialGradient id="pool"><stop offset="0" stop-color="#ffd36b" stop-opacity=".28"/><stop offset="1" stop-color="#ffd36b" stop-opacity="0"/></radialGradient>
<radialGradient id="aur" cx=".5" cy="0" r=".8"><stop offset="0" stop-color="#4fd1a0" stop-opacity=".22"/><stop offset="1" stop-color="#4fd1a0" stop-opacity="0"/></radialGradient>
</defs>
<style>
.tw{animation:tw 7s ease-in-out infinite alternate}@keyframes tw{to{opacity:.3}}
.sn{animation:sn 60s linear infinite}@keyframes sn{to{transform:translateY(${DH}px)}}
.rw{fill:#e3b23c;animation:rw 6s ease-in-out infinite}@keyframes rw{50%{opacity:.35}}
.bl{animation:bl 8s ease-in-out infinite}@keyframes bl{50%{opacity:.45}}
.sp{animation:sp 5s ease-in-out infinite}@keyframes sp{0%,40%{opacity:0}55%{opacity:1}75%,100%{opacity:0}}
.eat{animation:eat 9s ease-in-out infinite;transform-box:view-box;transform-origin:0 0}@keyframes eat{0%,50%{transform:rotate(0)}65%,85%{transform:rotate(-30deg)}}
.c3,.c2,.c1,.cg{opacity:.18}
.c3{animation:c3 40s linear infinite}.c2{animation:c2 40s linear infinite}.c1{animation:c1 40s linear infinite}.cg{animation:cg 40s linear infinite}
@keyframes c3{80%,100%{opacity:.18}82%,99%{opacity:1}}
@keyframes c2{85%,100%{opacity:.18}87%,99%{opacity:1}}
@keyframes c1{90%,100%{opacity:.18}92%,99%{opacity:1}}
@keyframes cg{0%,94%{opacity:.18}96%,99%{opacity:1}}
@media (prefers-reduced-motion: reduce){.tw,.sn,.rw,.bl,.sp,.eat,.c3,.c2,.c1,.cg{animation:none}.sp{opacity:.6}.cg{opacity:1}}
</style>
<rect width="1600" height="900" fill="url(#planks)"/>
<rect x="${DX}" y="${DY}" width="${DW}" height="${DH}" fill="url(#sky)"/>
<rect x="${DX}" y="${DY}" width="${DW}" height="300" fill="url(#aur)"/>
<g fill="#fff4c2">${stars}</g>
<path d="M${DX} 640 Q600 600 800 620 T${DX + DW} 610 V${DY + DH} H${DX} Z" fill="#8a9bb5"/>
<path d="M${DX} 660 Q640 630 800 640 T${DX + DW} 640 V${DY + DH} H${DX} Z" fill="#a9b8cc"/>
<path d="M600 690 L780 620 H820 L1000 690 Z" fill="#5f6d86" opacity=".7"/>
<g>${lights}</g>
<g clip-path="url(#door)"><g fill="#e6eef5" opacity=".7" class="sn"><g id="fl">${flakes}</g><use href="#fl" y="-${DH}"/></g></g>
<g fill="#4a2c14"><rect x="${DX - 30}" y="${DY - 20}" width="30" height="${DH + 20}"/><rect x="${DX + DW}" y="${DY - 20}" width="30" height="${DH + 20}"/><rect x="${DX - 30}" y="${DY - 30}" width="${DW + 60}" height="30"/></g>
<g stroke="#3a2212" stroke-width="2">${Array.from({ length: 6 }, (_, i) => `<path d="M${DX} ${DY + 6 + i * 6} H${DX + DW}"/>`).join('')}</g>
<rect x="${DX}" y="${DY}" width="${DW}" height="40" fill="#5a3a1c" opacity=".6"/>
<rect width="1600" height="120" fill="#1a1008"/>
<g stroke="#5a3a1c" stroke-width="10" fill="none">${truss}</g>
<path d="M0 116 Q400 130 800 116 T1600 116" stroke="#2a1a0e" stroke-width="2" fill="none"/>
<g>${bulbs}</g>
<g transform="translate(1268 150)">
<rect width="60" height="150" rx="10" fill="#1a1008"/>
<circle cx="30" cy="26" r="15" fill="#ff8c1a" class="c3"/><circle cx="30" cy="62" r="15" fill="#ff8c1a" class="c2"/><circle cx="30" cy="98" r="15" fill="#ff8c1a" class="c1"/><circle cx="30" cy="132" r="12" fill="#2e8b57" class="cg"/>
</g>
<g transform="translate(1350 322)">
<rect width="220" height="150" rx="6" fill="#4a2c14"/><rect x="10" y="10" width="200" height="130" fill="#1f3a2c"/>
<text x="110" y="44" text-anchor="middle" font-family="Georgia, serif" font-size="18" fill="#e3b23c">${boardLine(local)}</text>
<g font-family="Georgia, serif" font-size="15" fill="#e6eef5" opacity=".85"><text x="26" y="74">Kufen – ok</text><text x="26" y="96">Glocken – ok</text><text x="26" y="118">Heu, Karotten – ok</text></g>
</g>
<g transform="translate(1360 496)">
<rect width="200" height="170" fill="#2a1a0e"/>
<g fill="#3a2616">${Array.from({ length: 30 }, (_, i) => `<circle cx="${14 + (i % 6) * 34}" cy="${14 + Math.floor(i / 6) * 34}" r="3"/>`).join('')}</g>
<g transform="translate(20 30) rotate(20)"><rect width="70" height="12" rx="4" fill="#aab4c0"/><path d="M66 -8 a14 14 0 1 1 0 28 l0 -8 l10 0 l0 -12 l-10 0 z" fill="#aab4c0"/></g>
<rect x="120" y="20" width="10" height="70" fill="#7a4a2a"/><rect x="104" y="14" width="42" height="20" rx="3" fill="#6b7480"/>
<rect x="160" y="40" width="8" height="60" fill="#d7263d"/><rect x="162" y="100" width="4" height="40" fill="#aab4c0"/>
<path d="M30 120 a40 26 0 1 0 80 0" stroke="#e3b23c" stroke-width="4" fill="none"/><circle cx="40" cy="138" r="7" fill="#e3b23c"/><circle cx="70" cy="146" r="7" fill="#e3b23c"/><circle cx="100" cy="138" r="7" fill="#e3b23c"/>
</g>
<rect y="720" width="1600" height="180" fill="url(#boards)"/>
<ellipse cx="800" cy="830" rx="420" ry="70" fill="url(#pool)"/>
<ellipse cx="200" cy="830" rx="220" ry="60" fill="url(#pool)"/>
<path d="M800 0 V150 M200 0 V150" stroke="#1a1008" stroke-width="3"/>
<path d="M770 150 h60 l20 26 h-100 z M170 150 h60 l20 26 h-100 z" fill="#3a2a1a"/>
<ellipse cx="800" cy="180" rx="30" ry="6" fill="#ffd36b"/><ellipse cx="200" cy="180" rx="30" ry="6" fill="#ffd36b"/>
<rect x="20" y="640" width="384" height="14" fill="#5a3a1c"/><rect x="20" y="640" width="12" height="210" fill="#5a3a1c"/><rect x="392" y="640" width="12" height="210" fill="#5a3a1c"/>
${hay}
${deer(120, 852, 1.3, false, 'eat')}
${deer(340, 860, 1.2, true, '')}
<g transform="translate(240 820)"><path d="M0 0 h70 l-8 40 h-54 z" fill="#5c6b7a"/><ellipse cx="35" cy="2" rx="35" ry="7" fill="#9fd8ef"/></g>
${carrot(30, 870, 8)}${carrot(70, 878, -12)}
${sleigh(600, 850)}
<g transform="translate(900 830)"><g class="sp" stroke-width="3" stroke-linecap="round">${sparks}</g></g>
${elf(952, 872, 1, wrench)}
${elf(440, 876, 0.95, carrotHand)}
<g transform="translate(1140 806)"><rect width="70" height="44" fill="#a32a2a"/><rect y="10" width="70" height="6" fill="#e3b23c"/><rect x="30" width="10" height="44" fill="#e3b23c"/></g>
<g transform="translate(1180 770)"><rect width="56" height="80" fill="#2e8b57"/><rect x="24" width="8" height="80" fill="#e3b23c"/></g>
<g transform="translate(1110 840)"><rect width="56" height="40" fill="#9fd8ef"/><rect x="24" width="8" height="40" fill="#e3b23c"/></g>
</svg>`
}

export const alt = 'Sleigh hangar at night: through the big open door the night sky and a lit runway in the snow; elves mend the red sleigh with sparks under the runner, reindeer eat hay beside a water trough, and a launch light counts down beside the door.'
