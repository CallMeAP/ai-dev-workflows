// The desktop look: brand colours, blue-tinted greys, and the scene drawn
// behind the chat by the Backdrop hook under frosted, readable panels.
import type { ThemeSetArgs } from 'claude-code'

import { makeColors } from './make-colors.js'

// The backdrop scene name the Backdrop hook answers for.
export const BACKDROP_SCENE = 'bewegte-schule'

export const { theme: COLORS, problems: COLOR_PROBLEMS } = makeColors({
  label: 'Bewegte Schule',
  roles: { accent: '#0065ae', danger: '#c50c1f', success: '#68b022', warning: '#dedc00', pro: '#B5007C' },
  light: {
    gray: {
      anchors: {
        'surface-0': '#e8eef4',
        'surface-1': '#eef3f8',
        'surface-2': '#f6f9fc',
        'text-primary': '#1d2a36',
        'text-secondary': '#3e4d5c',
        'text-muted': '#4f5d6a',
      },
    },
  },
  dark: {
    gray: {
      anchors: {
        'surface-0': '#0d1a26',
        'surface-1': '#13222f',
        'surface-2': '#192a38',
        'surface-3': '#1c2e3d',
        'text-primary': '#eef4f9',
        'text-secondary': '#c6d3de',
        'text-muted': '#a3b3c1',
      },
    },
  },
})

export const LOOK: ThemeSetArgs = {
  colors: COLORS,
  // Panels frosted in a deep brand blue, so the words stay easy to read over the scene.
  backdrop: { scene: BACKDROP_SCENE, glass: { blur: 14, tint: '#0b2a45', opacity: 0.72 } },
}
