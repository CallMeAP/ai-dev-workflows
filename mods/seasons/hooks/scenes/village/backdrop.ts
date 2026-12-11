import type { Backdrop } from '../types'

// The desktop and mobile backdrop: a moonlit alpine village on a snowy night.
// Built as one SVG string. Slow CSS motion only, and every moving part has a
// still resting place for people who asked for reduced motion.

// A small seeded random, so stars, trees and flakes sit in the same places each draw.
const seeded = (seed: number) => {
  let a = seed >>> 0

  return (): number => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t

    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

const n1 = (value: number): string => (Math.round(value * 10) / 10).toString()

type Point = readonly [number, number]

const pts = (points: readonly Point[]): string => points.map(([x, y]) => `${n1(x)},${n1(y)}`).join(' ')

// A row of jagged peaks: right faces lit, left faces in shade, and snow on
// the top of each peak.
const mountains = (seed: number, base: number, top: number, depth: number, body: string, lit: string, shade: string, snow: string): string => {
  const random = seeded(seed)
  let valley: Point = [-60, base - 40 - random() * 60]
  const line: Point[] = [valley]
  const peaks: (readonly [Point, Point, Point])[] = []

  while (valley[0] < 1660) {
    const peak: Point = [valley[0] + 70 + random() * 90, top + random() * depth]
    const next: Point = [peak[0] + 70 + random() * 90, Math.min(base - 20, peak[1] + 60 + random() * 110)]

    line.push(peak, next)
    peaks.push([valley, peak, next])
    valley = next
  }

  let out = `<polygon points="${pts([...line, [1700, 900], [-60, 900]])}" fill="${body}"/>`

  for (const [[lx, ly], [px, py], [rx, ry]] of peaks) {
    const foot: Point = [px + (rx - px) * 0.3, base]
    const along = (to: Point, f: number): Point => [px + (to[0] - px) * f, py + (to[1] - py) * f]
    const f = 0.32 + random() * 0.18
    const jag = (a: Point, b: Point): Point => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2 + 6 + random() * 14]
    const left = along([lx, ly], f)
    const mid = along(foot, f * 0.8)
    const right = along([rx, ry], f)

    out += `<polygon points="${pts([[px, py], [rx, ry], foot])}" fill="${lit}"/>`
    out += `<polygon points="${pts([[px, py], left, jag(left, mid), mid])}" fill="${shade}"/>`
    out += `<polygon points="${pts([[px, py], mid, jag(mid, right), right])}" fill="${snow}"/>`
  }

  return out
}

// A rolling hill line: the height at x, and the filled shape.
const hill = (base: number, waves: readonly (readonly [number, number, number])[]) => {
  const y = (x: number): number => waves.reduce((sum, [amp, len, phase]) => sum + amp * Math.sin(x / len + phase), base)
  let d = `M-10 ${n1(y(-10))}`

  for (let x = 30; x <= 1650; x += 40) d += ` L${x} ${n1(y(x))}`

  return { y, path: `${d} L1650 900 L-10 900 Z` }
}

// Small dark pines with long moon shadows, spread along a hill. The shadow
// points away from the moon: left of it to the left, right of it to the right.
const pines = (seed: number, y: (x: number) => number, count: number, size: number, skip: readonly (readonly [number, number])[]): string => {
  const random = seeded(seed)
  let out = ''

  for (let i = 0; i < count; i += 1) {
    const x = random() * 1600
    const s = Math.round(size * (0.6 + random() * 0.6) * 100) / 100

    if (skip.some(([a, b]) => x > a && x < b)) continue
    const at = `translate(${Math.round(x)} ${Math.round(y(x) + 2 + random() * 14)})`

    out += `<use href="#ps" transform="${at} scale(${x > MOON_X ? -s : s} ${s})"/><use href="#pn" transform="${at} scale(${s})"/>`
  }

  return out
}

// A soft wavy smoke trail from a chimney, rising and drifting right with the
// wind. Narrow and strong near the chimney, wider and fainter higher up.
const smoke = (x: number, y: number, length: number, width: number, delay: number): string => {
  const points: string[] = []

  for (let dy = 0; dy <= length; dy += 15) {
    const t = dy / length

    points.push(`${Math.round(x + t * t * length * 0.45 + (3 + t * 12) * Math.sin(dy / 34))},${Math.round(y - dy)}`)
  }

  const path = (from: number) => `M${points.slice(from).join('L')}`
  const upper = Math.floor(points.length * 0.4)

  return (
    `<g class="sw" style="animation-delay:${delay}s" fill="none" stroke-linecap="round" stroke-linejoin="round">` +
    `<path d="${path(upper)}" stroke="url(#smk)" stroke-width="${n1(width * 4)}" opacity="0.25"/>` +
    `<path d="${path(0)}" stroke="url(#smk)" stroke-width="${n1(width * 2.2)}" opacity="0.4"/>` +
    `<path d="${path(0)}" stroke="url(#smk)" stroke-width="${width}" class="pf" stroke-dasharray="30 24" opacity="0.6" style="animation-delay:${delay}s"/></g>`
  )
}

// A chalet: snowy roof, plank walls, warm windows and a chimney. Returns the
// drawing and where its chimney smoke starts.
const chalet = (x: number, base: number, w: number, h: number, lights: boolean) => {
  const top = base - h
  const apex = top - w * 0.42
  const win = w * 0.17
  const cx = x + w * 0.68
  const chimneyTop = apex + (top - apex) * 0.35 - 16
  let planks = ''

  for (let py = top + 7; py < base; py += 7) planks += `M${x} ${py}H${x + w}`

  const window = (wx: number, wy: number) =>
    `<rect x="${n1(wx)}" y="${n1(wy)}" width="${n1(win)}" height="${n1(win * 1.15)}" fill="#ffcf66"/>` +
    `<path d="M${n1(wx + win / 2)} ${n1(wy)}v${n1(win * 1.15)}M${n1(wx)} ${n1(wy + win * 0.55)}h${n1(win)}" stroke="#4a3022" stroke-width="1.6"/>` +
    `<rect x="${n1(wx - 2)}" y="${n1(wy + win * 1.15)}" width="${n1(win + 4)}" height="3" rx="1.5" fill="#eef3fb"/>`

  let bulbs = ''

  if (lights) {
    for (let i = 1; i < 10; i += 1) {
      const t = i / 10
      const bx = x - 8 + (w + 16) * t
      bulbs += `<circle cx="${n1(bx)}" cy="${n1(t <= 0.5 ? top + 6 + (apex - top) * 2 * t : top + 6 + (apex - top) * 2 * (1 - t))}" r="2.6" fill="${['#ff5a5f', '#ffd166', '#6fd3ff', '#8be38b'][i % 4]}" class="t${(i % 3) + 1}"/>`
    }
  }

  const drawing =
    `<ellipse cx="${n1(x + w / 2)}" cy="${base + 4}" rx="${n1(w * 0.9)}" ry="16" fill="url(#pool)"/>` +
    `<rect x="${n1(cx)}" y="${n1(chimneyTop)}" width="12" height="${n1(top - chimneyTop)}" fill="#6b3a2e"/>` +
    `<rect x="${n1(cx - 3)}" y="${n1(chimneyTop - 4)}" width="18" height="7" rx="3" fill="#eef3fb"/>` +
    `<rect x="${x}" y="${n1(top)}" width="${w}" height="${h}" fill="#4a3226"/>` +
    `<path d="${planks}" stroke="#3a261c" stroke-width="1.2"/>` +
    `<rect x="${n1(x + w / 2)}" y="${n1(top)}" width="${n1(w / 2)}" height="${h}" fill="#7a5a44" opacity="0.25"/>` +
    window(x + w * 0.14, top + h * 0.28) +
    window(x + w - w * 0.14 - win, top + h * 0.28) +
    window(x + w / 2 - win / 2, apex + (top - apex) * 0.45) +
    `<rect x="${n1(x + w / 2 - w * 0.08)}" y="${n1(base - h * 0.42)}" width="${n1(w * 0.16)}" height="${n1(h * 0.42)}" fill="#2a1a10"/>` +
    `<polygon points="${pts([[x - 10, top + 5], [x + w / 2, apex], [x + w + 10, top + 5]])}" fill="none" stroke="#2e1d14" stroke-width="5"/>` +
    `<polygon points="${pts([[x - 12, top + 1], [x + w / 2, apex - 6], [x + w + 12, top + 1], [x + w + 6, top - 4], [x + w / 2, apex - 1], [x - 6, top - 4]])}" fill="#e9eff9"/>` +
    `<polygon points="${pts([[x + w / 2, apex - 6], [x - 12, top + 1], [x - 6, top - 4]])}" fill="#aebbdb"/>` +
    `<path d="M${n1(x - 6)} ${n1(top + 3)}l3 7l3 -7M${n1(x + w * 0.3)} ${n1(top + 3)}l2 5l2 -5M${n1(x + w * 0.8)} ${n1(top + 3)}l2 8l2 -8" fill="#dfe8f6"/>` +
    bulbs

  return { drawing, smokeAt: [cx + 6, chimneyTop - 4] as Point }
}

// A small far chalet on a hill: a dark shape, a snowy roof and one lit window.
const farChalet = (x: number, base: number, s: number): string =>
  `<g transform="translate(${n1(x)} ${n1(base)}) scale(${s})">` +
  '<rect x="-12" y="-14" width="24" height="14" fill="#2a2230"/><polygon points="-16,-13 0,-26 16,-13" fill="#d7e0f0"/>' +
  '<rect x="-7" y="-10" width="5" height="5" fill="#ffcf66"/><rect x="3" y="-10" width="5" height="5" fill="#ffcf66"/><rect x="6" y="-27" width="4" height="8" fill="#3a2a2a"/></g>'

// A street lamp with a warm glow and a pool of light on the snow.
const lamp = (x: number, base: number, h: number): string =>
  `<ellipse cx="${x}" cy="${base + 3}" rx="${n1(h * 0.75)}" ry="${n1(h * 0.13)}" fill="url(#pool)"/>` +
  `<circle cx="${x}" cy="${base - h}" r="${n1(h * 0.45)}" fill="url(#warm)"/>` +
  `<rect x="${n1(x - 1.6)}" y="${base - h}" width="3.2" height="${h}" fill="#1c2030"/>` +
  `<rect x="${n1(x - 4)}" y="${base - 6}" width="8" height="6" fill="#1c2030"/>` +
  `<polygon points="${pts([[x - 6, base - h - 2], [x + 6, base - h - 2], [x + 4, base - h - 14], [x - 4, base - h - 14]])}" fill="#ffe08a"/>` +
  `<polygon points="${pts([[x - 8, base - h - 13], [x, base - h - 20], [x + 8, base - h - 13]])}" fill="#1c2030"/>` +
  `<path d="M${x - 8} ${base - h - 14}q8 -10 16 0" fill="#eef3fb"/>`

