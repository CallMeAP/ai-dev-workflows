import { hash } from '../cells'
import type { Backdrop } from '../types'
import { kidsOut, lateNight } from './band'

// Halloween on the desktop: a street of four houses under a full moon.
// Three children in costumes (a pumpkin, a witch and a ghost with a lantern)
// walk from door to door; each door lights up while they wait at it.
// Late at night and by day the street is empty and a black cat sits on it.

export const alt =
  'Trick or treat: a night street of four houses under a full moon, pumpkins glowing by the doors, ' +
  'and three children dressed as a pumpkin, a witch and a ghost with a lantern going from door to door.'

const r1 = (n: number): number => Math.round(n * 10) / 10

// Houses: left edge, width 320, doors in the middle.
const HOUSES = [40, 440, 840, 1240]
const DOORS = HOUSES.map(x => x + 160)
const STREET_Y = 830
// The group rests at the third door when motion is off.
const REST = 2
// The walk: in from the left, a wait at each door, out to the right.
const SPEED = 40 // px per second
const WAIT = 6 // seconds at a door
const START = -150
// The children are drawn a bit smaller than the doors; the walk keyframes undo that.
const KID = 0.9
// The ghost stops this far left of a door, so its lantern lights the doorstep.
const OFF = 70
// Far enough right that the last child has left the screen before the loop restarts.
const END = 1900

// Each leg of the walk: [from, to] in x, then a wait at `to` (except the last).
const legs = (): { from: number; to: number; wait: boolean }[] => {
  const stops = [...DOORS, END]

  return stops.map((to, i) => ({ from: i === 0 ? START : (stops[i - 1] as number), to, wait: i < DOORS.length }))
}

// Seconds of the whole loop.
const LOOP = legs().reduce((sum, leg) => sum + (leg.to - leg.from) / SPEED + (leg.wait ? WAIT : 0), 0)
// The loop starts 2 s into the wait at the rest door, so the first look matches the resting one.
const SHIFT = legs()
  .slice(0, REST + 1)
  .reduce((sum, leg, i) => sum + (leg.to - leg.from) / SPEED + (i < REST ? WAIT : 2), 0)

// Keyframes for the group, relative to the rest door, and one for each door's light.
const walkKeys = (): string => {
  const pct = (s: number): number => r1((s / LOOP) * 100)
  const rest = DOORS[REST] as number
  const frames: string[] = []
  const doors: string[][] = DOORS.map(() => [])
  let s = 0

  for (const [i, leg] of legs().entries()) {
    frames.push(`${pct(s)}%{transform:translateX(${r1((leg.from - rest) / KID)}px)}`)
    s += (leg.to - leg.from) / SPEED
    frames.push(`${pct(s)}%{transform:translateX(${r1((leg.to - rest) / KID)}px)}`)
    if (leg.wait) {
      // The door opens a moment after the children arrive and closes as they leave.
      doors[i]?.push(`0%,${pct(s + 0.8)}%{opacity:0}`, `${pct(s + 1.6)}%,${pct(s + WAIT - 0.4)}%{opacity:1}`, `${pct(s + WAIT + 0.4)}%,100%{opacity:0}`)
      s += WAIT
    }
  }

  return `@keyframes walk{${frames.join('')}}` + doors.map((d, i) => `@keyframes door${i}{${d.join('')}}`).join('')
}

const stars = (): string =>
  Array.from({ length: 70 }, (_, i) => {
    const h = hash(i * 7 + 11)
    const x = h % 1600
    const y = (h >>> 11) % 440

    // No stars on the moon.
    if (Math.hypot(x - 1380, y - 160) < 85) {
      return ''
    }

    return `<circle cx="${x}" cy="${y}" r="${1 + ((h >>> 21) % 3) * 0.5}"${i % 4 === 0 ? ' class="tw"' : ''}/>`
  }).join('')

