'use client'

/**
 * The overview graph with its data: reads the picked metrics from
 * `view.config`, loads the numbers and the decisions, and saves changes.
 */

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { useSaveOverviewChart } from '@/lib/queries/projectViews'
import type { BucketSize } from '@/types/dates'
import type { OverviewChartMetrics, ProjectOverviewChartConfig, Widget } from '@/types/widget'
import { ProjectConversionsDialog } from '../(components)/ProjectConversionsDialog'
import { useOverviewChart } from '../data/useOverviewChart'
import { useChartDecisions } from './decisions/useChartDecisions'
import { OverviewChartWidget } from './OverviewChartWidget'

function readMetrics(view: Widget): OverviewChartMetrics {
  const cfg = view.config as Partial<ProjectOverviewChartConfig>
  return {
    // `undefined` (legacy rows without the key) → 'visitors'. An
    // explicit `null` (chart created while no traffic tool was
    // connected) stays null so the metric dropdown renders its
    // "Select metric" placeholder instead of pretending data exists.
    primaryMetric: cfg.primaryMetric === undefined ? 'visitors' : cfg.primaryMetric,
    secondaryMetric: cfg.secondaryMetric ?? null,
    // Connection overrides — explicitly carried through so the chart's
    // dropdown can display the picked connection metric's label
    // immediately on mount (without round-tripping to fetch).
    primaryConnectionMetric: cfg.primaryConnectionMetric,
    secondaryConnectionMetric: cfg.secondaryConnectionMetric,
  }
}

interface OverviewChartWidgetConnectedProps {
  view: Widget
  dateFrom: string
  dateTo: string
  bucketSize: BucketSize
  onUntrack?: (id: string) => void
  onPin?: (id: string) => void
  withChrome?: boolean
  flat?: boolean
  fillHeight?: boolean
}

export function OverviewChartWidgetConnected({
  view,
  dateFrom,
  dateTo,
  bucketSize,
  onUntrack,
  onPin,
  withChrome = false,
  flat = false,
  fillHeight = false,
}: OverviewChartWidgetConnectedProps) {
  const [metrics, setMetrics] = useState(() => readMetrics(view))
  // Picked elsewhere, or a save that failed and was undone.
  const [shownConfig, setShownConfig] = useState(view.config)
  if (view.config !== shownConfig) {
    setShownConfig(view.config)
    setMetrics(readMetrics(view))
  }
  const save = useSaveOverviewChart(view.projectId)

  const [conversionsOpen, setConversionsOpen] = useState(false)
  // Decisions pinned to this project's graph (flags + their dialogs).
  const decisions = useChartDecisions(view.projectId)
  const router = useRouter()

  const { chart, loading, error, refresh } = useOverviewChart(
    view.projectId,
    { dateFrom, dateTo, bucketSize },
    metrics,
  )

  const handleMetricsChange = (next: OverviewChartMetrics) => {
    setMetrics(next)
    save(view, next)
  }

  return (
    <>
      <OverviewChartWidget
        view={view}
        dateFrom={dateFrom}
        dateTo={dateTo}
        metrics={metrics}
        onMetricsChange={handleMetricsChange}
        chart={chart}
        loading={loading}
        error={error}
        onRefresh={refresh}
        onOpenConversions={() => setConversionsOpen(true)}
        onOpenSettings={() => router.push('/hub/settings')}
        onUntrack={onUntrack}
        onPin={onPin}
        fillHeight={fillHeight}
        withChrome={withChrome}
        flat={flat}
        {...decisions.chartProps}
      />
      {decisions.dialogs}
      <ProjectConversionsDialog
        projectId={view.projectId}
        open={conversionsOpen}
        onOpenChange={setConversionsOpen}
      />
    </>
  )
}