// A bare tree in the foreground, its branches lined with snow on top.
const bareTree = (x: number, base: number): string => {
  const random = seeded(19)
  const levels: string[] = ['', '', '', '', '', '']
  const grow = (bx: number, by: number, angle: number, length: number, depth: number) => {
    const ex = bx + Math.sin(angle) * length
    const ey = by - Math.cos(angle) * length

    levels[depth] += `M${n1(bx)} ${n1(by)}L${n1(ex)} ${n1(ey)}`
    if (depth === 5) return
    grow(ex, ey, angle - 0.25 - random() * 0.35, length * (0.66 + random() * 0.12), depth + 1)
    grow(ex, ey, angle + 0.2 + random() * 0.35, length * (0.62 + random() * 0.12), depth + 1)
  }

  grow(x, base, -0.08, 165, 0)

  return levels
    .map((d, depth) => {
      const w = Math.max(1, 16 * 0.6 ** depth)

      return (
        `<path d="${d}" stroke="#1e1a22" stroke-width="${n1(w)}" stroke-linecap="round" fill="none"/>` +
        `<path d="${d}" stroke="#e6edf8" stroke-width="${n1(Math.max(0.8, w * 0.4))}" stroke-linecap="round" fill="none" transform="translate(0 ${n1(-w * 0.35)})"/>`
      )
    })
    .join('')
}

// One reindeer, facing right, in a leaping pose.
const reindeer = (x: number, y: number, nose: boolean): string =>
  `<g transform="translate(${x} ${y})">` +
  '<path d="M-14 0q14 -9 28 0q2 6 -4 8h-20q-7 -2 -4 -8z" fill="#7a5236"/>' +
  '<path d="M10 -2l7 -12l6 2l-1 4l-6 2l-3 7z" fill="#7a5236"/>' +
  '<path d="M18 -14l-3 -8m3 8l3 -9m-6 1l-4 -3m7 2l4 -4" stroke="#c9a77a" stroke-width="1.5" fill="none"/>' +
  '<path d="M-10 6l-9 6m5 -6l-6 9m19 -9l9 3m-5 -3l7 8" stroke="#5a3a25" stroke-width="2.2" stroke-linecap="round"/>' +
  '<path d="M-14 1l-5 -3" stroke="#e9dcc8" stroke-width="2.5" stroke-linecap="round"/>' +
  '<path d="M-6 0q10 3 20 0" stroke="#c8323c" stroke-width="1.6" fill="none"/>' +
  (nose ? '<circle cx="24" cy="-10" r="2.4" fill="#ff3b3b"/><circle cx="24" cy="-10" r="6" fill="#ff3b3b" opacity="0.3"/>' : '') +
  '</g>'

// Santa's sleigh with four reindeer and a faint sparkling trail.
const santa = (): string => {
  const trail = [0, 1, 2, 3, 4, 5, 6, 7]
    .map(i => `<circle cx="${-30 - i * 26}" cy="${n1(8 + i * 3 + (i % 2) * 5)}" r="${n1(2.2 - i * 0.2)}" fill="#fff6d8" opacity="${n1(0.8 - i * 0.09)}"/>`)
    .join('')

  return (
    '<path d="M-20 10 Q-140 30 -260 40" stroke="url(#trl)" stroke-width="5" fill="none" stroke-linecap="round"/>' +
    trail +
    // The reins.
    '<path d="M38 -6 Q80 -4 112 -14 M38 -4 Q100 2 172 -14" stroke="#e3b23c" stroke-width="1" fill="none"/>' +
    reindeer(100, -12, false) +
    reindeer(126, -8, false) +
    reindeer(158, -16, false) +
    reindeer(184, -12, true) +
    // Santa and his sack.
    '<circle cx="-2" cy="-14" r="11" fill="#7a3e2a"/><path d="M-12 -18q10 -10 20 0" stroke="#e3b23c" stroke-width="2" fill="none"/>' +
    '<path d="M8 -6q2 -18 10 -20q9 0 10 12l-2 12z" fill="#c8323c"/>' +
    '<circle cx="20" cy="-27" r="5.5" fill="#f2d3b6"/>' +
    '<path d="M15 -24q5 13 11 0z" fill="#f4f6fb"/>' +
    '<path d="M14 -30q7 -12 14 -1z" fill="#c8323c"/><circle cx="14" cy="-31" r="2.4" fill="#f4f6fb"/><rect x="14" y="-31" width="14" height="3" rx="1.5" fill="#f4f6fb"/>' +
    '<path d="M24 -14l10 4" stroke="#c8323c" stroke-width="4" stroke-linecap="round"/><circle cx="35" cy="-9" r="2.5" fill="#1b1b24"/>' +
    // The sleigh body and its golden runner.
    '<path d="M-18 -8h50q8 0 10 -10l4 2q-2 22 -18 22h-40q-8 0 -8 -8z" fill="#b3202c"/>' +
    '<path d="M-16 -6h46" stroke="#e3b23c" stroke-width="2"/>' +
    '<path d="M-20 12h56q10 0 14 -8" stroke="#e3b23c" stroke-width="2.2" fill="none" stroke-linecap="round"/>' +
    '<path d="M-8 6v6m30 -6v6" stroke="#e3b23c" stroke-width="1.6"/>'
  )
}

// The child pulling a sled, facing right.
const childWithSled = (): string =>
  '<path d="M-40 -6h24q4 0 4 4h-30z" fill="#9a5b32"/><path d="M-42 0h32q4 0 6 -4" stroke="#c9d3e6" stroke-width="1.6" fill="none"/>' +
  '<path d="M-12 -4Q-4 -8 4 -14" stroke="#d9c9a8" stroke-width="0.9" fill="none"/>' +
  '<path d="M6 0l3 -12m5 12l-2 -12" stroke="#22283a" stroke-width="3.2" stroke-linecap="round"/>' +
  '<path d="M3 -10q1 -14 7 -15q7 1 7 15z" fill="#2f8a55"/>' +
  '<path d="M6 -18l-3 6" stroke="#2f8a55" stroke-width="3" stroke-linecap="round"/>' +
  '<rect x="4" y="-23" width="12" height="3" rx="1.5" fill="#d23f4a"/>' +
  '<circle cx="10" cy="-28" r="4.6" fill="#f2d3b6"/><path d="M5 -29q5 -9 10 0z" fill="#d23f4a"/><circle cx="6" cy="-32" r="2" fill="#f4f6fb"/>'

// A small dog, facing right, tail up.
const dog = (): string =>
  '<path d="M-10 -8q10 -4 18 0l3 -4l4 1l1 4l-4 3q-2 3 -4 4h-16z" fill="#5b3a26"/>' +
  '<path d="M-8 -4v4m4 -4v4m8 -4v4m4 -4v4" stroke="#3e2718" stroke-width="2" stroke-linecap="round"/>' +
  '<path d="M-10 -7q-5 -3 -4 -8" stroke="#5b3a26" stroke-width="2" fill="none" stroke-linecap="round"/>'

// What each king wears on his head: a gold crown, a turban with a jewel, or
// a tall hat with a star on it.
const HEADWEAR = {
  crown: '<path class="crown" d="M-4 -37v-6l2.5 3l2.5 -4l2.5 4l2.5 -3v6z" fill="#e8b33a" stroke="#b9831e" stroke-width="0.6"/>',
  turban:
    '<path class="turban" d="M-5 -36q0 -8 6 -8q6 0 6 8q-6 2 -12 0z" fill="#f4efe0" stroke="#c9bfa4" stroke-width="0.6"/>' +
    '<circle cx="1" cy="-40" r="1.6" fill="#d23f4a"/><path d="M1 -44l1 -3" stroke="#3f9a5f" stroke-width="1.2"/>',
  hat:
    '<path class="hat" d="M-4 -36l5 -15l5 15z" fill="#5b3a8e"/><path d="M-5 -37h12" stroke="#e8b33a" stroke-width="1.6"/>' +
    '<circle cx="1" cy="-45" r="1.4" fill="#ffd75e"/>',
} as const

// A small lantern on a short stick, its flame flickering.
const handLantern =
  '<g class="lantern"><path d="M6 -18l6 -4" stroke="#6b4a2a" stroke-width="1.6" stroke-linecap="round"/>' +
  '<circle cx="13" cy="-14" r="9" fill="url(#warm)" class="flick"/>' +
  '<path d="M12 -22v3" stroke="#1c2030" stroke-width="1"/><rect x="9.5" y="-19" width="6" height="8" rx="1.2" fill="#ffe08a" stroke="#1c2030" stroke-width="1"/>' +
  '<ellipse cx="12.5" cy="-15" rx="1" ry="1.8" fill="#ff8c1a" class="flick"/></g>'

// A star singer facing right: a long robe under a cape, and his headwear.
// One carries the star on its pole, another a lantern.
const singer = (robe: string, cape: string, head: keyof typeof HEADWEAR, hasStar: boolean, hasLantern = false): string =>
  '<path d="M-3 0v-7m6 7v-7" stroke="#22283a" stroke-width="3" stroke-linecap="round"/>' +
  `<path d="M-8 -5q1 -22 8 -24q7 2 8 24z" fill="${robe}"/>` +
  `<path d="M-8 -5q-1 -18 6 -24l-1 24z" fill="${cape}"/>` +
  '<circle cx="1" cy="-33" r="5" fill="#f2d3b6"/>' +
  HEADWEAR[head] +
  (hasLantern ? handLantern : '') +
  (hasStar
    ? '<path d="M4 -20l8 -46" stroke="#6b4a2a" stroke-width="2" stroke-linecap="round"/><path d="M3 -20h5" stroke="#f2d3b6" stroke-width="3" stroke-linecap="round"/>' +
      '<circle cx="13" cy="-70" r="14" fill="url(#warm)" class="pulse"/>' +
      '<polygon points="13,-80 15.5,-73 23,-73 17,-68.5 19,-61 13,-65.5 7,-61 9,-68.5 3,-73 10.5,-73" fill="#ffd75e" stroke="#e8a92c" stroke-width="0.8"/>' +
      '<path d="M7 -66q-4 8 -10 12M19 -66q4 8 10 12" stroke="#ffd75e" stroke-width="0.8" fill="none" opacity="0.7"/>'
    : '')

