import { hash } from '../cells'
import type { Backdrop } from '../types'
import { timeOf } from './band'

// Late spring on the desktop: a blooming meadow on a warm afternoon. A straw
// hive on the left, bees and butterflies drifting over the flowers, soft hills.
// At night the bees are home and fireflies glow over the grass.

const r1 = (n: number): number => Math.round(n * 10) / 10

// The meadow's top edge: a gentle wave around y 650.
const edge = (x: number): number => 650 - 18 * Math.sin(x * 0.003 + 1)

const wave = (base: number, a: number, f: number, p: number): string => {
  const points: string[] = []

  for (let x = 0; x <= 1600; x += 50) {
    points.push(`${x},${r1(base - a * Math.sin(x * f + p))}`)
  }

  return `M${points.join(' L')} L1600,900 L0,900 Z`
}

// Round trees along the far hills, mostly towards the edges.
const trees = (): string => {
  const parts: string[] = []

  for (let i = 0; i < 22; i += 1) {
    const h = hash(i * 29 + 3)
    const x = i < 11 ? (h % 420) : 1180 + (h % 420)
    const y = 600 - 22 * Math.sin(x * 0.0021 + 0.4) - 14
    const r = 16 + ((h >>> 9) % 14)

    parts.push(`<rect x="${r1(x - 2)}" y="${r1(y)}" width="4" height="${r}" fill="#3a3326"/><circle cx="${x}" cy="${r1(y - r * 0.4)}" r="${r}"/>`)
  }

  return parts.join('')
}

// Grass blades in the foreground, as thin curves.
const blades = (): string => {
  const parts: string[] = []

  for (let i = 0; i < 170; i += 1) {
    const h = hash(i * 13 + 1)
    const x = (h % 1600)
    const y = 700 + ((h >>> 11) % 200)
    const len = 18 + (y - 700) * 0.18 + ((h >>> 5) % 12)
    const lean = ((h >>> 17) % 21) - 10

    parts.push(`M${x},${y}q${r1(lean * 0.3)},${r1(-len * 0.6)} ${lean},${r1(-len)}`)
  }

  return `<path d="${parts.join('')}"/>`
}

// Flowers: daisies, poppies, buttercups, cornflowers and clover. More are out
// the fuller the context gets. Farther ones (higher up) are smaller.
const KINDS = ['daisy', 'poppy', 'butter', 'corn', 'clover'] as const

const flowers = (fill: number, dim: boolean): string => {
  const count = 90 + Math.round(Math.min(100, Math.max(0, fill)) * 1.1)
  const parts: string[] = []

  for (let i = 0; i < count; i += 1) {
    const h = hash(i * 31 + 17)
    const x = h % 1600
    // More flowers near the bottom, few up by the hills.
    const t = ((h >>> 11) % 1000) / 1000
    const y = r1(edge(x) + 10 + Math.sqrt(t) * (880 - edge(x)))
    const s = r1(0.35 + ((y - 640) / 250) * 0.8)
    const kind = KINDS[(h >>> 21) % KINDS.length]

    parts.push(`<use href="#${kind}" transform="translate(${r1(x)},${y}) scale(${s})"/>`)
  }

  return `<g${dim ? ' opacity=".45"' : ''}>${parts.join('')}</g>`
}

// A bee, facing right, its middle at 0,0.
const BEE =
  '<ellipse cx="-4" cy="-9" rx="7" ry="5" fill="#eef4ff" opacity=".75"/><ellipse cx="3" cy="-10" rx="6" ry="4.5" fill="#eef4ff" opacity=".75"/>' +
  '<ellipse rx="10" ry="7" fill="#f2b632"/><path d="M-4,-6.5v13M2,-6.8v13.6" stroke="#2a1d10" stroke-width="3"/><circle cx="10" cy="-1" r="4.5" fill="#2a1d10"/>'

// A butterfly, its middle at 0,0.
const FLY =
  '<path d="M0,0 C-8,-22 -30,-22 -26,-4 C-24,4 -10,4 0,0 C-10,6 -22,16 -14,22 C-8,24 -2,12 0,0 Z" fill="#e88a3a"/>' +
  '<path d="M0,0 C8,-22 30,-22 26,-4 C24,4 10,4 0,0 C10,6 22,16 14,22 C8,24 2,12 0,0 Z" fill="#f0a14a"/>' +
  '<ellipse rx="2.2" ry="11" fill="#2a1d10"/><circle cx="-14" cy="-10" r="3" fill="#fff4c2"/><circle cx="14" cy="-10" r="3" fill="#fff4c2"/>'

// Where the bees forage: x, y, and which path each takes.
const BEES = [
  [380, 740, 'b1'], [470, 790, 'b2'], [300, 690, 'b3'], [620, 760, 'b2'], [880, 810, 'b1'],
  [1080, 760, 'b3'], [1250, 800, 'b2'], [1430, 740, 'b1'], [160, 800, 'b3'],
] as const

