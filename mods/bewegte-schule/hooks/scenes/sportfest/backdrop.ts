// Sportfest: the desktop backdrop. A flat sports day: bunting across the top,
// the stands with a crowd on the left, the red track curving through the lower
// part, the finish line with its ribbon and the 2-1-3 podium on the right.
// The middle stays open sky for the chat. More context, a fuller crowd.
import { hash } from '../cells'
import type { Backdrop } from '../types'

const BRAND = ['#0065ae', '#68b022', '#dedc00', '#c50c1f', '#B5007C']

type Look = { top: string; mid: string; low: string; field: string; infield: string; track: string; stands: string; dim: number }

const LOOKS: Record<'day' | 'evening' | 'night', Look> = {
  day: { top: '#3d7fc0', mid: '#66a3d6', low: '#a9cdea', field: '#5c9a35', infield: '#68b022', track: '#b0472f', stands: '#5a6270', dim: 1 },
  evening: { top: '#2a2f5a', mid: '#5a446a', low: '#c27a6a', field: '#3f6e28', infield: '#4f8a2e', track: '#8f3b2a', stands: '#3e4350', dim: 0.85 },
  night: { top: '#0b1024', mid: '#162040', low: '#26325a', field: '#1f3a1a', infield: '#24451e', track: '#4a2620', stands: '#262a34', dim: 0.55 },
}

const r1 = (n: number): string => (Math.round(n * 10) / 10).toString()

// One string of pennants hanging in a gentle curve from x0 to x1.
const bunting = (x0: number, x1: number, y: number, sag: number, seed: number): string => {
  const count = Math.round((x1 - x0) / 44)
  const at = (t: number): [number, number] => [x0 + (x1 - x0) * t, y + sag * 4 * t * (1 - t)]
  const flags = Array.from({ length: count }, (_, i) => {
    const [ax, ay] = at((i + 0.15) / count)
    const [bx, by] = at((i + 0.85) / count)
    const color = BRAND[(i + seed) % BRAND.length] as string

    return `<path class="pn p${i % 3}" d="M${r1(ax)} ${r1(ay)}L${r1(bx)} ${r1(by)}L${r1((ax + bx) / 2)} ${r1((ay + by) / 2 + 38)}Z" fill="${color}"/>`
  }).join('')
  const [mx, my] = at(0.5)

  return `<path d="M${x0} ${y}Q${r1(mx)} ${r1(my * 2 - y)} ${x1} ${y}" stroke="#f2efe8" stroke-width="2" fill="none" opacity=".8"/>${flags}`
}

// A simple kid: head, body in a shirt colour, legs. Arms up when cheering.
const kid = (x: number, y: number, shirt: string, cheer: boolean): string =>
  `<g transform="translate(${x} ${y})"><path d="M-7 0V22M7 0V22" stroke="#3a3a4a" stroke-width="6" stroke-linecap="round"/><rect x="-13" y="-34" width="26" height="36" rx="10" fill="${shirt}"/>` +
  (cheer ? `<path d="M-11 -28L-22 -52M11 -28L22 -52" stroke="${shirt}" stroke-width="7" stroke-linecap="round"/>` : '') +
  `<circle cy="-48" r="13" fill="#f1c9a5"/><path d="M-13 -52Q0 -66 13 -52" fill="#6b4a2a"/></g>`

// A runner leaning forward, legs apart, baton in front.
const runner = (x: number, y: number, shirt: string, cls: string): string =>
  `<g transform="translate(${x} ${y})"><g class="${cls}"><path d="M0 0L-16 26M0 0L18 22" stroke="#3a3a4a" stroke-width="7" stroke-linecap="round"/><path d="M-4 -36L4 0" stroke="${shirt}" stroke-width="22" stroke-linecap="round"/><path d="M2 -28L22 -20" stroke="#f1c9a5" stroke-width="6" stroke-linecap="round"/><rect x="20" y="-26" width="18" height="7" rx="3" fill="#dedc00"/><circle cx="-2" cy="-54" r="12" fill="#f1c9a5"/></g></g>`

