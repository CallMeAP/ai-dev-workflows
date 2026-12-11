import { test } from 'claude-code/testing'

import { checkBackdrop, checkBand, checkMounted } from '../check'
import { backdrop } from './backdrop'
import { band } from './band'

test('village: every row fills the band exactly, at every width, height and step', { timeoutMs: 60_000 }, () => checkBand(band))

test('village: the mod draws the scene with the same rows', { timeoutMs: 60_000 }, ($, on) => checkMounted($, on, 'village', band))

// The village predates the 60 KB rule; it keeps to the engine's 128 KB bound.
test('village: the backdrop is a safe SVG within the engine bound', () => checkBackdrop(backdrop, 131_072))
