// /gs-skin stats: one read-only GET of the submissions, counted on the spot.
// Only counts are kept; no row, name, address, mail, id or link leaves this file.
import type { EngineInterface } from 'claude-code'

import type { Cycle } from './cycle'
import { clockText, dateText, sameDay, viennaTime } from './time'

export const STATS_URL =
  'https://guetesiegel-bewegteschule-api-fgdyakcbaed8emh2.westeurope-01.azurewebsites.net/submissions?getOnlyFromCurrentVergabezyklus=true'

export const STATS_TIMEOUT_MS = 20_000

export type Stats = {
  current: number
  today: number
  paused: number
  all: number
  plaque: number
  fetchedAt: number
}

// A server date to epoch ms. The API writes DateTime.UtcNow without a zone, so no zone means UTC.
const parseDate = (value: unknown): number | null => {
  if (typeof value !== 'string' || value === '') {
    return null
  }
  const text = /(Z|[+-]\d{2}:?\d{2})$/.test(value) ? value : `${value}Z`
  const ms = Date.parse(text)

  return Number.isNaN(ms) ? null : ms
}

const field = (row: unknown, key: string): unknown => (row !== null && typeof row === 'object' ? (row as Record<string, unknown>)[key] : undefined)

// Counts from the API's list (camelCase JSON of SubmissionDto). Throws when it is not a list.
export const aggregate = (rows: unknown, cycle: Cycle, now: number): Stats => {
  if (!Array.isArray(rows)) {
    throw new Error('keine Liste')
  }
  const today = viennaTime(now)
  const stats: Stats = { current: 0, today: 0, paused: 0, all: 0, plaque: 0, fetchedAt: now }

  for (const row of rows) {
    const submitted = parseDate(field(row, 'submissionDate'))
    const isPaused = parseDate(field(row, 'pauseDate')) !== null
    const isCurrent = field(row, 'vergabezyklusName') === cycle.name

    if (submitted !== null) {
      stats.all += 1
      if (sameDay(viennaTime(submitted), today)) {
        stats.today += 1
      }
      if (isCurrent) {
        stats.current += 1
        if (field(field(row, 'schuldaten'), 'isPlaketteAusgewaehlt') === true) {
          stats.plaque += 1
        }
      }
    } else if (isPaused && isCurrent) {
      stats.paused += 1
    }
  }

  return stats
}

// Fetches and counts. Answers the counts, or a German error text.
export async function fetchStats($: EngineInterface, cycle: Cycle, now: number): Promise<{ stats: Stats } | { error: string }> {
  let response

  try {
    response = await $.http.fetch(STATS_URL, { method: 'GET', headers: { accept: 'application/json' }, redirect: 'manual', timeoutMs: STATS_TIMEOUT_MS })
  } catch (error) {
    const reason = String(error instanceof Error ? error.message : error).slice(0, 160)

    return { error: `Statistik nicht abrufbar: keine Antwort der Gütesiegel-API innerhalb von ${STATS_TIMEOUT_MS / 1000} s oder keine Verbindung (${reason}).` }
  }
  if (!response.ok) {
    return { error: `Statistik nicht abrufbar: die Gütesiegel-API antwortete mit HTTP ${response.status}.` }
  }
  try {
    return { stats: aggregate(JSON.parse(response.text), cycle, now) }
  } catch {
    return { error: 'Statistik nicht abrufbar: die Antwort der Gütesiegel-API war keine gültige Antragsliste.' }
  }
}

// "14:05: 123 eingereicht (4 heute), 7 pausiert"
export const statsLine = (stats: Stats): string =>
  `${clockText(viennaTime(stats.fetchedAt))}: ${stats.current} eingereicht (${stats.today} heute), ${stats.paused} pausiert`

// The answer to /gs-skin stats.
export const statsText = (stats: Stats, cycle: Cycle): string => {
  const t = viennaTime(stats.fetchedAt)

  return [
    `Gütesiegel-Statistik, Stand ${dateText(t)} ${clockText(t)}:`,
    `  ${cycle.short}: ${stats.current} eingereicht, davon ${stats.plaque} mit Plakette`,
    `  heute eingereicht: ${stats.today}`,
    `  pausiert (nicht eingereicht): ${stats.paused}`,
    `  alle Zyklen: ${stats.all} eingereicht`,
  ].join('\n')
}

// Counts read back from $.store, or null when missing or of another shape.
export const asStats = (value: unknown): Stats | null => {
  const keys = ['current', 'today', 'paused', 'all', 'plaque', 'fetchedAt'] as const

  if (value === null || typeof value !== 'object' || !keys.every(key => typeof (value as Record<string, unknown>)[key] === 'number')) {
    return null
  }
  const v = value as Stats

  return { current: v.current, today: v.today, paused: v.paused, all: v.all, plaque: v.plaque, fetchedAt: v.fetchedAt }
}
