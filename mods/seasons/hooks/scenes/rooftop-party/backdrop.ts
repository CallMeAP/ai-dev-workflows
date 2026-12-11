// Desktop backdrop: a rooftop terrace over the Vienna skyline at New Year,
// with fireworks at the edges of the sky, guests with sparklers, the lucky
// pig, a clover pot, the chimney sweep and confetti.
import { hash } from '../cells'
import type { Backdrop } from '../types'
import { banner } from './band'

const COLORS = ['#d7263d', '#2e8b57', '#e3b23c', '#9fd8ef', '#c45ab3', '#4fd1a0']
const r1 = (n: number): number => Math.round(n * 10) / 10

// A firework: rays and sparks around a centre, kept at the sides and top.
const burst = (x: number, y: number, size: number, color: string, delay: number, i: number): string => {
  const rays = Array.from({ length: 16 }, (_, k) => {
    const a = (k * Math.PI) / 8 + i
    const c = Math.cos(a)
    const s = Math.sin(a)
    return `M${r1(c * size * 0.35)} ${r1(s * size * 0.35)}L${r1(c * size)} ${r1(s * size)}`
  }).join('')
  const sparks = Array.from({ length: 16 }, (_, k) => {
    const a = (k * Math.PI) / 8 + i + 0.2
    const d = size * 1.12
    return `<circle cx="${r1(Math.cos(a) * d)}" cy="${r1(Math.sin(a) * d)}" r="2.4"/>`
  }).join('')

  return `<g transform="translate(${x} ${y})"><g class="fw" style="animation-delay:-${delay}s" stroke="${color}" fill="${color}"><path d="${rays}" stroke-width="2.4" stroke-linecap="round" fill="none"/>${sparks}<circle r="4" fill="#fff4c2"/></g></g>`
}

// A guest seen from behind, holding a sparkler up.
const guest = (x: number, h: number, left: boolean, delay: number): string => {
  const hand = left ? -1 : 1
  const tipX = x + hand * 46
  const tipY = 900 - h - 58

  return `<g><rect x="${x - 20}" y="${900 - h + 26}" width="40" height="${h}" rx="18" fill="#0e1120"/><circle cx="${x}" cy="${900 - h + 10}" r="17" fill="#0e1120"/><path d="M${x + hand * 12} ${900 - h + 40}L${tipX - hand * 14} ${tipY + 30}" stroke="#0e1120" stroke-width="9" stroke-linecap="round"/><path d="M${tipX - hand * 14} ${tipY + 30}L${tipX} ${tipY}" stroke="#8a8f99" stroke-width="2"/><g class="spark" style="animation-delay:-${delay}s"><circle cx="${tipX}" cy="${tipY}" r="22" fill="url(#glow)"/><path d="M${tipX - 12} ${tipY}h24M${tipX} ${tipY - 12}v24M${tipX - 8} ${tipY - 8}l16 16M${tipX + 8} ${tipY - 8}l-16 16" stroke="#fff4c2" stroke-width="1.6"/></g></g>`
}

