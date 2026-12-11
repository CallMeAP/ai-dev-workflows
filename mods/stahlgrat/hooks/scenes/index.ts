// The scenes from the registry, sorted by id: the order they take turns in.
import * as registry from './registry'
import type { Scene } from './scene'

export const SCENES: readonly Scene[] = [...Object.values(registry)].sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0))

// The scene with this id, or the first one.
export const sceneById = (id: unknown): Scene => SCENES.find(scene => scene.id === id) ?? (SCENES[0] as Scene)
