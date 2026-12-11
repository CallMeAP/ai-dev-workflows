// The desktop backdrop: Santa's workshop at night. Elves at their benches,
// toys rolling along a conveyor belt, a wrapping table, Santa with the long
// list, a snowy window on the left and the open door to the reindeer stable
// on the right. The middle stays calm for the chat. Slow CSS motion only,
// with a still look under reduced motion.
import { hash } from '../cells'
import type { Backdrop } from '../types'

const n1 = (value: number): string => (Math.round(value * 10) / 10).toString()

// A number in [0, 1) for n, the same every time.
const rand = (n: number): number => hash(n) / 4294967296

const BULBS = ['#d7263d', '#2e8b57', '#e3b23c', '#9fd8ef', '#c45ab3']

// Stars in a box, for the window and the door.
const stars = (seed: number, x: number, y: number, w: number, h: number, count: number): string =>
  Array.from({ length: count }, (_, i) => {
    const r = 0.8 + rand(seed + i * 3 + 2) * 1.2

    return `<circle cx="${n1(x + rand(seed + i * 3) * w)}" cy="${n1(y + rand(seed + i * 3 + 1) * h)}" r="${n1(r)}"${i % 4 === 0 ? ' class="tw"' : ''}/>`
  }).join('')

// Snowflakes in a box twice as tall as the view, so the fall loops without a jump.
const flakes = (seed: number, x: number, y: number, w: number, h: number, count: number): string =>
  Array.from({ length: count }, (_, i) => {
    const cx = n1(x + rand(seed + i * 2) * w)
    const cy = y - h + rand(seed + i * 2 + 1) * h
    const r = n1(1.2 + rand(seed + i * 5) * 2)

    return `<circle cx="${cx}" cy="${n1(cy)}" r="${r}"/><circle cx="${cx}" cy="${n1(cy + h)}" r="${r}"/>`
  }).join('')

// One elf from the waist up, standing behind a bench at (x, y = bench top).
const elf = (x: number, y: number, tunic: string, hat: string, arm: string): string => `<g>
<rect x="${x - 26}" y="${y - 70}" width="52" height="72" rx="18" fill="${tunic}"/>
<rect x="${x - 26}" y="${y - 26}" width="52" height="8" fill="#3a2212"/>
<rect x="${x - 4}" y="${y - 26}" width="8" height="8" fill="#e3b23c"/>
<polygon points="${x - 22},${y - 96} ${x - 34},${y - 104} ${x - 20},${y - 86}" fill="#f1c9a5"/>
<polygon points="${x + 22},${y - 96} ${x + 34},${y - 104} ${x + 20},${y - 86}" fill="#f1c9a5"/>
<circle cx="${x}" cy="${y - 92}" r="21" fill="#f1c9a5"/>
<circle cx="${x - 7}" cy="${y - 94}" r="2.4" fill="#3a2212"/><circle cx="${x + 7}" cy="${y - 94}" r="2.4" fill="#3a2212"/>
<circle cx="${x - 12}" cy="${y - 85}" r="4" fill="#e89a8a" opacity=".6"/><circle cx="${x + 12}" cy="${y - 85}" r="4" fill="#e89a8a" opacity=".6"/>
<path d="M${x - 6} ${y - 84} q6 5 12 0" stroke="#7a4a2a" stroke-width="2" fill="none"/>
<polygon points="${x - 24},${y - 104} ${x + 24},${y - 104} ${x + 30},${y - 150}" fill="${hat}"/>
<rect x="${x - 26}" y="${y - 110}" width="52" height="10" rx="5" fill="#e6eef5"/>
<circle cx="${x + 31}" cy="${y - 151}" r="7" fill="#e6eef5"/>
${arm}
</g>`

// An arm with a tool that swings slowly about the shoulder.
const swing = (x: number, y: number, tool: string, delay: number, sleeve: string): string =>
  `<g class="arm" style="transform-origin:${x + 18}px ${y - 56}px;animation-delay:-${delay}s">
<rect x="${x + 14}" y="${y - 60}" width="40" height="12" rx="6" fill="${sleeve}"/>
<circle cx="${x + 54}" cy="${y - 54}" r="7" fill="#f1c9a5"/>${tool}</g>`

