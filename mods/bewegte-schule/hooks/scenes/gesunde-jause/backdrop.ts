// Gesunde Jause on the desktop: the school buffet in flat colours. A green
// counter at the bottom left with apples, carrots, bread and bananas in the
// glass display, water bottles on the shelf behind it and the cook; kids
// queue on the right, the first one holds up an apple. A garland in the brand
// colours runs under the ceiling. The kids bob a little (CSS only, still under
// reduced motion). At night the shutter is down and nobody is there. The
// middle of the wall stays plain for the chat.
import { hash } from '../cells'
import type { Backdrop } from '../types'
import { isNight } from './band'

const BRAND = ['#0065ae', '#68b022', '#dedc00', '#c50c1f', '#B5007C']
const SKIN = ['#e8c4a2', '#c99a74', '#f0d2b4', '#a8764e']
const HAIR = ['#3a2a1a', '#a8642a', '#d9b25a', '#2a1a10', '#5a3a22']

// A kid standing in the queue, seen from the side, facing left.
const kid = (x: number, i: number, first: boolean): string => {
  const top = BRAND[(i + 2) % BRAND.length] as string
  const skin = SKIN[hash(i + 3) % SKIN.length] as string
  const hair = HAIR[hash(i + 9) % HAIR.length] as string
  const tall = 150 + (hash(i * 5 + 1) % 30)
  const arm = first
    ? `<path d="M-6 ${-tall + 70}L-40 ${-tall + 30}" stroke="${top}" stroke-width="10" stroke-linecap="round"/><circle cx="-44" cy="${-tall + 20}" r="13" fill="#c50c1f"/><path d="M-44 ${-tall + 8}l3 -8" stroke="#4a6a2a" stroke-width="3"/>`
    : `<path d="M-4 ${-tall + 70}L-10 ${-tall + 120}" stroke="${top}" stroke-width="10" stroke-linecap="round"/>`

  return `<g transform="translate(${x} 840)"><g class="k${i % 3}">
<path d="M-8 -60L-10 0M8 -60L10 0" stroke="#3a4a6a" stroke-width="12" stroke-linecap="round"/>
<path d="M-20 -56L-16 ${-tall + 60}H16L20 -56Z" fill="${top}"/>
${arm}
<circle cx="0" cy="${-tall + 36}" r="22" fill="${skin}"/>
<path d="M-22 ${-tall + 36}Q-20 ${-tall + 8} 4 ${-tall + 10}Q24 ${-tall + 14} 22 ${-tall + 34}Q8 ${-tall + 22} -2 ${-tall + 26}Q-10 ${-tall + 34} -22 ${-tall + 36}Z" fill="${hair}"/>
<circle cx="-10" cy="${-tall + 36}" r="2.4" fill="#2a2a2a"/><path d="M-16 ${-tall + 46}Q-11 ${-tall + 50} -6 ${-tall + 46}" stroke="#2a2a2a" stroke-width="2" fill="none"/></g></g>`
}

// Snacks in the display, from left to right.
const snack = (x: number, y: number, i: number): string => {
  switch (i % 4) {
    case 0:
      return `<circle cx="${x}" cy="${y}" r="16" fill="#c50c1f"/><path d="M${x} ${y - 16}l4 -9" stroke="#4a6a2a" stroke-width="3"/><ellipse cx="${x + 8}" cy="${y - 20}" rx="7" ry="3" fill="#68b022"/>`
    case 1:
      return `<path d="M${x - 22} ${y - 8}L${x + 22} ${y - 2}L${x - 22} ${y + 6}Z" fill="#f08a24"/><path d="M${x - 22} ${y - 4}l-12 -8M${x - 22} ${y}l-12 4" stroke="#68b022" stroke-width="4" stroke-linecap="round"/>`
    case 2:
      return `<ellipse cx="${x}" cy="${y + 2}" rx="26" ry="15" fill="#c8894a"/><path d="M${x - 12} ${y - 6}l6 8M${x} ${y - 8}l6 8M${x + 12} ${y - 6}l6 8" stroke="#a0662e" stroke-width="3"/>`
    default:
      return `<path d="M${x - 24} ${y - 10}Q${x} ${y + 22} ${x + 24} ${y - 10}Q${x} ${y + 8} ${x - 24} ${y - 10}Z" fill="#e8d23a"/>`
  }
}

