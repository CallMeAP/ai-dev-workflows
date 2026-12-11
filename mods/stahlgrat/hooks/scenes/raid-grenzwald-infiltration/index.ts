import { ALT, backdrop } from './backdrop'
import { band } from './band'
import type { Scene } from '../scene'

// `night: true`: a sneak raid, meant to be shown only at night.
export const scene: Scene & { night: true } = {
  id: 'raid-grenzwald-infiltration',
  title: 'Grenzwald Infiltration',
  line: 'Night raid through the Grenzwald in goggle green: a recon team creeps between trunks under a sentry lamp.',
  band,
  backdrop,
  alt: ALT,
  night: true,
}
