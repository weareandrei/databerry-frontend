/** Builds the demo's `OverviewChartResponse` and PostHog event catalogue from the CSV time series. */
import { SOURCE_STYLE } from '@/constants/trafficSources'
import type { OverviewChartResponse, OverviewSource, PosthogEventDefinition } from '@/lib/api'
import type { OverviewPrimaryMetric, OverviewSecondaryMetric } from '@/types/widget'
import type { BucketSize } from '@/types/dates'
import { bucketsIn } from '@/utils/buckets'
import { groupRowsByGranularity, rowsInRange, type DemoTimeSeriesRow } from './demoTimeSeries'
import { TODAY_ISO } from './demoDate'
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
 * `groupRowsByGranularity` so a five-week range collapses to 5 weekly
 * buckets instead of 35 cramped daily ones — readable at any range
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

// Side has no sign-up or payment columns: both follow its visitors.
const sideSignupRate = (r: DemoTimeSeriesRow) => 3.2 + (r.side_visitors_organic % 9) / 10
const sideSignups = (r: DemoTimeSeriesRow) =>
  Math.round((visitorsForDay(r, 'proj-side').total * sideSignupRate(r)) / 100)
const sidePayments = (r: DemoTimeSeriesRow) => Math.round(sideSignups(r) * 0.36)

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
      return isAcme ? r.acme_payments : sidePayments(r)
    case 'revenue':
      // CSV stores cents; the real chart API returns dollars.
      return (isAcme ? r.acme_gross_cents : r.side_gross_cents) / 100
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
      // Acme has it directly; Side's is made up (no column for it).
      if (isAcme) return r.acme_conversion_pct
      return sideSignupRate(r)
    case 'bounce_rate':
      // A fraction, like Google's. Synthetic — bounce roughly anti-correlates with conversion,
      // so we use `60 - conversion*4` clamped to a 25-55% band. Side
      // gets a flatter synthetic line.
      if (isAcme) {
        const v = 60 - r.acme_conversion_pct * 4
        return Math.max(25, Math.min(55, Math.round(v * 10) / 10)) / 100
      }
      return (48 + (r.side_visitors_reddit % 7) - 3) / 100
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
      // CSV stores cents; the real chart API returns dollars.
      return (isAcme ? r.acme_gross_cents : r.side_gross_cents) / 100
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
  last_seen_at: '2026-04-26T11:30:00Z',
  last_url: null,
}))

/** Synthetic per-day count for one PostHog event — `rate × visitors`,
 *  so it tracks traffic and stays date-aware. Unknown events fall back
 *  to a modest 5% rate so a stray ref never zeroes the chart. */
export function eventCountForDay(r: DemoTimeSeriesRow, projectId: string, eventName: string): number {
  const rate = DEMO_EVENT_RATE.get(eventName) ?? 0.05
  return Math.round(visitorsForDay(r, projectId).total * rate)
}


/** The demo's "now" on its fixed today: later hours haven't happened. */
const DEMO_NOW_HOUR = 14

/** How a day's traffic spreads over its hours (sums to 1): quiet nights, busy afternoons. */
const HOUR_SHARE = (() => {
  const raw = Array.from({ length: 24 }, (_, h) => 0.25 + Math.exp(-((h - 14.5) ** 2) / 18) + 0.4 * Math.exp(-((h - 10) ** 2) / 6))
  const sum = raw.reduce((a, b) => a + b, 0)
  return raw.map(v => v / sum)
})()

const hourLabel = (h: number) => `${h % 12 === 0 ? 12 : h % 12}${h < 12 ? 'am' : 'pm'}`

interface DemoColumn {
  label: string
  start?: string
  rows: DemoTimeSeriesRow[]
  /** Share of each row's day that falls in this column (an hour); 1 for whole days. */
  weight: number
  partial: boolean
  future: boolean
}

