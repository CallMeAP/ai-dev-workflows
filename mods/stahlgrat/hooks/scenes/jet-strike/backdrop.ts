import { hash } from '../cells'
import { blocOf, CONCRETE, dayPart, FIRE, FLASH, FLASH_HOT, LAMP, mix, STEEL, TUNDRA, WATER } from '../palette'
import type { Bloc, DayPart } from '../palette'
import type { SceneBackdrop } from '../scene'

// Rotmoor Line strike on the desktop: Shore Hill with its fire lookout and the lake
// bay on the left, the mine ridge with the headframe and AA posts on the right.
// A jet dives at the ridge and pulls up; the blast comes after it has passed. The
// middle stays open for the chat. More context, more haze, AA tracers, a wingman,
// flak and smoke.

export const ALT =
  'Low-poly Rotmoor Line: a jet pulls up over the mine ridge and its headframe while AA tracers climb, Shore Hill and the lake bay on the left.'

const SKIES: Record<DayPart, readonly [string, string, string]> = {
  day: ['#2f3439', '#4d555e', '#7a8389'],
  dusk: ['#1f2027', '#4f3f3a', '#9a6444'],
  night: ['#0b0c0f', '#14171b', '#262c31'],
}
const HAZE = '#6a5a4a'
const RIDGE = ['#646a52', '#4e5442', '#3d4134'] as const
const HILL = ['#55604a', '#46513c', '#3a4433'] as const
const FIELD = ['#6b6f55', '#7a7655', '#5c6049'] as const

const r1 = (n: number): string => (Math.round(n * 10) / 10).toString()

const shade = (color: string, part: DayPart): string =>
  part === 'night' ? mix(color, '#0b0c0e', 0.55) : part === 'dusk' ? mix(color, '#3a2a20', 0.25) : color

// A faceted mountain: a fan of triangles from the peak, lit left and shaded right.
const mountain = (x0: number, peakX: number, peakY: number, x1: number, base: number, colors: readonly string[], seed: number): string => {
  // Four facets up to the peak and four down, the peak exactly at (peakX, peakY).
  const n = 8
  const pts: [number, number][] = []
  for (let i = 0; i <= n; i += 1) {
    const x = i <= 4 ? x0 + ((peakX - x0) * i) / 4 : peakX + ((x1 - peakX) * (i - 4)) / 4
    const rise = i <= 4 ? i / 4 : (n - i) / 4
    const jitter = i === 4 || i === 0 || i === n ? 1 : 0.9 + (hash(seed + i) % 10) / 100
    pts.push([x, base - (base - peakY) * rise * jitter])
  }
  let out = ''
  for (let i = 0; i < n; i += 1) {
    const [ax, ay] = pts[i] as [number, number]
    const [bx, by] = pts[i + 1] as [number, number]
    const lit = bx <= peakX ? 0 : 1
    out += `<polygon points="${r1(ax)},${r1(ay)} ${r1(bx)},${r1(by)} ${r1((ax + bx) / 2)},${base}" fill="${colors[lit]}"/>`
    out += `<polygon points="${r1(ax)},${r1(ay)} ${r1((ax + bx) / 2)},${base} ${r1(ax)},${base}" fill="${colors[(lit + 1 + (hash(seed + i * 3) % 2)) % 3]}"/>`
    out += `<polygon points="${r1(bx)},${r1(by)} ${r1(bx)},${base} ${r1((ax + bx) / 2)},${base}" fill="${colors[2]}"/>`
  }

  return `<polygon points="${pts.map(([x, y]) => `${r1(x)},${r1(y)}`).join(' ')} ${x1},${base} ${x0},${base}" fill="${colors[1]}"/>${out}`
}

const cloud = (x: number, y: number, w: number, seed: number): string => {
  const peaks = 4 + (hash(seed) % 3)
  const pts = [`${r1(x)},${y}`]
  for (let i = 1; i < peaks; i += 1) pts.push(`${r1(x + (w * i) / peaks)},${y - 16 - (hash(seed + i * 11) % 36)}`)
  pts.push(`${r1(x + w)},${y}`)

  return `<polygon points="${pts.join(' ')}"/>`
}

// Jet facing right, origin at the nose.
const jet = (light: string, dark: string, accent: string): string =>
  `<polygon points="0,0 -70,-8 -120,-8 -140,-30 -126,-30 -100,-10 -130,4 -60,8" fill="${light}"/>` +
  `<polygon points="-60,8 -96,2 -120,22 -104,22" fill="${dark}"/>` +
  `<polygon points="-40,-6 -22,-4 -30,-10" fill="#2a3036"/><rect x="-96" y="-6" width="14" height="5" fill="${accent}"/>`

