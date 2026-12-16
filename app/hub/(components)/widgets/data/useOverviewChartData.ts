'use client'

/**
 * Data hook for `<OverviewChartWidget>`.
 *
 * Fetches the overview chart series (`PROJECT_OVERVIEW.getChart`) for
 * a given project + date range + (primary, secondary) metric pair.
 * Returns the standard `{ data, loading, error, refresh }` shape every
 * other per-view-type hook in this folder uses.
 *
 * The chart component itself stays purely presentational — its own
 * metric-dropdown state lives inside the component (UI concern), but
 * any time those dropdowns flip the component calls back via a prop;
 * the caller decides whether to persist (real → `ALGORITHM.updateView`,
 * demo → no-op) and which `(primaryMetric, secondaryMetric)` to feed
 * back into this hook.
 *
 * Lives in `view/data/` (not as a private effect inside
 * `OverviewChartWidget.tsx`) so the demo project body can render
 * the same `<OverviewChartWidget>` with static mock data instead of
 * a network fetch — the chart component reads everything via props
 * and is provider-free.
 *
 * Backed by the shared query cache (`viewDataKeys.overviewChart`): the
 * project chart, a pinned copy and the home mini card for the same
 * project + range + metrics share one request.
 */
import { useCallback, useMemo } from 'react'
import { useQuery } from '@tanstack/react-query'
import { PROJECT_OVERVIEW, withSignal, type OverviewChartResponse } from '@/lib/api'
import { viewDataKeys } from '@/lib/queries/viewData'
import { padChartToPeriod } from './padChartToPeriod'
import type {
  OverviewPrimaryMetric,
  OverviewSecondaryMetric,
} from '@/types/widget'

export interface OverviewChartDataResource {
  chart: OverviewChartResponse | null
  loading: boolean
  error: string | null
  /** When the shown chart was loaded (ms); null while there is none. */
  updatedAt: number | null
  refresh: () => void
}

interface UseOverviewChartDataOpts {
  dateFrom: string
  dateTo: string
  mode: 'daily' | 'weekly' | 'monthly'
  /** `null` = explicitly-empty primary (chart created with no traffic
   *  tool connected) — the hook skips fetching entirely. */
  primaryMetric: OverviewPrimaryMetric | null
  secondaryMetric: OverviewSecondaryMetric
}

/**
 * Empty primary → nothing to fetch. Synthesize the same shape the backend
 * returns for a missing traffic provider so the chart renders its "connect
 * an analytics tool" empty state instead of a perpetual loading skeleton.
 * Picking any metric from the dropdown flips `primaryMetric` and fetches
 * normally.
 */
const NO_PRIMARY_CHART: OverviewChartResponse = {
  buckets: [],
  totalPrimary: 0,
  totalSecondary: null,
  primaryUnavailable: true,
  trafficProvider: null,
}

export function useOverviewChartData(
  projectId: string,
  opts: UseOverviewChartDataOpts,
): OverviewChartDataResource {
  const { dateFrom, dateTo, mode, primaryMetric, secondaryMetric } = opts

  const query = useQuery({
    queryKey: viewDataKeys.overviewChart({
      projectId,
      dateFrom,
      dateTo,
      mode,
      primaryMetric: primaryMetric ?? 'none',
      secondaryMetric,
    }),
    queryFn: ({ signal }) =>
      withSignal(signal, () =>
        PROJECT_OVERVIEW.getChart(
          projectId,
          dateFrom,
          dateTo,
          mode,
          primaryMetric!,
          secondaryMetric,
        ),
      ),
    enabled: primaryMetric !== null,
  })

  // Shown over the whole week/month, even while it's still in progress.
  const chart = useMemo(
    () => (query.data ? padChartToPeriod(query.data, mode, dateFrom) : null),
    [query.data, mode, dateFrom],
  )

  const { refetch } = query
  const refresh = useCallback(() => {
    void refetch()
  }, [refetch])

  if (primaryMetric === null) {
    return { chart: NO_PRIMARY_CHART, loading: false, error: null, updatedAt: null, refresh }
  }

  return {
    chart,
    loading: query.isFetching,
    error:
      query.error && !query.isFetching
        ? query.error instanceof Error
          ? query.error.message
          : 'Failed to load overview'
        : null,
    updatedAt: query.dataUpdatedAt || null,
    refresh,
  }
}
