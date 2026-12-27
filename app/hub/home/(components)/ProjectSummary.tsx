'use client'

/** One project on Home: its name, two numbers to pick and the graph of both. */

import { PageSheet } from '@/app/hub/(components)/layout/PageBody'
import { ChangeText } from '@/app/hub/(components)/widgets/overview/KeyTile'
import { connectionDisplay } from '@/app/hub/(components)/widgets/overview/overviewChartMetrics'
import { OverviewMetricPicker } from '@/app/hub/(components)/widgets/overview/OverviewMetricPicker'
import { TwoToneChart } from '@/app/hub/(components)/widgets/overview/TwoToneChart'
import type { OverviewChartResponse, PosthogEventDefinition } from '@/lib/api'
import type { OverviewChartMetrics } from '@/types/widget'
import type { ChartAxis, SummaryFigure } from './homeFigures'

/** The projects side by side, straight on the sheet like a project's own graph. */
/** Every project's graph in one sheet. */
export function ProjectSummaries({ children }: { children: React.ReactNode }) {
  return (
    <PageSheet className="@container">
      <h2 className="sr-only">Projects</h2>
      <ul className="grid grid-cols-1 gap-y-12 @4xl:grid-cols-2 @4xl:gap-x-16">{children}</ul>
    </PageSheet>
  )
}

export function ProjectSummary({
  projectId,
  link,
  metrics,
  onMetricsChange,
  chart,
  figures,
  secondaryHint,
  notice,
  connectionsOverride,
  posthogEventsOverride,
}: {
  projectId: string
  link: React.ReactNode
  /** `null` while loading. */
  metrics: OverviewChartMetrics | null
  onMetricsChange: (next: OverviewChartMetrics) => void
  /** `null` while loading. */
  chart: OverviewChartResponse | null
  /** `'loading'`, or `null` when nothing is picked. */
  figures: Record<ChartAxis, SummaryFigure | 'loading' | null>
  /** Why the line is missing. */
  secondaryHint?: React.ReactNode
  /** Instead of the graph. */
  notice?: React.ReactNode
  /** The demo has no account to read connections and events from. */
  connectionsOverride?: { id: string; type: string; projectId: string | null }[] | null
  posthogEventsOverride?: PosthogEventDefinition[]
}) {
  const axis = (name: ChartAxis) => (
    <div className="min-w-0">
      <div className="flex h-8 items-center gap-1">
        {metrics && (
          <OverviewMetricPicker
            quiet
            axis={name}
            metrics={metrics}
            onChange={onMetricsChange}
            projectId={projectId}
            connectionsOverride={connectionsOverride}
            posthogEventsOverride={posthogEventsOverride}
          />
        )}
        {name === 'secondary' && secondaryHint}
      </div>
      <Figure figure={figures[name]} />
    </div>
  )

  return (
    <li className="min-w-0">
      <article>
        {link}
        <div className="mt-4 flex gap-8">
          {axis('primary')}
          {axis('secondary')}
        </div>
        <div className="mt-4 h-[230px]">
          {notice ??
            (chart && metrics ? (
              <TwoToneChart
                data={chart}
                primaryMetric={metrics.primaryMetric ?? 'visitors'}
                secondaryMetric={metrics.secondaryMetric}
                primaryDisplay={connectionDisplay(metrics.primaryConnectionMetric)}
                secondaryDisplay={connectionDisplay(metrics.secondaryConnectionMetric)}
              />
            ) : (
              <div className="h-full animate-pulse rounded-2xl bg-surface" aria-hidden />
            ))}
        </div>
      </article>
    </li>
  )
}

function Figure({ figure }: { figure: SummaryFigure | 'loading' | null }) {
  if (figure === null) return null
  if (figure === 'loading')
    return <div className="mt-1 h-7 w-20 animate-pulse rounded-lg bg-surface" aria-hidden />
  return (
    <div className="flex flex-col items-start gap-1 @md:flex-row @md:items-center @md:gap-2.5">
      <span className="text-[26px] leading-8 font-semibold tracking-[-0.03em] text-foreground tabular-nums">
        {figure.value}
      </span>
      {figure.change && <ChangeText change={figure.change} />}
    </div>
  )
}
