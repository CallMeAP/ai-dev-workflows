// Lehrerzimmer bei Nacht on the desktop: the dark school low on the right with
// one warm window, a person at a laptop inside, envelopes gliding in to it. A
// tree with an owl and a street lamp on the left, stars and a crescent moon
// above. The middle stays dark and quiet for the chat. More context, more
// computers glow blue in standby.
import { hash } from '../cells'
import type { Backdrop, LocalTime } from '../types'

const WARM = '#ffd56b'
const STAR = '#fff4c2'

const r1 = (n: number): string => (Math.round(n * 10) / 10).toString()

// Dusk around 17-18 h and 6 h, as in the band.
const isDusk = (local: LocalTime | null): boolean => local !== null && (local.hour === 17 || local.hour === 18 || local.hour === 6)

// Stars in the upper sky; every fourth one twinkles.
const stars = (): string =>
  Array.from({ length: 110 }, (_, i) => {
    const h = hash(i * 11 + 401)
    const x = h % 1600
    const y = ((h >>> 11) % 480) + 10
    const r = 0.8 + ((h >>> 21) % 4) * 0.4
    const cls = i % 4 === 0 ? ` class="tw t${i % 3}"` : ''

    return `<circle cx="${x}" cy="${y}" r="${r1(r)}"${cls}/>`
  }).join('')

// The building: walls x 1000-1540, from y 470 down to the ground at 780.
const LEFT = 1000
const COLS = 7
const FLOORS = 3
const WIN_W = 50
const WIN_H = 56
const winX = (c: number): number => LEFT + 34 + c * 72
const winY = (f: number): number => 500 + f * 92
// The Lehrerzimmer: middle floor, first window.
const LIT_F = 1
const LIT_C = 0
// The door sits under the fourth window.
const DOOR_C = 3

const windows = (standby: number): string =>
  Array.from({ length: FLOORS * COLS }, (_, i) => {
    const f = Math.floor(i / COLS)
    const c = i % COLS
    if ((f === LIT_F && c === LIT_C) || (f === FLOORS - 1 && c === DOOR_C)) {
      return ''
    }
    const glow = hash(i * 17 + 3) % 6 < standby
    const x = winX(c)
    const y = winY(f)

    return `<rect x="${x}" y="${y}" width="${WIN_W}" height="${WIN_H}" fill="${glow ? '#2a3d66' : '#1a2238'}"/><path d="M${x + WIN_W / 2} ${y}V${y + WIN_H}M${x} ${y + WIN_H / 2}H${x + WIN_W}" stroke="#2c3654" stroke-width="3"/>`
  }).join('')

// The lit window, with a person at a laptop and a cup.
const litWindow = (): string => {
  const x = winX(LIT_C) - 6
  const y = winY(LIT_F) - 4
  const w = WIN_W + 12
  const h = WIN_H + 8

  return `<circle cx="${x + w / 2}" cy="${y + h / 2}" r="110" fill="url(#glow)" class="gl"/>
<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${WARM}"/>
<circle cx="${x + 22}" cy="${y + 22}" r="8" fill="#5a3a24"/>
<path d="M${x + 10} ${y + h}V${y + 42}Q${x + 22} ${y + 30} ${x + 34} ${y + 42}V${y + h}Z" fill="#0065ae"/>
<rect x="${x + 34}" y="${y + 36}" width="18" height="13" rx="1" fill="#9fd8ef" class="sc"/>
<rect x="${x + 30}" y="${y + 49}" width="26" height="3" fill="#4A4A4A"/>
<rect x="${x + 4}" y="${y + 52}" width="${w - 8}" height="4" fill="#7a4a2a"/>
<rect x="${x + 54}" y="${y + 44}" width="5" height="8" fill="#c50c1f"/>
<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="none" stroke="#dedc00" stroke-width="3"/>`
}

