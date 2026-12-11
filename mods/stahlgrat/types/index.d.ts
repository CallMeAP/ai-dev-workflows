declare module 'claude-code' {
  interface PluginState {
    'stahlgrat': {
      // Whether this session's claim file names stahlgrat (cached; read at start, on commands, every 30 s).
      isOn: boolean
      // The scene clock: +1 every 0.75 s while on.
      tick: number
      // +1 on each finished turn.
      phase: number
      // The tick of the last finished turn, for the short burst; -1 for none yet.
      burstTick: number
      // How full the context window is, 0 to 100.
      percent: number
      // /stahlgrat next moves the rotation on by this many scenes.
      skip: number
      // The scene shown now, by id.
      shown: string
    }
  }
}
