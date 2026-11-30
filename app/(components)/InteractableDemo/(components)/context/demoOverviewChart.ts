/** Builds the demo's `OverviewChartResponse` and PostHog event catalogue from the CSV time series. */
import { SOURCE_STYLE } from '@/constants/trafficSources'
import type { OverviewChartResponse, PosthogEventDefinition } from '@/lib/api'
import type { OverviewPrimaryMetric, OverviewSecondaryMetric } from '@/types/widget'
import { groupRowsByGranularity, rowsInRange, type DemoTimeSeriesRow } from './demoTimeSeries'
import type { DemoGlobalDate } from './demoContextTypes'

// Per-source colours — pulled from `trafficSources.ts`'s `SOURCE_STYLE`
// table at module load so we don't duplicate brand colours. Every key
// here is also a real production source key, so the demo's chart
// renders with the same colour the real dashboard would use for the
// same source. `SOURCE_STYLE` lookups can theoretically be undefined
// for an unknown key; the fallback `''` would render an empty colour
// (recharts then defaults to its own palette), but in practice every
// key below is in `SOURCE_STYLE` — the `??` is belt-and-braces.
const SOURCE_COLOR = (key: string): string => SOURCE_STYLE[key]?.color ?? ''

/**
 * Build an `OverviewChartResponse` for a project from the CSV rows
 * inside the selected range. Granularity is auto-picked by
 * `groupRowsByGranularity` so a 30-day range collapses to ~5 weekly
 * buckets instead of 30 cramped daily ones — readable at any range
 * size without the user having to tweak a "bucket size" knob.
 *
 * Within each bucket, source breakdowns sum across the bucket's
 * rows (e.g. weekly bucket = 7 days of organic visitors summed).
 * The secondary metric (`acme_conversion_pct`) averages across the
 * bucket, since it's a rate not a count.
 *
 * Wire shape stays identical to what the real backend produces, so
 * `<OverviewChartWidget>` consumes this verbatim.
 */
/**
 * Per-day source values for a given project. Always returned in the
 * project's canonical source order so callers can iterate without
 * worrying about Side vs Acme having different sets.
 */
interface DaySources {
  total: number
  sources: { key: string; label: string; value: number }[]
}

function visitorsForDay(r: DemoTimeSeriesRow, projectId: string): DaySources {
  if (projectId === 'proj-acme') {
    const organic = r.acme_visitors_organic
    const direct = r.acme_visitors_direct
    const reddit = r.acme_visitors_reddit
    const x = r.acme_visitors_x
    const producthunt = r.acme_visitors_producthunt
    return {
      total: organic + direct + reddit + x + producthunt,
      sources: [
        { key: 'organic', label: 'Organic', value: organic },
        { key: 'direct', label: 'Direct', value: direct },
        { key: 'reddit', label: 'Reddit', value: reddit },
        { key: 'x', label: 'x.com', value: x },
        { key: 'producthunt', label: 'ProductHunt', value: producthunt },
      ],
    }
  }
  // proj-side
  const organic = r.side_visitors_organic
  const direct = r.side_visitors_direct
  const reddit = r.side_visitors_reddit
  return {
    total: organic + direct + reddit,
    sources: [
      { key: 'organic', label: 'Organic', value: organic },
      { key: 'direct', label: 'Direct', value: direct },
      { key: 'reddit', label: 'Reddit', value: reddit },
    ],
  }
}

/**
 * Per-day primary metric value. The CSV only carries per-source data
 * for `visitors`; the other three primaries (pageviews / conversions /
 * revenue) get a single per-day total that the chart distributes
 * across sources proportionally to the visitor split.
 *
 * Why distribute proportionally instead of leaving the bar
 * un-stacked: keeping the same visual stack shape across primary
 * choices means the chart re-skins on metric change instead of
 * fundamentally changing layout, which is a much smoother UX.
 * Source attribution for revenue / conversions in production
 * comes from the backend (which has the real per-source data);
 * the demo doesn't, so a proportional fake is the honest workaround.
 */
function primaryTotalForDay(
  r: DemoTimeSeriesRow,
  projectId: string,
  metric: OverviewPrimaryMetric,
): number {
  const isAcme = projectId === 'proj-acme'
  switch (metric) {
    case 'visitors':
      return visitorsForDay(r, projectId).total
    case 'pageviews':
      // Synthetic — visitor count × ~1.7 pages-per-session. The
      // multiplier is just plausible-shape SaaS behaviour, not a
      // hard claim. Side has a literal `side_pageviews` column we
      // prefer when available.
      if (!isAcme) return r.side_pageviews
      return Math.round(visitorsForDay(r, projectId).total * 1.7)
    case 'conversions':
      // Acme has `payment_completed` events; Side reuses dashboard
      // events as a proxy (the demo's Side project has no real
      // conversion column — the picker's "Conversions" choice still
      // needs to land on *something*).
      return isAcme ? r.acme_payments : r.side_dashboard_events
    case 'revenue':
      return isAcme ? r.acme_gross_cents : r.side_gross_cents
  }
}

