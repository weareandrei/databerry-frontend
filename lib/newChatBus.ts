/**
 * "New chat" is in the bottom bar, the conversation on the page: this tells
 * the page to start over.
 */

const LISTENERS = new Set<() => void>()

export function broadcastNewChat(): void {
  for (const listener of LISTENERS) listener()
}

/** Calls back on "New chat"; returns how to stop. */
export function onNewChat(listener: () => void): () => void {
  LISTENERS.add(listener)
  return () => void LISTENERS.delete(listener)
}
