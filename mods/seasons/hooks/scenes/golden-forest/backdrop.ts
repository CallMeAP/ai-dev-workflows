import { hash } from '../cells'
import type { Backdrop } from '../types'
import { leafShare, timeOf } from './band'

// Golden forest on the desktop: big autumn trees frame the edges, a hazy
// golden forest fills the distance, and a path full of fallen leaves runs
// into it. By day a deer stands on the left (at night it is gone, as in the
// band), mushrooms grow on the right.
// Motion is slow CSS only: falling leaves, sun rays, the deer's tail.

const r1 = (n: number): number => Math.round(n * 10) / 10

type Look = {
  sky: [string, string, string]
  sun: string
  haze: string
  far: [string, string]
  crowns: readonly string[]
  trunk: string
  floor: [string, string]
  path: string
  leafDim: number
}

const LOOKS: Record<'day' | 'evening' | 'night', Look> = {
  day: {
    sky: ['#3a5584', '#a9b8c4', '#f1d89c'],
    sun: '#fff1c4',
    haze: '#f3dca0',
    far: ['#c9a25a', '#b08446'],
    crowns: ['#e3b23c', '#f0c419', '#e07a22', '#c8452c', '#a8322a', '#d9962e'],
    trunk: '#3a2414',
    floor: ['#6a4a28', '#4e3620'],
    path: '#a88a5c',
    leafDim: 0.9,
  },
  evening: {
    sky: ['#2a2a50', '#8a5a6a', '#f0a060'],
    sun: '#ffb46b',
    haze: '#e89a5a',
    far: ['#a0663a', '#86502e'],
    crowns: ['#c99a32', '#d6a82c', '#c4661c', '#a83a26', '#8c2c24', '#b87a28'],
    trunk: '#2a180c',
    floor: ['#4e3620', '#3a2716'],
    path: '#7e6444',
    leafDim: 0.8,
  },
  night: {
    sky: ['#141a30', '#1f2844', '#2c3653'],
    sun: '#f4f0d8',
    haze: '#3a4462',
    far: ['#2c2c34', '#24242c'],
    crowns: ['#5a4824', '#62522a', '#5a3a20', '#4e2a20', '#422420', '#56401e'],
    trunk: '#120c08',
    floor: ['#221a14', '#1a140e'],
    path: '#3a3228',
    leafDim: 0.35,
  },
}

// One leaf shape, drawn at the origin; used with <use>.
const LEAF = 'M0 -6C4 -4 4 3 0 6C-4 3 -4 -4 0 -6Z'

// A tree: a tapered trunk with two branches and a crown of overlapping blobs.
const tree = (x: number, ground: number, height: number, crown: number, seed: number, look: Look, night: boolean): string => {
  const top = ground - height
  const tw = Math.max(6, crown * 0.12)
  let blobs = ''
  for (let i = 0; i < 11; i += 1) {
    const h = hash(seed * 31 + i)
    const a = (i / 11) * Math.PI * 2
    const d = i === 0 ? 0 : crown * (0.35 + ((h % 40) / 100))
    const r = crown * (0.42 + ((h >>> 6) % 25) / 100)
    const color = look.crowns[(seed + i) % look.crowns.length] as string
    blobs += `<circle cx="${r1(x + Math.cos(a) * d * 1.15)}" cy="${r1(top + Math.sin(a) * d * 0.8)}" r="${r1(r)}" fill="${color}"/>`
  }
  // A few lighter dabs where the sun catches the leaves.
  let dabs = ''
  for (let i = 0; i < 6; i += 1) {
    const h = hash(seed * 97 + i + 50)
    dabs += `<circle cx="${r1(x - crown * 0.6 + (h % 100) / 100 * crown * 1.2)}" cy="${r1(top - crown * 0.5 + ((h >>> 8) % 100) / 100 * crown * 0.7)}" r="${r1(crown * 0.14)}"/>`
  }

  return (
    `<path d="M${r1(x - tw)} ${ground}L${r1(x - tw * 0.4)} ${r1(top)}H${r1(x + tw * 0.4)}L${r1(x + tw)} ${ground}Z" fill="${look.trunk}"/>` +
    `<path d="M${x} ${r1(top + height * 0.35)}L${r1(x - crown * 0.5)} ${r1(top + crown * 0.1)}M${x} ${r1(top + height * 0.25)}L${r1(x + crown * 0.55)} ${r1(top)}" stroke="${look.trunk}" stroke-width="${r1(tw * 0.5)}" stroke-linecap="round"/>` +
    blobs +
    `<g fill="#fff4c2" opacity="${night ? 0.05 : 0.18}">${dabs}</g>`
  )
}

