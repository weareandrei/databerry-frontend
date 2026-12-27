'use client'

/** An overview graph's numbers for the picked metrics, ready-made or from a connection. */

import { useMemo } from 'react'
import { useSelector } from 'react-redux'
import type { OverviewChartResponse } from '@/lib/api'
import type { RootState } from '@/store'
import type { BucketSize } from '@/types/dates'
import type { OverviewChartMetrics } from '@/types/widget'
import { useConnectionMetricSeries } from './useConnectionMetricSeries'
import { useOverviewChartData } from './useOverviewChartData'

export interface OverviewChartResource {
  chart: OverviewChartResponse | null
  /** Nothing to show yet; `loading` is also true while numbers are read again. */
  pending: boolean
  loading: boolean
  error: string | null
  refresh: () => void
}

export function useOverviewChart(
  projectId: string,
  dates: { dateFrom: string; dateTo: string; bucketSize: BucketSize },
  /** `null` while it isn't known what to show. */
  metrics: OverviewChartMetrics | null,
): OverviewChartResource {
  // The columns of a connection's numbers have to start on the same days.
  const tz = useSelector((s: RootState) => s.ui.globalTimeZone)
  const primaryRef = metrics?.primaryConnectionMetric ?? null
  const secondaryRef = metrics?.secondaryConnectionMetric ?? null

  const base = useOverviewChartData(projectId, {
    ...dates,
    // Without a ready-made metric the columns themselves are still needed.
    primaryMetric: metrics?.primaryMetric ?? (primaryRef ? 'visitors' : null),
    secondaryMetric: metrics?.secondaryMetric ?? null,
  })
  const primary = useConnectionMetricSeries({ metric: primaryRef, ...dates, tz })
  const secondary = useConnectionMetricSeries({ metric: secondaryRef, ...dates, tz })

  // A metric picked from a connection replaces the bars' or the line's values.
  // Both series cover the same columns, so they line up by position.
  const chart = useMemo(() => {
    if (!base.chart) return null
    let next = base.chart
    if (primaryRef && (primary.points || primary.error)) {
      const { points } = primary
      next = {
        ...next,
        buckets: next.buckets.map((b, i) => ({
          ...b,
          total: b.future ? 0 : (points?.[i]?.value ?? 0),
          bySource: [],
        })),
        totalPrimary: primary.total ?? 0,
        primaryUnavailable: !points,
      }
    }
    if (secondaryRef && (secondary.points || secondary.error)) {
      const { points } = secondary
      next = {
        ...next,
        // Days still to come have nothing to draw yet.
        buckets: next.buckets.map((b, i) => ({
          ...b,
          secondary: b.future ? null : (points?.[i]?.value ?? null),
        })),
        totalSecondary: secondary.total,
        secondaryUnavailable: !points,
      }
    }
    return next
  }, [base.chart, primaryRef, primary, secondaryRef, secondary])

  const waiting = (series: typeof primary) => !series.points && !series.error
  return {
    chart,
    pending:
      !metrics ||
      (!base.chart && !base.error) ||
      (!!primaryRef && waiting(primary)) ||
      (!!secondaryRef && waiting(secondary)),
    loading: !metrics || base.loading || primary.loading || secondary.loading,
    error: base.error,
    refresh: () => {
      base.refresh()
      primary.refresh()
      secondary.refresh()
    },
  }
}
