import { hash } from '../cells'
import { blocOf, CONCRETE, dayPart, FLASH, FLASH_HOT, LAMP, mix, MUD, STEEL, TRACER_PAX, WATER } from '../palette'
import type { DayPart } from '../palette'
import type { SceneBackdrop } from '../scene'

// Hill Bunker ridge on the desktop: Grenzwald's border valley in low poly. The
// ridge with its pines, the sniper and the spotter on the left; the forest,
// the valley and the river low in the middle; the Rail Yard with its sheds,
// signal box, water tower and patrol on the right. More context, more haze,
// shots, return fire, flares, mortar rounds and a helicopter over the yard.

export const ALT =
  'Low-poly Grenzwald valley: a sniper and a spotter lie on a pine ridge on the left beside a wind streamer, watching a rail yard with sheds and a water tower on the right.'

const SKIES: Record<DayPart, readonly [string, string, string]> = {
  day: ['#3a4148', '#56606a', '#87908f'],
  dusk: ['#24262e', '#4f3f3a', '#9a6444'],
  night: ['#0b0c0f', '#14171b', '#262c31'],
}
const PINE = ['#2f3a2a', '#3a4733', '#26301f'] as const
const RIDGE = ['#3f4a30', '#4a5638', '#36402a', '#4f4e46'] as const
const GRASS = ['#4e5a3c', '#5d6a45', '#435034'] as const
const RUST = '#6A4E3E'
const HAZE = '#8a8f88'

const r1 = (n: number): string => (Math.round(n * 10) / 10).toString()
const shade = (color: string, part: DayPart): string =>
  part === 'night' ? mix(color, '#0b0c0e', 0.55) : part === 'dusk' ? mix(color, '#3a2a20', 0.25) : color

// A row of facets between two heights, each triangle its own shade.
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

// A pine: three stacked triangles on a short trunk, its foot at the origin.
const pine = (x: number, y: number, h: number, colors: readonly string[], seed: number): string => {
  const w = h * 0.42
  const c = (i: number): string => colors[hash(seed + i) % colors.length] as string
  return (
    `<g transform="translate(${r1(x)} ${r1(y)})">` +
    `<polygon points="${r1(-w)},${r1(-h * 0.1)} ${r1(w)},${r1(-h * 0.1)} 0,${r1(-h * 0.55)}" fill="${c(0)}"/>` +
    `<polygon points="${r1(-w * 0.8)},${r1(-h * 0.4)} ${r1(w * 0.8)},${r1(-h * 0.4)} 0,${r1(-h * 0.8)}" fill="${c(1)}"/>` +
    `<polygon points="${r1(-w * 0.55)},${r1(-h * 0.66)} ${r1(w * 0.55)},${r1(-h * 0.66)} 0,${r1(-h)}" fill="${c(2)}"/>` +
    `</g>`
  )
}

const star = (r: number): string => {
  const pts = Array.from({ length: 16 }, (_, i) => {
    const a = (i * Math.PI) / 8
    const d = i % 2 === 0 ? r : r * 0.38
    return `${r1(Math.cos(a) * d)},${r1(Math.sin(a) * d)}`
  })
  return `<polygon points="${pts.join(' ')}" fill="${FLASH_HOT}"/><circle r="${r1(r * 0.3)}" fill="${FLASH}"/>`
}

