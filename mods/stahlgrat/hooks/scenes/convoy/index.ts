import { ALT, backdrop } from './backdrop'
import { band } from './band'
import type { Scene } from '../scene'

export const scene: Scene = {
  id: 'convoy',
  title: 'Slope Road Convoy',
  line: 'Tollgate 9: supply trucks and Shepherd or Hirte escorts climb the slope road; ambush from the rocks if busy.',
  band,
  backdrop,
  alt: ALT,
}
