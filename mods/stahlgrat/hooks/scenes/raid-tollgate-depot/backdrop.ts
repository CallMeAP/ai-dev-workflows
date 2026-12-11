import { hash } from '../cells'
import type { SceneBackdrop } from '../scene'

// The Tollgate 9 fuel depot at night on the desktop, through night-vision goggles:
// all green, dark at the rim. Snow in front with the sapper team at the cut in the
// wire, the drum store, the floodlight mast, two fuel tanks with a blinking charge,
// the guard tower and spruce on the right. More context adds the searchlight sweep,
// a patrol vehicle, heavier snow and, under heavy assault, a late muffled flash.

export const ALT =
  'A snowy fuel depot at night seen through green night-vision goggles: sappers lie by a cut in the wire while a small charge blinks on a fuel tank.'

// Goggle greens, dark to bright.
const G = ['#020b03', '#06180a', '#0d2a12', '#1a4520', '#2f6a33', '#5e9e57', '#9fd88f', '#d8ffc8'] as const

// A spruce: three stacked triangles.
const spruce = (x: number, base: number, h: number): string => {
  let out = ''
  for (let k = 0; k < 3; k += 1) {
    const top = base - h + k * h * 0.28
    const half = h * (0.16 + k * 0.08)
    out += `<polygon points="${x},${Math.round(top)} ${Math.round(x + half)},${Math.round(top + h * 0.42)} ${Math.round(x - half)},${Math.round(top + h * 0.42)}"/>`
  }
  return out
}

