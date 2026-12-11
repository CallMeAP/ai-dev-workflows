import { expect, mock, test } from 'claude-code/testing'
import type { Plugin, TestBody } from 'claude-code/testing'

import { CYCLE } from './cycle'
import { STATS_URL } from './stats'

type Engine = Parameters<TestBody>[0]
type On = Parameters<TestBody>[1]

const HOME = '/home/test'
const SESSION = 'sess-1'
const CLAIM = `${HOME}/.claude/state/skins/${SESSION}.json`
// Thu 10 Dec 2026, 10:00 in Vienna: klassenzimmer on the schedule.
const NOW = Date.UTC(2026, 11, 10, 9)
// Only the klassenzimmer band draws the books on the teacher's desk.
const KLASSE = '📚'

type World = {
  files: Record<string, string>
  theme: { set: number; clear: number }
  status: (string | undefined)[]
  fetches: string[]
  redirects: (string | undefined)[]
  store: Record<string, unknown>
  answer: { status: number; text: string } | (() => never)
}

// The engine beneath the mod: home folder, session id, files, clock, theme, status line and network.
const world = (on: On, files: Record<string, string> = {}): World & { clock: ReturnType<typeof mock.clock> } => {
  const w: World = { files: { ...files }, theme: { set: 0, clear: 0 }, status: [], fetches: [], redirects: [], store: {}, answer: { status: 200, text: '[]' } }
  const clock = mock.clock(on, { now: NOW })

  mock.env(on, { HOME })
  on('session.start', (_, e) => ({ cwd: e.cwd }))
  on('session.id', () => ({ value: SESSION }))
  on('session.usage', () => ({ value: { startedAt: 0, context: { window: 200_000, percent: 25 }, rateLimits: [] } }))
  on('command.register', (_, e) => ({ value: { command: e.name } }))
  on('theme.set', () => {
    w.theme.set += 1
    return { value: { isDrawn: false, reason: 'a test draws no theme' } }
  })
  on('theme.clear', () => {
    w.theme.clear += 1
    return { value: { isDrawn: false, reason: 'a test draws no theme' } }
  })
  on('ui.status', (_, e) => {
    w.status.push(e.text)
    return { value: undefined }
  })
  on('ui.log', () => ({ value: undefined }))
  on('ui.toast', () => ({ value: undefined }))
  on('store.get', (_, e) => ({ value: w.store[e.key] }))
  on('store.set', (_, e) => {
    w.store[e.key] = e.value
    return { value: undefined }
  })
  on('http.fetch', (_, e) => {
    w.fetches.push(e.url)
    w.redirects.push(e.init?.redirect)
    if (typeof w.answer === 'function') {
      return w.answer()
    }
    return { value: { status: w.answer.status, ok: w.answer.status < 300, headers: {}, text: w.answer.text } }
  })
  on('fs.read', (_, e) => {
    const text = w.files[e.path]
    if (text === undefined) throw new Error(`ENOENT ${e.path}`)
    return { value: text }
  })
  on('fs.exists', (_, e) => ({ value: e.path in w.files }))
  on('fs.write', (_, e) => {
    w.files[e.path] = e.text
    return { value: undefined }
  })

  return Object.assign(w, { clock })
}

const start = ($: Engine) => $.session.start({ cwd: '/work', surface: 'terminal', isInteractive: true })
const run = async ($: Engine, args: string) => (await $.command.run({ command: 'gs-skin', args } as Parameters<typeof $.command.run>[0])).text ?? ''
const claimOf = (w: World) => (w.files[CLAIM] === undefined ? undefined : (JSON.parse(w.files[CLAIM] as string) as { skin: string | null }).skin)

const BAND = {
  plugin: 'bewegte-schule',
  component: 'AbovePrompt',
  surface: 'terminal',
  props: { hasSurvey: false, isCollapsed: false, isWorking: false, maxRows: 4, bodyColumns: 80, scroll: { offset: 0, bodyRows: 4 }, view: {} },
} as const

const bandText = async ($: Engine, collapsed = false): Promise<string> => {
  const ui = await $.ui.mount({ ...BAND, props: { ...BAND.props, isCollapsed: collapsed } })
  const found = await ui.findAll({ type: 'Text' })
  await ui.unmount()
  return found.map(node => node.text ?? '').join('')
}

test('session.start reads the claim only: no claim written, no theme set or cleared, no fetch', async ($, on) => {
  const w = world(on)
  await start($)
  expect(w.files[CLAIM]).toBeUndefined()
  expect(w.theme).toEqual({ set: 0, clear: 0 })
  expect(w.fetches).toEqual([])
  expect(await bandText($)).toBe('')
})

test('session.start while holding the claim keeps it and the look; nothing is cleared', async ($, on) => {
  const w = world(on, { [CLAIM]: JSON.stringify({ skin: 'bewegte-schule', since: 1 }) })
  await start($)
  expect(claimOf(w)).toBe('bewegte-schule')
  expect(w.theme.clear).toBe(0)
  expect(w.status.at(-1)).toContain('Gütesiegel GSV NÖ/Wien 2026')
  expect(await bandText($)).toContain(KLASSE)
})