export const backdrop: SceneBackdrop = input => {
  const { intensity, local } = input
  const part = dayPart(local)
  const sky = SKIES[part]
  const dark = part !== 'day'
  const s = (c: string): string => shade(c, part)
  const gec = blocOf('gec')

  const clouds = Array.from({ length: 7 }, (_, i) => {
    const x = -100 + i * 260 + (hash(i + 2) % 80)
    const y = 110 + (hash(i + 7) % 90)
    const w = 240 + (hash(i + 4) % 140)
    const pts = [`${x},${y}`, ...Array.from({ length: 4 }, (_, k) => `${r1(x + (w * (k + 1)) / 5)},${y - 16 - (hash(i * 9 + k) % 36)}`), `${x + w},${y}`]
    return `<polygon points="${pts.join(' ')}"/>`
  }).join('')

  // The far forest: a hazy row of pines along the horizon.
  const far = [s(mix(PINE[1], sky[2], 0.45)), s(mix(PINE[0], sky[2], 0.4)), s(mix(PINE[2], sky[2], 0.5))]
  const farPines = Array.from({ length: 46 }, (_, i) => pine(440 + i * 26 + (hash(i) % 12), 624, 40 + (hash(i + 3) % 34), far, i)).join('')

  // The yard: sheds, the signal box with its alarm lamp, the water tower, wagons.
  const window = dark ? LAMP : s('#2e3328')
  const yard =
    `<polygon points="1180,600 1330,600 1342,616 1168,616" fill="${s('#3c3f3a')}"/><rect x="1172" y="616" width="166" height="58" fill="${s(CONCRETE[2])}"/>` +
    [0, 1, 2, 3].map(i => `<rect x="${1190 + i * 38}" y="632" width="14" height="10" fill="${window}"/>`).join('') +
    `<rect x="1370" y="580" width="44" height="94" fill="${s(RUST)}"/><rect x="1366" y="572" width="52" height="10" fill="${s('#3c3f3a')}"/><rect x="1376" y="592" width="32" height="16" fill="${window}"/>` +
    `<circle${intensity >= 1 ? ' class="al"' : ''} cx="1392" cy="566" r="5" fill="${intensity >= 1 ? '#ff5a4a' : s('#5d5f57')}"/>` +
    `<g fill="${s(STEEL[4])}"><rect x="1468" y="580" width="5" height="94"/><rect x="1516" y="580" width="5" height="94"/></g><polygon points="1456,540 1532,540 1526,584 1462,584" fill="${s(RUST)}"/>` +
    `<g fill="${s(RUST)}">${[0, 1, 2].map(i => `<rect x="${1150 + i * 96}" y="690" width="88" height="34"/>`).join('')}</g>` +
    `<rect x="1100" y="724" width="500" height="5" fill="${s(STEEL[4])}"/>` +
    [1150, 1440].map(x => `<rect x="${x}" y="560" width="4" height="114" fill="${s(STEEL[4])}"/><polygon points="${x - 10},556 ${x + 14},556 ${x + 8},566 ${x - 4},566" fill="${dark ? LAMP : s(STEEL[4])}"/>`).join('')

  // The patrol: a bonnet-forward 4x4 driving to and fro in front of the sheds.
  const patrol =
    `<g transform="translate(1240 770)"><g class="pt">` +
    `<circle cx="-40" cy="-10" r="10" fill="#2B2D29"/><circle cx="20" cy="-10" r="10" fill="#2B2D29"/>` +
    `<polygon points="-62,-12 40,-12 42,-30 20,-36 4,-52 -50,-52 -60,-34" fill="${s(gec.hull[1])}"/>` +
    `<polygon points="2,-50 18,-36 -6,-36 -6,-50" fill="${s(gec.hull[0])}"/><rect x="-36" y="-58" width="16" height="6" fill="${gec.accent}"/>` +
    `</g></g>`

  // The ridge on the left with its pines; the pair on the crest; the streamer.
  const ridge =
    `<polygon points="0,420 240,440 420,470 520,560 640,700 700,900 0,900" fill="${s(RIDGE[0])}"/>` +
    `<polygon points="0,420 240,440 300,560 120,620 0,600" fill="${s(RIDGE[1])}"/>` +
    `<polygon points="240,440 420,470 380,600 300,560" fill="${s(RIDGE[2])}"/>` +
    `<polygon points="420,470 520,560 460,680 380,600" fill="${s(RIDGE[1])}"/>` +
    `<polygon points="0,600 120,620 300,560 380,600 460,680 520,900 0,900" fill="${s(RIDGE[2])}"/>` +
    `<polygon points="120,620 300,560 380,600 260,760 60,780" fill="${s(RIDGE[3])}"/>` +
    `<polygon points="460,680 520,560 640,700 700,900 520,900" fill="${s(RIDGE[3])}"/>`
  const ridgePines = [[40, 430, 190], [110, 436, 150], [190, 442, 120]].map(([x, y, h], i) => pine(x as number, y as number, h as number, [s(PINE[0]), s(PINE[1]), s(PINE[2])], i + 40)).join('')
  const ghillie = s('#7a7a55')
  const pair =
    `<polygon points="262,446 300,440 330,446 330,452 262,452" fill="${ghillie}"/><rect x="326" y="436" width="6" height="12" fill="#2a2c26"/><rect x="320" y="432" width="20" height="6" fill="#2a2c26"/>` +
    `<polygon points="344,452 380,444 410,450 410,456 344,456" fill="${ghillie}"/><rect x="400" y="444" width="60" height="4" fill="#2a2c26"/><rect x="404" y="438" width="22" height="6" fill="#2a2c26"/>`
  const glints = `<circle class="gl" cx="340" cy="435" r="5" fill="${FLASH}"/><circle class="gl" style="animation-delay:-2.6s" cx="426" cy="441" r="4" fill="${FLASH}"/>`
  const streamer = `<rect x="226" y="380" width="3" height="66" fill="#2a2c26"/><g transform="translate(229 384)"><polygon class="st" points="0,0 70,6 66,12 0,16" fill="${s('#d8d4c8')}"/></g>`

  // Shots, return fire, flares, mortar rounds and a helicopter, by mood.
  const shots = [1, 1, 2, 3][intensity] as number
  const shotLines = Array.from({ length: shots }, (_, k) => `<path class="sh" style="animation-delay:-${k * 2.1}s;animation-duration:${[9, 7, 6, 5][intensity]}s" d="M460 446L${[1196, 1392, 1490][k]} ${[630, 600, 560][k]}" stroke="${TRACER_PAX}" stroke-width="2" stroke-dasharray="60 1400"/>`).join('')
  const returnFire =
    intensity >= 2
      ? [0, 1, 2].slice(0, intensity === 3 ? 3 : 2).map(k => `<path class="rf" style="animation-delay:-${k * 1.3}s" d="M${[1150, 1440, 1260][k]} 560L${[560, 600, 520][k]} ${[620, 660, 600][k]}" stroke="${gec.tracer}" stroke-width="3" stroke-dasharray="40 1200"/>`).join('')
      : ''
  const flares = intensity >= 2 ? `<g transform="translate(1000 160)"><g class="fr"><circle r="80" fill="#d8c690" opacity=".08"/><circle r="34" fill="#d8c690" opacity=".14"/><circle r="6" fill="${FLASH}"/></g></g>` : ''
  const mortar = intensity === 3 ? `<g class="mo" transform="translate(560 640)"><circle r="44" fill="${FLASH_HOT}" opacity=".22"/>${star(22)}</g>` : ''
  const heli =
    intensity === 3
      ? `<g transform="translate(1300 330)"><g class="hl"><polygon points="-90,-4 0,-10 0,8 -90,2" fill="${s(gec.hull[2])}"/><polygon points="0,-20 70,-26 96,-6 84,16 0,16" fill="${s(gec.hull[1])}"/><rect x="40" y="-36" width="6" height="12" fill="#3a3b36"/><rect class="ro" x="-40" y="-40" width="170" height="4" fill="#3a3b36"/><rect x="60" y="-22" width="20" height="5" fill="${gec.accent}"/></g></g>`
      : ''

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1600 900" preserveAspectRatio="xMidYMid slice">
<defs>
<linearGradient id="sk" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${sky[0]}"/><stop offset=".6" stop-color="${sky[1]}"/><stop offset="1" stop-color="${sky[2]}"/></linearGradient>
<linearGradient id="hz" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${HAZE}" stop-opacity="0"/><stop offset="1" stop-color="${s(HAZE)}" stop-opacity="${r1(0.15 + intensity * 0.1)}"/></linearGradient>
</defs>
<style>
.cl{animation:cl 120s ease-in-out infinite alternate}
.al{animation:al 3s steps(1) infinite}
.gl{opacity:0;animation:gl 6s linear infinite}
.st{transform-origin:0 8px;animation:st 4s ease-in-out infinite alternate}
.pt{animation:pt 40s ease-in-out infinite alternate}
.sh{opacity:0;animation:sh 7s linear infinite}
.rf{animation:rf 4s linear infinite}
.fr{animation:fr 18s linear infinite}
.mo{opacity:0;animation:mo 6s linear infinite}
.hl{animation:hl 6s ease-in-out infinite alternate}
.ro{transform-box:fill-box;transform-origin:50% 50%;animation:ro .9s linear infinite}
@keyframes cl{to{transform:translateX(-90px)}}
@keyframes al{50%{opacity:.2}}
@keyframes gl{0%,40%{opacity:0}44%{opacity:1}50%,100%{opacity:0}}
@keyframes st{to{transform:skewY(6deg) scaleX(.9)}}
@keyframes pt{to{transform:translateX(220px)}}
@keyframes sh{0%{opacity:1;stroke-dashoffset:0}12%{opacity:1;stroke-dashoffset:-900}13%,100%{opacity:0;stroke-dashoffset:-900}}
@keyframes rf{from{stroke-dashoffset:0}to{stroke-dashoffset:-1240}}
@keyframes fr{to{transform:translate(-30px,400px)}}
@keyframes mo{0%{opacity:1}10%,100%{opacity:0}}
@keyframes hl{to{transform:translate(-60px,14px)}}
@keyframes ro{50%{transform:scaleX(.3)}}
@media (prefers-reduced-motion: reduce){.cl,.al,.gl,.st,.pt,.sh,.rf,.fr,.mo,.hl,.ro{animation:none}.gl,.sh,.mo{opacity:0}}
</style>
<rect width="1600" height="900" fill="url(#sk)"/>
<g class="cl" fill="${s(dark ? '#2a2f34' : '#9aa1a5')}" opacity=".5">${clouds}</g>
${flares}
${heli}
<rect y="380" width="1600" height="280" fill="url(#hz)"/>
${farPines}
<rect x="400" y="620" width="1200" height="20" fill="${far[0]}"/>
<rect x="1176" y="520" width="6" height="104" fill="${s(STEEL[4])}"/><rect x="1166" y="508" width="26" height="16" fill="${s(CONCRETE[2])}"/>
${facets(400, 1600, 640, 900, 22, [s(GRASS[0]), s(GRASS[2]), s(mix(GRASS[0], GRASS[1], 0.5))], 17)}
<polygon points="780,640 830,640 880,900 790,900" fill="${s(WATER[1])}"/><rect x="782" y="700" width="60" height="6" fill="${s('#cfe3e8')}" opacity=".5"/>
<polygon points="1100,676 1600,676 1600,740 1100,740" fill="${s(MUD[1])}"/>
${yard}
${patrol}
${shotLines}
${returnFire}
${ridge}
${ridgePines}
${streamer}
${pair}
${glints}
${mortar}
</svg>`
}