// A house: walls, a steep roof, a chimney, lit windows, a door with a warm
// light behind it, steps and a glowing pumpkin by the door.
const house = (x: number, i: number, late: boolean, out: boolean): string => {
  const wall = ['#4b3b5c', '#433651', '#503e5a', '#463a58'][i] as string
  const top = 600 + (i % 2) * 20
  const peak = top - 130 - (i % 2) * 10
  const lit = (n: number): boolean => !late || hash(n) % 4 === 0
  const win = (wx: number, wy: number, n: number): string =>
    `<rect x="${wx}" y="${wy}" width="46" height="56" rx="3" fill="${lit(n) ? '#ffb347' : '#1e1a2a'}"/>` +
    `<path d="M${wx + 23},${wy} V${wy + 56} M${wx},${wy + 28} H${wx + 46}" stroke="#3a2a1a" stroke-width="4"/>`
  const d = x + 160

  return (
    `<rect x="${x + 230}" y="${peak + 40}" width="30" height="70" fill="#2b2340"/>` +
    `<path d="M${x - 16},${top} L${x + 160},${peak} L${x + 336},${top} Z" fill="#2b2340"/>` +
    `<rect x="${x}" y="${top}" width="320" height="${STREET_Y - top}" fill="${wall}"/>` +
    `<circle cx="${x + 160}" cy="${top - 50}" r="16" fill="${lit(i * 9) ? '#ffb347' : '#1e1a2a'}"/>` +
    win(x + 34, top + 34, i * 9 + 1) +
    win(x + 240, top + 34, i * 9 + 2) +
    `<rect x="${d - 34}" y="${STREET_Y - 110}" width="68" height="104" rx="4" fill="#3a2212"/>` +
    `<circle cx="${d + 20}" cy="${STREET_Y - 56}" r="3.5" fill="#e3b23c"/>` +
    // The open door: warm light and a bowl of sweets held out.
    `<g class="dl d${i}" opacity="${out && i === REST ? 1 : 0}"><rect x="${d - 30}" y="${STREET_Y - 106}" width="60" height="100" rx="3" fill="#ffd36b"/>` +
    `<path d="M${d - 26},${STREET_Y - 50} Q${d},${STREET_Y - 30} ${d + 26},${STREET_Y - 50} Z" fill="#7a4a2a"/>` +
    `<circle cx="${d - 10}" cy="${STREET_Y - 52}" r="5" fill="#d7263d"/><circle cx="${d + 2}" cy="${STREET_Y - 54}" r="5" fill="#2e8b57"/><circle cx="${d + 13}" cy="${STREET_Y - 52}" r="5" fill="#c45ab3"/></g>` +
    `<rect x="${d - 46}" y="${STREET_Y - 8}" width="92" height="10" fill="#5a4a66"/>` +
    // Porch pumpkins right of the door; the children wait on the left.
    `<use href="#pk" x="${d + 78}" y="${STREET_Y - 4}" class="fl" style="animation-delay:-${i * 1.3}s"/>` +
    (i % 2 === 0 ? `<use href="#pk" x="${d + 126}" y="${STREET_Y - 4}" class="fl" style="animation-delay:-${i * 0.7 + 2}s"/>` : '')
  )
}

// A carved pumpkin with a glow, origin at its base.
const PUMPKIN =
  '<g id="pk"><ellipse cx="0" cy="-20" rx="36" ry="26" fill="#ff8c1a" opacity=".18"/>' +
  '<ellipse cx="0" cy="-17" rx="22" ry="17" fill="#e8741a"/><ellipse cx="0" cy="-17" rx="9" ry="17" fill="#f08a2a"/>' +
  '<rect x="-2" y="-38" width="4" height="7" rx="1" fill="#2e8b57"/>' +
  '<path d="M-12,-22 L-6,-22 L-9,-28 Z M6,-22 L12,-22 L9,-28 Z M-12,-12 L-8,-8 L-4,-12 L0,-8 L4,-12 L8,-8 L12,-12 L8,-5 L-8,-5 Z" fill="#ffd36b"/></g>'