// A music note, rising from the singers.
const note = (x: number, y: number, double: boolean): string =>
  `<g transform="translate(${x} ${y})" fill="#fff4c2"><ellipse cx="0" cy="0" rx="3.4" ry="2.6" transform="rotate(-20)"/><path d="M3 -1v-14${double ? 'h9v12' : 'q4 3 5 8'}" stroke="#fff4c2" stroke-width="1.4" fill="none"/>${double ? '<ellipse cx="9" cy="-2" rx="3.4" ry="2.6" transform="rotate(-20 9 -2)"/>' : ''}</g>`

// The three star singers, three different kings, at rest standing singing
// between the pond and the cabin. Their notes rise and drift while they sing.
const SINGERS =
  '<g transform="translate(1120 834)"><g class="carol">' +
  '<g transform="scale(1.3)">' +
  `<g transform="translate(0 0)">${singer('#eef3fb', '#3f78c8', 'hat', false)}</g>` +
  `<g transform="translate(26 0)">${singer('#f4efe0', '#2f8a55', 'turban', false, true)}</g>` +
  `<g transform="translate(52 0)">${singer('#eef3fb', '#b3202c', 'crown', true)}</g>` +
  '</g>' +
  '<g class="song">' +
  [[10, -64, false], [30, -70, true], [48, -66, false], [66, -74, true]]
    .map(([x, y, double], i) => `<g class="rise" style="animation-delay:${-i * 1.5}s">${note(x as number, y as number, double as boolean)}</g>`)
    .join('') +
  '</g></g></g>'

// The singers' footprints in the snow along the lane they walked, each pair
// showing as they pass it and fading after. Drawn on top of the snow.
const FOOTPRINTS = Array.from({ length: 32 }, (_, i) => {
  // From where they set out to where they stop, 20 units apart.
  const p = -600 + i * 20
  // They pass this spot this many seconds into their 140 s round.
  const at = n1(0.4 * 140 * ((p + 600) / 600))

  return `<g class="fp" style="animation-delay:${at}s" fill="#7f8db8"><ellipse cx="${1120 + p}" cy="845" rx="3" ry="1.3"/><ellipse cx="${1130 + p}" cy="849" rx="3" ry="1.3"/></g>`
}).join('')

// The blessing chalked over the cabin door after the singers' visit: C+M+B,
// drawn as strokes so it needs no font.
const BLESSING =
  '<path class="chalk" d="M1361 754.5Q1355 753 1355 758.5Q1355 764 1361 762.5M1364 758.5H1370M1367 755.5V761.5M1373 763V754L1376.5 759L1380 754V763' +
  'M1383 758.5H1389M1386 755.5V761.5M1392 763V754H1395.5Q1398 754 1398 756.25Q1398 758.5 1395.5 758.5H1392M1395.5 758.5Q1398.5 758.5 1398.5 760.75Q1398.5 763 1395.5 763H1392" ' +
  'stroke="#f5f2e8" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" fill="none"/>'

// A skater gliding over the ice, facing right: leaning forward, one leg
// pushed back, arms out, a long scarf, and a faint line cut in the ice behind.
const skater = (): string =>
  '<path d="M-60 2Q-30 -1 -2 1" stroke="#ffffff" stroke-width="1" fill="none" opacity="0.6"/>' +
  '<path d="M-3 0l3 -14M-2 -12l-12 -3" stroke="#22283a" stroke-width="3" stroke-linecap="round"/>' +
  '<path d="M-6 1h9M-17 -14l-3 4" stroke="#c9d3e6" stroke-width="1.4" stroke-linecap="round"/>' +
  '<path d="M-5 -12q2 -16 10 -18q6 3 3 18z" fill="#5aa9e6"/>' +
  '<path d="M2 -26l12 -2M-1 -25l-11 4" stroke="#5aa9e6" stroke-width="2.6" stroke-linecap="round"/>' +
  '<circle cx="8" cy="-33" r="4.6" fill="#f2d3b6"/><path d="M3 -35q5 -8 10 0z" fill="#d23f4a"/>' +
  '<path d="M3 -28q-8 1 -14 4" stroke="#d23f4a" stroke-width="2.2" fill="none" stroke-linecap="round"/>'

// A shooting star: a bright head and a tail that fades behind it, pointing
// along +x before it is turned.
const meteor = (x: number, y: number, angle: number, name: string): string =>
  `<g transform="translate(${x} ${y}) rotate(${angle})"><g class="${name}">` +
  '<polygon points="0,-1.4 -140,0 0,1.4" fill="url(#met)"/><circle r="6" fill="#fffbe8" opacity="0.3"/><circle r="2.2" fill="#fffbe8"/></g></g>'

// The northern lights: two soft wavy ribbons low over the mountains.
const AURORA =
  '<g class="aur">' +
  '<path d="M-20 330C200 260 420 350 700 300S1200 240 1620 310L1620 360C1200 300 900 380 700 350S200 320 -20 385Z" fill="url(#aur)"/>' +
  '<path d="M-20 300C300 250 520 320 820 270S1300 230 1620 280L1620 310C1300 270 1000 330 800 305S300 290 -20 330Z" fill="url(#aur2)"/>' +
  '</g>'

// A small lantern on a post, its flame flickering, with light on the snow.
const lantern = (x: number, base: number, delay: number): string =>
  `<ellipse cx="${x}" cy="${base + 2}" rx="16" ry="4" fill="url(#pool)"/>` +
  `<circle cx="${x}" cy="${base - 22}" r="15" fill="url(#warm)" class="flick" style="animation-delay:${delay}s"/>` +
  `<rect x="${x - 1.2}" y="${base - 16}" width="2.4" height="16" fill="#1c2030"/>` +
  `<rect x="${x - 4.5}" y="${base - 27}" width="9" height="11" rx="1.5" fill="#ffe08a" stroke="#1c2030" stroke-width="1.4"/>` +
  `<ellipse cx="${x}" cy="${base - 21}" rx="1.8" ry="3" fill="#ff8c1a" class="flick" style="animation-delay:${delay}s"/>` +
  `<path d="M${x - 6} ${base - 27}l6 -4l6 4z" fill="#1c2030"/><path d="M${x - 6} ${base - 28}q6 -6 12 0" fill="#eef3fb"/>`

// A candle on a window sill: wax, a flickering flame and its glow.
const candle = (x: number, y: number, delay: number): string =>
  `<circle cx="${x}" cy="${y - 13}" r="9" fill="url(#warm)" class="flick" style="animation-delay:${delay}s"/>` +
  `<rect x="${x - 2}" y="${y - 9}" width="4" height="9" rx="1" fill="#f4efe0"/>` +
  `<ellipse cx="${x}" cy="${y - 12}" rx="1.6" ry="2.8" fill="#ffb347" class="flick" style="animation-delay:${delay}s"/>`

// A lump of snow that gathers on a roof or a branch, then slides off.
const settle = (x: number, y: number, w: number, delay: number): string =>
  `<ellipse cx="${n1(x)}" cy="${n1(y)}" rx="${n1(w)}" ry="${n1(w * 0.4)}" fill="#f4f7ff" class="settle" style="animation-delay:${delay}s"/>`

// Two people under a lamp, holding hands.
const couple = (): string =>
  '<path d="M-12 0l1 -14m6 14l-1 -14" stroke="#1d2233" stroke-width="3.4" stroke-linecap="round"/>' +
  '<path d="M-15 -12q0 -22 6 -24q7 2 7 24z" fill="#2c3a63"/>' +
  '<circle cx="-8" cy="-41" r="5" fill="#f0cdb0"/><rect x="-14" y="-48" width="12" height="4" rx="2" fill="#1d2233"/><rect x="-11" y="-54" width="6" height="7" fill="#1d2233"/>' +
  '<path d="M8 0l1 -10m5 10l-1 -10" stroke="#1d2233" stroke-width="3" stroke-linecap="round"/>' +
  '<path d="M3 -8q2 -24 8 -27q7 3 9 27z" fill="#b3202c"/>' +
  '<circle cx="11" cy="-39" r="4.6" fill="#f0cdb0"/><path d="M6 -40q5 -9 10 0z" fill="#e9eff9"/><rect x="5" y="-34" width="12" height="3" rx="1.5" fill="#e9eff9"/>' +
  '<path d="M-3 -24q4 4 8 0" stroke="#2c3a63" stroke-width="3" fill="none" stroke-linecap="round"/>'

// A wooden fence with snow on the posts and rails.
const fence = (from: number, to: number, base: number): string => {
  let posts = ''

  for (let x = from; x <= to; x += 30) posts += `<rect x="${x - 3}" y="${base - 38}" width="6" height="38" fill="#5a3d2a"/><ellipse cx="${x}" cy="${base - 39}" rx="5" ry="3" fill="#eef3fb"/>`

  return (
    `<path d="M${from} ${base - 28}H${to}M${from} ${base - 14}H${to}" stroke="#5a3d2a" stroke-width="4"/>` +
    `<path d="M${from} ${base - 31}H${to}" stroke="#eef3fb" stroke-width="2.4" stroke-linecap="round"/>` +
    posts
  )
}

// The stone bridge: three arches, a parapet and snow-capped pillars.
const BRIDGE = (() => {
  const piers = [820, 960, 1100, 1240]
  let holes = ''
  let caps = ''

  for (const [a, b] of [[832, 948], [972, 1088], [1112, 1228]] as const) {
    holes += ` M${a} 696V664A${(b - a) / 2} 34 0 0 1 ${b} 664V696Z`
  }
  for (const x of piers) caps += `<rect x="${x - 9}" y="586" width="18" height="30" fill="url(#stone)"/><rect x="${x - 11}" y="580" width="22" height="9" rx="4" fill="#eef3fb"/>`

  return (
    `<path d="M808 598H1252V696H808Z${holes}" fill="url(#stone)" fill-rule="evenodd"/>` +
    `<path d="M808 598H1252V696H808Z${holes}" fill="url(#lit)" fill-rule="evenodd"/>` +
    '<rect x="806" y="592" width="448" height="8" rx="4" fill="#eef3fb"/>' +
    '<path d="M808 612H1252" stroke="#3a4362" stroke-width="2"/>' +
    caps
  )
})()

