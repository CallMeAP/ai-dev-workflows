import { hash } from '../cells'
import type { Backdrop } from '../types'

// Calm winter on the desktop: a log hut low on the right, warm windows, smoke
// drifting from the chimney, far mountains, pines, stars and a crescent moon.
// The middle stays dark and quiet for the chat. More context, deeper snow and
// more flakes.

const SNOW = '#e6eef5'
const WARM = '#ffd36b'

const r1 = (n: number): string => (Math.round(n * 10) / 10).toString()

// Stars in the upper sky; every fourth one twinkles.
const stars = (): string =>
  Array.from({ length: 120 }, (_, i) => {
    const h = hash(i * 7 + 101)
    const x = h % 1600
    const y = ((h >>> 11) % 520) + 10
    const r = 0.8 + ((h >>> 21) % 4) * 0.4
    const cls = i % 4 === 0 ? ` class="tw t${i % 3}"` : ''

    return `<circle cx="${x}" cy="${y}" r="${r1(r)}"${cls}/>`
  }).join('')

// A mountain range as one path: peaks at hashed spots along a base line.
const range = (seed: number, base: number, tall: number, count: number): string => {
  const points: string[] = [`M0 ${base}`]
  for (let i = 0; i <= count; i += 1) {
    const h = hash(seed + i * 17)
    const x = (i * 1600) / count + ((h % 60) - 30)
    const peak = base - tall * (0.45 + ((h >>> 8) % 55) / 100)
    const valley = base - tall * (0.15 + ((h >>> 16) % 20) / 100)
    points.push(`L${r1(x)} ${r1(peak)}`, `L${r1(x + 1600 / count / 2)} ${r1(valley)}`)
  }

  return `${points.join('')}L1600 ${base}V900H0Z`
}

// Snow caps for a range: a small triangle at the top of each peak.
const caps = (seed: number, base: number, tall: number, count: number): string =>
  Array.from({ length: count + 1 }, (_, i) => {
    const h = hash(seed + i * 17)
    const x = (i * 1600) / count + ((h % 60) - 30)
    const peak = base - tall * (0.45 + ((h >>> 8) % 55) / 100)
    const w = 1600 / count / 2
    const drop = 34

    return `M${r1(x)} ${r1(peak)}L${r1(x + w * 0.42)} ${r1(peak + drop * 0.9)}L${r1(x + w * 0.2)} ${r1(peak + drop * 0.7)}L${r1(x)} ${r1(peak + drop)}L${r1(x - w * 0.2)} ${r1(peak + drop * 0.75)}L${r1(x - w * 0.42)} ${r1(peak + drop * 0.9)}Z`
  }).join('')

// Pines: x, foot y, scale, near (bright) or far (dark).
const PINES: [number, number, number, boolean][] = [
  [40, 790, 1.5, true], [120, 760, 1.1, true], [185, 800, 1.7, true], [270, 740, 0.8, false],
  [330, 750, 0.9, false], [420, 735, 0.6, false], [480, 742, 0.7, false], [990, 735, 0.6, false],
  [1040, 742, 0.8, false], [1010, 770, 1.1, true], [1450, 745, 1.0, true], [1500, 780, 1.4, true],
  [1570, 760, 1.2, true], [1540, 820, 1.8, true], [70, 860, 1.9, true],
]

// Near pines move up with the snow, like the hut.
const pines = (depth: number): string =>
  PINES.map(([x, y, s, near]) => `<use href="#${near ? 'pine' : 'far'}" transform="translate(${x} ${near ? y - depth : y}) scale(${s})"/>`).join('')

// A tile of snowflakes for the falling snow; denser as the context fills.
const flakes = (seed: number, size: number, count: number, radius: number): string =>
  Array.from({ length: count }, (_, i) => {
    const h = hash(seed + i * 13)

    return `<circle cx="${h % size}" cy="${(h >>> 10) % size}" r="${r1(radius * (0.6 + ((h >>> 20) % 5) / 10))}"/>`
  }).join('')

