'use client'

/**
 * Query keys for view/tile data — every per-view fetch (live values,
 * charts, lists, funnels…), the project-overview chart + sources tabs,
 * overlay series and the workspace totals all live under `['view-data']`,
 * so the dashboard's "Refresh all" is a single invalidation.
 *
 * Keys include everything the response depends on (view, connection,
 * range, bucket size, timezone…), so changing the range reads a different cache
 * entry instead of showing the previous range's numbers under the new
 * label while the refetch runs.
 */

import { getQueryClient } from './queryClient'

interface RangeParams {
  projectId: string
  dateFrom: string
  dateTo: string
}

export const viewDataKeys = {
  all: ['view-data'] as const,
  /** Generic per-view resource (see `useViewResource`). */
  resource: (name: string, deps: readonly unknown[]) =>
    ['view-data', 'resource', name, ...deps] as const,
  overviewChart: (params: {
    projectId: string
    dateFrom: string
    dateTo: string
    bucketSize: string
    primaryMetric: string
    secondaryMetric: string | null
  }) => ['view-data', 'overview-chart', params] as const,
  overviewTab: (
    tab: 'sources' | 'countries' | 'pages',
    params: RangeParams,
  ) => ['view-data', 'overview-tab', tab, params] as const,
  campaigns: (params: RangeParams) =>
    ['view-data', 'campaigns', params] as const,
  connectionSeries: (params: {
    metricKey: string
    dateFrom: string
    dateTo: string
    bucketSize: string
    tz: string | null
  }) => ['view-data', 'connection-series', params] as const,
  topSearches: (params: RangeParams) =>
    ['view-data', 'top-searches', params] as const,
  overviewNumbers: (params: RangeParams & { metrics: readonly string[] }) =>
    ['view-data', 'overview-numbers', params] as const,
  overviewJourney: (params: RangeParams) => ['view-data', 'overview-journey', params] as const,
  overviewSubscriptions: (params: RangeParams) =>
    ['view-data', 'overview-subscriptions', params] as const,
  overviewBestDays: (params: RangeParams) => ['view-data', 'overview-best-days', params] as const,
  insights: (dateFrom: string, dateTo: string) =>
    ['view-data', 'insights', dateFrom, dateTo] as const,
  workspaceTotals: (dateFrom: string, dateTo: string) =>
    ['view-data', 'workspace-totals', dateFrom, dateTo] as const,
}

/** Re-fetch every mounted tile's data (the dashboard's "Refresh all"). */
export function invalidateAllViewData(): Promise<void> {
  return getQueryClient().invalidateQueries({ queryKey: viewDataKeys.all })
}
