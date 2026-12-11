import { hash } from '../cells'
import type { Backdrop } from '../types'
import { kidsOut } from './band'

// Calm winter on the desktop: a sledding hill at night. Children ride down,
// one pulls a sled back up, two throw snowballs by a snowman.

const r1 = (n: number): number => Math.round(n * 10) / 10

// The hill's snow line: a peak on the left, a long run down to flat ground at y 790.
const PEAK_X = 250
const PEAK_Y = 560
const FOOT_X = 1000
const GROUND_Y = 790
const hill = (x: number): number => {
  if (x <= PEAK_X) {
    return PEAK_Y + ((PEAK_X - x) / PEAK_X) ** 2 * 120
  }
  if (x >= FOOT_X) {
    return GROUND_Y
  }

  const t = (x - PEAK_X) / (FOOT_X - PEAK_X)

  return PEAK_Y + t * t * (3 - 2 * t) * (GROUND_Y - PEAK_Y)
}
// The slope's angle in degrees at x, for tilting a sled.
const tilt = (x: number): number => r1((Math.atan2(hill(x + 5) - hill(x - 5), 10) * 180) / Math.PI)

const hillPath = (): string => {
  const points: string[] = []

  for (let x = 0; x <= 1600; x += 25) {
    points.push(`${x},${r1(hill(x))}`)
  }

  return `M${points.join(' L')} L1600,900 L0,900 Z`
}

// Far hills behind, drawn as smooth waves.
const range = (base: number, height: number, a: number, b: number): string => {
  const points: string[] = []

  for (let x = 0; x <= 1600; x += 40) {
    points.push(`${x},${r1(base - height * (Math.sin(x * a) * 0.6 + Math.sin(x * b + 1) * 0.4))}`)
  }

  return `M0,900 L${points.join(' L')} L1600,900 Z`
}

const stars = (): string =>
  Array.from({ length: 70 }, (_, i) => {
    const h = hash(i * 7 + 3)

    return `<circle cx="${h % 1600}" cy="${(h >>> 11) % 420}" r="${1 + ((h >>> 21) % 3) * 0.5}"${i % 4 === 0 ? ' class="tw"' : ''}/>`
  }).join('')

// Falling snow: two copies one screen apart, moved down one screen, so it loops.
const snow = (count: number): string =>
  Array.from({ length: count }, (_, i) => {
    const h = hash(i * 13 + 101)
    const x = h % 1600
    const y = (h >>> 11) % 900
    const r = 1.2 + ((h >>> 22) % 3) * 0.6

    return `<circle cx="${x}" cy="${y}" r="${r}"/><circle cx="${x}" cy="${y - 900}" r="${r}"/>`
  }).join('')

// Pines: a dark trunk and three stacked triangles with a snow cap.
const pine = (x: number, y: number, s: number): string =>
  `<g transform="translate(${r1(x)},${r1(y)}) scale(${s})"><rect x="-4" y="-12" width="8" height="14" fill="#3a2212"/>` +
  '<path d="M-34,-10 L0,-60 L34,-10 Z M-28,-40 L0,-90 L28,-40 Z M-20,-70 L0,-115 L20,-70 Z" fill="#1f5c3a"/>' +
  '<path d="M-9,-95 L0,-115 L9,-95 Z" fill="#e6eef5"/></g>'

const pines = (): string =>
  [
    [40, 0.9], [110, 1.1], [170, 0.8], [1545, 1.2], [1590, 0.85],
  ]
    .map(([x, s]) => pine(x as number, hill(x as number) + 4, s as number))
    .join('')

// A child: legs, a coat, a face and a bobble hat. Origin at the feet.
const child = (coat: string, hat: string): string =>
  `<rect x="-7" y="-16" width="5" height="16" rx="2" fill="#2a3048"/><rect x="2" y="-16" width="5" height="16" rx="2" fill="#2a3048"/>` +
  `<rect x="-10" y="-42" width="20" height="28" rx="7" fill="${coat}"/>` +
  '<circle cy="-50" r="9" fill="#f1c9a5"/>' +
  `<path d="M-9,-52 Q0,-66 9,-52 Z" fill="${hat}"/><circle cy="-64" r="3.5" fill="#e6eef5"/>`

// A wooden sled with curled runners. Origin at the middle of the runners.
const SLED =
  '<path d="M-26,0 L22,0 Q30,0 30,-8" fill="none" stroke="#3a2212" stroke-width="3"/>' +
  '<rect x="-24" y="-10" width="46" height="6" rx="2" fill="#a33a3a"/>' +
  '<path d="M-18,-4 L-18,0 M14,-4 L14,0" stroke="#3a2212" stroke-width="3"/>'

