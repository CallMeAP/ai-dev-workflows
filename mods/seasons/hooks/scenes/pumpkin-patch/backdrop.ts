import { hash } from '../cells'
import type { Backdrop } from '../types'
import { lit } from './band'

// Halloween on the desktop: a pumpkin patch at dusk under a harvest moon.
// Carved pumpkins glow, a scarecrow stands on the left, crows fly past
// and mist drifts low over the field.

const r1 = (n: number): number => Math.round(n * 10) / 10

// The field's top edge: a gentle wave around y 680.
const edge = (x: number): number => 680 - 22 * Math.sin(x * 0.004 + 0.6) - 10 * Math.sin(x * 0.011)

const fieldPath = (): string => {
  const points: string[] = []

  for (let x = 0; x <= 1600; x += 40) {
    points.push(`${x},${r1(edge(x))}`)
  }

  return `M${points.join(' L')} L1600,900 L0,900 Z`
}

// A dark tree line on the horizon, with round crowns.
const trees = (): string => {
  const parts: string[] = []

  for (let x = -20; x < 1640; x += 34) {
    const h = hash(x + 400)
    const y = edge(x) - 18 - (h % 40)

    parts.push(`<circle cx="${x}" cy="${r1(y)}" r="${26 + (h >>> 8) % 14}"/>`)
  }

  return parts.join('')
}

const stars = (): string =>
  Array.from({ length: 60 }, (_, i) => {
    const h = hash(i * 11 + 5)

    return `<circle cx="${h % 1600}" cy="${(h >>> 11) % 380}" r="${1 + ((h >>> 21) % 3) * 0.4}"${i % 4 === 0 ? ' class="tw"' : ''}/>`
  }).join('')

// Furrows: soft curves across the field, closer together far away.
const furrows = (): string =>
  [720, 750, 790, 840, 895]
    .map(y => `<path d="M-20,${y} Q400,${y - 18} 800,${y} T1620,${y}"/>`)
    .join('')

// A carved pumpkin, its origin at the bottom middle. Lit, its face glows and
// a soft light flickers on the soil behind it.
const pumpkin = (x: number, y: number, s: number, i: number, on: boolean): string => {
  const face = on ? '#ffd36b' : '#3a1e0e'
  const glow = on ? `<ellipse class="fl${i % 3}" cy="-10" rx="70" ry="38" fill="url(#lantern)"/>` : ''

  return (
    `<g transform="translate(${x},${y}) scale(${s})">${glow}` +
    '<ellipse cx="-18" cy="-28" rx="22" ry="28" fill="#c9601a"/><ellipse cx="18" cy="-28" rx="22" ry="28" fill="#c9601a"/>' +
    '<ellipse cy="-29" rx="24" ry="30" fill="#e0761c"/>' +
    '<path d="M-2,-56 Q0,-70 8,-74 L10,-70 Q4,-66 4,-56 Z" fill="#4f7a3a"/>' +
    `<path d="M-20,-38 L-10,-48 L-4,-36 Z M20,-38 L10,-48 L4,-36 Z M-3,-28 L0,-34 L3,-28 Z` +
    ` M-22,-20 L-14,-14 L-8,-20 L-2,-12 L4,-20 L10,-12 L16,-20 L22,-20 Q10,-2 -22,-20 Z" fill="${face}"/></g>`
  )
}

// Where the pumpkins sit: x, y, scale. Most near the edges and the bottom,
// so the middle of the screen stays calm under the chat. Small (far) ones
// are drawn behind the mist.
const PUMPKINS: [number, number, number][] = [
  [90, 760, 1.1], [215, 742, 0.8], [470, 812, 1.3], [150, 868, 1.6], [620, 760, 0.7],
  [760, 860, 1.4], [980, 770, 0.75], [1080, 840, 1.2], [1250, 750, 0.85], [1390, 820, 1.35],
  [1530, 760, 0.95], [1560, 885, 1.6], [880, 730, 0.55], [1170, 720, 0.6],
]

