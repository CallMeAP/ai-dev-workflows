import { hash } from '../cells'
import type { Backdrop } from '../types'
import { modeAt } from './mode'

// Calm winter on the desktop: a ski slope at night with a chair lift,
// a few skiers and a warm hut in the valley.

const r1 = (n: number): number => Math.round(n * 10) / 10

// The slope's snow line: a peak on the left, down to the valley at y 770.
const PEAK_X = 170
const VALLEY_X = 1120
const VALLEY_Y = 770
const surface = (x: number): number => {
  if (x <= PEAK_X) {
    return 205 + (PEAK_X - x) * 0.55
  }
  if (x >= VALLEY_X) {
    return VALLEY_Y
  }

  const t = (x - PEAK_X) / (VALLEY_X - PEAK_X)

  return 205 + (VALLEY_Y - 205) * ((t + t * t * (3 - 2 * t)) / 2)
}

const slopePath = (): string => {
  const points: string[] = []

  for (let x = 0; x <= 1600; x += 25) {
    points.push(`${x},${r1(surface(x))}`)
  }

  return `M${points.join(' L')} L1600,900 L0,900 Z`
}

// Far mountain ranges, drawn as smooth waves.
const range = (base: number, height: number, a: number, b: number): string => {
  const points: string[] = []

  for (let x = 0; x <= 1600; x += 40) {
    points.push(`${x},${r1(base - height * (0.55 + 0.3 * Math.sin(x * a) + 0.15 * Math.sin(x * b + 2)))}`)
  }

  return `M${points.join(' L')} L1600,900 L0,900 Z`
}

// The chair lift cable, from the top station down to the valley station.
const TOP = { x: 300, y: r1(surface(300) - 60) }
const BASE = { x: 1180, y: VALLEY_Y - 70 }
const CHAIRS = 11
const DX = r1((TOP.x - BASE.x) / CHAIRS)
const DY = r1((TOP.y - BASE.y) / CHAIRS)

const chairs = (): string =>
  Array.from({ length: CHAIRS }, (_, i) => `<use href="#chair" x="${r1(BASE.x + DX * i)}" y="${r1(BASE.y + DY * i)}"/>`).join('')

const towers = (): string =>
  [0.2, 0.45, 0.7]
    .map(f => {
      const x = r1(BASE.x + (TOP.x - BASE.x) * f)
      const y = r1(BASE.y + (TOP.y - BASE.y) * f)

      return `<path d="M${x},${y - 6} V${r1(surface(x) + 6)} M${x - 14},${y - 6} H${x + 14}"/>`
    })
    .join('')

// Pines on the snow below the slope line, and some on the valley edge.
const pines = (): string => {
  const out: string[] = []

  for (let i = 0; i < 46; i += 1) {
    const h = hash(i + 101)
    const x = 40 + (h % 1080)
    // Deep enough below the snow line to leave the piste free.
    const depth = 120 + ((h >>> 10) % 100)
    const y = surface(x) + depth
    const s = 0.9 + ((h >>> 20) % 8) * 0.1

    if (y < 880) {
      out.push(`<use href="#pine" transform="translate(${x},${r1(y)}) scale(${r1(s * 10) / 10})"/>`)
    }
  }
  for (let i = 0; i < 9; i += 1) {
    const x = 1460 + i * 18 + (hash(i + 7) % 10)
    out.push(`<use href="#pine" transform="translate(${x},${VALLEY_Y + 8 + (i % 3) * 14}) scale(0.9)"/>`)
  }

  return out.join('')
}

const stars = (): string =>
  Array.from({ length: 70 }, (_, i) => {
    const h = hash(i + 41)
    const x = h % 1600
    const y = (h >>> 11) % 520

    return `<circle cx="${x}" cy="${y}" r="${1 + ((h >>> 21) % 3) * 0.5}"${i % 4 === 0 ? ' class="tw"' : ''}/>`
  }).join('')

