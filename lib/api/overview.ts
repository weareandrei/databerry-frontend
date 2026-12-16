/** Project overview (composite intelligence view) and workspace totals. */
import type { ConnectionStatus } from '@/types/connection'
import { apiFetch } from './client'

/**
 * Health of the traffic provider an overview response was computed from.
 * Present only when that provider was actually queried (absent on e.g. the
 * Users tab on GA, or a chart without a traffic metric — treat absent as
 * "unknown / ok"). With a non-null provider:
 *   - `ok`           — connected and the data is real (it may be empty)
 *   - `needs_reauth` — connected but the credentials are dead → Reconnect
 *   - `needs_setup`  — connected but not configured → GA property picker
 *   - `error`        — the provider failed → "couldn't load, try later"
 */
export interface OverviewProviderHealth {
  providerStatus?: ConnectionStatus
  /** The connection the provider data came from (target for Reconnect / setup). */
  providerConnectionId?: string
}

// ─────────────────────────────────────────────────────────────────────────────
// Project Overview (composite intelligence view)
// ─────────────────────────────────────────────────────────────────────────────

export interface OverviewBucket {
  label: string
  total: number
  bySource: { source: string; label: string; color: string; value: number }[]
  secondary: number | null
}

export interface OverviewChartResponse extends OverviewProviderHealth {
  buckets: OverviewBucket[]
  totalPrimary: number
  totalSecondary: number | null
  primaryUnavailable?: boolean
  secondaryUnavailable?: boolean
  trafficProvider: 'google_analytics' | 'posthog' | null
}

/** Hub home greeting — all-projects visitors + revenue for the range. */
export interface WorkspaceTotalsResponse {
  totalVisitors: number
  totalRevenue: number
}

export interface OverviewSource {
  source: string
  label: string
  color: string
  visitors: number
  share: number
}

export interface OverviewSourcesResponse extends OverviewProviderHealth {
  sources: OverviewSource[]
  /** `null` = no traffic provider connected (as opposed to a connected
   *  provider that simply recorded no traffic for the range). Mirrors
   *  the provider field on the countries/pages responses so the panel
   *  can pick the right empty state. */
  provider: 'google_analytics' | 'posthog' | null
}

export interface OverviewUser {
  pseudoId: string
  source: string
  label: string
  color: string
  sessionSec: number
  lastSeen: string
}

export interface OverviewUsersResponse extends OverviewProviderHealth {
  users: OverviewUser[]
  provider: 'google_analytics' | 'posthog' | null
}

export interface OverviewCountry {
  /** ISO 3166-1 alpha-2 (e.g. 'US', 'GB'). Stable key + flag input. */
  countryCode: string
  /** Display name; may be empty when PostHog didn't denormalise it. */
  countryName: string
  visitors: number
  /** 0–1, precomputed server-side. */
  share: number
}

export interface OverviewCountriesResponse extends OverviewProviderHealth {
  countries: OverviewCountry[]
  /** Same provider-routing semantics as `OverviewUsersResponse`. */
  provider: 'google_analytics' | 'posthog' | null
}

/**
 * One row of the overview panel's Pages tab. `pageviews` is the
 * headline metric (how many pages were viewed, regardless of who);
 * `visitors` = unique people who viewed the path. `share` is
 * pageview-based, 0–1, precomputed server-side.
 */
export interface OverviewPage {
  path: string
  pageviews: number
  visitors: number
  share: number
}

export interface OverviewPagesResponse extends OverviewProviderHealth {
  pages: OverviewPage[]
  /** Pages are supported on BOTH providers (GA `pagePath`, PostHog
   *  `$pathname`); `null` = no traffic provider connected. */
  provider: 'google_analytics' | 'posthog' | null
}

export interface OverviewCampaign {
  key: string
  name: string
  /** Money is in major units (12.34). `null` = not available for this row. */
  spend: number | null
  clicks: number | null
  visitors: number | null
  customers: number | null
  revenue: number | null
}

interface CampaignSource {
  connectionId: string | null
  /** `restricted` (spend only) = the Google account may not see cost data. */
  status: ConnectionStatus | 'not_connected' | 'restricted'
}

