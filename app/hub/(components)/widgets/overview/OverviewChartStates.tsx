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

/**
 * Google Analytics finishes processing a day's visits hours (sometimes a
 * day or two) after they happen, so today and yesterday read low until
 * then. Shown under GA-backed charts whose range reaches yesterday.
 */
export function GaProcessingNote() {
  return (
    <p className="mt-2 shrink-0 text-[11px] text-subtle">
      Google Analytics needs a few hours to process visits, so the latest days may still go up.
    </p>
  )
}

/** Whether `dateTo` (YYYY-MM-DD, local) is yesterday or later. */
export function reachesRecentDays(dateTo: string): boolean {
  const d = new Date()
  d.setDate(d.getDate() - 1)
  const yesterday = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
  return dateTo >= yesterday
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
