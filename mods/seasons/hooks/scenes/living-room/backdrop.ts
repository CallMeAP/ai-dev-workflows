// Scene 2 on the desktop: a cozy living room at night. Window with falling
// snow on the left (snow on the sill grows with the context), fireplace low
// in the middle, the tree on the right, Santa's visit by the time it is drawn.
import { hash } from '../cells'
import type { Backdrop } from '../types'
import { visitAt } from './visit'

const BULBS = ['#d7263d', '#2e8b57', '#e3b23c', '#9fd8ef', '#c45ab3']
const r1 = (n: number): number => Math.round(n * 10) / 10

// Snowflakes inside the window, drawn twice (one pane height apart) so the fall loops.
const flakes = (): string => {
  let out = ''

  for (let i = 0; i < 26; i += 1) {
    const h = hash(i * 7 + 101)
    const x = 100 + (h % 280)
    const y = 150 + ((h >>> 9) % 360)
    const r = 1.5 + ((h >>> 18) % 3) * 0.8

    out += `<circle cx="${x}" cy="${y}" r="${r1(r)}"/><circle cx="${x}" cy="${y - 360}" r="${r1(r)}"/>`
  }

  return out
}

// Stars in the window's sky.
const stars = (): string => {
  let out = ''

  for (let i = 0; i < 14; i += 1) {
    const h = hash(i + 501)

    out += `<circle cx="${100 + (h % 280)}" cy="${160 + ((h >>> 10) % 150)}" r="${r1(0.8 + ((h >>> 20) % 3) * 0.5)}"${i % 3 === 0 ? ' class="tw"' : ''}/>`
  }

  return out
}

// Snow piled on the outside sill: a soft bumpy hill, higher as the context fills.
const pile = (fill: number): string => {
  const depth = (Math.max(0, Math.min(100, fill)) / 100) * 130
  let d = `M96 512 L96 ${r1(512 - depth * 0.7)}`

  for (let x = 96; x <= 384; x += 24) {
    const bump = ((hash(x) % 9) - 4) * (depth / 60)

    d += ` L${x} ${r1(512 - depth - bump)}`
  }

  return depth < 1 ? '' : `<path d="${d} L384 ${r1(512 - depth * 0.8)} L384 512 Z" fill="#e6eef5"/>`
}

// The ceiling garland: a sagging green rope with bulbs that twinkle in turn.
const garland = (): string => {
  let rope = ''
  let bulbs = ''

  for (let s = 0; s < 8; s += 1) {
    const x0 = s * 200

    rope += `M${x0} 18 Q${x0 + 100} 70 ${x0 + 200} 18 `
    for (let k = 1; k <= 3; k += 1) {
      const t = k / 4
      const x = x0 + 200 * t
      const y = 18 + 2 * t * (1 - t) * 52
      const c = BULBS[(s * 3 + k) % BULBS.length]

      bulbs += `<circle cx="${r1(x)}" cy="${r1(y + 7)}" r="6" fill="${c}" class="b${(s + k) % 3}"/>`
    }
  }

  return `<path d="${rope}" fill="none" stroke="#1f5c3a" stroke-width="9" stroke-linecap="round"/><path d="${rope}" fill="none" stroke="#2e8b57" stroke-width="3" stroke-dasharray="4 7"/>${bulbs}`
}

