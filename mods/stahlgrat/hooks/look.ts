// The desktop look: dark steel surfaces from the GDD palette, PAX blue accent, GEC red for danger.
import type { ThemeSetArgs } from 'claude-code'

import { makeColors } from './make-colors.js'

// The scene name the Backdrop hook draws for.
export const BACKDROP_SCENE = 'stahlgrat-front'

const { theme, problems } = makeColors({
  label: 'STAHLGRAT steel',
  only: 'dark',
  roles: { accent: '#3FA7C9', danger: '#C8553D', success: '#7d9a4a', warning: '#E8B923', pro: '#C2A878' },
  dark: {
    gray: {
      anchors: {
        'surface-0': '#161714',
        'surface-1': '#1c1d1a',
        'surface-2': '#22231f',
        'surface-3': '#262824',
        'text-primary': '#e9e6dc',
        'text-secondary': '#cfccc0',
        'text-muted': '#a8a496',
      },
    },
  },
})

export const LOOK: ThemeSetArgs = {
  colors: theme,
  // Panels frosted in the GDD's ink colour so the words stay easy to read.
  backdrop: { scene: BACKDROP_SCENE, glass: { blur: 12, tint: '#1a1b18', opacity: 0.74 } },
}

// The line that would stop Desktop painting this look, if any.
export const LOOK_PROBLEM = problems.find(line => line.startsWith("Desktop won't paint"))
