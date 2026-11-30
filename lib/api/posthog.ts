/** PostHog project lookup and view data (live value, charts, funnel, retention, users). */
import { apiFetch, tzParam } from './client'

export interface PosthogEventDefinition {
  id: string
  name: string
  volume_30_day: number | null
  computed_volume: number
  last_seen_at: string | null
  last_url: string | null
}

/** One step of a `posthog_funnel` view's result. */
export interface PosthogFunnelStep {
  name: string
  /** Cumulative — users who reached at least this step. */
  count: number
  /** 0..1; conversion from step 1. Always 1.0 for step 1. */
  conversionFromStart: number
  /** 0..1; conversion from the immediately previous step. */
  conversionFromPrev: number
}

export interface PosthogFunnelResult {
  steps: PosthogFunnelStep[]
  unavailable?: boolean
}

/** One row of a `posthog_retention` cohort heatmap. */
export interface PosthogRetentionRow {
  /** ISO date for the cohort's start day/week (UTC). */
  startDate: string
  /** Distinct users who first triggered `startEvent` in this period. */
  size: number
  /** Returned-user counts indexed by period offset. `null` = future cell. */
  returns: (number | null)[]
}

export interface PosthogRetentionResult {
  cohorts: PosthogRetentionRow[]
  /** Echoes the view's `period` config so the card labels columns correctly. */
  periodLabel: 'day' | 'week'
  unavailable?: boolean
}

/** One row of a `posthog_users` recent-users list. Mirrors backend
 *  `PosthogUserRow` 1:1 — the names match. */
export interface PosthogUserRow {
  /** PostHog `distinct_id` — opaque pseudo-identifier. */
  pseudoId: string
  /** Initial referring domain (`""` when direct/missing). */
  source: string
  /** Active-time span across pageviews in the date range. */
  sessionSec: number
  /** ISO timestamp of the last pageview in the range. */
  lastSeen: string
  /** ISO 3166-1 alpha-2 from `$geoip_country_code`. Empty when unresolved. */
  countryCode: string
  /** Display name from `$geoip_country_name`. */
  countryName: string
  /** City name from `$geoip_city_name`. */
  city: string
  /** Distinct `$session_id` count for this user in the range. */
  sessionCount: number
}

export interface PosthogUsersResult {
  users: PosthogUserRow[]
  unavailable?: boolean
}

export const posthogApi = {
  // ── PostHog ─────────────────────────────────────────────────────────────
  //
  // Lists projects accessible to a personal API key (used by the
  // create-connection picker so the user doesn't have to copy/paste a
  // numeric project ID out of the PostHog UI). POST + body — the API
  // key is sensitive and we'd rather not have it in URL access logs
  // (Vercel uses GET, but Vercel's API token surface area is smaller).

  getPosthogProjects: (apiKey: string, host: string) =>
    apiFetch<{
      projects: { id: string; name: string; organization: string | null }[]
    }>(`/posthog/connection/projects`, {
      method: 'POST',
      body: JSON.stringify({ apiKey, host }),
    }),

  getPosthogLiveValue: (
    connectionId: string,
    viewId: string,
    dateFrom?: string,
    dateTo?: string,
    tz?: string | null,
  ) =>
    apiFetch<{ value: string | null; unavailable?: boolean }>(
      `/posthog/views/live-value?connectionId=${connectionId}&viewId=${viewId}${dateFrom ? `&dateFrom=${dateFrom}&dateTo=${dateTo ?? dateFrom}` : ''}${tzParam(tz)}`,
    ),

  /**
   * Time-series for a `daily_counter` view in chart mode
   * (`config.displayMode === 'chart'`). Same wire shape as the
   * Stripe + GA chart endpoints — `<ChartWidget>` reads any of them.
   */
  getPosthogChartData: (
    connectionId: string,
    viewId: string,
    dateFrom?: string,
    dateTo?: string,
    tz?: string | null,
  ) =>
    apiFetch<{ points: { label: string; value: number }[]; unavailable?: boolean }>(
      `/posthog/views/chart-data?connectionId=${connectionId}&viewId=${viewId}${dateFrom ? `&dateFrom=${dateFrom}&dateTo=${dateTo ?? dateFrom}` : ''}${tzParam(tz)}`,
    ),

  /**
   * Ad-hoc PostHog event-count chart for the overview chart's
   * cascade-dropdown overlay. Takes `eventName` directly instead of
   * a stored view id — the picker dialog hands the name straight
   * here. Returns the same `{ points: ChartPoint[] }` shape as
   * Stripe / GA's chart-data so `useConnectionMetricSeries` can
   * merge results uniformly.
   */
  getPosthogEventChartData: (
    connectionId: string,
    eventName: string,
    dateFrom?: string,
    dateTo?: string,
    mode?: 'daily' | 'weekly' | 'monthly',
    tz?: string | null,
  ) =>
    apiFetch<{ points: { label: string; value: number }[] }>(
      `/posthog/views/event-chart-data?connectionId=${connectionId}&eventName=${encodeURIComponent(eventName)}${dateFrom ? `&dateFrom=${dateFrom}&dateTo=${dateTo ?? dateFrom}` : ''}${mode ? `&mode=${mode}` : ''}${tzParam(tz)}`,
    ),

  /** Cumulative-count funnel for a `posthog_funnel` view. */
  getPosthogFunnel: (
    connectionId: string,
    viewId: string,
    dateFrom?: string,
    dateTo?: string,
    tz?: string | null,
  ) =>
    apiFetch<PosthogFunnelResult>(
      `/posthog/views/funnel?connectionId=${connectionId}&viewId=${viewId}${dateFrom ? `&dateFrom=${dateFrom}&dateTo=${dateTo ?? dateFrom}` : ''}${tzParam(tz)}`,
    ),

  /** Cohort retention heatmap for a `posthog_retention` view. */
  getPosthogRetention: (
    connectionId: string,
    viewId: string,
    dateFrom?: string,
    dateTo?: string,
    tz?: string | null,
  ) =>
    apiFetch<PosthogRetentionResult>(
      `/posthog/views/retention?connectionId=${connectionId}&viewId=${viewId}${dateFrom ? `&dateFrom=${dateFrom}&dateTo=${dateTo ?? dateFrom}` : ''}${tzParam(tz)}`,
    ),

  /** Recent-users list for a `posthog_users` view. */
  getPosthogUsers: (
    connectionId: string,
    viewId: string,
    dateFrom?: string,
    dateTo?: string,
    tz?: string | null,
  ) =>
    apiFetch<PosthogUsersResult>(
      `/posthog/views/users?connectionId=${connectionId}&viewId=${viewId}${dateFrom ? `&dateFrom=${dateFrom}&dateTo=${dateTo ?? dateFrom}` : ''}${tzParam(tz)}`,
    ),
}