// The tree: three layers of green, gold tinsel, bulbs, and the star.
const tree = (): string => {
  const layers = [
    [1340, 250, 1240, 470, 1440, 470],
    [1340, 360, 1205, 640, 1475, 640],
    [1340, 500, 1170, 820, 1510, 820],
  ]
  let out = '<rect x="1322" y="815" width="36" height="55" fill="#3a2212"/>'

  layers.forEach(([tx, ty, lx, ly, rx, ry]) => {
    out += `<path d="M${tx} ${ty} L${lx} ${ly} Q${tx} ${(ly as number) + 22} ${rx} ${ry} Z" fill="#2e8b57"/>`
    out += `<path d="M${tx} ${(ty as number) + 30} L${(lx as number) + 40} ${ly} Q${tx} ${(ly as number) + 14} ${rx} ${ry} Z" fill="#246f46"/>`
  })
  out += '<path d="M1270 450 Q1340 480 1415 440 M1235 620 Q1340 660 1450 610 M1200 800 Q1340 840 1485 790" fill="none" stroke="#e3b23c" stroke-width="3" opacity=".7"/>'
  for (let i = 0; i < 28; i += 1) {
    const h = hash(i * 13 + 777)
    const y = 300 + (h % 500)
    const half = ((y - 260) / 560) * 160
    const x = 1340 + (((h >>> 10) % 1000) / 1000 - 0.5) * 2 * half * 0.85

    out += `<circle cx="${r1(x)}" cy="${y}" r="${7 + ((h >>> 20) % 3)}" fill="${BULBS[i % BULBS.length]}" class="b${i % 3}"/>`
  }
  out += '<circle cx="1340" cy="238" r="46" fill="url(#glow)" class="star"/>'
  out += '<path d="M1340 206 L1349 228 L1373 229 L1354 244 L1361 268 L1340 254 L1319 268 L1326 244 L1307 229 L1331 228 Z" fill="#e3b23c"/>'

  return out
}

// A wrapped present with a ribbon and a bow.
const present = (x: number, w: number, h: number, box: string, ribbon: string): string =>
  `<rect x="${x}" y="${870 - h}" width="${w}" height="${h}" rx="3" fill="${box}"/>` +
  `<rect x="${x + w / 2 - 4}" y="${870 - h}" width="8" height="${h}" fill="${ribbon}"/>` +
  `<rect x="${x}" y="${870 - h * 0.6}" width="${w}" height="7" fill="${ribbon}"/>` +
  `<path d="M${x + w / 2} ${870 - h} q-16 -16 -20 0 z M${x + w / 2} ${870 - h} q16 -16 20 0 z" fill="${ribbon}"/>`

// Santa, about 130 px tall, standing at x (feet at the floor).
const santa = (x: number): string =>
  `<g transform="translate(${x} 740)">` +
  '<ellipse cx="0" cy="128" rx="40" ry="6" fill="#000" opacity=".25"/>' +
  '<rect x="-24" y="104" width="20" height="24" rx="5" fill="#1b1b22"/><rect x="4" y="104" width="20" height="24" rx="5" fill="#1b1b22"/>' +
  '<path d="M-34 108 Q-40 56 -14 40 L14 40 Q40 56 34 108 Z" fill="#c62f3a"/>' +
  '<rect x="-36" y="78" width="72" height="10" fill="#1b1b22"/><rect x="-7" y="77" width="14" height="12" fill="#e3b23c"/>' +
  '<path d="M-32 100 L32 100" stroke="#f6f4ee" stroke-width="8"/>' +
  '<circle cx="0" cy="26" r="17" fill="#f2c9a8"/>' +
  '<path d="M-18 28 Q0 66 18 28 Q0 38 -18 28 Z" fill="#f6f4ee"/>' +
  '<path d="M-18 16 Q0 -18 22 2 L30 20 Z" fill="#c62f3a"/><circle cx="31" cy="20" r="6" fill="#f6f4ee"/>' +
  '<rect x="-20" y="12" width="40" height="8" rx="4" fill="#f6f4ee"/>' +
  '</g>'

