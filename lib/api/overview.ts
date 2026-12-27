/** Project overview (composite intelligence view) and workspace totals. */
import type { ConnectionStatus } from '@/types/connection'
import type { BucketSize, DatePeriod } from '@/types/dates'
import { apiFetch } from './client'

/**
 * Health of the traffic provider an overview response was computed from.
 * Present only when that provider was actually queried (absent on e.g. the
 * Users tab on GA, or a chart without a traffic metric — treat absent as
 * "unknown / ok"). With a non-null provider:
 *   - `ok`           — connected and the data is real (it may be empty)
 *   - `needs_reauth` — connected but the credentials are dead → Reconnect
 *   - `needs_setup`  — connected but not configured → "Which Google Analytics property?" in the hub panel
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
  /** Its first day, `YYYY-MM-DD`. */
  start?: string
  total: number
  bySource: { source: string; label: string; color: string; value: number }[]
  secondary: number | null
  /** Still running, so it can't be compared with the others yet. */
  partial?: boolean
  /** Hasn't started yet: an empty column, kept so the period shows whole. */
  future?: boolean
}

export interface OverviewChartResponse extends OverviewProviderHealth {
  buckets: OverviewBucket[]
  totalPrimary: number
  totalSecondary: number | null
  primaryUnavailable?: boolean
  secondaryUnavailable?: boolean
  trafficProvider: 'google_analytics' | 'posthog' | null
}

/** Visitors and revenue of all projects together, for the top of Home. */
export interface WorkspaceTotalsResponse {
  totalVisitors: number
  totalRevenue: number
  /** Lowercase, e.g. "usd". */
  revenueCurrency?: string | null
  /** The same for as many days right before; `null` when they couldn't be read. */
  previousVisitors?: number | null
  previousRevenue?: number | null
  /** False: no Stripe anywhere, so a revenue of 0 means "unknown". */
  hasRevenueSource?: boolean
  /** Monthly recurring revenue now and when these days began; null = no Stripe or unreadable. */
  mrr?: number | null
  previousMrr?: number | null
  /** Paying subscribers now and when these days began. */
  subscribers?: number | null
  previousSubscribers?: number | null
  /** Different people who paid in these days, and in as many days before. */
  customers?: number | null
  previousCustomers?: number | null
  /** The days it was compared with. */
  previousFrom?: string
  previousTo?: string
}

export type OverviewNumberMetric =
  | 'visitors'
  | 'pageviews'
  | 'revenue'
  | 'conversion_rate'
  | 'avg_session_sec'

export interface OverviewNumber {
  value: number
  /** The same number for as many days right before; `null` when there's nothing to compare with. */
  previous: number | null
}

/** Single numbers for the top row of a project's Overview. Money in major units. */
export interface OverviewNumbersResponse extends OverviewProviderHealth {
  /** `null`: the tool this number comes from isn't connected, or failed. */
  numbers: Partial<Record<OverviewNumberMetric, OverviewNumber | null>>
  previousFrom: string
  previousTo: string
  revenueCurrency: string | null
  trafficProvider: 'google_analytics' | 'posthog' | null
}

/** How many visitors sign up, and how many of those pay. */
export interface OverviewJourneyResponse {
  visitors: number | null
  signups: number | null
  /** People who paid for the first time in the range. */
  customers: number | null
  signupEvent: string | null
  missing: ('traffic' | 'signup_event' | 'stripe')[]
}

export interface OverviewSubscriptionsResponse {
  connected: boolean
  /** Major units per month. */
  mrr: number | null
  previousMrr: number | null
  subscribers: number | null
  /** Subscriptions that ended in the range. */
  cancelled: number | null
  currency: string | null
  topCustomers: { id: string; name: string; paid: number }[]
}

export interface OverviewBestDaysResponse {
  days: { date: string; revenue: number }[]
  currency: string | null
}