test('/gs-skin on takes the claim, sets the look, draws; off releases it and clears the look', async ($, on) => {
  const w = world(on)
  await start($)
  expect(await run($, 'on')).toContain('Klassenzimmer')
  expect(claimOf(w)).toBe('bewegte-schule')
  expect(w.theme.set).toBe(1)
  expect(w.status.at(-1)).toContain('noch 1 T')
  expect(await bandText($)).toContain(KLASSE)
  // Collapsed: the tree still returns; the engine hides it.
  expect(await bandText($, true)).toContain(KLASSE)

  expect(await run($, 'off')).toBe('Gütesiegel-Skin aus.')
  expect(claimOf(w)).toBeNull()
  expect(w.theme.clear).toBe(1)
  expect(w.status.at(-1)).toBeUndefined()
  expect(await bandText($)).toBe('')
})

test('/gs-skin alone toggles: first call turns the skin on, the second turns it off', async ($, on) => {
  const w = world(on)
  await start($)
  expect(await run($, '')).toContain('Gütesiegel-Skin an')
  expect(claimOf(w)).toBe('bewegte-schule')
  expect(await bandText($)).toContain(KLASSE)

  expect(await run($, '')).toBe('Gütesiegel-Skin aus.')
  expect(claimOf(w)).toBeNull()
  expect(w.theme.clear).toBe(1)
  expect(await bandText($)).toBe('')

  // While another skin holds the claim, the bare command takes it.
  w.files[CLAIM] = JSON.stringify({ skin: 'seasons', since: 2 })
  expect(await run($, '')).toContain('Gütesiegel-Skin an')
  expect(claimOf(w)).toBe('bewegte-schule')
})

test('the skin yields when the claim names another skin, within 30 s, and takes it back on command', { timeoutMs: 60_000 }, async ($, on) => {
  const w = world(on)
  await start($)
  await run($, 'on')
  const sets = w.theme.set

  // Another skin takes this session's claim.
  w.files[CLAIM] = JSON.stringify({ skin: 'seasons', since: 2 })
  await w.clock.advance(30_000)
  expect(await bandText($)).toBe('')
  expect(w.status.at(-1)).toBeUndefined()
  // No look set while yielding, even much later.
  await w.clock.advance(15 * 60_000)
  expect(w.theme.set).toBe(sets)
  expect(w.theme.clear).toBe(0)
  // off while another skin holds the claim leaves its claim and look alone.
  expect(await run($, 'off')).toContain('seasons')
  expect(claimOf(w)).toBe('seasons')
  expect(w.theme.clear).toBe(0)
  // Commands still answer, and on takes the claim back.
  expect(await run($, 'status')).toContain('aus (diese Sitzung zeigt „seasons“)')
  await run($, 'on')
  expect(claimOf(w)).toBe('bewegte-schule')
  expect(await bandText($)).toContain(KLASSE)
})

// A stand-in for seasons 0.2.0: sets its look every minute and does not read the claim.
const lookSetter: Plugin = {
  name: 'seasons',
  register: on => {
    on('session.start', async ($, e, next) => {
      const result = await next(e)
      $.clock.every(60_000, async () => {
        await $.theme.set({ overrideColorScheme: 'dark' })
      })

      return result
    })
  },
}

test('another plugin\'s look is replaced by ours only while this skin holds the claim', { plugins: [lookSetter], timeoutMs: 60_000 }, async ($, on) => {
  const w = world(on, { [CLAIM]: JSON.stringify({ skin: 'bewegte-schule', since: 1 }) })
  await start($)
  const sets = w.theme.set
  // seasons sets its look once, and this skin sets its own right after.
  await w.clock.advance(60_000)
  expect(w.theme.set).toBe(sets + 2)

  // Once seasons holds the claim, its look stands.
  w.files[CLAIM] = JSON.stringify({ skin: 'seasons', since: 2 })
  await w.clock.advance(30_000)
  const yielded = w.theme.set
  await w.clock.advance(60_000)
  expect(w.theme.set).toBe(yielded + 1)
})

test('AbovePromptList hides the seasons row only while this skin holds the claim', async ($, on) => {
  const w = world(on)
  await start($)
  const rows = [
    { plugin: 'seasons', tree: { type: 'Text', props: {}, children: ['SEASONS-ROW'] } },
    { plugin: 'other', tree: { type: 'Text', props: {}, children: ['OTHER-ROW'] } },
  ]
  const list = async () => {
    const ui = await $.ui.mount({
      plugin: 'bewegte-schule',
      component: 'AbovePromptList',
      surface: 'terminal',
      props: { ...BAND.props, rows } as never,
    })
    const text = (await ui.findAll({ type: 'Text' })).map(node => node.text ?? '').join('|')
    await ui.unmount()
    return text
  }

  expect(await list()).toContain('SEASONS-ROW')
  await run($, 'on')
  expect(await list()).not.toContain('SEASONS-ROW')
  expect(await list()).toContain('OTHER-ROW')
  await run($, 'off')
  expect(await list()).toContain('SEASONS-ROW')
  expect(w.files[CLAIM]).toBeDefined()
})

