import { expect, test } from 'claude-code/testing'

import { checkBackdrop, checkBand } from './check'
import { SCENE_IDS, SCENES, sceneById } from './registry'

test('registry: the 13 scenes, each once, in /gs-skin next order', () => {
  expect([...SCENE_IDS]).toEqual([
    'schulweg',
    'klassenzimmer',
    'pausenhof',
    'turnsaal',
    'verleihung',
    'bewegtes-lernen',
    'sportfest',
    'wandertag',
    'schwimmen',
    'wintersportwoche',
    'gesunde-jause',
    'tanzpause',
    'lehrerzimmer-nacht',
  ])
  expect(sceneById('nope').id).toBe('schulweg')
})

// One test per scene, so a slow machine cannot push all 13 past one time limit.
for (const scene of SCENES) {
  test(`registry: ${scene.id} passes the shared band and backdrop checks`, { timeoutMs: 60_000 }, () => {
    checkBand(scene.band)
    checkBackdrop(scene.backdrop)
    expect(scene.alt.length, scene.id).toBeGreaterThan(0)
  })
}

test('registry: a pinned scene still moves at night on a small band', () => {
  const night = { year: 2026, month: 12, day: 9, hour: 22, minute: 0 }
  for (const scene of SCENES) {
    for (const maxRows of [1, 2, 3]) {
      const frames = new Set<string>()
      for (let tick = 0; tick < 40; tick += 1) {
        frames.add(JSON.stringify(scene.band({ columns: 40, maxRows, tick, step: Math.floor(tick / 4), phase: 0, fill: 40, local: night })))
      }
      expect(`${scene.id} r${maxRows}: ${frames.size > 1}`).toBe(`${scene.id} r${maxRows}: true`)
    }
  }
})