export const backdrop: SceneBackdrop = input => {
  const { intensity, local } = input
  const part = dayPart(local)
  const sky = SKIES[part]
  const dark = part !== 'day'
  const s = (c: string): string => shade(c, part)
  const bloc: Bloc = (local?.hour ?? 0) % 2 === 0 ? 'pax' : 'gec'
  const own = blocOf(bloc)
  const foe = blocOf(bloc === 'pax' ? 'gec' : 'pax')
  const trail = s('#c9ccc6')

  const clouds = Array.from({ length: 8 }, (_, i) => cloud(-100 + i * 220 + (hash(i + 2) % 60), 110 + (hash(i + 8) % 70), 240 + (hash(i + 4) % 120), i * 23)).join('')
  const houses = Array.from({ length: 6 }, (_, i) => {
    const x = 640 + i * 52
    return `<polygon points="${x},700 ${x + 34},700 ${x + 34},680 ${x + 17},664 ${x},680" fill="${s(i % 2 === 0 ? '#7a5e4a' : '#6a5242')}"/><rect x="${x + 12}" y="686" width="8" height="8" fill="${dark ? LAMP : s('#3a3d3b')}"/>`
  }).join('')

  // AA posts on the ridge and their tracers, more as the context fills.
  const posts = [1120, 1210, 1470].slice(0, intensity + 1)
  // On the ridge line between the peak and its foot (a little below, so the post sits in the slope).
  const postY = (x: number): number => 478 + (230 * Math.abs(x - 1300)) / (x < 1300 ? 320 : 340)
  const aa = posts
    .map((x, k) => {
      const y = postY(x)
      const shots = intensity === 0 ? '' : Array.from({ length: Math.min(3, intensity) }, (_, v) =>
        `<path class="aa" style="animation-delay:-${r1(k * 0.7 + v * 0.9)}s" d="M${x + 10} ${y - 16}L${x - 220 + v * 140} ${y - 420}" stroke="${foe.tracer}" stroke-width="3" stroke-dasharray="24 900"/>`).join('')
      return `<g transform="translate(${x} ${y})"><polygon points="-18,0 18,0 12,-12 -12,-12" fill="${s(RIDGE[2])}"/><path d="M0 -10L16 -28" stroke="${s(STEEL[4])}" stroke-width="4"/><rect x="-6" y="-10" width="12" height="4" fill="${foe.accent}" opacity=".7"/></g>${shots}`
    })
    .join('')

  const flak =
    intensity >= 2
      ? [0, 1, 2].map(i => `<g class="fk" style="animation-delay:-${r1(i * 1.1)}s" transform="translate(${1000 + i * 150} ${220 + (hash(i) % 80)})"><circle r="14" fill="${FLASH}"/><circle r="26" fill="${s('#5d5f57')}" opacity=".5"/></g>`).join('')
      : ''
  const smoke = intensity >= 1 ? Array.from({ length: 2 + intensity }, (_, i) => `<circle class="sm" style="animation-delay:-${r1(i * 2)}s" cx="${1300 + (i % 2) * 30}" cy="470" r="${20 + i * 4}"/>`).join('') : ''
  const blast =
    intensity >= 1
      ? `<g class="bl" transform="translate(1300 480)"><polygon points="0,-70 16,-18 66,-22 24,8 40,58 0,28 -40,58 -24,8 -66,-22 -16,-18" fill="${FLASH_HOT}"/><circle r="22" fill="${FLASH}"/></g>`
      : ''
  const fire = intensity === 3 ? `<polygon points="1270,500 1284,470 1296,500" fill="${FIRE}" opacity=".8"/><polygon points="1310,502 1322,478 1334,502" fill="${FIRE}" opacity=".7"/>` : ''
  const wing =
    intensity >= 2
      ? `<g class="jw"><g transform="scale(.8)">${jet(s(STEEL[5]), s(STEEL[4]), own.accent)}</g><path d="M-120 0H-520" stroke="${trail}" stroke-width="2" opacity=".35"/></g>`
      : ''

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1600 900" preserveAspectRatio="xMidYMid slice">
<defs>
<linearGradient id="sk" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${sky[0]}"/><stop offset=".55" stop-color="${sky[1]}"/><stop offset="1" stop-color="${sky[2]}"/></linearGradient>
<linearGradient id="hz" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${HAZE}" stop-opacity="0"/><stop offset="1" stop-color="${s(HAZE)}" stop-opacity="${r1(intensity * 0.14)}"/></linearGradient>
</defs>
<style>
.cl{animation:cl 100s ease-in-out infinite alternate}
.jt{transform:translate(1180px,250px) rotate(-14deg);animation:jt 12s linear infinite}
.jw{transform:translate(-300px,200px);animation:jw 12s linear infinite}
.bl{opacity:0;transform-box:fill-box;transform-origin:50% 50%;animation:bl 12s linear infinite}
.sm{fill:${s('#5d5f57')};opacity:0;animation:sm 9s linear infinite}
.aa{animation:aa 2.8s linear infinite}
.fk{opacity:0;animation:fk 3.3s linear infinite}
.bn{animation:bn 4s steps(1) infinite}
@keyframes cl{to{transform:translateX(-80px)}}
@keyframes jt{0%{transform:translate(-200px,120px) rotate(14deg)}35%{transform:translate(1000px,330px) rotate(0)}55%{transform:translate(1500px,200px) rotate(-18deg)}70%,100%{transform:translate(1900px,40px) rotate(-24deg)}}
@keyframes jw{0%,10%{transform:translate(-300px,200px)}45%{transform:translate(950px,290px)}75%,100%{transform:translate(1900px,90px)}}
@keyframes bl{0%,52%{opacity:0;transform:scale(.3)}56%{opacity:1;transform:scale(1)}68%,100%{opacity:0;transform:scale(1.3)}}
@keyframes sm{0%{opacity:0;transform:translate(0,0)}15%{opacity:.55}100%{opacity:0;transform:translate(80px,-200px) scale(2)}}
@keyframes aa{from{stroke-dashoffset:0}to{stroke-dashoffset:-900}}
@keyframes fk{0%,55%{opacity:0}60%{opacity:.9}80%,100%{opacity:0}}
@keyframes bn{50%{opacity:.2}}
@media (prefers-reduced-motion: reduce){.cl,.jt,.jw,.aa,.bn{animation:none}.bl,.sm,.fk{animation:none;opacity:0}}
</style>
<rect width="1600" height="900" fill="url(#sk)"/>
<g class="cl" fill="${s('#7d848b')}" opacity=".5">${clouds}</g>
<polygon points="0,610 400,560 800,600 1200,550 1600,590 1600,700 0,700" fill="${mix(sky[2], s(TUNDRA[2]), 0.45)}"/>
<rect y="380" width="1600" height="320" fill="url(#hz)"/>
${mountain(-40, 220, 470, 560, 700, [s(HILL[0]), s(HILL[1]), s(HILL[2])], 5)}
<rect x="217" y="420" width="6" height="52" fill="${s(CONCRETE[2])}"/><polygon points="204,404 236,404 232,422 208,422" fill="${s(CONCRETE[1])}"/><rect class="bn" x="214" y="410" width="12" height="6" fill="${dark ? LAMP : s(STEEL[3])}"/>
${mountain(980, 1300, 470, 1640, 700, [s(RIDGE[0]), s(RIDGE[1]), s(RIDGE[2])], 17)}
<g fill="${s(CONCRETE[0])}"><rect x="1296" y="420" width="8" height="58"/><polygon points="1280,420 1320,420 1312,404 1288,404"/></g><path d="M1304 440L1380 520" stroke="${s(STEEL[4])}" stroke-width="5"/>
${smoke}
${fire}
${aa}
${blast}
<polygon points="0,700 1600,700 1600,900 0,900" fill="${s(FIELD[0])}"/>
<polygon points="0,700 380,700 340,760 0,780" fill="${s(WATER[1])}"/>
<g fill="${s(FIELD[1])}" opacity=".5">${[0, 1, 2, 3, 4, 5].map(i => `<polygon points="${400 + i * 200},700 ${520 + i * 200},700 ${470 + i * 200},900 ${330 + i * 200},900"/>`).join('')}</g>
<rect y="732" width="1600" height="5" fill="${s(STEEL[4])}"/><rect y="744" width="1600" height="5" fill="${s(STEEL[4])}"/>
${houses}
<rect x="590" y="640" width="26" height="60" fill="${s(CONCRETE[1])}"/><polygon points="590,640 616,640 603,604" fill="${s(CONCRETE[2])}"/>
${flak}
${wing}
<g class="jt">${jet(s(STEEL[5]), s(STEEL[4]), own.accent)}<path d="M-140 -2H-640" stroke="${trail}" stroke-width="3" opacity=".45"/></g>
</svg>`
}