// The deer, facing right: legs, body, neck, head, ears and antlers.
const deer = (x: number, y: number, night: boolean): string => {
  const coat = night ? '#4a3a2c' : '#9a6234'
  const dark = night ? '#2a2018' : '#6a4022'
  const belly = night ? '#5a4a3a' : '#d8b88a'

  return (
    `<g transform="translate(${x} ${y})">` +
    `<path d="M-48 -40L-54 0M-36 -38L-34 0M30 -40L26 0M42 -40L46 0" stroke="${dark}" stroke-width="7" stroke-linecap="round"/>` +
    `<path d="M-52 -2h6M-37 -2h6M23 -2h6M43 -2h6" stroke="#1e140c" stroke-width="5"/>` +
    `<ellipse cy="-58" rx="60" ry="24" fill="${coat}"/>` +
    `<ellipse cx="-4" cy="-44" rx="40" ry="9" fill="${belly}" opacity=".6"/>` +
    `<g class="tail"><path d="M-58 -66Q-70 -66 -66 -54Z" fill="${belly}"/></g>` +
    `<path d="M36 -70L58 -118L76 -108L56 -58Z" fill="${coat}"/>` +
    `<path d="M56 -122Q84 -126 94 -108Q90 -100 70 -104Z" fill="${coat}"/>` +
    `<circle cx="93" cy="-108" r="3" fill="#1e140c"/><circle cx="70" cy="-116" r="2.5" fill="#1e140c"/>` +
    `<path d="M58 -122L48 -136L64 -128Z" fill="${dark}"/>` +
    `<path d="M62 -124L60 -150L52 -164M60 -150L70 -162M61 -140L50 -146M66 -124L74 -148L70 -166M74 -148L84 -158" stroke="#d8c8a0" stroke-width="3.5" fill="none" stroke-linecap="round"/>` +
    `</g>`
  )
}

// A fly agaric (red cap, white dots) or a brown bolete.
const mushroom = (x: number, y: number, s: number, red: boolean): string =>
  `<g transform="translate(${x} ${y}) scale(${s})">` +
  `<path d="M-6 0L-5 -22H5L6 0Z" fill="#f2ead8"/>` +
  `<path d="M-22 -18Q0 -46 22 -18Z" fill="${red ? '#d7263d' : '#7a4a2a'}"/>` +
  (red ? `<g fill="#fff"><circle cx="-10" cy="-25" r="2.5"/><circle cx="2" cy="-31" r="3"/><circle cx="12" cy="-23" r="2.2"/></g>` : '') +
  `</g>`

