// Desktop backdrop: a party room at night. Bunting swags under the ceiling,
// a window onto the night sky, balloon bunches at the sides, confetti
// drifting down at the edges and a party table along the bottom.
import { hash } from '../cells'
import type { Backdrop } from '../types'

const COLORS = ['#d7263d', '#2e8b57', '#e3b23c', '#9fd8ef', '#c45ab3', '#4fd1a0']
const r1 = (n: number): number => Math.round(n * 10) / 10

// One swag of bunting from (x0, y) to (x1, y), sagging by `sag`, with flags along it.
// The string stays still; each flag sways a little from its top.
const swag = (x0: number, x1: number, y: number, sag: number, flags: number, offset: number): string => {
  const at = (t: number): [number, number] => [x0 + (x1 - x0) * t, y + 4 * sag * t * (1 - t)]
  const shapes = Array.from({ length: flags }, (_, k) => {
    const [x, fy] = at((k + 0.5) / flags)
    return `<path class="sway" style="animation-delay:-${(k * 3 + offset) % 9}s" d="M${r1(x - 17)} ${r1(fy)}L${r1(x + 17)} ${r1(fy)}L${r1(x)} ${r1(fy + 42)}Z" fill="${COLORS[(k + offset) % COLORS.length]}"/>`
  }).join('')

  return `<path d="M${x0} ${y}Q${r1((x0 + x1) / 2)} ${y + 2 * sag} ${x1} ${y}" stroke="#e3b23c" stroke-width="2" fill="none" opacity=".7"/>${shapes}`
}

// A balloon with a shine, a knot and a curly string down to (tx, ty).
// The string stays still; its top hides under the knot, so it stays tied while the balloon bobs.
const balloon = (x: number, y: number, color: string, tx: number, ty: number, delay: number): string =>
  `<path d="M${x} ${y + 46}V${y + 58}Q${r1((x + tx) / 2 + 18)} ${r1((y + 58 + ty) / 2)} ${tx} ${ty}" stroke="#aab4c0" stroke-width="1.4" fill="none" opacity=".7"/><g class="bob" style="animation-delay:-${delay}s"><ellipse cx="${x}" cy="${y}" rx="44" ry="52" fill="${color}"/><ellipse cx="${x - 16}" cy="${y - 20}" rx="9" ry="15" fill="#fff" opacity=".28" transform="rotate(-25 ${x - 16} ${y - 20})"/><path d="M${x - 7} ${y + 60}L${x} ${y + 50}L${x + 7} ${y + 60}Z" fill="${color}"/></g>`

// A cupcake with a candle-free swirl and a cherry.
const cupcake = (x: number, y: number, color: string): string =>
  `<g transform="translate(${x} ${y})"><path d="M-20 0L20 0L15 30L-15 30Z" fill="#c9a36b"/><path d="M-17 4v24M-8 4v26M0 4v26M8 4v26M17 4v24" stroke="#a88552" stroke-width="2"/><path d="M-24 2Q-24 -18 0 -26Q24 -18 24 2Z" fill="${color}"/><circle cy="-28" r="6" fill="#d7263d"/></g>`

// A wrapped present with ribbon and, unless something stands on it, a bow.
const present = (x: number, y: number, w: number, h: number, color: string, ribbon: string, bow = true): string =>
  `<g><rect x="${x}" y="${y}" width="${w}" height="${h}" rx="3" fill="${color}"/><rect x="${x + w / 2 - 5}" y="${y}" width="10" height="${h}" fill="${ribbon}"/><rect x="${x}" y="${y + h / 2 - 5}" width="${w}" height="10" fill="${ribbon}" opacity=".85"/>${bow ? `<path d="M${x + w / 2} ${y}q-22 -22 -26 -4q4 10 26 4q22 -22 26 -4q-4 10 -26 4" fill="${ribbon}"/>` : ''}</g>`

// A party hat, striped, with a pompom.
const hat = (x: number, y: number, color: string): string =>
  `<g transform="translate(${x} ${y})"><path d="M-18 0L0 -52L18 0Z" fill="${color}"/><path d="M-12 -16L10 -26M-7 -32L6 -38" stroke="#fff4c2" stroke-width="4" opacity=".7"/><circle cy="-54" r="7" fill="#fff4c2"/></g>`

