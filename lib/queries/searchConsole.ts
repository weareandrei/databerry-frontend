import { useQuery } from '@tanstack/react-query'
import { SEARCH_CONSOLE, withSignal } from '@/lib/api'
import { viewDataKeys } from './viewData'

/**
 * Google searches the project's site showed up for (Search Console). Shared
 * by the overview's Searches tab on web and mobile; `enabled` lets a tab
 * fetch only once it's opened.
 */
export function useTopSearches(
  projectId: string,
  dateFrom: string,
  dateTo: string,
  { enabled = true }: { enabled?: boolean } = {},
) {
  return useQuery({
    queryKey: viewDataKeys.topSearches({ projectId, dateFrom, dateTo }),
    queryFn: ({ signal }) =>
      withSignal(signal, () => SEARCH_CONSOLE.getTopSearches(projectId, dateFrom, dateTo)),
    enabled: enabled && !!projectId,
    // Search Console updates a few times a day; no need to refetch often.
    staleTime: 5 * 60_000,
  })
}
