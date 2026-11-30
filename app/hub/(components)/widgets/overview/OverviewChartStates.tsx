/** Non-chart states of the overview chart body: error, no-analytics prompt, secondary-overlay note. */
import { Plugs, Warning } from '@phosphor-icons/react'
import type { OverviewSecondaryMetric } from '@/types/widget'

export function OverviewChartError({ error }: { error: string }) {
  return (
    <div className="absolute inset-0 flex flex-col items-center justify-center gap-1.5 text-center">
      <Warning size={18} weight="bold" className="text-amber-500" />
      <p className="text-xs text-subtle">{error}</p>
    </div>
  )
}

export function OverviewChartNoAnalytics({ onConnect }: { onConnect: () => void }) {
  return (
    <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 text-center px-6">
      <p className="text-sm text-muted-foreground">No analytics tool connected yet.</p>
      <p className="text-xs text-subtle max-w-[320px]">
        Connect Google Analytics or PostHog to see traffic for this project.
      </p>
      <button
        type="button"
        onClick={onConnect}
        className="inline-flex items-center gap-1.5 rounded-md border border-stroke bg-white px-2.5 py-1 text-xs font-medium text-foreground hover:bg-surface transition-colors mt-1 cursor-pointer"
      >
        <Plugs size={12} weight="bold" />
        Connect analytics
      </button>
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