export interface OverviewCampaignsResponse {
  campaigns: OverviewCampaign[]
  /** `adRevenue` = revenue of the campaigns that have a spend. */
  totals: { spend: number | null; revenue: number | null; adRevenue: number | null }
  /** Payers who came some other way. */
  noCampaign: { customers: number; revenue: number } | null
  /** Payers whose visit we couldn't find, so their campaign is unknown. */
  unlinked: { customers: number; revenue: number } | null
  spendCurrency: string | null
  revenueCurrency: string | null
  sources: {
    spend: CampaignSource
    visitors: CampaignSource & { provider: 'google_analytics' | 'posthog' | null }
    revenue: CampaignSource
  }
}

export const PROJECT_OVERVIEW = {
  getWorkspaceTotals: (dateFrom: string, dateTo: string) => {
    const tz = Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC'
    return apiFetch<WorkspaceTotalsResponse>(
      `/project-overview/workspace-totals?dateFrom=${dateFrom}&dateTo=${dateTo}&tz=${encodeURIComponent(tz)}`,
    )
  },

  getChart: (
    projectId: string,
    dateFrom: string,
    dateTo: string,
    mode: 'daily' | 'weekly' | 'monthly',
    primaryMetric: 'visitors' | 'pageviews' | 'conversions' | 'revenue',
    secondaryMetric: 'conversion_rate' | 'bounce_rate' | 'avg_session_sec' | 'revenue' | null,
  ) => {
    // Resolve tz at call-time, not module-load time, so a user who changes
    // their OS timezone mid-session sees the next refetch reflect the new
    // tz without a hard reload. Falls back to 'UTC' on the (rare) browser
    // that doesn't expose a resolved timeZone.
    const tz = Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC'
    return apiFetch<OverviewChartResponse>(
      `/project-overview/chart?projectId=${projectId}&dateFrom=${dateFrom}&dateTo=${dateTo}&mode=${mode}&primaryMetric=${primaryMetric}&secondaryMetric=${secondaryMetric ?? 'none'}&tz=${encodeURIComponent(tz)}`,
    )
  },

  // Default 100 — the panel paginates client-side, so we fetch a generous
  // batch and flip pages locally rather than round-tripping per page.
  //
  // `tz` rides along (browser-resolved, same as the chart) so the
  // panel's date window matches the chart's — these used to default
  // to UTC server-side while the chart bucketed in the user's tz,
  // which made "today's" totals disagree between the two surfaces.
  getSources: (projectId: string, dateFrom: string, dateTo: string, limit = 100) => {
    const tz = Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC'
    return apiFetch<OverviewSourcesResponse>(
      `/project-overview/sources?projectId=${projectId}&dateFrom=${dateFrom}&dateTo=${dateTo}&limit=${limit}&tz=${encodeURIComponent(tz)}`,
    )
  },

  getUsers: (projectId: string, dateFrom: string, dateTo: string, limit = 100) => {
    const tz = Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC'
    return apiFetch<OverviewUsersResponse>(
      `/project-overview/users?projectId=${projectId}&dateFrom=${dateFrom}&dateTo=${dateTo}&limit=${limit}&tz=${encodeURIComponent(tz)}`,
    )
  },

  getCountries: (projectId: string, dateFrom: string, dateTo: string, limit = 50) => {
    const tz = Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC'
    return apiFetch<OverviewCountriesResponse>(
      `/project-overview/countries?projectId=${projectId}&dateFrom=${dateFrom}&dateTo=${dateTo}&limit=${limit}&tz=${encodeURIComponent(tz)}`,
    )
  },

  /** Top pages by pageview count — the panel's "Pages" tab. */
  getPages: (projectId: string, dateFrom: string, dateTo: string, limit = 50) => {
    const tz = Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC'
    return apiFetch<OverviewPagesResponse>(
      `/project-overview/pages?projectId=${projectId}&dateFrom=${dateFrom}&dateTo=${dateTo}&limit=${limit}&tz=${encodeURIComponent(tz)}`,
    )
  },

  /** Ad spend, visitors and revenue per campaign. */
  getCampaigns: (projectId: string, dateFrom: string, dateTo: string) => {
    const tz = Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC'
    return apiFetch<OverviewCampaignsResponse>(
      `/project-overview/campaigns?projectId=${projectId}&dateFrom=${dateFrom}&dateTo=${dateTo}&tz=${encodeURIComponent(tz)}`,
    )
  },

  getConversionEvents: (connectionId: string) =>
    apiFetch<{ events: { name: string }[] }>(
      `/project-overview/conversion-events?connectionId=${connectionId}`,
    ),
}
