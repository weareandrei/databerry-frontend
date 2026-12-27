'use client'

/** Numbers of Home and of a project's Overview that don't belong to a saved view. */

import { useQuery } from '@tanstack/react-query'
import { useSelector } from 'react-redux'
import { AI_INSIGHTS, PROJECT_OVERVIEW, withSignal, type OverviewNumberMetric } from '@/lib/api'
import type { RootState } from '@/store'
import type { DatePeriod } from '@/types/dates'
import { viewDataKeys } from './viewData'

/**
 * The calendar period these dates were picked as, when they're the shared
 * dates, so the backend compares them with the same days of the period before.
 */
export function usePeriodOf(dateFrom: string, dateTo: string): DatePeriod | undefined {
  const { globalPeriod, globalDateFrom, globalDateTo } = useSelector((s: RootState) => s.ui)
  return dateFrom === globalDateFrom && dateTo === globalDateTo ? globalPeriod : undefined
}

/** A project and the dates to read. */
export interface OverviewRange {
  projectId: string
  dateFrom: string
  dateTo: string
}

interface Options {
  /** False: don't load, e.g. because nothing on screen shows it. */
  enabled?: boolean
}

export function useOverviewNumbers(
  range: OverviewRange,
  metrics: readonly OverviewNumberMetric[],
  { enabled = true }: Options = {},
) {
  const { projectId, dateFrom, dateTo } = range
  const period = usePeriodOf(dateFrom, dateTo)
  return useQuery({
    queryKey: [...viewDataKeys.overviewNumbers({ ...range, metrics }), period ?? null],
    queryFn: ({ signal }) =>
      withSignal(signal, () => PROJECT_OVERVIEW.getNumbers(projectId, dateFrom, dateTo, metrics, period)),
    enabled: enabled && metrics.length > 0,
  })
}

export function useOverviewJourney(range: OverviewRange) {
  const { projectId, dateFrom, dateTo } = range
  return useQuery({
    queryKey: viewDataKeys.overviewJourney(range),
    queryFn: ({ signal }) =>
      withSignal(signal, () => PROJECT_OVERVIEW.getJourney(projectId, dateFrom, dateTo)),
  })
}

export function useOverviewSubscriptions(range: OverviewRange, { enabled = true }: Options = {}) {
  const { projectId, dateFrom, dateTo } = range
  return useQuery({
    queryKey: viewDataKeys.overviewSubscriptions(range),
    queryFn: ({ signal }) =>
      withSignal(signal, () => PROJECT_OVERVIEW.getSubscriptions(projectId, dateFrom, dateTo)),
    enabled,
  })
}

export function useOverviewBestDays(range: OverviewRange, { enabled = true }: Options = {}) {
  const { projectId, dateFrom, dateTo } = range
  return useQuery({
    queryKey: viewDataKeys.overviewBestDays(range),
    queryFn: ({ signal }) =>
      withSignal(signal, () => PROJECT_OVERVIEW.getBestDays(projectId, dateFrom, dateTo)),
    enabled,
  })
}

/** All projects together. */
export function useWorkspaceTotals(dateFrom: string, dateTo: string) {
  const period = usePeriodOf(dateFrom, dateTo)
  return useQuery({
    queryKey: [...viewDataKeys.workspaceTotals(dateFrom, dateTo), period ?? null],
    queryFn: ({ signal }) =>
      withSignal(signal, () => PROJECT_OVERVIEW.getWorkspaceTotals(dateFrom, dateTo, period)),
  })
}

export function useInsights(dateFrom: string, dateTo: string, { enabled = true }: Options = {}) {
  const period = usePeriodOf(dateFrom, dateTo)
  return useQuery({
    queryKey: [...viewDataKeys.insights(dateFrom, dateTo), period ?? null],
    queryFn: ({ signal }) =>
      withSignal(signal, () => PROJECT_OVERVIEW.getInsights(dateFrom, dateTo, period)),
    staleTime: 10 * 60_000,
    enabled,
  })
}

/** The AI's morning read; asked again every few seconds while it's being written. */
export function useAiInsights() {
  return useQuery({
    queryKey: ['ai-insights'],
    queryFn: ({ signal }) => withSignal(signal, () => AI_INSIGHTS.get()),
    staleTime: 10 * 60_000,
    refetchInterval: q => (q.state.data?.status === 'running' ? 5_000 : false),
  })
}
