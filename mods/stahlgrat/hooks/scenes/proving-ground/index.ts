import { backdrop, ALT } from './backdrop'
import { band } from './band'
import type { Scene } from '../scene'

export const scene: Scene = {
  id: 'proving-ground',
  title: 'Proving Ground',
  line: 'Solo range and vehicle course on Saltspur Atoll: targets, hulks, a tank on the ramps.',
  band,
  backdrop,
  alt: ALT,
}
