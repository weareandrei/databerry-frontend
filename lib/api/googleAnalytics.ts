/** Google Analytics OAuth, property selection and view data. */
import type { BucketSize } from '@/types/dates'
import { apiFetch, tzParam } from './client'
import { oauthStartQuery, type OAuthStartOptions } from './oauthStart'

export interface GAProperty {
  id: string
  name: string
  displayName: string
}

export const googleAnalyticsApi = {
  // ── Google Analytics ─────────────────────────────────────────────────────

  getGoogleAnalyticsOAuthUrl: (opts?: OAuthStartOptions) =>
    apiFetch<{ url: string }>(`/google-analytics/oauth/start${oauthStartQuery(opts)}`),

  getGoogleAnalyticsProperties: (connectionId: string) =>
    apiFetch<{ properties: GAProperty[] }>(
      `/google-analytics/properties?connectionId=${connectionId}`,
    ),

  saveGoogleAnalyticsProperty: (connectionId: string, propertyId: string) =>
    apiFetch<{ ok: boolean }>(`/google-analytics/property?connectionId=${connectionId}`, {
      method: 'PATCH',
      body: JSON.stringify({ propertyId }),
    }),

  getGoogleAnalyticsLiveValue: (
    connectionId: string,
    viewType: string,
    dateFrom?: string,
    dateTo?: string,
    tz?: string | null,
  ) =>
    apiFetch<{ value: string | null; unavailable?: boolean }>(
      `/google-analytics/views/live-value?connectionId=${connectionId}&viewType=${viewType}${dateFrom ? `&dateFrom=${dateFrom}&dateTo=${dateTo ?? dateFrom}` : ''}${tzParam(tz)}`,
    ),

  /**
   * One point per day, week or month for `ga_users_today` / `ga_sessions_today`
   * / `ga_pageviews_today` views shown as a chart. Users are counted once per
   * column, so they can't be added up here from days.
   * Wire shape matches `getStripeManualChartData` so `<ChartWidget>`
   * accepts both interchangeably.
   */
  getGoogleAnalyticsChartData: (
    connectionId: string,
    viewType: string,
    dateFrom: string,
    dateTo: string,
    bucketSize: BucketSize,
    tz?: string | null,
  ) =>
    apiFetch<{ points: { label: string; value: number }[]; unavailable?: boolean }>(
      `/google-analytics/views/chart-data?connectionId=${connectionId}&viewType=${viewType}&dateFrom=${dateFrom}&dateTo=${dateTo}&bucketSize=${bucketSize}${tzParam(tz)}`,
    ),
}