// One layer of falling snow. Each flake is drawn twice, one wind step and one
// screen apart, so the drifting fall loops without a jump.
const flakeLayer = (name: string, count: number, size: number, opacity: number, drift: number, seed: number, shaped: boolean): string => {
  const random = seeded(seed)
  let flakes = ''

  for (let i = 0; i < count; i += 1) {
    const x = random() * 1600
    const y = random() * 900
    const r = size * (0.7 + random() * 0.6)
    const star = shaped && i % 3 === 0

    for (const [dx, dy] of [[0, 0], [-drift, -900]] as const) {
      flakes += star
        ? `<use href="#fk" transform="translate(${Math.round(x + dx)} ${Math.round(y + dy)}) scale(${n1(r / 4)}) rotate(${Math.round(random() * 60)})"/>`
        : `<circle cx="${Math.round(x + dx)}" cy="${Math.round(y + dy)}" r="${n1(r)}"/>`
    }
  }

  return `<g class="${name}"><g class="g${name}" fill="#ffffff" opacity="${opacity}">${flakes}</g></g>`
}

const lights = (points: readonly Point[]): string =>
  points
    .map(([x, y], i) => `<circle cx="${x}" cy="${y}" r="4.5" fill="${['#ff5a5f', '#ffd166', '#6fd3ff', '#8be38b'][i % 4]}" class="t${(i % 3) + 1}"/>`)
    .join('')

// One layer of tree branches: a cone whose lower edge droops into tips,
// darker on the left away from the moon, with snow on the tips.
const tier = (top: number, bottom: number, half: number): string => {
  const edge: Point[] = []

  for (let i = 0; i <= 8; i += 1) edge.push([255 - half + (half * i) / 4, bottom + (i % 2 === 0 ? 4 : -9)])
  let needles = ''

  for (const [x, y] of edge.filter((_, i) => i % 2 === 0)) needles += `M${n1(255 + (x - 255) * 0.3)} ${n1(top + (bottom - top) * 0.45)}L${n1(x)} ${n1(y - 3)}`

  return (
    `<polygon points="${pts([[255, top], ...edge])}" fill="#1f6b45" stroke="#123f2a" stroke-width="2" stroke-linejoin="round"/>` +
    `<polygon points="${pts([[255, top], ...edge.slice(0, 5)])}" fill="#16553a"/>` +
    `<path d="${needles}" stroke="#2f8a5a" stroke-width="2.4" stroke-linecap="round" opacity="0.7"/>` +
    `<polyline points="${pts(edge)}" stroke="#eef3fb" stroke-width="3.5" stroke-linejoin="round" fill="none" transform="translate(0 -4)"/>` +
    // A lump of snow on each branch tip.
    edge.filter((_, i) => i % 2 === 0).map(([x, y]) => `<ellipse cx="${n1(x)}" cy="${n1(y - 5)}" rx="8" ry="3.5" fill="#eef3fb"/>`).join('')
  )
}

// Points along a curve from a to b that sags by `sag`, for garlands.
const swoop = (a: Point, b: Point, sag: number, count: number): Point[] =>
  Array.from({ length: count }, (_, i) => {
    const t = (i + 0.5) / count

    return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t + sag * 4 * t * (1 - t)] as Point
  })

const GARLANDS: readonly (readonly [Point, Point, number])[] = [
  [[220, 560], [295, 548], 14],
  [[195, 618], [314, 602], 20],
  [[174, 680], [334, 664], 24],
  [[152, 742], [358, 726], 26],
]

// Silver bead strings, hung between the gold garlands.
const BEADS: readonly (readonly [Point, Point, number])[] = [
  [[232, 532], [282, 524], 10],
  [[208, 590], [304, 576], 16],
  [[186, 650], [326, 634], 22],
  [[164, 712], [348, 696], 24],
]

// A red and white candy cane hooked on a branch.
const cane = (x: number, y: number, flip: boolean): string =>
  `<g transform="translate(${x} ${y}) scale(${flip ? -1 : 1} 1)"><path d="M0 0v-14q0 -6 5 -6q5 0 5 5" stroke="#f4f6fb" stroke-width="3.4" fill="none" stroke-linecap="round"/>` +
  '<path d="M0 0v-14q0 -6 5 -6q5 0 5 5" stroke="#d23f4a" stroke-width="3.4" fill="none" stroke-linecap="round" stroke-dasharray="3 3"/></g>'

// A small gold star ornament.
const goldStar = (x: number, y: number): string =>
  `<polygon transform="translate(${x} ${y})" points="0,-6 1.8,-1.8 6,-1.8 2.6,1 3.8,5.6 0,3 -3.8,5.6 -2.6,1 -6,-1.8 -1.8,-1.8" fill="#ffd75e" class="t2"/>`

// The decorated tree: layered branches with snow on the tips, gold garlands
// with glowing lights, silver bead strings, shiny baubles, candy canes, gold
// stars and a glowing star on top. Raised a little so the trunk stands above
// the snow.
const TREE = [
  '<g transform="translate(0 -40)">',
  '<rect x="243" y="790" width="24" height="46" fill="#5a3a22"/><rect x="243" y="790" width="9" height="46" fill="#432a18"/>',
  tier(680, 805, 150),
  tier(620, 748, 130),
  tier(565, 688, 106),
  tier(515, 626, 80),
  tier(470, 566, 52),
  `<path d="${GARLANDS.map(([a, b, sag]) => `M${a[0]} ${a[1]}Q${(a[0] + b[0]) / 2} ${(a[1] + b[1]) / 2 + sag * 2} ${b[0]} ${b[1]}`).join('')}" stroke="#e8b33a" stroke-width="2.4" fill="none"/>`,
  `<path d="${BEADS.map(([a, b, sag]) => `M${a[0]} ${a[1]}Q${(a[0] + b[0]) / 2} ${(a[1] + b[1]) / 2 + sag * 2} ${b[0]} ${b[1]}`).join('')}" stroke="#dfe8f6" stroke-width="3.2" stroke-dasharray="0.1 6" stroke-linecap="round" fill="none"/>`,
  cane(178, 676, false) + cane(338, 728, true) + cane(240, 760, false) + cane(292, 578, true),
  goldStar(196, 618) + goldStar(322, 676) + goldStar(232, 712) + goldStar(276, 548) + goldStar(152, 742),
  // Baubles, each with a cap and a shine.
  [[230, 600, '#d23f4a'], [300, 640, '#5aa9e6'], [200, 700, '#e8b33a'], [318, 590, '#b07ad6'], [262, 708, '#d23f4a'], [160, 770, '#5aa9e6'], [345, 760, '#e8b33a'], [250, 520, '#5aa9e6'], [214, 650, '#b07ad6'],
    [268, 560, '#e8b33a'], [184, 728, '#d23f4a'], [312, 700, '#5aa9e6'], [282, 650, '#d23f4a'], [226, 770, '#b07ad6'], [372, 776, '#d23f4a'], [134, 782, '#e8b33a']]
    .map(([x, y, c]) => `<rect x="${Number(x) - 2.5}" y="${Number(y) - 12}" width="5" height="4" fill="#e8b33a"/><circle cx="${x}" cy="${y}" r="8.5" fill="${c}"/><circle cx="${Number(x) - 3}" cy="${Number(y) - 3}" r="2.6" fill="#ffffff" opacity="0.75"/>`)
    .join(''),
  // The lights glow softly around each bulb.
  GARLANDS.flatMap(([a, b, sag]) => swoop(a, b, sag, 5))
    .map(([x, y], i) => `<g class="t${(i % 3) + 1}" fill="${['#ff5a5f', '#ffd166', '#6fd3ff', '#8be38b'][i % 4]}"><circle cx="${Math.round(x)}" cy="${Math.round(y)}" r="9" opacity="0.3"/><circle cx="${Math.round(x)}" cy="${Math.round(y)}" r="3.6"/></g>`)
    .join(''),
  '<circle cx="255" cy="455" r="56" fill="url(#warm)" class="pulse"/>',
  '<path d="M255 412V498M212 455H298M226 426L284 484M284 426L226 484" stroke="#fff1b8" stroke-width="1.4" opacity="0.5" class="pulse"/>',
  '<polygon points="255,430 262,449 282,449 266,461 272,480 255,468 238,480 244,461 228,449 248,449" fill="#ffd75e" stroke="#e8a92c" stroke-width="1.5"/>',
  '<polygon points="255,440 259,451 270,451 261,458 264,469 255,462 246,469 249,458 240,451 251,451" fill="#fff4c2"/>',
  // Snow gathering on some branch tips.
  [[105, 800, 9], [405, 800, 9], [125, 743, 8], [385, 743, 8], [149, 683, 8], [361, 683, 8], [175, 621, 7], [335, 621, 7]].map(([x, y, w], i) => settle(x as number, y as number, w as number, -i * 6)).join(''),
  '</g>',
].join('')

