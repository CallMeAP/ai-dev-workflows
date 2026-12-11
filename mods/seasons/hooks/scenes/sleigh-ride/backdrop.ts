import { hash } from '../cells'
import type { Backdrop } from '../types'

// The desktop backdrop for scene 5: Santa's sleigh and nine reindeer cross
// the sky above a snowy town, presents fall into the chimneys, an aurora
// glows above. Slow CSS motion only; under reduced motion the sleigh rests
// in the middle of the sky and nothing moves.

// A number from 0 to 1, the same for the same n.
const rnd = (n: number): number => hash(n) / 4294967296
const n1 = (value: number): string => (Math.round(value * 10) / 10).toString()

const ROOFS = ['#a33a3a', '#3d5a80', '#2f5d50', '#7a4a2a']
const WALLS = ['#7a4a2a', '#8a5a34', '#6b3f26', '#5e4a3a']
const SNOW = '#e6eef5'
const WARM = '#ffd36b'

// The team flies at this height; Santa sits this far behind Rudolph.
const TEAM_Y = 170
const SANTA_X = 540
// The team's path, left edge of the team: from off the right edge to off the left.
const FROM_X = 1660
const TO_X = -720
const TRIP = 48
// Where the team rests under reduced motion.
const REST_X = 700

// One reindeer, facing left, legs stretched out in flight.
const DEER = `<g id="deer">
<path d="M12,4 l-11,5 M15,5 l-8,8 M31,4 l11,3 M34,3 l9,7" stroke="#4a3220" stroke-width="2.4" stroke-linecap="round" fill="none"/>
<ellipse cx="23" cy="0" rx="16" ry="7" fill="#6b4a30"/>
<polygon points="7,-3 13,-2 6,-13 1,-12" fill="#6b4a30"/>
<ellipse cx="1" cy="-13" rx="6" ry="3.4" fill="#7a5638"/>
<path d="M4,-16 l-3,-8 m1,4 l-4,-2 M7,-16 l3,-8 m-1,4 l4,-2" stroke="#c9a77a" stroke-width="1.6" stroke-linecap="round" fill="none"/>
<circle cx="38" cy="-3" r="2.4" fill="${SNOW}"/>
<circle cx="9" cy="2" r="1.8" fill="#e3b23c"/>
</g>`

// The sleigh with Santa and his sack, front to the left.
const SLEIGH = `<g id="sleigh">
<path d="M-16,4 Q-22,-2 -14,-6 M-16,4 L84,4 M6,4 L10,-4 M64,4 L60,-4" stroke="#e3b23c" stroke-width="3" stroke-linecap="round" fill="none"/>
<ellipse cx="68" cy="-34" rx="13" ry="15" fill="#8a5a34"/>
<rect x="60" y="-52" width="9" height="9" fill="#2e8b57"/><rect x="69" y="-49" width="8" height="8" fill="#d7263d"/>
<circle cx="40" cy="-30" r="13" fill="#c8202e"/>
<circle cx="35" cy="-46" r="7" fill="#f2c9a5"/>
<ellipse cx="32" cy="-41" rx="7" ry="6" fill="${SNOW}"/>
<polygon points="28,-50 42,-50 48,-62" fill="#c8202e"/><circle cx="48" cy="-62" r="3" fill="${SNOW}"/>
<rect x="27" y="-52" width="16" height="4" rx="2" fill="${SNOW}"/>
<path d="M-12,-30 Q-18,-32 -14,-24 Q-6,-4 12,-4 L82,-4 L86,-26 L20,-26 Q4,-26 -4,-32 Z" fill="#b3242d"/>
<path d="M14,-20 H78" stroke="#e3b23c" stroke-width="2"/>
</g>`

type House = { svg: string; chimney?: { x: number; y: number } }

