/** How the overview graph's metrics are named and written. */

import type { OverviewPrimaryMetric, OverviewSecondaryMetric } from '@/types/widget'

export function primaryLabel(m: OverviewPrimaryMetric): string {
  switch (m) {
    case 'visitors':
      return 'Visitors'
    case 'pageviews':
      return 'Page views'
    case 'conversions':
      return 'Conversions'
    case 'revenue':
      return 'Revenue'
  }
}

export function formatPrimary(v: number, m: OverviewPrimaryMetric): string {
  if (m === 'revenue') return formatDollars(v)
  return v.toLocaleString()
}

export function formatDollars(v: number): string {
  return `$${v.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
}

export function secondaryLabel(m: Exclude<OverviewSecondaryMetric, null>): string {
  switch (m) {
    case 'conversion_rate':
      return 'Conversion rate'
    case 'bounce_rate':
      return 'Bounce rate'
    case 'avg_session_sec':
      return 'Avg. session'
    case 'revenue':
      return 'Revenue'
  }
}

export function formatSecondaryValue(v: number, m: Exclude<OverviewSecondaryMetric, null>): string {
  switch (m) {
    // Conversions come per 100 sessions, Google's bounce rate as a fraction.
    case 'conversion_rate':
      return `${v.toFixed(1)}%`
    case 'bounce_rate':
      return `${(v * 100).toFixed(1)}%`
    case 'avg_session_sec': {
      const total = Math.round(v)
      const min = Math.floor(total / 60)
      const sec = total % 60
      return min > 0 ? `${min}m ${sec}s` : `${sec}s`
    }
    case 'revenue':
      return formatDollars(v)
  }
}

/** The colour of the bar segment this source is drawn in. */

/** A metric picked from a connection: its name and whether it's money. */
type PickedDisplay = { isCurrency: boolean } | null | undefined

/** A value of the bars, as the chart writes it. */
export function formatBarValue(v: number, metric: OverviewPrimaryMetric, display?: PickedDisplay): string {
  if (display) return display.isCurrency ? formatDollars(v) : v.toLocaleString('en-US')
  return formatPrimary(v, metric)
}

/** A value of the line, as the chart writes it; `–` when there's none. */
export function formatLineValue(
  v: number | null,
  metric: OverviewSecondaryMetric,
  display?: PickedDisplay,
): string {
  if (v == null) return '–'
  if (display || !metric) return display?.isCurrency ? formatDollars(v) : v.toLocaleString('en-US')
  return formatSecondaryValue(v, metric)
}
