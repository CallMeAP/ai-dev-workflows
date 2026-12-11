import { hash } from '../cells'
import type { Backdrop } from '../types'

// Café in the rain on the desktop: inside a Viennese café, looking out of a
// tall window at a rainy street. Houses across the street, a street lamp,
// wet cobbles. Below, on the marble table: a Melange with steam, a Kipferl,
// a glass of water and the newspaper, under a warm hanging lamp. The middle
// of the window stays dark and calm for the chat. More context, more rain,
// and the Kipferl gets eaten.

const LIT = '#ffd36b'

const r1 = (n: number): string => (Math.round(n * 10) / 10).toString()

// The window opening, inside the wooden frame.
const WX = 170
const WY = 60
const WW = 1260
const WH = 630

// The street lamp stands in the left pane, away from the hanging lamp.
const POLE = 330

// Windows of the houses across the street: lit ones glow, the rest are dark.
// Windows behind the street lamp pole are left out.
const houseWindows = (night: boolean): string =>
  Array.from({ length: 4 }, (_, row) =>
    Array.from({ length: 14 }, (_, col) => {
      const h = hash(row * 31 + col * 7 + 5)
      const x = 200 + col * 88 + (row % 2) * 6
      const y = 260 + row * 92
      // Keep the middle darker: fewer lit windows there.
      const middle = col >= 4 && col <= 9 && row <= 2
      const lit = night && h % (middle ? 7 : 3) === 0
      if (x < POLE + 10 && x + 38 > POLE - 10) {
        return ''
      }

      return `<rect x="${x}" y="${y}" width="38" height="56" fill="${lit ? LIT : '#1a2034'}" opacity="${lit ? (middle ? 0.45 : 0.8) : 1}"/>`
    }).join(''),
  ).join('')

// Where the copies of the rain tile sit; with the 300 px slide they cover the
// whole window at every moment of the animation.
const RAIN_SHIFTS = [-300, 0, 300, 600]

// One tile of rain streaks; the tile repeats every 300 px down.
const rain = (seed: number, count: number, length: number): string =>
  Array.from({ length: count }, (_, i) => {
    const h = hash(seed + i * 11)
    const x = h % 1600
    const y = (h >>> 11) % 300

    return `M${x} ${y}l-${r1(length * 0.18)} ${length}`
  }).join('')

// Drops on the glass: still ones and a few that slide down.
const drops = (): string =>
  Array.from({ length: 70 }, (_, i) => {
    const h = hash(i * 17 + 400)
    const x = WX + 10 + (h % (WW - 20))
    const y = WY + 10 + ((h >>> 10) % (WH - 40))
    const r = 2 + ((h >>> 20) % 4)
    const slide = i % 9 === 0 ? ` class="sl" style="animation-delay:-${(h >>> 5) % 14}s"` : ''

    return `<ellipse cx="${x}" cy="${y}" rx="${r1(r * 0.8)}" ry="${r}"${slide}/>`
  }).join('')