export const backdrop: Backdrop = ({ fill, local }) => {
  const stars = Array.from({ length: 70 }, (_, i) => {
    const h = hash(i + 401)
    return `<circle cx="${h % 1600}" cy="${(h >>> 11) % 560}" r="${1 + ((h >>> 21) % 3) * 0.5}"${i % 4 === 0 ? ' class="tw"' : ''}/>`
  }).join('')

  // Houses along the skyline, each with a few lit windows.
  let houses = ''
  let windows = ''
  for (let x = 0, i = 0; x < 1600; i += 1) {
    const h = hash(i * 13 + 5)
    const w = 50 + (h % 70)
    const top = 640 + ((h >>> 8) % 90)
    houses += `<rect x="${x}" y="${top}" width="${w + 1}" height="${780 - top}"/>`
    for (let k = 0; k < 4; k += 1) {
      const wh = hash(i * 31 + k)
      if (wh % 3 === 0) {
        windows += `<rect x="${x + 8 + (wh >>> 4) % (w - 20)}" y="${top + 12 + ((wh >>> 12) % 50)}" width="6" height="8"/>`
      }
    }
    x += w
  }

  // The Stephansdom: the steep nave roof with tile strokes and the tall south tower beside it.
  const dom = '<path d="M470 780V680L580 590L690 680V780Z"/><path d="M650 780V560L668 470L676 300L684 470L702 560V780Z"/><path d="M510 680l14 -12l14 12l14 -12l14 12l14 -12l14 12l14 -12l14 12l14 -12l14 12M540 650l14 -12l14 12l14 -12l14 12l14 -12l14 12" stroke="#1f2742" stroke-width="2" fill="none"/>'

  // The Riesenrad: rim, spokes and gondolas, turning very slowly.
  const spokes = Array.from({ length: 12 }, (_, k) => {
    const a = (k * Math.PI) / 6
    return `M0 0L${r1(Math.cos(a) * 92)} ${r1(Math.sin(a) * 92)}`
  }).join('')
  const gondolas = Array.from({ length: 12 }, (_, k) => {
    const a = (k * Math.PI) / 6
    return `<circle cx="${r1(Math.cos(a) * 92)}" cy="${r1(Math.sin(a) * 92)}" r="5" fill="${k % 3 === 0 ? '#ffd36b' : '#c45ab3'}"/>`
  }).join('')
  const wheel = `<g transform="translate(1180 640)"><path d="M-40 140L0 0L40 140" stroke="#141a2e" stroke-width="8" fill="none"/><g class="wheel"><circle r="92" fill="none" stroke="#2c3653" stroke-width="4"/><path d="${spokes}" stroke="#2c3653" stroke-width="2"/>${gondolas}</g></g>`

  // String lights hanging across the terrace.
  const bulbs = Array.from({ length: 41 }, (_, k) => {
    const t = k / 40
    const x = 30 + t * 1540
    const y = 742 + Math.sin(t * Math.PI) * 30
    return `<circle cx="${r1(x)}" cy="${r1(y)}" r="5" fill="${COLORS[k % 5]}"${k % 2 === 0 ? ' class="tw"' : ''}/>`
  }).join('')

  // Confetti in the air at the sides, and on the floor (more as the context fills).
  const air = Array.from({ length: 46 }, (_, i) => {
    const h = hash(i * 7 + 900)
    const side = i % 2 === 0 ? h % 420 : 1180 + (h % 420)
    const y = 40 + ((h >>> 9) % 640)
    // The CSS drift sits on the g, the tilt stays on the rect.
    return `<g class="cf" style="animation-delay:-${(h >>> 3) % 12}s"><rect x="${side}" y="${y}" width="7" height="4" rx="1" fill="${COLORS[i % COLORS.length]}" transform="rotate(${(h >>> 5) % 180} ${side} ${y})"/></g>`
  }).join('')
  const floor = Array.from({ length: 12 + Math.round(fill * 1.4) }, (_, i) => {
    const h = hash(i * 11 + 3)
    // Keep the banner text clear.
    const x = (h % 1380) + ((h % 1380) > 680 ? 220 : 0)
    const y = 852 + ((h >>> 10) % 44)
    return `<rect x="${x}" y="${y}" width="7" height="4" fill="${COLORS[i % COLORS.length]}" opacity=".8" transform="rotate(${(h >>> 4) % 180} ${x} ${y})"/>`
  }).join('')

  // The lucky pig, a pot of four-leaf clover and the chimney with its sweep.
  const pig = '<g transform="translate(470 846)"><ellipse rx="44" ry="28" fill="#f2a5b8"/><circle cx="40" cy="-14" r="22" fill="#f2a5b8"/><ellipse cx="58" cy="-10" rx="9" ry="7" fill="#e88aa2"/><path d="M30 -34L38 -46L46 -32Z" fill="#e88aa2"/><circle cx="44" cy="-20" r="2.6" fill="#2b2433"/><path d="M-44 -6q-14 -6 -8 -16" stroke="#e88aa2" stroke-width="4" fill="none"/><path d="M-26 22v14M-8 24v12M14 24v12M30 20v14" stroke="#e88aa2" stroke-width="8" stroke-linecap="round"/></g>'
  const leaf = (a: number): string =>
    `<g transform="rotate(${a})"><circle cx="-7" cy="-14" r="10"/><circle cx="7" cy="-14" r="10"/></g>`
  const clover = `<g transform="translate(640 830)"><path d="M0 0q6 30 0 40" stroke="#1f5c3a" stroke-width="4" fill="none"/><g fill="#2e8b57">${[0, 90, 180, 270].map(leaf).join('')}</g><path d="M-24 40h48l-6 32h-36Z" fill="#a33a3a"/></g>`
  // The chimney sweep climbs out of his brick chimney: top hat, gold buttons,
  // a rope with a ball over his shoulder and a round brush.
  const bristles = Array.from({ length: 16 }, (_, k) => {
    const a = (k * Math.PI) / 8
    return `M${r1(Math.cos(a) * 6)} ${r1(Math.sin(a) * 6)}L${r1(Math.cos(a) * 15)} ${r1(Math.sin(a) * 15)}`
  }).join('')
  const sweep = `<g transform="translate(1250 0)"><rect x="0" y="770" width="90" height="130" fill="#7a2c2c"/><path d="M0 800h90M0 832h90M0 864h90M30 770v30M60 800v32M20 832v32M70 832v32M45 864v36" stroke="#5a2020" stroke-width="2"/><rect x="-8" y="760" width="106" height="16" fill="#5a2020"/><g class="smoke"><circle cx="8" cy="650" r="14" fill="#aab4c0" opacity=".25"/><circle cx="-6" cy="622" r="11" fill="#aab4c0" opacity=".18"/></g><g transform="translate(45 762) scale(1.4) translate(-45 -762)"><path d="M66 742L104 668" stroke="#4a5578" stroke-width="4" stroke-linecap="round"/><g transform="translate(106 664)" stroke="#0e1120" stroke-width="2.4" stroke-linecap="round"><path d="${bristles}"/><circle r="5" fill="#0e1120"/></g><rect x="22" y="726" width="44" height="40" rx="12" fill="#0e1120"/><path d="M28 730Q44 750 34 766" stroke="#8a8f99" stroke-width="2" fill="none"/><circle cx="34" cy="766" r="4" fill="#4a5578"/><g fill="#e3b23c"><circle cx="50" cy="738" r="2.2"/><circle cx="50" cy="747" r="2.2"/><circle cx="50" cy="756" r="2.2"/></g><circle cx="44" cy="714" r="13" fill="#e8c9a8"/><circle cx="39" cy="713" r="1.6" fill="#0e1120"/><circle cx="49" cy="713" r="1.6" fill="#0e1120"/><path d="M39 720q5 4 10 0" stroke="#0e1120" stroke-width="1.6" fill="none"/><rect x="30" y="676" width="28" height="28" fill="#0e1120"/><rect x="22" y="702" width="44" height="5" fill="#0e1120"/></g></g>`

  const text = banner(local)

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1600 900" preserveAspectRatio="xMidYMid slice">
<defs><linearGradient id="sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#0d1226"/><stop offset=".6" stop-color="#1b2138"/><stop offset="1" stop-color="#303a58"/></linearGradient><radialGradient id="glow"><stop offset="0" stop-color="#fff4c2" stop-opacity=".9"/><stop offset=".4" stop-color="#e3b23c" stop-opacity=".45"/><stop offset="1" stop-color="#e3b23c" stop-opacity="0"/></radialGradient></defs>
<style>.fw{transform-box:fill-box;transform-origin:center;opacity:.75;animation:fw 9s ease-out infinite}@keyframes fw{0%{transform:scale(.4);opacity:0}12%{opacity:.95}60%{transform:scale(1);opacity:.55}100%{transform:scale(1.08);opacity:0}}.tw{animation:tw 5s ease-in-out infinite alternate}@keyframes tw{to{opacity:.35}}.spark{animation:sp 4s ease-in-out infinite alternate}@keyframes sp{to{opacity:.55}}.cf{animation:cf 12s ease-in-out infinite alternate}@keyframes cf{to{transform:translateY(40px)}}.wheel{transform-box:fill-box;transform-origin:center;animation:wh 240s linear infinite}@keyframes wh{to{transform:rotate(360deg)}}.smoke{animation:tw 8s ease-in-out infinite alternate}@media (prefers-reduced-motion: reduce){.fw,.tw,.spark,.cf,.wheel,.smoke{animation:none}}</style>
<rect width="1600" height="900" fill="url(#sky)"/>
<g fill="#fff4c2">${stars}</g>
${burst(200, 180, 110, '#e3b23c', 0, 0)}${burst(1400, 150, 120, '#c45ab3', 3, 1)}${burst(1500, 420, 80, '#9fd8ef', 6, 2)}${burst(110, 460, 70, '#d7263d', 4.5, 3)}${burst(380, 70, 60, '#4fd1a0', 7.5, 4)}${burst(1220, 360, 70, '#e3b23c', 1.5, 5)}
<g fill="#141a2e">${houses}${dom}</g><g fill="#ffd36b" opacity=".55">${windows}</g>${wheel}
${air}
<rect y="776" width="1600" height="124" fill="#2b2433"/><rect y="770" width="1600" height="12" fill="#3a2f3f"/>
<path d="M27 728v50M1569 728v50" stroke="#0e1120" stroke-width="5"/><path d="M30 742Q800 802 1570 742" stroke="#0e1120" stroke-width="2" fill="none"/>${bulbs}
${floor}
${pig}${clover}${sweep}
${guest(260, 130, false, 0)}${guest(350, 115, false, 1.3)}${guest(1040, 125, true, 2.1)}${guest(1150, 110, false, 0.7)}
<text x="800" y="860" text-anchor="middle" font-family="Georgia, serif" font-size="30" fill="#e3b23c" opacity=".85">${text}</text>
</svg>`
}

// What the desktop backdrop shows, for screen readers.
export const alt =
  "Rooftop party: a terrace over the Vienna skyline with the Stephansdom and the Riesenrad, fireworks at the edges of the night sky, guests with sparklers, string lights, a lucky pig, a pot of clover, a chimney sweep by his chimney and confetti"
