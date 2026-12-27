import { COMPOSITE_VIEW_OPTIONS } from '@/constants/viewOptions'
import type { Connection } from '@/types/connection'
import type { OverviewChartMetrics, ProjectOverviewChartConfig, Widget } from '@/types/widget'

/**
 * What a new chart shows: visitors as bars and revenue as the line, each
 * only when the project has a tool for it.
 */
export function defaultChartMetrics(
  connections: readonly Connection[],
  projectId: string | null,
): Pick<OverviewChartMetrics, 'primaryMetric' | 'secondaryMetric'> {
  const has = (types: readonly string[]) =>
    connections.some(c => types.includes(c.type) && (!c.projectId || c.projectId === projectId))
  return {
    primaryMetric: has(['posthog', 'google_analytics']) ? 'visitors' : null,
    secondaryMetric: has(['stripe', 'stripe_manual']) ? 'revenue' : null,
  }
}

/** A project's overview graph, to be created. */
export function newOverviewChart(
  projectId: string,
  config: ProjectOverviewChartConfig,
): Omit<Widget, 'id' | 'userId' | 'createdAt' | 'isPinned'> {
  return {
    projectId,
    folderId: null,
    connectionId: null,
    connectionType: 'composite',
    type: 'project_overview',
    name: COMPOSITE_VIEW_OPTIONS.find(o => o.type === 'project_overview')!.name,
    config: { ...config },
    value: null,
  }
}