test('the API is called only by /gs-skin stats, never by start, clock or other commands', { timeoutMs: 60_000 }, async ($, on) => {
  const w = world(on)
  await start($)
  await run($, 'on')
  await run($, 'next')
  await run($, 'list')
  await run($, 'status')
  await run($, 'preview turnsaal')
  await w.clock.advance(3 * 60_000)
  // Off, the claim clock still runs every 30 s: still no fetch.
  await run($, 'off')
  await w.clock.advance(60 * 60_000)
  expect(w.fetches).toEqual([])

  await run($, 'stats')
  expect(w.fetches).toEqual([STATS_URL])
})

test('/gs-skin stats keeps counts only, and shows the Verleihung for 3 minutes when more came in', { timeoutMs: 60_000 }, async ($, on) => {
  const w = world(on)
  const row = (date: string | null) => ({
    submissionId: 'aaaaaaaa-0000-0000-0000-000000000000',
    submissionDate: date,
    pauseDate: null,
    vergabezyklusName: CYCLE.name,
    schuldaten: { schoolName: 'Testschule B', mail: 'b@example.invalid', isPlaketteAusgewaehlt: true },
  })
  await start($)
  await run($, 'on')

  w.answer = { status: 200, text: JSON.stringify([row('2026-12-01T10:00:00')]) }
  expect(await run($, 'stats')).toContain('1 eingereicht, davon 1 mit Plakette')
  // The first run has nothing to compare with.
  expect(await bandText($)).toContain(KLASSE)

  w.answer = { status: 200, text: JSON.stringify([row('2026-12-01T10:00:00'), row('2026-12-10T08:00:00')]) }
  expect(await run($, 'stats')).toContain('+1 neue Einreichungen')
  expect(await bandText($)).toContain('Verleihung')
  expect(w.status.at(-1)).toContain('Stats 10:00: 2 eingereicht (1 heute), 0 pausiert')
  await w.clock.advance(3 * 60_000 + 3_000)
  expect(await bandText($)).toContain(KLASSE)

  const kept = JSON.stringify(w.store) + w.status.join('') + Object.values(w.files).join('')
  for (const secret of ['Testschule', 'example', 'aaaaaaaa']) {
    expect(kept).not.toContain(secret)
  }
  expect(w.store.stats).toEqual({ current: 2, today: 1, paused: 0, all: 2, plaque: 2, fetchedAt: NOW })
})

test('/gs-skin stats says in German what failed', async ($, on) => {
  const w = world(on)
  await start($)
  w.answer = { status: 503, text: '' }
  expect(await run($, 'stats')).toContain('HTTP 503')
  // A redirect is not followed: only the one endpoint is ever called.
  w.answer = { status: 302, text: '' }
  expect(await run($, 'stats')).toContain('HTTP 302')
  expect(w.redirects.every(r => r === 'manual')).toBe(true)
  expect(new Set(w.fetches)).toEqual(new Set([STATS_URL]))
  w.answer = { status: 200, text: '<html>' }
  expect(await run($, 'stats')).toContain('keine gültige Antragsliste')
  w.answer = () => {
    throw new Error('timeout')
  }
  expect(await run($, 'stats')).toContain('innerhalb von 20 s')
  expect(w.store.stats).toBeUndefined()
})

test('/gs-skin next steps through every scene; preview pins one; on returns to the schedule', async ($, on) => {
  world(on)
  await start($)
  await run($, 'on')
  const seen: string[] = []
  for (let i = 0; i < 13; i += 1) {
    seen.push(await run($, 'next'))
  }
  expect(new Set(seen).size).toBe(13)
  expect(await run($, 'preview verleihung')).toContain('Gütesiegel-Verleihung')
  expect(await bandText($)).toContain('Verleihung')
  expect(await run($, 'preview nix')).toContain('Keine Szene')
  await run($, 'on')
  expect(await bandText($)).toContain(KLASSE)
  expect(await run($, 'list')).toContain('▸ klassenzimmer')
})

test('cycle.json overrides the cycle in the status line', async ($, on) => {
  const w = world(on, {
    [`${HOME}/.claude/state/bewegte-schule/cycle.json`]: JSON.stringify({ name: 'Testzyklus', short: 'TZ', validFrom: '2026-12-01', validTo: '2026-12-10T08:00:00' }),
  })
  await start($)
  await run($, 'on')
  expect(w.status.at(-1)).toBe('Gütesiegel TZ · beendet am 10.12.2026 08:00 · seit 01.12.2026, Tag 10')
})
