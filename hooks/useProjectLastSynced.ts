'use client'

import { useCallback } from 'react'
import { usePeopleSyncStatus, useSyncPeople } from '@/lib/queries/people'

/**
 * Latest people-sync timestamp for a project — backs the sidebar
 * "Last synced … ago" line and the home mini cards. Reads `lastSyncedAt`
 * from `GET /people` with `autoResync=false` so opening the selector never
 * kicks sync.
 *
 * Backed by the shared per-project status query (`lib/queries/people`):
 * the sidebar and every mini card for the same project share one request
 * and one 3s poll while the backend resyncs. Because the query is keyed by
 * project, a slow response for a previous project can never land on the
 * current one.
 */
export function useProjectLastSynced(projectId: string | null) {
  const { lastSyncedAt, isResyncing, syncing } = usePeopleSyncStatus(projectId)
  const { mutateAsync } = useSyncPeople(projectId)

  // Manual "sync now" — failures are non-fatal here (the status re-read in
  // the mutation's `onSettled` still runs), so swallow them.
  const refresh = useCallback(async () => {
    if (!projectId || syncing) return
    await mutateAsync().catch(() => {})
  }, [projectId, syncing, mutateAsync])

  return { lastSyncedAt, isResyncing, refresh, syncing }
}
