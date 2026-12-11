// Where things sit in some scenes' desktop pictures (1600 x 900) and band
// rows, for the sky and weather layers drawn on top: moons, window views,
// the spot for the weather card and for the holiday pennant.

// A moon a scene draws: centre, radius, the radius of its glow (0: none) and
// the night sky around it, used for the dark part of the phase and to dim the
// glow of a thin moon. `paint`: the scene draws a fixed crescent, so the full
// disc is painted over it in this colour first. `marker`: text the scene's SVG
// holds only while it shows the moon (scenes without a moon by day).
export type MoonSpot = { x: number; y: number; r: number; glow: number; sky: string; paint?: string; marker?: string }

// witch-moon is left out on purpose: its huge full moon is the picture's
// subject, so it stays full whatever the real phase.
export const MOONS: Record<string, MoonSpot> = {
  // Round moons, drawn full.
  village: { x: 1030, y: 170, r: 60, glow: 110, sky: '#1c2440' },
  'haunted-house': { x: 330, y: 200, r: 84, glow: 210, sky: '#11162a' },
  'sleigh-ride': { x: 1440, y: 130, r: 44, glow: 110, sky: '#111b2d' },
  'trick-or-treat': { x: 1380, y: 160, r: 72, glow: 150, sky: '#141a30' },
  skiing: { x: 1340, y: 130, r: 40, glow: 120, sky: '#12182d' },
  osterfeuer: { x: 230, y: 140, r: 42, glow: 130, sky: '#10152a' },
  'ice-skating': { x: 1000, y: 150, r: 42, glow: 120, sky: '#11162b' },
  'fasching-krapfen': { x: 1330, y: 170, r: 34, glow: 90, sky: '#13192f' },
  'pumpkin-patch': { x: 1220, y: 230, r: 96, glow: 230, sky: '#161d32' },
  'windy-leaves': { x: 1240, y: 235, r: 34, glow: 0, sky: '#1a2139', marker: '<circle cx="1240" cy="235" r="34"' },
  // At night only; the moon fades with the rain like the sun by day.
  'april-showers': { x: 200, y: 170, r: 34, glow: 260, sky: '#141a2f', marker: '<circle class="sunny" cx="200" cy="170" r="34"' },
  // In a window of the indoor scenes.
  'birthday-cake': { x: 150, y: 210, r: 30, glow: 60, sky: '#1f263f', marker: '<circle cx="150" cy="210" r="30"' },
  'birthday-party': { x: 290, y: 205, r: 22, glow: 0, sky: '#1f263e', marker: '<circle cx="290" cy="205" r="22"' },
  'birthday-presents': { x: 1440, y: 220, r: 30, glow: 60, sky: '#13192f', marker: '<circle cx="1440" cy="220" r="30"' },
  // At night only (by day the sun there is bigger).
  'golden-forest': { x: 1240, y: 160, r: 30, glow: 90, sky: '#141a30', marker: '<circle cx="1240" cy="160" r="30"' },
  // Fixed crescents: painted full, then shaded.
  sledding: { x: 1420, y: 140, r: 46, glow: 0, sky: '#12172c', paint: '#fff4c2', marker: 'url(#moon)' },
  'cozy-hut': { x: 230, y: 150, r: 44, glow: 0, sky: '#272a38', paint: '#fff4c2', marker: 'url(#moon)' },
  'lake-swim': { x: 1280, y: 120, r: 34, glow: 120, sky: '#161d34', paint: '#f4f0d8', marker: 'url(#mo)' },
  maibaum: { x: 190, y: 150, r: 46, glow: 0, sky: '#12182d', paint: '#fff4c2', marker: 'url(#moon)' },
  heuriger: { x: 1444, y: 250, r: 34, glow: 0, sky: '#232b44', paint: '#fff4c2', marker: 'M1440 216a34' },
  martini: { x: 1410, y: 140, r: 52, glow: 0, sky: '#1e253d', paint: '#fff4c2', marker: 'url(#moon)' },
  almabtrieb: { x: 300, y: 160, r: 42, glow: 0, sky: '#11162b', paint: '#fff4c2', marker: 'url(#moon)' },
  weinlese: { x: 1260, y: 190, r: 46, glow: 200, sky: '#11162a', paint: '#f3ead2', marker: 'url(#crescent)' },
  'easter-egg-hunt': { x: 1380, y: 140, r: 44, glow: 0, sky: '#151b32', paint: '#f4ecd0', marker: 'url(#cres)' },
  palmbuschen: { x: 190, y: 150, r: 46, glow: 0, sky: '#12182d', paint: '#fff4c2', marker: 'url(#moon)' },
  'windy-spring': { x: 1420, y: 140, r: 46, glow: 0, sky: '#12172c', paint: '#fff4c2', marker: 'url(#moon)' },
  'crocus-park': { x: 1440, y: 120, r: 26, glow: 60, sky: '#161d34', paint: '#fff4c2', marker: 'url(#cut)' },
  'alpine-hike': { x: 1383, y: 131, r: 34, glow: 110, sky: '#171d35', paint: '#f4f0d8', marker: 'M1392 98A34' },
}

