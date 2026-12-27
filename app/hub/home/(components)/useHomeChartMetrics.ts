'use client'

/**
 * What a project's graph on Home shows. It's kept with the project's own graph
 * but apart from it: trying out metrics there doesn't change Home.
 */

import { useMemo, useState } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import {
  defaultChartMetrics,
  newOverviewChart,
} from '@/app/hub/(components)/widgets/overview/defaultChartMetrics'
import { useDashboard } from '@/contexts/DashboardContext'
import {
  overviewChartViewQueryOptions,
  projectViewKeys,
  useSaveOverviewChart,
} from '@/lib/queries/projectViews'
import type { OverviewChartMetrics, ProjectOverviewChartConfig } from '@/types/widget'

export function useHomeChartMetrics(projectId: string): {
  /** `null` while loading. */
  metrics: OverviewChartMetrics | null
  setMetrics: (next: OverviewChartMetrics) => void
} {
  const { connections: ctx, widgets } = useDashboard()
  const queryClient = useQueryClient()
  const { data: view, isPending, isError } = useQuery({
    ...overviewChartViewQueryOptions(projectId),
    // A project that is still being created has a temporary id.
    enabled: !projectId.startsWith('temp-'),
  })
  const save = useSaveOverviewChart(projectId)
  /** Shown until the graph it's saved with exists. */
  const [unsaved, setUnsaved] = useState<OverviewChartMetrics | null>(null)

  const metrics = useMemo(() => {
    if (unsaved) return unsaved
    const saved = (view?.config as Partial<ProjectOverviewChartConfig> | undefined)?.home
    if (saved) return saved
    if (isPending || ctx.loading) return null
    const defaults = defaultChartMetrics(ctx.connections, projectId)
    return { ...defaults, primaryMetric: 'visitors' as const }
  }, [unsaved, view, isPending, ctx.loading, ctx.connections, projectId])

  const setMetrics = (next: OverviewChartMetrics) => {
    if (view) return save(view, { home: next })
    setUnsaved(next)
    if (isError || isPending) {
      toast.error('Couldn’t save what this graph shows')
      return
    }
    // The project's graph was removed at some point: it comes back with this.
    void widgets
      .createWidgets([
        newOverviewChart(projectId, {
          ...defaultChartMetrics(ctx.connections, projectId),
          home: next,
        }),
      ])
      .then(async created => {
        if (!created) return
        await queryClient.invalidateQueries({ queryKey: projectViewKeys.project(projectId) })
        setUnsaved(null)
      })
  }

  return { metrics, setMetrics }
}