// A child sitting on a sled, leaning back a little.
const rider = (coat: string, hat: string): string =>
  `${SLED}<g transform="translate(-4,-8)"><rect x="-4" y="-6" width="24" height="7" rx="3" fill="#2a3048"/>` +
  `<rect x="-12" y="-30" width="18" height="26" rx="7" fill="${coat}"/><circle cx="-3" cy="-38" r="9" fill="#f1c9a5"/>` +
  `<path d="M-12,-40 Q-3,-54 6,-40 Z" fill="${hat}"/><circle cx="-3" cy="-52" r="3.5" fill="#e6eef5"/>` +
  `<path d="M2,-22 L16,-10" stroke="${coat}" stroke-width="5" stroke-linecap="round"/></g>`

// Keyframes that move a sled along the hill from x0 to x1, tilted with the slope.
// It fades in at the top, rests at the bottom, then fades out before the loop.
const rideKeys = (name: string, x0: number, x1: number): string => {
  const steps = 12
  const frames: string[] = []

  for (let i = 0; i <= steps; i += 1) {
    const x = x0 + ((x1 - x0) * (i / steps) ** 1.6)
    const pct = r1(4 + (i / steps) * 56)

    frames.push(`${pct}%{transform:translate(${r1(x - x0)}px,${r1(hill(x) - hill(x0))}px) rotate(${tilt(x)}deg);opacity:1}`)
  }

  const end = `transform:translate(${r1(x1 - x0)}px,${r1(hill(x1) - hill(x0))}px) rotate(0deg)`

  return `@keyframes ${name}{0%{transform:rotate(${tilt(x0)}deg);opacity:0}${frames.join('')}88%{${end};opacity:1}96%,100%{${end};opacity:0}}`
}

// A sled track from the top of the run to just past the foot, `down` px under the snow line.
const track = (down: number): string =>
  Array.from({ length: 39 }, (_, i) => `${i === 0 ? 'M' : 'L'}${300 + i * 20},${r1(hill(300 + i * 20) + down)}`).join(' ')

// The snowball's flight: a smooth arc in 10 even steps, from one child to the other.
const ballKeys = (): string =>
  Array.from({ length: 11 }, (_, i) => {
    const t = i / 10

    return `${i * 10}%{transform:translate(${r1(204 * t)}px,${r1(-240 * t * (1 - t) + 4 * t)}px)}`
  }).join('')

// The resting places when motion is off: one sledder half way down, one at the foot.
const RIDE_A = { x0: 300, x1: 1000, rest: 640 }
const RIDE_B = { x0: 300, x1: 980, rest: 980 }