// The moon spot of a scene, if its picture shows the moon now.
export const moonIn = (id: string, svg: string): MoonSpot | undefined => {
  const spot = MOONS[id]

  return spot !== undefined && (spot.marker === undefined || svg.includes(spot.marker)) ? spot : undefined
}

// A sun a scene draws by day, found in its SVG (its height changes with the
// hour): the circle's start, and its radius.
const SUNS: Record<string, [string, number]> = {
  'lake-swim': ['<circle cx="1280" cy="', 44],
  'alpine-hike': ['<circle cx="1380" cy="', 48],
  'bee-meadow': ['<circle cx="1330" cy="', 62],
}

// The sun of a scene, if its picture shows one now: centre and radius.
export const sunIn = (id: string, svg: string): [number, number, number] | undefined => {
  const sun = SUNS[id]
  if (sun === undefined) return undefined
  const [start, r] = sun
  const m = new RegExp(`${start}(\\d+)" r="${r}"`).exec(svg)

  return m === null ? undefined : [Number(start.slice(12, 16)), Number(m[1]), r]
}

export type Rect = [x: number, y: number, w: number, h: number]

// Indoor scenes with a view outside. `fall`: where snow and rain may show (the
// panes and open doors); `sky`: the sky part of it, which takes the day and
// night light. `band`: the backgrounds of the outside view in the band rows.
// `day`: by day a full day sky goes in just before `before` (the first thing
// in front of the night sky: hills, frame), filling `rect`, so the night sky,
// its stars and moon go down to the horizon. Used instead of the `sky` light.
export type DayView = { before: string; rect: Rect }
export type WindowView = { fall: Rect[]; sky: Rect[]; band: string[]; day?: DayView[] }

const NIGHT_SKY = ['#1b2138', '#20283f', '#262f4a', '#29324e', '#2c3653', '#303a58']