/** The columns of the selected period: hours of a day, days of a week or month, months of a year. */
function demoColumns(
  rows: DemoTimeSeriesRow[],
  range: { from: string; to: string; periodEnd: string; bucketSize: BucketSize },
): DemoColumn[] {
  const { from, to, periodEnd, bucketSize } = range
  if (bucketSize === 'hour') {
    const day = rowsInRange(rows, from, from)
    const nowHour = from === TODAY_ISO ? DEMO_NOW_HOUR : from > TODAY_ISO ? -1 : 24
    return HOUR_SHARE.map((weight, h) => ({
      label: hourLabel(h),
      rows: h < nowHour ? day : [],
      weight,
      partial: h === nowHour,
      future: h > nowHour,
    }))
  }
  return bucketsIn(bucketSize, { from, to: periodEnd }).map(b => ({
    label: b.label,
    start: b.from,
    rows: b.from > to ? [] : rowsInRange(rows, b.from, b.to < to ? b.to : to),
    weight: 1,
    partial: b.from <= to && to < b.to && to === TODAY_ISO,
    future: b.from > to,
  }))
}

export function buildOverviewChart(
  projectId: string,
  range: { from: string; to: string; periodEnd?: string; bucketSize?: BucketSize },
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
  // The selected period, whole: from the bottom bar. Without one, columns follow the range's length.
  const groups: DemoColumn[] =
    range.periodEnd && range.bucketSize
      ? demoColumns(rows, { from, to, periodEnd: range.periodEnd, bucketSize: range.bucketSize })
      : groupRowsByGranularity(rows, from, to).groups.map(g => ({ ...g, weight: 1, future: false }))
  if (groups.length === 0 || groups.every(g => g.rows.length === 0)) return null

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
    if (g.rows.length === 0) {
      return {
        label: g.label,
        start: g.start,
        partial: g.partial,
        ...(g.future ? { future: true } : {}),
        total: 0,
        bySource: [],
        secondary: null,
      }
    }
    const primaryTotal = Math.round(g.rows.reduce((s, r) => s + primaryOfDay(r), 0) * g.weight * 100) / 100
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
        secondaryBucket = Math.round(secondaryValues.reduce((s, v) => s + v, 0) * g.weight * 100) / 100
      } else {
        secondaryBucket = secondaryValues.reduce((s, v) => s + v, 0) / secondaryValues.length
        secondaryBucket = Math.round(secondaryBucket * 1000) / 1000
      }
    }

    return {
      label: g.label,
      start: g.start,
      partial: g.partial,
      ...(g.future ? { future: true } : {}),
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
        : Math.round((all.reduce((s, v) => s + v, 0) / all.length) * 1000) / 1000
    }
  }

  return {
    buckets,
    totalPrimary: buckets.reduce((s, b) => s + b.total, 0),
    totalSecondary,
    trafficProvider: 'posthog',
  }
}

/** One metric's total over a range; `null` when the data doesn't cover all of it. */
export function demoTotal(
  projectId: string,
  range: { from: string; to: string },
  rows: DemoTimeSeriesRow[],
  metric: OverviewPrimaryMetric,
): number | null {
  return coveredRows(range, rows)?.reduce(
    (sum, r) => sum + primaryTotalForDay(r, projectId, metric),
    0,
  ) ?? null
}

/** One rate's daily average over a range; `null` when the data doesn't cover all of it. */
export function demoAverage(
  projectId: string,
  range: { from: string; to: string },
  rows: DemoTimeSeriesRow[],
  metric: 'conversion_rate' | 'bounce_rate' | 'avg_session_sec',
): number | null {
  const covered = coveredRows(range, rows)
  if (!covered) return null
  return covered.reduce((n, r) => n + (secondaryValueForDay(r, projectId, metric) ?? 0), 0) / covered.length
}

/** People on the site at the demo's "now". */
export function demoOnlineNow(projectId: string, rows: DemoTimeSeriesRow[]): number | null {
  const latest = rows.at(-1)
  if (!latest) return null
  return projectId === 'proj-acme' ? latest.acme_ga_active_now : Math.round(latest.side_ga_users / 24)
}

