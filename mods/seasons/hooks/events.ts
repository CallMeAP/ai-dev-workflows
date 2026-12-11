// Your own event days, from $HOME/.claude/state/seasons/events.json. An event
// hangs a pennant with its title over the scene, and can show a scene of its
// own instead of the rotation. See events.example.json next to this mod.
import type { LocalTime } from './scenes/types'

export type SeasonEvent = {
  title: string
  // 'MM-DD' for every year, or 'YYYY-MM-DD' for one day only.
  date: string
  // Last day, same form as date; the same as date for one day.
  until: string
  // Minutes of the day the event runs (from inclusive, to exclusive), or null for the whole day.
  fromMin: number | null
  toMin: number | null
  // A scene id to show instead of the rotation, or null.
  scene: string | null
  // Whether to hang the pennant with the title.
  accent: boolean
}

export type EventNow = { scene: string | null; accent: SeasonEvent | null }

const MAX_TITLE = 40

export const eventsPath = (home: string): string => `${home}/.claude/state/seasons/events.json`

const pad = (n: number): string => String(n).padStart(2, '0')

// A valid 'MM-DD' or 'YYYY-MM-DD', or null.
const dateOf = (value: unknown): string | null => {
  if (typeof value !== 'string') return null
  const match = /^(?:(\d{4})-)?(\d{2})-(\d{2})$/.exec(value.trim())
  if (match === null) return null
  const month = Number(match[2])
  const day = Number(match[3])

  return month >= 1 && month <= 12 && day >= 1 && day <= 31 ? value.trim() : null
}

// 'HH:MM' as minutes of the day, or null.
const minutesOf = (value: unknown): number | null => {
  if (typeof value !== 'string') return null
  const match = /^(\d{1,2}):(\d{2})$/.exec(value.trim())
  if (match === null) return null
  const hour = Number(match[1])
  const minute = Number(match[2])

  return hour <= 23 && minute <= 59 ? hour * 60 + minute : null
}

// The events from the file's text. Takes a list or { "events": [...] };
// drops entries without a valid date or title, and entries with "off": true.
// A scene id the mod does not know is ignored (the pennant still shows).
export const parseEvents = (text: string, isScene: (id: string) => boolean): SeasonEvent[] => {
  let data: unknown
  try {
    data = JSON.parse(text)
  } catch {
    return []
  }
  const list = Array.isArray(data) ? data : data !== null && typeof data === 'object' ? (data as { events?: unknown }).events : null
  if (!Array.isArray(list)) return []

  const events: SeasonEvent[] = []
  for (const raw of list) {
    if (raw === null || typeof raw !== 'object') continue
    const entry = raw as Record<string, unknown>
    const date = dateOf(entry.date)
    const title = typeof entry.title === 'string' ? entry.title.trim().slice(0, MAX_TITLE) : ''
    if (entry.off === true || date === null || title === '') continue
    const until = dateOf(entry.until)
    const fromMin = minutesOf(entry.from)
    const toMin = minutesOf(entry.to)
    const hasHours = fromMin !== null && toMin !== null && fromMin !== toMin

    events.push({
      title,
      date,
      // An end day of the other form is ignored.
      until: until !== null && until.length === date.length ? until : date,
      fromMin: hasHours ? fromMin : null,
      toMin: hasHours ? toMin : null,
      scene: typeof entry.scene === 'string' && isScene(entry.scene) ? entry.scene : null,
      accent: entry.accent !== false,
    })
  }

  return events
}

// Whether the event has this day among its days.
const isDayOf = (year: number, month: number, day: number, event: SeasonEvent): boolean => {
  const key = event.date.length === 10 ? `${year}-${pad(month)}-${pad(day)}` : `${pad(month)}-${pad(day)}`

  // A yearly range may run over New Year (12-30 to 01-02).
  return event.date <= event.until ? key >= event.date && key <= event.until : key >= event.date || key <= event.until
}

// Whether the event runs at this local time.
const isOnAt = (t: LocalTime, event: SeasonEvent): boolean => {
  const isToday = isDayOf(t.year, t.month, t.day, event)
  if (event.fromMin === null || event.toMin === null) return isToday
  const now = t.hour * 60 + t.minute
  if (event.fromMin < event.toMin) return isToday && now >= event.fromMin && now < event.toMin

  // A span past midnight (20:00-02:00): the evening of an event day, and the
  // early morning after it, which belongs to the day before.
  if (now >= event.fromMin) return isToday
  if (now >= event.toMin) return false
  const before = new Date(Date.UTC(t.year, t.month - 1, t.day - 1))

  return isDayOf(before.getUTCFullYear(), before.getUTCMonth() + 1, before.getUTCDate(), event)
}

// The first running event with a scene, and the pennant to hang: one with a
// scene first (it is the more special one), else the first with a pennant.
export const eventAt = (t: LocalTime, events: readonly SeasonEvent[] | null | undefined): EventNow => {
  // A stored value of the wrong shape counts as no events.
  const running = (Array.isArray(events) ? events : []).filter(event => isOnAt(t, event))

  return {
    scene: running.find(event => event.scene !== null)?.scene ?? null,
    accent: running.find(event => event.accent && event.scene !== null) ?? running.find(event => event.accent) ?? null,
  }
}
