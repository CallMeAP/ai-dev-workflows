p='/home/alex/.claude/mods/christmas-lights/hooks/night-scene.ts'
s=open(p).read()
def rep(a,b):
    global s
    assert s.count(a)==1,(a,s.count(a)); s=s.replace(a,b)

rep("""// A row of jagged peaks. The moon is on the right, so right faces are lit and
// left faces are in shade; the top of each peak carries snow.""","""// A row of jagged peaks: right faces lit, left faces in shade, and snow on
// the top of each peak.""")

rep("""// Small dark pines with long moon shadows, spread along a hill.
const pines = (seed: number, y: (x: number) => number, count: number, size: number, skip: readonly (readonly [number, number])[]): string => {
  const random = seeded(seed)
  let out = ''

  for (let i = 0; i < count; i += 1) {
    const x = random() * 1600
    const s = size * (0.6 + random() * 0.6)

    if (skip.some(([a, b]) => x > a && x < b)) continue
    out += `<use href="#pn" transform="translate(${n1(x)} ${n1(y(x) + 2 + random() * 14)}) scale(${Math.round(s * 100) / 100})"/>`
  }""","""// Small dark pines with long moon shadows, spread along a hill. The shadow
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
  }""")

rep("""// A wavy smoke trail from a chimney, rising and drifting right with the wind.
const smoke = (x: number, y: number, length: number, width: number, delay: number): string => {
  let d = `M${n1(x)} ${n1(y)}`
  const steps = Math.round(length / 45)

  for (let i = 1; i <= steps; i += 1) {
    const t = i / steps
    const nx = x + t * t * length * 0.45 + (i % 2 === 0 ? -1 : 1) * (6 + t * 10)

    d += ` Q${n1(nx + (i % 2 === 0 ? 14 : -14))} ${n1(y - (i - 0.5) * 45)} ${n1(nx)} ${n1(y - i * 45)}`
  }

  return (
    `<g class="sw" style="animation-delay:${delay}s" fill="none" stroke="url(#smk)" stroke-linecap="round">` +
    `<path d="${d}" stroke-width="${width * 2.4}" opacity="0.35"/>` +
    `<path d="${d}" stroke-width="${width}" class="pf" stroke-dasharray="34 20" style="animation-delay:${delay}s"/></g>`
  )
}""","""// A soft wavy smoke trail from a chimney, rising and drifting right with the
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
}""")

rep("""// A small dog, facing right, tail up.""","""// A child sitting on a sled, riding down to the right.
const sledRider = (): string =>
  '<path d="M-16 0h28q6 0 7 -5" stroke="#c9d3e6" stroke-width="1.6" fill="none" stroke-linecap="round"/>' +
  '<path d="M-14 -5h24v4h-24z" fill="#9a5b32"/>' +
  '<path d="M-6 -6q0 -12 6 -14q7 2 6 14z" fill="#3f78c8"/>' +
  '<path d="M4 -8l8 2" stroke="#22283a" stroke-width="3" stroke-linecap="round"/>' +
  '<path d="M2 -16l8 4" stroke="#3f78c8" stroke-width="3" stroke-linecap="round"/>' +
  '<rect x="-6" y="-19" width="12" height="3" rx="1.5" fill="#e8b33a"/>' +
  '<circle cx="0" cy="-24" r="4.4" fill="#f2d3b6"/><path d="M-5 -25q5 -9 10 0z" fill="#d23f4a"/><circle cx="-5" cy="-28" r="2" fill="#f4f6fb"/>'

// A small dog, facing right, tail up.""")

rep("""  '<rect x="1420" y="600" width="26" height="125" fill="#8c3b2e"/><rect x="1414" y="592" width="38" height="12" rx="4" fill="#eef3fb"/>',""",
    """  '<rect x="1392" y="600" width="22" height="125" fill="#8c3b2e"/><rect x="1387" y="592" width="32" height="12" rx="4" fill="#eef3fb"/>',""")
