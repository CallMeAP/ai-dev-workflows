import { hash } from '../cells'
import type { Backdrop } from '../types'
import { isNight, LEAVES, SCARF } from './band'

// Windy autumn day on the desktop: a park under racing grey clouds. Trees at
// both edges bend in the wind and shed leaves, leaves fly across the lower
// sky, a walker on the path leans into the wind with his scarf blowing, and
// a kid jumps into a leaf pile. CSS motion only; the middle stays calm.

const r1 = (n: number): number => Math.round(n * 10) / 10

export const alt =
  'A windy autumn park: leaves fly across the sky, trees bend in the wind, a walker leans into the wind with a red scarf blowing, and kids jump into leaf piles.'

// One tree: trunk, branches and a crown of round leaf clumps. `sway` names
// its animation; leaves gone grows with `bare` (0 to 1).
const tree = (x: number, base: number, size: number, seed: number, bare: number, sway: string): string => {
  let crown = ''

  for (let i = 0; i < 16; i += 1) {
    const h = hash(seed * 31 + i)

    if ((h >>> 20) % 100 < bare * 70) {
      continue
    }
    const a = (i / 16) * Math.PI * 2
    const d = (0.25 + ((h >>> 4) % 50) / 100) * size
    const cx = r1(x + Math.cos(a) * d * 1.1)
    const cy = r1(base - size * 2.1 + Math.sin(a) * d * 0.8)

    crown += `<circle cx="${cx}" cy="${cy}" r="${r1(size * (0.32 + (h % 20) / 100))}" fill="${LEAVES[h % LEAVES.length]}"/>`
  }

  const trunk = `<path d="M${r1(x - size * 0.12)} ${base}L${r1(x - size * 0.05)} ${r1(base - size * 1.7)}L${r1(x + size * 0.05)} ${r1(base - size * 1.7)}L${r1(x + size * 0.12)} ${base}Z" fill="#3a2212"/>`
  const branches = `<path d="M${x} ${r1(base - size * 1.2)}l${r1(-size * 0.5)} ${r1(-size * 0.6)}M${x} ${r1(base - size * 1.4)}l${r1(size * 0.55)} ${r1(-size * 0.55)}" stroke="#3a2212" stroke-width="${r1(size * 0.07)}" fill="none"/>`

  return `<g class="${sway}" style="transform-origin:${x}px ${base}px">${trunk}${branches}${crown}</g>`
}

// A leaf flying on the wind: it drifts right, bobs and spins. Under reduced
// motion it rests where its own `--x` puts it.
const flyer = (i: number): string => {
  const h = hash(i * 13 + 77)
  // Mostly low (y 540-770); one in six high up, spread over y 30-300.
  const y = h % 6 === 0 ? 30 + (h >>> 8) % 270 : 540 + (h >>> 8) % 230
  // Each leaf bobs at its own pace, so the high ones do not line up.
  const bob = 3 + (h >>> 26) % 5
  const dur = 14 + (h >>> 3) % 12
  const delay = -((h >>> 11) % (dur * 10)) / 10
  const rest = 60 + (h >>> 16) % 1480
  const scale = r1(0.9 + ((h >>> 22) % 10) / 10)
  const color = LEAVES[(h >>> 5) % LEAVES.length]

  return `<g transform="translate(0 ${y})"><g class="fly" style="--x:${rest}px;animation-duration:${dur}s;animation-delay:${delay}s"><g class="${h % 2 === 0 ? 'bob' : 'bob2'}" style="animation-duration:${bob}s;animation-delay:${r1(delay / 3)}s"><use href="#lf" class="spin" fill="${color}" transform="scale(${scale})" style="animation-duration:${4 + (h % 4)}s"/></g></g></g>`
}

