/** Metric option lists and connection-metric lookups shared by the overview chart's pickers. */
import type {
  ConnectionMetricRef,
  OverviewPrimaryMetric,
  OverviewSecondaryMetric,
} from '@/types/widget'

export const PRIMARY_OPTIONS: { value: OverviewPrimaryMetric | null; label: string }[] = [
  // `null` = explicitly-empty primary — the placeholder a chart
  // starts with when it was created without a traffic tool
  // connected. Listed so the trigger resolves a label for it (and
  // the user can deliberately blank the axis).
  { value: null, label: 'Select metric' },
  { value: 'visitors', label: 'Visitors' },
  { value: 'pageviews', label: 'Page views' },
  { value: 'conversions', label: 'Conversions' },
  { value: 'revenue', label: 'Revenue' },
]

export const SECONDARY_OPTIONS: { value: OverviewSecondaryMetric; label: string }[] = [
  { value: null, label: 'None' },
  { value: 'conversion_rate', label: 'Conversion rate' },
  { value: 'bounce_rate', label: 'Bounce rate' },
  { value: 'avg_session_sec', label: 'Avg. session' },
  { value: 'revenue', label: 'Revenue' },
]

// ── Connection-sourced metric options ───────────────────────────────────
//
// Below the predefined options, the dropdown shows a submenu per
// connection type (Stripe / GA / PostHog). Selecting an option pulls
// the metric from THAT connection. This is the "any data vs any data"
// feature — the predefined options above can only express the metrics
// we hard-coded in the project-overview endpoint; the connection
// options below let the user wire any metric exposed by their
// integrations into either axis.
//
// `type` identifies the provider whose chart-data endpoint we'd hit.
// `viewType` is the metric within that provider (matches existing
// view-type identifiers like `stripe_gross`, `ga_users_today`).
//
// PostHog `daily_counter` (event count) needs an event-name picker
// step before it can be plotted — for v1 of the cascade UI it shows
// a "needs configuration" toast. Stripe + GA work end-to-end as soon
// as the data path lands next turn.
export interface ConnectionMetricOption {
  type: 'stripe' | 'google_analytics' | 'posthog'
  viewType: string
  label: string
  needsEventPicker?: boolean
}

// View types whose values are denominated in dollars (vs raw counts).
// Used to flip the connection-metric override's display formatter from
// "1,234" → "$1,234" in tooltips + axis ticks. Kept in sync with
// `STRIPE_CENTS_VIEW_TYPES` over in `useConnectionMetricSeries` — that
// hook divides by 100 at the wire boundary so by the time values reach
// the chart they're already in dollars, this set just controls the
// presentation.
export const CURRENCY_CONNECTION_VIEW_TYPES = new Set(['stripe_gross', 'stripe_mrr'])

/**
 * Resolves a `ConnectionMetricRef` into the display label + currency
 * flag the chart needs. Looks the label up in
 * `CONNECTION_METRIC_GROUPS` (the canonical source of truth for what
 * a connection-metric view-type is called in the UI), and pairs it
 * with the currency check above. Returns `null` for an empty ref so
 * callers can write `derive(...) ?? null`-style fallbacks cleanly.
 *
 * PostHog special case: when the ref carries an `eventName`, that's
 * the specific user-selected event (e.g. "Project submitted") — show
 * it instead of the generic "Event count" group label. Mirrors how
 * the standalone PostHog value tile reads, so the user sees the same
 * identifier everywhere their event is plotted.
 */
export function connectionDisplay(
  ref: ConnectionMetricRef | null | undefined,
): { label: string; isCurrency: boolean } | null {
  if (!ref) return null
  if (ref.connectionType === 'posthog' && ref.eventName) {
    return { label: ref.eventName, isCurrency: false }
  }
  const label =
    CONNECTION_METRIC_GROUPS.flatMap(g => g.options).find(o => o.viewType === ref.viewType)
      ?.label ?? ref.viewType
  return { label, isCurrency: CURRENCY_CONNECTION_VIEW_TYPES.has(ref.viewType) }
}

export const CONNECTION_METRIC_GROUPS: {
  type: ConnectionMetricOption['type']
  label: string
  options: ConnectionMetricOption[]
}[] = [
  {
    type: 'stripe',
    label: 'Stripe',
    options: [{ type: 'stripe', viewType: 'stripe_gross', label: 'Gross Volume' }],
  },
  {
    type: 'google_analytics',
    label: 'Google Analytics',
    options: [
      { type: 'google_analytics', viewType: 'ga_users_today', label: 'Users' },
      { type: 'google_analytics', viewType: 'ga_sessions_today', label: 'Sessions' },
      { type: 'google_analytics', viewType: 'ga_pageviews_today', label: 'Page views' },
    ],
  },
  {
    type: 'posthog',
    label: 'PostHog',
    options: [
      { type: 'posthog', viewType: 'daily_counter', label: 'Event count', needsEventPicker: true },
    ],
  },
]
