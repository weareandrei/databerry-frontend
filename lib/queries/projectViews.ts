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

import { queryOptions } from '@tanstack/react-query'
import { ALGORITHM, withSignal } from '@/lib/api'
import type { Widget } from '@/types/widget'

export const projectViewKeys = {
  all: ['project-views'] as const,
  project: (projectId: string) => ['project-views', projectId] as const,
  container: (params: {
    projectId: string
    folderId: string | null
    dateFrom: string
    dateTo: string
  }) => ['project-views', params.projectId, params] as const,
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
