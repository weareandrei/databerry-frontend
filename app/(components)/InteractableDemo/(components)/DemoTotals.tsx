'use client'

import { HEADLINE_HINTS } from '@/app/hub/(components)/widgets/overview/metricHints'
import { HeadlineNumbers } from '@/app/hub/(components)/widgets/overview/HeadlineNumbers'
import { comparisonRange, formatIsoDateRange } from '@/utils/dateHelpers'
import { useDemoContext } from './context/DemoContext'
import { demoTotal } from './context/demoOverviewChart'

/**
 * Revenue, customers, visitors and revenue per visitor of one project, or of
 * all of them added up.
 */
export function DemoTotals({ projectId = null }: { projectId?: string | null }) {
  const { projects: all, connections, globalDate, timeSeries } = useDemoContext()
  const projects = projectId ? all.filter(p => p.id === projectId) : all
  const hasRevenue = connections.some(
    c =>
      c.type === 'stripe_manual' &&
      (c.projectId === null || projects.some(p => p.id === c.projectId)),
  )
  const before = comparisonRange(globalDate, globalDate.period)

  /** `null` when one of them is missing: part of a total would look like a drop. */
  const sum = (metric: 'revenue' | 'visitors' | 'conversions', range: { from: string; to: string }) =>
    projects.reduce<number | null>((n, p) => {
      const value = demoTotal(p.id, range, timeSeries, metric)
      return n === null || value === null ? null : n + value
    }, 0)
  const total = (metric: 'revenue' | 'visitors' | 'conversions') => ({
    value: sum(metric, globalDate),
    previous: sum(metric, before),
  })
  const perVisitor = (range: { from: string; to: string }) => {
    const revenue = sum('revenue', range)
    const visitors = sum('visitors', range)
    return revenue !== null && visitors ? revenue / visitors : null
  }

  return (
    <HeadlineNumbers
      spread
      numbers={[
        ...(hasRevenue
          ? [
              { id: 'revenue', label: 'Revenue', hint: HEADLINE_HINTS.revenue, format: 'money' as const, ...total('revenue') },
              { id: 'customers', label: 'Customers', hint: HEADLINE_HINTS.customers, format: 'count' as const, ...total('conversions') },
            ]
          : []),
        { id: 'visitors', label: 'Visitors', hint: HEADLINE_HINTS.visitors, format: 'count', ...total('visitors') },
        ...(hasRevenue
          ? [
              {
                id: 'per-visitor',
                label: 'Revenue per visitor',
                hint: HEADLINE_HINTS.revenuePerVisitor,
                format: 'money' as const,
                value: perVisitor(globalDate),
                previous: perVisitor(before),
              },
            ]
          : []),
      ]}
      previousLabel={formatIsoDateRange(before.from, before.to)}
    />
  )
}
