// The current award cycle (Vergabezyklus), in Vienna local time.
// $HOME/.claude/state/bewegte-schule/cycle.json overrides it when present:
// { "name": "...", "short": "...", "validFrom": "2026-11-02T00:00:00", "validTo": "2026-12-11T23:59:59" }
import { clockText, DAY_MS, dateText, fromVienna, viennaTime } from './time'

export type Cycle = {
  // Name as the database stores it; submissions are matched on it.
  name: string
  // Short name for the status line.
  short: string
  // Start and end as epoch ms.
  from: number
  to: number
}

export const CYCLE: Cycle = {
  name: '4. GSV NÖ 2026, 1. GSV Wien 2026',
  short: 'GSV NÖ/Wien 2026',
  from: fromVienna(2026, 11, 2, 0, 0, 0),
  to: fromVienna(2026, 12, 11, 23, 59, 59),
}

export const cyclePath = (home: string): string => `${home}/.claude/state/bewegte-schule/cycle.json`

// "2026-12-11T23:59:59" (Vienna local) to epoch ms, or null.
const parseLocal = (text: unknown): number | null => {
  const m = typeof text === 'string' ? /^(\d{4})-(\d{2})-(\d{2})(?:[T ](\d{2}):(\d{2})(?::(\d{2}))?)?$/.exec(text.trim()) : null

  return m === null ? null : fromVienna(Number(m[1]), Number(m[2]), Number(m[3]), Number(m[4] ?? 0), Number(m[5] ?? 0), Number(m[6] ?? 0))
}

// The cycle from cycle.json, each missing or broken field taken from the constant.
export const parseCycle = (text: string): Cycle => {
  let raw: Record<string, unknown> = {}

  try {
    const parsed: unknown = JSON.parse(text)

    raw = parsed !== null && typeof parsed === 'object' ? (parsed as Record<string, unknown>) : {}
  } catch {
    return CYCLE
  }
  const name = typeof raw.name === 'string' && raw.name.trim() !== '' ? raw.name.trim() : CYCLE.name

  return {
    name,
    short: typeof raw.short === 'string' && raw.short.trim() !== '' ? raw.short.trim() : name === CYCLE.name ? CYCLE.short : name,
    from: parseLocal(raw.validFrom) ?? CYCLE.from,
    to: parseLocal(raw.validTo) ?? CYCLE.to,
  }
}

// "noch 3 T 4 Std 12 Min" or "beendet am 11.12.2026 23:59".
export const timeLeftText = (cycle: Cycle, now: number): string => {
  if (now > cycle.to) {
    const end = viennaTime(cycle.to)

    return `beendet am ${dateText(end)} ${clockText(end)}`
  }
  const minutes = Math.floor((cycle.to - now) / 60_000)
  const days = Math.floor(minutes / 1440)
  const hours = Math.floor((minutes % 1440) / 60)

  return `noch ${days} T ${hours} Std ${minutes % 60} Min`
}

// "seit 02.11.2026, Tag 40", or "beginnt am 02.11.2026" before the start.
export const runningText = (cycle: Cycle, now: number): string => {
  const start = dateText(viennaTime(cycle.from))

  if (now < cycle.from) {
    return `beginnt am ${start}`
  }
  const startDay = viennaTime(cycle.from)
  const today = viennaTime(Math.min(now, cycle.to))
  const days = Math.round((Date.UTC(today.year, today.month - 1, today.day) - Date.UTC(startDay.year, startDay.month - 1, startDay.day)) / DAY_MS) + 1

  return `seit ${start}, Tag ${days}`
}