// Falling snow: two copies one screen apart, moved down one screen, so it loops.
const snow = (count: number): string =>
  Array.from({ length: count }, (_, i) => {
    const h = hash(i + 900)

    return `<circle cx="${h % 1600}" cy="${(h >>> 11) % 900}" r="${1 + ((h >>> 22) % 3) * 0.6}"/>`
  }).join('')

// One skier: skis along the slope, poles, a coloured jacket.
const skier = (jacket: string): string =>
  `<g transform="rotate(32)"><path d="M-14,0 H16" stroke="#2a2f45" stroke-width="2.4" stroke-linecap="round"/>` +
  `<path d="M-2,-2 L-4,-12 L2,-22 M-4,-12 L4,-13 M2,-20 L-10,-8 M2,-20 L12,-6" stroke="#2a2f45" stroke-width="1.6" fill="none"/>` +
  `<path d="M-5,-2 L-3,-12 L3,-12 L2,-2 Z" fill="#3d5a80"/><path d="M-3,-12 L3,-12 L4,-24 L-3,-24 Z" fill="${jacket}"/>` +
  `<circle cx="1" cy="-28" r="4" fill="#f1c9a5"/><path d="M-3,-29 Q1,-35 5,-29 Z" fill="${jacket}"/></g>`

// Each skier glides down its own lane.
const SKIERS = [
  { jacket: '#d7263d', from: 360, to: 1000, lane: 14, time: 28, delay: 0 },
  { jacket: '#e3b23c', from: 420, to: 1040, lane: 40, time: 36, delay: -14 },
  { jacket: '#2e8b57', from: 330, to: 960, lane: 66, time: 44, delay: -30 },
]

const skiers = (): { css: string; svg: string } =>
  SKIERS.map((s, i) => {
    const stops = [0, 0.25, 0.5, 0.75, 1].map(f => {
      const x = s.from + (s.to - s.from) * f
      // A gentle swing left and right, like turns.
      const swing = f === 0 || f === 1 ? 0 : (f * 4) % 2 === 1 ? 10 : -10

      return { f, x: r1(x), y: r1(surface(x) + s.lane + swing) }
    })
    const frames = stops
      .map(p => `${Math.round(p.f * 92)}%{transform:translate(${p.x}px,${p.y}px)}`)
      .join('')
    const last = stops[4] as { x: number; y: number }
    // With motion off, each skier rests at its own spot on the slope.
    const rest = stops[1 + i] as { x: number; y: number }

    return {
      css: `@keyframes s${i}{${frames}100%{transform:translate(${last.x}px,${last.y}px)}0%{opacity:0}4%,88%{opacity:1}92%,100%{opacity:0}}` +
        `.s${i}{animation:s${i} ${s.time}s linear infinite;animation-delay:${s.delay}s}`,
      svg: `<g class="s${i}" transform="translate(${rest.x},${rest.y})">${skier(s.jacket)}</g>`,
    }
  }).reduce((all, s) => ({ css: all.css + s.css, svg: all.svg + s.svg }), { css: '', svg: '' })

// Curving ski tracks on the piste.
const tracks = (): string =>
  [10, 38, 62]
    .map(lane => {
      // Each turn bends to the other side of the lane.
      const turns = Array.from({ length: 8 }, (_, i) => {
        const x = 330 + (i + 1) * 85
        const mid = x - 42

        return `Q${mid},${r1(surface(mid) + lane + (i % 2 === 0 ? -16 : 16))} ${x},${r1(surface(x) + lane)}`
      })

      return `<path d="M330,${r1(surface(330) + lane)} ${turns.join(' ')}"/>`
    })
    .join('')

