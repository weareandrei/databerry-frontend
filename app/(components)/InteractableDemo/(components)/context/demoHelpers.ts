/** Small pure helpers used by the demo provider's mutations. */
import type { DemoFolder } from '../demoMocks'

// ─── ID helper — `${prefix}-${nanoSec}` is unique enough for the demo ─

export function uid(prefix: string): string {
  return `${prefix}-${Date.now()}-${Math.floor(Math.random() * 1000)}`
}

// ─── Helpers ──────────────────────────────────────────────────────────────

export function collectFolderIds(rootId: string, all: DemoFolder[]): Set<string> {
  const ids = new Set<string>([rootId])
  // Iterate until no new descendants are added (handles nested folders).
  let added = true
  while (added) {
    added = false
    for (const f of all) {
      if (f.parentId && ids.has(f.parentId) && !ids.has(f.id)) {
        ids.add(f.id)
        added = true
      }
    }
  }
  return ids
}
