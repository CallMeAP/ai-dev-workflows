import { hash } from '../cells'
import type { Backdrop } from '../types'

// Halloween on the desktop: a crooked house on a hill low on the right, a big
// full moon top left with bats circling it, candle-lit windows that flicker,
// an iron gate that swings a little, gravestones, a bare tree, and now and
// then a friendly ghost. The middle stays dark for the chat. More context,
// thicker fog. Each circling bat turns back against its circle, so it stays
// upright.

const MOON = '#fff1c9'
const WARM = '#ffb347'
const ROOF = '#241d33'
const WALL = '#3b3350'
const PLANK = '#2a2340'
const HILL = '#1c2422'
const IRON = '#5c616e'

const r1 = (n: number): string => (Math.round(n * 10) / 10).toString()

// Stars in the upper sky; every fourth one twinkles.
const stars = (): string =>
  Array.from({ length: 110 }, (_, i) => {
    const h = hash(i * 7 + 303)
    const x = h % 1600
    const y = ((h >>> 11) % 500) + 10
    const cls = i % 4 === 0 ? ` class="tw t${i % 3}"` : ''

    return `<circle cx="${x}" cy="${y}" r="${r1(0.8 + ((h >>> 21) % 4) * 0.4)}"${cls}/>`
  }).join('')

// A window: frame, glass and a soft glow; `n` picks its flicker timing.
const win = (x: number, y: number, w: number, h: number, n: number, lit: boolean): string =>
  (lit ? `<circle cx="${x + w / 2}" cy="${y + h / 2}" r="${w * 1.3}" fill="url(#glow)" class="fl f${n % 3}"/>` : '') +
  `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${lit ? WARM : '#16121f'}"${lit ? ` class="fl f${n % 3}"` : ''}/>` +
  `<path d="M${x + w / 2} ${y}V${y + h}M${x} ${y + h / 2}H${x + w}" stroke="${PLANK}" stroke-width="3"/>` +
  `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="none" stroke="${PLANK}" stroke-width="4"/>`

// Gravestones on the left slope: x, foot y, scale, cross or round.
const STONES: [number, number, number, boolean][] = [
  [140, 822, 1.1, false], [230, 812, 0.9, true], [330, 830, 1.2, false], [430, 818, 0.8, false],
  [520, 836, 1, true], [620, 826, 0.7, false],
]
const stones = (): string =>
  STONES.map(([x, y, s, cross]) => `<use href="#${cross ? 'cross' : 'stone'}" transform="translate(${x} ${y}) scale(${s})"/>`).join('')

