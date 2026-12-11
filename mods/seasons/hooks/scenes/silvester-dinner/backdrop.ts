// Silvester dinner on the desktop: a warm dining room. Fireworks (at night) in
// the window on the left, "Dinner for One" on an old TV on the right, the
// table along the bottom with fondue, raclette, Sekt and wax pouring.
import { hash } from '../cells'
import type { Backdrop } from '../types'
import { banner, isDay, isFireworks } from './band'

const SPARKS = ['#d7263d', '#2e8b57', '#e3b23c', '#9fd8ef', '#c45ab3', '#ff8c1a']
const CONFETTI = ['#e3b23c', '#d7263d', '#9fd8ef', '#c45ab3', '#4fd1a0']

const r1 = (n: number): number => Math.round(n * 10) / 10

// One firework burst: rays around a centre, fading in and out by CSS.
const burst = (i: number, cx: number, cy: number, size: number): string => {
  const color = SPARKS[hash(i + 3) % SPARKS.length]
  const rays = Array.from({ length: 12 }, (_, k) => {
    const a = (k / 12) * Math.PI * 2
    const x = r1(cx + Math.cos(a) * size)
    const y = r1(cy + Math.sin(a) * size)

    return `<line x1="${r1(cx + Math.cos(a) * size * 0.3)}" y1="${r1(cy + Math.sin(a) * size * 0.3)}" x2="${x}" y2="${y}"/><circle cx="${x}" cy="${y}" r="2.5"/>`
  }).join('')

  return `<g class="fw" style="animation-delay:-${(i * 2.7) % 9}s" stroke="${color}" fill="${color}" stroke-width="2" stroke-linecap="round">${rays}</g>`
}

// One Sekt glass with bubbles that rise.
const glass = (x: number, y: number, i: number): string => {
  const bubbles = Array.from({ length: 4 }, (_, k) =>
    `<circle class="bub" style="animation-delay:-${k * 1.1 + i * 0.4}s" cx="${x + (k % 2 === 0 ? -3 : 3)}" cy="${y + 30}" r="1.6"/>`).join('')

  return `<g><path d="M${x - 11} ${y} L${x + 11} ${y} L${x + 7} ${y + 48} L${x - 7} ${y + 48} Z" fill="#f2d98a" opacity=".55"/>
<path d="M${x - 12} ${y - 6} L${x + 12} ${y - 6} L${x + 7} ${y + 50} L${x - 7} ${y + 50} Z" fill="none" stroke="#e8eef5" stroke-width="2" opacity=".8"/>
<line x1="${x}" y1="${y + 50}" x2="${x}" y2="${y + 82}" stroke="#e8eef5" stroke-width="2.5" opacity=".8"/>
<ellipse cx="${x}" cy="${y + 84}" rx="14" ry="3.5" fill="#e8eef5" opacity=".8"/>
<g fill="#fff4c2">${bubbles}</g></g>`
}

