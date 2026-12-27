'use client'

/**
 * Views (widgets) of one container — a project root or a folder — for a
 * date range. Backs `useProjectView`.
 *
 * Keyed by container + range, so a slow response for the previous range or
 * folder can never overwrite the current one (the old `loadViews` effect
 * had no cancellation and raced on quick range / folder switches), and the
 * superseded request is aborted.
 */

import { useCallback } from 'react'
import { queryOptions, useMutation, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { ALGORITHM, withSignal } from '@/lib/api'
import type { ProjectOverviewChartConfig, Widget } from '@/types/widget'

export const projectViewKeys = {
  all: ['project-views'] as const,
  project: (projectId: string) => ['project-views', projectId] as const,
  container: (params: {
    projectId: string
    folderId: string | null
    dateFrom: string
    dateTo: string
  }) => ['project-views', params.projectId, params] as const,
  /** Every entry under a project holds a list of its views. */
  overviewChart: (projectId: string) => ['project-views', projectId, 'overview-chart'] as const,
}

export function projectViewsQueryOptions(params: {
  projectId: string
  folderId: string | null
  dateFrom: string
  dateTo: string
}) {
  const { projectId, folderId, dateFrom, dateTo } = params
  return queryOptions({
    queryKey: projectViewKeys.container(params),
    queryFn: ({ signal }): Promise<Widget[]> =>
      withSignal(signal, () =>
        folderId
          ? ALGORITHM.getWidgetsByFolder(folderId, dateFrom, dateTo)
          : ALGORITHM.getViewsByProject(projectId, dateFrom, dateTo),
      ),
  })
}

/** The project's overview graph, without the rest of the page; `null` if it was removed. */
export function overviewChartViewQueryOptions(projectId: string) {
  return queryOptions({
    queryKey: projectViewKeys.overviewChart(projectId),
    queryFn: ({ signal }) => withSignal(signal, () => ALGORITHM.getViewsByProject(projectId)),
    select: (views: Widget[]) => views.find(v => v.type === 'project_overview') ?? null,
  })
}

/** Saves what an overview graph shows; every loaded copy of it changes right away. */
export function useSaveOverviewChart(projectId: string) {
  const qc = useQueryClient()
  const key = projectViewKeys.project(projectId)

  const { mutate } = useMutation({
    // One after another, so quick picks can't overwrite each other.
    scope: { id: ['overview-chart', projectId].join(':') },
    mutationFn: ({ view, change }: { view: Widget; change: Partial<ProjectOverviewChartConfig> }) => {
      // The config is saved as a whole: start from the latest one.
      const latest = qc
        .getQueriesData<Widget[]>({ queryKey: key })
        .flatMap(([, views]) => views ?? [])
        .find(v => v.id === view.id)
      return ALGORITHM.updateView(view.id, {
        config: { ...(latest ?? view).config, ...change },
      })
    },
    onMutate: async ({ view, change }) => {
      await qc.cancelQueries({ queryKey: key })
      qc.setQueriesData<Widget[]>({ queryKey: key }, views =>
        views?.map(v => (v.id === view.id ? { ...v, config: { ...v.config, ...change } } : v)),
      )
    },
    onError: () => {
      void qc.invalidateQueries({ queryKey: key })
      toast.error('Couldn’t save what this graph shows')
    },
  })
  return useCallback(
    (view: Widget, change: Partial<ProjectOverviewChartConfig>) => mutate({ view, change }),
    [mutate],
  )
}
