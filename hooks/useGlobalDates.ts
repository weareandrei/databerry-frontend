'use client'

import { useCallback } from 'react'
import { useDispatch, useSelector } from 'react-redux'
import { EVENT, trackEvent } from '@/lib/posthog'
import type { AppDispatch, RootState } from '@/store'
import { setGlobalPeriod, shiftGlobalPeriod } from '@/store/slices/uiSlice'
import { BUCKET_OF_PERIOD, type DatePeriod } from '@/types/dates'
import { todayIn } from '@/utils/dateHelpers'

/**
 * The dates every page shows, and how to change them.
 *
 *   - `from` – `to`: what has happened of the period; numbers count this.
 *   - `from` – `periodEnd`: the whole period; graphs leave room for the rest.
 *   - `bucketSize`: what one column of a graph covers (a day goes by the hour).
 */
export function useGlobalDates() {
  const dispatch = useDispatch<AppDispatch>()
  const period = useSelector((s: RootState) => s.ui.globalPeriod)
  const from = useSelector((s: RootState) => s.ui.globalDateFrom)
  const to = useSelector((s: RootState) => s.ui.globalDateTo)
  const periodEnd = useSelector((s: RootState) => s.ui.globalPeriodEnd)
  const tz = useSelector((s: RootState) => s.ui.globalTimeZone)

  return {
    period,
    from,
    to,
    periodEnd,
    bucketSize: BUCKET_OF_PERIOD[period],
    atEnd: periodEnd >= todayIn(tz),
    onShift: useCallback((direction: 1 | -1) => void dispatch(shiftGlobalPeriod(direction)), [dispatch]),
    onPeriod: useCallback(
      (next: DatePeriod) => {
        if (next === period) return
        trackEvent(EVENT.DATE_MODE_CHANGED, { mode: next, previousMode: period })
        dispatch(setGlobalPeriod(next))
      },
      [dispatch, period],
    ),
  }
}
