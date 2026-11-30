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
    const at = `translate(${n1(x)} ${n1(y(x) + 2 + random() * 14)})`

    out += `<use href="#ps" transform="${at} scale(${x > MOON_X ? -s : s} ${s})"/><use href="#pn" transform="${at} scale(${s})"/>`
  }

  return out
}

// A soft wavy smoke trail from a chimney, rising and drifting right with the
// wind. Narrow and strong near the chimney, wider and fainter higher up.
const smoke = (x: number, y: number, length: number, width: number, delay: number): string => {
  const points: string[] = []

  for (let dy = 0; dy <= length; dy += 10) {
    const t = dy / length

    points.push(`${n1(x + t * t * length * 0.45 + (3 + t * 12) * Math.sin(dy / 34))},${n1(y - dy)}`)
  }

  const path = (from: number) => `M${points.slice(from).join('L')}`
  const upper = Math.floor(points.length * 0.4)

  return (
    `<g class="sw" style="animation-delay:${delay}s" fill="none" stroke-linecap="round" stroke-linejoin="round">` +
    `<path d="${path(upper)}" stroke="#cfd6e2" stroke-width="${n1(width * 4)}" opacity="0.08"/>` +
    `<path d="${path(0)}" stroke="url(#smk)" stroke-width="${n1(width * 2.2)}" opacity="0.3"/>` +
    `<path d="${path(0)}" stroke="url(#smk)" stroke-width="${width}" class="pf" stroke-dasharray="34 20" style="animation-delay:${delay}s"/></g>`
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

// A child sitting on a sled, riding down to the right.
const sledRider = (): string =>
  '<path d="M-16 0h28q6 0 7 -5" stroke="#c9d3e6" stroke-width="1.6" fill="none" stroke-linecap="round"/>' +
  '<path d="M-14 -5h24v4h-24z" fill="#9a5b32"/>' +
  '<path d="M-6 -6q0 -12 6 -14q7 2 6 14z" fill="#3f78c8"/>' +
  '<path d="M4 -8l8 2" stroke="#22283a" stroke-width="3" stroke-linecap="round"/>' +
  '<path d="M2 -16l8 4" stroke="#3f78c8" stroke-width="3" stroke-linecap="round"/>' +
  '<rect x="-6" y="-19" width="12" height="3" rx="1.5" fill="#e8b33a"/>' +
  '<circle cx="0" cy="-24" r="4.4" fill="#f2d3b6"/><path d="M-5 -25q5 -9 10 0z" fill="#d23f4a"/><circle cx="-5" cy="-28" r="2" fill="#f4f6fb"/>'

// A small dog, facing right, tail up.
const dog = (): string =>
  '<path d="M-10 -8q10 -4 18 0l3 -4l4 1l1 4l-4 3q-2 3 -4 4h-16z" fill="#5b3a26"/>' +
  '<path d="M-8 -4v4m4 -4v4m8 -4v4m4 -4v4" stroke="#3e2718" stroke-width="2" stroke-linecap="round"/>' +
  '<path d="M-10 -7q-5 -3 -4 -8" stroke="#5b3a26" stroke-width="2" fill="none" stroke-linecap="round"/>'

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

// The decorated tree, with its star, garland lights and presents. Raised a
// little so the trunk and presents stand above the snow.
const TREE = [
  '<g transform="translate(0 -40)">',
  '<rect x="243" y="790" width="24" height="46" fill="#5a3a22"/>',
  '<polygon points="255,470 345,610 165,610" fill="#1f6b45"/>',
  '<polygon points="255,540 375,700 135,700" fill="#1f6b45"/>',
  '<polygon points="255,620 405,800 105,800" fill="#1f6b45"/>',
  '<polygon points="255,470 345,610 255,610" fill="#185a3a"/><polygon points="255,540 375,700 255,700" fill="#185a3a"/><polygon points="255,620 405,800 255,800" fill="#185a3a"/>',
  '<path d="M170 606 Q255 620 340 606 M140 696 Q255 712 370 696 M110 796 Q255 812 400 796" stroke="#eef3fb" stroke-width="7" stroke-linecap="round" fill="none"/>',
  '<path d="M205 560 Q260 590 315 570 M175 650 Q250 690 345 655 M150 740 Q260 785 380 745" stroke="#e8b33a" stroke-width="3" fill="none"/>',
  lights([[205, 560], [240, 576], [278, 580], [315, 570], [175, 650], [215, 670], [255, 680], [300, 674], [345, 655], [150, 740], [195, 762], [240, 775], [290, 776], [335, 766], [380, 745]]),
  '<circle cx="230" cy="630" r="9" fill="#d23f4a"/><circle cx="290" cy="720" r="9" fill="#5aa9e6"/><circle cx="200" cy="715" r="9" fill="#e8b33a"/><circle cx="310" cy="625" r="8" fill="#b07ad6"/><circle cx="160" cy="785" r="9" fill="#d23f4a"/><circle cx="350" cy="790" r="9" fill="#e8b33a"/>',
  '<circle cx="255" cy="455" r="42" fill="url(#warm)" class="pulse"/>',
  '<polygon points="255,430 262,449 282,449 266,461 272,480 255,468 238,480 244,461 228,449 248,449" fill="#ffd75e"/>',
  '<rect x="150" y="800" width="42" height="34" fill="#c8323c"/><rect x="167" y="800" width="8" height="34" fill="#ffd166"/><rect x="150" y="813" width="42" height="7" fill="#ffd166"/>',
  '<rect x="318" y="806" width="36" height="28" fill="#3f78c8"/><rect x="332" y="806" width="7" height="28" fill="#eef3fb"/>',
  '</g>',
].join('')

// The snowman, with his hat, scarf and carrot.
const SNOWMAN = [
  '<g transform="translate(470 836) scale(0.6) translate(-470 -836)">',
  '<circle cx="470" cy="800" r="36" fill="#f2f6fc"/><circle cx="470" cy="746" r="26" fill="#f2f6fc"/><circle cx="470" cy="706" r="19" fill="#f2f6fc"/>',
  '<path d="M476 820a36 36 0 0 1 -20 -50a36 36 0 0 0 50 46z" fill="#c9d4ea" opacity="0.6"/>',
  '<rect x="452" y="672" width="36" height="8" fill="#1b1b24"/><rect x="458" y="650" width="24" height="24" fill="#1b1b24"/>',
  '<circle cx="463" cy="702" r="2.5" fill="#1b1b24"/><circle cx="477" cy="702" r="2.5" fill="#1b1b24"/><polygon points="470,708 492,712 470,714" fill="#f08a2c"/>',
  '<rect x="448" y="722" width="44" height="9" rx="4" fill="#c8323c"/><rect x="478" y="726" width="9" height="22" rx="3" fill="#c8323c"/>',
  '<circle cx="470" cy="742" r="3" fill="#1b1b24"/><circle cx="470" cy="756" r="3" fill="#1b1b24"/>',
  '<path d="M446 744l-30 -18m10 6l-4 -10M494 744l28 -20m-8 6l6 -9" stroke="#5a3d2a" stroke-width="3" stroke-linecap="round" fill="none"/>',
  '</g>',
].join('')

// The cabin: lit windows, a fire glowing in one, lights along the roof, a wreath.
const CABIN = [
  '<circle cx="1345" cy="720" r="150" fill="url(#warm)" opacity="0.6"/>',
  '<rect x="1392" y="600" width="22" height="125" fill="#8c3b2e"/><rect x="1387" y="592" width="32" height="12" rx="4" fill="#eef3fb"/>',
  '<polygon points="1345,560 1470,835 1220,835" fill="#6b3e24"/>',
  '<rect x="1325" y="625" width="40" height="46" fill="#ffcf66"/><path d="M1345 625 V671 M1325 648 H1365" stroke="#6b3e24" stroke-width="4"/>',
  '<rect x="1280" y="712" width="40" height="40" fill="#ff9a3c" class="fire"/><path d="M1300 712 V752 M1280 732 H1320" stroke="#6b3e24" stroke-width="4"/>',
  '<rect x="1370" y="712" width="40" height="40" fill="#ffcf66"/><path d="M1390 712 V752 M1370 732 H1410" stroke="#6b3e24" stroke-width="4"/>',
  '<rect x="1325" y="760" width="40" height="76" rx="4" fill="#3b2414"/><circle cx="1345" cy="784" r="11" stroke="#2f8a55" stroke-width="5" fill="none"/><circle cx="1345" cy="795" r="3.5" fill="#d23f4a"/>',
  '<polyline points="1200,848 1345,528 1490,848" stroke="#eef3fb" stroke-width="26" stroke-linejoin="round" fill="none"/>',
  lights([[1228, 790], [1250, 742], [1272, 694], [1294, 646], [1316, 598], [1345, 548], [1374, 598], [1396, 646], [1418, 694], [1440, 742], [1462, 790]]),
].join('')

// Where the moon stands. Low enough to stay in view on wide windows.
const MOON_X = 1150
const MOON_Y = 230

// The far hills, the village ground and their heights.
const FAR_HILL = hill(505, [[18, 160, 0.4], [10, 70, 2]])
const MID_HILL = hill(575, [[22, 210, 2.2], [8, 90, 0.7]])
const VILLAGE = hill(650, [[10, 260, 1.1], [5, 110, 2.5]])

// The sledding slope on the mid hill: from its top, how far right and down.
const SLED_FROM = 430
const SLED_TO = 545
const SLOPE: Point = [SLED_TO - SLED_FROM, Math.round(MID_HILL.y(SLED_TO) - MID_HILL.y(SLED_FROM))]

const STYLE = [
  '@keyframes tw{0%,100%{opacity:1}50%{opacity:0.3}}',
  '.t1{animation:tw 6s ease-in-out infinite}',
  '.t2{animation:tw 8s ease-in-out 1.5s infinite}',
  '.t3{animation:tw 10s ease-in-out 3s infinite}',
  // Snow falls a screen down and one wind step right; nearer layers fall faster.
  '@keyframes f1{to{transform:translate(40px,900px)}}',
  '@keyframes f2{to{transform:translate(70px,900px)}}',
  '@keyframes f3{to{transform:translate(100px,900px)}}',
  '@keyframes f4{to{transform:translate(140px,900px)}}',
  '.s1{animation:f1 140s linear infinite}',
  '.s2{animation:f2 95s linear infinite}',
  '.s3{animation:f3 65s linear infinite}',
  '.s4{animation:f4 42s linear infinite}',
  '@keyframes gust{0%,100%{transform:translateX(-10px)}50%{transform:translateX(10px)}}',
  '.gs2{animation:gust 13s ease-in-out infinite}',
  '.gs3{animation:gust 9s ease-in-out -3s infinite}',
  '.gs4{animation:gust 7s ease-in-out -5s infinite}',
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
  '@keyframes fly{0%{transform:translate(-1500px,90px);opacity:1}40%{transform:translate(700px,-60px);opacity:1}40.1%,100%{transform:translate(700px,-60px);opacity:0}}',
  '.santa{animation:fly 150s linear infinite}',
  // The child and the dog walk across the ice and back.
  '@keyframes walk{0%,100%{transform:translateX(0) scaleX(1)}46%{transform:translateX(90px) scaleX(1)}50%{transform:translateX(90px) scaleX(-1)}96%{transform:translateX(0) scaleX(-1)}}',
  '.walk{animation:walk 80s ease-in-out infinite;transform-box:fill-box;transform-origin:center}',
  // A child rests on top of the slope, sleds down it, waits at the bottom,
  // then is back on top again while out of sight.
  `@keyframes ride{0%,20%{transform:translate(0,0);opacity:1}46%,60%{transform:translate(${SLOPE[0]}px,${SLOPE[1]}px);opacity:1}64%{transform:translate(${SLOPE[0]}px,${SLOPE[1]}px);opacity:0}66%{transform:translate(0,0);opacity:0}72%,100%{transform:translate(0,0);opacity:1}}`,
  '.ride{animation:ride 30s ease-in infinite}',
  '@media (prefers-reduced-motion: reduce){*{animation:none!important}.pf{stroke-dasharray:none}}',
].join('')

const DEFS = [
  '<linearGradient id="sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#060a1c"/><stop offset="0.5" stop-color="#131b3f"/><stop offset="1" stop-color="#2a3570"/></linearGradient>',
  '<radialGradient id="halo"><stop offset="0" stop-color="#fff6d8" stop-opacity="0.42"/><stop offset="0.4" stop-color="#dfe6ff" stop-opacity="0.12"/><stop offset="1" stop-color="#dfe6ff" stop-opacity="0"/></radialGradient>',
  '<radialGradient id="warm"><stop offset="0" stop-color="#ffcf66" stop-opacity="0.55"/><stop offset="1" stop-color="#ffcf66" stop-opacity="0"/></radialGradient>',
  '<radialGradient id="pool"><stop offset="0" stop-color="#ffd98a" stop-opacity="0.6"/><stop offset="1" stop-color="#ffd98a" stop-opacity="0"/></radialGradient>',
  '<linearGradient id="mist" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#3b4a85" stop-opacity="0"/><stop offset="1" stop-color="#5a6aa3" stop-opacity="0.55"/></linearGradient>',
  '<linearGradient id="ice" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#3f5089"/><stop offset="1" stop-color="#8b9fd0"/></linearGradient>',
  '<linearGradient id="lit" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#0b1030" stop-opacity="0.35"/><stop offset="1" stop-color="#cfd8f0" stop-opacity="0.18"/></linearGradient>',
  '<linearGradient id="smk" x1="0" y1="1" x2="0" y2="0"><stop offset="0" stop-color="#cfd6e2" stop-opacity="0.75"/><stop offset="1" stop-color="#cfd6e2" stop-opacity="0"/></linearGradient>',
  '<linearGradient id="trl" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#fff6d8" stop-opacity="0"/><stop offset="1" stop-color="#fff6d8" stop-opacity="0.45"/></linearGradient>',
  '<linearGradient id="drift" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#aab6d6"/><stop offset="1" stop-color="#7f8db8"/></linearGradient>',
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

// Everything that does not change with the context fill, drawn once: the
// scene behind, and the pieces in front, each with the height its feet stand at.
const SCENE = (() => {
  const random = seeded(7)
  let stars = ''

  for (let i = 0; i < 84; i += 1) {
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

  for (let i = 0; i < 7; i += 1) glint += `<rect x="${MOON_X - 30 + i * 2 - (i % 2) * 8}" y="${700 + i * 7}" width="${60 - i * 5}" height="2.4" rx="1.2" fill="#f4efd8" opacity="${n1(0.7 - i * 0.08)}"/>`

  const behind = [
    '<rect width="1600" height="900" fill="url(#sky)"/>',
    `<g fill="#ffffff">${stars}</g>`,
    `<circle cx="${MOON_X}" cy="${MOON_Y}" r="420" fill="url(#halo)"/>`,
    `<circle cx="${MOON_X}" cy="${MOON_Y}" r="44" fill="#f4efd8"/>`,
    `<g transform="translate(0 ${MOON_Y - 140})"><circle cx="1136" cy="130" r="8" fill="#e3dcc0"/><circle cx="1162" cy="156" r="6" fill="#e3dcc0"/><circle cx="1166" cy="124" r="4" fill="#e3dcc0"/></g>`,
    // Santa rests in front of the moon when nothing moves.
    `<g transform="translate(1080 ${MOON_Y + 10}) scale(0.85)"><g class="santa">${santa()}</g></g>`,
    mountains(3, 500, 280, 90, '#26315f', '#34427a', '#7987b6', '#c9d4ee'),
    '<rect y="380" width="1600" height="140" fill="url(#mist)"/>',
    mountains(5, 540, 330, 80, '#1d2752', '#29356a', '#6977a6', '#b3c1e2'),
    '<rect y="440" width="1600" height="110" fill="url(#mist)"/>',
    `<path d="${FAR_HILL.path}" fill="#6a79ab"/>`,
    farHouses,
    farLights,
    pines(31, FAR_HILL.y, 40, 0.55, [[1320, 1450], [975, 1025]]),
    smoke(far[2][0] + 8, FAR_HILL.y(far[2][0]) - 23, 120, 3, -4),
    smoke(far[3][0] + 6, FAR_HILL.y(far[3][0]) - 18, 100, 2.5, -9),
    smoke(far[4][0] + 10, FAR_HILL.y(far[4][0]) - 28, 160, 3.5, -6),
    `<path d="${MID_HILL.path}" fill="#8796c4"/>`,
    pines(47, MID_HILL.y, 34, 0.9, [[SLED_FROM - 30, 1300]]),
    `<g transform="translate(${SLED_FROM} ${n1(MID_HILL.y(SLED_FROM) + 2)})"><g class="ride"><g transform="scale(1.1)">${sledRider()}</g></g></g>`,
    `<path d="${VILLAGE.path}" fill="#8f9cc6"/>`,
    // The frozen pond, narrower than the bridge so it reaches both banks, the
    // bridge, and its mirror image on the ice.
    '<ellipse cx="1030" cy="706" rx="216" ry="62" fill="#c3cde4"/>',
    '<ellipse cx="1030" cy="706" rx="210" ry="58" fill="url(#ice)"/>',
    `<g clip-path="url(#pond)"><g opacity="0.14" transform="translate(0 1392) scale(1 -1)">${BRIDGE}</g>${glint.replace(/<rect/g, '<rect class="shine"')}` +
      '<path d="M800 730q60 -10 120 4M960 748q80 8 150 -6M1180 724q40 6 90 -2" stroke="#c9d6ef" stroke-width="1.2" fill="none" opacity="0.45"/></g>',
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
    [748, '<g transform="translate(1018 742) scale(1.6)"><g class="walk" style="animation-delay:-0.6s">' + dog() + '</g></g>'],
    [830, bareTree(1545, 880)],
    [800, TREE],
    [708, lamp(530, 706, 92) + '<g transform="translate(560 708) scale(1.1)">' + couple() + '</g>'],
    [830, SNOWMAN],
    [830, `<g transform="translate(269 167) scale(0.8)">${CABIN}</g>` + smoke(1391, 640, 360, 7, -2)],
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
    ...SCENE.inFront.map(([feet, piece]) => (top < feet ? `<g transform="translate(0 ${n1(top - feet)})">${piece}</g>` : piece)),
    // Snow on the ground, over the feet of everything, then snow in the air.
    `<path d="${ground}" fill="url(#drift)"/>`,
    `<path d="M0 ${n1(top + 26)} Q800 ${n1(top + 4)} 1600 ${n1(top + 26)}" stroke="#a9b6d6" stroke-width="3" fill="none" opacity="0.5"/>`,
    flakeLayer('s1', 60, 0.9, 0.45, 40, 11, false),
    flakeLayer('s2', 38, 1.6, 0.6, 70, 23, false),
    flakeLayer('s3', 26, 2.6, 0.75, 100, 37, true),
    flakeLayer('s4', 10, 4.2, 0.85, 140, 53, true),
    '</svg>',
  ].join('')
}