export const backdrop: Backdrop = input => {
  const time = timeOf(input.local)
  const night = time === 'night'
  const look = LOOKS[time]

  const css =
    '<style>' +
    '.fall{animation:fall 16s linear infinite;transform-box:fill-box;transform-origin:center}' +
    '@keyframes fall{0%{transform:translate(0,0) rotate(0deg);opacity:0}8%{opacity:1}50%{transform:translate(25px,163px) rotate(200deg)}100%{transform:translate(-6px,325px) rotate(380deg);opacity:0}}' +
    '.ray{animation:ray 12s ease-in-out infinite alternate}' +
    '@keyframes ray{from{opacity:.05}to{opacity:.14}}' +
    '.tail{animation:tail 9s ease-in-out infinite;transform-box:fill-box;transform-origin:right top}' +
    '@keyframes tail{0%,88%,100%{transform:rotate(0deg)}93%{transform:rotate(-25deg)}}' +
    '@media (prefers-reduced-motion: reduce){.fall,.ray,.tail{animation:none}.fall{opacity:0}.ray{opacity:.1}}' +
    '</style>'

  const defs =
    `<defs><linearGradient id="sk" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${look.sky[0]}"/><stop offset=".55" stop-color="${look.sky[1]}"/><stop offset="1" stop-color="${look.sky[2]}"/></linearGradient>` +
    `<linearGradient id="gr" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${look.floor[0]}"/><stop offset="1" stop-color="${look.floor[1]}"/></linearGradient>` +
    `<radialGradient id="glow"><stop offset="0" stop-color="${look.sun}" stop-opacity=".7"/><stop offset="1" stop-color="${look.sun}" stop-opacity="0"/></radialGradient>` +
    `<path id="lf" d="${LEAF}"/></defs>`

  // Sun (or moon) and a soft glow; stars at night.
  // The evening sun sets at the end of the path, half behind the far forest.
  const sunX = time === 'evening' ? 860 : 1240
  const sunY = time === 'evening' ? 520 : 160
  const sun =
    `<circle cx="${sunX}" cy="${sunY}" r="${night ? 90 : 170}" fill="url(#glow)"/>` +
    `<circle cx="${sunX}" cy="${sunY}" r="${night ? 30 : 42}" fill="${look.sun}"/>`
  let stars = ''
  if (night) {
    for (let i = 0; i < 70; i += 1) {
      const h = hash(i + 900)
      stars += `<circle cx="${h % 1600}" cy="${(h >>> 11) % 420}" r="${r1(0.8 + ((h >>> 22) % 3) * 0.5)}" opacity="${r1(0.4 + ((h >>> 5) % 5) / 10)}"/>`
    }
  }

  // Sun rays slanting through the trees, by day and in the evening.
  const rays = night
    ? ''
    : `<g class="ray" fill="${look.sun}">` +
      `<path d="M${sunX - 40} ${sunY}L${sunX - 520} 900H${sunX - 380}Z"/>` +
      `<path d="M${sunX} ${sunY}L${sunX - 160} 900H${sunX - 60}Z"/>` +
      `<path d="M${sunX + 40} ${sunY}L${sunX + 220} 900H${sunX + 330}Z"/></g>`

  // The far forest: a hazy band of round crowns along the horizon.
  let far = ''
  for (let i = 0; i < 46; i += 1) {
    const h = hash(i + 40)
    const x = i * 36 - 10 + (h % 20)
    const r = 34 + ((h >>> 8) % 26)
    far += `<circle cx="${x}" cy="${r1(560 - ((h >>> 16) % 40))}" r="${r}" fill="${look.far[i % 2]}"/>`
  }
  const farLayer = `<g opacity=".85">${far}<rect y="540" width="1600" height="80" fill="${look.far[1]}"/></g>` + `<rect y="470" width="1600" height="150" fill="${look.haze}" opacity="${night ? 0.15 : 0.3}"/>`

  // The forest floor and the path winding into the distance.
  const ground = `<path d="M0 600Q800 585 1600 600V900H0Z" fill="url(#gr)"/>`
  const path =
    `<path d="M560 900C640 800 900 740 820 680C780 650 790 620 800 600H818C826 622 830 650 870 682C980 760 1000 820 1120 900Z" fill="${look.path}"/>` +
    `<path d="M560 900C640 800 900 740 820 680C780 650 790 620 800 600M818 600C826 622 830 650 870 682C980 760 1000 820 1120 900" fill="none" stroke="${look.floor[1]}" stroke-width="3" opacity=".5"/>`

  // Middle trees, smaller towards the centre, and the big trees that frame the edges.
  const mid = [
    tree(470, 630, 190, 80, 3, look, night),
    tree(1130, 630, 200, 86, 5, look, night),
    tree(620, 610, 120, 54, 8, look, night),
    tree(990, 612, 130, 58, 11, look, night),
  ].join('')
  const big = [
    tree(130, 860, 620, 190, 1, look, night),
    tree(330, 790, 470, 140, 4, look, night),
    tree(1480, 870, 640, 200, 2, look, night),
    tree(1290, 800, 480, 150, 6, look, night),
  ].join('')

  // Fallen leaves on the path and the floor; more as the context fills.
  const leafCount = Math.round(60 + leafShare(input.fill) * 200)
  let leaves = ''
  for (let i = 0; i < leafCount; i += 1) {
    const h = hash(i + 4000)
    const y = 640 + Math.pow(((h >>> 4) % 1000) / 1000, 0.7) * 260
    // Near the bottom the path is wider: spread the leaves out there.
    const spread = 60 + (y - 640) * 2.2
    const x = 800 + (((h >>> 14) % 1000) / 1000 - 0.5) * spread * 2.6
    const s = r1(0.6 + ((y - 640) / 260) * 1.2)
    const color = look.crowns[h % look.crowns.length] as string
    leaves += `<use href="#lf" transform="translate(${r1(x)} ${r1(y)}) rotate(${h % 180}) scale(${s})" fill="${color}"/>`
  }

  // Leaves falling from the big trees at the edges.
  let falling = ''
  for (let i = 0; i < 18; i += 1) {
    const h = hash(i + 700)
    const left = i % 2 === 0
    const x = left ? 40 + (h % 420) : 1140 + (h % 420)
    const y = 160 + ((h >>> 9) % 260)
    const color = look.crowns[h % look.crowns.length] as string
    // The scale sits on the group: a CSS transform on the <use> would replace it.
    falling += `<g transform="translate(${x} ${y}) scale(1.6)"><use href="#lf" class="fall" fill="${color}" style="animation-delay:-${(h >>> 3) % 16}s"/></g>`
  }

  const shrooms =
    `<g opacity="${night ? 0.5 : 1}">` +
    mushroom(1390, 858, 1.4, true) + mushroom(1440, 872, 1, true) + mushroom(1350, 878, 0.8, true) + mushroom(420, 868, 1.2, false) + mushroom(456, 880, 0.9, false) +
    '</g>'

  // At night an owl sits in the crown of the big right tree.
  const owl = night
    ? `<g class="owl" transform="translate(1330 420)"><ellipse rx="22" ry="30" fill="#5a4a3a"/><circle cx="-9" cy="-12" r="8" fill="#ffd36b"/><circle cx="9" cy="-12" r="8" fill="#ffd36b"/><circle cx="-9" cy="-12" r="3" fill="#1e140c"/><circle cx="9" cy="-12" r="3" fill="#1e140c"/><path d="M-20 -28L-14 -20M20 -28L14 -20" stroke="#5a4a3a" stroke-width="5"/></g>`
    : ''

  return (
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1600 900" preserveAspectRatio="xMidYMid slice">${css}${defs}` +
    `<rect width="1600" height="900" fill="url(#sk)"/><g fill="#fff4c2">${stars}</g>${sun}` +
    `${farLayer}${ground}${path}${mid}${rays}<g opacity="${look.leafDim}">${leaves}</g>${big}${night ? '' : deer(270, 820, night)}${shrooms}${owl}${falling}</svg>`
  )
}

export const alt = 'A path covered in fallen leaves runs through a golden autumn forest of yellow, orange and red trees; a deer stands on the left and mushrooms grow on the right'
