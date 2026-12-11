import { ALT, backdrop } from './backdrop'
import { band } from './band'
import type { Scene } from '../scene'

// night: true marks a scene that should only show at night.
export const scene: Scene & { night: true } = {
  id: 'raid-harrow-dam-drop',
  title: 'Harrow Dam Drop',
  line: 'Night raid: a blacked-out helicopter drops a team on the Harrow Dam crest above the spillway mist.',
  band,
  backdrop,
  alt: ALT,
  night: true,
}
