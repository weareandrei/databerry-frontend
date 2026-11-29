'use client'

/**
 * Global "refresh all views" — fired by the dashboard header's "Refresh
 * all" menu item.
 *
 * Every view data hook (charts, value tiles, lists, the overview
 * composite, workspace totals) reads from the shared query cache under
 * `viewDataKeys.all`, so one invalidation re-fetches EVERY mounted tile at
 * once; unmounted ones refetch when they next mount.
 */

import { invalidateAllViewData } from '@/lib/queries/viewData'

/** Tell every mounted view data hook to re-fetch now. */
export function broadcastViewRefresh(): void {
  void invalidateAllViewData()
}