export const WINDOWS: Record<string, WindowView> = {
  'living-room': {
    fall: [[96, 150, 139, 175], [245, 150, 139, 175], [96, 335, 139, 177], [245, 335, 139, 177]],
    sky: [[96, 150, 139, 175], [245, 150, 139, 175], [96, 335, 139, 130], [245, 335, 139, 130]],
    band: NIGHT_SKY,
    day: [{ before: '<g fill="#e6eef5" opacity=".85" class="snow">', rect: [96, 150, 288, 362] }],
  },
  workshop: {
    fall: [[60, 180, 116, 142], [184, 180, 116, 142], [60, 330, 116, 150], [184, 330, 116, 150], [1290, 254, 264, 582]],
    sky: [[60, 180, 116, 142], [184, 180, 116, 142], [60, 330, 116, 110], [184, 330, 116, 110], [1290, 254, 264, 286]],
    band: NIGHT_SKY,
    day: [
      { before: '<path d="M60 470 q60 -40', rect: [60, 180, 240, 300] },
      { before: '<path d="M1290 610 l60 -50', rect: [1290, 254, 264, 582] },
    ],
  },
  'sleigh-hangar': {
    // Below the rolled-up door (y 130-170) and around the middle lamp (x 750-850, down to y 186).
    fall: [[380, 172, 368, 518], [852, 172, 368, 518], [748, 188, 104, 502]],
    // Down to the hills, where the day light has faded out: no edge in the door.
    sky: [[380, 172, 368, 428], [852, 172, 368, 428], [748, 188, 104, 412]],
    band: NIGHT_SKY,
    day: [{ before: '<path d="M380 640 Q600 600', rect: [380, 130, 840, 560] }],
  },
  // The window left of the table (frame bars at x 280 and y 356, snow on the sill).
  'silvester-dinner': {
    fall: [[110, 150, 165, 201], [285, 150, 165, 201], [110, 361, 165, 201], [285, 361, 165, 201]],
    sky: [[110, 150, 165, 201], [285, 150, 165, 201], [110, 361, 165, 175], [285, 361, 165, 175]],
    // Night and day colours: the scene draws its own day sky in the band.
    band: [...NIGHT_SKY, '#7f97b3', '#8ea5bf', '#9db2c9', '#aabdd2', '#b6c7da', '#c1d0e0'],
    day: [{ before: '<rect x="110" y="5', rect: [110, 150, 340, 412] }],
  },
  // Two windows, bars at the middle of each.
  'birthday-cake': {
    fall: [[70, 130, 133, 183], [217, 130, 133, 183], [70, 327, 133, 183], [217, 327, 133, 183], [1250, 130, 133, 183], [1397, 130, 133, 183], [1250, 327, 133, 183], [1397, 327, 133, 183]],
    sky: [[70, 130, 280, 380], [1250, 130, 280, 380]],
    band: NIGHT_SKY,
    day: [
      { before: '<g fill="none" stroke="#4a2c14" stroke-width="14"><rect x="70" y="130"', rect: [70, 130, 280, 380] },
      { before: '<g fill="none" stroke="#4a2c14" stroke-width="14"><rect x="1250" y="130"', rect: [1250, 130, 280, 380] },
    ],
  },
  'birthday-party': {
    fall: [[80, 150, 130, 145], [220, 150, 130, 145], [80, 305, 130, 145], [220, 305, 130, 145]],
    sky: [[80, 150, 270, 300]],
    band: NIGHT_SKY,
    day: [{ before: '<path d="M80 150h270v300H80Z', rect: [80, 150, 270, 300] }],
  },
  'birthday-presents': {
    fall: [[70, 150, 143, 163], [227, 150, 143, 163], [70, 327, 143, 163], [227, 327, 143, 163], [1230, 150, 143, 163], [1387, 150, 143, 163], [1230, 327, 143, 163], [1387, 327, 143, 163]],
    sky: [[70, 150, 300, 340], [1230, 150, 300, 340]],
    band: NIGHT_SKY,
    day: [
      { before: '<g fill="none" stroke="#4a2c14" stroke-width="14"><rect x="70" y="150"', rect: [70, 150, 300, 340] },
      { before: '<g fill="none" stroke="#4a2c14" stroke-width="14"><rect x="1230" y="150"', rect: [1230, 150, 300, 340] },
    ],
  },
  'neujahr-morning': {
    fall: [[0, 16, 527, 636], [539, 16, 522, 636], [1073, 16, 527, 636]],
    sky: [[0, 16, 527, 560], [539, 16, 522, 560], [1073, 16, 527, 560]],
    band: ['#1b2138', '#20283f', '#262f4a', '#2c3653', '#363b5a', '#433f62'],
  },
}

