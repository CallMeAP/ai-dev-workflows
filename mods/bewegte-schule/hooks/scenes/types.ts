// What every scene gets and gives back. Shared by all scenes: do not change (copied from seasons).

// One terminal cell. A wide glyph (an emoji) is followed by a cell whose
// glyph is '', so a row keeps one entry per terminal cell.
// `catches` marks a cell that falling snow settles on (the village uses it).
// `star` marks a star (or the aurora) of the night sky; by day the real sky takes it away.
// Sparkles, fireworks and meteors leave it off.
// `view` marks the view outside a room's window; the sky layer sets it.
export type Cell = { ch: string; color?: string; bg?: string; dim?: boolean; bold?: boolean; catches?: boolean; star?: boolean; view?: boolean }

// One row of the band: `key` names it (unique in the band), `cells` has
// exactly `columns` entries.
export type BandRow = { key: string; cells: Cell[] }

// Local time in Vienna.
export type LocalTime = { year: number; month: number; day: number; hour: number; minute: number }

export type BandInput = {
  // Width of every row, in cells (24 to 160).
  columns: number
  // Most rows the band may use (1 or more). Return no more than this.
  maxRows: number
  // The scene clock: +1 every 0.75 s.
  tick: number
  // tick / 4, rounded down: +1 every 3 s, for slow things.
  step: number
  // +1 every prompt and every finished turn (the village's chasing lights).
  phase: number
  // How full the context window is, 0 to 100.
  fill: number
  // Local time in Vienna, or null when the clock can't be read (tests).
  local: LocalTime | null
}

// The terminal band: rows top to bottom, or null to draw nothing.
export type Band = (input: BandInput) => BandRow[] | null

export type BackdropInput = {
  // How full the context window is, 0 to 100.
  fill: number
  // Local time in Vienna when the backdrop was drawn, or null.
  local: LocalTime | null
}

// The desktop backdrop: an SVG string, viewBox 0 0 1600 900.
export type Backdrop = (input: BackdropInput) => string

// Every scene of the school day, by id. The folder hooks/scenes/<id>/ holds each one.
export type SceneId =
  | 'schulweg'
  | 'klassenzimmer'
  | 'pausenhof'
  | 'turnsaal'
  | 'verleihung'
  | 'bewegtes-lernen'
  | 'sportfest'
  | 'wandertag'
  | 'schwimmen'
  | 'wintersportwoche'
  | 'gesunde-jause'
  | 'tanzpause'
  | 'lehrerzimmer-nacht'