// The three children, side by side; origin at the ghost's feet.
const KIDS =
  // The pumpkin child, left: legs, a round orange suit with a face, a green cap.
  '<g transform="translate(-150,0)"><rect x="-10" y="-22" width="7" height="22" rx="3" fill="#1e1a2a"/><rect x="3" y="-22" width="7" height="22" rx="3" fill="#1e1a2a"/>' +
  '<circle cy="-44" r="27" fill="#e8741a"/><ellipse cy="-44" rx="11" ry="27" fill="#f08a2a"/>' +
  '<path d="M-12,-50 L-5,-50 L-8.5,-56 Z M5,-50 L12,-50 L8.5,-56 Z M-11,-38 L-6,-34 L0,-38 L6,-34 L11,-38 L6,-31 L-6,-31 Z" fill="#3a2212"/>' +
  '<circle cy="-80" r="11" fill="#f1c9a5"/><path d="M-11,-83 Q0,-96 11,-83 Z" fill="#2e8b57"/><rect x="-1.5" y="-99" width="3" height="7" fill="#2e8b57"/>' +
  // Its sweets bag.
  '<path d="M24,-34 L42,-34 L44,-10 L22,-10 Z" fill="#a0784a"/><path d="M24,-34 Q33,-44 42,-34" fill="none" stroke="#a0784a" stroke-width="2.5"/></g>' +
  // The witch, middle: a purple dress, a black pointed hat, a broom over the shoulder.
  '<g transform="translate(-72,0)"><path d="M-30,-104 L24,-42" stroke="#7a4a2a" stroke-width="4" stroke-linecap="round"/>' +
  '<path d="M24,-42 L36,-24 L30,-22 L20,-38 Z" fill="#c8a050"/>' +
  '<rect x="-8" y="-16" width="6" height="16" fill="#1e1a2a"/><rect x="2" y="-16" width="6" height="16" fill="#1e1a2a"/>' +
  '<path d="M-22,-14 L22,-14 L10,-66 L-10,-66 Z" fill="#6a3d8f"/><circle cy="-76" r="11" fill="#b8d8a0"/>' +
  '<path d="M-22,-82 L22,-82 L4,-92 L-2,-124 L-8,-92 Z" fill="#141022"/><rect x="-8" y="-88" width="16" height="4" fill="#6a3d8f"/>' +
  // Her bag, a small pumpkin bucket.
  '<path d="M-30,-36 L-14,-36 L-16,-20 L-28,-20 Z" fill="#e8741a"/><path d="M-30,-36 Q-22,-46 -14,-36" fill="none" stroke="#141022" stroke-width="2"/></g>' +
  // The ghost, right: a white sheet with eye holes, an arm out with a lantern on a stick.
  '<g><path d="M-24,0 L-24,-70 Q-24,-100 0,-100 Q24,-100 24,-70 L24,0 L16,-7 L8,0 L0,-7 L-8,0 L-16,-7 Z" fill="#eef2f7"/>' +
  '<ellipse cx="-7" cy="-72" rx="4" ry="6" fill="#1e1a2a"/><ellipse cx="9" cy="-72" rx="4" ry="6" fill="#1e1a2a"/>' +
  '<path d="M18,-48 L40,-58" stroke="#eef2f7" stroke-width="8" stroke-linecap="round"/>' +
  '<g class="sw"><path d="M38,-60 L62,-76 L62,-62" fill="none" stroke="#7a4a2a" stroke-width="3"/>' +
  '<circle cx="62" cy="-48" r="30" fill="#ffb347" opacity=".22"/>' +
  '<ellipse cx="62" cy="-48" rx="10" ry="13" fill="#ff5a1f"/><rect x="56" y="-63" width="12" height="4" fill="#3a2212"/><rect x="56" y="-37" width="12" height="4" fill="#3a2212"/></g></g>'

// A bat, wings out.
const BAT = '<path id="bat" d="M0,0 Q-10,-10 -24,-6 Q-18,-2 -20,6 Q-12,2 -6,6 Q-2,0 0,4 Q2,0 6,6 Q12,2 20,6 Q18,-2 24,-6 Q10,-10 0,0 Z" fill="#0d0a18"/>'

// A sitting black cat, for the empty street.
const CAT =
  '<g transform="translate(1110,830)"><path d="M-16,0 Q-20,-30 -6,-36 L-10,-52 L-2,-44 L6,-44 L12,-52 L10,-36 Q22,-30 16,0 Z" fill="#0d0a18"/>' +
  '<path d="M16,-4 Q40,-4 36,-28" fill="none" stroke="#0d0a18" stroke-width="5" stroke-linecap="round"/>' +
  '<circle cx="-3" cy="-40" r="2" fill="#e3e05a"/><circle cx="7" cy="-40" r="2" fill="#e3e05a"/></g>'

// Fallen leaves on the street: more as the context fills.
const leaves = (count: number): string =>
  Array.from({ length: count }, (_, i) => {
    const h = hash(i * 17 + 5)
    const colour = ['#c8641e', '#8a5a2b', '#e3b23c', '#a33a3a'][h % 4]

    return `<ellipse cx="${(h >>> 4) % 1600}" cy="${STREET_Y + 12 + ((h >>> 15) % 60)}" rx="6" ry="3" fill="${colour}" transform="rotate(${(h >>> 9) % 180} ${(h >>> 4) % 1600} ${STREET_Y + 12 + ((h >>> 15) % 60)})"/>`
  }).join('')