export const backdrop: Backdrop = ({ fill, local }) => {
  const visit = visitAt(local)
  // The plate stands on the floor left of the fireplace, as in the terminal band.
  const plate = 250
  const snackAt = 400
  const pathEnd = 1130
  const santaX =
    visit.stage === 'arrive' ? 650 : visit.stage === 'snack' ? snackAt : visit.stage === 'walk' ? r1(snackAt + visit.progress * (pathEnd - snackAt)) : visit.stage === 'gifts' ? pathEnd : -1
  const printsTo = visit.stage === 'after' || visit.stage === 'gifts' ? pathEnd : visit.stage === 'walk' ? santaX - 40 : 0

  // Sooty boot prints from the hearth, left and right.
  let prints = ''
  for (let x = 880, i = 0; x < printsTo; x += 34, i += 1) {
    prints += `<ellipse cx="${x}" cy="${i % 2 === 0 ? 878 : 890}" rx="11" ry="4.5" fill="#1c1714" opacity=".7"/>`
  }

  // Milk and cookies; the glass drains and the cookies go.
  let snack = ''
  if (visit.plate) {
    snack += `<ellipse cx="${plate + 50}" cy="872" rx="58" ry="11" fill="#e8e1d0"/><ellipse cx="${plate + 50}" cy="870" rx="44" ry="7" fill="#d6cdb8"/>`
    for (let i = 0; i < 3; i += 1) {
      const cx = plate + 24 + i * 26

      snack +=
        i < visit.cookies
          ? `<circle cx="${cx}" cy="866" r="12" fill="#c8894a"/><circle cx="${cx - 4}" cy="863" r="2" fill="#4a2a14"/><circle cx="${cx + 4}" cy="869" r="2" fill="#4a2a14"/>`
          : `<circle cx="${cx}" cy="868" r="2" fill="#a8743c"/><circle cx="${cx + 6}" cy="866" r="1.5" fill="#a8743c"/>`
    }
    const milk = (visit.milk / 3) * 46

    snack += `<rect x="${plate - 36}" y="822" width="28" height="50" rx="4" fill="#c7d0d8" opacity=".35"/>`
    if (milk > 0) {
      snack += `<rect x="${plate - 34}" y="${r1(870 - milk)}" width="24" height="${r1(milk)}" rx="2" fill="#f6f4ee"/>`
    }
  }

  // Presents under the tree after he has been.
  const looks: [number, number, number, string, string][] = [
    [1210, 70, 52, '#d7263d', '#e3b23c'],
    [1380, 80, 44, '#2e6fa8', '#e6eef5'],
    [1290, 56, 36, '#c45ab3', '#e3b23c'],
    [1460, 58, 60, '#e3b23c', '#d7263d'],
  ]
  const gifts = looks.slice(0, visit.gifts).map(([x, w, h, box, ribbon]) => present(x, w, h, box, ribbon)).join('')

  // Flames: three tongues that rise and fall slowly; under reduced motion they stand still.
  const flames = visit.embers
    ? '<rect x="560" y="820" width="200" height="22" rx="10" fill="#7a2412"/><rect x="580" y="826" width="160" height="10" rx="5" fill="#d7461f" class="ember"/>'
    : '<path d="M600 840 Q590 760 640 700 Q630 770 670 790 Q660 730 700 680 Q720 760 740 780 Q760 740 750 700 Q790 770 720 840 Z" fill="#ff5a1f" class="f1"/>' +
      '<path d="M615 840 Q615 785 650 750 Q655 795 680 805 Q690 760 705 735 Q725 790 735 840 Z" fill="#ff8c1a" class="f2"/>' +
      '<path d="M640 840 Q645 805 665 790 Q672 815 690 812 Q700 795 705 780 Q720 820 705 840 Z" fill="#ffd36b" class="f3"/>'

  // Stockings on the mantel: red with a white cuff.
  const stockings = [520, 625, 735]
    .map(
      (x, i) =>
        `<path d="M${x} 520 L${x + 34} 520 L${x + 34} 590 Q${x + 34} 612 ${x + 10} 612 L${x - 12} 612 Q${x - 22} 600 ${x - 8} 590 L${x} 584 Z" fill="${['#d7263d', '#2e8b57', '#c45ab3'][i]}"/>` +
        `<rect x="${x - 3}" y="514" width="40" height="18" rx="4" fill="#f6f4ee"/>`,
    )
    .join('')

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1600 900" preserveAspectRatio="xMidYMid slice">
<defs>
<linearGradient id="wall" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#221510"/><stop offset="1" stop-color="#3b2519"/></linearGradient>
<pattern id="stripe" width="48" height="900" patternUnits="userSpaceOnUse"><rect width="24" height="900" fill="#ffd36b" opacity=".025"/></pattern>
<linearGradient id="night" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#1b2138"/><stop offset="1" stop-color="#303a58"/></linearGradient>
<radialGradient id="glow"><stop offset="0" stop-color="#fff4c2" stop-opacity=".55"/><stop offset="1" stop-color="#fff4c2" stop-opacity="0"/></radialGradient>
<radialGradient id="warm" cx=".5" cy="1" r=".9"><stop offset="0" stop-color="#ff8c1a" stop-opacity=".32"/><stop offset="1" stop-color="#ff8c1a" stop-opacity="0"/></radialGradient>
<clipPath id="pane"><rect x="96" y="150" width="288" height="362"/></clipPath>
</defs>
<style>
.tw{animation:tw 7s ease-in-out infinite alternate}@keyframes tw{to{opacity:.25}}
.snow{animation:fall 24s linear infinite}@keyframes fall{from{transform:translateY(0)}to{transform:translateY(360px)}}
.b0,.b1,.b2{animation:bulb 6s ease-in-out infinite alternate}.b1{animation-delay:-2s}.b2{animation-delay:-4s}@keyframes bulb{to{opacity:.45}}
.star{animation:tw 8s ease-in-out infinite alternate}
.f1,.f2,.f3{transform-box:fill-box;transform-origin:50% 100%;animation:flick 4s ease-in-out infinite alternate}.f2{animation-duration:5s}.f3{animation-duration:6.5s}
@keyframes flick{50%{transform:scaleY(.88) skewX(2deg)}to{transform:scaleY(1.06) skewX(-2deg)}}
.ember,.hearth{animation:tw 6s ease-in-out infinite alternate}
@media (prefers-reduced-motion: reduce){.tw,.snow,.b0,.b1,.b2,.star,.f1,.f2,.f3,.ember,.hearth{animation:none}}
</style>
<rect width="1600" height="900" fill="url(#wall)"/>
<rect width="1600" height="900" fill="url(#stripe)"/>
<rect y="0" width="1600" height="14" fill="#1a100b"/>
${garland()}
<rect x="76" y="130" width="328" height="402" rx="6" fill="#4a2c14"/>
<rect x="96" y="150" width="288" height="362" fill="url(#night)"/>
<g clip-path="url(#pane)"><g fill="#fff4c2">${stars()}</g><g fill="#e6eef5" opacity=".85" class="snow">${flakes()}</g>${pile(fill)}</g>
<path d="M240 150 V512 M96 330 H384" stroke="#4a2c14" stroke-width="10"/>
<rect x="60" y="512" width="360" height="20" rx="4" fill="#6b4423"/>
<rect x="0" y="870" width="1600" height="30" fill="#4a2e1a"/>
<path d="M0 870 H1600" stroke="#2c1a0f" stroke-width="3"/>
<ellipse cx="660" cy="880" rx="300" ry="60" fill="url(#warm)" class="hearth"${visit.embers ? ' opacity=".4"' : ''}/>
<rect x="455" y="540" width="410" height="330" fill="#7a3a2a"/>
<path d="M455 600 H865 M455 660 H865 M455 720 H865 M455 780 H865 M455 840 H865" stroke="#5e2a1e" stroke-width="3"/>
<path d="M560 870 V690 Q660 620 760 690 V870 Z" fill="#140b07"/>
${flames}
<rect x="555" y="838" width="210" height="18" rx="9" fill="#4a2a14"/>
<rect x="430" y="508" width="460" height="34" rx="4" fill="#5a3418"/>
<path d="M436 506 Q500 486 560 504 Q620 486 680 504 Q740 486 800 504 Q850 490 884 506" fill="none" stroke="#2e8b57" stroke-width="10" stroke-linecap="round"/>
<rect x="452" y="462" width="12" height="44" fill="#f6f4ee"/><ellipse cx="458" cy="452" rx="6" ry="11" fill="#ffd36b" class="tw"/>
<rect x="856" y="462" width="12" height="44" fill="#f6f4ee"/><ellipse cx="862" cy="452" rx="6" ry="11" fill="#ffd36b" class="tw"/>
${stockings}
<rect x="435" y="856" width="450" height="16" fill="#5e5650"/>
${prints}${snack}
${tree()}
${gifts}
${santaX >= 0 ? santa(santaX) : ''}
</svg>`
}

// What the desktop backdrop shows, for screen readers.
export const alt =
  'A cozy living room at night: snow falls past the window and piles on the sill, a fire burns under a mantel hung with stockings, and a decorated tree stands on the right. Late at night Santa visits, eats the cookies, drinks the milk and leaves presents and sooty boot prints.'
