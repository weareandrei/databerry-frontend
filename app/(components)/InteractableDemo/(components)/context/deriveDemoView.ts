/** Recomputes a seed view's numeric mock data from the demo CSV rows inside the selected range. */
import type { DemoView } from './demoSeedViews'
import { chartPoints, lastColumn, sumColumn, type DemoTimeSeriesRow } from './demoTimeSeries'
import type { DemoGlobalDate } from './demoContextTypes'
import { demoOnlineNow, demoSubscriptions, demoTotal } from './demoOverviewChart'

// ─── Time-series → view derivation ───────────────────────────────────────
//
// Once the demo CSV is loaded, every view that backs onto a numeric
// metric gets its `mockValue` / `chartTotal` / `chartPoints` recomputed
// from the rows inside the user's selected date range. This is what
// makes the date pill in `DemoTopBar` actually do something — flipping
// from "last 7 days" to "last 30 days" walks every tile to a fresh
// number that's been summed (or last-valued, for instantaneous metrics
// like MRR) over the new range.
//
// Views NOT in the switch keep their seed data verbatim — meetings /
// top-customers / funnel / users are list-shaped and date-range
// filtering for them isn't useful at the demo's scale (the hand-
// crafted 3-row meeting list, 10-row top-customer list, etc. would
// either render the same or empty out depending on the range, neither
// being illustrative).

export function deriveView(
  v: DemoView,
  range: DemoGlobalDate,
  rows: DemoTimeSeriesRow[],
): DemoView {
  // No CSV loaded yet — leave the seed values in place so the demo
  // shows reasonable static numbers during the initial fetch instead
  // of an all-zero state.
  if (rows.length === 0) return v
  // `mode` is no longer read here — `chartPoints` auto-picks bucket
  // size from the range (see `chooseGranularity`). The pill's mode
  // value remains a cosmetic label for the date selector itself.
  const { from, to } = range

  // Discriminated-union ergonomics — same trick the mutation
  // callbacks below (`renameView`, `togglePin`) use. Spreading a
  // `DemoView` widens TS's inferred shape past the discriminator,
  // so to add `mockValue`/`chartTotal`/etc. we coerce through
  // `unknown` after the spread.
  const cast = <T>(o: T): DemoView => o as unknown as DemoView

  switch (v.id) {
    // ── Acme value tiles ─────────────────────────────────────────────
    case 'view-acme-mrr':
      // MRR is instantaneous — show the latest value within the range,
      // not the sum (summing monthly recurring revenue across days
      // would be nonsensical).
      return cast({ ...v, mockValue: String(lastColumn(rows, from, to, 'acme_mrr_cents')) })
    case 'view-acme-signups':
      return cast({ ...v, mockValue: String(sumColumn(rows, from, to, 'acme_signups')) })
    case 'view-acme-payments':
      return cast({ ...v, mockValue: String(sumColumn(rows, from, to, 'acme_payments')) })
    case 'view-acme-ga-active':
      // GA realtime metric — instantaneous, take the latest. The "ga
      // active right now" reading is a snapshot, never additive.
      return cast({
        ...v,
        mockValue: String(lastColumn(rows, from, to, 'acme_ga_active_now')),
      })
    case 'view-acme-ga-sessions':
      return cast({ ...v, mockValue: String(sumColumn(rows, from, to, 'acme_ga_sessions')) })
    // ── Acme chart tile ──────────────────────────────────────────────
    case 'view-acme-gross': {
      if (v.kind !== 'chart') return v
      const total = sumColumn(rows, from, to, 'acme_gross_cents')
      // `chartPoints` auto-buckets daily / weekly / monthly based on
      // the range size — see `chooseGranularity` in demoTimeSeries.ts.
      // A 30-day range gets ~5 weekly bars instead of 30 daily bars,
      // which keeps the chart readable on the demo card's narrow frame.
      const points = chartPoints(rows, from, to, 'acme_gross_cents')
      return cast({ ...v, mockValue: String(total), chartTotal: total, chartPoints: points })
    }
    // ── Side value tiles ─────────────────────────────────────────────
    case 'view-side-pageviews':
      return cast({ ...v, mockValue: String(sumColumn(rows, from, to, 'side_pageviews')) })
    case 'view-side-gross':
      return cast({ ...v, mockValue: String(sumColumn(rows, from, to, 'side_gross_cents')) })
    case 'view-side-dashboard-events':
      return cast({
        ...v,
        mockValue: String(sumColumn(rows, from, to, 'side_dashboard_events')),
      })
    case 'view-side-ga-users':
      return cast({ ...v, mockValue: String(sumColumn(rows, from, to, 'side_ga_users')) })
    default:
      return deriveAdded(v, range, rows)
  }
}

/** A widget added in the demo shows the same numbers as the rest of the page. */
function deriveAdded(v: DemoView, range: DemoGlobalDate, rows: DemoTimeSeriesRow[]): DemoView {
  const { from, to } = range
  const gross = v.projectId === 'proj-acme' ? 'acme_gross_cents' : 'side_gross_cents'

  if (v.kind === 'chart' && v.viewType === 'stripe_gross') {
    const total = sumColumn(rows, from, to, gross)
    return {
      ...v,
      mockValue: String(total),
      chartTotal: total,
      chartPoints: chartPoints(rows, from, to, gross),
    }
  }
  if (v.kind !== 'value') return v

  const value = (() => {
    const subscriptions = demoSubscriptions(v.projectId, range, rows)
    switch (v.viewType) {
      case 'stripe_mrr':
        return subscriptions && Math.round(subscriptions.mrr * 100)
      case 'stripe_active_subs':
        return subscriptions?.subscribers
      case 'stripe_churn_rate':
        return subscriptions?.churn
      case 'ga_active_users':
        return demoOnlineNow(v.projectId, rows)
      case 'ga_users_today':
        return demoTotal(v.projectId, range, rows, 'visitors')
      case 'ga_sessions_today':
        // Some people visit more than once.
        return Math.round((demoTotal(v.projectId, range, rows, 'visitors') ?? 0) * 1.2)
      case 'ga_pageviews_today':
        return demoTotal(v.projectId, range, rows, 'pageviews')
    }
  })()
  return value == null ? v : { ...v, mockValue: String(value) }
}
