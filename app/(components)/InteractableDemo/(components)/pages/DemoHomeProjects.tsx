'use client'

import { useMemo, useState } from 'react'
import { changeOf } from '@/app/hub/(components)/widgets/overview/keyChange'
import {
  chartTotal,
  formatFigure,
  hasAxis,
  readyMadeMetric,
  type ChartAxis,
} from '@/app/hub/home/(components)/homeFigures'
import { ProjectLinkButton } from '@/app/hub/home/(components)/ProjectLink'
import { ProjectSummaries, ProjectSummary } from '@/app/hub/home/(components)/ProjectSummary'
import type { OverviewChartMetrics } from '@/types/widget'
import { comparisonRange } from '@/utils/dateHelpers'
import { buildOverviewChart, useDemoContext, type DemoProject } from '../context/DemoContext'
import { DEMO_POSTHOG_EVENTS, demoAverage, demoTotal } from '../context/demoOverviewChart'
import { MOCK_OVERVIEW_CHARTS } from '../demoMocks'
import { demoProjectLabel } from '../demoProjectUtils'

export function DemoHomeProjects() {
  const { projects } = useDemoContext()
  return (
    <ProjectSummaries>
      {projects.map(project => (
        <DemoHomeProject key={project.id} project={project} />
      ))}
    </ProjectSummaries>
  )
}

export function DemoProjectLink({ project }: { project: DemoProject }) {
  const { goToPage } = useDemoContext()
  return (
    <ProjectLinkButton
      label={demoProjectLabel(project)}
      websiteUrl={project.websiteUrl ?? null}
      logoSrc={project.logoSrc ?? undefined}
      onClick={() => goToPage('overview', project.id)}
    />
  )
}

function DemoHomeProject({ project }: { project: DemoProject }) {
  const { globalDate, timeSeries, connections } = useDemoContext()
  const [metrics, setMetrics] = useState<OverviewChartMetrics>({
    primaryMetric: 'visitors',
    secondaryMetric: 'revenue',
  })

  const chart = useMemo(
    () =>
      timeSeries.length === 0
        ? MOCK_OVERVIEW_CHARTS[project.id] ?? null
        : buildOverviewChart(
            project.id,
            globalDate,
            timeSeries,
            metrics.primaryMetric ?? 'visitors',
            metrics.secondaryMetric,
            metrics.primaryConnectionMetric?.eventName,
            metrics.secondaryConnectionMetric?.eventName,
          ),
    [project.id, globalDate, timeSeries, metrics],
  )
  // PostHog is the only connection with sample numbers of its own.
  const posthog = useMemo(() => connections.filter(c => c.type === 'posthog'), [connections])

  const figure = (axis: ChartAxis) => {
    if (!hasAxis(metrics, axis)) return null
    const metric = readyMadeMetric(metrics, axis)
    const total = (range: { from: string; to: string }) => {
      if (metric === null) return null
      return metric === 'conversion_rate' || metric === 'bounce_rate' || metric === 'avg_session_sec'
        ? demoAverage(project.id, range, timeSeries, metric)
        : demoTotal(project.id, range, timeSeries, metric)
    }
    return {
      value: formatFigure(chartTotal(chart, axis), metrics, axis),
      change: changeOf(total(globalDate), total(comparisonRange(globalDate, globalDate.period)), metric === 'bounce_rate'),
    }
  }

  return (
    <ProjectSummary
      projectId={project.id}
      link={<DemoProjectLink project={project} />}
      metrics={metrics}
      onMetricsChange={setMetrics}
      chart={chart}
      figures={{ primary: figure('primary'), secondary: figure('secondary') }}
      connectionsOverride={posthog}
      posthogEventsOverride={DEMO_POSTHOG_EVENTS}
    />
  )
}
