import { hash } from '../cells'
import { BARREL, blocOf, CONCRETE, dayPart, FLASH, FLASH_HOT, FOAM, LAMP, mix, SAND, STEEL, TRACK, WATER } from '../palette'
import type { Bloc, DayPart } from '../palette'
import type { SceneBackdrop } from '../scene'

// Saltspur lagoon on the desktop: the barrier sand and Signal Dune on the far
// shore, reed beds and moored barges, an attack boat with its wake on the left
// and assault boats racing on the right. The middle stays open for the chat. More
// context, more haze, bow gun tracers, splashes, an enemy boat and shells.

export const ALT =
  'Low-poly Saltspur Atoll lagoon under Signal Dune: an attack boat cuts a wake on the left, assault boats race with spray on the right.'

const SKIES: Record<DayPart, readonly [string, string, string]> = {
  day: ['#2f3439', '#4d555e', '#7a8389'],
  dusk: ['#1f2027', '#4f3f3a', '#9a6444'],
  night: ['#0b0c0f', '#14171b', '#262c31'],
}
const HAZE = '#6a5a4a'
const REED = ['#8a8a4a', '#6f7a44'] as const
const RUST = '#6A4E3E'

const r1 = (n: number): string => (Math.round(n * 10) / 10).toString()

const shade = (color: string, part: DayPart): string =>
  part === 'night' ? mix(color, '#0b0c0e', 0.55) : part === 'dusk' ? mix(color, '#3a2a20', 0.25) : color

const cloud = (x: number, y: number, w: number, seed: number): string => {
  const peaks = 4 + (hash(seed) % 3)
  const pts = [`${r1(x)},${y}`]
  for (let i = 1; i < peaks; i += 1) pts.push(`${r1(x + (w * i) / peaks)},${y - 16 - (hash(seed + i * 11) % 36)}`)
  pts.push(`${r1(x + w)},${y}`)

  return `<polygon points="${pts.join(' ')}"/>`
}

// Flat water facets in bands, darker towards the viewer.
const water = (y0: number, y1: number, rows: number, colors: readonly string[], seed: number): string => {
  let out = ''
  const h = (y1 - y0) / rows
  for (let r = 0; r < rows; r += 1) {
    const n = 10 + r * 2
    const w = 1600 / n
    for (let i = 0; i < n; i += 1) {
      const x = i * w + (r % 2) * (w / 2) - w / 2
      const c = colors[Math.min(colors.length - 1, Math.floor((r * colors.length) / rows) + (hash(seed + r * 31 + i) % 2))] as string
      out += `<polygon points="${r1(x)},${r1(y0 + r * h)} ${r1(x + w)},${r1(y0 + r * h)} ${r1(x + w / 2)},${r1(y0 + (r + 1) * h)}" fill="${c}"/>`
      out += `<polygon points="${r1(x + w)},${r1(y0 + r * h)} ${r1(x + w * 1.5)},${r1(y0 + (r + 1) * h)} ${r1(x + w / 2)},${r1(y0 + (r + 1) * h)}" fill="${colors[Math.min(colors.length - 1, Math.floor((r * colors.length) / rows))]}"/>`
    }
  }

  return out
}

// Attack boat facing right, origin at the bow waterline.
const attackBoat = (hull: readonly string[], grey: string, accent: string): string =>
  `<polygon points="-260,0 0,0 26,-30 -250,-30" fill="${grey}"/>` +
  `<polygon points="-250,-30 26,-30 20,-38 -246,-38" fill="${mix(grey, '#ffffff', 0.15)}"/>` +
  `<polygon points="-150,-38 -90,-38 -100,-80 -146,-80" fill="${hull[1]}"/><rect x="-140" y="-76" width="30" height="12" fill="#1b1c19"/>` +
  `<rect x="-130" y="-60" width="20" height="5" fill="${accent}"/>` +
  `<polygon points="-30,-38 -6,-38 -10,-54 -28,-54" fill="${hull[2]}"/><rect x="-14" y="-52" width="50" height="5" fill="${BARREL}"/>` +
  `<polygon points="-236,-38 -212,-38 -216,-54 -234,-54" fill="${hull[2]}"/><rect x="-276" y="-52" width="46" height="5" fill="${BARREL}"/>`

