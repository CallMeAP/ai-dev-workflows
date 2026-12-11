import { expect, test } from 'claude-code/testing'

import { CYCLE, parseCycle, timeLeftText, runningText } from './cycle'
import { aggregate, asStats, statsLine, statsText } from './stats'
import { statusText } from './status'
import { fromVienna } from './time'

// Fake rows in the API's shape (camelCase SubmissionDto); no real school.
const school = (plaque: boolean) => ({
  schuldatenId: 'f1f1f1f1-0000-4000-8000-000000000001',
  schoolName: 'Testschule A',
  city: 'Musterstadt',
  mail: 'test@example.invalid',
  isPlaketteAusgewaehlt: plaque,
})
const row = (cycle: string, submissionDate: string | null, pauseDate: string | null, plaque = false) => ({
  submissionId: 'f1f1f1f1-0000-4000-8000-0000000000aa',
  submissionDate,
  pauseDate,
  vergabezyklusName: cycle,
  guetesiegelStufeGesamt: 'Gold',
  schuldaten: school(plaque),
})
const OLD = '3. GSV NÖ 2025'
// 11 Dec 2026, 15:00 in Vienna (14:00 UTC).
const NOW = Date.UTC(2026, 11, 11, 14)

export const FIXTURE = [
  // Today in Vienna: 23:30 UTC on the 10th is 00:30 on the 11th in Vienna.
  row(CYCLE.name, '2026-12-10T23:30:00', null, true),
  row(CYCLE.name, '2026-12-11T09:15:00.123', null, false),
  // Yesterday in Vienna (22:59 UTC is 23:59 on the 10th).
  row(CYCLE.name, '2026-12-10T22:59:00Z', null, true),
  // Paused, not submitted.
  row(CYCLE.name, null, '2026-12-01T10:00:00'),
  // Paused, then submitted: counts as submitted.
  row(CYCLE.name, '2026-12-02T10:00:00', '2026-12-01T10:00:00'),
  // An older cycle.
  row(OLD, '2025-05-02T10:00:00', null, true),
  row(OLD, null, '2025-05-02T10:00:00'),
  // A draft with neither date.
  row(CYCLE.name, null, null),
]

test('stats: counts from a fixture', () => {
  expect(aggregate(FIXTURE, CYCLE, NOW)).toEqual({ current: 4, today: 2, paused: 1, all: 5, plaque: 2, fetchedAt: NOW })
  expect(() => aggregate({ rows: [] }, CYCLE, NOW)).toThrow()
})

test('stats: only counts leave the aggregation, no name, mail or id', () => {
  const text = JSON.stringify(aggregate(FIXTURE, CYCLE, NOW)) + statsText(aggregate(FIXTURE, CYCLE, NOW), CYCLE)
  for (const secret of ['Testschule', 'Musterstadt', 'example', 'f1f1f1f1', 'Gold']) {
    expect(text).not.toContain(secret)
  }
  expect(asStats({ ...aggregate(FIXTURE, CYCLE, NOW), name: 'x' })).toEqual(aggregate(FIXTURE, CYCLE, NOW))
  expect(asStats({ current: 1 })).toBeNull()
})

test('stats: the status line, before and after the cycle end', () => {
  const stats = aggregate(FIXTURE, CYCLE, NOW)
  // 11 Dec 2026 15:00 Vienna: 8 h 59 min left, day 40.
  expect(statusText(CYCLE, NOW, null)).toBe('Gütesiegel GSV NÖ/Wien 2026 · noch 0 T 8 Std 59 Min · seit 02.11.2026, Tag 40')
  expect(statusText(CYCLE, NOW, stats)).toBe(
    'Gütesiegel GSV NÖ/Wien 2026 · noch 0 T 8 Std 59 Min · seit 02.11.2026, Tag 40 · Stats 15:00: 4 eingereicht (2 heute), 1 pausiert',
  )
  const after = fromVienna(2026, 12, 12, 0, 0, 0)
  expect(timeLeftText(CYCLE, after)).toBe('beendet am 11.12.2026 23:59')
  expect(runningText(CYCLE, after + 5 * 86_400_000)).toBe('seit 02.11.2026, Tag 40')
  expect(timeLeftText(CYCLE, fromVienna(2026, 11, 2, 0, 0, 0))).toBe('noch 39 T 23 Std 59 Min')
  expect(runningText(CYCLE, fromVienna(2026, 11, 2, 8))).toBe('seit 02.11.2026, Tag 1')
  expect(runningText(CYCLE, fromVienna(2026, 11, 1, 8))).toBe('beginnt am 02.11.2026')
  expect(statsLine(stats)).toBe('15:00: 4 eingereicht (2 heute), 1 pausiert')
})

test('cycle: cycle.json overrides the constant, broken fields fall back', () => {
  expect(CYCLE.from).toBe(Date.UTC(2026, 10, 1, 23))
  expect(CYCLE.to).toBe(Date.UTC(2026, 11, 11, 22, 59, 59))
  const next = parseCycle(JSON.stringify({ name: '5. GSV NÖ 2027', validFrom: '2027-03-01T00:00:00', validTo: '2027-04-30T23:59:59' }))
  expect(next.name).toBe('5. GSV NÖ 2027')
  expect(next.short).toBe('5. GSV NÖ 2027')
  // Summer time in April: UTC+2.
  expect(next.to).toBe(Date.UTC(2027, 3, 30, 21, 59, 59))
  expect(parseCycle('{ broken')).toEqual(CYCLE)
  expect(parseCycle(JSON.stringify({ validTo: 'soon' })).to).toBe(CYCLE.to)
})
