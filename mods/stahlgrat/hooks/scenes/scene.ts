// What a STAHLGRAT scene gets and gives back. Shared by all scenes: do not change.
import type { BackdropInput, BandInput, BandRow } from './types'

// The session mood: 0 calm patrol, 1 contact, 2 firefight, 3 heavy assault.
export type Intensity = 0 | 1 | 2 | 3

export const INTENSITIES: readonly Intensity[] = [0, 1, 2, 3]

// What each mood is called in the status line and in /stahlgrat preview.
export const MOOD: readonly string[] = ['calm patrol', 'contact', 'firefight', 'heavy assault']

// How many ticks (0.75 s each) the burst after a finished turn lasts.
export const BURST_TICKS = 6

export type SceneInput = BandInput & {
  // The session mood, from how full the context window is.
  intensity: Intensity
  // Ticks since the last finished turn, 0 to BURST_TICKS - 1, or null when no burst runs.
  // Draw one short shot, tracer or flash while it is not null; `phase` picks which one.
  burst: number | null
}

// The terminal band: rows top to bottom, at most maxRows, each exactly `columns` cells.
export type SceneBand = (input: SceneInput) => BandRow[] | null

export type SceneBackdropInput = BackdropInput & { intensity: Intensity }

// The desktop backdrop: an SVG string, viewBox 0 0 1600 900.
export type SceneBackdrop = (input: SceneBackdropInput) => string

export type Scene = {
  // Folder name and command name, kebab-case, for example 'proving-ground'.
  id: string
  // Short title for the status line, for example 'Proving Ground'.
  title: string
  // One line for /stahlgrat list.
  line: string
  band: SceneBand
  backdrop: SceneBackdrop
  // What the backdrop shows, in one sentence, for screen readers.
  alt: string
}

// The mood for a context fill of 0 to 100.
export const intensityOf = (fill: number): Intensity => (fill < 25 ? 0 : fill < 50 ? 1 : fill < 75 ? 2 : 3)

// The burst age at `tick` for a turn that ended at `burstTick` (-1: none yet).
export const burstOf = (tick: number, burstTick: number): number | null => {
  const age = tick - burstTick

  return burstTick >= 0 && age >= 0 && age < BURST_TICKS ? age : null
}
