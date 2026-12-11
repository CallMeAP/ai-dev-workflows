import { hash } from '../cells'
import { dayPart, FLASH_HOT, GEC, LAMP, mix, PAX, PAX_SOFT, STEEL, WATER } from '../palette'
import type { DayPart } from '../palette'
import type { SceneBackdrop } from '../scene'

// The command post on the desktop: inside the tent on Harrow Dam. The battle
// map on the plotting table on the left, with the reservoir, the dam, the five
// flags, the squads and spotted markers; the radio rack on the right with its
// antenna sending pulses. Canvas walls in flat facets keep the middle quiet.
// More context, more spotted markers, an alert lamp, fire missions on the map
// and, under heavy assault, flashes glowing through the canvas.

export const ALT =
  'Low-poly command tent on Harrow Dam: a battle map with flags, squad markers and order paths on a table on the left, a radio rack sending pulses on the right, canvas walls around.'

const CANVAS: Record<DayPart, readonly [string, string, string, string]> = {
  day: ['#4a4a38', '#54533f', '#3f3f30', '#5d5b45'],
  dusk: ['#3d3730', '#463f35', '#342f29', '#4f463a'],
  night: ['#1f201a', '#26271f', '#1a1b16', '#2c2c23'],
}
const LAND = ['#2a2f26', '#2f3529', '#262a22'] as const
const ACK = '#8fbf7a'
const ORDER = FLASH_HOT

const r1 = (n: number): string => (Math.round(n * 10) / 10).toString()

// A wall of vertical canvas panels with a seam each, slightly different shades.
const panels = (x0: number, x1: number, y0: number, y1: number, n: number, colors: readonly string[], seed: number): string => {
  const w = (x1 - x0) / n
  let out = ''
  for (let i = 0; i < n; i += 1) {
    const a = x0 + i * w
    const sag = (hash(seed + i) % 14) - 4
    out += `<polygon points="${r1(a)},${y0} ${r1(a + w)},${y0 + sag} ${r1(a + w)},${y1} ${r1(a)},${y1}" fill="${colors[hash(seed + i * 3) % colors.length]}"/>`
    out += `<rect x="${r1(a + w - 2)}" y="${y0}" width="2" height="${y1 - y0}" fill="#000000" opacity=".18"/>`
  }
  return out
}

