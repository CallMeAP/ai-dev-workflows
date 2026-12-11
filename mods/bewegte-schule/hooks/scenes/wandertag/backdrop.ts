// Wandertag: the desktop backdrop. Layered green hills under far mountains,
// a summit cross on the highest peak, a trail winding up from the lower left
// with the class hiking behind the teacher, and a Jause on a checkered blanket
// on the meadow at the lower right. At night: stars, moon, a tent and a fire.
// The middle stays open sky for the chat. More context, more kids on the trail.
import { hash } from '../cells'
import type { Backdrop } from '../types'

const BRAND = ['#0065ae', '#68b022', '#dedc00', '#c50c1f', '#B5007C']

type Look = { top: string; mid: string; low: string; far: string; snow: string; back: string; hill: string; near: string; path: string; pine: string; dim: number }

const LOOKS: Record<'day' | 'evening' | 'night', Look> = {
  day: { top: '#4f8fcc', mid: '#79b1df', low: '#c4e0f2', far: '#8a9abb', snow: '#eef3f8', back: '#8cc063', hill: '#68b022', near: '#4f8a2e', path: '#d8c49a', pine: '#2c5e2a', dim: 1 },
  evening: { top: '#2a2f5a', mid: '#7a5068', low: '#e0a07a', far: '#6a5a7a', snow: '#f2c3b0', back: '#5f8a48', hill: '#4f7a34', near: '#3f6e28', path: '#a8916a', pine: '#1f4220', dim: 0.85 },
  night: { top: '#0b1024', mid: '#162040', low: '#26325a', far: '#2e3652', snow: '#6e7896', back: '#22381f', hill: '#1d3419', near: '#162b14', path: '#4a4234', pine: '#0e1c0e', dim: 0.55 },
}

const r1 = (n: number): string => (Math.round(n * 10) / 10).toString()

// A soft hill line from left to right through the given heights, closed to the bottom.
const hills = (ys: number[]): string => {
  const step = 1600 / (ys.length - 1)
  let d = `M0 ${ys[0]}`
  for (let i = 1; i < ys.length; i += 1) {
    const x0 = (i - 1) * step
    const x1 = i * step
    d += `C${r1(x0 + step / 2)} ${ys[i - 1]} ${r1(x1 - step / 2)} ${ys[i]} ${r1(x1)} ${ys[i]}`
  }

  return `${d}V900H0Z`
}

// A small pine: x, foot y, scale.
const pine = (x: number, y: number, s: number, color: string): string =>
  `<path d="M${x} ${r1(y - 90 * s)}L${r1(x - 26 * s)} ${r1(y - 40 * s)}H${r1(x - 12 * s)}L${r1(x - 34 * s)} ${y}H${r1(x + 34 * s)}L${r1(x + 12 * s)} ${r1(y - 40 * s)}H${r1(x + 26 * s)}Z" fill="${color}"/>`

// A hiker walking right, up the trail: head, shirt, backpack, legs; the teacher carries a flag.
const hiker = (x: number, y: number, s: number, shirt: string, pack: string, teacher: boolean, i: number): string =>
  `<g transform="translate(${x} ${y}) scale(${s})"><g class="wk w${i % 3}"><path d="M0 0L-9 24M0 0L10 24" stroke="#3a3a4a" stroke-width="6" stroke-linecap="round"/><rect x="-10" y="-34" width="20" height="36" rx="8" fill="${shirt}"/>` +
  (teacher
    ? `<path d="M14 -24V-86" stroke="#7a4a2a" stroke-width="3"/><path d="M14 -86H44L36 -76L44 -66H14Z" fill="#dedc00"/>`
    : `<rect x="-20" y="-32" width="14" height="26" rx="5" fill="${pack}"/>`) +
  `<circle cy="-46" r="11" fill="#f1c9a5"/></g></g>`

// A point on the trail: t from 0 (bottom, near) to 1 (top, far), on its two curves.
const TRAIL: [number, number][][] = [
  [[480, 900], [560, 820], [520, 760], [600, 700]],
  [[600, 700], [680, 640], [760, 640], [820, 600]],
]
const onTrail = (t: number): [number, number] => {
  const seg = TRAIL[t < 0.5 ? 0 : 1] as [number, number][]
  const u = t < 0.5 ? t * 2 : (t - 0.5) * 2
  const k = [(1 - u) ** 3, 3 * (1 - u) ** 2 * u, 3 * (1 - u) * u ** 2, u ** 3]
  const x = seg.reduce((sum, p, i) => sum + p[0] * (k[i] as number), 0)
  const y = seg.reduce((sum, p, i) => sum + p[1] * (k[i] as number), 0)

  return [Math.round(x), Math.round(y)]
}