const hammer = (x: number, y: number): string =>
  `<rect x="${x + 51}" y="${y - 84}" width="6" height="34" fill="#8a5a32"/><rect x="${x + 42}" y="${y - 92}" width="24" height="12" rx="2" fill="#8d96a6"/>`
const brush = (x: number, y: number): string =>
  `<rect x="${x + 51}" y="${y - 84}" width="5" height="34" fill="#c9a36b"/><rect x="${x + 49}" y="${y - 94}" width="9" height="12" rx="3" fill="#d7263d"/>`
const ribbon = (x: number, y: number): string =>
  `<path d="M${x + 54} ${y - 50} q12 14 -2 28 q-12 14 4 26" stroke="#d7263d" stroke-width="4" fill="none"/>`
const wrench = (x: number, y: number): string =>
  `<rect x="${x + 51}" y="${y - 88}" width="6" height="38" fill="#8d96a6"/><circle cx="${x + 54}" cy="${y - 90}" r="8" fill="none" stroke="#8d96a6" stroke-width="5"/>`

// A workbench with a toy being made on it.
const bench = (x: number, y: number, toy: string): string => `<rect x="${x - 110}" y="${y}" width="220" height="16" rx="3" fill="#8a5a32"/>
<rect x="${x - 110}" y="${y + 16}" width="220" height="6" fill="#5e3d26"/>
<rect x="${x - 100}" y="${y + 22}" width="12" height="56" fill="#5e3d26"/><rect x="${x + 88}" y="${y + 22}" width="12" height="56" fill="#5e3d26"/>
<use href="#${toy}" x="${x + 70}" y="${y}"/>`

// The long list on Santa's desk: a roll of paper down to the floor, names
// ticked one by one.
const santa = (x: number, y: number): string => {
  const lines = Array.from({ length: 9 }, (_, i) => {
    const ly = y + 18 + i * 15
    const w = 34 + rand(900 + i) * 30

    return `<rect x="${x + 64}" y="${ly}" width="${n1(w)}" height="3" rx="1.5" fill="#8a7a5a"/><path d="M${x + 108} ${ly + 3} l5 5 l9 -11" class="tick" style="animation-delay:${i * 2}s" stroke="#2e8b57" stroke-width="3.5" fill="none"/>`
  }).join('')

  return `<g>
<rect x="${x - 70}" y="${y}" width="210" height="16" rx="3" fill="#7a4a2a"/>
<rect x="${x - 60}" y="${y + 16}" width="14" height="${900 - y}" fill="#5e3d26"/><rect x="${x + 114}" y="${y + 16}" width="14" height="${900 - y}" fill="#5e3d26"/>
<path d="M${x - 40} ${y - 4} q-20 -70 10 -110 q40 -30 80 0 q30 40 10 110 z" fill="#b8282e"/>
<rect x="${x - 34}" y="${y - 40}" width="104" height="12" fill="#3a2212"/>
<circle cx="${x + 10}" cy="${y - 138}" r="26" fill="#f1c9a5"/>
<path d="M${x - 18} ${y - 132} q28 70 56 0 q-28 14 -56 0 z" fill="#f4f6f8"/>
<circle cx="${x + 1}" cy="${y - 144}" r="2.6" fill="#3a2212"/><circle cx="${x + 19}" cy="${y - 144}" r="2.6" fill="#3a2212"/>
<circle cx="${x + 10}" cy="${y - 136}" r="5" fill="#e89a8a"/>
<path d="M${x - 18} ${y - 154} q28 -60 68 -20 l4 16 z" fill="#b8282e"/>
<rect x="${x - 22}" y="${y - 162}" width="66" height="13" rx="6" fill="#f4f6f8"/>
<circle cx="${x + 58}" cy="${y - 134}" r="9" fill="#f4f6f8"/>
<rect x="${x + 56}" y="${y - 6}" width="80" height="${n1(900 - y - 20)}" fill="#f4e4c1"/>
<rect x="${x + 52}" y="${y - 14}" width="88" height="14" rx="7" fill="#e3d3a8"/>
<rect x="${x + 52}" y="${n1(900 - 30)}" width="88" height="14" rx="7" fill="#e3d3a8"/>
<text x="${x + 96}" y="${y + 12}" font-family="Georgia, serif" font-size="13" font-weight="bold" fill="#b8282e" text-anchor="middle">NICE</text>
${lines}
<rect x="${x + 40}" y="${y - 38}" width="34" height="14" rx="7" fill="#b8282e"/>
<path d="M${x + 76} ${y - 30} l26 -40" stroke="#e6eef5" stroke-width="4" class="quill" style="transform-origin:${x + 76}px ${y - 30}px"/>
</g>`
}