export const backdrop: Backdrop = ({ fill, local }) => {
  // Late at night only the right window is still lit.
  const late = local !== null && local.hour < 6
  const depth = Math.round(fill * 0.5)
  const ground = 760 - depth
  const many = 6 + Math.round(fill / 8)

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1600 900" preserveAspectRatio="xMidYMid slice">
<defs>
<linearGradient id="sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#0b1024"/><stop offset=".5" stop-color="#1b2138"/><stop offset=".75" stop-color="#303a58"/></linearGradient>
<radialGradient id="glow"><stop offset="0" stop-color="${WARM}" stop-opacity=".55"/><stop offset="1" stop-color="${WARM}" stop-opacity="0"/></radialGradient>
<radialGradient id="pool"><stop offset="0" stop-color="#ffcf7a" stop-opacity=".45"/><stop offset="1" stop-color="#ffcf7a" stop-opacity="0"/></radialGradient>
<radialGradient id="halo"><stop offset="0" stop-color="#fff4c2" stop-opacity=".18"/><stop offset="1" stop-color="#fff4c2" stop-opacity="0"/></radialGradient>
<mask id="moon"><circle cx="230" cy="150" r="44" fill="#fff"/><circle cx="252" cy="136" r="40" fill="#000"/></mask>
<symbol id="pine" overflow="visible"><path d="M0 -150L-26 -96H-12L-40 -48H-20L-52 0H52L20 -48H40L12 -96H26Z" fill="#1f5c3a"/><path d="M0 -150L-14 -121L0 -126L14 -121ZM-26 -96L-6 -102L12 -96L-2 -91ZM-40 -48L-14 -55L12 -50L40 -48L10 -43Z" fill="${SNOW}" opacity=".85"/><rect x="-5" y="0" width="10" height="14" fill="#3a2212"/></symbol>
<symbol id="far" overflow="visible"><path d="M0 -110L-22 -70H-10L-34 -34H-16L-42 0H42L16 -34H34L10 -70H22Z" fill="#17304a"/><path d="M0 -110L-11 -88L0 -92L11 -88Z" fill="#9fb3c8" opacity=".6"/></symbol>
<filter id="soft" x="-1" y="-1" width="3" height="3"><feGaussianBlur stdDeviation="5"/></filter>
<pattern id="fa" width="400" height="400" patternUnits="userSpaceOnUse"><g fill="${SNOW}" opacity=".45">${flakes(7, 400, many, 1.8)}</g></pattern>
<pattern id="fb" width="530" height="530" patternUnits="userSpaceOnUse"><g fill="${SNOW}" opacity=".7">${flakes(911, 530, Math.ceil(many / 2), 2.8)}</g></pattern>
</defs>
<style>
.tw{animation:tw 7s ease-in-out infinite alternate}.t1{animation-delay:-2.5s}.t2{animation-delay:-5s}
@keyframes tw{to{opacity:.3}}
.sm{transform-box:fill-box;transform-origin:center;animation:sm 18s linear infinite;opacity:0}
@keyframes sm{0%{transform:translate(0,0) scale(.5);opacity:0}12%{opacity:.4}100%{transform:translate(90px,-260px) scale(2.6);opacity:0}}
.gl{animation:gl 6s ease-in-out infinite alternate}
@keyframes gl{to{opacity:.7}}
.fa{animation:fa 60s linear infinite}.fb{animation:fb 40s linear infinite}
@keyframes fa{to{transform:translate(40px,400px)}}
@keyframes fb{to{transform:translate(-30px,530px)}}
.rest{display:none}
@media (prefers-reduced-motion: reduce){.tw,.gl,.fa,.fb{animation:none}.sm{display:none}.rest{display:inline}}
</style>
<rect width="1600" height="900" fill="url(#sky)"/>
<g fill="#fff4c2">${stars()}</g>
<circle cx="230" cy="150" r="120" fill="url(#halo)"/>
<rect x="180" y="100" width="100" height="100" fill="#fff4c2" mask="url(#moon)"/>
<path d="${range(3, 660, 230, 7)}" fill="#232b45"/>
<path d="${caps(3, 660, 230, 7)}" fill="#8d9bb8" opacity=".35"/>
<path d="${range(51, 700, 150, 11)}" fill="#1c233a"/>
<path d="${caps(51, 700, 150, 11)}" fill="#8d9bb8" opacity=".22"/>
<path d="M0 ${ground - 20}C300 ${ground - 60} 600 ${ground - 10} 900 ${ground - 30}S1400 ${ground - 70} 1600 ${ground - 40}V900H0Z" fill="#c9d6e3"/>
${pines(depth)}
<g>
<rect x="1090" y="${ground - 120}" width="280" height="122" fill="#7a4a2a"/>
<g stroke="#5e3a20" stroke-width="3">${Array.from({ length: 8 }, (_, i) => `<line x1="1090" x2="1370" y1="${ground - 106 + i * 15}" y2="${ground - 106 + i * 15}"/>`).join('')}</g>
<circle cx="1150" cy="${ground - 66}" r="${late ? 0 : 70}" fill="url(#glow)" class="gl"/>
<circle cx="1310" cy="${ground - 66}" r="70" fill="url(#glow)" class="gl"/>
<rect x="1296" y="${ground - 230}" width="30" height="70" fill="#8d96a6"/>
<rect x="1290" y="${ground - 236}" width="42" height="10" rx="4" fill="${SNOW}"/>
<path d="M1060 ${ground - 112}L1230 ${ground - 210}L1400 ${ground - 112}Z" fill="#a33a3a"/>
<path d="M1050 ${ground - 110}L1230 ${ground - 218}L1410 ${ground - 110}L1398 ${ground - 102}L1230 ${ground - 196}L1062 ${ground - 102}Z" fill="${SNOW}"/>
<path d="M1062 ${ground - 102}L1066 ${ground - 90}L1070 ${ground - 104}M1120 ${ground - 120}L1123 ${ground - 108}L1126 ${ground - 121}M1340 ${ground - 121}L1343 ${ground - 106}L1346 ${ground - 120}M1394 ${ground - 104}L1397 ${ground - 92}L1400 ${ground - 103}" fill="#cfe3f0"/>
<rect x="1124" y="${ground - 90}" width="52" height="46" fill="${late ? '#3a2a1a' : WARM}"/>
<rect x="1284" y="${ground - 90}" width="52" height="46" fill="${WARM}" opacity="${late ? 0.75 : 1}"/>
<g stroke="#4a2c14" stroke-width="4" fill="none"><rect x="1124" y="${ground - 90}" width="52" height="46"/><rect x="1284" y="${ground - 90}" width="52" height="46"/><path d="M1150 ${ground - 90}V${ground - 44}M1124 ${ground - 67}H1176M1310 ${ground - 90}V${ground - 44}M1284 ${ground - 67}H1336"/></g>
<rect x="1210" y="${ground - 92}" width="42" height="92" fill="#3a2212"/>
<circle cx="1244" cy="${ground - 44}" r="3" fill="#e3b23c"/>
<circle cx="1268" cy="${ground - 76}" r="26" fill="url(#glow)" class="gl"/>
<rect x="1263" y="${ground - 84}" width="10" height="14" rx="2" fill="#e3b23c"/>
<g fill="#5a3a1f"><rect x="1030" y="${ground - 46}" width="54" height="46"/></g>
<g fill="#c08a52">${Array.from({ length: 9 }, (_, i) => `<circle cx="${1039 + (i % 3) * 18}" cy="${ground - 38 + Math.floor(i / 3) * 15}" r="7"/>`).join('')}</g>
<rect x="1026" y="${ground - 52}" width="62" height="8" rx="4" fill="${SNOW}"/>
</g>
<g fill="#c7d0d8" filter="url(#soft)">
${Array.from({ length: 6 }, (_, i) => `<circle class="sm" style="animation-delay:-${i * 3}s" cx="1311" cy="${ground - 250}" r="16"/>`).join('')}
<g class="rest"><circle cx="1318" cy="${ground - 268}" r="14" opacity=".4"/><circle cx="1336" cy="${ground - 318}" r="22" opacity=".28"/><circle cx="1364" cy="${ground - 380}" r="30" opacity=".16"/></g>
</g>
<path d="M0 ${ground + 10}C260 ${ground - 20} 520 ${ground + 30} 820 ${ground + 8}S1300 ${ground - 4} 1600 ${ground + 14}V900H0Z" fill="${SNOW}"/>
<ellipse cx="1230" cy="${ground + 40}" rx="230" ry="40" fill="url(#pool)"/>
<g fill="#aab4c0" opacity=".7">${Array.from({ length: 12 }, (_, i) => `<ellipse cx="${1236 - i * 34 + (i % 2) * 10}" cy="${ground + 30 + i * 9}" rx="5" ry="3"/>`).join('')}</g>
<g transform="translate(1440 ${ground + 4}) rotate(-14)"><rect x="0" y="-60" width="8" height="64" rx="3" fill="#8b5a2b"/><rect x="18" y="-60" width="8" height="64" rx="3" fill="#8b5a2b"/><rect x="-4" y="-46" width="34" height="6" fill="#d7263d"/></g>
<rect class="fa" x="0" y="-400" width="1600" height="1300" fill="url(#fa)"/>
<rect class="fb" x="0" y="-530" width="1600" height="1430" fill="url(#fb)"/>
</svg>`
}

// What the desktop backdrop shows, for screen readers.
export const alt =
  'A log hut on a snowy mountainside at night: warm lit windows, a lantern by the door, smoke drifting from the chimney, pines, far snowy peaks, a crescent moon, stars and softly falling snow'