// The weather card's top left corner where the default (1340, 64) would
// cover part of the scene.
export const CARD_SPOTS: Record<string, [number, number]> = {
  // Clear of the star on the tree: on the wall between fireplace and tree.
  'living-room': [925, 110],
  // Clear of the moon top right.
  sledding: [1340, 240],
  'sleigh-ride': [1340, 200],
  skiing: [1340, 200],
  // Clear of the moon top right: in the empty sky left of it.
  martini: [1060, 40],
  'trick-or-treat': [1000, 40],
  // Clear of the star and its beam: in the empty sky left of it.
  'drei-koenige': [560, 30],
  // Clear of the bursts top right: in the dark sky between wheel and spire.
  fireworks: [600, 160],
  // Clear of the big burst top right: in the sky above the spire, below the pennant.
  'rooftop-party': [760, 150],
  // Clear of the clock tower: in the sky between church spire and tower.
  countdown: [520, 110],
  // Clear of the TV cabinet: on the empty wall below the banner.
  'silvester-dinner': [860, 170],
  // Clear of the open door on the right: on the empty wall below the sign.
  workshop: [682, 256],
}

// Card spots in the middle of the picture, which every window shape shows:
// the card stays there instead of moving with the window shape.
export const CARD_STILL = new Set(['workshop'])

// Night scenes with a day sky of their own by day: it goes in just before
// this part of the scene's SVG (where the land starts), so it covers the
// night sky, stars and moon but not what stands in front of them. Dusky
// scenes (skytime.ts) get a grey one.
export const DAY_SKY_BEFORE: Record<string, string> = {
  martini: '<g class="cloud" opacity=".35">',
  // Before the halo: the huge moon is the picture's subject and stays by day.
  'witch-moon': '<circle cx="1180" cy="330" r="420" fill="url(#halo)"/>',
  'birthday-banner': '<path d="M0 830 Q400 795',
  'fasching-parade': '<g><rect x="0" y="541"',
  'drei-koenige': '<path d="M1340,184 L1200,640',
  skiing: '<path d="M0,489 L40,',
  'ice-skating': '<path d="M0 560L120 470',
  sledding: '<path d="M0,900 L0,616.4',
  'cozy-hut': '<path d="M0 660L3 473.7',
  'haunted-house': '<path d="M0 900V790C200',
  market: '<g fill="#171d33"><path d="M1190 800',
  osterfeuer: '<path d="M0 700C200 640',
  'pumpkin-patch': '<g fill="#171525">',
  'rooftop-party': '<g fill="#141a2e"><rect x="0" y="718"',
  'sleigh-ride': '<path d="M0,790 C300,740',
  'trick-or-treat': '<path d="M0,640 L60,600',
  village: '<polygon points="-60,416.8',
  'fasching-krapfen': '<path d="M0 360V170H70',
}

// The holiday pennant's offset and scale where the top left corner is taken.
export const HOLIDAY_SPOTS: Record<string, [number, number, number]> = {
  fireworks: [1000, 0, 0.72],
  'rooftop-party': [560, 0, 1],
  'neujahr-morning': [580, 20, 1],
  maibaum: [620, 0, 1],
}

// The scene's own falling snow and rain on the desktop, as CSS selectors, so
// they can be hidden when the real weather is dry.
export const OWN_SNOW: Record<string, string> = {
  village: '.s1,.s2,.s3',
  'sleigh-ride': '.snow',
  skiing: '.fall',
  sledding: '.fall',
  'cozy-hut': '.fa,.fb',
  'ice-skating': '.sa,.sb',
  'living-room': '.snow',
  workshop: '.snow',
  'sleigh-hangar': '.sn',
}
export const OWN_RAIN: Record<string, string> = {
  'april-showers': '.rain,.ra,.rb',
  'rainy-october': '.ra,.rb',
  thunderstorm: '.ra,.rb',
}
