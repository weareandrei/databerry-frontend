/** Non-chart states of the overview chart body: error and secondary-overlay note (the no-analytics notice is `AnalyticsNotice`). */
import { Warning } from '@phosphor-icons/react'
import type { OverviewSecondaryMetric } from '@/types/widget'

export function OverviewChartError({ error }: { error: string }) {
  return (
    <div className="absolute inset-0 flex flex-col items-center justify-center gap-1.5 text-center">
      <Warning size={18} weight="bold" className="text-amber-500" />
      <p className="text-xs text-subtle">{error}</p>
    </div>
  )
}

export function SecondaryUnavailableNote({
  secondaryMetric,
}: {
  secondaryMetric: NonNullable<OverviewSecondaryMetric>
}) {
  return (
    <p className="mt-2 shrink-0 text-[11px] text-subtle">
      {secondaryMetric === 'bounce_rate' || secondaryMetric === 'avg_session_sec'
        ? `${
            secondaryMetric === 'bounce_rate' ? 'Bounce rate' : 'Avg. session'
          } requires Google Analytics.`
        : secondaryMetric === 'conversion_rate'
          ? 'Configure conversions from the menu to see the rate line.'
          : 'This overlay is unavailable for the current setup.'}
    </p>
  )
}
