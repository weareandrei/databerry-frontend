'use client'

/** Data for the Campaigns tile — one query per project + date range. */
import { useQuery } from '@tanstack/react-query'
import { PROJECT_OVERVIEW, withSignal } from '@/lib/api'
import { viewDataKeys } from '@/lib/queries/viewData'

export function useCampaignsData(projectId: string, dateFrom: string, dateTo: string) {
  return useQuery({
    queryKey: viewDataKeys.campaigns({ projectId, dateFrom, dateTo }),
    queryFn: ({ signal }) =>
      withSignal(signal, () => PROJECT_OVERVIEW.getCampaigns(projectId, dateFrom, dateTo)),
  })
}