rep("""  '<rect x="1255" y="712" width="40" height="40" fill="#ff9a3c" class="fire"/><path d="M1275 712 V752 M1255 732 H1295" stroke="#6b3e24" stroke-width="4"/>',
  '<rect x="1395" y="712" width="40" height="40" fill="#ffcf66"/><path d="M1415 712 V752 M1395 732 H1435" stroke="#6b3e24" stroke-width="4"/>',""",
"""  '<rect x="1280" y="712" width="40" height="40" fill="#ff9a3c" class="fire"/><path d="M1300 712 V752 M1280 732 H1320" stroke="#6b3e24" stroke-width="4"/>',
  '<rect x="1370" y="712" width="40" height="40" fill="#ffcf66"/><path d="M1390 712 V752 M1370 732 H1410" stroke="#6b3e24" stroke-width="4"/>',""")

rep("""const SNOWMAN = [""","""const SNOWMAN = [
  '<g transform="translate(470 836) scale(0.6) translate(-470 -836)">',""")
rep("""  '<path d="M446 744l-30 -18m10 6l-4 -10M494 744l28 -20m-8 6l6 -9" stroke="#5a3d2a" stroke-width="3" stroke-linecap="round" fill="none"/>',
].join('')""","""  '<path d="M446 744l-30 -18m10 6l-4 -10M494 744l28 -20m-8 6l6 -9" stroke="#5a3d2a" stroke-width="3" stroke-linecap="round" fill="none"/>',
  '</g>',
].join('')""")

rep("""// The decorated tree, with its star, garland lights and presents.
const TREE = [""","""// The decorated tree, with its star, garland lights and presents. Raised a
// little so the trunk and presents stand above the snow.
const TREE = [
  '<g transform="translate(0 -40)">',""")
rep("""  '<rect x="318" y="806" width="36" height="28" fill="#3f78c8"/><rect x="332" y="806" width="7" height="28" fill="#eef3fb"/>',
].join('')""","""  '<rect x="318" y="806" width="36" height="28" fill="#3f78c8"/><rect x="332" y="806" width="7" height="28" fill="#eef3fb"/>',
  '</g>',
].join('')""")

rep("""  '.walk{animation:walk 80s ease-in-out infinite;transform-box:fill-box;transform-origin:center}',
  '@media (prefers-reduced-motion: reduce){*{animation:none!important}}',""","""  '.walk{animation:walk 80s ease-in-out infinite;transform-box:fill-box;transform-origin:center}',
  // A child rests on top of the slope, sleds down it, waits at the bottom,
  // then is back on top again while out of sight.
  `@keyframes ride{0%,20%{transform:translate(0,0);opacity:1}46%,60%{transform:translate(${SLOPE[0]}px,${SLOPE[1]}px);opacity:1}64%{transform:translate(${SLOPE[0]}px,${SLOPE[1]}px);opacity:0}66%{transform:translate(0,0);opacity:0}72%,100%{transform:translate(0,0);opacity:1}}`,
  '.ride{animation:ride 30s ease-in infinite}',
  '@media (prefers-reduced-motion: reduce){*{animation:none!important}.pf{stroke-dasharray:none}}',""")

rep("""<stop offset="0" stop-color="#eaf0fa"/><stop offset="1" stop-color="#c3cee6"/>""","""<stop offset="0" stop-color="#aab6d6"/><stop offset="1" stop-color="#7f8db8"/>""")
rep("""  '<clipPath id="pond"><ellipse cx="1030" cy="706" rx="300" ry="58"/></clipPath>',""","""  '<clipPath id="pond"><ellipse cx="1030" cy="706" rx="210" ry="58"/></clipPath>',""")
rep("""  // A small pine with its long moon shadow on the snow.
  '<g id="pn"><polygon points="-3,0 3,0 -70,10 -76,7" fill="#2c3a6a" opacity="0.45"/><rect""","""  // A small pine, and its long moon shadow on the snow.
  '<polygon id="ps" points="-3,0 3,0 -70,10 -76,7" fill="#2c3a6a" opacity="0.45"/>',
  '<g id="pn"><rect""")