export const backdrop: Backdrop = ({ fill }) => {
  // Stars in the window.
  const stars = Array.from({ length: 26 }, (_, i) => {
    const h = hash(i + 61)
    return `<circle cx="${110 + (h % 220)}" cy="${170 + ((h >>> 10) % 260)}" r="${1 + ((h >>> 20) % 3) * 0.5}"${i % 3 === 0 ? ' class="tw"' : ''}/>`
  }).join('')

  // Confetti drifting down at the left and right edges, kept off the middle.
  const air = Array.from({ length: 56 }, (_, i) => {
    const h = hash(i * 7 + 300)
    const x = i % 2 === 0 ? 20 + (h % 340) : 1240 + (h % 340)
    const y = 60 + ((h >>> 9) % 560)
    const color = COLORS[i % COLORS.length]
    const piece = i % 3 === 0
      ? `<circle cx="${x}" cy="${y}" r="3.5" fill="${color}"/>`
      : `<rect x="${x}" y="${y}" width="9" height="5" rx="1" fill="${color}" transform="rotate(${(h >>> 5) % 180} ${x} ${y})"/>`
    return `<g class="fall" style="animation-delay:-${(h >>> 3) % 18}s">${piece}</g>`
  }).join('')

  // Confetti on the floor: more as the context fills.
  const floor = Array.from({ length: 20 + Math.round(fill * 1.6) }, (_, i) => {
    const h = hash(i * 11 + 9)
    const x = h % 1600
    const y = 846 + ((h >>> 10) % 50)
    return `<rect x="${x}" y="${y}" width="8" height="4" fill="${COLORS[i % COLORS.length]}" opacity=".8" transform="rotate(${(h >>> 4) % 180} ${x} ${y})"/>`
  }).join('')

  // Balloon bunches: left by the window, right by the table.
  const left = [
    balloon(490, 380, '#d7263d', 520, 760, 0), balloon(440, 470, '#e3b23c', 520, 760, 2),
    balloon(535, 480, '#9fd8ef', 520, 760, 4),
  ].join('')
  // Little weights the balloon strings are tied to.
  const weights = '<path d="M508 784l4 -24h16l4 24Z M1368 784l4 -24h16l4 24Z" fill="#e3b23c"/><path d="M512 760h16M1372 760h16" stroke="#a88552" stroke-width="3"/>'
  const right = [
    balloon(1300, 250, '#c45ab3', 1380, 760, 1), balloon(1400, 200, '#2e8b57', 1380, 760, 3),
    balloon(1490, 290, '#e3b23c', 1380, 760, 5), balloon(1360, 360, '#d7263d', 1380, 760, 2.5),
    balloon(1460, 400, '#9fd8ef', 1380, 760, 4.5),
  ].join('')

  // Fairy lights along the top of the window and down its sides.
  const lights = Array.from({ length: 13 }, (_, k) => {
    const x = 90 + k * 22
    return `<circle cx="${x}" cy="${r1(146 + Math.sin(k * 1.1) * 4)}" r="4.5" fill="${COLORS[k % 5]}"${k % 2 === 0 ? ' class="tw"' : ''}/>`
  }).join('')

  // The party table: a dimmed cloth, so it does not glare under the chat input, cupcakes, cups, hats, presents and a popper.
  const table = `<rect x="540" y="756" width="620" height="20" rx="4" fill="#9aa6b8" opacity=".8"/><path d="M540 776h620v40Q1130 830 1100 816Q1070 830 1040 816Q1010 830 980 816Q950 830 920 816Q890 830 860 816Q830 830 800 816Q770 830 740 816Q710 830 680 816Q650 830 620 816Q590 830 560 816L540 816Z" fill="#848fa2" opacity=".8"/><path d="M570 816v84M1130 816v84" stroke="#2a1d14" stroke-width="12"/>`
  const treats = [
    cupcake(600, 726, '#f2a5b8'), cupcake(668, 726, '#9fd8ef'), cupcake(1020, 726, '#e3b23c'), cupcake(1090, 726, '#c45ab3'),
    '<path d="M770 716h30l-4 40h-22Z M940 716h30l-4 40h-22Z" fill="#4fd1a0" opacity=".85"/>',
    hat(850, 756, '#c45ab3'), hat(890, 756, '#2e8b57'),
    // The popper, with a puff of streamers.
    '<g transform="translate(728 752) rotate(35)"><path d="M-8 0L8 0L4 -34L-4 -34Z" fill="#e3b23c"/><path d="M-14 -52q4 -10 0 -20M0 -46q6 -14 0 -28M14 -52q-4 -10 0 -20" stroke="#d7263d" stroke-width="3" fill="none"/></g>',
  ].join('')
  const presents = [
    present(110, 800, 90, 70, '#2e8b57', '#e3b23c', false), present(210, 820, 70, 50, '#c45ab3', '#9fd8ef'),
    present(140, 748, 52, 50, '#d7263d', '#fff4c2'), present(1240, 806, 80, 64, '#9fd8ef', '#d7263d'),
  ].join('')

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1600 900" preserveAspectRatio="xMidYMid slice">
<defs><linearGradient id="wall" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#1b1630"/><stop offset=".7" stop-color="#251e3a"/><stop offset="1" stop-color="#2e2648"/></linearGradient><linearGradient id="sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#1b2138"/><stop offset="1" stop-color="#303a58"/></linearGradient><pattern id="paper" width="80" height="80" patternUnits="userSpaceOnUse"><path d="M40 0v80" stroke="#ffffff" stroke-opacity=".025" stroke-width="18"/><circle cx="0" cy="40" r="2" fill="#e3b23c" opacity=".08"/><circle cx="80" cy="40" r="2" fill="#e3b23c" opacity=".08"/></pattern><pattern id="planks" width="160" height="40" patternUnits="userSpaceOnUse"><rect width="160" height="40" fill="#3a2a1f"/><path d="M0 39.5h160M60 0v40" stroke="#2a1d14" stroke-width="2"/></pattern></defs>
<style>.sway{transform-box:fill-box;transform-origin:top;animation:sw 9s ease-in-out infinite alternate}@keyframes sw{from{transform:rotate(-.6deg)}to{transform:rotate(.6deg)}}.bob{animation:bob 7s ease-in-out infinite alternate}@keyframes bob{to{transform:translateY(-12px)}}.fall{animation:fall 18s linear infinite}@keyframes fall{0%{transform:translateY(-80px);opacity:0}10%{opacity:.85}85%{opacity:.85}100%{transform:translateY(220px);opacity:0}}.tw{animation:tw 5s ease-in-out infinite alternate}@keyframes tw{to{opacity:.35}}@media (prefers-reduced-motion: reduce){.sway,.bob,.fall,.tw{animation:none}}</style>
<rect width="1600" height="900" fill="url(#wall)"/><rect width="1600" height="790" fill="url(#paper)"/>
<rect x="80" y="150" width="270" height="300" fill="url(#sky)"/><g fill="#fff4c2">${stars}</g><circle cx="290" cy="205" r="22" fill="#fff4c2" opacity=".9"/>
<path d="M80 150h270v300H80ZM215 150v300M80 300h270" stroke="#4a2c14" stroke-width="10" fill="none"/><rect x="66" y="448" width="298" height="12" fill="#4a2c14"/>
<path d="M60 136Q90 300 70 470L40 470L40 136Z M370 136Q340 300 360 470L390 470L390 136Z" fill="#6b2a4a"/><path d="M40 132h350" stroke="#3a2212" stroke-width="8"/>
<path d="M86 146Q216 156 344 146" stroke="#2a1d14" stroke-width="1.5" fill="none"/>${lights}
${swag(-20, 540, 24, 60, 9, 0)}${swag(540, 1080, 24, 44, 9, 3)}${swag(1080, 1620, 24, 60, 9, 0)}<circle cx="540" cy="24" r="6" fill="#e3b23c"/><circle cx="1080" cy="24" r="6" fill="#e3b23c"/>
${left}${right}${weights}
${air}
<rect y="790" width="1600" height="110" fill="url(#planks)"/><rect y="782" width="1600" height="10" fill="#2a1d14"/>
${floor}
${table}${treats}${presents}
</svg>`
}

// What the desktop backdrop shows, for screen readers.
export const alt =
  'Birthday party: a party room at night with colourful bunting under the ceiling, a window onto the starry sky with a moon and fairy lights, bunches of balloons at both sides, confetti drifting down at the edges, presents on the floor and a party table with cupcakes, cups, party hats and a popper'