// The snowman: three shaded snowballs, a top hat with a red band, coal eyes
// and smile, a carrot nose, a striped scarf, stick arms and coal buttons.
const SNOWMAN = [
  '<g transform="translate(470 836) scale(0.4) translate(-470 -836)">',
  '<circle cx="470" cy="800" r="36" fill="url(#ball)"/><circle cx="470" cy="746" r="26" fill="url(#ball)"/><circle cx="470" cy="706" r="19" fill="url(#ball)"/>',
  '<path d="M446 744l-30 -18m10 6l-4 -10m-6 4l-10 -2M494 744l28 -20m-8 6l6 -9m4 3l10 -4" stroke="#5a3d2a" stroke-width="3" stroke-linecap="round" fill="none"/>',
  '<ellipse cx="470" cy="688" rx="22" ry="5" fill="#1b1b24"/><rect x="457" y="656" width="26" height="32" rx="2" fill="#1b1b24"/><rect x="457" y="678" width="26" height="6" fill="#c8323c"/><circle cx="479" cy="681" r="3" fill="#2f8a55"/>',
  '<circle cx="463" cy="698" r="2.4" fill="#1b1b24"/><circle cx="477" cy="698" r="2.4" fill="#1b1b24"/><circle cx="462" cy="697" r="0.8" fill="#ffffff"/><circle cx="476" cy="697" r="0.8" fill="#ffffff"/>',
  '<path d="M470 702l24 3l-24 4z" fill="#f08a2c"/><path d="M477 703l1 4M484 704l1 3" stroke="#c7621c" stroke-width="1"/>',
  '<g fill="#1b1b24"><circle cx="460" cy="713" r="1.5"/><circle cx="465" cy="716.5" r="1.5"/><circle cx="471" cy="717.5" r="1.5"/><circle cx="477" cy="715.5" r="1.5"/></g>',
  '<path d="M448 724q22 8 44 0v8q-22 8 -44 0z" fill="#c8323c"/><path d="M455 727v8M463 729v8M471 729v8M479 728v8M487 726v8" stroke="#eef3fb" stroke-width="2.2" opacity="0.8"/>',
  '<path d="M478 730l2 24l10 -2l-3 -22z" fill="#c8323c"/><path d="M480 754v4m4 -5v4m4 -5v4" stroke="#c8323c" stroke-width="1.6"/>',
  '<g fill="#1b1b24"><circle cx="470" cy="744" r="3"/><circle cx="470" cy="758" r="3"/><circle cx="470" cy="790" r="3.4"/></g>',
  '</g>',
].join('')

// A warm cabin window: a wooden frame, a cross, a red curtain and a snowy sill.
const cabinWindow = (x: number, y: number): string =>
  `<rect x="${x - 4}" y="${y - 4}" width="38" height="38" fill="#8a5a36"/><rect x="${x}" y="${y}" width="30" height="30" fill="url(#lamp)"/>` +
  `<path d="M${x} ${y}h9l-9 18z" fill="#b3202c" opacity="0.8"/><path d="M${x + 15} ${y}v30M${x} ${y + 15}h30" stroke="#8a5a36" stroke-width="3"/>` +
  `<rect x="${x - 6}" y="${y + 31}" width="42" height="6" rx="3" fill="#eef3fb"/>`

// The log cabin, its feet at 830: log walls, a snowy roof with icicles, a
// brick chimney, warm framed windows, a door with a wreath, a lantern,
// firewood and a small fence.
const CABIN = (() => {
  let logs = ''
  let ends = ''

  for (let y = 748; y < 830; y += 11) {
    logs += `M1300 ${y}H1450`
    ends += `<circle cx="1298" cy="${y + 5}" r="5"/><circle cx="1452" cy="${y + 5}" r="5"/>`
  }
  let icicles = ''

  // Icicles hang from both eaves, longer near the corners.
  for (let i = 0; i < 6; i += 1) {
    const len = 12 - i * 1.5

    icicles += `M${1290 + i * 13} ${n1(745 - i * 10.3)}l2 ${n1(len)}l2 ${n1(-len)}M${1456 - i * 13} ${n1(745 - i * 10.3)}l-2 ${n1(len)}l-2 ${n1(-len)}`
  }
  let wood = ''

  for (const [x, y] of [[1262, 824], [1274, 824], [1286, 824], [1268, 813], [1280, 813], [1274, 802]]) wood += `<circle cx="${x}" cy="${y}" r="6"/>`

  return [
    '<circle cx="1375" cy="770" r="140" fill="url(#warm)" opacity="0.55"/>',
    // The brick chimney stands up through the right side of the roof.
    '<polygon points="1410,660 1432,660 1432,704 1410,684" fill="url(#brick)"/><rect x="1406" y="654" width="30" height="9" rx="4" fill="#eef3fb"/>',
    // Walls of round logs, and the gable under the roof.
    '<rect x="1300" y="742" width="150" height="88" fill="#6b4329"/>',
    `<path d="${logs}" stroke="#4a2e1c" stroke-width="2"/>`,
    `<g fill="#8a5a36" stroke="#4a2e1c" stroke-width="1.5">${ends}</g>`,
    '<polygon points="1306,744 1375,682 1444,744" fill="#5a3823"/><path d="M1330 722H1420M1352 702H1398" stroke="#4a2e1c" stroke-width="2"/>',
    '<circle cx="1375" cy="718" r="11" fill="#8a5a36"/><circle cx="1375" cy="718" r="8" fill="url(#lamp)"/><path d="M1375 710v16M1367 718h16" stroke="#8a5a36" stroke-width="2"/>',
    // The roof edges, thick snow on top, and icicles under the eaves.
    '<path d="M1284 752L1375 668L1466 752" stroke="#3b2414" stroke-width="12" fill="none" stroke-linejoin="round"/>',
    '<path d="M1278 748L1375 658L1472 748l2 -8q-8 -6 -12 -14L1375 646L1288 726q-6 10 -12 14z" fill="#eef3fb"/>',
    '<path d="M1375 650L1290 728" stroke="#aebbdb" stroke-width="3" fill="none"/>',
    `<path d="${icicles}" fill="#dfe8f6"/>`,
    [[1300, 718, 9], [1330, 690, 8], [1352, 668, 7], [1398, 668, 7], [1424, 694, 8], [1452, 720, 9]].map(([x, y, w], i) => settle(x as number, y as number, w as number, -i * 7)).join(''),
    lights([[1300, 738], [1320, 720], [1340, 702], [1360, 684], [1390, 684], [1410, 702], [1430, 720], [1450, 738]]),
    cabinWindow(1314, 762),
    cabinWindow(1406, 762),
    candle(1329, 793, 0),
    candle(1421, 793, -1.1),
    // The door with a wreath and a red bow.
    '<rect x="1358" y="770" width="34" height="60" rx="3" fill="#3b2414"/><path d="M1366 774v52M1375 774v52M1384 774v52" stroke="#2a190e" stroke-width="1.5"/><circle cx="1386" cy="804" r="2" fill="#e8b33a"/>',
    '<circle cx="1375" cy="788" r="9" stroke="#2f8a55" stroke-width="5" fill="none"/><path d="M1371 797l4 -4l4 4" fill="#d23f4a"/><circle cx="1369" cy="784" r="1.4" fill="#d23f4a"/><circle cx="1381" cy="786" r="1.4" fill="#d23f4a"/>',
    '<rect x="1356" y="766" width="38" height="5" rx="2" fill="#eef3fb"/>',
    // A lantern by the door, glowing.
    '<circle cx="1350" cy="780" r="16" fill="url(#warm)" class="fire"/><path d="M1350 768v4" stroke="#1c2030" stroke-width="1.5"/><rect x="1346" y="772" width="8" height="12" rx="2" fill="#ffd98a" stroke="#1c2030" stroke-width="1.5"/>',
    // Firewood stacked against the left wall, with snow on top.
    `<g fill="#8a5a36" stroke="#5a3823" stroke-width="1.5">${wood}</g><ellipse cx="1274" cy="796" rx="9" ry="3" fill="#eef3fb"/>`,
    fence(1468, 1528, 830),
  ].join('')
})()

// Warm light from the cabin windows and door, and a path trodden in the snow.
// Drawn over the snow, so it rises with the snow line.
const CABIN_SNOW = [
  '<path d="M1364 826Q1360 852 1346 876H1398Q1392 852 1386 826z" fill="url(#trod)"/>',
  lantern(1350, 848, 0),
  lantern(1400, 848, -0.7),
  lantern(1336, 878, -1.3),
  lantern(1412, 878, -0.4),
  '<ellipse cx="1329" cy="842" rx="30" ry="8" fill="url(#pool)"/><ellipse cx="1421" cy="842" rx="30" ry="8" fill="url(#pool)"/><ellipse cx="1375" cy="846" rx="26" ry="10" fill="url(#pool)"/>',
].join('')

// The cat's body, head and ears, drawn twice: a pale rim, then the dark cat.
const CAT_BODY = '<ellipse cx="0" cy="-7" rx="7" ry="8"/><circle cx="3" cy="-17" r="5"/><path d="M-0.5 -20l1 -6l3 4zM4.5 -21l3 -5l1 6z"/>'

// The igloo at the far left, its feet at 836: a dome of ice blocks with a
// snow cap, an entrance tunnel with a warm glow inside, and a cat sitting on
// top that flicks its tail now and then.
const IGLOO = [
  '<clipPath id="igl"><circle cx="60" cy="836" r="44"/></clipPath>',
  '<ellipse cx="96" cy="840" rx="34" ry="7" fill="url(#pool)"/>',
  '<circle cx="60" cy="836" r="44" fill="#eef3fb"/>',
  // The side away from the moon in shade, and the joints of the ice blocks.
  '<g clip-path="url(#igl)"><path d="M16 836A44 44 0 0 1 52 793Q34 812 40 836z" fill="#c9d4ea"/>' +
    '<path d="M16 823H104M16 810H104M16 798H104" stroke="#b7c3dc" stroke-width="1.4"/>' +
    '<path d="M36 836v-13M60 836v-13M84 836v-13M26 823v-13M48 823v-13M72 823v-13M94 823v-13M38 810v-12M60 810v-12M82 810v-12M50 798v-10M70 798v-10" stroke="#b7c3dc" stroke-width="1.2"/></g>',
  '<ellipse cx="60" cy="794" rx="17" ry="5" fill="#ffffff"/>',
  // The entrance tunnel, facing us at the front right, lit from inside.
  '<path d="M80 836v-15a14 14 0 0 1 28 0v15z" fill="#e6edf8"/><path d="M80 828h28" stroke="#b7c3dc" stroke-width="1.2"/>',
  '<circle cx="94" cy="828" r="16" fill="url(#warm)" class="flick"/>',
  '<path d="M87 836v-10a7 7 0 0 1 14 0v10z" fill="#5a3a24"/><path d="M89 836v-9a5 5 0 0 1 10 0v9z" fill="#ffb347" opacity="0.55" class="flick"/>',
  '<path d="M78 836q16 -6 32 0" stroke="#ffffff" stroke-width="3" fill="none"/>',
  // The cat, a dark silhouette facing right, with yellow eyes and a pale
  // moonlit rim, so it shows against the dark pines.
  '<g transform="translate(60 792)">' +
    '<path class="tl" d="M-5 -2q-11 1 -11 -9q0 -6 4 -8" stroke="#c9d4ea" stroke-width="5" fill="none" stroke-linecap="round"/>' +
    `<g fill="#c9d4ea" stroke="#c9d4ea" stroke-width="2.4" stroke-linejoin="round">${CAT_BODY}</g>` +
    '<path class="tl" d="M-5 -2q-11 1 -11 -9q0 -6 4 -8" stroke="#1b1b24" stroke-width="2.6" fill="none" stroke-linecap="round"/>' +
    `<g fill="#1b1b24">${CAT_BODY}</g>` +
    '<circle cx="4.8" cy="-17.5" r="0.9" fill="#ffd75e"/><circle cx="7.4" cy="-17.5" r="0.9" fill="#ffd75e"/></g>',
].join('')