// The window on the left: night sky, falling snow, snow on the sill.
const windowPane = (fill: number): string => {
  const sill = 6 + Math.round((Math.min(100, Math.max(0, fill)) / 100) * 40)

  return `<g>
<rect x="46" y="166" width="268" height="330" rx="10" fill="#3a2212"/>
<g clip-path="url(#win)">
<rect x="60" y="180" width="240" height="300" fill="url(#night)"/>
<g fill="#fff4c2">${stars(10, 60, 180, 240, 220, 22)}</g>
<path d="M60 470 q60 -40 120 -10 q60 -30 120 0 v10 h-240 z" fill="#c9d6e3"/>
<g class="snow" fill="#e6eef5">${flakes(40, 60, 180, 240, 300, 26)}</g>
<path d="M60 ${480 - sill} q60 -8 120 -2 q60 -8 120 0 v${sill} h-240 z" fill="#e6eef5"/>
</g>
<rect x="176" y="180" width="8" height="300" fill="#3a2212"/><rect x="60" y="322" width="240" height="8" fill="#3a2212"/>
<rect x="36" y="490" width="288" height="16" rx="4" fill="#5e3d26"/>
</g>`
}

// A reindeer seen side-on in the stable door.
const reindeer = (x: number, y: number, flip: boolean, rudolph: boolean): string => `<g transform="translate(${x} ${y}) scale(${flip ? -0.72 : 0.72} 0.72)">
<ellipse cx="0" cy="0" rx="46" ry="24" fill="#8a5a32"/>
<rect x="-34" y="12" width="9" height="40" fill="#6a4529"/><rect x="24" y="12" width="9" height="40" fill="#6a4529"/>
<g class="bob" style="transform-origin:36px -8px;transform-box:view-box">
<path d="M32 -8 l18 -36 l14 6 l-14 34 z" fill="#8a5a32"/>
<ellipse cx="62" cy="-42" rx="17" ry="11" fill="#8a5a32"/>
<circle cx="78" cy="-40" r="${rudolph ? 6 : 4}" fill="${rudolph ? '#ff3b3b' : '#3a2212'}"${rudolph ? ' class="nose"' : ''}/>
<circle cx="60" cy="-46" r="2.2" fill="#1b2138"/>
<path d="M54 -52 l-8 -26 m4 12 l-10 -4 m24 18 l4 -26 m-2 12 l10 -6" stroke="#c9a36b" stroke-width="3.5" fill="none" stroke-linecap="round"/>
</g>
<ellipse cx="0" cy="-18" rx="34" ry="6" fill="#c9a36b" opacity=".35"/>
</g>`

// The open door on the right: snowy yard, the red stable with reindeer and hay.
const door = (): string => `<g>
<rect x="1272" y="236" width="300" height="600" rx="12" fill="#3a2212"/>
<g clip-path="url(#door)">
<rect x="1290" y="254" width="264" height="582" fill="url(#night)"/>
<g fill="#fff4c2">${stars(70, 1290, 254, 264, 260, 24)}</g>
<path d="M1290 610 l60 -50 l50 30 l70 -60 l84 70 v40 h-264 z" fill="#3c4766"/>
<rect x="1290" y="680" width="264" height="160" fill="#e6eef5"/>
<path d="M1290 690 q132 -24 264 0 v-14 h-264 z" fill="#e6eef5"/>
<polygon points="1300,610 1422,540 1544,610" fill="#a33a3a"/>
<path d="M1300 610 l122 -70 l122 70 l-10 6 l-112 -62 l-112 62 z" fill="#e6eef5"/>
<rect x="1312" y="610" width="220" height="100" fill="#7a4a2a"/>
<rect x="1326" y="622" width="192" height="84" fill="#2a1a0e"/>
<path d="M1326 626 h14 v4" stroke="#7a4a2a" stroke-width="3" fill="none"/>
<circle cx="1340" cy="636" r="16" fill="#ffd36b" opacity=".18" class="glow"/>
<circle cx="1340" cy="636" r="5" fill="#ffd36b"/>
<path d="M1392 708 q14 -30 30 -8 q16 -22 30 8 z" fill="#c9a36b"/>
${reindeer(1360, 672, false, true)}
${reindeer(1484, 674, true, false)}
<g class="snow" fill="#e6eef5">${flakes(90, 1290, 254, 264, 582, 34)}</g>
<g fill="#aab4c0">${Array.from({ length: 7 }, (_, i) => `<ellipse cx="${n1(1300 + i * 34)}" cy="${n1(760 + (i % 2) * 14)}" rx="5" ry="3"/>`).join('')}</g>
</g>
<rect x="1264" y="828" width="316" height="12" fill="#2a1a0e"/>
</g>`