// The scarecrow on his post, a crow on his arm. Origin at the foot of the post.
const SCARECROW =
  '<rect x="-5" y="-250" width="10" height="250" fill="#5a3a1a"/><rect x="-110" y="-196" width="220" height="9" fill="#5a3a1a"/>' +
  '<path d="M-96,-200 L-40,-210 L40,-210 L96,-200 L96,-176 L40,-180 L34,-96 L-34,-96 L-40,-180 L-96,-176 Z" fill="#a33a3a"/>' +
  '<path d="M-70,-204 L-70,-178 M-20,-210 L-20,-96 M20,-210 L20,-96 M70,-204 L70,-178 M-38,-150 L38,-150 M-36,-120 L36,-120" stroke="#6e2222" stroke-width="4"/>' +
  '<path d="M-96,-200 L-118,-206 M-96,-190 L-122,-188 M-96,-180 L-116,-170 M96,-200 L118,-206 M96,-190 L122,-188 M96,-180 L116,-170 M-26,-96 L-32,-78 M0,-96 L0,-76 M26,-96 L32,-78" stroke="#e3b23c" stroke-width="4" stroke-linecap="round"/>' +
  '<circle cy="-238" r="30" fill="#d9b77a"/>' +
  '<path d="M-12,-244 L-4,-236 M-4,-244 L-12,-236 M4,-244 L12,-236 M12,-244 L4,-236" stroke="#3a2212" stroke-width="3"/>' +
  '<path d="M-14,-224 L-8,-220 L-2,-224 L4,-220 L10,-224 L14,-220" fill="none" stroke="#3a2212" stroke-width="2.5"/>' +
  '<path d="M-60,-256 Q0,-276 60,-256 Q64,-250 54,-252 Q0,-262 -54,-252 Q-64,-250 -60,-256 Z M-30,-262 Q-32,-298 -4,-300 Q26,-302 30,-262 Z" fill="#3a2212"/>' +
  '<path d="M-30,-268 Q0,-274 30,-268 L30,-262 Q0,-268 -30,-262 Z" fill="#a33a3a"/>' +
  // The crow on the left arm.
  '<g transform="translate(-86,-209)"><g class="peck"><path d="M-14,0 Q-16,-18 0,-22 Q12,-26 16,-18 L26,-16 L16,-12 Q14,0 0,0 Z M-14,-4 L-30,4 L-12,2 Z" fill="#0b0b12"/>' +
  '<circle cx="9" cy="-19" r="1.8" fill="#e3b23c"/></g></g>'

// A flying crow, wings drawn as two curves.
// The flock starts off the right edge; a negative delay puts it by the moon
// on the first frame, and reduced motion rests it there too.
const CROW = '<path d="M-26,0 Q-13,-14 0,0 Q13,-14 26,0 Q13,-6 0,4 Q-13,-6 -26,0 Z" fill="#0b0b12"/>'

// Soft mist banks low over the field; thicker as the context fills.
const mist = (fill: number): string => {
  const opacity = r1(0.35 + fill / 160)

  return (
    `<g opacity="${opacity}">` +
    [
      [200, 700, 360, 34, 'm1'], [760, 690, 420, 30, 'm2'], [1320, 705, 380, 36, 'm1'],
      [520, 760, 460, 28, 'm2'], [1100, 770, 420, 30, 'm1'],
    ]
      .map(([x, y, rx, ry, c]) => `<ellipse class="${c}" cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" fill="url(#mist)"/>`)
      .join('') +
    '</g>'
  )
}