export const backdrop: Backdrop = ({ fill, local }) => {
  const night = isNight(local)
  const wall = night ? '#363444' : '#f6ecd6'
  const floor = night ? '#3a3844' : '#d8d2c4'
  const tile = night ? '#34323e' : '#cbc4b4'
  const pane = night ? '#1b2138' : '#8ec5ea'
  // The fuller the context, the longer the queue.
  const queue = 3 + Math.round(fill / 25)
  const kids = night ? '' : Array.from({ length: queue }, (_, i) => kid(900 + i * 95, i, i === 0)).join('\n')
  const garland = Array.from({ length: 40 }, (_, i) => {
    const x = 20 + i * 40
    const y = 64 + Math.round(Math.sin((i / 39) * Math.PI * 4) * 8)

    return `<circle cx="${x}" cy="${y}" r="9" fill="${BRAND[i % BRAND.length]}"/>`
  }).join('')
  const tiles = Array.from({ length: 20 }, (_, i) => `<rect x="${i * 80}" y="840" width="40" height="60" fill="${tile}"/>`).join('')
  const bottles = Array.from({ length: 12 }, (_, i) => {
    const x = 80 + i * 56

    return `<rect x="${x}" y="470" width="24" height="64" rx="8" fill="#8fd0f5" opacity="${night ? 0.4 : 0.9}"/><rect x="${x + 6}" y="460" width="12" height="12" fill="#0065ae" opacity="${night ? 0.4 : 1}"/>`
  }).join('')
  const display = night
    ? `<rect x="60" y="560" width="760" height="90" fill="#6a6a72"/>${Array.from({ length: 8 }, (_, i) => `<line x1="60" x2="820" y1="${572 + i * 10}" y2="${572 + i * 10}" stroke="#5a5a62" stroke-width="3"/>`).join('')}<text x="440" y="620" font-family="sans-serif" font-size="30" fill="#c8c8d0" text-anchor="middle">Geschlossen</text>`
    : `<rect x="60" y="560" width="760" height="90" fill="#e4f1f7" opacity=".9"/>${Array.from({ length: 13 }, (_, i) => snack(110 + i * 56, 616, i)).join('')}`
  const stars = night
    ? Array.from({ length: 12 }, (_, i) => {
        const h = hash(i * 13 + 5)
        return `<circle cx="${1196 + (h % 300)}" cy="${170 + ((h >>> 9) % 230)}" r="2"/>`
      }).join('')
    : ''

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1600 900" preserveAspectRatio="xMidYMid slice">
<style>
.k0{animation:b 3s ease-in-out infinite}.k1{animation:b 3.6s ease-in-out infinite}.k2{animation:b 4.2s ease-in-out infinite}
@keyframes b{0%,100%{transform:translateY(0)}50%{transform:translateY(-6px)}}
.cl{animation:cl 70s linear infinite}@keyframes cl{to{transform:translateX(240px)}}
@media (prefers-reduced-motion: reduce){.k0,.k1,.k2,.cl{animation:none}}
</style>
<rect width="1600" height="900" fill="${wall}"/>
<rect width="1600" height="40" fill="${night ? '#2c2c38' : '#ece7dc'}"/>
<path d="M0 64Q200 80 400 64T800 64T1200 64T1600 64" stroke="#9a9a9a" stroke-width="2" fill="none"/>
<g opacity="${night ? 0.4 : 1}">${garland}</g>
<rect y="840" width="1600" height="60" fill="${floor}"/>${tiles}
<g>
<rect x="60" y="150" width="300" height="200" fill="#7a4a2a"/><rect x="72" y="162" width="276" height="176" fill="${night ? '#22402b' : '#2f5d3a'}"/>
<g font-family="sans-serif" fill="#f4f4f4" opacity="${night ? 0.5 : 0.9}"><text x="96" y="220" font-size="34">${night ? 'Bis morgen!' : 'Heute:'}</text>${night ? '' : '<text x="96" y="272" font-size="30">Apfel, Karotte</text><text x="96" y="316" font-size="30">Brot, Wasser</text>'}</g>
</g>
<rect x="60" y="536" width="760" height="8" fill="#9a6a3a"/>
${bottles}
${night ? '' : `<g transform="translate(700 560)"><path d="M-30 0L-26 -110H26L30 0Z" fill="#f4f4f4"/><path d="M-26 -110H26L22 -60H-22Z" fill="#68b022"/><circle cx="0" cy="-136" r="24" fill="#c99a74"/><path d="M-24 -140Q-22 -166 0 -166Q22 -166 24 -140Z" fill="#3a2a1a"/><rect x="-26" y="-176" width="52" height="16" rx="6" fill="#f4f4f4"/></g>`}
${display}
<rect x="60" y="650" width="760" height="190" fill="#68b022" opacity="${night ? 0.6 : 1}"/>
<rect x="60" y="650" width="760" height="12" fill="#0065ae"/>
<text x="440" y="770" font-family="sans-serif" font-size="56" font-weight="bold" fill="#ffffff" text-anchor="middle" opacity="${night ? 0.6 : 1}">Gesunde Jause</text>
<g>
<rect x="1180" y="140" width="340" height="300" fill="#f4f4f4"/>
<rect x="1196" y="156" width="146" height="268" fill="${pane}"/><rect x="1358" y="156" width="146" height="268" fill="${pane}"/>
${night ? `<g fill="#fff4c2">${stars}</g><circle cx="1450" cy="210" r="22" fill="#fff4c2"/>` : `<g class="cl" fill="#ffffff" opacity=".9"><ellipse cx="1230" cy="220" rx="40" ry="14"/><ellipse cx="1250" cy="208" rx="24" ry="14"/></g><path d="M1196 424V370Q1270 340 1342 366V424ZM1358 424V362Q1430 342 1504 370V424Z" fill="#7fae6a"/>`}
<rect x="1170" y="436" width="360" height="14" fill="#f4f4f4"/>
</g>
${kids}
</svg>`
}

// What the desktop backdrop shows, for screen readers.
export const alt =
  'Das Schulbuffet: links eine grüne Theke mit Äpfeln, Karotten, Brot und Bananen, dahinter Wasserflaschen im Regal und die Köchin, rechts stehen Kinder in der Schlange, das erste hält einen Apfel hoch'