export const backdrop: Backdrop = ({ fill, local }) => {
  const time = local === null ? 'day' : local.hour >= 21 || local.hour < 6 ? 'night' : local.hour >= 18 ? 'evening' : 'day'
  const look = LOOKS[time]
  const night = time === 'night'

  // Stars at night, clouds by day.
  const stars = night
    ? Array.from({ length: 90 }, (_, i) => {
        const h = hash(i * 7 + 3)

        return `<circle cx="${h % 1600}" cy="${((h >>> 11) % 380) + 10}" r="${r1(0.8 + ((h >>> 21) % 3) * 0.5)}"${i % 4 === 0 ? ' class="tw"' : ''}/>`
      }).join('')
    : ''
  const clouds = time === 'day'
    ? [[260, 210, 1], [1060, 160, 0.8], [700, 300, 0.6]]
        .map(([x, y, s]) => `<g transform="translate(${x} ${y}) scale(${s})"><g class="cl"><ellipse rx="90" ry="26"/><ellipse cx="-40" cy="-16" rx="46" ry="30"/><ellipse cx="34" cy="-24" rx="54" ry="36"/></g></g>`)
        .join('')
    : ''

  // The crowd in the stands: more heads as the context fills.
  const heads = 40 + Math.round(fill * 0.8)
  const crowd = night
    ? ''
    : Array.from({ length: heads }, (_, i) => {
        const h = hash(i * 13 + 77)
        const row = h % 4
        const x = 70 + ((h >>> 8) % 460)
        const y = 458 + row * 36

        return `<g><rect x="${x - 8}" y="${y}" width="16" height="16" rx="5" fill="${BRAND[(h >>> 4) % BRAND.length]}"/><circle cx="${x}" cy="${y - 6}" r="7" fill="#f1c9a5"/></g>`
      }).join('')

  // Checker squares of the finish line across the track.
  const finish = Array.from({ length: 14 }, (_, i) =>
    `<rect x="${1176 + (i % 2) * 10}" y="${615 + i * 11.3}" width="10" height="11.3" fill="${i % 2 === 0 ? '#1d1d1d' : '#f2efe8'}"/><rect x="${1186 - (i % 2) * 10}" y="${615 + i * 11.3}" width="10" height="11.3" fill="${i % 2 === 0 ? '#f2efe8' : '#1d1d1d'}"/>`,
  ).join('')

  // Lane lines: the track is one wide ellipse stroke, the lines thinner ones on it.
  const lanes = [-80, -40, 0, 40, 80]
    .map(d => `<ellipse cx="800" cy="1050" rx="${1100 + d}" ry="${380 + d}" fill="none" stroke="#f2efe8" stroke-width="${Math.abs(d) === 80 ? 4 : 2.5}" opacity=".75"/>`)
    .join('')

  // The podium: 2, 1, 3, with kids on it by day and the trophy at night.
  const blocks = [
    { x: 1330, h: 80, n: 2, c: '#d4d9df' },
    { x: 1400, h: 120, n: 1, c: '#dedc00' },
    { x: 1470, h: 60, n: 3, c: '#c8864a' },
  ]
  const base = 628
  const podium = blocks
    .map(b => `<rect x="${b.x}" y="${base - b.h}" width="70" height="${b.h}" fill="${b.c}" opacity="${look.dim}"/><text x="${b.x + 35}" y="${base - b.h + 44}" text-anchor="middle" font-family="sans-serif" font-weight="700" font-size="36" fill="#4A4A4A">${b.n}</text>`)
    .join('')
  const onPodium = night
    ? `<g transform="translate(1435 ${base - 120})" fill="#dedc00" opacity=".8"><path d="M-22 -60H22V-44Q22 -18 0 -14Q-22 -18 -22 -44Z"/><rect x="-5" y="-14" width="10" height="10"/><rect x="-16" y="-6" width="32" height="6"/></g>`
    : kid(1365, base - 80 - 22, '#0065ae', false) + kid(1435, base - 120 - 22, '#B5007C', true) + kid(1505, base - 60 - 22, '#68b022', false)

  const runners = night ? '' : runner(430, 672, '#0065ae', 'rn r0') + runner(330, 724, '#68b022', 'rn r1')

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1600 900" preserveAspectRatio="xMidYMid slice">
<defs>
<linearGradient id="sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${look.top}"/><stop offset=".45" stop-color="${look.mid}"/><stop offset=".7" stop-color="${look.low}"/></linearGradient>
<radialGradient id="halo"><stop offset="0" stop-color="#fff4c2" stop-opacity=".35"/><stop offset="1" stop-color="#fff4c2" stop-opacity="0"/></radialGradient>
</defs>
<style>
.pn{transform-box:fill-box;transform-origin:50% 0;animation:pn 5s ease-in-out infinite alternate}.p1{animation-delay:-1.6s}.p2{animation-delay:-3.2s}
@keyframes pn{to{transform:rotate(6deg)}}
.cl{animation:cl 90s linear infinite alternate}
@keyframes cl{to{transform:translateX(120px)}}
.tw{animation:tw 6s ease-in-out infinite alternate}
@keyframes tw{to{opacity:.3}}
.rn{animation:rn .9s ease-in-out infinite alternate}.r1{animation-delay:-.45s}
@keyframes rn{to{transform:translateY(-6px)}}
.fl{transform-box:fill-box;transform-origin:0 50%;animation:fl 3s ease-in-out infinite alternate}
@keyframes fl{to{transform:skewY(6deg) scaleX(.92)}}
@media (prefers-reduced-motion: reduce){.pn,.cl,.tw,.rn,.fl{animation:none}}
</style>
<rect width="1600" height="900" fill="url(#sky)"/>
<g fill="#fff4c2">${stars}</g>
${night ? '<circle cx="1380" cy="150" r="110" fill="url(#halo)"/><circle cx="1380" cy="150" r="36" fill="#fff4c2"/><circle cx="1396" cy="140" r="32" fill="' + look.top + '"/>' : `<circle cx="1380" cy="160" r="120" fill="url(#halo)"/><circle cx="1380" cy="160" r="48" fill="${time === 'day' ? '#ffd36b' : '#ffb46b'}"/>`}
<g fill="#ffffff" opacity=".85">${clouds}</g>
<g opacity="${look.dim}">${bunting(-20, 820, 40, 70, 0)}${bunting(780, 1620, 40, 70, 2)}</g>
<rect y="560" width="1600" height="340" fill="${look.field}"/>
<path d="M40 600V440L560 400V600Z" fill="${look.stands}"/>
<g stroke="#00000022" stroke-width="3">${[0, 1, 2, 3].map(i => `<path d="M40 ${476 + i * 36}L560 ${445 + i * 39}"/>`).join('')}</g>
<g opacity="${look.dim}">${crowd}</g>
<rect x="170" y="556" width="260" height="40" rx="6" fill="#0065ae" opacity="${look.dim}"/>
<text x="300" y="584" text-anchor="middle" font-family="sans-serif" font-weight="700" font-size="24" fill="#ffffff" opacity="${look.dim}">Sportfest</text>
<g><rect x="600" y="380" width="5" height="220" fill="#c8ccd4"/><path class="fl" d="M605 384H675L665 410L675 436H605Z" fill="#c50c1f" opacity="${look.dim}"/></g>
<g><rect x="1250" y="380" width="5" height="250" fill="#c8ccd4"/><path class="fl" d="M1255 384H1325L1315 410L1325 436H1255Z" fill="#68b022" opacity="${look.dim}"/></g>
<ellipse cx="800" cy="1050" rx="1100" ry="380" fill="${look.infield}"/>
<ellipse cx="800" cy="1050" rx="1100" ry="380" fill="none" stroke="${look.track}" stroke-width="160"/>
${lanes}
<g opacity="${look.dim}">${finish}</g>
<rect x="1172" y="560" width="6" height="70" fill="#c8ccd4"/><rect x="1192" y="740" width="6" height="70" fill="#c8ccd4"/>
<path d="M1175 566L1195 746" stroke="#dedc00" stroke-width="5" opacity="${look.dim}"/>
${runners}
${podium}
${onPodium}
</svg>`
}

// What the desktop backdrop shows, for screen readers.
export const alt =
  'Sportfest: bunte Wimpelketten über dem Himmel, links eine Tribüne mit jubelnden Zuschauern, eine rote Laufbahn mit Ziellinie und Zielband, zwei Staffelläufer und rechts ein Siegespodest mit den Plätzen 2, 1 und 3'
