// The scene for the GNOME desktop wallpaper, picked outside Claude by
// desktop/gnome-wallpaper.sh: what the calendar picks without /seasons next
// or a pin, with the cached weather and your events.
import { sceneAt } from './calendar'
import { parseEvents } from './events'
import { skyOf } from './fx'
import { SCENES } from './scenes/registry'
import type { WeatherReading } from './weather'

export const desktopScene = (now: number, weather: WeatherReading | undefined, eventsText: string | undefined): string => {
  const events = eventsText === undefined ? [] : parseEvents(eventsText, id => SCENES.some(scene => scene.id === id))

  return sceneAt(now, { skip: 0, pin: '', pinSlot: 0 }, { sky: skyOf(weather), events })
}

// The scene's wallpaper among the file names of a folder ('NN-<id>.png'), or null.
export const wallpaperFile = (id: string, names: readonly string[]): string | null =>
  names.find(name => name.length === id.length + 7 && /^\d{2}-/.test(name) && name.endsWith(`-${id}.png`)) ?? null