export const backdrop: SceneBackdrop = input => {
  const { intensity } = input

  // Falling snow: more flakes with the mood.
  const flakes = Array.from({ length: [40, 50, 65, 80][intensity] as number }, (_, i) => {
    const x = hash(i * 7 + 3) % 1600
    const y = hash(i * 11 + 1) % 900
    return `<circle class="sn" style="animation-delay:-${(hash(i) % 120) / 10}s" cx="${x}" cy="${y}" r="${i % 5 === 0 ? 3 : 1.8}" fill="${G[6]}" opacity=".6"/>`
  }).join('')

  // The far forest line, the spruce on the right and left.
  const forest = `<polygon points="0,560 80,540 160,552 260,530 380,548 520,532 700,546 860,528 1040,544 1220,530 1400,548 1600,532 1600,600 0,600" fill="${G[1]}"/>`
  const trees = `<g fill="${G[0]}">${[1380, 1460, 1540, 1600, 40].map((x, i) => spruce(x, 640, 220 + (hash(i * 3) % 80))).join('')}</g>`

  // The yard: snow, drum store and shed, two fuel tanks on saddles.
  const yard =
    `<rect y="590" width="1600" height="60" fill="${G[4]}"/>` +
    `<rect x="120" y="520" width="170" height="80" fill="${G[2]}"/><rect x="116" y="510" width="178" height="12" fill="${G[5]}"/><rect x="160" y="550" width="26" height="50" fill="${G[1]}"/>` +
    Array.from({ length: 5 }, (_, i) => `<rect x="${310 + i * 26}" y="562" width="20" height="38" rx="3" fill="${G[i % 2 === 0 ? 3 : 2]}"/>`).join('') +
    [640, 940].map(x => `<rect x="${x}" y="506" width="250" height="84" rx="42" fill="${G[3]}"/><rect x="${x + 20}" y="510" width="210" height="12" rx="6" fill="${G[5]}" opacity=".6"/>` +
      `<rect x="${x + 40}" y="590" width="20" height="14" fill="${G[1]}"/><rect x="${x + 190}" y="590" width="20" height="14" fill="${G[1]}"/>`).join('')

  // The floodlight mast and the guard tower.
  const mast = `<rect x="470" y="300" width="6" height="300" fill="${G[2]}"/><rect x="456" y="292" width="34" height="10" fill="${G[7]}"/><circle cx="473" cy="320" r="140" fill="url(#fl)"/>`
  const tower =
    `<g stroke="${G[2]}" stroke-width="6"><path d="M1170 600L1196 430M1250 600L1224 430M1180 540L1240 500M1240 540L1180 500"/></g>` +
    `<rect x="1180" y="390" width="60" height="44" fill="${G[2]}"/><polygon points="1172,392 1248,392 1210,372" fill="${G[2]}"/>`

  // The fence on its posts, with the cut.
  const posts = Array.from({ length: 33 }, (_, i) => (i === 11 ? '' : `<rect x="${i * 50}" y="610" width="5" height="80" fill="${G[2]}"/>`)).join('')
  const fence =
    `${posts}<g stroke="${G[3]}" stroke-width="2"><path d="M0 625H545M600 625H1600M0 650H545M600 650H1600M0 675H545M600 675H1600"/></g>` +
    `<g stroke="${G[3]}" stroke-width="2" fill="none"><path d="M545 625Q556 640 548 652M600 650Q590 664 598 676"/></g>`

  // The snow in front, the drag marks, and the team: watcher, cutter, crawler.
  const front = `<rect y="690" width="1600" height="210" fill="url(#fr)"/><path d="M60 760Q300 730 540 700" stroke="${G[4]}" stroke-width="10" fill="none" stroke-dasharray="14 10"/>`
  const team =
    `<g fill="${G[1]}"><rect x="380" y="720" width="70" height="14" rx="6"/><rect x="448" y="722" width="40" height="4"/>` +
    `<circle cx="528" cy="676" r="9"/><polygon points="512,700 548,700 540,672 520,676"/>` +
    `<rect x="700" y="584" width="64" height="12" rx="5"/></g>`
  const charge = `<circle class="cg" cx="664" cy="560" r="5" fill="${G[7]}"/>`

  // The searchlight sweep from a contact on.
  const beam = intensity >= 1
    ? `<g class="bm" style="transform-origin:1210px 410px"><polygon points="1210,410 760,760 900,780" fill="${G[7]}" opacity=".08"/></g><circle cx="1210" cy="410" r="7" fill="${G[7]}"/>`
    : ''

  // A Hirte PW-6 patrol along the yard from a firefight on.
  const patrol = intensity >= 2
    ? `<g class="pt"><polygon points="1500,590 1640,590 1650,550 1600,530 1520,532 1500,560" fill="${G[2]}"/><circle cx="1530" cy="592" r="14" fill="${G[1]}"/><circle cx="1620" cy="592" r="14" fill="${G[1]}"/><rect x="1494" y="560" width="8" height="5" fill="${G[6]}"/></g>`
    : ''

  // The late, muffled flash under heavy assault, then smoke.
  const blast = intensity >= 3
    ? `<g class="bl"><circle cx="700" cy="540" r="300" fill="url(#bb)"/></g>` +
      [0, 1, 2].map(k => `<circle class="sm" style="animation-delay:${3 + k * 0.8}s" cx="${690 + k * 20}" cy="500" r="${40 + k * 12}" fill="${G[1]}"/>`).join('')
    : ''

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1600 900" preserveAspectRatio="xMidYMid slice">
<defs>
<linearGradient id="sk" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${G[0]}"/><stop offset="1" stop-color="${G[2]}"/></linearGradient>
<radialGradient id="fl"><stop offset="0" stop-color="${G[6]}" stop-opacity=".16"/><stop offset="1" stop-color="${G[6]}" stop-opacity="0"/></radialGradient>
<linearGradient id="fr" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${G[5]}"/><stop offset="1" stop-color="${G[3]}"/></linearGradient>
<radialGradient id="bb"><stop offset="0" stop-color="${G[7]}" stop-opacity=".6"/><stop offset=".35" stop-color="${G[7]}" stop-opacity=".25"/><stop offset="1" stop-color="${G[7]}" stop-opacity="0"/></radialGradient>
<radialGradient id="vg" cx=".5" cy=".5" r=".75"><stop offset=".55" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".85"/></radialGradient>
</defs>
<style>
.sn{animation:sn 12s linear infinite}
.cg{animation:cg 2s steps(1) infinite}
.bm{animation:bm 16s ease-in-out infinite alternate}
.pt{animation:pt 50s linear infinite}
.bl{opacity:0;animation:bl 24s linear infinite}
.sm{opacity:0;transform-box:fill-box;transform-origin:center;animation:sm 24s linear infinite}
@keyframes sn{from{transform:translate(0,-300px)}to{transform:translate(-120px,300px)}}
@keyframes cg{0%{opacity:1}25%,100%{opacity:.15}}
@keyframes bm{from{transform:rotate(-14deg)}to{transform:rotate(30deg)}}
@keyframes pt{to{transform:translate(-1900px,0)}}
@keyframes bl{0%,60%{opacity:0}61%{opacity:1}75%,100%{opacity:0}}
@keyframes sm{0%,62%{opacity:0;transform:translate(0,0)}68%{opacity:.7}100%{opacity:0;transform:translate(60px,-260px) scale(1.8)}}
@media (prefers-reduced-motion: reduce){.sn,.cg,.bm,.pt{animation:none}.bl,.sm{animation:none;opacity:0}}
</style>
<rect width="1600" height="900" fill="url(#sk)"/>
${forest}
${yard}
${mast}
${tower}
${patrol}
${blast}
${charge}
${trees}
${fence}
${front}
${team}
${beam}
${flakes}
<rect width="1600" height="900" fill="url(#vg)"/>
</svg>`
}