export const backdrop: Backdrop = ({ fill, local }) => {
  // Day, night and fireworks follow the terminal band.
  const night = !isDay(local)
  const skyTop = night ? '#0d1226' : '#6f88a8'
  const skyLow = night ? '#29324e' : '#b6c7da'

  // Stars and fireworks in the window (x 110..450, y 150..560).
  const stars = night
    ? Array.from({ length: 40 }, (_, i) => {
        const h = hash(i + 41)

        return `<circle cx="${120 + (h % 320)}" cy="${160 + ((h >>> 9) % 380)}" r="${1 + ((h >>> 20) % 2) * 0.6}"/>`
      }).join('')
    : ''
  const bursts = isFireworks(local)
    ? [burst(0, 210, 250, 55), burst(1, 360, 200, 42), burst(2, 300, 330, 34), burst(3, 170, 400, 28)].join('')
    : ''

  // Snow on the window sill grows with the context fill.
  const snow = r1(4 + (Math.min(100, Math.max(0, fill)) / 100) * 22)

  // Confetti on the table cloth.
  const confetti = Array.from({ length: 70 }, (_, i) => {
    const h = hash(i + 501)

    return `<rect x="${h % 1600}" y="${770 + ((h >>> 11) % 120)}" width="7" height="4" rx="1" fill="${CONFETTI[h % CONFETTI.length]}" transform="rotate(${(h >>> 5) % 180} ${h % 1600} ${770 + ((h >>> 11) % 120)})" opacity=".85"/>`
  }).join('')

  // Garland across the top.
  const garland = Array.from({ length: 20 }, (_, i) => {
    const x = i * 84

    return `<path d="M${x} 40 Q${x + 42} 88 ${x + 84} 40" fill="none" stroke="${CONFETTI[i % CONFETTI.length]}" stroke-width="5" opacity=".75"/>`
  }).join('')

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1600 900" preserveAspectRatio="xMidYMid slice">
<defs>
<linearGradient id="sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${skyTop}"/><stop offset="1" stop-color="${skyLow}"/></linearGradient>
<linearGradient id="wall" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#241b2e"/><stop offset="1" stop-color="#33263c"/></linearGradient>
<radialGradient id="lamp" cx=".5" cy=".85" r=".6"><stop offset="0" stop-color="#ffd36b" stop-opacity=".22"/><stop offset="1" stop-color="#ffd36b" stop-opacity="0"/></radialGradient>
<pattern id="paper" width="48" height="48" patternUnits="userSpaceOnUse"><path d="M24 0 V48" stroke="#3a2e47" stroke-width="2"/><circle cx="0" cy="24" r="2" fill="#3a2e47"/><circle cx="48" cy="24" r="2" fill="#3a2e47"/></pattern>
</defs>
<style>
.fw{animation:fw 9s ease-out infinite;transform-box:fill-box;transform-origin:center;opacity:0}
@keyframes fw{0%{opacity:0;transform:scale(.3)}12%{opacity:1;transform:scale(1)}45%{opacity:.6;transform:scale(1.08)}60%,100%{opacity:0;transform:scale(1.1)}}
.bub{animation:bub 4.4s linear infinite}
@keyframes bub{0%{transform:translateY(0);opacity:0}20%{opacity:.9}100%{transform:translateY(-42px);opacity:0}}
.steam{animation:steam 7s ease-in-out infinite}
@keyframes steam{0%{opacity:0;transform:translateY(10px)}40%{opacity:.35}100%{opacity:0;transform:translateY(-40px)}}
.flame{animation:flame 4s ease-in-out infinite alternate;transform-box:fill-box;transform-origin:bottom}
@keyframes flame{to{transform:scaleY(.82)}}
.drop{animation:drop 6s ease-in infinite}
@keyframes drop{0%,55%{opacity:0;transform:translateY(0)}60%{opacity:1}85%{opacity:1;transform:translateY(50px)}90%,100%{opacity:0;transform:translateY(50px)}}
.james{animation:james 24s ease-in-out infinite;transform-box:fill-box;transform-origin:50% 100%}
@keyframes james{0%{transform:translateX(0)}20%{transform:translateX(48px)}24%{transform:translateX(48px) rotate(8deg)}28%{transform:translateX(48px)}50%{transform:translateX(140px)}100%{transform:translateX(0)}}
.cap{animation:cap 24s linear infinite}
.cap2{animation:cap 24s linear infinite;animation-delay:-12s}
@keyframes cap{0%,46%{opacity:1}50%,96%{opacity:0}100%{opacity:1}}
@media (prefers-reduced-motion: reduce){.fw,.bub,.steam,.flame,.drop,.james,.cap,.cap2{animation:none}.fw{opacity:.7}.drop{opacity:0}.cap2{opacity:0}.steam{opacity:.3}}
</style>
<rect width="1600" height="900" fill="url(#wall)"/>
<rect width="1600" height="760" fill="url(#paper)" opacity=".6"/>
<g>${garland}</g>
<text x="800" y="128" text-anchor="middle" font-family="Georgia, serif" font-size="38" fill="#e3b23c" opacity=".7">${banner(local)}</text>
<rect x="96" y="136" width="368" height="440" rx="6" fill="#4a2c14"/>
<rect x="110" y="150" width="340" height="412" fill="url(#sky)"/>
<g fill="#fff4c2" opacity=".8">${stars}</g>
<g>${bursts}</g>
<rect x="110" y="${r1(562 - snow)}" width="340" height="${snow}" rx="6" fill="#e6eef5"/>
<path d="M280 150 V562 M110 356 H450" stroke="#4a2c14" stroke-width="10"/>
<rect x="84" y="562" width="392" height="18" rx="4" fill="#5a3a1e"/>
<rect x="1150" y="560" width="390" height="210" rx="8" fill="#4a2c14"/>
<rect x="1170" y="580" width="350" height="8" fill="#3a2212"/>
<text x="1345" y="700" text-anchor="middle" font-family="Georgia, serif" font-size="26" fill="#e3b23c" opacity=".75">Dinner for One</text>
<rect x="1180" y="300" width="330" height="250" rx="22" fill="#2b2420"/>
<rect x="1200" y="318" width="250" height="210" rx="26" fill="#3d434b"/>
<rect x="1200" y="318" width="250" height="210" rx="26" fill="#d8dde2" opacity=".06"/>
<line x1="1220" y1="470" x2="1430" y2="470" stroke="#6a727b" stroke-width="2"/>
<g fill="#8a7a5a"><path d="M1290 470 q-30 -4 -34 8 q30 8 60 2 Z"/><circle cx="1292" cy="462" r="11" fill="#b08a4a"/><circle cx="1287" cy="459" r="2" fill="#2b2420"/><circle cx="1297" cy="459" r="2" fill="#2b2420"/></g>
<g fill="#d8dde2"><rect x="1385" y="438" width="40" height="5"/><rect x="1390" y="443" width="3" height="27"/><rect x="1418" y="443" width="3" height="27"/><circle cx="1428" cy="420" r="9"/><path d="M1420 430 h16 l4 40 h-24 Z"/></g>
<g class="james" fill="#d8dde2"><circle cx="1232" cy="420" r="8"/><rect x="1225" y="430" width="14" height="30" rx="3"/><rect x="1226" y="458" width="4" height="12"/><rect x="1234" y="458" width="4" height="12"/><rect x="1238" y="432" width="18" height="3"/></g>
<text class="cap" x="1325" y="350" text-anchor="middle" font-family="Georgia, serif" font-size="15" fill="#d8dde2">Same procedure as last year?</text>
<text class="cap2" x="1325" y="350" text-anchor="middle" font-family="Georgia, serif" font-size="15" fill="#d8dde2">Same procedure as every year!</text>
<g fill="#4a4038"><circle cx="1482" cy="350" r="9"/><circle cx="1482" cy="385" r="9"/><rect x="1470" y="420" width="24" height="80" rx="4"/></g>
<rect x="1220" y="550" width="20" height="12" fill="#2b2420"/><rect x="1450" y="550" width="20" height="12" fill="#2b2420"/>
<ellipse cx="800" cy="760" rx="900" ry="300" fill="url(#lamp)"/>
<rect y="760" width="1600" height="140" fill="#6b1f2e"/>
<rect y="760" width="1600" height="10" fill="#7d2838"/>
<path d="M0 770 ${Array.from({ length: 33 }, (_, i) => `Q${i * 50 + 25} 790 ${i * 50 + 50} 770`).join(' ')}" fill="none" stroke="#e3b23c" stroke-width="2" opacity=".6"/>
<g>${confetti}</g>
<g transform="translate(560 0)">
<rect x="-14" y="640" width="28" height="122" rx="10" fill="#1f5c3a"/><rect x="-6" y="610" width="12" height="36" rx="4" fill="#1f5c3a"/><rect x="-7" y="604" width="14" height="14" rx="3" fill="#e3b23c"/><rect x="-14" y="690" width="28" height="30" fill="#e3b23c" opacity=".85"/>
</g>
${glass(620, 680, 0)}${glass(1060, 680, 1)}
<g transform="translate(780 0)">
<path d="M-70 700 Q-70 762 0 762 Q70 762 70 700 Z" fill="#a33a3a"/><rect x="-76" y="692" width="152" height="12" rx="6" fill="#c45a4a"/>
<ellipse cx="0" cy="698" rx="64" ry="8" fill="#ffd36b" opacity=".9"/>
<path d="M-30 696 L-90 620 M10 696 L40 610 M30 696 L95 628" stroke="#aab4c0" stroke-width="3"/>
<circle cx="-90" cy="620" r="6" fill="#ffd36b"/><circle cx="40" cy="610" r="6" fill="#ffd36b"/><circle cx="95" cy="628" r="6" fill="#ffd36b"/>
<g class="steam" fill="none" stroke="#e6eef5" stroke-width="3" stroke-linecap="round"><path d="M-20 680 q-8 -14 0 -28 q8 -14 0 -28"/><path d="M20 676 q-8 -14 0 -28 q8 -14 0 -28"/></g>
</g>
<g transform="translate(930 0)">
<rect x="-62" y="746" width="6" height="16" fill="#1a1512"/><rect x="56" y="746" width="6" height="16" fill="#1a1512"/>
<rect x="-70" y="704" width="140" height="12" rx="4" fill="#2b2420"/><rect x="-70" y="734" width="140" height="12" rx="4" fill="#2b2420"/>
<rect x="-62" y="716" width="124" height="18" fill="#ff8c1a" opacity=".35"/><rect x="-60" y="720" width="120" height="4" rx="2" fill="#ff8c1a"/>
<path d="M44 704 L68 704 L68 690 Z" fill="#f2d98a"/>
<rect x="-56" y="694" width="40" height="10" rx="3" fill="#ffd36b"/><rect x="-6" y="696" width="40" height="8" rx="3" fill="#ffb347"/>
<circle cx="84" cy="752" r="8" fill="#c9a24a"/><circle cx="100" cy="755" r="7" fill="#c9a24a"/>
</g>
<g transform="translate(330 0)">
<ellipse cx="24" cy="740" rx="50" ry="18" fill="#93c1d8" opacity=".85"/><path d="M-26 738 Q24 790 74 738 Z" fill="#5a6f88"/>
<rect x="-40" y="712" width="12" height="50" rx="2" fill="#e6eef5"/><path class="flame" d="M-34 690 Q-26 702 -34 712 Q-42 702 -34 690 Z" fill="#ffb347"/>
<path d="M-90 672 L-48 678" stroke="#aab4c0" stroke-width="5" stroke-linecap="round"/><ellipse cx="-34" cy="680" rx="15" ry="6" fill="#aab4c0"/>
<circle class="drop" cx="-22" cy="686" r="4" fill="#ffd36b"/>
</g>
<g transform="translate(160 0)" fill="#f3a6b8"><ellipse cx="0" cy="748" rx="26" ry="18"/><circle cx="24" cy="740" r="12"/><ellipse cx="34" cy="742" rx="5" ry="6" fill="#e08aa0"/><circle cx="22" cy="734" r="2" fill="#2b2420"/></g>
</svg>`
}

// What the desktop backdrop shows, for screen readers.
export const alt = 'Silvester dinner: a warm dining room with a window, Dinner for One on an old TV, and a table with fondue, raclette, Sekt and wax pouring'
