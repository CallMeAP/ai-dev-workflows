// Prints the wallpaper file of the seasons scene now.
// Args: the bundle of hooks/desktop.ts (made by gnome-wallpaper.sh), the wallpaper folder.
// Reads the weather like the mod does: from its cache, fetched again when older than 15 minutes.
import { mkdir, readdir, readFile, rename, writeFile } from 'node:fs/promises'
import { homedir } from 'node:os'
import { dirname, join } from 'node:path'

const [bundle, dir] = process.argv.slice(2)
const { cachePath, desktopScene, eventsPath, getWeather, wallpaperFile } = await import(bundle)
const home = homedir()
const weatherFile = cachePath(home)

const weather = await getWeather({
  now: () => Date.now(),
  fetchText: async url => {
    const res = await fetch(url, { signal: AbortSignal.timeout(15_000) })
    return { ok: res.ok, status: res.status, text: await res.text() }
  },
  readCache: () => readFile(weatherFile, 'utf8'),
  // Write and rename, so a session never reads half a file.
  writeCache: async text => {
    await mkdir(dirname(weatherFile), { recursive: true })
    await writeFile(`${weatherFile}.tmp`, text)
    await rename(`${weatherFile}.tmp`, weatherFile)
  },
})
const events = await readFile(eventsPath(home), 'utf8').catch(() => undefined)
const id = desktopScene(Date.now(), weather, events)
const name = wallpaperFile(id, await readdir(dir))

if (name === null) {
  console.error(`seasons wallpaper: no file for scene ${id} in ${dir}`)
  process.exit(1)
}
console.log(join(dir, name))