// How snowed in the cabin is, 0 to 1: nothing below half a context window,
// walls covered at 90 %. From MOUND_AT on it is one white mound.
export const MOUND_AT = 96
export const snowedIn = (full: number): number => Math.max(0, Math.min(1, (full - 50) / 40))

// Someone digging a way to the cabin door now and then: the shovel swings
// and throws snow aside. At rest they stand by the door with the shovel.
const SHOVELLER =
  '<g transform="translate(1338 836)"><g class="dig">' +
  '<path d="M-3 0l1 -12m6 12l-1 -12" stroke="#22283a" stroke-width="3" stroke-linecap="round"/>' +
  '<path d="M-6 -10q1 -16 6 -18q6 2 7 18z" fill="#3f78c8"/>' +
  '<circle cx="1" cy="-32" r="4.6" fill="#f2d3b6"/><path d="M-4 -33q5 -9 10 0z" fill="#d23f4a"/><circle cx="-3" cy="-36" r="1.8" fill="#f4f6fb"/>' +
  '<g class="shv"><path d="M4 -20l14 14" stroke="#8a5a36" stroke-width="2" stroke-linecap="round"/><path d="M16 -8l6 6l4 -4l-6 -6z" fill="#9aa6bd"/></g>' +
  '<circle class="toss" cx="20" cy="-8" r="3.2" fill="#f4f7ff"/>' +
  '</g></g>'

// Snow piling up against the cabin as the context window fills: a bank
// higher on the left where the wind drives it, windows that glow faintly
// through it once covered, a thicker cap on the roof, a step dug out at the
// door, and in the end a white mound with only the chimney showing.
const cabinDrift = (full: number): string => {
  const s = snowedIn(full)

  if (s <= 0) {
    return ''
  }
  // The roof cap grows thicker with the snow.
  const cap = `<polygon points="${pts([[1284, 742], [1375, 646 - 18 * s], [1466, 742], [1462, 748], [1375, 660], [1288, 748]])}" fill="#f4f7ff"/>`
  // Warm light through the snow over a covered window.
  const glow = (x: number) => `<ellipse cx="${x}" cy="777" rx="20" ry="16" fill="url(#warm)"/>`

  if (full >= MOUND_AT) {
    return (
      '<path d="M1246 836C1246 716 1296 628 1375 622C1454 628 1504 716 1504 836z" fill="#eef3fb"/>' +
      '<path d="M1246 836C1246 716 1296 628 1375 622C1320 650 1290 730 1300 836z" fill="#c9d4ea"/>' +
      glow(1329) + glow(1421) +
      // The chimney still peeks out, with snow on its cap.
      '<rect x="1410" y="626" width="22" height="30" fill="url(#brick)"/><rect x="1406" y="620" width="30" height="9" rx="4" fill="#eef3fb"/>' +
      '<path d="M1356 836V814Q1375 806 1394 814V836z" fill="#c3cee6"/>' +
      SHOVELLER
    )
  }

  // The bank's top at the left and right walls, and at any x between them.
  // Same pace as the terminal house: its wall is 88 high, and the drift
  // there is 6.5 * s half rows of four, less 0.35 per cell to the right.
  const wallAt = (cell: number) => 830 - 88 * Math.max(0, Math.min(1, (s * 6.5 - cell * 0.35) / 4))
  const left = wallAt(1)
  const right = wallAt(7)
  const topAt = (x: number) => left + ((right - left) * (x - 1290)) / 170
  const door = topAt(1375)
  const covered = [1329, 1421].filter(x => topAt(x) < 777)
  // The bank's top edge, a little wavy.
  const bank = `M1250 836Q1262 ${n1(left + 10)} 1290 ${n1(left)}Q1332 ${n1(topAt(1332) - 7)} 1375 ${n1(door)}Q1418 ${n1(topAt(1418) - 7)} 1460 ${n1(right)}`

  return (
    cap +
    `<path d="${bank}Q1490 ${n1(right + 8)} 1500 836z" fill="#eef3fb"/>` +
    `<path d="${bank}" stroke="#ffffff" stroke-width="3" fill="none"/>` +
    covered.map(glow).join('') +
    // The step dug out in front of the door: never more than one.
    (door < 826 ? `<path d="M1356 ${n1(door)}Q1375 ${n1(door + Math.min(16, 830 - door))} 1394 ${n1(door)}z" fill="#c3cee6"/>` : '') +
    SHOVELLER
  )
}

// Where the full moon stands: high over the pond, so its light falls on the ice.
const MOON_X = 1030
const MOON_Y = 170

// The far hills, the village ground and their heights.
const FAR_HILL = hill(505, [[18, 160, 0.4], [10, 70, 2]])
const MID_HILL = hill(575, [[22, 210, 2.2], [8, 90, 0.7]])
const VILLAGE = hill(650, [[10, 260, 1.1], [5, 110, 2.5]])

const STYLE = [
  '@keyframes tw{0%,100%{opacity:1}50%{opacity:0.3}}',
  '.t1{animation:tw 6s ease-in-out infinite}',
  '.t2{animation:tw 8s ease-in-out 1.5s infinite}',
  '.t3{animation:tw 10s ease-in-out 3s infinite}',
  // Snow falls a screen down and one wind step right: far flakes small and
  // slow, near ones big and fast.
  '@keyframes f1{to{transform:translate(40px,900px)}}',
  '@keyframes f2{to{transform:translate(80px,900px)}}',
  '@keyframes f3{to{transform:translate(140px,900px)}}',
  '.s1{animation:f1 150s linear infinite}',
  '.s2{animation:f2 80s linear infinite}',
  '.s3{animation:f3 38s linear infinite}',
  // Now and then a gust pushes the snow sideways, the near flakes furthest,
  // and it settles back.
  '@keyframes g1{0%,64%,100%{transform:translateX(0)}74%{transform:translateX(18px)}86%{transform:translateX(6px)}}',
  '@keyframes g2{0%,64%,100%{transform:translateX(0)}74%{transform:translateX(45px)}86%{transform:translateX(14px)}}',
  '@keyframes g3{0%,64%,100%{transform:translateX(0)}73%{transform:translateX(95px)}86%{transform:translateX(28px)}}',
  '.gs1{animation:g1 27s ease-in-out infinite}',
  '.gs2{animation:g2 27s ease-in-out -0.4s infinite}',
  '.gs3{animation:g3 27s ease-in-out -0.8s infinite}',
  // Smoke sways from its chimney while puffs climb the trail.
  '@keyframes sway{0%,100%{transform:skewX(-5deg)}50%{transform:skewX(6deg)}}',
  '.sw{animation:sway 14s ease-in-out infinite;transform-box:fill-box;transform-origin:0 100%}',
  '@keyframes puff{to{stroke-dashoffset:-108}}',
  '.pf{animation:puff 9s linear infinite}',
  '@keyframes glow{0%,100%{opacity:0.9}50%{opacity:0.55}}',
  '.fire{animation:glow 4s ease-in-out infinite}',
  '.pulse{animation:glow 7s ease-in-out infinite}',
  '.shine{animation:glow 11s ease-in-out infinite}',
  // Santa crosses the sky in the first part of a long loop and is gone the rest.
  '@keyframes fly{0%{transform:translate(-1500px,90px);opacity:1}40%{transform:translate(700px,-30px);opacity:1}40.1%,100%{transform:translate(700px,-30px);opacity:0}}',
  '.santa{animation:fly 150s linear infinite}',
  // The child walks across the ice and back.
  '@keyframes walk{0%,100%{transform:translateX(0) scaleX(1)}46%{transform:translateX(90px) scaleX(1)}50%{transform:translateX(90px) scaleX(-1)}96%{transform:translateX(0) scaleX(-1)}}',
  '.walk{animation:walk 80s ease-in-out infinite;transform-box:fill-box;transform-origin:center}',
  // The dog dashes right to left over the ice and off at the left bank, then
  // is gone a while. At rest it stands on the ice near the child.
  '@keyframes dash{0%{transform:translateX(150px);opacity:0}2%{opacity:1}20%{transform:translateX(-190px);opacity:1}23%,100%{transform:translateX(-230px);opacity:0}}',
  '.dash{animation:dash 36s ease-in-out infinite}',
  // The star singers walk from the village to the cabin, sing beside it,
  // and go. At rest they stand singing at the door.
  '@keyframes carol{0%{transform:translateX(-600px);opacity:0}3%{opacity:1}40%{transform:translateX(0);opacity:1}68%{transform:translateX(0);opacity:1}72%,100%{transform:translateX(0);opacity:0}}',
  // Starts 60 s in, so the first look shows them singing at the door, not fading in over the couple.
  '.carol{animation:carol 140s linear -60s infinite}',
  '@keyframes song{0%,40%{opacity:0}44%,68%{opacity:1}70%,100%{opacity:0}}',
  '.song{animation:song 140s linear -60s infinite}',
  // Each note rises and drifts right with the wind, then fades.
  '@keyframes rise{0%{transform:translate(0,6px);opacity:0}15%{opacity:1}100%{transform:translate(14px,-30px);opacity:0}}',
  '.rise{animation:rise 6s ease-out infinite}',
  // Their blessing is chalked on the door as they leave, and fades late in the round.
  '@keyframes chalk{0%,69%{opacity:0}72%,88%{opacity:0.95}98%,100%{opacity:0}}',
  '.chalk{animation:chalk 140s linear infinite}',
  // Footprints show as the singers pass and fade after; none at rest.
  '.fp{opacity:0;animation:fp 140s linear infinite}',
  '@keyframes fp{0%{opacity:0}0.4%{opacity:0.75}18%{opacity:0.3}32%,100%{opacity:0}}',
  // The skater glides over the ice now and then and fades out before the
  // far shore; at rest stands on the ice.
  '@keyframes skate{0%{transform:translateX(-170px);opacity:0}3%{opacity:1}33%{transform:translateX(95px);opacity:1}37%,100%{transform:translateX(110px);opacity:0}}',
  '.skate{animation:skate 95s ease-in-out -20s infinite}',
  // A shooting star every couple of minutes, gone in a second; none at rest.
  '@keyframes shoot{0%{transform:translateX(0);opacity:0}0.2%{opacity:1}1%{transform:translateX(360px);opacity:0}100%{transform:translateX(360px);opacity:0}}',
  '.m1,.m2{opacity:0}',
  '.m1{animation:shoot 130s ease-in 40s infinite}',
  '.m2{animation:shoot 170s ease-in 105s infinite}',
  // The northern lights glow now and then for a while; faint at rest.
  '@keyframes aur{0%,52%{opacity:0;transform:translateX(0)}64%{opacity:0.75}82%{opacity:0.55;transform:translateX(-40px)}94%,100%{opacity:0;transform:translateX(-60px)}}',
  '.aur{opacity:0.25;animation:aur 240s ease-in-out -120s infinite}',
  // Lantern flames flicker.
  '@keyframes flick{0%,100%{opacity:1}20%{opacity:0.75}35%{opacity:0.95}60%{opacity:0.7}80%{opacity:0.9}}',
  '.flick{animation:flick 2.3s steps(6) infinite}',
  // Snow gathers on roofs and branches, then slides off.
  '@keyframes settle{0%{opacity:0;transform:scale(0.4,0.2)}75%{opacity:1;transform:scale(1,1)}92%{opacity:1}100%{opacity:0}}',
  '.settle{animation:settle 48s ease-in infinite;transform-box:fill-box;transform-origin:50% 100%}',
  // The cat on the igloo flicks its tail now and then.
  '@keyframes tl{0%,88%,100%{transform:rotate(0)}91%{transform:rotate(-28deg)}94%{transform:rotate(14deg)}97%{transform:rotate(-10deg)}}',
  '.tl{animation:tl 9s ease-in-out infinite;transform-box:fill-box;transform-origin:100% 100%}',
  // Now and then someone digs at the snowed-in cabin door: the shovel
  // swings and a lump of snow flies aside.
  '@keyframes dig{0%{opacity:0}2%,30%{opacity:1}33%,100%{opacity:0}}',
  '.dig{animation:dig 48s linear infinite}',
  '@keyframes shv{0%,100%{transform:rotate(0)}50%{transform:rotate(-40deg)}}',
  '.shv{animation:shv 1.6s ease-in-out infinite;transform-box:fill-box;transform-origin:0 0}',
  '@keyframes toss{0%,45%{transform:translate(0,0);opacity:0}50%{opacity:1}100%{transform:translate(-34px,-30px);opacity:0}}',
  '.toss{opacity:0;animation:toss 1.6s ease-out infinite}',
  '@media (prefers-reduced-motion: reduce){*{animation:none!important}.pf{stroke-dasharray:none}}',
].join('')

