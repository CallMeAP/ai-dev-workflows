import { hash } from '../cells'
import { LAMP } from '../palette'
import type { SceneBackdrop } from '../scene'

// The fish plant raid on the desktop: the lagoon arm under the moon, the causeway on
// the far shore, the old fish plant on the right with its sawtooth sheds, chimney and
// quay lamps. A black PAX inflatable with four crew glides towards the slip, a thin
// wake behind it. More context adds a sentry's torch, a roof searchlight sweeping
// the water, then a flare over the arm. Night only.

export const ALT =
  'Moonlit lagoon arm on Saltspur Atoll: a low black inflatable with four crew glides towards the lit quay of the old fish plant.'

const r1 = (n: number): string => (Math.round(n * 10) / 10).toString()

export const backdrop: SceneBackdrop = input => {
  const { intensity } = input

  const stars = Array.from({ length: 60 }, (_, i) => {
    const x = hash(i * 7 + 1) % 1600
    const y = hash(i * 11 + 3) % 380
    return `<circle cx="${x}" cy="${y}" r="${i % 9 === 0 ? 1.8 : 1}" fill="#c9d2dc" opacity="${r1(0.25 + (hash(i) % 5) / 10)}"/>`
  }).join('')

  // The far shore, low tundra, and the causeway off to the left from the plant.
  const shore = `<polygon points="0,486 300,478 620,488 900,480 1000,486 1000,500 0,500" fill="#0a0f16"/>` +
    `<rect x="560" y="482" width="460" height="6" fill="#1a2330"/>` +
    Array.from({ length: 12 }, (_, i) => `<rect x="${570 + i * 38}" y="488" width="3" height="12" fill="#1a2330"/>`).join('')

  // The moon's path on the water, shimmering slowly.
  const glitter = Array.from({ length: 34 }, (_, i) => {
    const y = 510 + i * 11
    const w = 14 + i * 5 + (hash(i * 3) % 30)
    const x = 330 - w / 2 + ((hash(i * 7) % 40) - 20)
    return `<rect class="gl" style="animation-delay:-${(hash(i) % 50) / 10}s" x="${r1(x)}" y="${y}" width="${w}" height="2" fill="#aebdcc" opacity="${r1(0.55 - i * 0.012)}"/>`
  }).join('')

  // The plant: sheds with sawtooth roofs, the hall, the chimney with its red light.
  const teeth = Array.from({ length: 6 }, (_, i) => `${1000 + i * 60},400 ${1060 + i * 60},360 ${1060 + i * 60},400`).join(' ')
  const plant = `<g fill="#06090e"><rect x="1000" y="400" width="360" height="100"/><polygon points="${teeth}"/>` +
    `<rect x="1300" y="330" width="300" height="170"/><polygon points="1290,330 1600,330 1600,312 1310,312"/>` +
    `<rect x="1470" y="120" width="34" height="220"/><rect x="1464" y="112" width="46" height="12"/></g>` +
    Array.from({ length: 6 }, (_, i) => `<path d="M${1000 + i * 60} 400L${1060 + i * 60} 360" stroke="#2a3748" stroke-width="2"/>`).join('') +
    `<circle class="bc" cx="1487" cy="106" r="4" fill="#ff5a4a"/>` +
    `<rect x="1352" y="420" width="18" height="12" fill="#5a4a24" opacity=".7"/><rect x="1120" y="440" width="14" height="10" fill="#141b25"/>`

  // The quay with its lamps: warm pools and streaks on the water.
  const lamps = [1060, 1240, 1420].map((x, i) => {
    return `<rect x="${x - 2}" y="430" width="4" height="70" fill="#151b24"/>` +
      `<circle cx="${x}" cy="428" r="40" fill="${LAMP}" opacity=".08"/><circle cx="${x}" cy="428" r="6" fill="${LAMP}"/>` +
      `<ellipse cx="${x}" cy="504" rx="70" ry="8" fill="${LAMP}" opacity=".16"/>` +
      `<rect class="gl" style="animation-delay:-${i * 1.3}s" x="${x - 3}" y="520" width="6" height="${180 + i * 30}" fill="${LAMP}" opacity=".18"/>`
  }).join('')
  const quay = `<rect x="980" y="496" width="620" height="16" fill="#1a222d"/><polygon points="980,496 940,520 980,520" fill="#1a222d"/>`

  // The Wader RB-6: a low black inflatable, four crew, the outboard, a thin wake.
  const boat = `<g class="bt"><g transform="translate(560 640)">` +
    `<path d="M-360 6L-120 -2M-360 -6L-120 -10" stroke="#5d6c7c" stroke-width="1.5" opacity=".35"/>` +
    `<path d="M-140 -2Q-20 18 150 -2L182 -10Q60 -26 -130 -20Z" fill="#020305"/>` +
    `<rect x="-150" y="-36" width="16" height="30" fill="#020305"/>` +
    [-90, -30, 30, 90].map(x => `<circle cx="${x}" cy="-40" r="10" fill="#030508"/><rect x="${x - 12}" y="-32" width="24" height="16" fill="#030508"/>`).join('') +
    `<path d="M-140 -2Q-20 16 150 -2" stroke="#3a4a5c" stroke-width="2" fill="none" opacity=".5"/></g></g>`

  // From contact on, a sentry on the quay with a torch.
  const sentry = intensity >= 1
    ? `<g class="sn"><circle cx="1180" cy="458" r="7" fill="#030508"/><rect x="1172" y="466" width="16" height="32" fill="#030508"/>` +
      `<polygon points="1186,476 1100,500 1120,506" fill="${LAMP}" opacity=".3"/></g>`
    : ''

  // From a firefight on, the roof searchlight sweeps the water.
  const search = intensity >= 2
    ? `<g class="sw" style="transform-origin:1340px 318px"><polygon points="1340,318 520,700 760,820" fill="url(#sb)"/>` +
      `<ellipse cx="640" cy="760" rx="200" ry="40" fill="#dfe8f0" opacity=".14"/></g><circle cx="1340" cy="318" r="10" fill="#eef4fa"/>`
    : ''

  // Under heavy assault, a flare over the arm and its glow on the water.
  const flare = intensity >= 3
    ? `<g class="fl"><circle cx="720" cy="200" r="220" fill="#fff1c2" opacity=".07"/><circle cx="720" cy="200" r="60" fill="#fff1c2" opacity=".18"/><circle cx="720" cy="200" r="8" fill="#fffaf0"/>` +
      `<rect x="716" y="520" width="8" height="300" fill="#fff1c2" opacity=".2"/></g>`
    : ''

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1600 900" preserveAspectRatio="xMidYMid slice">
<defs>
<linearGradient id="sk" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#05080f"/><stop offset=".7" stop-color="#0e1522"/><stop offset="1" stop-color="#16202f"/></linearGradient>
<linearGradient id="wa" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#0b1520"/><stop offset="1" stop-color="#101d2b"/></linearGradient>
<linearGradient id="sb" x1="1" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#eef4fa" stop-opacity=".26"/><stop offset="1" stop-color="#dfe8f0" stop-opacity=".03"/></linearGradient>
<radialGradient id="mh"><stop offset="0" stop-color="#e6ebf2" stop-opacity=".22"/><stop offset="1" stop-color="#e6ebf2" stop-opacity="0"/></radialGradient>
</defs>
<style>
.gl{animation:gl 5s ease-in-out infinite alternate}
.bt{animation:bt 90s linear infinite}
.bc{animation:bc 4s steps(1) infinite}
.sn{animation:sn 26s ease-in-out infinite alternate}
.sw{animation:sw 18s ease-in-out infinite alternate}
.fl{animation:fl 20s linear infinite}
@keyframes gl{to{opacity:.12}}
@keyframes bt{0%{transform:translate(-460px,0)}85%,100%{transform:translate(200px,-80px)}}
@keyframes bc{50%{opacity:.2}}
@keyframes sn{to{transform:translate(160px,0)}}
@keyframes sw{from{transform:rotate(-10deg)}to{transform:rotate(12deg)}}
@keyframes fl{0%{transform:translate(0,280px);opacity:0}6%{transform:translate(0,0);opacity:1}80%{opacity:1}100%{transform:translate(50px,220px);opacity:0}}
@media (prefers-reduced-motion: reduce){.gl,.bt,.bc,.sn,.sw,.fl{animation:none}}
</style>
<rect width="1600" height="900" fill="url(#sk)"/>
${stars}
<circle cx="330" cy="150" r="140" fill="url(#mh)"/><circle cx="330" cy="150" r="34" fill="#e6ebf2"/>
<rect y="500" width="1600" height="400" fill="url(#wa)"/>
${shore}
${glitter}
${plant}
${quay}
${lamps}
${sentry}
${search}
${boat}
${flare}
</svg>`
}