export const backdrop: SceneBackdrop = input => {
  const { intensity, local } = input
  const part = dayPart(local)
  const canvas = CANVAS[part]
  const dark = part !== 'day'

  // The battle map: a tilted board, origin at its top-left corner.
  const mx = 70
  const my = 360
  const mw = 430
  const mh = 300
  const P = (u: number, v: number): string => `${r1(mx + u * mw + (1 - v) * 20)},${r1(my + v * mh)}`
  const flags: [string, number, number][] = [['A', 0.2, 0.3], ['B', 0.5, 0.42], ['C', 0.66, 0.62], ['D', 0.46, 0.9], ['E', 0.86, 0.74]]
  const flagMarks = flags
    .map(([id, u, v], k) => {
      const [x, y] = P(u, v).split(',').map(Number) as [number, number]
      const color = k === 0 ? PAX : k === 3 ? GEC : k === 1 && intensity >= 2 ? FLASH_HOT : '#cfccc0'
      return `<rect x="${x - 11}" y="${y - 11}" width="22" height="22" fill="#1D1E1C" stroke="${color}" stroke-width="2"/><text x="${x}" y="${y + 5}" text-anchor="middle" font-family="sans-serif" font-size="14" font-weight="700" fill="${color}">${id}</text>`
    })
    .join('')
  const squads = Array.from({ length: [2, 3, 5, 6][intensity] as number }, (_, k) => {
    const [sx, sy] = P(0.55 + k * 0.06, 0.08).split(',').map(Number) as [number, number]
    const goal = flags[[1, 1, 0, 2, 2, 4][k] as number]!
    const [gx, gy] = P(goal[1], goal[2]).split(',').map(Number) as [number, number]
    return (
      `<path d="M${sx} ${sy}L${gx} ${gy}" stroke="${ORDER}" stroke-width="2" stroke-dasharray="6 6" opacity=".6"/>` +
      `<g class="sq" style="--dx:${r1((gx - sx) * 0.7)}px;--dy:${r1((gy - sy) * 0.7)}px;animation-delay:-${k * 5}s"><rect x="${sx - 8}" y="${sy - 8}" width="16" height="16" fill="${mix(PAX, '#141512', 0.4)}" stroke="${PAX_SOFT}" stroke-width="1.5"/><text x="${sx}" y="${sy + 5}" text-anchor="middle" font-family="sans-serif" font-size="12" font-weight="700" fill="#e9e6dc">${k + 1}</text></g>`
    )
  }).join('')
  const spotted = Array.from({ length: [1, 3, 5, 8][intensity] as number }, (_, k) => {
    const [x, y] = P(0.25 + (hash(k * 7) % 60) / 100, 0.5 + (hash(k * 11 + 3) % 45) / 100).split(',').map(Number) as [number, number]
    return `<polygon${k % 3 === 0 ? ` class="sp" style="animation-delay:-${k}s"` : ''} points="${x},${y - 7} ${x + 7},${y} ${x},${y + 7} ${x - 7},${y}" fill="${GEC}"/>`
  }).join('')
  const [dx, dy] = P(0.66, 0.62).split(',').map(Number) as [number, number]
  const drone = `<circle cx="${dx}" cy="${dy}" r="54" fill="none" stroke="${PAX_SOFT}" stroke-width="1.5" stroke-dasharray="4 7" opacity=".7"/><g transform="translate(${dx} ${dy})"><g class="dr"><circle cx="54" cy="0" r="4" fill="${PAX_SOFT}"/></g></g>`
  const [ex, ey] = P(0.86, 0.74).split(',').map(Number) as [number, number]
  const barrage =
    intensity >= 2
      ? Array.from({ length: intensity === 3 ? 4 : 1 }, (_, k) => `<circle class="fx" style="animation-delay:-${k * 1.4}s" cx="${ex - 30 + k * 18}" cy="${ey + 18 - (k % 2) * 30}" r="9" fill="${FLASH_HOT}"/>`).join('')
      : ''
  const map =
    `<polygon points="${P(0, 0)} ${P(1, 0)} ${P(1, 1)} ${P(0, 1)}" fill="${LAND[0]}"/>` +
    `<polygon points="${P(0.5, 0)} ${P(1, 0)} ${P(1, 0.5)} ${P(0.6, 0.6)}" fill="${LAND[1]}"/><polygon points="${P(0, 0.6)} ${P(0.4, 0.55)} ${P(0.5, 1)} ${P(0, 1)}" fill="${LAND[2]}"/>` +
    `<polygon points="${P(0, 0)} ${P(0.42, 0)} ${P(0.36, 0.25)} ${P(0.15, 0.48)} ${P(0, 0.5)}" fill="${WATER[2]}"/>` +
    `<polygon points="${P(0.38, 0.44)} ${P(0.62, 0.44)} ${P(0.62, 0.48)} ${P(0.38, 0.48)}" fill="#8c897d"/>` +
    `<polyline points="${P(0.5, 0.48)} ${P(0.53, 0.62)} ${P(0.48, 0.78)} ${P(0.52, 1)}" fill="none" stroke="${WATER[1]}" stroke-width="7"/>` +
    Array.from({ length: 9 }, (_, i) => `<polyline points="${P(i / 8, 0)} ${P(i / 8, 1)}" stroke="#000000" stroke-width="1" opacity=".22"/>`).join('') +
    drone + flagMarks + squads + spotted + barrage

  // The radio rack on the right: boxes, dials, lamps and the antenna with its pulses.
  const rack =
    `<polygon points="1180,420 1460,420 1470,760 1170,760" fill="${STEEL[2]}"/>` +
    [0, 1, 2].map(i => `<rect x="1196" y="${440 + i * 100}" width="248" height="84" fill="${STEEL[3]}"/><circle cx="${1230}" cy="${482 + i * 100}" r="16" fill="${STEEL[1]}"/><rect x="1270" y="${466 + i * 100}" width="120" height="14" fill="#1c2a24"/><rect class="eq" style="animation-delay:-${i * 0.7}s" x="1272" y="${468 + i * 100}" width="${60 + i * 20}" height="10" fill="${ACK}" opacity=".7"/>`).join('') +
    [0, 1, 2, 3].map(i => `<circle${i === 1 ? ' class="lp"' : ''} cx="${1410}" cy="${458 + i * 22}" r="5" fill="${i === 3 && intensity >= 2 ? '#ff5a4a' : i === 1 ? ACK : '#5d5f57'}"/>`).join('') +
    `<rect x="1440" y="180" width="5" height="240" fill="${STEEL[4]}"/>` +
    [0, 1, 2].map(i => `<circle class="pu" style="animation-delay:-${i * 1.6}s;animation-duration:${[6, 5, 4, 3][intensity]}s" cx="1442" cy="180" r="30" fill="none" stroke="${PAX_SOFT}" stroke-width="2"/>`).join('')
  const alert = intensity >= 2 ? `<circle class="al" cx="1300" cy="140" r="12" fill="#ff5a4a"/>` : ''
  const glowOut =
    intensity === 3
      ? [260, 1340].map((x, k) => `<ellipse class="gw" style="animation-delay:-${k * 3.5}s" cx="${x}" cy="230" rx="160" ry="90" fill="${FLASH_HOT}"/>`).join('')
      : ''
  const lamp = dark ? LAMP : '#c9b98a'

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1600 900" preserveAspectRatio="xMidYMid slice">
<style>
.sq{animation:sq 24s ease-in-out infinite alternate}
.sp{animation:sp 3s steps(1) infinite}
.dr{animation:dr 12s linear infinite}
.fx{opacity:0;animation:fx 6s linear infinite}
.eq{transform-box:fill-box;transform-origin:0 50%;animation:eq 3s ease-in-out infinite alternate}
.lp{animation:sp 3s steps(1) infinite}
.pu{opacity:0;transform-box:fill-box;transform-origin:50% 50%;animation:pu 4s linear infinite}
.al{animation:sp 3s steps(1) infinite}
.gw{opacity:0;animation:gw 7s ease-in-out infinite}
@keyframes sq{to{transform:translate(var(--dx),var(--dy))}}
@keyframes sp{50%{opacity:.25}}
@keyframes dr{to{transform:rotate(360deg)}}
@keyframes fx{0%{opacity:1}10%,100%{opacity:0}}
@keyframes eq{to{transform:scaleX(.35)}}
@keyframes pu{0%{opacity:.8;transform:scale(.4)}100%{opacity:0;transform:scale(4)}}
@keyframes gw{0%,100%{opacity:0}10%{opacity:.12}}
@media (prefers-reduced-motion: reduce){.sq,.sp,.dr,.fx,.eq,.lp,.pu,.al,.gw{animation:none}.fx,.pu,.gw{opacity:0}}
</style>
<rect width="1600" height="900" fill="${canvas[2]}"/>
${panels(0, 1600, 60, 760, 16, canvas, 7)}
<polygon points="0,0 1600,0 1600,90 800,40 0,90" fill="${canvas[2]}"/><polygon points="0,90 800,40 800,60 0,110" fill="${canvas[3]}"/><polygon points="800,40 1600,90 1600,110 800,60" fill="${canvas[0]}"/>
${glowOut}
<rect x="796" y="40" width="8" height="720" fill="#2a2b22"/>
<polygon points="0,760 1600,760 1600,900 0,900" fill="#22231d"/>
<polygon points="40,680 560,680 590,720 20,720" fill="#3a3b33"/><rect x="40" y="720" width="14" height="140" fill="#2a2b25"/><rect x="540" y="720" width="14" height="140" fill="#2a2b25"/>
${map}
<rect x="60" y="330" width="236" height="22" fill="#1D1E1C"/><text x="70" y="346" font-family="sans-serif" font-size="13" letter-spacing="2" fill="#cfccc0">BATTLE MAP · HARROW DAM</text>
${rack}
${alert}
<rect x="236" y="60" width="3" height="90" fill="#2a2b22"/><polygon points="212,150 262,150 252,170 222,170" fill="#3a3b33"/><circle cx="237" cy="176" r="9" fill="${lamp}"/>
<circle cx="237" cy="176" r="60" fill="${lamp}" opacity="${dark ? '.12' : '.05'}"/>
</svg>`
}
