'use client'

/**
 * All projects added up, four numbers: revenue, recurring revenue when anyone
 * subscribes, customers and visitors, then revenue per visitor to fill in.
 */

import { useSelector } from 'react-redux'
import {
  HeadlineNumbers,
  type HeadlineNumber,
} from '@/app/hub/(components)/widgets/overview/HeadlineNumbers'
import { HEADLINE_HINTS } from '@/app/hub/(components)/widgets/overview/metricHints'
import { usePeriodOf, useWorkspaceTotals } from '@/lib/queries/overview'
import type { RootState } from '@/store'
import { comparisonRange, formatIsoDateRange } from '@/utils/dateHelpers'

const MAX = 4

const perVisitor = (revenue: number | null | undefined, visitors: number | null | undefined) =>
  revenue != null && visitors ? revenue / visitors : null

export function HomeTotals() {
  const { globalDateFrom, globalDateTo } = useSelector((s: RootState) => s.ui)
  const { data, isPending } = useWorkspaceTotals(globalDateFrom, globalDateTo)
  const period = usePeriodOf(globalDateFrom, globalDateTo)
  // What the backend compared with, else the same rule worked out here.
  const before =
    data?.previousFrom && data.previousTo
      ? { from: data.previousFrom, to: data.previousTo }
      : comparisonRange({ from: globalDateFrom, to: globalDateTo }, period)

  // Without Stripe a revenue of 0 would be a guess.
  const stripe = !data || data.hasRevenueSource !== false
  // Only for those who sell subscriptions: zero would just be noise otherwise.
  const recurring = !!data && data.mrr != null && (data.mrr > 0 || (data.previousMrr ?? 0) > 0)
  const currency = data?.revenueCurrency ?? undefined
  const loading = isPending

  const numbers: (HeadlineNumber | false)[] = [
    stripe && {
      id: 'revenue',
      label: 'Revenue',
      hint: HEADLINE_HINTS.revenue,
      format: 'money',
      currency,
      loading,
      value: data?.totalRevenue ?? null,
      previous: data?.previousRevenue ?? null,
    },
    recurring && {
      id: 'mrr',
      label: 'Recurring revenue',
      hint: HEADLINE_HINTS.recurring,
      format: 'money',
      currency,
      value: data.mrr ?? null,
      previous: data.previousMrr ?? null,
    },
    stripe && {
      id: 'customers',
      label: 'Customers',
      hint: HEADLINE_HINTS.customers,
      format: 'count',
      loading,
      value: data?.customers ?? null,
      previous: data?.previousCustomers ?? null,
    },
    {
      id: 'visitors',
      label: 'Visitors',
      hint: HEADLINE_HINTS.visitors,
      format: 'count',
      loading,
      value: data?.totalVisitors ?? null,
      previous: data?.previousVisitors ?? null,
    },
    stripe && {
      id: 'per-visitor',
      label: 'Revenue per visitor',
      hint: HEADLINE_HINTS.revenuePerVisitor,
      format: 'money',
      currency,
      loading,
      value: perVisitor(data?.totalRevenue, data?.totalVisitors),
      previous: perVisitor(data?.previousRevenue, data?.previousVisitors),
    },
  ]

  return (
    <HeadlineNumbers
      spread
      numbers={numbers.filter((n): n is HeadlineNumber => !!n).slice(0, MAX)}
      previousLabel={formatIsoDateRange(before.from, before.to)}
    />
  )
}
