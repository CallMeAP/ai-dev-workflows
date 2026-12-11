import { hash } from '../cells'
import { blocOf, CONCRETE, dayPart, FIRE, FLASH, FLASH_HOT, LAMP, mix, STEEL, TRACER_GEC } from '../palette'
import type { DayPart } from '../palette'
import type { SceneBackdrop } from '../scene'

// Naphtha Flats on the desktop: a low-poly oil plain under a hot haze. The bluff
// with the refinery and its flare stack on the left; pumpjacks, the pipeline and
// the wellheads on the right. A jet high up when calm; from contact on, low passes
// with flares, AA from the bluff, burning wellheads with smoke columns.

export const ALT =
  'Low-poly oil plain under a hot haze: a refinery on a bluff on the left, nodding pumpjacks and burning wellheads on the right, a jet in a low pass dropping flares.'

const SKIES: Record<DayPart, readonly [string, string, string]> = {
  day: ['#4a5056', '#7d7a70', '#b8a47e'],
  dusk: ['#22222a', '#5a4038', '#b06c40'],
  night: ['#0b0c0f', '#16181c', '#2e2a26'],
}
const STEPPE = ['#b39b6a', '#9c8659', '#7e6c48'] as const
const BLUFF = ['#8a7556', '#6f5e45'] as const
const POPLAR = '#3e4a33'

const r1 = (n: number): string => (Math.round(n * 10) / 10).toString()

const shade = (color: string, part: DayPart): string =>
  part === 'night' ? mix(color, '#0b0c0e', 0.6) : part === 'dusk' ? mix(color, '#3a2a20', 0.25) : color

const facets = (x0: number, x1: number, y0: number, y1: number, count: number, colors: readonly string[], seed: number): string => {
  const step = (x1 - x0) / count
  const jitter = (i: number): number => y0 + ((hash(seed + i * 7) % 13) - 6)
  let out = ''
  for (let i = 0; i < count; i += 1) {
    const a = x0 + i * step
    const b = a + step
    out += `<path d="M${r1(a)} ${r1(jitter(i))}L${r1(b)} ${r1(jitter(i + 1))}L${r1(a)} ${y1}Z" fill="${colors[hash(seed + i * 3) % colors.length]}"/>`
    out += `<path d="M${r1(b)} ${r1(jitter(i + 1))}L${r1(b)} ${y1}L${r1(a)} ${y1}Z" fill="${colors[hash(seed + i * 5 + 1) % colors.length]}"/>`
  }
  return out
}

// A jet facing right: swept wings, twin tails, a small bloc mark.
const jet = (accent: string, light: string, dark: string): string =>
  `<polygon points="60,0 -60,-8 -100,-10 -90,4 -40,8" fill="${light}"/>` +
  `<polygon points="-20,-2 -70,-40 -50,-40 10,-2" fill="${dark}"/>` +
  `<polygon points="-78,-8 -100,-34 -88,-34 -66,-8" fill="${dark}"/>` +
  `<rect x="-40" y="-6" width="18" height="5" fill="${accent}"/>`

// A pumpjack: frame, motor, and a walking beam that nods about its pivot.
const pumpjack = (x: number, y: number, delay: number, frame: string, beam: string): string =>
  `<g transform="translate(${x} ${y})"><polygon points="-30,0 -6,-60 6,-60 30,0 18,0 0,-46 -18,0" fill="${frame}"/>` +
  `<rect x="22" y="-16" width="26" height="16" fill="${frame}"/>` +
  `<g class="pj" style="animation-delay:-${delay}s"><polygon points="-60,-64 60,-62 60,-56 -60,-58" fill="${beam}"/><polygon points="-72,-70 -58,-70 -58,-44 -72,-50" fill="${beam}"/></g></g>`