// One gabled house with snow on the roof. `near` houses get warm windows and a chimney.
const house = (i: number, x: number, base: number, near: boolean, snow: number): House => {
  const w = near ? 90 + rnd(i) * 70 : 60 + rnd(i) * 50
  const h = near ? 60 + rnd(i + 1) * 40 : 40 + rnd(i + 1) * 30
  const rh = near ? 38 + rnd(i + 2) * 24 : 26 + rnd(i + 2) * 16
  const top = base - h
  const mid = x + w / 2
  const roof = near ? (ROOFS[hash(i + 3) % ROOFS.length] as string) : '#3a4566'
  const wall = near ? (WALLS[hash(i + 4) % WALLS.length] as string) : '#2a3350'
  const tri = (dy: number) => `${n1(x - 8)},${n1(top + dy)} ${n1(mid)},${n1(top - rh + dy)} ${n1(x + w + 8)},${n1(top + dy)}`
  let svg = `<rect x="${n1(x)}" y="${n1(top)}" width="${n1(w)}" height="${n1(h)}" fill="${wall}"/>`

  // Windows: warm in the near houses, a few dark; a faint glow in the far ones.
  const panes = Math.max(2, Math.floor(w / 40))
  for (let k = 0; k < panes; k += 1) {
    const wx = x + (w / (panes + 1)) * (k + 1) - 7
    const lit = hash(i * 10 + k) % 5 !== 0
    const color = near ? (lit ? WARM : '#3a2a1f') : '#c9a34a'

    svg += `<rect x="${n1(wx)}" y="${n1(top + 14)}" width="14" height="${near ? 18 : 10}" fill="${color}"${near ? '' : ' opacity=".55"'}/>`
  }
  if (near) {
    svg += `<rect x="${n1(mid - 9)}" y="${n1(base - 30)}" width="18" height="30" fill="#3a2212"/>`
  }

  let chimney: House['chimney']
  if (near) {
    // The chimney stands on the right slope.
    const cx = mid + (w / 2) * (0.3 + rnd(i + 5) * 0.3)
    const slope = top - rh + ((cx - mid) / (w / 2 + 8)) * rh
    const cy = slope - 26

    svg += `<rect x="${n1(cx - 8)}" y="${n1(cy)}" width="16" height="${n1(top - cy)}" fill="#8c3b2e"/>`
    svg += `<rect x="${n1(cx - 10)}" y="${n1(cy - 4)}" width="20" height="6" rx="3" fill="${SNOW}"/>`
    chimney = { x: cx, y: cy }
  }

  // Snow on the roof: the roof is drawn a little lower than a white copy of itself.
  svg += `<polygon points="${tri(0)}" fill="${SNOW}"/><polygon points="${tri(snow)}" fill="${roof}"/>`

  return { svg, chimney }
}

// Puffs of smoke rising from a chimney.
const smoke = (x: number, y: number, i: number): string =>
  [0, 1, 2]
    .map(k => `<circle cx="${n1(x + k * 3)}" cy="${n1(y - 6)}" r="${5 + k}" class="smoke" style="animation-delay:-${n1(k * 3 + rnd(i) * 3)}s"/>`)
    .join('')

