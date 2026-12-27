'use client'

/**
 * `useConnectionMetricSeries` — fetches a `ChartPoint[]` series for a
 * single connection-sourced metric (Stripe Gross Volume, GA Users,
 * etc.) so the overview chart can overlay it on its existing primary
 * bars.
 *
 * Routes by `connectionType` to the per-provider chart-data endpoint
 * the integration already exposes (no new backend code — these
 * endpoints already power the standalone tiles in the dashboard;
 * we're just calling them from a different surface).
 *
 * Wire shape it returns: `{ label, value }[]`. The OverviewChart
 * caller index-aligns these with its own bucket list — both
 * requests use the same `mode + dateFrom + dateTo`, so the bucket
 * COUNT is identical and a positional merge holds. This is the "B1"
 * pragmatic path we picked over the canonical-grid contract for v1;
 * see `backend/src/common/chart-grid.ts` for the eventual
 * keyspace-join replacement (Phase 3.0b/c).
 *
 * PostHog's `daily_counter` is intentionally NOT routed here — its
 * per-provider chart endpoint requires a stored `viewId`, not a
 * connectionId + viewType. The cascade UI surfaces it but the
 * onSelect handler short-circuits with a "needs event picker" hint;
 * full integration lands once we add a PostHog-specific event-name
 * sub-flow inside the dropdown.
 */

import { useQuery } from '@tanstack/react-query'
import { ALGORITHM, withSignal } from '@/lib/api'
import { viewDataKeys } from '@/lib/queries/viewData'
import type { ConnectionMetricRef } from '@/types/widget'
import type { BucketSize } from '@/types/dates'
import { groupDays } from '@/utils/buckets'

/**
 * Stripe view types that return currency values in CENTS from the
 * upstream API (per Stripe's convention — `charge.amount` is always
 * the smallest currency unit). The OverviewChart formats secondary
 * values as dollars; if we passed cents through, a $246 charge
 * would render as "$24,600.00". Converted at the hook boundary so
 * the rest of the data path stays in canonical "dollars-as-floats".
 *
 * Aligns with the existing predefined-revenue path on the backend
 * (`project-overview.service.ts` divides Stripe values by 100
 * before stuffing them into `bySecondary[]`) — both sources now
 * agree on "secondary in dollars" as the wire contract.
 */
const STRIPE_CENTS_VIEW_TYPES = new Set(['stripe_gross', 'stripe_mrr'])

export interface ConnectionSeriesPoint {
  label: string
  value: number
}

export interface ConnectionSeriesResource {
  /** Series points if the fetch succeeded; `null` while loading or on error. */
  points: ConnectionSeriesPoint[] | null
  /** For the whole range; people are counted once, so it can be less than the points add up to. */
  total: number | null
  loading: boolean
  error: string | null
  /** Fetch again; does nothing while the metric isn't in use. */
  refresh: () => void
}

interface Opts {
  metric: ConnectionMetricRef | null | undefined
  dateFrom: string
  dateTo: string
  bucketSize: BucketSize
  tz?: string | null
  /** Skip the fetch entirely — used when a parent gates the
   *  resource (e.g. the chart's data hook only wants the connection
   *  series when the predefined metric isn't already in use). */
  enabled?: boolean
}

/**
 * Route by provider. Stripe Connect and Stripe Manual share the same
 * chart endpoint — both stored under `connections_stripe*` and surfaced
 * via `/stripe/views/chart-data`. PostHog uses the dedicated
 * `event-chart-data` endpoint which takes the event name directly (no
 * stored viewId needed for an ad-hoc cascade pick); the `eventName` on
 * the metric ref is filled by `<PosthogEventPickerDialog>` before the ref
 * is committed.
 */
