'use client'

/** A project's revenue and visitors, above its empty chat. */

import { useSelector } from 'react-redux'
import { HeadlineNumbers } from '@/app/hub/(components)/widgets/overview/HeadlineNumbers'
import type { RootState } from '@/store'
import { useProjectHeadlines } from './useProjectHeadlines'

export function ProjectTotals({ projectId }: { projectId: string }) {
  const { globalDateFrom, globalDateTo } = useSelector((s: RootState) => s.ui)
  const { numbers, previousLabel } = useProjectHeadlines({
    projectId,
    dateFrom: globalDateFrom,
    dateTo: globalDateTo,
  })
  // Only what's there: connecting tools has its own button below.
  const connected = numbers.filter(n => !n.connect)
  if (connected.length === 0) return null
  return <HeadlineNumbers spread numbers={connected} previousLabel={previousLabel} />
}
