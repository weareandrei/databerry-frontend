import { useState, useCallback, useMemo } from 'react'
import { toast } from 'sonner'
import { ALGORITHM } from '@/lib/api'
import type { Widget } from '@/types/widget'

export function usePins() {
  const [pinnedViews, setPinnedViews] = useState<Widget[]>([])
  const [loading, setLoading] = useState(false)

  const loadPinnedViews = useCallback(async () => {
    setLoading(true)
    try {
      const data = await ALGORITHM.getPinnedViews()
      setPinnedViews(data)
    } catch {
      // Silently ignore — pinned section just stays empty
    } finally {
      setLoading(false)
    }
  }, [])

  // Both resolve `true` on success and `false` (after toasting) on
  // failure, so callers with their own optimistic flip can revert it.
  const pinView = useCallback(
    async (viewId: string): Promise<boolean> => {
      try {
        await ALGORITHM.pinView(viewId)
      } catch {
        toast.error('Failed to pin view')
        return false
      }
      await loadPinnedViews()
      return true
    },
    [loadPinnedViews],
  )

  const unpinView = useCallback(
    async (viewId: string): Promise<boolean> => {
      setPinnedViews(prev => prev.filter(v => v.id !== viewId))
      try {
        await ALGORITHM.unpinView(viewId)
        return true
      } catch {
        toast.error('Failed to unpin view')
        await loadPinnedViews()
        return false
      }
    },
    [loadPinnedViews],
  )

  /**
   * Replace a single pin in local state. Used by `ReassignConnectionDialog`
   * to swap an orphan view's `connectionId` after the user attaches a fresh
   * connection — the tile then re-fetches its live value because the
   * `view.connectionId` dependency on the live-value `useEffect` changes.
   */
  const replacePin = useCallback((updated: Widget) => {
    setPinnedViews(prev => prev.map(v => (v.id === updated.id ? updated : v)))
  }, [])

  return useMemo(
    () => ({ pinnedViews, loading, loadPinnedViews, pinView, unpinView, replacePin }),
    [pinnedViews, loading, loadPinnedViews, pinView, unpinView, replacePin],
  )
}
