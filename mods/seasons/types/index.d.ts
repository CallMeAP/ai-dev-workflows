declare module 'claude-code' {
  interface PluginState {
    'seasons': {
      // Whether /seasons has switched the scene on in this session.
      isOn: boolean
      // How full the context window is, 0 to 100: the snow lies deeper as it fills.
      percent: number
      // How far the lights have chased along the wire. Bumped once a turn.
      phase: number
      // The scene's own slow clock: snow falls and Santa flies by it.
      tick: number
      // The scene shown now, by id; '' is the village.
      shown: string
      // /seasons next moves the season's rotation on by this many scenes.
      skip: number
      // A scene /seasons <id> pinned ('' for none), and the half hour it holds for.
      pin: string
      pinSlot: number
      // The weather in Grieskirchen the effects follow, or null without data.
      sky: {
        tempC: number
        condition: 'clear' | 'cloudy' | 'rain' | 'snow' | 'sleet' | 'storm' | 'fog'
        precipMmH: number
        windKmh: number
        gustKmh?: number
        windDeg: number
      } | null
      // When the frost came on (clock ms), so it creeps in only once; null when not below 0 C.
      frostSince: number | null
      // The real sky now in short: day part, quiet hours, holiday, moon phase, the scene's hour, the running warning and the date.
      skyKey: string
      // Your event days from $HOME/.claude/state/seasons/events.json, checked.
      events: {
        title: string
        // 'MM-DD' every year or 'YYYY-MM-DD' once; until is the last day.
        date: string
        until: string
        // Minutes of the day it runs, or null for the whole day.
        fromMin: number | null
        toMin: number | null
        // A scene shown instead of the rotation, or null.
        scene: string | null
        // Whether a pennant with the title hangs over the scene.
        accent: boolean
      }[]
      // The weather for the status line and the desktop card, or null without data.
      report: {
        tempC: number
        condition: 'clear' | 'cloudy' | 'rain' | 'snow' | 'sleet' | 'storm' | 'fog'
        // Every 3 hours from now: the Vienna hour, temperature, condition and whether the sun is down.
        forecast: { hour: number; tempC: number; condition: 'clear' | 'cloudy' | 'rain' | 'snow' | 'sleet' | 'storm' | 'fog'; isNight: boolean }[]
        // Warnings not yet over, most severe first; begin and end in ms.
        warnings: { type: 'storm' | 'rain' | 'snow' | 'ice' | 'thunderstorm' | 'heat' | 'cold'; level: 1 | 2 | 3; begin: number; end: number }[]
        // True when the last fetch failed and the data is older than 15 minutes.
        isStale?: boolean
      } | null
      // A weather /seasons preview forces, and the half hour (clock ms / 30 min) it holds for; null for none.
      preview: { weather: string; slot: number } | null
    }
  }
}
