// /stahlgrat preview: a few frames of a scene as plain text.
import { BURST_TICKS, INTENSITIES, MOOD } from './scenes/scene'
import type { Intensity, Scene, SceneInput } from './scenes/scene'
import type { BandRow } from './scenes/types'

const frame = (rows: BandRow[] | null): string =>
  rows === null ? '(nothing drawn)' : rows.map(row => row.cells.map(cell => cell.ch).join('')).join('\n')

const inputOf = (columns: number, maxRows: number, tick: number, intensity: Intensity, burst: number | null): SceneInput => ({
  columns,
  maxRows,
  tick,
  step: Math.floor(tick / 4),
  phase: 1,
  fill: intensity * 25 + 12,
  local: null,
  intensity,
  burst,
})

// Without an intensity: one frame per intensity. With one: three ticks and two burst frames.
export const previewText = (scene: Scene, intensity: Intensity | null, columns = 80, maxRows = 6): string => {
  const frames: { label: string; input: SceneInput }[] =
    intensity === null
      ? INTENSITIES.map(i => ({ label: `intensity ${i} (${MOOD[i]}), tick 8`, input: inputOf(columns, maxRows, 8, i, null) }))
      : [
          ...[0, 4, 8].map(tick => ({ label: `intensity ${intensity} (${MOOD[intensity]}), tick ${tick}`, input: inputOf(columns, maxRows, tick, intensity, null) })),
          ...[0, Math.floor(BURST_TICKS / 2)].map(age => ({ label: `burst age ${age}, tick ${12 + age}`, input: inputOf(columns, maxRows, 12 + age, intensity, age) })),
        ]

  return [
    `${scene.title} (${scene.id}): ${scene.line}`,
    '```',
    ...frames.flatMap(({ label, input }) => [`-- ${label}`, frame(scene.band(input))]),
    '```',
  ].join('\n')
}

// The parts of 'preview <scene> [intensity]', or an error to print.
export const parsePreview = (args: string, has: (id: string) => boolean): { id: string; intensity: Intensity | null } | { error: string } => {
  const [id = '', level, ...rest] = args.trim().split(/\s+/).filter(word => word !== '')

  if (id === '' || !has(id)) {
    return { error: `Usage: /stahlgrat preview <scene> [0-3]. ${id === '' ? 'Name a scene' : `No scene "${id}"`}; /stahlgrat list shows them.` }
  }
  if (rest.length > 0 || (level !== undefined && !/^[0-3]$/.test(level))) {
    return { error: 'The intensity is 0, 1, 2 or 3.' }
  }

  return { id, intensity: level === undefined ? null : (Number(level) as Intensity) }
}
