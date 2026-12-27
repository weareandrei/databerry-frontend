'use client'

/** Where visitors come from, by source, country or page. Only the open tab loads. */

import { useQuery } from '@tanstack/react-query'
import {
  PROJECT_OVERVIEW,
  withSignal,
  type OverviewCountry,
  type OverviewPage,
  type OverviewProviderHealth,
  type OverviewSource,
} from '@/lib/api'
import type { OverviewRange } from '@/lib/queries/overview'
import { viewDataKeys } from '@/lib/queries/viewData'

export type TrafficTab = 'sources' | 'countries' | 'pages'

interface Breakdown<T> extends OverviewProviderHealth {
  rows: T[]
  /** `null`: no Google Analytics or PostHog linked. */
  provider: 'google_analytics' | 'posthog' | null
}

function useTab<T>(
  tab: TrafficTab,
  range: OverviewRange,
  enabled: boolean,
  load: () => Promise<Breakdown<T>>,
) {
  return useQuery({
    queryKey: viewDataKeys.overviewTab(tab, range),
    queryFn: ({ signal }) => withSignal(signal, load),
    enabled,
  })
}

export function useOverviewSources(range: OverviewRange, { enabled = true } = {}) {
  const { projectId, dateFrom, dateTo } = range
  return useTab<OverviewSource>('sources', range, enabled, () =>
    PROJECT_OVERVIEW.getSources(projectId, dateFrom, dateTo).then(({ sources, ...rest }) => ({
      rows: sources,
      ...rest,
    })),
  )
}

export function useTrafficBreakdown(range: OverviewRange, tab: TrafficTab) {
  const { projectId, dateFrom, dateTo } = range
  const sources = useOverviewSources(range, { enabled: tab === 'sources' })
  const countries = useTab<OverviewCountry>('countries', range, tab === 'countries', () =>
    PROJECT_OVERVIEW.getCountries(projectId, dateFrom, dateTo).then(({ countries, ...rest }) => ({
      rows: countries,
      ...rest,
    })),
  )
  const pages = useTab<OverviewPage>('pages', range, tab === 'pages', () =>
    PROJECT_OVERVIEW.getPages(projectId, dateFrom, dateTo).then(({ pages, ...rest }) => ({
      rows: pages,
      ...rest,
    })),
  )
  return { sources, countries, pages }
}