export const backdrop: Backdrop = ({ fill, local }) => {
  const night = isNight(local)
  const bare = fill / 100
  const top = night ? '#141a30' : '#46587e'
  const low = night ? '#2a3350' : '#6f7d9c'
  const cloud = night ? '#323b58' : '#76809a'
  const lawn = night ? '#1f2a26' : '#3a4a33'
  const hill = night ? '#1c2438' : '#3c4864'

  // Fallen leaves on the lawn: more as the context fills.
  const fallen = Array.from({ length: 90 + Math.round(fill * 1.6) }, (_, i) => {
    const h = hash(i * 7 + 300)
    const x = h % 1600
    const y = 760 + ((h >>> 11) % 140)

    return `<use href="#lf" fill="${LEAVES[(h >>> 4) % LEAVES.length]}" transform="translate(${x} ${y}) rotate(${(h >>> 20) % 360}) scale(.8)" opacity=".85"/>`
  }).join('')

  // Leaf piles; the right one has a kid jumping into it.
  const pile = (x: number, w: number, seed: number): string =>
    `<ellipse cx="${x}" cy="842" rx="${w}" ry="${r1(w * 0.42)}" fill="#9a4a24"/>` +
    Array.from({ length: 28 }, (_, i) => {
      const h = hash(seed * 97 + i)
      const a = ((h % 180) / 180) * Math.PI
      const d = ((h >>> 8) % 100) / 100

      return `<use href="#lf" fill="${LEAVES[(h >>> 4) % LEAVES.length]}" transform="translate(${r1(x + Math.cos(a) * w * d)} ${r1(842 - Math.sin(a) * w * 0.4 * d)}) rotate(${(h >>> 16) % 360}) scale(1.2)"/>`
    }).join('')

  // Leaves in front of the right pile's middle: the kid lands in them.
  const front = Array.from({ length: 16 }, (_, i) => {
    const h = hash(i * 53 + 900)

    return `<use href="#lf" fill="${LEAVES[(h >>> 4) % LEAVES.length]}" transform="translate(${1240 - 62 + (h % 124)} ${818 + (h >>> 8) % 26}) rotate(${(h >>> 16) % 360}) scale(1.3)"/>`
  }).join('')

  // Leaves the left kid throws up: they fly up, then drift off with the wind.
  const toss = [-46, -18, 22, 54]
    .map((tx, i) => `<g class="toss" style="--tx:${tx}px;animation-delay:-${i * 1.9 + 2.5}s"><use href="#lf" fill="${LEAVES[(i + 1) % LEAVES.length]}" transform="rotate(${i * 70})"/></g>`)
    .join('')

  const clouds = [
    [180, 110, 260],
    [620, 70, 200],
    [1080, 120, 300],
    [1450, 80, 220],
  ]
    .map(([x, y, w], i) =>
      `<g class="cl" style="animation-duration:${50 + i * 9}s;animation-delay:-${i * 11}s"><ellipse cx="${x}" cy="${y}" rx="${w}" ry="${r1((w as number) * 0.18)}"/><ellipse cx="${(x as number) + 60}" cy="${(y as number) - 22}" rx="${r1((w as number) * 0.5)}" ry="${r1((w as number) * 0.16)}"/></g>`,
    )
    .join('')

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1600 900" preserveAspectRatio="xMidYMid slice">
<defs>
<linearGradient id="sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${top}"/><stop offset="1" stop-color="${low}"/></linearGradient>
<path id="lf" d="M0-10C8-5 7 5 0 10C-7 5-8-5 0-10ZM0-8V12" stroke="#5a3016" stroke-width=".7"/>
<linearGradient id="nf" gradientUnits="userSpaceOnUse" x1="0" y1="330" x2="0" y2="560"><stop offset="0" stop-color="#0b1020" stop-opacity="0"/><stop offset="1" stop-color="#0b1020" stop-opacity=".35"/></linearGradient>
<radialGradient id="glow"><stop offset="0" stop-color="#ffd36b" stop-opacity=".55"/><stop offset="1" stop-color="#ffd36b" stop-opacity="0"/></radialGradient>
</defs>
<style>
.cl{animation:cl 60s ease-in-out infinite alternate}
@keyframes cl{from{transform:translateX(-90px)}to{transform:translateX(90px)}}
.swa,.swb{animation:sw 7s ease-in-out infinite alternate}
.swb{animation-duration:9s}
@keyframes sw{from{transform:rotate(-1deg)}to{transform:rotate(2.5deg)}}
.fly{animation:fly 18s linear infinite}
@keyframes fly{from{transform:translateX(-80px)}to{transform:translateX(1680px)}}
.bob{animation:bob 5s ease-in-out infinite alternate}
@keyframes bob{from{transform:translateY(-26px)}to{transform:translateY(30px)}}
.bob2{animation:bob2 5s ease-in-out infinite alternate}
@keyframes bob2{from{transform:translateY(18px)}to{transform:translateY(-44px)}}
.toss{animation:toss 8s ease-out infinite}
@keyframes toss{0%{transform:translate(0,0);opacity:0}8%{opacity:1}45%{transform:translate(var(--tx),-110px)}85%{transform:translate(calc(var(--tx) * 1.8 + 60px),-50px);opacity:1}100%{opacity:0}}
.spin{transform-box:fill-box;transform-origin:center;animation:spin 5s linear infinite}
@keyframes spin{to{rotate:360deg}}
.scarf{transform-box:fill-box;transform-origin:0 50%;animation:scarf 4s ease-in-out infinite alternate}
@keyframes scarf{from{transform:skewY(-8deg) scaleX(.94)}to{transform:skewY(7deg) scaleX(1.04)}}
.jump{animation:jump 6s ease-in-out infinite}
@keyframes jump{0%,100%{transform:translateY(0)}45%{transform:translateY(-70px)}60%{transform:translateY(-62px)}}
@media (prefers-reduced-motion: reduce){.cl,.swa,.swb,.bob,.bob2,.spin,.scarf,.jump{animation:none}.toss{animation:none;opacity:0}.fly{animation:none;transform:translateX(var(--x))}}
</style>
<rect width="1600" height="900" fill="url(#sky)"/>
${night ? '<circle cx="1240" cy="235" r="34" fill="#f3ecd0" opacity=".85"/>' : ''}
<g fill="${cloud}" opacity=".75">${clouds}</g>
<path d="M0 700C220 640 420 660 620 690S1000 650 1200 670S1480 640 1600 660V900H0Z" fill="${hill}"/>
<path d="M0 760C300 740 600 755 900 748S1400 735 1600 750V900H0Z" fill="${lawn}"/>
<path d="M560 900C640 840 760 800 980 772L1060 772C860 806 760 850 720 900Z" fill="${night ? '#3a3530' : '#7a6a56'}" opacity=".8"/>
${tree(120, 780, 120, 1, bare, 'swa')}
${tree(420, 770, 90, 2, bare, 'swb')}
${tree(1300, 772, 95, 3, bare, 'swb')}
${tree(1500, 785, 125, 4, bare, 'swa')}
<g>${fallen}</g>
<g transform="translate(1030 790)"><rect x="-3" y="-150" width="6" height="150" fill="#2a2f3a"/><circle cy="-158" r="12" fill="${night ? '#ffd36b' : '#c9cfd9'}"/><rect x="24" y="-40" width="90" height="8" rx="3" fill="#7a4a2a"/><rect x="24" y="-62" width="90" height="7" rx="3" fill="#7a4a2a"/><path d="M30-32v32M108-32v32" stroke="#3a2212" stroke-width="5"/></g>
<g transform="translate(860 800)">
<path class="scarf" d="M4-104C30-110 48-96 70-104C84-108 94-100 104-106L104-96C92-90 82-98 68-92C48-86 30-98 4-94Z" fill="${SCARF}"/>
<circle cy="-120" r="14" fill="#e8c4a0"/><path d="M-14-128C-12-144 12-144 14-128Z" fill="#2f4f6f"/>
<path d="M-16-100L16-100L22-40L-22-40Z" fill="#4a3a5a" transform="rotate(-8 0 -40)"/>
<path d="M-8-40L-20 0M8-40L10 0" stroke="#2a2430" stroke-width="9" stroke-linecap="round"/>
</g>
${pile(300, 90, 5)}
${pile(1240, 110, 6)}
<g transform="translate(1240 830)"><g class="jump"><circle cy="-62" r="13" fill="#e8c4a0"/><path d="M-13-66C-12-80 12-80 13-66Z" fill="#e3b23c"/><path d="M-14-48L14-48L18-14L-18-14Z" fill="#2e8b57"/><path d="M-14-46L-38-72M14-46L38-72" stroke="#2e8b57" stroke-width="8" stroke-linecap="round"/><path d="M-8-14L-16 6M8-14L16 6" stroke="#3d4a6a" stroke-width="8" stroke-linecap="round"/></g></g>
<g transform="translate(330 770)">${toss}</g>
<g transform="translate(330 812)"><circle cy="-28" r="12" fill="#e8c4a0"/><path d="M-12-32C-11-44 11-44 12-32Z" fill="#d7263d"/><path d="M-14-16L-30-44M14-16L30-44" stroke="#c4532d" stroke-width="7" stroke-linecap="round"/><rect x="-14" y="-18" width="28" height="22" rx="6" fill="#c4532d"/></g>
${front}
<g>${Array.from({ length: 34 }, (_, i) => flyer(i)).join('')}</g>
${night ? '<rect y="330" width="1600" height="570" fill="url(#nf)"/><g transform="translate(1030 632)"><circle r="12" fill="#ffd36b"/><circle r="70" fill="url(#glow)"/></g>' : ''}
</svg>`
}