export const backdrop: Backdrop = ({ fill, local }) => {
  const time = local === null ? 'day' : local.hour >= 21 || local.hour < 6 ? 'night' : local.hour >= 18 ? 'evening' : 'day'
  const look = LOOKS[time]
  const night = time === 'night'

  const stars = night
    ? Array.from({ length: 100 }, (_, i) => {
        const h = hash(i * 11 + 5)

        return `<circle cx="${h % 1600}" cy="${((h >>> 11) % 400) + 10}" r="${r1(0.8 + ((h >>> 21) % 3) * 0.5)}"${i % 4 === 0 ? ' class="tw"' : ''}/>`
      }).join('')
    : ''
  const clouds = night
    ? ''
    : [[440, 200, 1], [980, 120, 0.7], [1380, 260, 0.9]]
        .map(([x, y, s]) => `<g transform="translate(${x} ${y}) scale(${s})"><g class="cl"><ellipse rx="96" ry="26"/><ellipse cx="-40" cy="-16" rx="48" ry="30"/><ellipse cx="36" cy="-26" rx="56" ry="38"/></g></g>`)
        .join('')

  // The class on the trail, from the front: teacher, then kids, smaller as they climb.
  const kids = 5 + Math.round(fill / 20)
  const walkers = night
    ? ''
    : Array.from({ length: kids + 1 }, (_, i) => {
        // The teacher leads near the top, the kids follow down the trail.
        const t = 0.92 - (i * 0.8) / kids
        const [x, y] = onTrail(t)
        const shirt = i === 0 ? '#4A4A4A' : (BRAND[i % BRAND.length] as string)
        const pack = BRAND[(i + 2) % BRAND.length] as string

        return { y, svg: hiker(x + (i % 2) * 8 - 4, y - 18, 0.75 + (1 - t) * 0.6, shirt, pack, i === 0, i) }
      })
        .sort((a, b) => a.y - b.y)
        .map(w => w.svg)
        .join('')

  // The Jause: a checkered blanket with food and kids sitting round it, or a tent and a fire at night.
  const checks = Array.from({ length: 24 }, (_, i) => {
    const cx = i % 6
    const cy = Math.floor(i / 6)

    return (cx + cy) % 2 === 0 ? `<rect x="${cx * 30}" y="${cy * 15}" width="30" height="15" fill="#c50c1f"/>` : ''
  }).join('')
  const jause = night
    ? `<g transform="translate(1260 770)"><path d="M0 0L90 -120L180 0Z" fill="#B5007C" opacity=".7"/><path d="M70 0L90 -60L110 0Z" fill="#2a1830"/><g transform="translate(250 0)"><path d="M-24 4L24 -4M-24 -4L24 4" stroke="#5e3a20" stroke-width="8"/><path class="fi" d="M-16 0Q-14 -44 0 -60Q14 -44 16 0Z" fill="#ff8c1a"/><path d="M-8 0Q-6 -24 0 -34Q6 -24 8 0Z" fill="#ffd36b"/></g></g>`
    : `<g transform="translate(1200 760) skewX(-20)"><rect width="180" height="60" fill="#f2efe8"/>${checks}</g>` +
      `<g><circle cx="1210" cy="772" r="11" fill="#c50c1f"/><rect x="1258" y="762" width="34" height="14" rx="6" fill="#d9a35a"/><rect x="1318" y="760" width="12" height="22" rx="3" fill="#0065ae"/></g>` +
      `<g transform="translate(1160 790)"><rect x="-12" y="-30" width="24" height="30" rx="9" fill="#68b022"/><circle cy="-42" r="11" fill="#f1c9a5"/></g>` +
      `<g transform="translate(1400 760)"><rect x="-12" y="-30" width="24" height="30" rx="9" fill="#dedc00"/><circle cy="-42" r="11" fill="#f1c9a5"/></g>` +
      `<g transform="translate(1300 845)"><rect x="-12" y="-30" width="24" height="30" rx="9" fill="#B5007C"/><circle cy="-42" r="11" fill="#f1c9a5"/></g>`

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1600 900" preserveAspectRatio="xMidYMid slice">
<defs>
<linearGradient id="sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${look.top}"/><stop offset=".45" stop-color="${look.mid}"/><stop offset=".7" stop-color="${look.low}"/></linearGradient>
<radialGradient id="halo"><stop offset="0" stop-color="#fff4c2" stop-opacity=".35"/><stop offset="1" stop-color="#fff4c2" stop-opacity="0"/></radialGradient>
</defs>
<style>
.cl{animation:cl 100s linear infinite alternate}
@keyframes cl{to{transform:translateX(140px)}}
.tw{animation:tw 6s ease-in-out infinite alternate}
@keyframes tw{to{opacity:.3}}
.wk{animation:wk 1.2s ease-in-out infinite alternate}.w1{animation-delay:-.4s}.w2{animation-delay:-.8s}
@keyframes wk{to{transform:translateY(-3px)}}
.fi{transform-box:fill-box;transform-origin:50% 100%;animation:fi 1.4s ease-in-out infinite alternate}
@keyframes fi{to{transform:scaleY(.8)}}
@media (prefers-reduced-motion: reduce){.cl,.tw,.wk,.fi{animation:none}}
</style>
<rect width="1600" height="900" fill="url(#sky)"/>
<g fill="#fff4c2">${stars}</g>
${night ? `<circle cx="220" cy="150" r="110" fill="url(#halo)"/><circle cx="220" cy="150" r="36" fill="#fff4c2"/><circle cx="236" cy="140" r="32" fill="${look.top}"/>` : `<circle cx="220" cy="160" r="120" fill="url(#halo)"/><circle cx="220" cy="160" r="46" fill="${time === 'day' ? '#ffd36b' : '#ffb46b'}"/>`}
<g fill="#ffffff" opacity="${night ? 0 : 0.85}">${clouds}</g>
<path d="M0 520L180 450L300 490L470 400L600 470L760 430L900 480L1040 380L1150 300L1260 390L1380 350L1500 420L1600 380V900H0Z" fill="${look.far}"/>
<path d="M1150 300L1112 336L1128 332L1140 342L1160 330L1176 338L1190 330Z" fill="${look.snow}"/>
<path d="M470 400L446 418L462 416L476 422L490 412Z" fill="${look.snow}"/>
<g stroke="${night ? '#8a7a50' : '#e3c25a'}" stroke-width="5" stroke-linecap="round"><path d="M1150 300V250M1136 264H1164"/></g>
<path d="${hills([560, 520, 545, 500, 530, 490, 540, 510, 470])}" fill="${look.back}"/>
<path d="${hills([640, 600, 625, 590, 615, 600, 580, 610, 590])}" fill="${look.hill}"/>
${pine(80, 620, 1.1, look.pine)}${pine(140, 640, 0.8, look.pine)}${pine(1490, 600, 1, look.pine)}${pine(1550, 620, 1.3, look.pine)}${pine(1440, 630, 0.7, look.pine)}
<path d="${hills([720, 700, 690, 700, 720, 710, 690, 700, 710])}" fill="${look.near}"/>
<path d="M480 900C560 820 520 760 600 700S760 640 820 600S900 570 960 556" stroke="${look.path}" stroke-width="34" fill="none" stroke-linecap="round" opacity="${look.dim}"/>
<g transform="translate(470 690)"><rect x="-3" y="0" width="6" height="56" fill="#7a4a2a"/><path d="M-50 -6H40L52 8L40 22H-50Z" fill="#dedc00" opacity="${look.dim}"/><text x="-4" y="14" text-anchor="middle" font-family="sans-serif" font-weight="700" font-size="16" fill="#4A4A4A">Gipfel 2 h</text></g>
<g opacity="${night ? 0.7 : 1}">${walkers}</g>
${jause}
<g opacity="${look.dim}">${Array.from({ length: 30 }, (_, i) => {
    const h = hash(i * 17 + 9)

    return `<circle cx="${(h % 1600)}" cy="${740 + ((h >>> 9) % 150)}" r="4" fill="${['#dedc00', '#ffffff', '#B5007C'][i % 3]}"/>`
  }).join('')}</g>
</svg>`
}

// What the desktop backdrop shows, for screen readers.
export const alt =
  'Wandertag: eine Schulklasse wandert mit Rucksäcken hinter der Lehrerin mit gelber Fahne einen Weg durch grüne Hügel hinauf, ein gelber Wegweiser zeigt zum Gipfel, auf dem fernen Berg steht ein Gipfelkreuz, rechts unten machen Kinder Jause auf einer karierten Decke'
