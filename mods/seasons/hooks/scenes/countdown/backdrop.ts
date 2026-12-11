// The desktop backdrop: the town square on New Year's Eve. The cathedral and
// its Pummerin bell on the left, the town hall with the big clock on the right,
// houses between, the crowd along the bottom. The clock hands turn in real time.
import { hash } from '../cells'
import type { Backdrop } from '../types'
import { momentAt } from './clock'

const HATS = ['#d7263d', '#2e8b57', '#e3b23c', '#9fd8ef', '#c45ab3', '#e6eef5']
const COATS = ['#1c2033', '#241c2c', '#1e2630', '#22203a']
const HOUSES = ['#2f2a44', '#342c40', '#2b3249', '#312f45']
// The clock's middle.
const CX = 1340
const CY = 330

const r1 = (n: number): number => Math.round(n * 10) / 10

const stars = (): string =>
  Array.from({ length: 70 }, (_, i) => {
    const h = hash(i * 7 + 3)
    const x = h % 1600
    const y = (h >>> 11) % 520
    const r = 0.8 + ((h >>> 21) % 3) * 0.5

    return `<circle cx="${x}" cy="${y}" r="${r}"${i % 4 === 0 ? ' class="tw"' : ''}/>`
  }).join('')

// The cathedral: nave roof with its zigzag tiles, the south tower's spire,
// and the bell in a lit opening.
const cathedral = (): string => `
<polygon points="60,640 140,560 520,560 600,640" fill="url(#tiles)"/>
<rect x="60" y="640" width="540" height="170" fill="#2a3048"/>
${[90, 330, 410, 490].map(x => `<path d="M${x} 760 v-70 q15 -26 30 0 v70z" fill="#ffd36b" opacity=".55"/>`).join('')}
<polygon points="230,60 300,520 300,800 160,800 160,520" fill="#3c4462"/>
<polygon points="230,60 252,200 208,200" fill="#4a5374"/>
${Array.from({ length: 9 }, (_, i) => {
    const y = 120 + i * 45
    const half = r1(((y - 60) / 460) * 70)

    return `<path d="M${r1(230 - half)} ${y} l-7 -6 M${r1(230 + half)} ${y} l7 -6" stroke="#5a6380" stroke-width="3"/>`
  }).join('')}
<path d="M205 470 v-40 q25 -34 50 0 v40z" fill="#141a2c"/>
<g class="bell"><path d="M230 438 q-14 0 -15 20 l-5 8 h40 l-5 -8 q-1 -20 -15 -20z" fill="#e3b23c"/><circle cx="230" cy="469" r="3" fill="#b8892a"/></g>
<path class="ring" d="M190 440 q-12 16 0 32 M270 440 q12 16 0 32" stroke="#e3b23c" stroke-width="3" fill="none"/>`

// The houses round the square, snow on the roofs, windows lit.
const houses = (): string => {
  const parts: string[] = []
  let x = 610

  for (let i = 0; x < 1230; i += 1) {
    const h = hash(i * 13 + 41)
    const w = 90 + (h % 50)
    const top = 560 + ((h >>> 6) % 70)
    const end = Math.min(1230, x + w)

    parts.push(`<rect x="${x}" y="${top}" width="${end - x}" height="${810 - top}" fill="${HOUSES[i % HOUSES.length]}"/>`)
    parts.push(`<rect x="${x - 3}" y="${top - 6}" width="${end - x + 6}" height="8" rx="3" fill="#e6eef5" opacity=".85"/>`)
    for (let wy = top + 22; wy < 760; wy += 46) {
      for (let wx = x + 14; wx < end - 22; wx += 30) {
        const lit = hash(wx * 3 + wy) % 3 !== 0

        parts.push(`<rect x="${wx}" y="${wy}" width="14" height="22" fill="${lit ? '#ffd36b' : '#1b2138'}"${lit ? ' opacity=".8"' : ''}/>`)
      }
    }
    x = end
  }

  return parts.join('')
}