export const backdrop: SceneBackdrop = input => {
  const { intensity, local } = input
  const part = dayPart(local)
  const sky = SKIES[part]
  const night = part === 'night'
  const s = (c: string): string => shade(c, part)
  const pax = blocOf('pax')
  const gec = blocOf('gec')

  const puffs = (x: number, y: number, n: number, cls: string): string =>
    Array.from({ length: n }, (_, i) => `<circle class="${cls}" style="animation-delay:-${(i * 10) / n}s" cx="${x + (hash(x + i * 13) % 41) - 20}" cy="${y + (hash(x + i * 7) % 21) - 10}" r="${22 + i * 5}"/>`).join('')

  // Burning wellheads on the right, one more per mood.
  const wells = [1180, 1340, 1480].slice(0, [0, 1, 2, 3][intensity] as number)
  const fires = wells
    .map(
      (x, k) =>
        `<g transform="translate(${x} 700)"><rect x="-8" y="-14" width="16" height="14" fill="${s(STEEL[3])}"/><polygon class="fi" style="animation-delay:-${k}s" points="-22,-12 -6,-70 4,-40 12,-86 24,-12" fill="${FIRE}"/><polygon points="-10,-12 2,-44 12,-12" fill="${FLASH_HOT}"/>${night ? `<circle cy="-30" r="70" fill="${FIRE}" opacity=".12"/>` : ''}</g>${puffs(x, 600, 5, 'bs')}`,
    )
    .join('')

  const pumps = [1060, 1240, 1420, 1560]
    .filter(x => !wells.some(w => Math.abs(w - x) < 70))
    .map((x, k) => pumpjack(x, 730, k * 1.3, s(STEEL[3]), s(STEEL[4])))
    .join('')

  // AA from the bluff, from contact on.
  const lanes = [0, 2, 4, 6][intensity] as number
  const aa = Array.from({ length: lanes }, (_, k) => {
    const tx = 700 + (hash(k * 5) % 7) * 110
    const ty = 140 + (hash(k * 3 + 1) % 5) * 40
    return `<path class="tr" style="animation-delay:-${(hash(k + 2) % 30) / 10}s" d="M${400 + k * 14} 470L${tx} ${ty}" stroke="${TRACER_GEC}" stroke-width="3" stroke-dasharray="36 1200"/>`
  }).join('')
  const flak =
    intensity >= 2
      ? [0, 1, 2].map(k => `<g class="fk" style="animation-delay:-${k * 2}s" transform="translate(${880 + k * 170} ${180 + k * 30})"><circle r="16" fill="${FLASH_HOT}"/><circle r="30" fill="#4a4b45" opacity=".5"/></g>`).join('')
      : ''

  // Flares fanning out behind a low pass.
  const flares = (cls: string): string =>
    Array.from({ length: 6 }, (_, k) => `<circle class="${cls}" style="animation-delay:-${k * 0.25}s" cx="${-40 - k * 30}" cy="${10 + (k % 2) * 8}" r="6" fill="${FLASH}"/>`).join('')
  const low =
    intensity >= 1
      ? `<g class="lp"><g transform="scale(1.4)">${jet(pax.accent, s(STEEL[5]), s(STEEL[4]))}</g>${flares('fa')}</g>`
      : ''
  const chase = intensity >= 2 ? `<g class="lq"><g transform="scale(-1.3 1.3)">${jet(gec.accent, s(STEEL[5]), s(STEEL[4]))}</g></g>` : ''
  const high = `<g class="hj"><path d="M-300 0H-20" stroke="#e8e4da" stroke-width="3" opacity=".55"/><g transform="scale(.4)">${jet(pax.accent, s(STEEL[5]), s(STEEL[4]))}</g></g>`
  const strike =
    intensity === 3
      ? `<g class="fl" transform="translate(1290 690)"><polygon points="0,-44 11,-11 40,-13 15,6 24,36 0,17 -24,36 -15,6 -40,-13 -11,-11" fill="${FLASH_HOT}"/><circle r="13" fill="${FLASH}"/></g>`
      : ''
  const poplars = Array.from({ length: 22 }, (_, i) => {
    const x = 560 + i * 48 + (hash(i) % 20)
    const h = 40 + (hash(i * 3) % 30)
    return `<polygon points="${x - 8},620 ${x},${620 - h} ${x + 8},620" fill="${s(POPLAR)}"/>`
  }).join('')

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1600 900" preserveAspectRatio="xMidYMid slice">
<defs>
<linearGradient id="sk" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${sky[0]}"/><stop offset=".6" stop-color="${sky[1]}"/><stop offset="1" stop-color="${sky[2]}"/></linearGradient>
<linearGradient id="hz" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#3a3b36" stop-opacity="0"/><stop offset="1" stop-color="${s('#3a3b36')}" stop-opacity="${r1(intensity * 0.12)}"/></linearGradient>
</defs>
<style>
.fi{transform-box:fill-box;transform-origin:50% 100%;animation:fi 2.4s ease-in-out infinite alternate}
.bs{fill:${s('#2a2b27')};opacity:0;transform-box:fill-box;transform-origin:50% 50%;animation:bs 10s linear infinite}
.sm{fill:${s('#8f9188')};opacity:0;transform-box:fill-box;transform-origin:50% 50%;animation:bs 9s linear infinite}
.pj{transform-box:view-box;transform-origin:0 -60px;animation:pj 3s ease-in-out infinite alternate}
.tr{animation:tr 3s linear infinite}
.fk{opacity:0;animation:fk 6s linear infinite}
.fl{opacity:0;animation:fk 6s linear infinite}
.lp{transform:translate(330px,380px);animation:lp 14s linear -2.5s infinite}
.lq{transform:translate(1300px,260px);animation:lq 18s linear -3s infinite}
.fa{opacity:0;animation:fa 14s linear infinite}
.hj{transform:translate(1200px,120px);animation:hj 60s linear infinite}
.st{transform-box:fill-box;transform-origin:50% 100%;animation:fi 2s ease-in-out infinite alternate}
@keyframes fi{to{transform:scaleY(.72)}}
@keyframes bs{0%{opacity:0;transform:translate(0,0)}12%{opacity:.7}100%{opacity:0;transform:translate(110px,-420px) scale(2.4)}}
@keyframes pj{from{transform:rotate(-9deg)}to{transform:rotate(9deg)}}
@keyframes tr{from{stroke-dashoffset:0}to{stroke-dashoffset:-1200}}
@keyframes fk{0%,40%{opacity:0}42%{opacity:1}56%,100%{opacity:0}}
@keyframes lp{0%{transform:translate(-300px,380px)}30%,100%{transform:translate(1900px,330px)}}
@keyframes lq{0%{transform:translate(1900px,300px)}25%,100%{transform:translate(-300px,260px)}}
@keyframes fa{0%,10%{opacity:0;transform:translate(0,0)}12%{opacity:1}30%{opacity:0;transform:translate(-60px,120px)}100%{opacity:0}}
@keyframes hj{from{transform:translate(1900px,120px)}to{transform:translate(-300px,100px)}}
@media (prefers-reduced-motion: reduce){.fi,.pj,.tr,.lp,.lq,.hj,.st{animation:none}.bs,.sm,.fk,.fl,.fa{animation:none;opacity:0}}
</style>
<rect width="1600" height="900" fill="url(#sk)"/>
${high}
${flak}
${aa}
${chase}
${low}
<rect y="420" width="1600" height="240" fill="url(#hz)"/>
${poplars}
${facets(0, 1600, 620, 760, 22, [s(STEPPE[1]), s(STEPPE[2]), s(mix(STEPPE[1], STEPPE[0], 0.4))], 17)}
${facets(0, 1600, 760, 900, 18, [s(STEPPE[0]), s(STEPPE[1]), s(mix(STEPPE[0], STEPPE[2], 0.3))], 43)}
<polygon points="0,480 380,470 440,520 520,620 0,640" fill="${s(BLUFF[1])}"/>
<polygon points="0,470 380,462 400,490 0,500" fill="${s(BLUFF[0])}"/>
<g fill="${s(CONCRETE[1])}"><rect x="150" y="330" width="22" height="140"/><rect x="190" y="300" width="26" height="170"/><rect x="236" y="350" width="20" height="120"/><rect x="140" y="400" width="130" height="10"/></g>
<g fill="${s(CONCRETE[0])}"><rect x="290" y="430" width="44" height="34"/><rect x="342" y="436" width="40" height="28"/><rect x="290" y="424" width="44" height="6" fill="${s(CONCRETE[2])}"/></g>
<rect x="72" y="260" width="8" height="210" fill="${s(STEEL[4])}"/>
<polygon class="st" points="64,262 74,214 80,236 86,206 92,262" fill="${FIRE}"/>
${night ? `<circle cx="78" cy="240" r="60" fill="${FIRE}" opacity=".15"/><g fill="${LAMP}"><rect x="196" y="380" width="6" height="6"/><rect x="156" y="420" width="6" height="6"/></g>` : ''}
${puffs(80, 200, 3, 'sm')}
<g stroke="${s('#8c897d')}" stroke-width="8"><path d="M520 700L1600 690"/></g>
<g fill="${s('#6b685f')}">${Array.from({ length: 12 }, (_, i) => `<rect x="${540 + i * 90}" y="700" width="6" height="20"/>`).join('')}</g>
${pumps}
${fires}
${strike}
</svg>`
}
