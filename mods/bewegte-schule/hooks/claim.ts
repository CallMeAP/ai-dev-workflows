// The per-session claim file from ~/.claude/mods/SKINS.md (Rule 3):
// $HOME/.claude/state/skins/<sessionId>.json = { "skin": "<plugin>" | null, "since": <epoch ms> }
import type { EngineInterface } from 'claude-code'

export const SKIN = 'bewegte-schule'
// The other registered skins, whose band rows we hide while we hold the claim.
export const OTHER_SKINS: readonly string[] = ['seasons']

export const claimPath = (home: string, sessionId: string): string => `${home}/.claude/state/skins/${sessionId}.json`

// The skin a claim file names; null for none, a missing field or a broken file.
export const parseClaim = (text: string): string | null => {
  try {
    const parsed: unknown = JSON.parse(text)
    const skin = parsed !== null && typeof parsed === 'object' ? (parsed as { skin?: unknown }).skin : null

    return typeof skin === 'string' && skin !== '' ? skin : null
  } catch {
    return null
  }
}

async function pathOf($: EngineInterface): Promise<string> {
  return claimPath((await $.env.get('HOME')) ?? '', await $.session.id())
}

// Reads this session's claim. No file means no claim.
export async function readClaim($: EngineInterface): Promise<string | null> {
  try {
    return parseClaim(await $.fs.read(await pathOf($)))
  } catch {
    return null
  }
}

// Writes this session's claim; $.fs.write creates the folder.
export async function writeClaim($: EngineInterface, skin: string | null, now: number): Promise<void> {
  await $.fs.write(await pathOf($), `${JSON.stringify({ skin, since: now })}\n`)
}
