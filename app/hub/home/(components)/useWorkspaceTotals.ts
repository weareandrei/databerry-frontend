'use client'

/**
 * Workspace-wide visitors + revenue for the hub home greeting.
 * Keyed by the global date range in the shared query cache, and
 * re-fetched by the dashboard's "Refresh all" like every view tile.
 */

import { useQuery } from '@tanstack/react-query'
import { useSelector } from 'react-redux'
import { PROJECT_OVERVIEW, withSignal } from '@/lib/api'
import { viewDataKeys } from '@/lib/queries/viewData'
import type { RootState } from '@/store'

function formatVisitors(value: number): string {
  return value.toLocaleString('en-US')
}

function formatRevenue(value: number): string {
  return `$${value.toLocaleString('en-US', { maximumFractionDigits: 0 })}`
}

export function useWorkspaceTotals() {
  const dateFrom = useSelector((s: RootState) => s.ui.globalDateFrom)
  const dateTo = useSelector((s: RootState) => s.ui.globalDateTo)

  const query = useQuery({
    queryKey: viewDataKeys.workspaceTotals(dateFrom, dateTo),
    queryFn: ({ signal }) =>
      withSignal(signal, () => PROJECT_OVERVIEW.getWorkspaceTotals(dateFrom, dateTo)),
  })

  if (query.data) {
    return {
      revenueLabel: formatRevenue(query.data.totalRevenue),
      visitorsLabel: formatVisitors(query.data.totalVisitors),
      loading: query.isFetching,
    }
  }
  if (query.isError) return { revenueLabel: '$0', visitorsLabel: '0', loading: query.isFetching }
  // Placeholder labels while the first fetch runs.
  return { revenueLabel: '$XXX', visitorsLabel: 'XXX', loading: true }
}