export const backdrop: Backdrop = input => {
  const on = lit(input.local)

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1600 900" preserveAspectRatio="xMidYMid slice">
<defs><linearGradient id="sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#0d1226"/><stop offset=".5" stop-color="#20283f"/><stop offset=".72" stop-color="#3a3558"/><stop offset=".8" stop-color="#5a3c4e"/></linearGradient>
<linearGradient id="soil" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#2f2725"/><stop offset="1" stop-color="#1c1715"/></linearGradient>
<radialGradient id="halo"><stop offset=".35" stop-color="#f0a646" stop-opacity=".35"/><stop offset="1" stop-color="#f0a646" stop-opacity="0"/></radialGradient>
<radialGradient id="lantern"><stop offset="0" stop-color="#ffb347" stop-opacity=".55"/><stop offset="1" stop-color="#ff8c1a" stop-opacity="0"/></radialGradient>
<radialGradient id="mist"><stop offset="0" stop-color="#c3c8de" stop-opacity=".5"/><stop offset="1" stop-color="#c3c8de" stop-opacity="0"/></radialGradient></defs>
<style>
.tw{animation:tw 7s ease-in-out infinite alternate}@keyframes tw{to{opacity:.3}}
.fl0{animation:fl 5s ease-in-out infinite alternate}.fl1{animation:fl 6s ease-in-out -2s infinite alternate}.fl2{animation:fl 7s ease-in-out -4s infinite alternate}@keyframes fl{to{opacity:.6}}
.m1{animation:m1 34s ease-in-out infinite alternate}@keyframes m1{to{transform:translateX(70px)}}
.m2{animation:m2 42s ease-in-out infinite alternate}@keyframes m2{to{transform:translateX(-60px)}}
.fly{animation:fly 88s linear -24s infinite}@keyframes fly{from{transform:translateX(0)}to{transform:translateX(-2400px)}}
.flap{animation:flap 4s ease-in-out infinite alternate}@keyframes flap{to{transform:scaleY(.4)}}
.peck{animation:peck 9s ease-in-out infinite}@keyframes peck{0%,80%,100%{transform:rotate(0)}88%{transform:rotate(14deg)}}
@media (prefers-reduced-motion: reduce){.tw,.fl0,.fl1,.fl2,.m1,.m2,.fly,.flap,.peck{animation:none}.fly{transform:translateX(-650px)}}
</style>
<rect width="1600" height="900" fill="url(#sky)"/>
<g fill="#fff4c2">${stars()}</g>
<circle cx="1220" cy="230" r="230" fill="url(#halo)"/>
<circle cx="1220" cy="230" r="96" fill="#f0a646"/>
<g fill="#d98c35" opacity=".45"><circle cx="1190" cy="205" r="18"/><circle cx="1250" cy="260" r="24"/><circle cx="1242" cy="196" r="9"/><circle cx="1186" cy="262" r="11"/></g>
<g fill="#171525">${trees()}</g>
<path d="M1420,${r1(edge(1460) - 60)} L1460,${r1(edge(1460) - 96)} L1500,${r1(edge(1460) - 60)} L1500,${r1(edge(1460) + 4)} L1420,${r1(edge(1460) + 4)} Z" fill="#141220"/>
<rect x="1452" y="${r1(edge(1460) - 50)}" width="14" height="16" fill="${on ? '#ffd36b' : '#2a2638'}" opacity=".85"/>
<path d="${fieldPath()}" fill="url(#soil)"/>
<g fill="none" stroke="#3a2e29" stroke-width="3" opacity=".7">${furrows()}</g>
${PUMPKINS.map(([x, y, s], i) => (s < 0.9 ? pumpkin(x, y, s, i, on) : '')).join('')}
${mist(input.fill)}
<g transform="translate(330,${r1(edge(330) + 60)})">${SCARECROW}</g>
${PUMPKINS.map(([x, y, s], i) => (s >= 0.9 ? pumpkin(x, y, s, i, on) : '')).join('')}
<g class="fly"><g transform="translate(1720,150)"><g class="flap">${CROW}</g></g><g transform="translate(1800,110) scale(.8)"><g class="flap" style="animation-delay:-2s">${CROW}</g></g><g transform="translate(1960,175) scale(.7)"><g class="flap" style="animation-delay:-1s">${CROW}</g></g></g>
</svg>`
}

// What the desktop backdrop shows, for screen readers.
export const alt =
  'Pumpkin patch: carved pumpkins glowing in a dark field at dusk, a scarecrow with a crow on his arm, crows flying past a big orange harvest moon, and mist low over the field'
