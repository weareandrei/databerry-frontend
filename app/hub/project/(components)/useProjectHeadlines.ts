'use client'

import type { HeadlineNumber } from '@/app/hub/(components)/widgets/overview/HeadlineNumbers'
import { useHubPanel } from '@/hooks/useHubPanel'
import { useProjectConnections } from '@/hooks/useProjectConnections'
import { HEADLINE_HINTS } from '@/app/hub/(components)/widgets/overview/metricHints'
import { useOverviewNumbers, usePeriodOf, type OverviewRange } from '@/lib/queries/overview'
import { comparisonRange, formatIsoDateRange } from '@/utils/dateHelpers'

const METRICS = ['revenue', 'visitors'] as const

/** A project's revenue and visitors; one without its tool offers to connect it. */
export function useProjectHeadlines({ projectId, dateFrom, dateTo }: OverviewRange) {
  const panel = useHubPanel()
  const { find, loading: connectionsLoading } = useProjectConnections(projectId)
  const { data, isPending } = useOverviewNumbers({ projectId, dateFrom, dateTo }, METRICS)

  const period = usePeriodOf(dateFrom, dateTo)
  // What the backend compared with, else the same rule worked out here.
  const before =
    data?.previousFrom && data.previousTo
      ? { from: data.previousFrom, to: data.previousTo }
      : comparisonRange({ from: dateFrom, to: dateTo }, period)
  const loading = isPending || connectionsLoading
  const hasTraffic = !!find('google_analytics') || !!find('posthog')
  const currency = data?.revenueCurrency ?? undefined

  const numbers: HeadlineNumber[] = [
    {
      id: 'revenue',
      label: 'Revenue',
      hint: HEADLINE_HINTS.revenue,
      format: 'money',
      currency,
      loading,
      value: data?.numbers.revenue?.value ?? null,
      previous: data?.numbers.revenue?.previous ?? null,
      connect:
        loading || find('stripe_manual')
          ? undefined
          : {
              name: 'Stripe',
              run: () => panel.open({ kind: 'connections', projectId, connect: 'stripe_manual' }),
            },
    },
    {
      id: 'visitors',
      label: 'Visitors',
      hint: HEADLINE_HINTS.visitors,
      format: 'count',
      loading,
      value: data?.numbers.visitors?.value ?? null,
      previous: data?.numbers.visitors?.previous ?? null,
      connect:
        loading || hasTraffic
          ? undefined
          : {
              name: 'Google services',
              run: () =>
                panel.open({ kind: 'connections', projectId, connect: 'google_analytics' }),
            },
    },
  ]

  return { numbers, previousLabel: formatIsoDateRange(before.from, before.to) }
}