const fireflies = (): string =>
  Array.from({ length: 40 }, (_, i) => {
    const h = hash(i * 23 + 9)

    return `<circle class="ff${i % 3}" cx="${h % 1600}" cy="${640 + ((h >>> 11) % 240)}" r="${2 + ((h >>> 20) % 3) * 0.6}"/>`
  }).join('')

const stars = (): string =>
  Array.from({ length: 70 }, (_, i) => {
    const h = hash(i * 11 + 2)

    return `<circle cx="${h % 1600}" cy="${(h >>> 11) % 420}" r="${1 + ((h >>> 21) % 3) * 0.4}"/>`
  }).join('')

export const backdrop: Backdrop = input => {
  const time = timeOf(input.local)
  const night = time === 'night'
  // The evening sun sinks behind the hills by 19:30, when the sun clock says
  // the real sun sets.
  const past = input.local === null ? 0 : input.local.hour * 60 + input.local.minute - 18 * 60
  const sunY = night ? 170 : time === 'evening' ? Math.round(300 + 360 * Math.min(1, Math.max(0, past / 90))) : 300
  const sky = night
    ? ['#0d1226', '#1b2138', '#29324e']
    : time === 'evening'
      ? ['#243152', '#5a4f78', '#e09a6a']
      : ['#2b4475', '#5f7fae', '#f2cf98']
  const hills = night ? ['#1d3328', '#1a2e24', '#162820'] : ['#6f9479', '#55805d', '#457447']
  const ground = night ? ['#16291b', '#0f1d13'] : ['#3f7d3a', '#2a5a29']

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1600 900" preserveAspectRatio="xMidYMid slice">
<defs><linearGradient id="sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${sky[0]}"/><stop offset=".45" stop-color="${sky[1]}"/><stop offset=".7" stop-color="${sky[2]}"/></linearGradient>
<linearGradient id="field" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${ground[0]}"/><stop offset="1" stop-color="${ground[1]}"/></linearGradient>
<radialGradient id="glow"><stop offset=".2" stop-color="${night ? '#e6eef5' : '#ffe3a1'}" stop-opacity="${night ? '.25' : '.55'}"/><stop offset="1" stop-color="#ffe3a1" stop-opacity="0"/></radialGradient>
<g id="daisy"><g fill="#f4f6f2"><ellipse cx="0" cy="-7" rx="3.4" ry="6"/><ellipse cx="0" cy="7" rx="3.4" ry="6"/><ellipse cx="-7" cy="0" rx="6" ry="3.4"/><ellipse cx="7" cy="0" rx="6" ry="3.4"/><ellipse cx="-5" cy="-5" rx="3" ry="5" transform="rotate(-45 -5 -5)"/><ellipse cx="5" cy="5" rx="3" ry="5" transform="rotate(-45 5 5)"/><ellipse cx="5" cy="-5" rx="3" ry="5" transform="rotate(45 5 -5)"/><ellipse cx="-5" cy="5" rx="3" ry="5" transform="rotate(45 -5 5)"/></g><circle r="3.6" fill="#e3b23c"/></g>
<g id="poppy"><circle cx="-4" cy="-1" r="8" fill="#c8202f"/><circle cx="4" cy="-1" r="8" fill="#d7263d"/><circle cy="-5" r="7" fill="#e0384a"/><circle cy="-2" r="2.6" fill="#1b1416"/></g>
<g id="butter"><g fill="#f2c230"><circle cx="0" cy="-4.5" r="3.6"/><circle cx="4.3" cy="-1.4" r="3.6"/><circle cx="2.7" cy="3.7" r="3.6"/><circle cx="-2.7" cy="3.7" r="3.6"/><circle cx="-4.3" cy="-1.4" r="3.6"/></g><circle r="2" fill="#c98a12"/></g>
<g id="corn"><g stroke="#4a78c8" stroke-width="3" stroke-linecap="round"><path d="M0,0L0,-9M0,0L8,-4M0,0L6,7M0,0L-6,7M0,0L-8,-4"/></g><circle r="2.4" fill="#2c3f8a"/></g>
<g id="clover"><circle cx="-2" cy="-1" r="4.5" fill="#c45ab3"/><circle cx="2" cy="-3" r="4.5" fill="#d47ac4"/><circle cy="2" r="4" fill="#b44aa3"/></g>
<g id="bee">${BEE}</g><g id="fly">${FLY}</g></defs>
<style>
.sun{animation:sun 9s ease-in-out infinite alternate}@keyframes sun{to{opacity:.7}}
.c1{animation:c1 90s ease-in-out infinite alternate}@keyframes c1{to{transform:translateX(160px)}}
.c2{animation:c2 120s ease-in-out infinite alternate}@keyframes c2{to{transform:translateX(-140px)}}
.b1{animation:b1 11s ease-in-out infinite alternate}@keyframes b1{25%{transform:translate(40px,-24px)}50%{transform:translate(70px,6px)}75%{transform:translate(30px,22px)}to{transform:translate(-20px,-10px)}}
.b2{animation:b2 14s ease-in-out -5s infinite alternate}@keyframes b2{30%{transform:translate(-50px,-30px)}60%{transform:translate(-20px,18px)}to{transform:translate(45px,-14px)}}
.b3{animation:b3 9s ease-in-out -3s infinite alternate}@keyframes b3{40%{transform:translate(30px,26px)}to{transform:translate(-36px,-20px)}}
.f1{animation:f1 60s ease-in-out infinite alternate}@keyframes f1{30%{transform:translate(180px,-60px)}60%{transform:translate(340px,10px)}to{transform:translate(520px,-40px)}}
.f2{animation:f2 70s ease-in-out -20s infinite alternate}@keyframes f2{40%{transform:translate(-200px,-50px)}to{transform:translate(-460px,20px)}}
.sw{transform-box:fill-box;transform-origin:50% 100%;animation:sw 8s ease-in-out infinite alternate}@keyframes sw{to{transform:skewX(-1.2deg)}}
.ff0{animation:ff 5s ease-in-out infinite alternate}.ff1{animation:ff 6s ease-in-out -2s infinite alternate}.ff2{animation:ff 7s ease-in-out -4s infinite alternate}@keyframes ff{to{opacity:.15}}
@media (prefers-reduced-motion: reduce){.sun,.c1,.c2,.b1,.b2,.b3,.f1,.f2,.sw,.ff0,.ff1,.ff2{animation:none}}
</style>
<rect width="1600" height="900" fill="url(#sky)"/>
${night ? `<g fill="#fff4c2">${stars()}</g>` : ''}
<circle class="sun" cx="1330" cy="${sunY}" r="300" fill="url(#glow)"/>
<circle cx="1330" cy="${sunY}" r="${night ? 46 : 62}" fill="${night ? '#e6eef5' : '#ffe6a8'}"/>
${night ? '' : `<g fill="#f6efe4" opacity=".55"><g class="c1"><ellipse cx="260" cy="150" rx="120" ry="26"/><ellipse cx="320" cy="132" rx="70" ry="28"/></g><g class="c2"><ellipse cx="1000" cy="110" rx="140" ry="22"/><ellipse cx="940" cy="96" rx="60" ry="22"/></g></g>`}
<path d="${wave(560, 30, 0.0025, 0.5)}" fill="${hills[0]}"/>
<g fill="${hills[1]}">${trees()}</g>
<path d="${wave(610, 22, 0.0021, 0.4)}" fill="${hills[1]}"/>
<path d="${wave(640, 14, 0.004, 2)}" fill="${hills[2]}"/>
<path d="${wave(650, 18, 0.003, 1)}" fill="url(#field)"/>
<g class="sw" fill="none" stroke="${night ? '#24452c' : '#5aa04f'}" stroke-width="2" stroke-linecap="round" opacity=".8">${blades()}</g>
${flowers(input.fill, night)}
<g transform="translate(200,770)">
<path d="M-70,30h140M-58,30v62M58,30v62" stroke="#5a3a1e" stroke-width="10" stroke-linecap="round"/>
<path d="M-60,26 C-66,-30 -40,-92 0,-96 C40,-92 66,-30 60,26 Z" fill="${night ? '#5c4529' : '#c8913a'}"/>
<g fill="none" stroke="${night ? '#3e2c14' : '#8a5d22'}" stroke-width="4" stroke-linecap="round"><path d="M-60,8 Q0,18 60,8"/><path d="M-58,-14 Q0,-4 58,-14"/><path d="M-50,-38 Q0,-28 50,-38"/><path d="M-38,-62 Q0,-54 38,-62"/><path d="M-20,-84 Q0,-78 20,-84"/></g>
<path d="M-14,26 a14,12 0 0,1 28,0 Z" fill="#2a1a0c"/>
</g>
${night ? `<g fill="#f5e663">${fireflies()}</g>` : `${BEES.slice(0, time === 'evening' ? 4 : BEES.length).map(([x, y, c]) => `<g transform="translate(${x},${y})"><use class="${c}" href="#bee"/></g>`).join('')}
<g transform="translate(560,730) scale(.8)"><use class="f1" href="#fly"/></g><g transform="translate(1300,660) scale(.8)"><use class="f2" href="#fly"/></g>`}
</svg>`
}

export const alt = 'A blooming meadow on a warm afternoon: wildflowers, a straw beehive, bees and butterflies, soft green hills under the sun'