// The town hall and its clock. Each hand sits at the drawn time and turns on from there.
const hall = (minuteDeg: number, hourDeg: number, year: number): string => {
  const marks = Array.from({ length: 12 }, (_, i) => `<line x1="${CX}" y1="${CY - 70}" x2="${CX}" y2="${CY - (i % 3 === 0 ? 56 : 62)}" transform="rotate(${i * 30} ${CX} ${CY})"/>`).join('')

  return `
<polygon points="1340,70 1460,200 1220,200" fill="#4f8f7a"/>
<rect x="1220" y="200" width="240" height="610" fill="#3a3f58"/>
<rect x="1180" y="520" width="320" height="290" fill="#41465f"/>
<polygon points="1170,520 1340,450 1510,520" fill="#4f8f7a"/>
<rect x="1172" y="515" width="336" height="9" rx="4" fill="#e6eef5" opacity=".85"/>
<circle cx="${CX}" cy="${CY}" r="96" fill="#2a2f45"/>
<circle cx="${CX}" cy="${CY}" r="84" fill="url(#face)"/>
<circle cx="${CX}" cy="${CY}" r="84" fill="none" stroke="#e3b23c" stroke-width="5"/>
<g stroke="#3a2a12" stroke-width="4" stroke-linecap="round">${marks}</g>
<g transform="rotate(${r1(hourDeg)} ${CX} ${CY})"><g class="hr"><line x1="${CX}" y1="${CY + 8}" x2="${CX}" y2="${CY - 42}" stroke="#2a1d0c" stroke-width="7" stroke-linecap="round"/></g></g>
<g transform="rotate(${r1(minuteDeg)} ${CX} ${CY})"><g class="mn"><line x1="${CX}" y1="${CY + 10}" x2="${CX}" y2="${CY - 66}" stroke="#2a1d0c" stroke-width="4" stroke-linecap="round"/></g></g>
<circle cx="${CX}" cy="${CY}" r="6" fill="#e3b23c"/>
${[1215, 1275, 1375, 1435].map(x => `<rect x="${x}" y="590" width="30" height="50" rx="12" fill="#ffd36b" opacity=".7"/>`).join('')}
<path d="M1310 810 v-90 q30 -40 60 0 v90z" fill="#241a10"/>
<text x="1340" y="690" text-anchor="middle" font-family="Georgia, serif" font-size="30" fill="#e3b23c">Prosit ${year}</text>`
}

// Street lamps with a warm glow.
const lamps = (): string =>
  [560, 1110].map(x => `<circle cx="${x}" cy="660" r="70" fill="url(#glow)"/><rect x="${x - 3}" y="660" width="6" height="150" fill="#1a1d2a"/><rect x="${x - 11}" y="645" width="22" height="22" rx="4" fill="#ffd36b"/>`).join('')

// The crowd: two rows of people seen from behind, bobble hats on, a few sparklers.
const crowd = (fill: number): string => {
  const count = 34 + Math.round(Math.min(100, Math.max(0, fill)) * 0.3)
  const parts: string[] = []

  for (const [row, y, scale] of [[0, 805, 0.7], [1, 850, 1]] as const) {
    // Bodies first, then heads, so no coat hides a head in the same row.
    const bodies: string[] = []
    const heads: string[] = []

    for (let i = 0; i < count; i += 1) {
      const h = hash(i * 31 + row * 977 + 5)
      const x = r1((i + 0.5) * (1600 / count) + ((h % 21) - 10))
      const coat = COATS[(h >>> 5) % COATS.length]
      const hat = HATS[(h >>> 9) % HATS.length]
      const s = scale

      const at = `transform="translate(${x} ${y}) scale(${s})"`

      bodies.push(`<path ${at} d="M-24 60 q0 -44 24 -44 q24 0 24 44z" fill="${coat}"/>`)
      heads.push(`<g ${at}><circle cy="-6" r="15" fill="#3a3140"/><path d="M-15 -8 q15 -26 30 0z" fill="${hat}"/><circle cy="-24" r="5" fill="${hat}"/></g>`)
      if ((h >>> 13) % 9 === 0) {
        heads.push(`<g transform="translate(${r1(x + 22 * s)} ${y - 30})"><line y2="-40" stroke="#8a8f9c" stroke-width="2"/><circle class="sp" cy="-42" r="13" fill="url(#spark)"/></g>`)
      }
    }
    parts.push(...bodies, ...heads)
  }

  return parts.join('')
}