const DEFS = [
  // The night sky: the terminal band's navy, darker overhead, lighter at the horizon.
  '<linearGradient id="sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#141a30"/><stop offset="0.45" stop-color="#262f4a"/><stop offset="1" stop-color="#3a4568"/></linearGradient>',
  // The shooting star's tail, bright at its head.
  '<linearGradient id="met" x1="1" y1="0" x2="0" y2="0"><stop offset="0" stop-color="#fffbe8"/><stop offset="1" stop-color="#fffbe8" stop-opacity="0"/></linearGradient>',
  // The northern lights: brightest at their lower edge, fading upwards.
  '<linearGradient id="aur" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#4fd1a0" stop-opacity="0"/><stop offset="0.75" stop-color="#4fd1a0" stop-opacity="0.45"/><stop offset="1" stop-color="#7ef0c0" stop-opacity="0"/></linearGradient>',
  '<linearGradient id="aur2" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#8a6fd6" stop-opacity="0"/><stop offset="0.8" stop-color="#5fc9b0" stop-opacity="0.3"/><stop offset="1" stop-color="#5fc9b0" stop-opacity="0"/></linearGradient>',
  '<radialGradient id="halo"><stop offset="0" stop-color="#fff6d8" stop-opacity="0.45"/><stop offset="0.35" stop-color="#dfe6ff" stop-opacity="0.14"/><stop offset="1" stop-color="#dfe6ff" stop-opacity="0"/></radialGradient>',
  '<radialGradient id="corona"><stop offset="0.5" stop-color="#fffbe8" stop-opacity="0.55"/><stop offset="1" stop-color="#fffbe8" stop-opacity="0"/></radialGradient>',
  '<radialGradient id="moon" cx="0.42" cy="0.38" r="0.7"><stop offset="0" stop-color="#fffdf2"/><stop offset="0.7" stop-color="#f4efd8"/><stop offset="1" stop-color="#e2dbbd"/></radialGradient>',
  // Moonlight lying on the snow under the moon.
  '<radialGradient id="moonlit"><stop offset="0" stop-color="#f4f7ff" stop-opacity="0.45"/><stop offset="1" stop-color="#f4f7ff" stop-opacity="0"/></radialGradient>',
  '<radialGradient id="warm"><stop offset="0" stop-color="#ffcf66" stop-opacity="0.55"/><stop offset="1" stop-color="#ffcf66" stop-opacity="0"/></radialGradient>',
  '<radialGradient id="pool"><stop offset="0" stop-color="#ffd98a" stop-opacity="0.6"/><stop offset="1" stop-color="#ffd98a" stop-opacity="0"/></radialGradient>',
  '<linearGradient id="mist" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#3b4a85" stop-opacity="0"/><stop offset="1" stop-color="#5a6aa3" stop-opacity="0.55"/></linearGradient>',
  // Pale glassy ice, a little darker under the bridge, with frost round its edge.
  '<linearGradient id="ice" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#8fb4d6"/><stop offset="0.45" stop-color="#bcdcec"/><stop offset="1" stop-color="#d4ebf5"/></linearGradient>',
  '<radialGradient id="frost"><stop offset="0.86" stop-color="#ffffff" stop-opacity="0"/><stop offset="1" stop-color="#ffffff" stop-opacity="0.75"/></radialGradient>',
  // The moon mirrored in the ice, and the bright band of its light.
  '<radialGradient id="moonice"><stop offset="0" stop-color="#ffffff" stop-opacity="0.95"/><stop offset="0.45" stop-color="#f6fbff" stop-opacity="0.6"/><stop offset="1" stop-color="#ffffff" stop-opacity="0"/></radialGradient>',
  '<linearGradient id="sheen" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#ffffff" stop-opacity="0"/><stop offset="0.5" stop-color="#ffffff" stop-opacity="0.55"/><stop offset="1" stop-color="#ffffff" stop-opacity="0"/></linearGradient>',
  '<linearGradient id="lit" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#0b1030" stop-opacity="0.35"/><stop offset="1" stop-color="#cfd8f0" stop-opacity="0.18"/></linearGradient>',
  '<linearGradient id="smk" x1="0" y1="1" x2="0" y2="0"><stop offset="0" stop-color="#cfd6e2" stop-opacity="0.75"/><stop offset="1" stop-color="#cfd6e2" stop-opacity="0"/></linearGradient>',
  '<linearGradient id="trl" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#fff6d8" stop-opacity="0"/><stop offset="1" stop-color="#fff6d8" stop-opacity="0.45"/></linearGradient>',
  '<radialGradient id="ball" cx="0.6" cy="0.35" r="0.75"><stop offset="0" stop-color="#ffffff"/><stop offset="0.6" stop-color="#e6ecf7"/><stop offset="1" stop-color="#a9b6d6"/></radialGradient>',
  '<linearGradient id="drift" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#aab6d6"/><stop offset="1" stop-color="#7f8db8"/></linearGradient>',
  '<radialGradient id="lamp" cx="0.5" cy="0.6"><stop offset="0" stop-color="#ffe7a3"/><stop offset="1" stop-color="#ffb347"/></radialGradient>',
  '<linearGradient id="trod" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#6f7ca8" stop-opacity="0.35"/><stop offset="1" stop-color="#6f7ca8" stop-opacity="0"/></linearGradient>',
  '<pattern id="brick" width="12" height="8" patternUnits="userSpaceOnUse"><rect width="12" height="8" fill="#9a3f30"/><path d="M0 0.5H12M0 4.5H12M6 1V4M0 5V8M12 5V8" stroke="#6b2a20" stroke-width="1"/></pattern>',
  '<pattern id="stone" width="28" height="14" patternUnits="userSpaceOnUse"><rect width="28" height="14" fill="#5a6488"/><path d="M0 0.5H28M0 7.5H28M8 0V7M22 7V14" stroke="#3d4566" stroke-width="1.2"/></pattern>',
  '<clipPath id="pond"><ellipse cx="1030" cy="706" rx="210" ry="58"/></clipPath>',
  // A small pine, and its long moon shadow on the snow.
  '<polygon id="ps" points="-3,0 3,0 -70,10 -76,7" fill="#2c3a6a" opacity="0.45"/>',
  '<g id="pn"><rect x="-1.5" y="-6" width="3" height="6" fill="#1a1d2b"/>' +
    '<polygon points="0,-46 9,-31 5,-31 12,-19 7,-19 14,-6 -14,-6 -7,-19 -12,-19 -5,-31 -9,-31" fill="#132036"/>' +
    '<path d="M0 -46L9 -31M3 -29L12 -19M4 -17L14 -6M-5 -31h-4M-7 -19h-5" stroke="#c4d0ea" stroke-width="1.6" fill="none" stroke-linecap="round"/></g>',
  // A six-armed snowflake.
  '<path id="fk" d="M-4 0H4M-2 -3.5L2 3.5M-2 3.5L2 -3.5" stroke="#ffffff" stroke-width="0.9" stroke-linecap="round"/>',
].join('')

// The cabin with its blessing and smoke; the snow piling on it goes right after.
const CABIN_PIECE = CABIN + BLESSING + smoke(1421, 652, 360, 7, -2)

