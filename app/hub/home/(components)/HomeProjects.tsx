'use client'

import { useSelector } from 'react-redux'
import { useOverviewChart } from '@/app/hub/(components)/widgets/data/useOverviewChart'
import { changeOf } from '@/app/hub/(components)/widgets/overview/keyChange'
import { SecondaryUnavailableHint } from '@/app/hub/(components)/widgets/overview/OverviewChartStates'
import { useAccount } from '@/hooks/useAccount'
import { useHubPanel } from '@/hooks/useHubPanel'
import { useProjectConnections } from '@/hooks/useProjectConnections'
import { useOverviewNumbers } from '@/lib/queries/overview'
import type { RootState } from '@/store'
import { BUCKET_OF_PERIOD } from '@/types/dates'
import type { Project } from '@/types/project'
import {
  chartTotal,
  formatFigure,
  hasAxis,
  isComparedMetric,
  readyMadeMetric,
  type ChartAxis,
  type SummaryFigure,
} from './homeFigures'
import { ProjectLink } from './ProjectLink'
import { ProjectSummaries, ProjectSummary } from './ProjectSummary'
import { useHomeChartMetrics } from './useHomeChartMetrics'
import { Button } from '@/components/ui/button'

const AXES: readonly ChartAxis[] = ['primary', 'secondary']

export function HomeProjects({ projects }: { projects: readonly Project[] }) {
  return (
    <ProjectSummaries>
      {projects.map(project => (
        <HomeProject key={project.id} project={project} />
      ))}
    </ProjectSummaries>
  )
}

function HomeProject({ project }: { project: Project }) {
  const { globalDateFrom, globalDateTo, globalPeriodEnd, globalPeriod } = useSelector(
    (s: RootState) => s.ui,
  )
  const range = { dateFrom: globalDateFrom, dateTo: globalDateTo }
  const panel = useHubPanel()
  const { dataAccess } = useAccount()
  const { find, loading: connectionsLoading } = useProjectConnections(project.id)
  const { metrics, setMetrics } = useHomeChartMetrics(project.id)

  const { chart, loading, error, refresh, ...loaded } = useOverviewChart(
    project.id,
    // The whole period: days still to come are empty columns.
    { dateFrom: globalDateFrom, dateTo: globalPeriodEnd, bucketSize: BUCKET_OF_PERIOD[globalPeriod] },
    metrics,
  )
  // Trying again after it failed shows the graph loading, not the same failure.
  const failed = !!error || !chart || chart.primaryUnavailable
  const pending = loaded.pending || (loading && failed)
  const compared = metrics
    ? AXES.map(axis => readyMadeMetric(metrics, axis)).filter(isComparedMetric)
    : []
  const numbers = useOverviewNumbers({ projectId: project.id, ...range }, compared)

  const figure = (axis: ChartAxis): SummaryFigure | 'loading' | null => {
    if (!metrics) return 'loading'
    if (!hasAxis(metrics, axis)) return null
    const metric = readyMadeMetric(metrics, axis)
    const number = isComparedMetric(metric) ? numbers.data?.numbers[metric] : null
    // Without its own number, what the graph adds up to; only that can't be compared.
    const value = number?.value ?? chartTotal(chart, axis)
    if (!number && (pending || (isComparedMetric(metric) && numbers.isPending))) return 'loading'
    return {
      value: formatFigure(value, metrics, axis, numbers.data?.revenueCurrency ?? undefined),
      change: changeOf(number?.value, number?.previous),
    }
  }

  const connect = (type?: 'stripe_manual') =>
    panel.open({ kind: 'connections', projectId: project.id, connect: type })

  const notice = () => {
    if (!metrics) return undefined
    if (!hasAxis(metrics, 'primary')) return <Notice text="Pick what the bars should show." />
    const metric = readyMadeMetric(metrics, 'primary')
    const hasTraffic =
      connectionsLoading || !!find('google_analytics') || !!find('posthog')
    if ((metric === 'visitors' || metric === 'pageviews') && !hasTraffic) {
      return (
        <Notice
          text="Connect Google or PostHog to see your visitors."
          action="Connect"
          onClick={() => connect()}
        />
      )
    }
    if (metric === 'revenue' && !connectionsLoading && !find('stripe_manual')) {
      return (
        <Notice
          text="Connect Stripe to see your revenue."
          action="Connect"
          onClick={() => connect('stripe_manual')}
        />
      )
    }
    if (pending) return undefined
    if (metric === 'conversions' && chart?.primaryUnavailable) {
      return <Notice text="Set up conversions in the ⋮ menu of the graph on the project’s page." />
    }
    if (!chart || chart.primaryUnavailable) {
      // Paused data (no subscription or trial) isn't a failure to retry.
      if (!dataAccess.active) return <Notice text="Data paused. New numbers will load once you subscribe." />
      return <Notice text="Couldn’t load this graph." action="Try again" onClick={refresh} />
    }
    return undefined
  }

  return (
    <ProjectSummary
      projectId={project.id}
      link={<ProjectLink project={project} />}
      metrics={metrics}
      onMetricsChange={setMetrics}
      chart={pending ? null : chart}
      figures={{ primary: figure('primary'), secondary: figure('secondary') }}
      secondaryHint={
        metrics && !pending && hasAxis(metrics, 'secondary') && chart?.secondaryUnavailable ? (
          <SecondaryUnavailableHint
            metric={metrics.secondaryMetric}
            connectionMetric={metrics.secondaryConnectionMetric ?? null}
            hasGoogleAnalytics={chart.trafficProvider === 'google_analytics'}
          />
        ) : undefined
      }
      notice={notice()}
    />
  )
}

function Notice({
  text,
  action,
  onClick,
}: {
  text: string
  action?: string
  onClick?: () => void
}) {
  return (
    <div className="flex h-full flex-col items-center justify-center gap-3 rounded-2xl bg-surface p-6 text-center">
      <p className="text-sm text-pretty text-muted-foreground">{text}</p>
      {action && (
        <Button variant="outline" size="lg" pill onClick={onClick}>
          {action}
        </Button>
      )}
    </div>
  )
}
