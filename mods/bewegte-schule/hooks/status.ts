// The status line: cycle, time left, start and days running, the last stats.
import type { Cycle } from './cycle'
import { runningText, timeLeftText } from './cycle'
import type { Stats } from './stats'
import { statsLine } from './stats'

// Unique prefix of this skin's status line (SKINS.md Rule 2).
export const STATUS_PREFIX = 'Gütesiegel'

export const statusText = (cycle: Cycle, now: number, stats: Stats | null): string =>
  [
    `${STATUS_PREFIX} ${cycle.short}`,
    timeLeftText(cycle, now),
    runningText(cycle, now),
    ...(stats === null ? [] : [`Stats ${statsLine(stats)}`]),
  ].join(' · ')