// Assault boat facing right: low inflatable with an outboard.
const assaultBoat = (grey: string): string =>
  `<polygon points="-130,0 0,0 20,-18 -126,-18" fill="${grey}"/><rect x="-144" y="-28" width="14" height="30" fill="${TRACK}"/>` +
  `<g fill="#2b2d29">${[0, 1, 2].map(i => `<rect x="${-96 + i * 30}" y="-34" width="12" height="16"/>`).join('')}</g>`

// A wake: a V of foam opening behind a boat.
const wake = (x: number, y: number, len: number, cls: string): string =>
  `<polygon class="${cls}" points="${x},${y} ${x - len},${y - 18} ${x - len * 0.9},${y} ${x - len},${y + 26}" fill="${FOAM}" opacity=".25"/>` +
  `<polygon points="${x},${y - 4} ${x - len * 0.35},${y - 8} ${x - len * 0.3},${y + 6}" fill="${FOAM}" opacity=".6"/>`

export const backdrop: SceneBackdrop = input => {
  const { intensity, local } = input
  const part = dayPart(local)
  const sky = SKIES[part]
  const dark = part !== 'day'
  const s = (c: string): string => shade(c, part)
  const bloc: Bloc = (local?.hour ?? 0) % 2 === 0 ? 'pax' : 'gec'
  const own = blocOf(bloc)
  const foe = blocOf(bloc === 'pax' ? 'gec' : 'pax')
  const hull = [s(own.hull[0]), s(own.hull[1]), s(own.hull[2])]
  const grey = s(bloc === 'pax' ? STEEL[4] : '#4a5048')

  const clouds = Array.from({ length: 8 }, (_, i) => cloud(-100 + i * 220 + (hash(i + 2) % 60), 120 + (hash(i + 8) % 70), 240 + (hash(i + 4) % 120), i * 29)).join('')
  const reeds = Array.from({ length: 70 }, (_, i) => {
    const x = i < 40 ? i * 12 + (hash(i) % 8) : 1060 + (i - 40) * 12 + (hash(i) % 8)
    return `<rect x="${x}" y="${600 - (hash(i * 3) % 20)}" width="3" height="${24 + (hash(i * 3) % 20)}" fill="${s(REED[i % 2] as string)}"/>`
  }).join('')

  const racers = intensity >= 1 ? [0, 1].slice(0, intensity >= 2 ? 2 : 1).map(k => {
    const x = 1360 + k * 160
    const y = 735 - k * 65
    return `<g class="rc" style="animation-delay:-${k * 1.3}s">${wake(x - 140, y, 260, 'wk')}<g transform="translate(${x} ${y})">${assaultBoat(grey)}</g>` +
      `<g class="sp" transform="translate(${x + 10} ${y - 20})"><circle r="6" fill="${FOAM}"/><circle cx="12" cy="-8" r="4" fill="${FOAM}"/></g></g>`
  }).join('') : ''
  const enemy = intensity >= 2
    ? `<g transform="translate(980 640) scale(-.45 .45)">${attackBoat([s(foe.hull[0]), s(foe.hull[1]), s(foe.hull[2])], s('#4a5048'), foe.accent)}</g>`
    : ''
  const tracers = intensity >= 1 ? Array.from({ length: intensity }, (_, k) =>
    `<path class="tg" style="animation-delay:-${r1(k * 0.8)}s" d="M376 712L${880 + k * 50} ${640 - k * 4}" stroke="${own.tracer}" stroke-width="3" stroke-dasharray="26 900"/>`).join('') : ''
  const back = intensity >= 2 ? `<path class="tg" style="animation-delay:-1.4s" d="M940 630L300 700" stroke="${foe.tracer}" stroke-width="3" stroke-dasharray="22 900"/>` : ''
  const splashes = intensity >= 1 ? Array.from({ length: intensity + 1 }, (_, k) => {
    const x = k % 2 === 0 ? 860 + (hash(k) % 140) : 420 + (hash(k) % 160)
    const y = k % 2 === 0 ? 650 : 740
    return `<g class="sl" style="animation-delay:-${r1(k * 1.1)}s" transform="translate(${x} ${y})"><polygon points="-10,0 0,-60 10,0" fill="${FOAM}"/><polygon points="-22,0 -8,-30 -2,0" fill="${FOAM}" opacity=".7"/><polygon points="2,0 8,-34 22,0" fill="${FOAM}" opacity=".7"/></g>`
  }).join('') : ''
  const shells = intensity === 3
    ? `<g class="fl" transform="translate(1180 540)"><polygon points="0,-30 8,-8 30,-10 12,4 18,26 0,12 -18,26 -12,4 -30,-10 -8,-8" fill="${FLASH_HOT}"/><circle r="10" fill="${FLASH}"/></g>` +
      [0, 1, 2].map(i => `<circle class="sm" style="animation-delay:-${r1(i * 2.4)}s" cx="1190" cy="530" r="${18 + i * 4}"/>`).join('')
    : ''

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1600 900" preserveAspectRatio="xMidYMid slice">
<defs>
<linearGradient id="sk" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${sky[0]}"/><stop offset=".55" stop-color="${sky[1]}"/><stop offset="1" stop-color="${sky[2]}"/></linearGradient>
<linearGradient id="hz" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${HAZE}" stop-opacity="0"/><stop offset="1" stop-color="${s(HAZE)}" stop-opacity="${r1(intensity * 0.14)}"/></linearGradient>
</defs>
<style>
.cl{animation:cl 100s ease-in-out infinite alternate}
.bt{animation:bt 4s ease-in-out infinite alternate}
.rc{animation:bt 3s ease-in-out infinite alternate}
.wk{transform-box:fill-box;transform-origin:100% 50%;animation:wk 2.4s ease-in-out infinite alternate}
.sp{animation:sp 1.6s ease-in-out infinite alternate}
.tg{animation:tg 3s linear infinite}
.sl{opacity:0;transform-box:fill-box;transform-origin:50% 100%;animation:sl 4s linear infinite}
.fl{opacity:0;animation:fl 6s linear infinite}
.sm{fill:${s('#5d5f57')};opacity:0;animation:sm 8s linear infinite}
.bn{animation:bn 4s steps(1) infinite}
@keyframes cl{to{transform:translateX(-80px)}}
@keyframes bt{to{transform:translate(14px,-4px)}}
@keyframes wk{to{transform:scaleX(1.12)}}
@keyframes sp{to{transform:translate(6px,-8px)}}
@keyframes tg{from{stroke-dashoffset:0}to{stroke-dashoffset:-900}}
@keyframes sl{0%,50%{opacity:0;transform:scaleY(.2)}58%{opacity:.85;transform:scaleY(1)}80%,100%{opacity:0;transform:scaleY(.5)}}
@keyframes fl{0%,40%{opacity:0}42%{opacity:1}55%,100%{opacity:0}}
@keyframes sm{0%{opacity:0;transform:translate(0,0)}15%{opacity:.5}100%{opacity:0;transform:translate(60px,-160px) scale(1.8)}}
@keyframes bn{50%{opacity:.2}}
@media (prefers-reduced-motion: reduce){.cl,.bt,.rc,.wk,.sp,.tg,.bn{animation:none}.sl,.fl,.sm{animation:none;opacity:0}}
</style>
<rect width="1600" height="900" fill="url(#sk)"/>
<g class="cl" fill="${s('#7d848b')}" opacity=".5">${clouds}</g>
<rect y="380" width="1600" height="260" fill="url(#hz)"/>
<polygon points="1000,610 1100,560 1180,520 1220,516 1300,548 1420,600 1460,612 1000,612" fill="${s(SAND[2])}"/>
<polygon points="1100,560 1180,520 1220,516 1200,612 1100,612" fill="${s(SAND[1])}"/>
<rect x="1196" y="460" width="5" height="58" fill="${s(STEEL[4])}"/><circle class="bn" cx="1198" cy="456" r="5" fill="#ff5a4a"/>
<rect y="604" width="1600" height="22" fill="${s(SAND[1])}"/>
<polygon points="500,604 540,584 600,584 620,604" fill="${s(CONCRETE[1])}"/>
${reeds}
<g fill="${s(RUST)}"><rect x="1480" y="592" width="90" height="16"/><rect x="1380" y="596" width="80" height="12"/></g>${dark ? `<circle cx="1520" cy="588" r="4" fill="${LAMP}"/>` : ''}
${shells}
<rect y="620" width="1600" height="280" fill="${s(WATER[1])}"/>
${water(626, 900, 6, [s(WATER[0]), s(WATER[1]), s(WATER[2]), s(WATER[3])], 13)}
${enemy}
${back}
${splashes}
${wake(140, 724, 300, 'wk')}
<g class="bt"><g transform="translate(360 724)">${attackBoat(hull, grey, own.accent)}</g></g>
${tracers}
${racers}
</svg>`
}
