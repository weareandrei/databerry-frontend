/** The overview chart's error state and the hints in its header (the no-analytics notice is `AnalyticsNotice`). */
import { Warning } from '@phosphor-icons/react'
import { InfoHint } from '@/components/ui/info-hint'
import type { ConnectionMetricRef, OverviewSecondaryMetric } from '@/types/widget'
import { connectionDisplay } from './overviewChartMetrics'

export function OverviewChartError({ error }: { error: string }) {
  return (
    <div className="absolute inset-0 flex flex-col items-center justify-center gap-1.5 text-center">
      <Warning size={18} weight="bold" className="text-amber-500" />
      <p className="text-xs text-subtle">{error}</p>
    </div>
  )
}

/**
 * Google Analytics finishes processing a day's visits hours (sometimes a
 * day or two) after they happen, so today and yesterday read low until
 * then. Beside the total of GA-backed charts whose range reaches yesterday.
 */
export function GaProcessingHint() {
  return (
    <InfoHint label="Why the latest days may still go up">
      <p>
        Google Analytics needs a few hours to process visits, so the latest days may still go up.
      </p>
    </InfoHint>
  )
}

/** Whether `dateTo` (YYYY-MM-DD, local) is yesterday or later. */
export function reachesRecentDays(dateTo: string): boolean {
  const d = new Date()
  d.setDate(d.getDate() - 1)
  const yesterday = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
  return dateTo >= yesterday
}

/** Beside the second metric's dropdown: why its line isn't on the chart. */
export function SecondaryUnavailableHint({
  metric,
  connectionMetric,
  hasGoogleAnalytics,
}: {
  metric: OverviewSecondaryMetric
  /** Set when the line comes from a connection; `metric` is then unused. */
  connectionMetric: ConnectionMetricRef | null
  hasGoogleAnalytics: boolean
}) {
  return (
    <InfoHint warning label="Why this line is missing">
      <p>{secondaryUnavailableReason(metric, connectionMetric, hasGoogleAnalytics)}</p>
    </InfoHint>
  )
}

function secondaryUnavailableReason(
  metric: OverviewSecondaryMetric,
  connectionMetric: ConnectionMetricRef | null,
  hasGoogleAnalytics: boolean,
): string {
  const retry = "couldn't be loaded. Try Refresh in the menu."
  if (connectionMetric)
    return `${connectionDisplay(connectionMetric)?.label ?? 'This line'} ${retry}`
  if (metric === 'conversion_rate') {
    return 'Set up conversions in the ⋮ menu of the graph on the project’s page to see this line.'
  }
  if (metric === 'bounce_rate' || metric === 'avg_session_sec') {
    const name = metric === 'bounce_rate' ? 'Bounce rate' : 'Avg. session'
    return hasGoogleAnalytics ? `${name} ${retry}` : `${name} requires Google Analytics.`
  }
  return 'This line is unavailable for the current setup.'
}
