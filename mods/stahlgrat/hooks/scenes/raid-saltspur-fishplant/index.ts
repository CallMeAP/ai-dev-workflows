import { ALT, backdrop } from './backdrop'
import { band } from './band'
import type { Scene } from '../scene'

// `night: true`: a sneak raid, meant to be shown only at night.
export const scene: Scene & { night: true } = {
  id: 'raid-saltspur-fishplant',
  title: 'Fish Plant Raid',
  line: 'Night boat raid on Saltspur Atoll: a black inflatable glides up the lagoon arm to the old fish plant quay.',
  band,
  backdrop,
  alt: ALT,
  night: true,
}