/** Something that changed, worth knowing about. */
export interface OverviewInsight {
  id: string
  projectId: string
  kind: 'revenue' | 'source' | 'campaign' | 'error'
  direction: 'up' | 'down' | null
  title: string
  detail: string
  /** What to ask the agent to find out more. */
  question: string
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
  /**
   * `restricted` (spend) = the Google account may not see cost data.
   * `no_ads_link` (spend) = the GA property isn't linked to Google Ads.
   * `unmatched` (revenue) = none of the payers could be found in PostHog.
   */
  status: ConnectionStatus | 'not_connected' | 'restricted' | 'no_ads_link' | 'unmatched'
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

/** The viewer's timezone, read at call time: it can change while the app is open. */
const browserTz = () => Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC'

function query(params: Record<string, string | number | boolean>): string {
  const all = Object.entries({ ...params, tz: browserTz() })
  return new URLSearchParams(all.map(([key, value]) => [key, String(value)])).toString()
}

export const PROJECT_OVERVIEW = {
  /** `period`: what the dates were picked as, so they're compared with the same days before. */
  getWorkspaceTotals: (dateFrom: string, dateTo: string, period?: DatePeriod) =>
    apiFetch<WorkspaceTotalsResponse>(
      `/project-overview/workspace-totals?${query({ dateFrom, dateTo, withPrevious: true, ...(period && { period }) })}`,
    ),

  getNumbers: (
    projectId: string,
    dateFrom: string,
    dateTo: string,
    metrics: readonly OverviewNumberMetric[],
    period?: DatePeriod,
  ) =>
    apiFetch<OverviewNumbersResponse>(
      `/project-overview/numbers?${query({ projectId, dateFrom, dateTo, metrics: metrics.join(','), ...(period && { period }) })}`,
    ),

  getJourney: (projectId: string, dateFrom: string, dateTo: string) =>
    apiFetch<OverviewJourneyResponse>(
      `/project-overview/journey?${query({ projectId, dateFrom, dateTo })}`,
    ),

  getSubscriptions: (projectId: string, dateFrom: string, dateTo: string) =>
    apiFetch<OverviewSubscriptionsResponse>(
      `/project-overview/subscriptions?${query({ projectId, dateFrom, dateTo })}`,
    ),

  getBestDays: (projectId: string, dateFrom: string, dateTo: string, limit = 3) =>
    apiFetch<OverviewBestDaysResponse>(
      `/project-overview/best-days?${query({ projectId, dateFrom, dateTo, limit })}`,
    ),

  /** What changed lately, across all projects. */
  getInsights: (dateFrom: string, dateTo: string, period?: DatePeriod) =>
    apiFetch<{ insights: OverviewInsight[] }>(
      `/project-overview/insights?${query({ dateFrom, dateTo, ...(period && { period }) })}`,
    ),

  getChart: (
    projectId: string,
    dateFrom: string,
    dateTo: string,
    bucketSize: BucketSize,
    primaryMetric: 'visitors' | 'pageviews' | 'conversions' | 'revenue',
    secondaryMetric: 'conversion_rate' | 'bounce_rate' | 'avg_session_sec' | 'revenue' | null,
  ) =>
    apiFetch<OverviewChartResponse>(
      `/project-overview/chart?projectId=${projectId}&dateFrom=${dateFrom}&dateTo=${dateTo}&bucketSize=${bucketSize}&primaryMetric=${primaryMetric}&secondaryMetric=${secondaryMetric ?? 'none'}&tz=${encodeURIComponent(browserTz())}`,
    ),

  // Default 100 — the panel paginates client-side, so we fetch a generous
  // batch and flip pages locally rather than round-tripping per page.
  //
  // `tz` rides along (browser-resolved, same as the chart) so the
  // panel's date window matches the chart's — these used to default
  // to UTC server-side while the chart bucketed in the user's tz,
  // which made "today's" totals disagree between the two surfaces.
  getSources: (projectId: string, dateFrom: string, dateTo: string, limit = 100) =>
    apiFetch<OverviewSourcesResponse>(
      `/project-overview/sources?projectId=${projectId}&dateFrom=${dateFrom}&dateTo=${dateTo}&limit=${limit}&tz=${encodeURIComponent(browserTz())}`,
    ),

  getUsers: (projectId: string, dateFrom: string, dateTo: string, limit = 100) =>
    apiFetch<OverviewUsersResponse>(
      `/project-overview/users?projectId=${projectId}&dateFrom=${dateFrom}&dateTo=${dateTo}&limit=${limit}&tz=${encodeURIComponent(browserTz())}`,
    ),

  getCountries: (projectId: string, dateFrom: string, dateTo: string, limit = 50) =>
    apiFetch<OverviewCountriesResponse>(
      `/project-overview/countries?projectId=${projectId}&dateFrom=${dateFrom}&dateTo=${dateTo}&limit=${limit}&tz=${encodeURIComponent(browserTz())}`,
    ),

  /** Top pages by pageview count — the panel's "Pages" tab. */
  getPages: (projectId: string, dateFrom: string, dateTo: string, limit = 50) =>
    apiFetch<OverviewPagesResponse>(
      `/project-overview/pages?projectId=${projectId}&dateFrom=${dateFrom}&dateTo=${dateTo}&limit=${limit}&tz=${encodeURIComponent(browserTz())}`,
    ),

  /** Ad spend, visitors and revenue per campaign. */
  getCampaigns: (projectId: string, dateFrom: string, dateTo: string) =>
    apiFetch<OverviewCampaignsResponse>(
      `/project-overview/campaigns?projectId=${projectId}&dateFrom=${dateFrom}&dateTo=${dateTo}&tz=${encodeURIComponent(browserTz())}`,
    ),

  getConversionEvents: (connectionId: string) =>
    apiFetch<{ events: { name: string }[] }>(
      `/project-overview/conversion-events?connectionId=${connectionId}`,
    ),
}