/** Visitors, then who signed up, then who paid; `null` until the data is in. */
export function demoJourney(
  projectId: string,
  range: { from: string; to: string },
  rows: DemoTimeSeriesRow[],
): { visitors: number; signups: number; customers: number } | null {
  const inRange = rowsInRange(rows, range.from, range.to)
  if (inRange.length === 0) return null
  const sum = (pick: (r: DemoTimeSeriesRow) => number) => inRange.reduce((n, r) => n + pick(r), 0)
  return {
    visitors: sum(r => visitorsForDay(r, projectId).total),
    signups: sum(r => (projectId === 'proj-acme' ? r.acme_signups : sideSignups(r))),
    customers: sum(r => primaryTotalForDay(r, projectId, 'conversions')),
  }
}

/** Monthly recurring revenue in dollars on the last day of a range. */
export function demoMrr(
  projectId: string,
  range: { from: string; to: string },
  rows: DemoTimeSeriesRow[],
): number | null {
  const last = coveredRows(range, rows)?.at(-1)
  if (!last) return null
  if (projectId === 'proj-acme') return last.acme_mrr_cents / 100
  // Side has no MRR column: a month of its payments around that day.
  const month = rows.filter(r => r.date <= last.date).slice(-30)
  return (month.reduce((n, r) => n + r.side_gross_cents, 0) / month.length / 100) * 30
}

/** Made-up plan price and cancellations per project. */
const SUBSCRIPTION_SAMPLE: Record<string, { perSubscriber: number; churn: number }> = {
  'proj-acme': { perSubscriber: 49, churn: 2.1 },
  'proj-side': { perSubscriber: 19, churn: 3.4 },
}

/** What comes in every month (dollars), how many pay it, and the percent who cancel. */
export function demoSubscriptions(
  projectId: string,
  range: { from: string; to: string },
  rows: DemoTimeSeriesRow[],
): { mrr: number; subscribers: number; churn: number; cancelled: number; currency: string } | null {
  const mrr = demoMrr(projectId, range, rows)
  if (mrr === null) return null
  const { perSubscriber, churn } =
    SUBSCRIPTION_SAMPLE[projectId] ?? SUBSCRIPTION_SAMPLE['proj-acme']!
  const subscribers = Math.round(mrr / perSubscriber)
  return {
    mrr,
    subscribers,
    churn,
    cancelled: Math.round((subscribers * churn) / 100),
    currency: 'usd',
  }
}

export function coveredRows(
  range: { from: string; to: string },
  rows: DemoTimeSeriesRow[],
): DemoTimeSeriesRow[] | null {
  const inRange = rowsInRange(rows, range.from, range.to)
  const days = Math.round((Date.parse(range.to) - Date.parse(range.from)) / 86_400_000) + 1
  return inRange.length < days ? null : inRange
}

/** Splits a range's real visitor total the way the sample breakdown does. */
export function scaleToVisitors<T extends { visitors: number }>(
  sample: readonly T[],
  visitors: number | null,
): T[] {
  const sum = sample.reduce((n, r) => n + r.visitors, 0)
  if (visitors === null || sum === 0) return [...sample]
  return sample.map(r => ({ ...r, visitors: Math.round((r.visitors / sum) * visitors) }))
}

/** Visitors per source over a range, most first; `null` until the data is in. */
export function demoSources(
  projectId: string,
  range: { from: string; to: string },
  rows: DemoTimeSeriesRow[],
): OverviewSource[] | null {
  const inRange = rowsInRange(rows, range.from, range.to)
  if (inRange.length === 0) return null
  const totals = new Map<string, { label: string; visitors: number }>()
  for (const r of inRange) {
    for (const s of visitorsForDay(r, projectId).sources) {
      const visitors = (totals.get(s.key)?.visitors ?? 0) + s.value
      totals.set(s.key, { label: s.label, visitors })
    }
  }
  const all = [...totals.values()].reduce((n, t) => n + t.visitors, 0)
  return [...totals]
    .map(([source, t]) => ({
      source,
      ...t,
      color: SOURCE_COLOR(source),
      share: all > 0 ? t.visitors / all : 0,
    }))
    .sort((a, b) => b.visitors - a.visitors)
}