// The garland on the ceiling beam, with bulbs that glow in turn.
const garland = (): string => {
  let path = 'M0 52'
  let bulbs = ''

  for (let x = 0; x < 1600; x += 80) {
    path += ` Q${x + 40} 92 ${x + 80} 52`
  }
  for (let i = 0; i < 40; i += 1) {
    const x = 20 + i * 40
    const t = (x % 80) / 80
    const y = 52 + 40 * 2 * t * (1 - t) * 2 * 0.5
    const color = BULBS[i % BULBS.length] as string

    bulbs += `<ellipse cx="${x}" cy="${n1(y + 8)}" rx="6" ry="9" fill="${color}" class="b${i % 3}"/>`
  }

  return `<path d="${path}" stroke="#1f5c3a" stroke-width="5" fill="none"/>${bulbs}`
}

// Toys for the shelves, benches and belt, drawn with their base at y = 0.
const TOY_DEFS = `<g id="bear"><circle cx="0" cy="-16" r="15" fill="#a86b3a"/><circle cx="0" cy="-36" r="11" fill="#a86b3a"/><circle cx="-9" cy="-45" r="5" fill="#a86b3a"/><circle cx="9" cy="-45" r="5" fill="#a86b3a"/><circle cx="0" cy="-33" r="4" fill="#e0b890"/></g>
<g id="train"><rect x="-26" y="-26" width="34" height="20" fill="#d7263d"/><rect x="2" y="-40" width="22" height="34" fill="#2e8b57"/><rect x="-20" y="-36" width="7" height="10" fill="#3a2212"/><circle cx="-16" cy="-5" r="6" fill="#1b2138"/><circle cx="14" cy="-5" r="6" fill="#1b2138"/></g>
<g id="ball"><circle cx="0" cy="-16" r="16" fill="#9fd8ef"/><path d="M-16 -16 h32 M0 -32 v32" stroke="#e6eef5" stroke-width="3"/></g>
<g id="blocks"><rect x="-22" y="-20" width="20" height="20" fill="#e3b23c"/><rect x="2" y="-20" width="20" height="20" fill="#c45ab3"/><rect x="-10" y="-40" width="20" height="20" fill="#9fd8ef"/></g>
<g id="doll"><ellipse cx="0" cy="-16" rx="13" ry="16" fill="#c45ab3"/><circle cx="0" cy="-38" r="9" fill="#f1c9a5"/><path d="M-9 -42 q9 -12 18 0" fill="#7a4a2a"/></g>
<g id="gift"><rect x="-18" y="-30" width="36" height="30" fill="#d7263d"/><rect x="-3" y="-30" width="6" height="30" fill="#e3b23c"/><rect x="-18" y="-18" width="36" height="6" fill="#e3b23c"/><path d="M0 -30 q-14 -12 -12 0 M0 -30 q14 -12 12 0" stroke="#e3b23c" stroke-width="4" fill="none"/></g>
<g id="gift2"><rect x="-16" y="-26" width="32" height="26" fill="#2e8b57"/><rect x="-3" y="-26" width="6" height="26" fill="#e6eef5"/><path d="M0 -26 q-12 -10 -10 0 M0 -26 q12 -10 10 0" stroke="#e6eef5" stroke-width="4" fill="none"/></g>`

const TOYS = ['bear', 'train', 'ball', 'blocks', 'doll']