// Floodlights along the piste, with a warm pool of light on the snow.
const lamps = (): string =>
  [440, 640, 840]
    .map(x => {
      const y = r1(surface(x) + 2)

      return `<ellipse cx="${x + 20}" cy="${r1(y + 40)}" rx="110" ry="46" fill="url(#pool)"/>` +
        `<path d="M${x},${y + 4} V${y - 70}" stroke="#4a5068" stroke-width="3"/>` +
        `<circle cx="${x}" cy="${y - 72}" r="22" fill="url(#bulb)" class="gl"/><circle cx="${x}" cy="${y - 72}" r="4" fill="#fff4c2"/>`
    })
    .join('')

// The hut in the valley: snow on the roof, warm windows, smoke, skis by the door.
const HUT = `<g transform="translate(1250,${VALLEY_Y})">
<ellipse cx="90" cy="6" rx="150" ry="20" fill="url(#pool)"/>
<rect x="128" y="-150" width="20" height="60" fill="#8c3b2e"/>
<g class="smoke" fill="#c7d0d8"><circle cx="138" cy="-165" r="9"/><circle cx="146" cy="-190" r="12"/><circle cx="156" cy="-220" r="15"/></g>
<rect x="10" y="-90" width="160" height="92" fill="#7a4a2a"/>
<path d="M10,-66 H170 M10,-42 H170 M10,-18 H170" stroke="#5e3820" stroke-width="2"/>
<path d="M-12,-86 L90,-156 L192,-86 Z" fill="#a33a3a"/>
<path d="M-16,-84 L90,-160 L196,-84 L186,-80 Q140,-90 90,-140 Q40,-90 -6,-78 Z" fill="#e6eef5"/>
<rect x="28" y="-70" width="34" height="30" fill="#ffd36b" class="win"/><rect x="118" y="-70" width="34" height="30" fill="#ffd36b" class="win"/>
<path d="M45,-70 V-40 M28,-55 H62 M135,-70 V-40 M118,-55 H152" stroke="#4a2c14" stroke-width="3"/>
<rect x="74" y="-62" width="30" height="64" fill="#3a2212"/><circle cx="98" cy="-30" r="2" fill="#e3b23c"/>
<path d="M182,0 L192,-70 M190,0 L200,-70" stroke="#d7263d" stroke-width="4" stroke-linecap="round"/>
<path d="M4,6 Q90,-4 176,6 L190,14 H-10 Z" fill="#e6eef5"/>
</g>`

// The groomer that smooths the slope at night, its lamps lighting the snow ahead.
const groomer = (): string => {
  const x = 700
  const y = r1(surface(x) + 30)

  return `<g class="groomer" transform="translate(${x},${y}) rotate(33)">
<ellipse cx="-70" cy="0" rx="70" ry="16" fill="url(#pool)"/>
<rect x="-26" y="-6" width="64" height="12" rx="6" fill="#2a2f45"/>
<rect x="-14" y="-30" width="40" height="24" rx="3" fill="#d7263d"/><rect x="-10" y="-27" width="16" height="12" fill="#9fd8ef"/>
<path d="M38,-2 H52 V6 H38 Z" fill="#8d96a6"/><circle cx="-24" cy="-14" r="5" fill="#fff4c2" class="gl"/></g>`
}

