// Every scene, in the order /gs-skin next steps through them.
// Each scene lives in its own folder: band.tsx (terminal), backdrop.ts (desktop, with `alt`)
// and band.test.tsx. A scene author edits only that folder; this file stays as it is.
import * as schulwegBand from './schulweg/band'
import * as schulwegBackdrop from './schulweg/backdrop'
import * as klassenzimmerBand from './klassenzimmer/band'
import * as klassenzimmerBackdrop from './klassenzimmer/backdrop'
import * as pausenhofBand from './pausenhof/band'
import * as pausenhofBackdrop from './pausenhof/backdrop'
import * as turnsaalBand from './turnsaal/band'
import * as turnsaalBackdrop from './turnsaal/backdrop'
import * as verleihungBand from './verleihung/band'
import * as verleihungBackdrop from './verleihung/backdrop'
import * as bewegtesLernenBand from './bewegtes-lernen/band'
import * as bewegtesLernenBackdrop from './bewegtes-lernen/backdrop'
import * as sportfestBand from './sportfest/band'
import * as sportfestBackdrop from './sportfest/backdrop'
import * as wandertagBand from './wandertag/band'
import * as wandertagBackdrop from './wandertag/backdrop'
import * as schwimmenBand from './schwimmen/band'
import * as schwimmenBackdrop from './schwimmen/backdrop'
import * as wintersportwocheBand from './wintersportwoche/band'
import * as wintersportwocheBackdrop from './wintersportwoche/backdrop'
import * as gesundeJauseBand from './gesunde-jause/band'
import * as gesundeJauseBackdrop from './gesunde-jause/backdrop'
import * as tanzpauseBand from './tanzpause/band'
import * as tanzpauseBackdrop from './tanzpause/backdrop'
import * as lehrerzimmerNachtBand from './lehrerzimmer-nacht/band'
import * as lehrerzimmerNachtBackdrop from './lehrerzimmer-nacht/backdrop'
import type { Backdrop, Band, SceneId } from './types'

export type Scene = { id: SceneId; title: string; band: Band; backdrop: Backdrop; alt: string }

export const SCENES: readonly Scene[] = [
  { id: 'schulweg', title: 'Schulweg', band: schulwegBand.band, backdrop: schulwegBackdrop.backdrop, alt: schulwegBackdrop.alt },
  { id: 'klassenzimmer', title: 'Klassenzimmer', band: klassenzimmerBand.band, backdrop: klassenzimmerBackdrop.backdrop, alt: klassenzimmerBackdrop.alt },
  { id: 'pausenhof', title: 'Pausenhof', band: pausenhofBand.band, backdrop: pausenhofBackdrop.backdrop, alt: pausenhofBackdrop.alt },
  { id: 'turnsaal', title: 'Turnsaal', band: turnsaalBand.band, backdrop: turnsaalBackdrop.backdrop, alt: turnsaalBackdrop.alt },
  { id: 'verleihung', title: 'Gütesiegel-Verleihung', band: verleihungBand.band, backdrop: verleihungBackdrop.backdrop, alt: verleihungBackdrop.alt },
  { id: 'bewegtes-lernen', title: 'Bewegtes Lernen', band: bewegtesLernenBand.band, backdrop: bewegtesLernenBackdrop.backdrop, alt: bewegtesLernenBackdrop.alt },
  { id: 'sportfest', title: 'Sportfest', band: sportfestBand.band, backdrop: sportfestBackdrop.backdrop, alt: sportfestBackdrop.alt },
  { id: 'wandertag', title: 'Wandertag', band: wandertagBand.band, backdrop: wandertagBackdrop.backdrop, alt: wandertagBackdrop.alt },
  { id: 'schwimmen', title: 'Schwimmen', band: schwimmenBand.band, backdrop: schwimmenBackdrop.backdrop, alt: schwimmenBackdrop.alt },
  { id: 'wintersportwoche', title: 'Wintersportwoche', band: wintersportwocheBand.band, backdrop: wintersportwocheBackdrop.backdrop, alt: wintersportwocheBackdrop.alt },
  { id: 'gesunde-jause', title: 'Gesunde Jause', band: gesundeJauseBand.band, backdrop: gesundeJauseBackdrop.backdrop, alt: gesundeJauseBackdrop.alt },
  { id: 'tanzpause', title: 'Tanzpause', band: tanzpauseBand.band, backdrop: tanzpauseBackdrop.backdrop, alt: tanzpauseBackdrop.alt },
  { id: 'lehrerzimmer-nacht', title: 'Lehrerzimmer bei Nacht', band: lehrerzimmerNachtBand.band, backdrop: lehrerzimmerNachtBackdrop.backdrop, alt: lehrerzimmerNachtBackdrop.alt },
]

export const SCENE_IDS: readonly SceneId[] = SCENES.map(scene => scene.id)

export const isSceneId = (id: unknown): id is SceneId => SCENES.some(scene => scene.id === id)

// The scene with this id, or the Schulweg.
export const sceneById = (id: unknown): Scene => SCENES.find(scene => scene.id === id) ?? (SCENES[0] as Scene)