rep("""// The far hills, the village ground and their heights.""","""// Where the moon stands. Low enough to stay in view on wide windows.
const MOON_X = 1150
const MOON_Y = 230

// The far hills, the village ground and their heights.""")
rep("""const VILLAGE = hill(650, [[10, 260, 1.1], [5, 110, 2.5]])
""","""const VILLAGE = hill(650, [[10, 260, 1.1], [5, 110, 2.5]])

// The sledding slope on the mid hill: from its top, how far right and down.
const SLED_FROM = 420
const SLED_TO = 600
const SLOPE: Point = [SLED_TO - SLED_FROM, Math.round(MID_HILL.y(SLED_TO) - MID_HILL.y(SLED_FROM))]
""")

rep("""  const back = chalet(985, MID_HILL.y(1015) + 10, 60, 34, false)
  const far = [[120, 0.9], [205, 0.7], [300, 1], [1460, 0.8]] as const""","""  const back = chalet(1130, MID_HILL.y(1160) - 10, 60, 34, false)
  const far = [[120, 0.9], [205, 0.7], [380, 1], [1460, 0.8]] as const""")

rep("""    '<circle cx="1150" cy="140" r="420" fill="url(#halo)"/>',
    '<circle cx="1150" cy="140" r="44" fill="#f4efd8"/>',
    '<circle cx="1136" cy="130" r="8" fill="#e3dcc0"/><circle cx="1162" cy="156" r="6" fill="#e3dcc0"/><circle cx="1166" cy="124" r="4" fill="#e3dcc0"/>',
    // Santa rests in front of the moon when nothing moves.
    `<g transform="translate(1080 150) scale(0.85)"><g class="santa">${santa()}</g></g>`,
    mountains(3, 500, 230, 90, '#26315f', '#34427a', '#7987b6', '#c9d4ee'),""","""    `<circle cx="${MOON_X}" cy="${MOON_Y}" r="420" fill="url(#halo)"/>`,
    `<circle cx="${MOON_X}" cy="${MOON_Y}" r="44" fill="#f4efd8"/>`,
    `<g transform="translate(0 ${MOON_Y - 140})"><circle cx="1136" cy="130" r="8" fill="#e3dcc0"/><circle cx="1162" cy="156" r="6" fill="#e3dcc0"/><circle cx="1166" cy="124" r="4" fill="#e3dcc0"/></g>`,
    // Santa rests in front of the moon when nothing moves.
    `<g transform="translate(1080 ${MOON_Y + 10}) scale(0.85)"><g class="santa">${santa()}</g></g>`,
    mountains(3, 500, 280, 90, '#26315f', '#34427a', '#7987b6', '#c9d4ee'),""")

rep("""    pines(47, MID_HILL.y, 34, 0.9, [[520, 1300]]),""","""    pines(47, MID_HILL.y, 34, 0.9, [[SLED_FROM - 30, 1300]]),
    `<g transform="translate(${SLED_FROM} ${n1(MID_HILL.y(SLED_FROM) + 2)}) scale(1.1)"><g class="ride">${sledRider()}</g></g>`,""")
rep("""    `<path d="${VILLAGE.path}" fill="#b2bfe0"/>`,
    // The frozen pond, the bridge and its mirror image on the ice.
    '<ellipse cx="1030" cy="706" rx="306" ry="62" fill="#dbe4f4"/>',
    '<ellipse cx="1030" cy="706" rx="300" ry="58" fill="url(#ice)"/>',""","""    `<path d="${VILLAGE.path}" fill="#8f9cc6"/>`,
    // The frozen pond, narrower than the bridge so it reaches both banks, the
    // bridge, and its mirror image on the ice.
    '<ellipse cx="1030" cy="706" rx="216" ry="62" fill="#c3cde4"/>',
    '<ellipse cx="1030" cy="706" rx="210" ry="58" fill="url(#ice)"/>',""")
rep("""glint += `<rect x="${1150 - 30""","""glint += `<rect x="${MOON_X - 30""")
open(p,'w').write(s)
print("ok")
