'use client'

/**
 * Data hook for `<OverviewSourcesWidget>`.
 *
 * Fetches the two tabs' data — top-traffic-sources +
 * top-countries — for a given project + date range.
 *
 * Original implementation lived inside `<OverviewSourcesWidget>`
 * with a lazy-on-first-tab-activation pattern (each tab fetched only
 * when first activated). We hoist that logic out here for the same
 * reason as `useOverviewChartData`: the demo's `<DemoProjectView>`
 * needs to render the same tile component with static mock data and
 * no API calls.
 *
 * The lazy pattern is preserved — `tab` is passed in by the caller
 * (component owns its own tab state), and the hook only fetches the
 * active tab plus refetches when `refreshSources` / `refreshCountries`
 * is called for that tab. Switching tabs back to a previously-fetched
 * one re-uses cached data (one query per tab + project + range in the
 * shared cache, `viewDataKeys.overviewTab`).
 *
 * The old "Users" tab was retired in favour of "Countries" — a more
 * scannable rollup that doesn't require PostHog person-identification
 * to be meaningful. The standalone per-user list still exists as the
 * `posthog_users` view type for users who want per-visitor depth.
 */
import { useCallback } from 'react'
import { useQuery } from '@tanstack/react-query'
import {
  PROJECT_OVERVIEW,
  withSignal,
  type OverviewSource,
  type OverviewCountry,
  type OverviewPage,
  type OverviewProviderHealth,
} from '@/lib/api'
import { viewDataKeys } from '@/lib/queries/viewData'

/** `searches` fetches nothing here — that tab loads its own data. */
type Tab = 'sources' | 'countries' | 'pages' | 'searches'

export interface OverviewSourcesTabState<T> {
  data: T | null
  loading: boolean
  error: string | null
  /** True once a fetch has at least been attempted. */
  fetched: boolean
  /** Health of the connected provider (absent = not queried / unknown —
   *  treat as ok). See `OverviewProviderHealth`. */
  providerStatus?: OverviewProviderHealth['providerStatus']
  providerConnectionId?: string
}

export interface OverviewSourcesListTabState extends OverviewSourcesTabState<OverviewSource[]> {
  /** `null` = no traffic provider connected; a connected provider with
   *  no traffic reports its type here so the panel can show a "no
   *  traffic yet" state instead of the "connect a tool" CTA. */
  provider?: 'google_analytics' | 'posthog' | null
}

export interface OverviewCountriesTabState extends OverviewSourcesTabState<OverviewCountry[]> {
  /** Backend tells us why the list is empty (GA unsupported, etc.). */
  provider?: 'google_analytics' | 'posthog' | null
}

export interface OverviewPagesTabState extends OverviewSourcesTabState<OverviewPage[]> {
  /** `null` = no traffic provider connected. */
  provider?: 'google_analytics' | 'posthog' | null
}

export interface OverviewSourcesDataResource {
  sources: OverviewSourcesListTabState
  countries: OverviewCountriesTabState
  pages: OverviewPagesTabState
  refreshSources: () => void
  refreshCountries: () => void
  refreshPages: () => void
}

interface UseOverviewSourcesDataOpts {
  tab: Tab
  dateFrom: string
  dateTo: string
}

type Provider = 'google_analytics' | 'posthog' | null

interface TabPayload<T> extends OverviewProviderHealth {
  data: T
  provider: Provider
}

/**
 * One tab's query — enabled only while that tab is the active one, so
 * the lazy-on-first-activation behaviour is preserved.
 */
function useOverviewTab<T>(
  tab: Exclude<Tab, 'searches'>,
  active: boolean,
  params: { projectId: string; dateFrom: string; dateTo: string },
  fetchTab: () => Promise<TabPayload<T>>,
  fallbackError: string,
) {
  const query = useQuery({
    queryKey: viewDataKeys.overviewTab(tab, params),
    queryFn: ({ signal }) => withSignal(signal, fetchTab),
    enabled: active,
  })

  const { refetch } = query
  const refresh = useCallback(() => {
    void refetch()
  }, [refetch])

  const failed = query.isError && !query.isFetching
  const state = {
    data: failed ? null : (query.data?.data ?? null),
    loading: query.isFetching,
    error: failed
      ? query.error instanceof Error
        ? query.error.message
        : fallbackError
      : null,
    provider: failed ? undefined : query.data?.provider,
    providerStatus: failed ? undefined : query.data?.providerStatus,
    providerConnectionId: failed ? undefined : query.data?.providerConnectionId,
    fetched: query.data !== undefined || query.isError,
  }
  return { state, refresh }
}

export function useOverviewSourcesData(
  projectId: string,
  opts: UseOverviewSourcesDataOpts,
): OverviewSourcesDataResource {
  const { tab, dateFrom, dateTo } = opts
  const params = { projectId, dateFrom, dateTo }

  const sources = useOverviewTab<OverviewSource[]>(
    'sources',
    tab === 'sources',
    params,
    () =>
      PROJECT_OVERVIEW.getSources(projectId, dateFrom, dateTo).then(res => ({
        data: res.sources,
        provider: res.provider,
        providerStatus: res.providerStatus,
        providerConnectionId: res.providerConnectionId,
      })),
    'Failed to load sources',
  )
  const countries = useOverviewTab<OverviewCountry[]>(
    'countries',
    tab === 'countries',
    params,
    () =>
      PROJECT_OVERVIEW.getCountries(projectId, dateFrom, dateTo, 50).then(res => ({
        data: res.countries,
        provider: res.provider,
        providerStatus: res.providerStatus,
        providerConnectionId: res.providerConnectionId,
      })),
    'Failed to load countries',
  )
  const pages = useOverviewTab<OverviewPage[]>(
    'pages',
    tab === 'pages',
    params,
    () =>
      PROJECT_OVERVIEW.getPages(projectId, dateFrom, dateTo, 50).then(res => ({
        data: res.pages,
        provider: res.provider,
        providerStatus: res.providerStatus,
        providerConnectionId: res.providerConnectionId,
      })),
    'Failed to load pages',
  )

  return {
    sources: sources.state,
    countries: countries.state,
    pages: pages.state,
    refreshSources: sources.refresh,
    refreshCountries: countries.refresh,
    refreshPages: pages.refresh,
  }
}
