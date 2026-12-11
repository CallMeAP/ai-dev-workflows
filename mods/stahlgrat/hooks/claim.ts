// The per-session claim file that says which skin a session shows (SKINS.md Rule 3).
export const SKIN = 'stahlgrat'
// The other registered skins whose rows we leave out while we hold the claim (SKINS.md Rule 4).
export const OTHER_SKINS: readonly string[] = ['seasons', 'bewegte-schule']

export type Claim = { skin: string | null; since: number }

export const claimPath = (home: string, sessionId: string): string => `${home}/.claude/state/skins/${sessionId}.json`

// The claim in a file's text, or null when the text is not a claim.
export const parseClaim = (text: string): Claim | null => {
  try {
    const value: unknown = JSON.parse(text)

    if (value === null || typeof value !== 'object') {
      return null
    }
    const { skin, since } = value as { skin?: unknown; since?: unknown }

    if ((typeof skin !== 'string' && skin !== null) || typeof since !== 'number') {
      return null
    }

    return { skin, since }
  } catch {
    return null
  }
}

export const claimText = (skin: string | null, now: number): string => JSON.stringify({ skin, since: now })