// Everything that does not change with the context fill, drawn once: the
// scene behind, and the pieces in front, each with the height its feet stand at.
const SCENE = (() => {
  const random = seeded(7)
  let stars = ''

  for (let i = 0; i < 70; i += 1) {
    const twinkle = ['', ' class="t1"', ' class="t2"', ' class="t3"'][i % 4]

    stars += `<circle cx="${Math.round(random() * 1600)}" cy="${Math.round(random() * 380)}" r="${n1(0.5 + random() * 1.4)}"${twinkle}/>`
  }

  const chalets = [chalet(560, 662, 96, 56, true), chalet(680, 646, 78, 46, false)]
  // Far chalets on the far hill; the one above the bridge sits well behind it.
  const far = [[120, 0.9], [205, 0.7], [380, 1], [1460, 0.8], [1000, 1.2]] as const
  let farHouses = ''
  let farLights = ''

  for (const [x, s] of far) farHouses += farChalet(x, FAR_HILL.y(x) + 4, s)
  for (let i = 0; i < 14; i += 1) farLights += `<circle cx="${n1(1330 + random() * 110)}" cy="${n1(FAR_HILL.y(1380) - 6 + random() * 14)}" r="1.4" fill="#ffd98a"/>`

  // Moon on the ice: short bright strokes that grow fainter towards us.
  let glint = ''

  for (let i = 0; i < 7; i += 1) glint += `<rect x="${MOON_X - 30 + i * 2 - (i % 2) * 8}" y="${700 + i * 7}" width="${60 - i * 5}" height="2.4" rx="1.2" fill="#ffffff" opacity="${n1(0.85 - i * 0.08)}"/>`

  // Fine white cracks, each with a faint shadow line so it shows on the pale ice.
  const cracks = 'M842 716l22 -6l14 8l26 -4M864 710l6 -12M1116 742l18 -10l20 4l16 -9M1134 732l-4 -11M1196 708l14 9l22 -2M930 762l20 -5l12 7M1210 715l6 12'
  const crackLines =
    `<path d="${cracks}" transform="translate(0.8 0.8)" stroke="#6f93b4" stroke-width="0.9" fill="none" opacity="0.5"/>` +
    `<path d="${cracks}" stroke="#ffffff" stroke-width="1" fill="none" opacity="0.9"/>`
  // Skate tracks: thin pale curves, a pair of loops and a long sweep.
  const track = 'M880 738q70 -22 140 -4q60 16 120 -6M884 742q70 -22 138 -4q60 16 118 -6M1060 760q-40 -18 -10 -26q34 -6 26 18q-8 14 -16 8'
  const tracks =
    `<path d="${track}" transform="translate(0.6 0.8)" stroke="#7d9dbd" stroke-width="0.8" fill="none" opacity="0.45"/>` +
    `<path d="${track}" stroke="#ffffff" stroke-width="0.9" fill="none" opacity="0.8"/>`

  const behind = [
    '<rect width="1600" height="900" fill="url(#sky)"/>',
    `<g fill="#ffffff">${stars}</g>`,
    AURORA,
    meteor(260, 80, 16, 'm1'),
    meteor(1500, 40, 165, 'm2'),
    `<circle cx="${MOON_X}" cy="${MOON_Y}" r="520" fill="url(#halo)"/>`,
    `<circle cx="${MOON_X}" cy="${MOON_Y}" r="110" fill="url(#corona)"/>`,
    `<circle cx="${MOON_X}" cy="${MOON_Y}" r="60" fill="url(#moon)"/>`,
    // Its seas and a few craters.
    `<g transform="translate(${MOON_X} ${MOON_Y})" fill="#d9d2b4" opacity="0.7"><path d="M-30 -18q12 -14 28 -6q6 10 -6 16q-16 4 -22 -10z"/><path d="M8 10q14 -6 24 4q2 12 -12 14q-12 -2 -12 -18z"/><circle cx="-14" cy="26" r="7"/><circle cx="24" cy="-24" r="5"/><circle cx="-36" cy="12" r="3.5"/></g>`,
    // Santa rests left of the moon when nothing moves; in flight he crosses it.
    `<g transform="translate(700 230) scale(0.85)"><g class="santa">${santa()}</g></g>`,
    mountains(3, 500, 340, 70, '#26315f', '#34427a', '#7987b6', '#c9d4ee'),
    '<rect y="380" width="1600" height="140" fill="url(#mist)"/>',
    mountains(5, 540, 385, 65, '#1d2752', '#29356a', '#6977a6', '#b3c1e2'),
    '<rect y="440" width="1600" height="110" fill="url(#mist)"/>',
    `<path d="${FAR_HILL.path}" fill="#6a79ab"/>`,
    farHouses,
    farLights,
    pines(31, FAR_HILL.y, 30, 0.55, [[1320, 1450], [975, 1025]]),
    smoke(far[3][0] + 6, FAR_HILL.y(far[3][0]) - 18, 100, 2.5, -9),
    smoke(far[4][0] + 10, FAR_HILL.y(far[4][0]) - 28, 160, 3.5, -6),
    `<path d="${MID_HILL.path}" fill="#8796c4"/>`,
    pines(47, MID_HILL.y, 28, 0.9, [[400, 1300]]),
    `<path d="${VILLAGE.path}" fill="#8f9cc6"/>`,
    // The frozen pond, narrower than the bridge so it reaches both banks, the
    // bridge, and its mirror image on the ice.
    '<ellipse cx="1030" cy="706" rx="218" ry="64" fill="#eef3fb"/>',
    '<ellipse cx="1030" cy="706" rx="210" ry="58" fill="url(#ice)"/>',
    `<g clip-path="url(#pond)"><ellipse cx="${MOON_X}" cy="730" rx="120" ry="34" fill="url(#moonlit)"/><g opacity="0.14" transform="translate(0 1392) scale(1 -1)">${BRIDGE}</g>` +
      `<rect x="${MOON_X - 70}" y="690" width="140" height="80" fill="url(#sheen)"/><ellipse cx="${MOON_X}" cy="714" rx="44" ry="13" fill="url(#moonice)"/>` +
      `${glint.replace(/<rect/g, '<rect class="shine"')}${crackLines}${tracks}` +
      '<ellipse cx="1030" cy="706" rx="210" ry="58" fill="url(#frost)"/></g>',
    // Snow drifted onto the ice at the shore.
    '<g fill="#f4f8fd"><ellipse cx="846" cy="731" rx="24" ry="5"/><ellipse cx="900" cy="752" rx="20" ry="4"/><ellipse cx="1170" cy="750" rx="24" ry="4.5"/><ellipse cx="1222" cy="729" rx="16" ry="5"/></g>',
    BRIDGE,
    ...chalets.map(c => c.drawing),
    // The bridge lamps stand on the parapet.
    lamp(808, 592, 48),
    lamp(1252, 592, 48),
    ...chalets.map((c, i) => smoke(c.smokeAt[0], c.smokeAt[1], 300 - i * 50, 5, -i * 4)),
    // The fence stays put: deep snow buries it.
    fence(380, 590, 790),
  ].join('')

  const inFront: (readonly [number, string])[] = [
    [748, `<g transform="translate(950 744) scale(1.6)"><g class="walk">${childWithSled()}</g></g>`],
    [748, `<g transform="translate(1090 716) scale(1.3)"><g class="skate">${skater()}</g></g>`],
    [748, `<g transform="translate(1050 744)"><g class="dash"><g transform="scale(-1.5 1.5)">${dog()}</g></g></g>`],
    [830, bareTree(1545, 880)],
    [800, TREE],
    [708, lamp(530, 706, 92) + '<g transform="translate(560 708) scale(1.1)">' + couple() + '</g>'],
    [830, SNOWMAN],
    [836, IGLOO],
    [830, CABIN_PIECE],
    // Street lamps along the lane the star singers walk, off the pond's edge.
    [832, lamp(780, 832, 84) + lamp(1238, 832, 84)],
    [834, SINGERS],
  ]

  return { behind, inFront }
})()

// The backdrop, with snow lying deeper the fuller the context window is.
export const nightScene = (full: number): string => {
  // The snow line: 830 with an empty window, rising to 640 with a full one.
  const top = 830 - Math.max(0, Math.min(100, full)) * 1.9
  let ground = `M0 ${n1(top)}`

  for (let x = 0; x < 1600; x += 200) ground += ` Q${x + 100} ${n1(top - 14 + ((x / 200) % 2) * 22)} ${x + 200} ${n1(top)}`
  ground += ' L1600 900 L0 900 Z'

  return [
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1600 900" preserveAspectRatio="xMidYMax slice">',
    `<defs>${DEFS}</defs>`,
    `<style>${STYLE}</style>`,
    SCENE.behind,
    // What stands in front rises with the snow, so deep snow never buries it.
    ...SCENE.inFront
      .flatMap(entry => (entry[1] === CABIN_PIECE ? [entry, [830, cabinDrift(full)] as const] : [entry]))
      .map(([feet, piece]) => (top < feet ? `<g transform="translate(0 ${n1(top - feet)})">${piece}</g>` : piece)),
    // Snow on the ground, over the feet of everything, then snow in the air.
    `<path d="${ground}" fill="url(#drift)"/>`,
    `<path d="M0 ${n1(top + 26)} Q800 ${n1(top + 4)} 1600 ${n1(top + 26)}" stroke="#a9b6d6" stroke-width="3" fill="none" opacity="0.5"/>`,
    `<ellipse cx="${MOON_X}" cy="${n1(top + 34)}" rx="460" ry="42" fill="url(#moonlit)"/>`,
    `<g transform="translate(0 ${n1(top - 830)})">${CABIN_SNOW}${FOOTPRINTS}</g>`,
    flakeLayer('s1', 64, 0.9, 0.45, 40, 11, false),
    flakeLayer('s2', 34, 1.9, 0.65, 80, 23, false),
    flakeLayer('s3', 14, 4, 0.85, 140, 53, true),
    '</svg>',
  ].join('')
}

// The village's desktop backdrop, as every scene gives it.
export const backdrop: Backdrop = input => nightScene(input.fill)

export const alt =
  'A snowy night in the mountains under a full moon: a village of lit chalets with smoking chimneys, a log cabin with warm windows and lanterns along its path, a decorated tree, a small snowman in a scarf, an igloo with a cat on top, three kings singing from house to house and chalking C+M+B on the cabin door, the cabin snowing in as the context window fills while someone digs at its door, a stone bridge over a frozen pond with a skater and a dog on the ice, Santa crossing the sky, a shooting star now and then, faint northern lights over the mountains, snow falling in the wind'
