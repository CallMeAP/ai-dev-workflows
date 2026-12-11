import { ALT, backdrop } from './backdrop'
import { band } from './band'
import type { Scene } from '../scene'

// night: true marks a scene that should only show at night.
export const scene: Scene & { night: true } = {
  id: 'raid-tollgate-depot',
  title: 'Tollgate Depot Raid',
  line: 'Night raid in the snow: sappers cut the wire at the Tollgate 9 fuel depot and set a timed charge.',
  band,
  backdrop,
  alt: ALT,
  night: true,
}
