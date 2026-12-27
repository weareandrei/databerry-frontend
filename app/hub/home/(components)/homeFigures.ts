import {
  formatPrimary,
  formatSecondaryValue,
} from '@/app/hub/(components)/widgets/overview/overviewChartFormat'
import type { KeyChange } from '@/app/hub/(components)/widgets/overview/keyChange'
import { connectionDisplay } from '@/app/hub/(components)/widgets/overview/overviewChartMetrics'
import type { OverviewChartResponse, OverviewNumberMetric } from '@/lib/api'
import type { OverviewChartMetrics } from '@/types/widget'

/** The number over a project's graph. */
export interface SummaryFigure {
  value: string
  change: KeyChange | null
}

export type ChartAxis = 'primary' | 'secondary'

/** The ready-made metric on an axis; `null` when it's empty or comes from a connection. */
export function readyMadeMetric(metrics: OverviewChartMetrics, axis: ChartAxis) {
  if (axis === 'primary') return metrics.primaryConnectionMetric ? null : metrics.primaryMetric
  return metrics.secondaryConnectionMetric ? null : metrics.secondaryMetric
}

const COMPARED = ['visitors', 'pageviews', 'revenue', 'conversion_rate', 'avg_session_sec'] as const

/** The metrics that also come with the days before to compare with. */
export function isComparedMetric(metric: string | null): metric is OverviewNumberMetric {
  return COMPARED.some(m => m === metric)
}

export function chartTotal(chart: OverviewChartResponse | null, axis: ChartAxis): number | null {
  if (!chart) return null
  if (axis === 'primary') return chart.primaryUnavailable ? null : chart.totalPrimary
  return chart.secondaryUnavailable ? null : chart.totalSecondary
}

export function hasAxis(metrics: OverviewChartMetrics, axis: ChartAxis): boolean {
  return axis === 'primary'
    ? !!(metrics.primaryConnectionMetric || metrics.primaryMetric)
    : !!(metrics.secondaryConnectionMetric || metrics.secondaryMetric)
}

/** Written short: whole amounts, no cents. */
export function formatFigure(
  value: number | null,
  metrics: OverviewChartMetrics,
  axis: ChartAxis,
  currency = 'usd',
): string {
  if (value === null) return '–'
  const ref = axis === 'primary' ? metrics.primaryConnectionMetric : metrics.secondaryConnectionMetric
  const metric = readyMadeMetric(metrics, axis)
  if (metric === 'revenue' || connectionDisplay(ref)?.isCurrency) {
    return value.toLocaleString('en-US', {
      style: 'currency',
      currency,
      maximumFractionDigits: 0,
    })
  }
  if (metric === 'conversion_rate' || metric === 'bounce_rate' || metric === 'avg_session_sec') {
    return formatSecondaryValue(value, metric)
  }
  return formatPrimary(Math.round(value), 'visitors')
}
