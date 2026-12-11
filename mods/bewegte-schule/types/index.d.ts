declare module 'claude-code' {
  interface PluginState {
    'bewegte-schule': {
      // The skin this session's claim file names (cached), or null for none.
      claim: string | null
      // The scene clock: +1 every 0.75 s while this skin holds the claim.
      tick: number
      // The scene shown now, by id.
      shown: string
      // How full the context window is, 0 to 100.
      percent: number
      // +1 every prompt and every finished turn.
      phase: number
      // A scene /gs-skin next or preview picked for this session ('' for the schedule).
      pin: string
      // Until when (clock ms) the Verleihung shows after a stats run found more; 0 for none.
      celebrateUntil: number
      // The last /gs-skin stats counts, or null before the first run. Counts only.
      stats: {
        // Submitted in the current cycle.
        current: number
        // Submitted today (Vienna date), any cycle.
        today: number
        // Paused, not submitted, in the current cycle.
        paused: number
        // Submitted in all cycles.
        all: number
        // Current-cycle submissions that chose a plaque.
        plaque: number
        // When the counts were fetched (clock ms).
        fetchedAt: number
      } | null
    }
  }
}