export const backdrop: Backdrop = input => {
  const out = kidsOut(input.local)
  const late = lateNight(input.local)
  const style =
    '.tw{animation:tw 6s ease-in-out infinite alternate}@keyframes tw{to{opacity:.3}}' +
    '.fl{animation:fl 4s ease-in-out infinite alternate}@keyframes fl{from{opacity:.75}to{opacity:1}}' +
    '.sw{transform-origin:38px -60px;animation:sw 5s ease-in-out infinite alternate}@keyframes sw{from{transform:rotate(-5deg)}to{transform:rotate(5deg)}}' +
    '.b1{animation:b1 34s ease-in-out infinite alternate}@keyframes b1{to{transform:translate(220px,40px)}}' +
    '.b2{animation:b2 41s ease-in-out infinite alternate}@keyframes b2{to{transform:translate(-180px,30px)}}' +
    '.fog{animation:fog 60s ease-in-out infinite alternate}@keyframes fog{to{transform:translateX(-160px)}}' +
    (out
      ? `.kids{animation:walk ${r1(LOOP)}s linear -${r1(SHIFT)}s infinite}` +
        DOORS.map((_, i) => `.d${i}{animation:door${i} ${r1(LOOP)}s linear -${r1(SHIFT)}s infinite}`).join('') +
        walkKeys()
      : '') +
    '@media (prefers-reduced-motion: reduce){.tw,.fl,.sw,.b1,.b2,.fog,.kids,.dl{animation:none}}'

  return (
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1600 900" preserveAspectRatio="xMidYMid slice">' +
    '<defs><linearGradient id="sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#0d1226"/><stop offset=".7" stop-color="#29324e"/><stop offset="1" stop-color="#3a3658"/></linearGradient>' +
    '<radialGradient id="moon"><stop offset=".55" stop-color="#fff4c2" stop-opacity=".35"/><stop offset="1" stop-color="#fff4c2" stop-opacity="0"/></radialGradient>' +
    `${PUMPKIN}${BAT}</defs>` +
    `<style>${style}</style>` +
    '<rect width="1600" height="900" fill="url(#sky)"/>' +
    `<g fill="#fff4c2">${stars()}</g>` +
    // The moon, top right, with a glow.
    '<circle cx="1380" cy="160" r="150" fill="url(#moon)"/><circle cx="1380" cy="160" r="72" fill="#f6ecc4"/>' +
    '<circle cx="1356" cy="140" r="12" fill="#e6d9a8"/><circle cx="1402" cy="180" r="16" fill="#e6d9a8"/><circle cx="1395" cy="128" r="7" fill="#e6d9a8"/>' +
    // Bats near the top corners.
    '<g class="b1"><use href="#bat" x="120" y="120"/><use href="#bat" x="210" y="80"/></g>' +
    '<g class="b2"><use href="#bat" x="1240" y="300"/></g>' +
    // Far roofs, dark against the sky.
    '<path d="M0,640 L60,600 L120,640 L180,590 L260,640 L340,610 L420,640 L520,590 L620,640 L700,605 L800,640 L900,590 L980,640 L1080,600 L1160,640 L1260,592 L1340,640 L1420,604 L1500,640 L1600,600 L1600,830 L0,830 Z" fill="#1e1a2e"/>' +
    HOUSES.map((x, i) => house(x, i, late, out)).join('') +
    // The street and its curb.
    `<rect y="${STREET_Y}" width="1600" height="${900 - STREET_Y}" fill="#2f3449"/><rect y="${STREET_Y}" width="1600" height="6" fill="#596079"/>` +
    leaves(12 + Math.round(input.fill * 0.6)) +
    // Low fog drifting along the street.
    `<g class="fog" fill="#8a86b0" opacity=".12"><ellipse cx="300" cy="${STREET_Y + 10}" rx="340" ry="26"/><ellipse cx="1000" cy="${STREET_Y + 20}" rx="420" ry="22"/><ellipse cx="1650" cy="${STREET_Y + 8}" rx="300" ry="24"/></g>` +
    (out ? `<g transform="translate(${(DOORS[REST] as number) - OFF},${STREET_Y + 40}) scale(${KID})"><g class="kids">${KIDS}</g></g>` : CAT) +
    '</svg>'
  )
}