// A wooden crate the belt runs out of and into.
const crate = (x: number): string => `<rect x="${x}" y="728" width="64" height="72" rx="4" fill="#7a4a2a"/>
<rect x="${x + 8}" y="740" width="48" height="50" fill="#2a1a0e"/>
<path d="M${x} 728 h64 M${x} 800 h64" stroke="#5e3d26" stroke-width="5"/>`

// The belt: rollers below, toys moving right. The loop moves exactly one round
// of the 5 toy kinds (500 px), so it repeats without a jump.
const belt = (): string => {
  const rollers = Array.from({ length: 20 }, (_, i) => `<circle cx="${372 + i * 40}" cy="806" r="7" fill="#454a5a"/>`).join('')
  const toys = Array.from({ length: 15 }, (_, i) => `<use href="#${TOYS[i % TOYS.length]}" x="${-160 + i * 100}" y="788"/>`).join('')

  return `<rect x="330" y="786" width="820" height="28" rx="14" fill="#2b2d38"/>
<rect x="330" y="786" width="820" height="6" rx="3" fill="#454a5a"/>
${rollers}
<rect x="360" y="814" width="10" height="40" fill="#2b2d38"/><rect x="1120" y="814" width="10" height="40" fill="#2b2d38"/>
<g clip-path="url(#beltclip)"><g class="belt">${toys}</g></g>
${crate(322)}${crate(1100)}`
}

// The stack of presents on the floor by the door; it grows with the context fill.
const pile = (fill: number): string => {
  const extra = Math.round((Math.min(100, Math.max(0, fill)) / 100) * 4)

  return Array.from({ length: 2 + extra }, (_, i) => {
    const x = 1192 + (i % 3) * 40 + (i >= 3 ? 20 : 0)
    const y = 860 - Math.floor(i / 3) * 28

    return `<use href="#${i % 2 === 0 ? 'gift' : 'gift2'}" x="${x}" y="${y}"/>`
  }).join('')
}

// The wrapping table with the paper roll and ribbon.
const wrapping = (): string => {
  return `<g>
<rect x="1060" y="690" width="190" height="16" rx="3" fill="#8a5a32"/>
<rect x="1070" y="706" width="12" height="70" fill="#5e3d26"/><rect x="1228" y="706" width="12" height="70" fill="#5e3d26"/>
<rect x="1150" y="660" width="90" height="30" rx="15" fill="#d7263d"/><path d="M1158 660 v30 M1172 660 v30 M1186 660 v30 M1200 660 v30 M1214 660 v30 M1228 660 v30" stroke="#2e8b57" stroke-width="4"/>
<rect x="1100" y="674" width="70" height="18" fill="#d7263d" opacity=".9"/>
</g>`
}

// Shelves on the wall at the edges, with finished toys.
const shelves = (): string => {
  let out = ''

  for (const [x0, y, n] of [
    [380, 250, 3],
    [1060, 250, 3],
    [380, 400, 2],
    [1100, 400, 2],
  ] as const) {
    out += `<rect x="${x0 - 20}" y="${y}" width="${n * 70 + 20}" height="10" fill="#7a4a2a"/>`
    for (let i = 0; i < n; i += 1) {
      out += `<use href="#${TOYS[hash(x0 + y + i) % TOYS.length]}" x="${x0 + 20 + i * 70}" y="${y}"/>`
    }
  }

  return `<g opacity=".7">${out}</g>`
}

// Hanging lamps with a soft warm glow.
const lamps = (): string =>
  [460, 800, 1140]
    .map(
      x => `<line x1="${x}" y1="70" x2="${x}" y2="130" stroke="#2a1a0e" stroke-width="3"/>
<path d="M${x - 26} 150 q26 -36 52 0 z" fill="#2e8b57"/>
<circle cx="${x}" cy="156" r="70" fill="url(#glow)" class="glow"/><circle cx="${x}" cy="152" r="7" fill="#ffd36b"/>`,
    )
    .join('')

// Planks on the back wall.
const planks = (): string =>
  Array.from({ length: 21 }, (_, i) => {
    const x = i * 80

    return `<rect x="${x}" y="0" width="2" height="900" fill="#2a1a0e" opacity=".5"/><circle cx="${x + 40}" cy="${n1(120 + rand(i) * 600)}" r="2" fill="#2a1a0e" opacity=".5"/>`
  }).join('')