export const backdrop: Backdrop = ({ fill, local }) => {
  const night = local === null || local.hour < 8 || local.hour >= 17
  const streaks = 50 + Math.round(fill * 1.2)
  const eaten = fill >= 80
  // A grey November day is clearly lighter than the night.
  const skyTop = night ? '#141a2e' : '#66738e'
  const skyLow = night ? '#262f4a' : '#8a95ab'

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1600 900" preserveAspectRatio="xMidYMid slice">
<defs>
<linearGradient id="sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${skyTop}"/><stop offset="1" stop-color="${skyLow}"/></linearGradient>
<linearGradient id="street" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#2a3246"/><stop offset="1" stop-color="#1c2232"/></linearGradient>
<linearGradient id="marble" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#e2dacb"/><stop offset="1" stop-color="#b9b09e"/></linearGradient>
<radialGradient id="glow"><stop offset="0" stop-color="${LIT}" stop-opacity=".5"/><stop offset="1" stop-color="${LIT}" stop-opacity="0"/></radialGradient>
<radialGradient id="lamp"><stop offset="0" stop-color="#ffcf7a" stop-opacity=".42"/><stop offset="1" stop-color="#ffcf7a" stop-opacity="0"/></radialGradient>
<path id="r1" d="${rain(3, streaks, 34)}"/>
<path id="r2" d="${rain(77, Math.round(streaks / 2), 50)}"/>
<linearGradient id="refl" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${LIT}" stop-opacity=".55"/><stop offset="1" stop-color="${LIT}" stop-opacity="0"/></linearGradient>
<pattern id="damask" width="40" height="40" patternUnits="userSpaceOnUse"><rect width="40" height="40" fill="#4e2224"/><path d="M20 8l6 12-6 12-6-12z" fill="#6a3030"/><circle cx="0" cy="0" r="3" fill="#6a3030"/><circle cx="40" cy="40" r="3" fill="#6a3030"/></pattern>
<filter id="soft" x="-1" y="-1" width="3" height="3"><feGaussianBlur stdDeviation="6"/></filter>
<clipPath id="win"><rect x="${WX}" y="${WY}" width="${WW}" height="${WH}"/></clipPath>
</defs>
<style>
.ra{animation:ra 5s linear infinite}.rb{animation:rb 7s linear infinite}
@keyframes ra{to{transform:translate(-54px,300px)}}
@keyframes rb{to{transform:translate(-54px,300px)}}
.sl{animation:sl 14s ease-in infinite}
@keyframes sl{0%{transform:translateY(0);opacity:0}10%{opacity:1}100%{transform:translateY(120px);opacity:0}}
.st{transform-box:fill-box;transform-origin:center bottom;animation:st 8s ease-in-out infinite;opacity:0}
@keyframes st{0%{transform:translate(0,0) scale(.6);opacity:0}30%{opacity:.5}100%{transform:translate(14px,-120px) scale(1.6);opacity:0}}
.gl{animation:gl 9s ease-in-out infinite alternate}
@keyframes gl{to{opacity:.75}}
.walk{animation:walk 60s linear infinite}.w2{animation-delay:-34s;animation-duration:80s}
@keyframes walk{from{transform:translateX(-200px)}to{transform:translateX(1500px)}}
.rest{display:none}
@media (prefers-reduced-motion: reduce){.ra,.rb,.sl,.gl,.walk{animation:none}.walk{transform:translateX(680px)}.w2{transform:translateX(1100px)}.st{display:none}.rest{display:inline}}
</style>
<rect width="1600" height="900" fill="url(#damask)"/>
<g clip-path="url(#win)">
<rect x="${WX}" y="${WY}" width="${WW}" height="${WH}" fill="url(#sky)"/>
<path d="M170 250H300V200H420V240H560V180H700V230H860V190H1010V240H1160V200H1300V230H1430V700H170Z" fill="#20283e"/>
<g fill="#2a3249">${Array.from({ length: 8 }, (_, i) => `<rect x="${190 + i * 160}" y="${170 + (hash(i + 9) % 40)}" width="18" height="40"/>`).join('')}</g>
${houseWindows(night)}
<rect x="170" y="620" width="1260" height="80" fill="url(#street)"/>
<g fill="url(#refl)" opacity="${night ? 1 : 0.4}"><rect x="${POLE - 11}" y="625" width="22" height="70"/><rect x="834" y="625" width="16" height="60"/><rect x="1110" y="625" width="12" height="50"/></g>
<rect x="${POLE - 4}" y="330" width="8" height="300" fill="#151a28"/>
<path d="M${POLE - 20} 330h40l-8-26h-24z" fill="#151a28"/>
<circle cx="${POLE}" cy="322" r="${night ? 80 : 40}" fill="url(#glow)" class="gl"/>
<rect x="${POLE - 8}" y="306" width="16" height="16" fill="${LIT}" opacity="${night ? 1 : 0.6}"/>
<g class="walk"><g transform="translate(0 560)"><path d="M0 0q30-34 60 0z" fill="#7a2230"/><rect x="29" y="0" width="2" height="46" fill="#151a28"/><rect x="22" y="14" width="16" height="50" rx="6" fill="#151a28"/></g></g>
<g class="walk w2"><g transform="translate(0 570)"><path d="M0 0q26-30 52 0z" fill="#2e5b8b"/><rect x="25" y="0" width="2" height="40" fill="#151a28"/><rect x="18" y="12" width="14" height="46" rx="6" fill="#151a28"/></g></g>
<g stroke="#8fb0d8" stroke-width="1.6" opacity=".35" fill="none">${RAIN_SHIFTS.map(y => `<g transform="translate(0 ${y})"><use class="ra" href="#r1"/></g>`).join('')}</g>
<g stroke="#b8d4ee" stroke-width="2.2" opacity=".28" fill="none">${RAIN_SHIFTS.map(y => `<g transform="translate(0 ${y})"><use class="rb" href="#r2"/></g>`).join('')}</g>
<g fill="#cfe3f5" opacity=".45">${drops()}</g>
<g transform="translate(800 140) scale(-1 1)"><text x="0" y="0" text-anchor="middle" font-family="Georgia, serif" font-size="64" font-style="italic" fill="#e3b23c" opacity=".55" letter-spacing="10">Kaffeehaus</text></g>
</g>
<g fill="#4a2c14">
<rect x="${WX - 24}" y="${WY - 24}" width="${WW + 48}" height="24"/>
<rect x="${WX - 24}" y="${WY}" width="24" height="${WH}"/>
<rect x="${WX + WW}" y="${WY}" width="24" height="${WH}"/>
<rect x="${WX + WW / 3 - 7}" y="${WY}" width="14" height="${WH}"/>
<rect x="${WX + (WW * 2) / 3 - 7}" y="${WY}" width="14" height="${WH}"/>
<rect x="${WX}" y="196" width="${WW}" height="12"/>
</g>
<rect x="0" y="690" width="1600" height="30" fill="#3a2212"/>
<rect x="0" y="690" width="1600" height="4" fill="#b8893a" opacity=".7"/>
<path d="M1300 0V236" stroke="#1a1008" stroke-width="3"/>
<circle cx="1300" cy="330" r="360" fill="url(#lamp)" class="gl"/>
<path d="M1240 276q60-60 120 0z" fill="#c98a2e"/>
<ellipse cx="1300" cy="276" rx="60" ry="8" fill="#ffd36b"/>
<rect x="1293" y="224" width="14" height="12" fill="#8a5a20"/>
<rect x="0" y="720" width="1600" height="180" fill="url(#marble)"/>
<g stroke="#9e9584" stroke-width="1.5" fill="none" opacity=".5"><path d="M60 760c120 30 160 0 260 40s140 60 220 50M700 900c40-60 120-80 200-90s160 20 260-30M1180 740c60 40 150 50 240 30"/></g>
<rect x="0" y="720" width="1600" height="6" fill="#f2ece0" opacity=".7"/>
<ellipse cx="1300" cy="800" rx="420" ry="90" fill="url(#lamp)"/>
<g transform="translate(250 830)">
<ellipse cx="0" cy="0" rx="110" ry="26" fill="#f4f1ea"/><ellipse cx="0" cy="-3" rx="88" ry="18" fill="#e8e2d4"/>
${eaten ? '<g fill="#c08a52"><circle cx="-20" cy="-4" r="4"/><circle cx="8" cy="0" r="3"/><circle cx="30" cy="-6" r="2.5"/><circle cx="-4" cy="-10" r="2"/></g>' : '<path d="M-78 -2q-10-30 20-46q38-18 76 0q30 16 20 46q-14-26-58-28q-44 2-58 28z" fill="#c98a4a"/><path d="M-62 -14q-4-22 18-32q34-14 70 0q22 10 18 32q-18-18-53-20q-35 2-53 20z" fill="#dba25e"/><path d="M-50 -38l10 18M-24 -50l6 22M4 -54v24M30 -50l-6 22M54 -38l-10 18" stroke="#8a5420" stroke-width="3" stroke-linecap="round"/>'}
</g>
<g transform="translate(470 820)">
<ellipse cx="0" cy="10" rx="96" ry="22" fill="#f4f1ea"/><ellipse cx="0" cy="8" rx="70" ry="14" fill="#e3ddcf"/>
<path d="M-50 -60h100l-10 62q-40 14-80 0z" fill="#f8f6f0"/>
<path d="M50 -44q30 0 26 22q-4 18-30 16" stroke="#f8f6f0" stroke-width="9" fill="none"/>
<ellipse cx="0" cy="-60" rx="50" ry="11" fill="#e8d2ad"/>
<path d="M-6 -62q-8-8 0-10q6 2 6 6q0-4 6-6q8 2 0 10l-6 5z" fill="#9b6a3e" opacity=".8"/>
<rect x="-14" y="32" width="70" height="6" rx="3" fill="#c0c4c8" transform="rotate(-8)"/>
</g>
<g fill="#f4f1ea" filter="url(#soft)">
${Array.from({ length: 4 }, (_, i) => `<ellipse class="st" style="animation-delay:-${i * 2}s" cx="${462 + i * 6}" cy="745" rx="12" ry="22"/>`).join('')}
<g class="rest"><ellipse cx="470" cy="730" rx="14" ry="26" opacity=".25"/><ellipse cx="482" cy="680" rx="18" ry="30" opacity=".14"/></g>
</g>
<g transform="translate(640 800)">
<ellipse cx="0" cy="44" rx="60" ry="14" fill="#c0c4c8"/>
<path d="M-26 -40h52l-6 80h-40z" fill="#dfeaf2" opacity=".55"/><path d="M-24 -10h48l-4 50h-40z" fill="#bcd3e2" opacity=".5"/>
<path d="M-26 -40h52" stroke="#f4f8fb" stroke-width="2"/>
</g>
<g transform="translate(1180 815) rotate(-6)">
<rect x="-150" y="-70" width="300" height="150" fill="#ece5d3"/>
<rect x="-150" y="-70" width="150" height="150" fill="#f3eddd"/>
<path d="M0 -70V80" stroke="#cfc6b0" stroke-width="2"/>
<rect x="-4" y="-90" width="8" height="190" rx="3" fill="#6b4422"/>
<rect x="-136" y="-56" width="122" height="16" fill="#3a3a44"/>
<rect x="14" y="-56" width="120" height="10" fill="#3a3a44"/>
<g fill="#9a978f">${Array.from({ length: 9 }, (_, i) => `<rect x="-136" y="${-30 + i * 11}" width="${hash(i + 3) % 2 ? 122 : 100}" height="4"/><rect x="14" y="${-38 + i * 12}" width="${hash(i + 21) % 2 ? 120 : 90}" height="4"/>`).join('')}</g>
<rect x="14" y="40" width="56" height="34" fill="#b9b2a0"/>
</g>
</svg>`
}

// What the desktop backdrop shows, for screen readers.
export const alt =
  'Inside a Viennese café on a rainy evening: rain streams down the tall window, people with umbrellas pass the lit houses and a street lamp across the street, and on the marble table under a warm hanging lamp stand a steaming Melange, a Kipferl, a glass of water and an open newspaper'
