import { hash } from '../cells'
import type { SceneBackdrop } from '../scene'

// The Grenzwald raid on the desktop, all in goggle green: pine trunks in the mist,
// a PAX recon team crouched on the forest floor at the left, the GEC wire and the
// watch tower on the right with its lamp sweeping slowly between the trunks.
// More context adds a sentry with a torch, a second lamp and the team's IR laser,
// then an illumination flare that washes the goggles out. Night only.

export const ALT =
  'Night-vision green view of the Grenzwald forest: a recon team crouched between pine trunks, a sentry tower lamp sweeping towards them.'

const r1 = (n: number): string => (Math.round(n * 10) / 10).toString()

// A crouched figure, facing right, its feet at (x, y).
const crouched = (x: number, y: number, s: number): string =>
  `<g transform="translate(${r1(x)} ${r1(y)}) scale(${s})" fill="#010402">` +
  `<circle cx="6" cy="-46" r="8"/><polygon points="-10,-38 12,-40 16,-16 6,0 -16,0 -14,-12"/>` +
  `<rect x="10" y="-34" width="34" height="4" transform="rotate(-6 10 -34)"/></g>`

export const backdrop: SceneBackdrop = input => {
  const { intensity } = input

  const stars = Array.from({ length: 90 }, (_, i) => {
    const x = hash(i * 7 + 1) % 1600
    const y = hash(i * 11 + 3) % 260
    return `<circle cx="${x}" cy="${y}" r="${i % 8 === 0 ? 2 : 1.1}" fill="#c8ffb8" opacity="${r1(0.3 + (hash(i) % 6) / 10)}"/>`
  }).join('')

  // The canopy: a saw of pine tops, foliage brighter than the sky.
  const pts = ['0,420']
  for (let x = 0; x <= 1600; x += 22) pts.push(`${x},${300 + (hash(x) % 30)}`, `${x + 11},${250 + (hash(x + 5) % 50)}`)
  pts.push('1600,420')
  const canopy = `<polygon points="${pts.join(' ')}" fill="#1f4a24"/><rect y="400" width="1600" height="40" fill="#163a1a"/>`

  // Far trunks in the mist, lighter the further they are.
  const far = Array.from({ length: 46 }, (_, i) => {
    const x = (i * 37 + (hash(i * 3) % 30)) % 1600
    const w = 3 + (hash(i) % 5)
    return `<rect x="${x}" y="410" width="${w}" height="${380 - (hash(i * 9) % 60)}" fill="#2f6a35" opacity="${r1(0.35 + (hash(i * 5) % 4) / 10)}"/>`
  }).join('')

  // The floor, the wire and the tower.
  const floor = `<rect y="760" width="1600" height="140" fill="#123316"/>` +
    Array.from({ length: 60 }, (_, i) => `<path d="M${(i * 29 + (hash(i) % 20)) % 1600} ${790 + (hash(i * 7) % 90)}l6 -12l6 12" stroke="#2c6a32" stroke-width="2" fill="none"/>`).join('')
  const wire = `<g stroke="#5f9e5c" stroke-width="2" opacity=".75"><path d="M1060 776H1600M1060 764H1600"/>` +
    Array.from({ length: 12 }, (_, i) => `<path d="M${1070 + i * 46} 756l10 16m0 -16l-10 16"/>`).join('') +
    Array.from({ length: 6 }, (_, i) => `<rect x="${1060 + i * 100}" y="740" width="5" height="44" fill="#3c6b3c" stroke="none"/>`).join('') + '</g>'
  const tower = `<g fill="#061208"><polygon points="1370,790 1380,790 1396,560 1388,560"/><polygon points="1470,790 1460,790 1444,560 1452,560"/>` +
    `<path d="M1384 700L1456 640M1384 640L1456 700" stroke="#061208" stroke-width="5"/>` +
    `<rect x="1370" y="500" width="100" height="64"/><polygon points="1360,500 1480,500 1420,470"/>` +
    `<rect x="1392" y="514" width="56" height="26" fill="#1a3d1d"/><circle cx="1420" cy="520" r="7"/><rect x="1412" y="526" width="16" height="16"/></g>`

  // The tower lamp's beam, a soft wedge that sweeps over the floor.
  const beamAt = (x: number, y: number, cls: string, delay: number): string =>
    `<g class="${cls}" style="transform-origin:${x}px ${y}px;animation-delay:-${delay}s">` +
    `<polygon points="${x},${y} ${x - 900},${y + 320} ${x - 620},${y + 420}" fill="url(#bm)"/>` +
    `<ellipse cx="${x - 760}" cy="${y + 300}" rx="170" ry="40" fill="#c8ffb8" opacity=".22"/></g>` +
    `<circle cx="${x}" cy="${y}" r="26" fill="#e8ffe0" opacity=".25"/><circle cx="${x}" cy="${y}" r="9" fill="#f4fff0"/>`
  const beams = beamAt(1366, 530, 'sw', 0) + (intensity >= 2 ? `<rect x="1118" y="560" width="6" height="225" fill="#0b1f0d"/>${beamAt(1121, 560, 'sw2', 5)}` : '')

  // Near trunks in front of everything, their right sides catching the lamp.
  const near = [70, 300, 560, 820, 1010, 1270, 1555].map((x, i) => {
    const w = 46 + (hash(i * 13) % 50)
    return `<rect x="${x}" y="0" width="${w}" height="900" fill="#010402"/><rect x="${x + w - 6}" y="380" width="6" height="420" fill="#7fd07a" opacity=".12"/>`
  }).join('')

  // The recon team, low on the floor at the left, creeping very slowly.
  const team = `<g class="tm">${[180, 380, 470, 640].map((x, i) => crouched(x, 800 + (i % 2) * 8, 1 + (i % 2) * 0.08)).join('')}</g>`

  // From contact on, a sentry walks the wire with a torch.
  const sentry = intensity >= 1
    ? `<g class="sn"><g fill="#020703"><circle cx="1160" cy="700" r="9"/><rect x="1150" y="710" width="20" height="50"/></g>` +
      `<polygon points="1170,722 1260,770 1240,790" fill="#c8ffb8" opacity=".25"/></g>`
    : ''

  // The leader's IR laser to the lamp.
  const laser = intensity >= 2 ? `<path d="M680 770L1360 532" stroke="#e8ffe0" stroke-width="1.5" opacity=".45" stroke-dasharray="6 5"/>` : ''

  // Under heavy assault, an illumination flare and the green wash it makes.
  const flare = intensity >= 3
    ? `<g class="fl"><circle cx="760" cy="200" r="160" fill="#c8ffb8" opacity=".08"/><circle cx="760" cy="200" r="50" fill="#e8ffe0" opacity=".2"/><circle cx="760" cy="200" r="8" fill="#ffffff"/></g>` +
      `<rect class="wa" width="1600" height="900" fill="#b8f0a8"/>`
    : ''

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1600 900" preserveAspectRatio="xMidYMid slice">
<defs>
<linearGradient id="sk" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#020904"/><stop offset=".45" stop-color="#06170a"/><stop offset="1" stop-color="#0f2c13"/></linearGradient>
<linearGradient id="ms" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#3f8a42" stop-opacity="0"/><stop offset="1" stop-color="#3f8a42" stop-opacity=".25"/></linearGradient>
<linearGradient id="bm" x1="1" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#e8ffe0" stop-opacity=".45"/><stop offset="1" stop-color="#c8ffb8" stop-opacity=".04"/></linearGradient>
<radialGradient id="vg" cx=".5" cy=".5" r=".75"><stop offset=".55" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".85"/></radialGradient>
<pattern id="sc" width="4" height="4" patternUnits="userSpaceOnUse"><rect width="4" height="1" fill="#000" opacity=".18"/></pattern>
</defs>
<style>
.sw{animation:sw 16s ease-in-out infinite alternate}
.sw2{animation:sw 21s ease-in-out infinite alternate}
.tm{animation:tm 60s linear infinite alternate}
.sn{animation:sn 24s ease-in-out infinite alternate}
.fl{animation:fl 18s linear infinite}
.wa{opacity:0;animation:wa 18s linear infinite}
@keyframes sw{from{transform:rotate(-9deg)}to{transform:rotate(12deg)}}
@keyframes tm{to{transform:translate(60px,0)}}
@keyframes sn{to{transform:translate(130px,0)}}
@keyframes fl{0%{transform:translate(0,300px);opacity:0}6%{transform:translate(0,0);opacity:1}80%{opacity:1}100%{transform:translate(40px,260px);opacity:0}}
@keyframes wa{0%,4%{opacity:0}10%{opacity:.16}80%{opacity:.12}100%{opacity:0}}
@media (prefers-reduced-motion: reduce){.sw,.sw2,.tm,.sn,.fl{animation:none}.wa{animation:none;opacity:.1}}
</style>
<rect width="1600" height="900" fill="url(#sk)"/>
${stars}
${canopy}
<rect y="420" width="1600" height="360" fill="url(#ms)"/>
${far}
${floor}
${wire}
${tower}
${beams}
${sentry}
${laser}
${team}
${near}
${flare}
<rect width="1600" height="900" fill="url(#sc)"/>
<rect width="1600" height="900" fill="url(#vg)"/>
</svg>`
}
