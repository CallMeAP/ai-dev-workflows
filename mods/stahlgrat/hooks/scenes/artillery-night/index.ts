import { ALT, backdrop } from './backdrop'
import { band } from './band'
import type { Scene } from '../scene'

export const scene: Scene = {
  id: 'artillery-night',
  title: 'Quarry Battery',
  line: 'Harrow Dam by night: the Quarry battery fires in sequence, shells arc to flashes on the far ridge.',
  band,
  backdrop,
  alt: ALT,
}
