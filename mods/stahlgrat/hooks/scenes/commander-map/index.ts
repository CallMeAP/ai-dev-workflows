import { ALT, backdrop } from './backdrop'
import { band } from './band'
import type { Scene } from '../scene'

export const scene: Scene = {
  id: 'commander-map',
  title: 'Command Post',
  line: 'Harrow Dam command post: the battle map with squads on order paths, spotted enemies and radio pulses.',
  band,
  backdrop,
  alt: ALT,
}