// Donauwalzer notes rising at the sides once it is midnight.
const notes = (): string =>
  Array.from({ length: 10 }, (_, i) => {
    const h = hash(i * 17 + 9)
    const x = i < 5 ? 40 + (h % 420) : 1080 + (h % 480)
    const y = 520 + ((h >>> 8) % 160)

    return `<text class="note n${i % 3}" x="${x}" y="${y}" font-size="${34 + (h % 16)}">${i % 3 === 0 ? '♫' : '♪'}</text>`
  }).join('')

export const backdrop: Backdrop = input => {
  const moment = momentAt(0, input.local)
  // Hands at the drawn time (23:55 in the demo); seconds are not known, so whole minutes.
  const minute = moment.real ? moment.minute : 55
  const hour = moment.hour % 12
  const minuteDeg = minute * 6
  const hourDeg = hour * 30 + minute / 2
  // Bell and notes start at midnight: now if it is past, else when it comes
  // (counted in whole minutes, so up to a minute late).
  const party = moment.real ? (moment.since >= 0 ? 0 : moment.left) : null
  const partyStyle =
    party === null
      ? ''
      : `.bell{animation:swing 4s ease-in-out ${party}s infinite}.ring{animation:ring 4s ease-in-out ${party}s infinite}.note{animation:rise 12s linear ${party}s infinite}.n1{animation-delay:${party + 4}s}.n2{animation-delay:${party + 8}s}`

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1600 900" preserveAspectRatio="xMidYMid slice">
<defs>
<linearGradient id="sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#0d1226"/><stop offset=".7" stop-color="#262f4a"/><stop offset="1" stop-color="#303a58"/></linearGradient>
<radialGradient id="face"><stop offset="0" stop-color="#fff4c2"/><stop offset="1" stop-color="#ecd9a0"/></radialGradient>
<radialGradient id="glow"><stop offset="0" stop-color="#ffd36b" stop-opacity=".45"/><stop offset="1" stop-color="#ffd36b" stop-opacity="0"/></radialGradient>
<radialGradient id="spark"><stop offset="0" stop-color="#fff4c2"/><stop offset=".4" stop-color="#ffb347" stop-opacity=".8"/><stop offset="1" stop-color="#ff8c1a" stop-opacity="0"/></radialGradient>
<pattern id="tiles" width="40" height="24" patternUnits="userSpaceOnUse"><rect width="40" height="24" fill="#2e5a4a"/><path d="M0 12 l10 -10 l10 10 l10 -10 l10 10" stroke="#e3b23c" stroke-width="4" fill="none"/><path d="M0 22 l10 -10 l10 10 l10 -10 l10 10" stroke="#e6eef5" stroke-width="3" fill="none" opacity=".7"/></pattern>
</defs>
<style>
.tw{animation:tw 7s ease-in-out infinite alternate}
@keyframes tw{to{opacity:.3}}
.mn,.hr{transform-box:view-box;transform-origin:${CX}px ${CY}px}
.mn{animation:turn 3600s linear infinite}
.hr{animation:turn 43200s linear infinite}
@keyframes turn{to{transform:rotate(360deg)}}
.sp{animation:sp 4s ease-in-out infinite alternate}
@keyframes sp{to{opacity:.45}}
.bell{transform-box:view-box;transform-origin:230px 436px}
.ring{opacity:0}
.note{fill:#e3b23c;font-family:Georgia, serif;opacity:0}
@keyframes swing{0%,100%{transform:rotate(-8deg)}50%{transform:rotate(8deg)}}
@keyframes ring{0%,100%{opacity:0}50%{opacity:.8}}
@keyframes rise{0%{opacity:0;transform:translateY(0)}20%{opacity:.85}100%{opacity:0;transform:translateY(-200px)}}
${partyStyle}
@media (prefers-reduced-motion: reduce){.tw,.mn,.hr,.sp,.bell,.ring,.note,.n1,.n2{animation:none}}
</style>
<rect width="1600" height="900" fill="url(#sky)"/>
<g fill="#fff4c2">${stars()}</g>
${houses()}
${cathedral()}
${hall(minuteDeg, hourDeg, moment.year)}
<rect y="800" width="1600" height="100" fill="#262e45"/>
${lamps()}
<g>${notes()}</g>
${crowd(input.fill)}
</svg>`
}

// What the desktop backdrop shows, for screen readers.
export const alt =
  'New Year\'s Eve on the town square at night: the cathedral spire with its big bell on the left, the town hall with a large clock near midnight on the right, lit houses between, and a crowd in bobble hats with sparklers along the bottom.'