export const backdrop: Backdrop = input => {
  const fill = Math.max(0, Math.min(100, input.fill))
  // More context used, deeper snow on the roofs and in the street.
  const roofSnow = 8 + fill * 0.06
  const ground = 872 - fill * 0.3

  let stars = ''
  for (let i = 0; i < 90; i += 1) {
    const x = rnd(i * 3 + 101) * 1600
    const y = rnd(i * 3 + 102) * 560
    const r = 0.8 + rnd(i * 3 + 103) * 1.4

    stars += `<circle cx="${n1(x)}" cy="${n1(y)}" r="${n1(r)}"${i % 4 === 0 ? ` class="tw" style="animation-delay:-${i % 7}s"` : ''}/>`
  }

  // The far row of houses, with a church.
  let far = ''
  for (let x = -30, i = 0; x < 1640; i += 1) {
    const h = house(500 + i, x, 800, false, roofSnow * 0.7)
    far += h.svg
    x += 70 + rnd(600 + i) * 60
  }
  far += `<rect x="1180" y="640" width="34" height="160" fill="#2a3350"/><polygon points="1172,644 1197,560 1222,644" fill="${SNOW}"/><polygon points="1176,650 1197,574 1218,650" fill="#3a4566"/><rect x="1192" y="670" width="10" height="16" fill="#c9a34a" opacity=".6"/>`

  // The near row, with chimneys for the presents.
  let near = ''
  let smokes = ''
  const chimneys: { x: number; y: number }[] = []
  for (let x = -20, i = 0; x < 1640; i += 1) {
    const h = house(i * 13 + 1, x, 870, true, roofSnow)
    near += h.svg
    if (h.chimney) {
      chimneys.push(h.chimney)
      smokes += smoke(h.chimney.x, h.chimney.y, i)
    }
    x += 130 + rnd(700 + i) * 90
  }

  // A present for each chimney, timed to fall just as Santa passes over it.
  let presents = ''
  let keyframes = ''
  chimneys.forEach((c, i) => {
    const pass = (FROM_X - (c.x - SANTA_X - 40)) / (FROM_X - TO_X)
    if (pass <= 0 || pass >= 0.93) {
      return
    }
    const p = (f: number) => `${n1((pass + f) * 100)}%`
    const fall = c.y - (TEAM_Y - 20)
    const color = ['#d7263d', '#2e8b57', '#9fd8ef', '#c45ab3'][i % 4]

    keyframes += `@keyframes p${i}{0%,${p(0)}{transform:translateY(0);opacity:0}${p(0.002)}{opacity:1}${p(0.04)}{transform:translateY(${n1(fall)}px);opacity:1}${p(0.045)},100%{transform:translateY(${n1(fall)}px);opacity:0}}`
    keyframes += `@keyframes g${i}{0%,${p(0.04)}{opacity:0}${p(0.05)}{opacity:.9}${p(0.07)},100%{opacity:0}}`
    presents += `<g class="present" style="animation-name:p${i}"><rect x="${n1(c.x - 7)}" y="${TEAM_Y - 32}" width="14" height="12" fill="${color}"/><path d="M${n1(c.x)},${TEAM_Y - 32}v12M${n1(c.x - 7)},${TEAM_Y - 26}h14" stroke="#e3b23c" stroke-width="2"/></g>`
    presents += `<circle cx="${n1(c.x)}" cy="${n1(c.y - 6)}" r="16" fill="url(#glow)" class="present" style="animation-name:g${i}"/>`
  })

  // Snow falling, in two copies so it loops without a jump.
  const count = 40 + Math.round(fill * 0.6)
  let flakes = ''
  for (let i = 0; i < count; i += 1) {
    flakes += `<circle cx="${n1(rnd(i * 5 + 900) * 1600)}" cy="${n1(rnd(i * 5 + 901) * 900)}" r="${n1(1 + rnd(i * 5 + 902) * 1.8)}"/>`
  }

  let team = `<g class="nose"><circle cx="-4" cy="-12" r="14" fill="#ff3b3b" opacity=".6"/><circle cx="-4" cy="-12" r="4.5" fill="#ff3b3b"/></g>`
  team += `<path d="M9,-2 L${SANTA_X - 70},-10" stroke="#c08a4a" stroke-width="1.4" opacity=".8"/>`
  for (let k = 0; k < 9; k += 1) {
    team += `<use href="#deer" x="${k * 52}" y="${k % 2 === 0 ? 0 : -3}"/>`
  }
  team += `<use href="#sleigh" x="${SANTA_X - 52}" y="12"/>`
  team += `<g fill="#fff4c2">${[0, 1, 2, 3].map(k => `<circle cx="${SANTA_X + 50 + k * 22}" cy="${4 + (k % 2) * 6}" r="${n1(2.2 - k * 0.4)}" opacity="${n1(0.9 - k * 0.2)}"/>`).join('')}</g>`

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1600 900" preserveAspectRatio="xMidYMid slice">
<defs>
<linearGradient id="sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#0d1226"/><stop offset=".65" stop-color="#1e2640"/><stop offset="1" stop-color="#303a58"/></linearGradient>
<linearGradient id="aur" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#8a7be0" stop-opacity="0"/><stop offset=".35" stop-color="#7fe0c0" stop-opacity=".5"/><stop offset=".75" stop-color="#4fd1a0" stop-opacity=".35"/><stop offset="1" stop-color="#4fd1a0" stop-opacity="0"/></linearGradient>
<radialGradient id="moon"><stop offset=".45" stop-color="#fff4c2" stop-opacity=".35"/><stop offset="1" stop-color="#fff4c2" stop-opacity="0"/></radialGradient>
<radialGradient id="glow"><stop offset="0" stop-color="#ffd36b"/><stop offset="1" stop-color="#ffd36b" stop-opacity="0"/></radialGradient>
<filter id="soft" x="-20%" y="-50%" width="140%" height="200%"><feGaussianBlur stdDeviation="14"/></filter>
${DEER}
${SLEIGH}
</defs>
<style>
.tw{animation:tw 7s ease-in-out infinite alternate}@keyframes tw{to{opacity:.3}}
.aur{animation:aur 26s ease-in-out infinite alternate}.aur2{animation-duration:34s;animation-delay:-9s}@keyframes aur{0%{transform:translateX(-40px);opacity:.55}100%{transform:translateX(40px);opacity:.9}}
.team{transform:translateX(${FROM_X}px);animation:fly ${TRIP}s linear infinite}@keyframes fly{to{transform:translateX(${TO_X}px)}}
.bob{animation:bob 6s ease-in-out infinite alternate}@keyframes bob{to{transform:translateY(14px)}}
.nose{animation:nose 4s steps(1) infinite}@keyframes nose{50%{opacity:.35}}
.present{opacity:0;animation-duration:${TRIP}s;animation-timing-function:linear;animation-iteration-count:infinite}
${keyframes}
.smoke{fill:#c7d0d8;opacity:0;animation:smoke 9s ease-out infinite}@keyframes smoke{0%{transform:translate(0,0);opacity:.35}100%{transform:translate(-18px,-60px);opacity:0}}
.snow{animation:snow 40s linear infinite}@keyframes snow{to{transform:translateY(900px)}}
@media (prefers-reduced-motion: reduce){
.tw,.aur,.bob,.nose,.snow,.smoke,.present{animation:none}
.team{animation:none;transform:translateX(${REST_X}px)}
.smoke{opacity:.25}
}
</style>
<rect width="1600" height="900" fill="url(#sky)"/>
<g class="aur"><path filter="url(#soft)" d="M-60,250 C180,140 320,40 560,90 S760,60 820,20 L820,-40 L-60,-40 Z" fill="url(#aur)"/></g>
<g class="aur aur2"><path filter="url(#soft)" d="M760,60 C980,20 1120,160 1320,120 S1560,40 1680,180 L1680,-40 L760,-40 Z" fill="url(#aur)" opacity=".8"/></g>
<g class="aur aur2"><path filter="url(#soft)" d="M-60,120 C240,260 420,200 640,240 C760,260 700,160 560,150 C380,140 180,60 -60,60 Z" fill="#4fd1a0" opacity=".18"/></g>
<g fill="#fff4c2">${stars}</g>
<circle cx="1440" cy="130" r="110" fill="url(#moon)"/><circle cx="1440" cy="130" r="44" fill="#fff4c2"/><circle cx="1428" cy="118" r="8" fill="#efe2a8"/><circle cx="1456" cy="144" r="5" fill="#efe2a8"/>
<path d="M0,790 C300,740 560,770 820,745 S1300,735 1600,770 L1600,900 L0,900 Z" fill="#3a4566"/>
${far}
<path d="M0,800 C400,790 900,805 1600,795 L1600,900 L0,900 Z" fill="#c9d4e2"/>
${smokes}
${near}
<path d="M0,${n1(ground)} C300,${n1(ground - 8)} 700,${n1(ground + 6)} 1000,${n1(ground - 4)} S1400,${n1(ground + 4)} 1600,${n1(ground - 6)} L1600,900 L0,900 Z" fill="${SNOW}"/>
<path d="M0,${n1(ground + 14)} C500,${n1(ground + 10)} 1100,${n1(ground + 20)} 1600,${n1(ground + 12)}" stroke="#aab4c0" stroke-width="3" fill="none" opacity=".6"/>
${presents}
<g class="team"><g transform="translate(0,${TEAM_Y})"><g class="bob">${team}</g></g></g>
<g fill="${SNOW}" opacity=".75"><g class="snow">${flakes}<g transform="translate(0,-900)">${flakes}</g></g></g>
</svg>`
}

// What the desktop backdrop shows, for screen readers.
export const alt =
  "Santa's sleigh with nine reindeer, Rudolph's red nose in front, flying over a snowy town at night under a green aurora; presents fall into the chimneys"