export const backdrop: Backdrop = input => {
  const { fill } = input

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1600 900" preserveAspectRatio="xMidYMid slice">
<defs>
<linearGradient id="wall" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#2e1d12"/><stop offset=".6" stop-color="#4a3020"/><stop offset="1" stop-color="#3a2516"/></linearGradient>
<linearGradient id="night" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#1b2138"/><stop offset="1" stop-color="#303a58"/></linearGradient>
<radialGradient id="glow"><stop offset="0" stop-color="#ffd36b" stop-opacity=".35"/><stop offset="1" stop-color="#ffd36b" stop-opacity="0"/></radialGradient>
<clipPath id="win"><rect x="60" y="180" width="240" height="300"/></clipPath>
<clipPath id="door"><rect x="1290" y="254" width="264" height="574"/></clipPath>
<clipPath id="beltclip"><rect x="340" y="700" width="800" height="100"/></clipPath>
${TOY_DEFS}
</defs>
<style>
.tw{animation:tw 7s ease-in-out infinite alternate}@keyframes tw{to{opacity:.3}}
.b0,.b1,.b2{animation:bulb 9s ease-in-out infinite}.b1{animation-delay:-3s}.b2{animation-delay:-6s}@keyframes bulb{50%{opacity:.45}}
.snow{animation:fall 14s linear infinite}@keyframes fall{from{transform:translateY(0)}to{transform:translateY(300px)}}
.glow{animation:glow 8s ease-in-out infinite alternate}@keyframes glow{to{opacity:.6}}
.arm{animation:arm 4s ease-in-out infinite}@keyframes arm{50%{transform:rotate(14deg)}}
.belt{animation:belt 60s linear infinite}@keyframes belt{to{transform:translateX(500px)}}
.tick{opacity:0;animation:tick 18s ease-in-out infinite}@keyframes tick{0%,8%{opacity:0}14%,100%{opacity:1}}
.quill{animation:quill 5s ease-in-out infinite}@keyframes quill{50%{transform:rotate(10deg)}}
.bob{animation:bob 7s ease-in-out infinite}@keyframes bob{50%{transform:rotate(16deg)}}
.nose{animation:nose 4s ease-in-out infinite alternate}@keyframes nose{to{opacity:.4}}
@media (prefers-reduced-motion: reduce){.tw,.b0,.b1,.b2,.snow,.glow,.arm,.belt,.quill,.bob,.nose{animation:none}.tick{animation:none;opacity:1}}
</style>
<rect width="1600" height="900" fill="url(#wall)"/>
${planks()}
<rect y="0" width="1600" height="64" fill="#2a1a0e"/>
${garland()}
${lamps()}
${windowPane(fill)}
${door()}
${shelves()}
<text x="800" y="222" text-anchor="middle" font-family="Georgia, serif" font-size="40" fill="#e3b23c" opacity=".55" letter-spacing="4">Wichtelwerkstatt</text>
<rect y="836" width="1600" height="64" fill="#5e3d26"/>
<rect y="836" width="1600" height="4" fill="#3a2516"/>
${santa(170, 690)}
${elf(430, 690, '#2e8b57', '#d7263d', swing(430, 690, hammer(430, 690), 0, '#2e8b57'))}
${bench(430, 690, 'train')}
${elf(660, 690, '#1f6e8a', '#2e8b57', swing(660, 690, brush(660, 690), 1.3, '#1f6e8a'))}
${bench(660, 690, 'doll')}
${elf(890, 690, '#8a3a6a', '#e3b23c', swing(890, 690, wrench(890, 690), 2.6, '#8a3a6a'))}
${bench(890, 690, 'blocks')}
${elf(1110, 690, '#2e8b57', '#c45ab3', swing(1110, 690, ribbon(1110, 690), 0.7, '#2e8b57'))}
${wrapping()}
${belt()}
${pile(fill)}
</svg>`
}

// What the desktop backdrop shows, for screen readers.
export const alt =
  "Santa's workshop at night: elves at their workbenches, toys rolling along a conveyor belt, a wrapping table with presents, Santa checking his long list, a snowy window, and the open door to the reindeer stable"