export const backdrop: Backdrop = input => {
  const out = kidsOut(input.local)
  const flakes = 40 + Math.round(input.fill * 0.8)
  // Snow piles up on the snowman's hat as the context fills.
  const cap = r1(2 + input.fill / 12)
  const restA = `translate(${RIDE_A.rest},${r1(hill(RIDE_A.rest))}) rotate(${tilt(RIDE_A.rest)})`
  const restB = `translate(${RIDE_B.rest},${r1(hill(RIDE_B.rest))})`

  const kids = out
    ? // Two sledders on the run, each animated from the top; at rest they sit where restA/restB put them.
      `<g class="ra" transform="translate(${RIDE_A.x0},${r1(hill(RIDE_A.x0))})"><g class="rideA">${rider('#d7263d', '#2e8b57')}</g></g>` +
      `<g class="rs" transform="${restA}">${rider('#d7263d', '#2e8b57')}</g>` +
      `<g class="ra" transform="translate(${RIDE_B.x0},${r1(hill(RIDE_B.x0))})"><g class="rideB">${rider('#3d7fd7', '#e3b23c')}</g></g>` +
      `<g class="rs" transform="${restB}">${rider('#3d7fd7', '#e3b23c')}</g>` +
      // A child pulls a sled back up the hill, on a path below the run (nearer the viewer).
      `<g transform="translate(880,${r1(hill(880) + 28)})"><g class="walk">` +
      `<g transform="rotate(${tilt(880)})"><g transform="translate(46,0)">${SLED}</g>` +
      `<path d="M8,-30 L20,-6" stroke="#7a4a2a" stroke-width="2"/></g><g class="bob">${child('#c45ab3', '#9fd8ef')}</g></g></g>` +
      // Snowball fight by the snowman.
      `<g transform="translate(1100,${GROUND_Y + 30})">${child('#e3b23c', '#d7263d')}<path d="M8,-36 L18,-50" stroke="#e3b23c" stroke-width="5" stroke-linecap="round"/></g>` +
      `<g transform="translate(1340,${GROUND_Y + 34}) scale(-1,1)">${child('#2e8b57', '#d7263d')}<path d="M8,-36 L18,-50" stroke="#2e8b57" stroke-width="5" stroke-linecap="round"/></g>` +
      `<g transform="translate(1118,${GROUND_Y - 16})"><circle class="ball" r="6" fill="#f4f8fb"/></g>`
    : // Night: one sled leans on the snowman, one lies in the snow; the hill is empty.
      `<g transform="translate(1418,${GROUND_Y + 20}) rotate(-62)">${SLED}</g><g transform="translate(1370,${GROUND_Y + 50}) rotate(3)">${SLED}</g>`

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1600 900" preserveAspectRatio="xMidYMid slice">
<defs><linearGradient id="sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#0d1226"/><stop offset=".6" stop-color="#20283f"/><stop offset="1" stop-color="#303a58"/></linearGradient>
<linearGradient id="snow" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#e6eef5"/><stop offset="1" stop-color="#c3d0de"/></linearGradient>
<linearGradient id="trk" gradientUnits="userSpaceOnUse" x1="300" y1="0" x2="1060" y2="0"><stop offset=".9" stop-color="#aab4c0"/><stop offset="1" stop-color="#aab4c0" stop-opacity="0"/></linearGradient>
<radialGradient id="glow"><stop offset="0" stop-color="#ffd36b" stop-opacity=".45"/><stop offset="1" stop-color="#ffd36b" stop-opacity="0"/></radialGradient></defs>
<style>
.tw{animation:tw 7s ease-in-out infinite alternate}@keyframes tw{to{opacity:.3}}
.fall{animation:fall 40s linear infinite}@keyframes fall{to{transform:translateY(900px)}}
.rs{display:none}
.rideA{animation:rideA 16s linear -4s infinite}.rideB{animation:rideB 16s linear -12s infinite}
${rideKeys('rideA', RIDE_A.x0, RIDE_A.x1)}
${rideKeys('rideB', RIDE_B.x0, RIDE_B.x1)}
.walk{animation:walk 60s linear -24s infinite}@keyframes walk{0%{transform:translate(0,0);opacity:0}6%{opacity:1}90%{opacity:1}100%{transform:translate(-420px,${r1(hill(460) - hill(880))}px);opacity:0}}
.bob{animation:bob 4s ease-in-out infinite}@keyframes bob{50%{transform:translateY(-2px)}}
.ball{animation:ball 5s linear infinite alternate}@keyframes ball{${ballKeys()}}
.lamp{animation:lamp 9s ease-in-out infinite alternate}@keyframes lamp{to{opacity:.75}}
@media (prefers-reduced-motion: reduce){.tw,.fall,.ball,.walk,.bob,.lamp,.rideA,.rideB{animation:none}.ra{display:none}.rs{display:inline}}
</style>
<rect width="1600" height="900" fill="url(#sky)"/>
<g fill="#fff4c2">${stars()}</g>
<mask id="moon"><rect width="1600" height="900" fill="#fff"/><circle cx="1440" cy="128" r="44" fill="#000"/></mask>
<circle cx="1420" cy="140" r="46" fill="#fff4c2" opacity=".9" mask="url(#moon)"/>
<path d="${range(640, 70, 0.004, 0.011)}" fill="#2a3350"/>
<path d="${range(700, 50, 0.006, 0.017)}" fill="#323c5b"/>
<path d="${hillPath()}" fill="url(#snow)"/>
<g fill="none" stroke="url(#trk)" stroke-width="2"><path d="${track(8)}" opacity=".7"/><path d="${track(20)}" opacity=".5"/></g>
${pines()}
<g transform="translate(330,${r1(hill(330))})"><rect x="-3" y="-120" width="6" height="120" fill="#5a6478"/>${out ? '<circle class="lamp" cy="-110" r="70" fill="url(#glow)"/>' : ''}<circle cy="-124" r="8" fill="${out ? '#ffd36b' : '#8d96a6'}"/></g>
<g transform="translate(1470,${GROUND_Y + 40})"><ellipse rx="44" ry="10" fill="#c3d0de"/><circle cy="-36" r="38" fill="#f4f8fb"/><circle cy="-94" r="28" fill="#f4f8fb"/><circle cy="-136" r="20" fill="#f4f8fb"/>
<circle cx="-7" cy="-140" r="3" fill="#1b2138"/><circle cx="7" cy="-140" r="3" fill="#1b2138"/><path d="M0,-134 L20,-130 L0,-129 Z" fill="#ff8c1a"/>
<rect x="-16" y="-170" width="32" height="18" fill="#1b2138"/><rect x="-24" y="-156" width="48" height="5" fill="#1b2138"/><rect x="-16" y="${r1(-170 - cap)}" width="32" height="${cap}" rx="2" fill="#f4f8fb"/>
<path d="M-24,-112 Q0,-100 24,-112 L20,-104 Q0,-94 -20,-104 Z" fill="#d7263d"/><path d="M-26,-90 L-50,-112 M26,-90 L50,-110" stroke="#4a2c14" stroke-width="4" stroke-linecap="round"/></g>
${kids}
<g fill="#ffffff" opacity=".75"><g class="fall">${snow(flakes)}</g></g>
</svg>`
}

// What the desktop backdrop shows, for screen readers.
export const alt =
  'Sledding: a snowy hill at night under the moon, children riding sleds down, one pulling a sled back up, and two throwing snowballs by a snowman'