// An envelope: a small white card with a fold.
const envelope = (cls: string, delay: number): string =>
  `<g class="${cls}" style="animation-delay:-${delay}s"><rect x="-14" y="-9" width="28" height="18" rx="2" fill="#f4f4f4"/><path d="M-14 -9L0 2L14 -9" fill="none" stroke="#9aa3b5" stroke-width="2"/></g>`

export const backdrop: Backdrop = ({ fill, local }) => {
  const dusk = isDusk(local)
  const standby = Math.min(5, Math.floor(fill / 20))
  // The moon wanders over the left sky through the night.
  const share = local === null ? 0.3 : (((local.hour + 6) % 24) + 24) % 24 / 24
  const moonX = Math.round(120 + share * 420)
  const top = dusk ? '#0c1f45' : '#050d1e'
  const mid = dusk ? '#1a4180' : '#0b1a36'
  const low = dusk ? '#2d68a8' : '#142f59'
  const gx = LEFT + 270
  const doorX = winX(DOOR_C) - 4
  const litX = winX(LIT_C) + WIN_W / 2
  const litY = winY(LIT_F) + WIN_H / 2

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1600 900" preserveAspectRatio="xMidYMid slice">
<defs>
<linearGradient id="sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${top}"/><stop offset=".55" stop-color="${mid}"/><stop offset=".85" stop-color="${low}"/></linearGradient>
<radialGradient id="glow"><stop offset="0" stop-color="${WARM}" stop-opacity=".45"/><stop offset="1" stop-color="${WARM}" stop-opacity="0"/></radialGradient>
<radialGradient id="lamp"><stop offset="0" stop-color="#ffe9a0" stop-opacity=".5"/><stop offset="1" stop-color="#ffe9a0" stop-opacity="0"/></radialGradient>
<radialGradient id="halo"><stop offset="0" stop-color="${STAR}" stop-opacity=".18"/><stop offset="1" stop-color="${STAR}" stop-opacity="0"/></radialGradient>
<mask id="moon"><circle cx="${moonX}" cy="150" r="42" fill="#fff"/><circle cx="${moonX + 22}" cy="136" r="38" fill="#000"/></mask>
</defs>
<style>
.tw{animation:tw 7s ease-in-out infinite alternate}.t1{animation-delay:-2.5s}.t2{animation-delay:-5s}
@keyframes tw{to{opacity:.3}}
.gl{animation:gl 5s ease-in-out infinite alternate}
@keyframes gl{to{opacity:.65}}
.sc{animation:sc 3s steps(2) infinite}
@keyframes sc{50%{fill:#c8ecf8}}
.en{opacity:0;animation:en 16s ease-in-out infinite}
@keyframes en{0%{transform:translate(260px,360px) rotate(-8deg);opacity:0}8%{opacity:1}45%{transform:translate(${r1((260 + litX) / 2)}px,300px) rotate(4deg);opacity:1}62%{transform:translate(${litX}px,${litY}px) scale(.6);opacity:0}100%{transform:translate(${litX}px,${litY}px);opacity:0}}
.lp{animation:lp 11s linear infinite}
@keyframes lp{0%,91%,95%,100%{opacity:1}93%{opacity:.35}}
@media (prefers-reduced-motion: reduce){.tw,.gl,.sc,.lp{animation:none}.en{display:none}}
</style>
<rect width="1600" height="900" fill="url(#sky)"/>
<g fill="${STAR}">${stars()}</g>
<circle cx="${moonX}" cy="150" r="120" fill="url(#halo)"/>
<rect x="${moonX - 50}" y="100" width="100" height="100" fill="${STAR}" mask="url(#moon)"/>
<path d="M0 760C300 735 620 770 900 750S1350 730 1600 748V900H0Z" fill="#0f1c2e"/>
<rect x="${LEFT}" y="470" width="540" height="312" fill="#33353d"/>
<rect x="${LEFT}" y="470" width="10" height="312" fill="#2a2c33"/>
<rect x="${LEFT + 530}" y="470" width="10" height="312" fill="#2a2c33"/>
<path d="M${LEFT - 20} 474L${LEFT + 10} 440H${LEFT + 530}L${LEFT + 560} 474Z" fill="#7a1420"/>
<path d="M${gx - 70} 442L${gx} 380L${gx + 70} 442Z" fill="#7a1420"/>
<circle cx="${gx}" cy="420" r="20" fill="#f4f4f4"/><circle cx="${gx}" cy="420" r="20" fill="none" stroke="#4A4A4A" stroke-width="3"/>
<path d="M${gx} 420V407M${gx} 420L${gx + 9} 424" stroke="#4A4A4A" stroke-width="3" stroke-linecap="round"/>
<text x="${LEFT + 40}" y="465" font-family="sans-serif" font-size="20" font-weight="bold" fill="#c9c7a0" letter-spacing="4">SCHULE</text>
${windows(standby)}
${litWindow()}
<rect x="${doorX}" y="${winY(FLOORS - 1) - 6}" width="58" height="${782 - winY(FLOORS - 1) + 6}" fill="#23180f"/>
<circle cx="${doorX + 48}" cy="${winY(FLOORS - 1) + 50}" r="3" fill="#dedc00"/>
<rect x="${doorX + 14}" y="${winY(FLOORS - 1) - 22}" width="30" height="10" rx="2" fill="#68b022"/>
<circle cx="${doorX + 82}" cy="${winY(FLOORS - 1) + 26}" r="11" fill="#B5007C"/><circle cx="${doorX + 82}" cy="${winY(FLOORS - 1) + 26}" r="5" fill="#dedc00"/>
<path d="M0 780H1600V900H0Z" fill="#13221a"/>
<path d="M${doorX} 782H${doorX + 58}L${doorX + 110} 900H${doorX - 60}Z" fill="#2c3140"/>
<g fill="#2f5a2a">${Array.from({ length: 40 }, (_, i) => {
    const h = hash(i * 29 + 7)
    const x = h % 1600
    const y = 800 + ((h >>> 9) % 90)

    return `<path d="M${x} ${y}l3 -9l3 9Z"/>`
  }).join('')}</g>
<g class="lp"><ellipse cx="880" cy="786" rx="90" ry="16" fill="url(#lamp)"/><circle cx="880" cy="600" r="70" fill="url(#lamp)"/><circle cx="880" cy="600" r="10" fill="#ffe9a0"/></g>
<rect x="876" y="608" width="8" height="176" fill="#8a8f9a"/><rect x="866" y="596" width="28" height="6" rx="3" fill="#8a8f9a"/>
<rect x="232" y="640" width="26" height="144" fill="#4a3320"/>
<ellipse cx="245" cy="600" rx="110" ry="96" fill="#1d3b24"/>
<ellipse cx="200" cy="640" rx="70" ry="54" fill="#1a3420"/>
<rect x="190" y="602" width="140" height="10" rx="5" fill="#3a2a1a"/>
<g transform="translate(268 576)"><ellipse cx="0" cy="0" rx="18" ry="24" fill="#6a5440"/><path d="M-14 -18L-10 -30L-4 -20ZM14 -18L10 -30L4 -20Z" fill="#6a5440"/><circle cx="-7" cy="-8" r="6" fill="#dedc00"/><circle cx="7" cy="-8" r="6" fill="#dedc00"/><circle cx="-7" cy="-8" r="2.5" fill="#1a1a1a"/><circle cx="7" cy="-8" r="2.5" fill="#1a1a1a"/><path d="M-3 0L0 5L3 0Z" fill="#c8a040"/></g>
${envelope('en', 0)}${envelope('en', 8)}
</svg>`
}

// What the desktop backdrop shows, for screen readers.
export const alt =
  'Eine Schule bei Nacht: Nur im Lehrerzimmer brennt noch Licht, dort arbeitet jemand am Laptop. Briefumschläge schweben zum Fenster, eine Eule sitzt im Baum, daneben leuchtet eine Straßenlaterne, darüber Sterne und eine Mondsichel'