export const backdrop: Backdrop = input => {
  const mode = modeAt(input.local)
  const running = mode !== 'closed'
  const flakes = 30 + Math.round(input.fill * 0.9)
  const ski = running ? skiers() : { css: '', svg: '' }

  const style = [
    '.tw{animation:tw 7s ease-in-out infinite alternate}@keyframes tw{to{opacity:.3}}',
    '.lift{animation:lift 10s linear infinite}',
    `@keyframes lift{to{transform:translate(${DX}px,${DY}px)}}`,
    '.fall{animation:fall 60s linear infinite}@keyframes fall{to{transform:translate(60px,900px)}}',
    '.win{animation:win 6s ease-in-out infinite alternate}@keyframes win{to{fill:#ffc24a}}',
    '.gl{animation:gl 5s ease-in-out infinite alternate}@keyframes gl{to{opacity:.75}}',
    '.smoke circle{opacity:.35;animation:puff 9s ease-in-out infinite alternate}@keyframes puff{to{transform:translate(8px,-10px);opacity:.15}}',
    ski.css,
    '@media (prefers-reduced-motion: reduce){.tw,.lift,.fall,.win,.gl,.smoke circle,.s0,.s1,.s2{animation:none}}',
  ].join('')

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1600 900" preserveAspectRatio="xMidYMid slice">
<defs>
<linearGradient id="sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#0d1226"/><stop offset=".7" stop-color="#262f4a"/><stop offset="1" stop-color="#303a58"/></linearGradient>
<linearGradient id="snow" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#b4c0d3"/><stop offset="1" stop-color="#7a87a2"/></linearGradient>
<radialGradient id="moon"><stop offset=".35" stop-color="#fff4c2" stop-opacity=".35"/><stop offset="1" stop-color="#fff4c2" stop-opacity="0"/></radialGradient>
<radialGradient id="bulb"><stop offset="0" stop-color="#ffd36b" stop-opacity=".9"/><stop offset="1" stop-color="#ffd36b" stop-opacity="0"/></radialGradient>
<radialGradient id="pool"><stop offset="0" stop-color="#ffd36b" stop-opacity=".4"/><stop offset="1" stop-color="#ffd36b" stop-opacity="0"/></radialGradient>
<g id="pine"><path d="M0,-46 L13,-20 H7 L17,0 H-17 L-7,-20 H-13 Z" fill="#1f5c3a"/><path d="M0,-46 L6,-34 L0,-31 L-6,-34 Z M-13,-20 L-7,-24 L0,-20 L7,-24 L13,-20 Z" fill="#e6eef5" opacity=".85"/><rect x="-2" y="0" width="4" height="6" fill="#5a3a1f"/></g>
<g id="chair"><path d="M0,0 V22 M-15,22 H15 V34 M-15,22 V30" stroke="#8d96a6" stroke-width="2" fill="none"/><path d="M-15,30 H15" stroke="#d7263d" stroke-width="4"/></g>
</defs>
<style>${style}</style>
<rect width="1600" height="900" fill="url(#sky)"/>
<g fill="#fff4c2">${stars()}</g>
<circle cx="1340" cy="130" r="120" fill="url(#moon)"/><circle cx="1340" cy="130" r="40" fill="#fff4c2"/><circle cx="1328" cy="120" r="7" fill="#efe2a8"/><circle cx="1352" cy="142" r="5" fill="#efe2a8"/>
<path d="${range(640, 220, 0.006, 0.013)}" fill="#2a3350"/>
<path d="${range(720, 170, 0.009, 0.004)}" fill="#343e5a"/>
<path d="${slopePath()}" fill="url(#snow)"/>
<g fill="none" stroke="#dfe7f0" stroke-width="2" opacity=".45">${tracks()}</g>
${mode === 'evening' ? lamps() : ''}
<g>${pines()}</g>
<g stroke="#5a6478" stroke-width="5" fill="none">${towers()}</g>
<path d="M${TOP.x},${TOP.y} L${BASE.x},${BASE.y}" stroke="#8d96a6" stroke-width="2"/>
<g${running ? ' class="lift"' : ''}>${chairs()}</g>
<rect x="${TOP.x - 26}" y="${r1(TOP.y - 14)}" width="44" height="${r1(surface(TOP.x) - TOP.y + 18)}" fill="#5a6478"/>
<rect x="${BASE.x - 10}" y="${BASE.y - 14}" width="50" height="${VALLEY_Y - BASE.y + 18}" fill="#5a6478"/>
${ski.svg}
${running ? '' : groomer()}
${HUT}
<g fill="#e6eef5" opacity=".7"><g class="fall">${snow(flakes)}<g transform="translate(-60,-900)">${snow(flakes)}</g></g></g>
</svg>`
}

// What the desktop backdrop shows, for screen readers.
export const alt = 'Skiing: a snowy slope at night with a chair lift, skiers and a warm hut in the valley'