async function fetchSeries(
  metric: ConnectionMetricRef,
  dateFrom: string,
  dateTo: string,
  bucketSize: BucketSize,
  tz: string | null,
): Promise<ConnectionSeriesPoint[]> {
  let res: { points: { label: string; value: number }[]; unavailable?: boolean }
  if (metric.connectionType === 'google_analytics') {
    res = await ALGORITHM.getGoogleAnalyticsChartData(
      metric.connectionId,
      metric.viewType,
      dateFrom,
      dateTo,
      bucketSize,
      tz,
    )
  } else if (metric.connectionType === 'posthog') {
    if (!metric.eventName) {
      // The picker dialog should always set this before persisting the
      // ref — if we get here, something committed an incomplete ref.
      // Surface as error so the chart shows a clear "no overlay" state
      // rather than rendering an empty line.
      throw new Error('PostHog metric is missing its event name — re-pick it from the dropdown.')
    }
    res = await ALGORITHM.getPosthogEventChartData(
      metric.connectionId,
      metric.eventName,
      dateFrom,
      dateTo,
      tz,
    )
  } else {
    res = await ALGORITHM.getStripeManualChartData(
      metric.connectionId,
      metric.viewType,
      dateFrom,
      dateTo,
      tz,
    )
  }

  // GA's response includes an `unavailable: true` soft-failure signal
  // (e.g. property scope revoked); Stripe's doesn't.
  if (res.unavailable) return []
  // Stripe currency metrics arrive in cents; convert here so downstream
  // display logic (which assumes dollars) renders correctly. See
  // STRIPE_CENTS_VIEW_TYPES at the top.
  const needsCentsConversion =
    (metric.connectionType === 'stripe' || metric.connectionType === 'stripe_manual') &&
    STRIPE_CENTS_VIEW_TYPES.has(metric.viewType)
  const points = needsCentsConversion
    ? res.points.map(p => ({ ...p, value: p.value / 100 }))
    : res.points
  // Google Analytics already answers in these columns; the others per day.
  return metric.connectionType === 'google_analytics'
    ? points
    : groupDays(points, bucketSize, { from: dateFrom, to: dateTo })
}

async function fetchSeriesWithTotal(...args: Parameters<typeof fetchSeries>) {
  const [metric, dateFrom, dateTo, , tz] = args
  const [points, people] = await Promise.all([
    fetchSeries(...args),
    metric.viewType === 'ga_users_today'
      ? ALGORITHM.getGoogleAnalyticsLiveValue(metric.connectionId, metric.viewType, dateFrom, dateTo, tz)
          .then(({ value }) => (value === null ? null : Number(value.replace(/,/g, ''))))
          .catch(() => null)
      : null,
  ])
  const sum = points.reduce((n, p) => n + (p.value ?? 0), 0)
  return { points, total: people !== null && Number.isFinite(people) ? people : sum }
}

export function useConnectionMetricSeries(opts: Opts): ConnectionSeriesResource {
  const { metric, dateFrom, dateTo, bucketSize, tz = null, enabled = true } = opts

  // Serialise the metric ref for the query key — refs are tiny, and the
  // object itself changes identity every render.
  const metricKey = metric ? JSON.stringify(metric) : 'none'
  const active = enabled && !!metric

  const query = useQuery({
    queryKey: viewDataKeys.connectionSeries({ metricKey, dateFrom, dateTo, bucketSize, tz }),
    queryFn: ({ signal }) =>
      withSignal(signal, () => fetchSeriesWithTotal(metric!, dateFrom, dateTo, bucketSize, tz)),
    enabled: active,
  })

  const refresh = () => {
    if (active) void query.refetch()
  }

  if (!active) return { points: null, total: null, loading: false, error: null, refresh }
  const failed = query.isError && !query.isFetching
  return {
    points: failed ? null : (query.data?.points ?? null),
    total: failed ? null : (query.data?.total ?? null),
    loading: query.isFetching,
    error: failed
      ? query.error instanceof Error
        ? query.error.message
        : 'Failed to fetch metric'
      : null,
    refresh,
  }
}
