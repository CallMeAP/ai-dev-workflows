import { ALT, backdrop } from './backdrop'
import { band } from './band'
import type { Scene } from '../scene'

export const scene: Scene = {
  id: 'infantry-assault',
  title: 'Rotmoor Fields',
  line: 'A squad crosses the Rotmoor Line fields towards a hedgerow under a smoke screen and covering fire.',
  band,
  backdrop,
  alt: ALT,
}