/**
 * Per-day secondary metric value (the overlay line on top of the
 * stacked bars). Returns `null` for an unsupported (metric, project)
 * combo so `<OverviewChartWidget>` hides the line cleanly.
 */
function secondaryValueForDay(
  r: DemoTimeSeriesRow,
  projectId: string,
  metric: OverviewSecondaryMetric,
): number | null {
  if (metric === null) return null
  const isAcme = projectId === 'proj-acme'
  switch (metric) {
    case 'conversion_rate':
      // Acme has it directly; Side gets a synthetic value derived
      // from events ÷ visitors so the line tracks something
      // plausible (and doesn't sit at a flat 0).
      if (isAcme) return r.acme_conversion_pct
      {
        const visitors = visitorsForDay(r, projectId).total
        if (visitors === 0) return 0
        const rate = (r.side_dashboard_events / visitors) * 100
        return Math.round(rate * 10) / 10
      }
    case 'bounce_rate':
      // Synthetic — bounce roughly anti-correlates with conversion,
      // so we use `60 - conversion*4` clamped to a 25-55% band. Side
      // gets a flatter synthetic line.
      if (isAcme) {
        const v = 60 - r.acme_conversion_pct * 4
        return Math.max(25, Math.min(55, Math.round(v * 10) / 10))
      }
      return 48 + Math.round(((r.side_visitors_reddit % 7) - 3) * 10) / 10
    case 'avg_session_sec':
      // Synthetic — visitors lighten the per-session time when
      // traffic spikes (more new visitors = lower dwell). Range
      // 90-240s.
      if (isAcme) {
        const base = 160 - r.acme_visitors_reddit / 30
        return Math.max(90, Math.min(240, Math.round(base)))
      }
      return Math.max(60, Math.min(180, 120 + (r.side_visitors_organic % 60) - 30))
    case 'revenue':
      return isAcme ? r.acme_gross_cents : r.side_gross_cents
  }
}

// ─── Demo PostHog events ──────────────────────────────────────────────────
//
// Catalogue powering the overview chart's "PostHog → Event count"
// cascade option: pick one of these and the chart plots its per-bucket
// count. Counts are synthetic — each event fires at `rate` × that day's
// visitors, so the series stays date-aware (it moves when you change the
// range) and the events keep realistic relative magnitudes (sign-ups
// common, plan upgrades rare). Purely a demo affordance; real mode pulls
// the event list + counts from the user's PostHog connection.
const DEMO_EVENT_RATES: { name: string; rate: number }[] = [
  { name: 'signed_up', rate: 0.14 },
  { name: 'payment_succeeded', rate: 0.035 },
  { name: 'checkout_started', rate: 0.06 },
  { name: 'subscription_started', rate: 0.022 },
  { name: 'trial_started', rate: 0.048 },
  { name: 'project_created', rate: 0.09 },
  { name: 'feature_activated', rate: 0.31 },
  { name: 'invite_sent', rate: 0.018 },
  { name: 'upgraded_plan', rate: 0.011 },
]

const DEMO_EVENT_RATE = new Map(DEMO_EVENT_RATES.map(e => [e.name, e.rate]))

/** The demo's PostHog event definitions, in the shape the real event
 *  picker (`<PosthogEventPickerDialog>` / `<PosthogEventList>`) expects. */
export const DEMO_POSTHOG_EVENTS: PosthogEventDefinition[] = DEMO_EVENT_RATES.map((e, i) => ({
  id: `demo-evt-${i}`,
  name: e.name,
  // Rough 30-day volume = rate × ~1,450 avg daily visitors × 30 days.
  volume_30_day: Math.round(e.rate * 1450 * 30),
  computed_volume: Math.round(e.rate * 1450 * 30),
  last_seen_at: '2026-04-08T11:30:00Z',
  last_url: null,
}))

/** Synthetic per-day count for one PostHog event — `rate × visitors`,
 *  so it tracks traffic and stays date-aware. Unknown events fall back
 *  to a modest 5% rate so a stray ref never zeroes the chart. */
function eventCountForDay(r: DemoTimeSeriesRow, projectId: string, eventName: string): number {
  const rate = DEMO_EVENT_RATE.get(eventName) ?? 0.05
  return Math.round(visitorsForDay(r, projectId).total * rate)
}

