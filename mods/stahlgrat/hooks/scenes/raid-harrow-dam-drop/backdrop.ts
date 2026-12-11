import { hash } from '../cells'
import type { SceneBackdrop } from '../scene'

// Harrow Dam at night on the desktop, side-on: the reservoir and the intake tower
// on the left, the dam crest in the middle, the spillway down the face and the
// valley mist on the right, the moon above. A blacked-out helicopter hovers over
// the crest with a rope down; the team creeps along the crest. More context adds
// the sentry lamp sweep, a patrol boat and a flare from the far shore.

export const ALT =
  'Harrow Dam at night under the moon: a dark helicopter hovers over the dam crest while a small team slides down a rope, mist rising from the spillway.'

const r1 = (n: number): string => (Math.round(n * 10) / 10).toString()

// A small crouching figure, a plain dark silhouette.
const figure = (x: number, y: number, flat: boolean): string =>
  flat
    ? `<rect x="${x - 9}" y="${y - 5}" width="18" height="5" rx="2" fill="#020304"/>`
    : `<g fill="#020304"><circle cx="${x + 2}" cy="${y - 19}" r="4"/><polygon points="${x - 4},${y} ${x + 5},${y} ${x + 6},${y - 14} ${x - 1},${y - 16}"/></g>`

export const backdrop: SceneBackdrop = input => {
  const { intensity } = input

  const stars = Array.from({ length: 50 }, (_, i) => {
    const x = hash(i * 7 + 5) % 1600
    const y = hash(i * 13 + 1) % 340
    return Math.hypot(x - 1250, y - 170) < 150 ? '' : `<circle cx="${x}" cy="${y}" r="${i % 8 === 0 ? 1.8 : 1.1}" fill="#9aa4ad" opacity="${r1(0.3 + (hash(i) % 5) / 10)}"/>`
  }).join('')

  // Far hills: Mast Knoll over the reservoir, the valley side on the right.
  const hills =
    `<polygon points="0,420 120,360 260,330 380,350 520,300 640,380 640,440 0,440" fill="#0a0e13"/>` +
    `<polygon points="860,440 980,390 1120,400 1260,360 1420,392 1600,370 1600,520 860,520" fill="#0b1016"/>`

  // The reservoir, with a few moon glints.
  const glints = Array.from({ length: 18 }, (_, i) => {
    const x = 20 + (hash(i * 3) % 560)
    const y = 450 + (hash(i * 5 + 2) % 420)
    return `<rect class="gl" style="animation-delay:-${i % 6}s" x="${x}" y="${y}" width="${16 + (hash(i) % 40)}" height="2" fill="#8b9cab" opacity=".35"/>`
  }).join('')
  const water = `<rect y="440" width="660" height="460" fill="#0a1218"/>${glints}`

  // The dam: crest road with its rail, the stepped downstream face, the spillway sheet.
  const rail = Array.from({ length: 12 }, (_, i) => `<rect x="${648 + i * 20}" y="420" width="3" height="16" fill="#3c4550"/>`).join('')
  const dam =
    `<polygon points="640,436 880,436 1220,900 640,900" fill="#20262d"/>` +
    `<rect x="640" y="430" width="240" height="10" fill="#56616c"/><rect x="640" y="420" width="240" height="3" fill="#3c4550"/>${rail}` +
    `<path d="M640 520H940M640 620H1010M640 720H1085M640 820H1160" stroke="#262c34" stroke-width="3"/>` +
    `<polygon points="852,440 880,440 1220,900 1160,900" fill="#9fb1be" opacity=".35"/>` +
    `<g class="sp" stroke="#c9d6de" stroke-width="2" stroke-dasharray="8 22" opacity=".4"><path d="M858 444L1170 900M868 442L1185 900M878 442L1205 900"/></g>`

  // The intake tower, its walkway and the sentry hut.
  const tower =
    `<rect x="520" y="420" width="44" height="480" fill="#1b2027"/><rect x="564" y="424" width="76" height="8" fill="#3c4550"/>` +
    `<rect x="510" y="390" width="64" height="30" fill="#0d1014"/><polygon points="504,392 580,392 542,372" fill="#0d1014"/>`

  // Mist in the valley, drifting.
  const mist = Array.from({ length: 9 }, (_, i) => {
    const x = 1080 + (i % 3) * 180 + (hash(i) % 60)
    const y = 760 + Math.floor(i / 3) * 50
    return `<ellipse class="ms" style="animation-delay:-${i * 3}s" cx="${x}" cy="${y}" rx="${220 + (hash(i * 3) % 80)}" ry="${50 + (hash(i * 7) % 20)}" fill="url(#mg)"/>`
  }).join('')

  // The helicopter, hovering over the crest; the rope and the team.
  const heli =
    `<g class="hv"><g fill="#030405"><polygon points="700,300 790,292 800,330 704,336"/><polygon points="790,306 900,312 900,318 792,320"/>` +
    `<rect x="890" y="296" width="6" height="26"/><rect x="706" y="342" width="90" height="4"/></g>` +
    `<rect x="650" y="284" width="210" height="3" fill="#1d252e" opacity=".7"/></g>` +
    `<path d="M734 336V420" stroke="#2e3640" stroke-width="2"/>`
  const flat = intensity >= 2
  const team = [700, 660, 612].slice(0, intensity >= 2 ? 3 : 2).map(x => figure(x, 420, flat)).join('') + `<g fill="#020304"><rect x="731" y="370" width="6" height="16"/></g>`

  // The sentry lamp: sweeping the water, and the crest too from a firefight on.
  const beam = intensity >= 1
    ? `<g class="${intensity >= 2 ? 'bw' : 'bn'}" style="transform-origin:542px 404px"><polygon points="542,404 120,560 120,640" fill="#cdd6c4" opacity=".08"/></g><circle cx="542" cy="404" r="5" fill="#e8e6d2"/>`
    : ''

  // A GEC patrol boat on the reservoir.
  const boat = intensity >= 2
    ? `<g class="bt"><polygon points="140,700 240,700 230,716 150,716" fill="#1c2026"/><rect x="180" y="688" width="26" height="12" fill="#2a2620"/><circle cx="240" cy="702" r="3" fill="#8a7a50"/></g>`
    : ''

  // A flare from the far shore.
  const flare = intensity >= 3
    ? `<g class="fl"><circle cx="300" cy="200" r="160" fill="#f3ead0" opacity=".06"/><circle cx="300" cy="200" r="50" fill="#f3ead0" opacity=".12"/><circle cx="300" cy="200" r="6" fill="#fff8e6"/></g>`
    : ''

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1600 900" preserveAspectRatio="xMidYMid slice">
<defs>
<linearGradient id="sk" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#05070b"/><stop offset="1" stop-color="#152029"/></linearGradient>
<linearGradient id="va" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#0e141b"/><stop offset="1" stop-color="#3a4550"/></linearGradient>
<radialGradient id="mg"><stop offset="0" stop-color="#8d9ba7" stop-opacity=".28"/><stop offset="1" stop-color="#8d9ba7" stop-opacity="0"/></radialGradient>
<radialGradient id="cg"><stop offset="0" stop-color="#3a4654" stop-opacity=".9"/><stop offset="1" stop-color="#3a4654" stop-opacity="0"/></radialGradient>
<radialGradient id="mh"><stop offset="0" stop-color="#3a4858" stop-opacity=".6"/><stop offset="1" stop-color="#3a4858" stop-opacity="0"/></radialGradient>
</defs>
<style>
.gl{animation:gl 6s ease-in-out infinite alternate}
.sp{animation:sp 2s linear infinite}
.ms{animation:ms 24s ease-in-out infinite alternate}
.hv{animation:hv 5s ease-in-out infinite alternate}
.bn{animation:bn 14s ease-in-out infinite alternate}
.bw{animation:bw 14s ease-in-out infinite alternate}
.bt{animation:bt 60s linear infinite alternate}
.fl{animation:fl 30s linear infinite}
.cl{animation:cl 90s ease-in-out infinite alternate}
@keyframes gl{to{opacity:.05}}
@keyframes cl{to{transform:translate(160px,-30px)}}
@keyframes sp{to{stroke-dashoffset:-90}}
@keyframes ms{to{transform:translate(-80px,-10px)}}
@keyframes hv{to{transform:translate(0,4px)}}
@keyframes bn{from{transform:rotate(-8deg)}to{transform:rotate(14deg)}}
@keyframes bw{from{transform:rotate(8deg)}to{transform:rotate(-148deg)}}
@keyframes bt{to{transform:translate(260px,0)}}
@keyframes fl{0%{transform:translate(0,200px);opacity:0}10%{transform:translate(10px,0);opacity:1}80%{opacity:1}100%{transform:translate(60px,180px);opacity:0}}
@media (prefers-reduced-motion: reduce){.gl,.sp,.ms,.hv,.bn,.bw,.bt,.cl{animation:none}.fl{animation:none;opacity:.8}}
</style>
<rect width="1600" height="900" fill="url(#sk)"/>
<circle cx="1250" cy="170" r="260" fill="url(#mh)"/>
${stars}
<circle cx="1250" cy="170" r="34" fill="#dfe6ea"/>
<g class="cl"><ellipse cx="1180" cy="196" rx="230" ry="34" fill="url(#cg)"/><ellipse cx="1360" cy="214" rx="200" ry="28" fill="url(#cg)"/><ellipse cx="1060" cy="222" rx="160" ry="22" fill="url(#cg)"/></g>
${hills}
<rect x="640" y="440" width="960" height="460" fill="url(#va)"/>
${flare}
${water}
${boat}
${dam}
${tower}
${mist}
${beam}
${team}
${heli}
</svg>`
}
