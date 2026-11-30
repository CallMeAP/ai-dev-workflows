import { nightScene } from '/home/alex/.claude/mods/christmas-lights/hooks/night-scene.ts'
import { writeFileSync } from 'node:fs'
const dir = process.argv[2]
for (const f of [20, 80]) {
  const svg = nightScene(f)
  writeFileSync(`${dir}/night-scene-${f}.svg`, svg)
  // Freeze animations at a chosen moment so the render shows motion state too.
  writeFileSync(`${dir}/still-${f}.html`, `<html><body style="margin:0;background:#000">${svg.replace('<svg ', '<svg width="1600" height="900" ')}</body></html>`)
  console.log(f, svg.length)
}
writeFileSync(`${dir}/night-scene.svg`, nightScene(20))