export function buildOverviewChart(
  projectId: string,
  range: DemoGlobalDate,
  rows: DemoTimeSeriesRow[],
  primary: OverviewPrimaryMetric,
  secondary: OverviewSecondaryMetric,
  // When set, the corresponding axis plots a PostHog event's per-bucket
  // count instead of the predefined metric — mirrors the real chart's
  // `primaryConnectionMetric` / `secondaryConnectionMetric` override.
  primaryEventName: string | null = null,
  secondaryEventName: string | null = null,
): OverviewChartResponse | null {
  if (rows.length === 0) return null
  if (projectId !== 'proj-acme' && projectId !== 'proj-side') return null

  const { from, to } = range
  const { groups } = groupRowsByGranularity(rows, from, to)
  if (groups.length === 0) return null

  // Per-day primary / secondary value providers. When an event name is
  // set for an axis, that axis plots the PostHog event's count; otherwise
  // it uses the predefined metric. Event counts are always summed across
  // a bucket (like revenue), never averaged.
  const primaryOfDay = (r: DemoTimeSeriesRow): number =>
    primaryEventName
      ? eventCountForDay(r, projectId, primaryEventName)
      : primaryTotalForDay(r, projectId, primary)
  const secondaryOfDay = (r: DemoTimeSeriesRow): number | null =>
    secondaryEventName
      ? eventCountForDay(r, projectId, secondaryEventName)
      : secondaryValueForDay(r, projectId, secondary)
  const secondaryIsSum = secondaryEventName != null || secondary === 'revenue'
  const hasSecondary = secondaryEventName != null || secondary !== null

  const buckets = groups.map(g => {
    // Bucket-wide primary total = sum of per-day primary values.
    // Bucket-wide visitor split = sum of per-day source values.
    // We then SCALE the per-source split to the primary total so
    // `bySource` always sums exactly to `total` regardless of which
    // primary metric the user picked.
    const primaryTotal = g.rows.reduce((s, r) => s + primaryOfDay(r), 0)
    const visitorSplit = g.rows.reduce<Record<string, { label: string; value: number }>>(
      (acc, r) => {
        const day = visitorsForDay(r, projectId)
        for (const s of day.sources) {
          if (!acc[s.key]) acc[s.key] = { label: s.label, value: 0 }
          acc[s.key].value += s.value
        }
        return acc
      },
      {},
    )
    const visitorsTotal = Object.values(visitorSplit).reduce((s, v) => s + v.value, 0)

    // Order matters — production renders bySource in array order, so
    // we keep the canonical project order from `visitorsForDay`.
    const sourceOrder = visitorsForDay(g.rows[0]!, projectId).sources.map(s => s.key)
    const bySource = sourceOrder.map(key => {
      const share = visitorsTotal > 0 ? visitorSplit[key]!.value / visitorsTotal : 0
      return {
        source: key,
        label: visitorSplit[key]!.label,
        color: SOURCE_COLOR(key),
        // For `visitors`, this collapses to the original per-source
        // count (share × total = original value). For other primaries,
        // it's the proportional attribution explained in
        // `primaryTotalForDay`.
        value: Math.round(primaryTotal * share),
      }
    })

    // Secondary value: rates / averages need to be AVG-over-bucket,
    // not summed (summing a percentage across days is meaningless).
    // Counts (revenue, event counts) are summed.
    const secondaryValues = g.rows.map(r => secondaryOfDay(r)).filter((v): v is number => v != null)
    let secondaryBucket: number | null = null
    if (secondaryValues.length > 0) {
      if (secondaryIsSum) {
        secondaryBucket = secondaryValues.reduce((s, v) => s + v, 0)
      } else {
        secondaryBucket = secondaryValues.reduce((s, v) => s + v, 0) / secondaryValues.length
        secondaryBucket = Math.round(secondaryBucket * 10) / 10
      }
    }

    return {
      label: g.label,
      total: primaryTotal,
      bySource,
      secondary: secondaryBucket,
    }
  })

  // Top-level secondary total — same aggregation rule as the per-
  // bucket value (sum for revenue / event counts, average for rates).
  let totalSecondary: number | null = null
  if (hasSecondary) {
    const all = rowsInRange(rows, from, to)
      .map(r => secondaryOfDay(r))
      .filter((v): v is number => v != null)
    if (all.length > 0) {
      totalSecondary = secondaryIsSum
        ? all.reduce((s, v) => s + v, 0)
        : Math.round((all.reduce((s, v) => s + v, 0) / all.length) * 10) / 10
    }
  }

  return {
    buckets,
    totalPrimary: buckets.reduce((s, b) => s + b.total, 0),
    totalSecondary,
    trafficProvider: 'posthog',
  }
}