export const backdrop: Backdrop = ({ fill, local }) => {
  // After midnight two windows go dark.
  const late = local !== null && local.hour < 5
  const fog = r1(0.08 + fill * 0.004)
  const fogTop = 820 - Math.round(fill * 0.9)

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1600 900" preserveAspectRatio="xMidYMid slice">
<defs>
<linearGradient id="sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#0b0f22"/><stop offset=".55" stop-color="#1b2138"/><stop offset="1" stop-color="#2c3653"/></linearGradient>
<radialGradient id="halo"><stop offset="0" stop-color="${MOON}" stop-opacity=".35"/><stop offset=".45" stop-color="${MOON}" stop-opacity=".08"/><stop offset="1" stop-color="${MOON}" stop-opacity="0"/></radialGradient>
<radialGradient id="glow"><stop offset="0" stop-color="${WARM}" stop-opacity=".5"/><stop offset="1" stop-color="${WARM}" stop-opacity="0"/></radialGradient>
<linearGradient id="mist" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#b9b4d0" stop-opacity="0"/><stop offset="1" stop-color="#b9b4d0" stop-opacity="${fog}"/></linearGradient>
<symbol id="bat" overflow="visible"><path d="M0 0C-6 -8 -16 -10 -28 -6C-22 -2 -20 2 -20 6C-14 2 -8 4 -4 8L0 4L4 8C8 4 14 2 20 6C20 2 22 -2 28 -6C16 -10 6 -8 0 0Z" fill="#0c0e1a"/><path d="M-3 -2L-2 -7L0 -3L2 -7L3 -2Z" fill="#0c0e1a"/></symbol>
<symbol id="stone" overflow="visible"><path d="M-22 0V-44C-22 -64 22 -64 22 -44V0Z" fill="#59607a"/><path d="M-12 -40H12M-12 -30H8" stroke="#464c62" stroke-width="3"/></symbol>
<symbol id="cross" overflow="visible"><path d="M-6 0V-46H-20V-58H-6V-72H6V-58H20V-46H6V0Z" fill="#59607a"/></symbol>
<symbol id="ghost" overflow="visible"><path d="M0 -60C-30 -60 -36 -30 -36 0V40L-24 30L-12 42L0 30L12 42L24 30L36 40V0C36 -30 30 -60 0 -60Z" fill="#eef0f8" opacity=".9"/><ellipse cx="-12" cy="-16" rx="5" ry="7" fill="#1b2138"/><ellipse cx="12" cy="-16" rx="5" ry="7" fill="#1b2138"/><path d="M-8 2Q0 10 8 2" stroke="#1b2138" stroke-width="3" fill="none"/></symbol>
</defs>
<style>
.tw{animation:tw 7s ease-in-out infinite alternate}.t1{animation-delay:-2.5s}.t2{animation-delay:-5s}
@keyframes tw{to{opacity:.3}}
.orb{transform-origin:330px 200px;animation:orb 48s linear infinite}.o2{animation-duration:64s;animation-direction:reverse}
@keyframes orb{to{transform:rotate(360deg)}}
.fl{animation:fl 5s steps(5) infinite}.f1{animation-duration:7s}.f2{animation-duration:9s;animation-delay:-3s}
@keyframes fl{0%{opacity:1}20%{opacity:.82}40%{opacity:.95}60%{opacity:.7}80%{opacity:.9}}
.gate{transform-box:fill-box;transform-origin:0 50%;animation:gate 14s ease-in-out infinite}
@keyframes gate{0%,55%,100%{transform:skewY(0) scaleX(1)}70%,85%{transform:skewY(-6deg) scaleX(.55)}}
.gh{animation:gh 36s ease-in-out infinite;opacity:0}
@keyframes gh{0%,62%{opacity:0;transform:translate(0,30px)}72%{opacity:.85}88%{opacity:.85;transform:translate(-90px,-90px)}100%{opacity:0;transform:translate(-130px,-140px)}}
.orb>g{transform-box:fill-box;transform-origin:center;animation:orb 48s linear infinite reverse}.o2>g{animation-duration:64s;animation-direction:normal}
@media (prefers-reduced-motion: reduce){.tw,.orb,.orb>g,.fl,.gate{animation:none}.gh{animation:none;display:none}}
</style>
<rect width="1600" height="900" fill="url(#sky)"/>
<g fill="#fff4c2">${stars()}</g>
<circle cx="330" cy="200" r="210" fill="url(#halo)"/>
<circle cx="330" cy="200" r="84" fill="${MOON}"/>
<g fill="#e6d8ae" opacity=".55"><ellipse cx="310" cy="185" rx="30" ry="16"/><circle cx="362" cy="214" r="9"/><circle cx="342" cy="244" r="6"/></g>
<g fill="#1b2138" opacity=".8"><ellipse cx="372" cy="258" rx="78" ry="13"/><ellipse cx="300" cy="272" rx="56" ry="10"/><ellipse cx="420" cy="242" rx="38" ry="8"/></g>
<g class="orb"><g><use href="#bat" transform="translate(330 20) scale(1.1)"/></g><g><use href="#bat" transform="translate(520 260) scale(.9)"/></g><g><use href="#bat" transform="translate(160 330) scale(.8)"/></g></g>
<g class="orb o2"><g><use href="#bat" transform="translate(470 110) scale(.6)"/></g><g><use href="#bat" transform="translate(200 90) scale(.55)"/></g></g>
<g class="tw t1"><use href="#bat" transform="translate(1380 210) scale(.5)"/><use href="#bat" transform="translate(1460 170) scale(.4)"/></g>
<path d="M0 900V790C200 770 420 800 640 830C820 850 900 820 980 760C1080 690 1200 640 1320 640C1440 640 1540 680 1600 700V900Z" fill="${HILL}"/>
<g transform="translate(110 790)" fill="none" stroke="#141a19" stroke-linecap="round"><path d="M0 0C4 -60 -6 -120 6 -190" stroke-width="16"/><path d="M4 -110C30 -130 50 -150 60 -190M2 -150C-20 -170 -40 -180 -60 -210M6 -185C16 -210 12 -230 24 -250M58 -186L80 -200M-40 -182L-48 -200" stroke-width="6"/></g>
${stones()}
<g>
<rect x="1110" y="470" width="80" height="190" fill="${WALL}"/>
<path d="M1096 474L1150 360L1204 474Z" fill="${ROOF}"/>
${win(1132, 500, 36, 46, 0, true)}${win(1132, 580, 36, 46, 1, !late)}
<rect x="1190" y="520" width="260" height="140" fill="${WALL}"/>
<path d="M1176 524L1260 440H1390L1466 524Z" fill="${ROOF}"/>
<rect x="1370" y="420" width="28" height="70" fill="${PLANK}"/>
<g stroke="${PLANK}" stroke-width="3"><path d="M1200 560H1440M1200 600H1440M1200 640H1440"/><path d="M1330 548L1352 572M1226 612L1246 630" stroke-width="4"/></g>
${win(1214, 552, 44, 50, 2, true)}${win(1384, 552, 44, 50, 1, !late)}
<rect x="1302" y="584" width="40" height="76" fill="#15111f"/>
<circle cx="1334" cy="624" r="3" fill="#e3b23c"/>
<path d="M1292 660L1352 660L1380 700L1264 700Z" fill="#2a2e33"/>
</g>
<g stroke="${IRON}" stroke-width="5" fill="none"><path d="M1180 728H1270M1374 728H1470"/>${Array.from({ length: 12 }, (_, i) => {
    const x = i < 6 ? 1182 + i * 16 : 1378 + (i - 6) * 16
    return `<path d="M${x} 748V706"/>`
  }).join('')}</g>
<rect x="1266" y="696" width="10" height="62" fill="${IRON}"/><rect x="1368" y="696" width="10" height="62" fill="${IRON}"/>
<g class="gate" stroke="${IRON}" stroke-width="4" fill="none"><path d="M1278 706H1320M1278 744H1320M1288 702V748M1300 700V748M1312 702V748M1320 700V748"/></g>
<g stroke="${IRON}" stroke-width="4" fill="none"><path d="M1324 706H1366M1324 744H1366M1324 700V748M1334 702V748M1346 700V748M1358 702V748"/></g>
<g transform="translate(1230 760)"><ellipse cx="0" cy="0" rx="26" ry="20" fill="#ff8c1a"/><path d="M-14 -4L-8 -10L-4 -4ZM4 -4L8 -10L14 -4ZM-12 6Q0 14 12 6Q0 10 -12 6Z" fill="#ffd36b"/><rect x="-3" y="-26" width="6" height="8" fill="#2e8b57"/></g>
<g class="gh"><use href="#ghost" transform="translate(1500 540) scale(.75)"/></g>
<rect x="0" y="${fogTop}" width="1600" height="${900 - fogTop}" fill="url(#mist)"/>
</svg>`
}

// What the desktop backdrop shows, for screen readers.
export const alt =
  'A crooked haunted house on a hill at night: candle-lit windows, a tower, an iron gate and a carved pumpkin, gravestones and a bare tree on the slope, bats circling a big full moon, and now and then a friendly ghost drifting by in the fog'
