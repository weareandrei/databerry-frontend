/** The demo's selected dates: a fixed "today", and the real app's rules from there. */
import { useCallback, useState } from 'react'
import { currentPeriod, shiftPeriod, upToToday } from '@/utils/dateHelpers'
import { BUCKET_OF_PERIOD, type DatePeriod, type DateRange } from '@/types/dates'
import type { DemoGlobalDate } from './demoContextTypes'

export const TODAY_ISO = '2026-04-26'
export const WEEK_AGO_ISO = '2026-04-20'

function datesFor(period: DatePeriod, range: DateRange): DemoGlobalDate {
  return {
    period,
    bucketSize: BUCKET_OF_PERIOD[period],
    from: range.from,
    to: upToToday(range, TODAY_ISO).to,
    periodEnd: range.to,
  }
}

export function useDemoGlobalDate() {
  const [globalDate, setGlobalDate] = useState<DemoGlobalDate>(() =>
    datesFor('week', currentPeriod('week', TODAY_ISO)),
  )

  const setGlobalPeriod = useCallback((period: DatePeriod) => {
    setGlobalDate(datesFor(period, currentPeriod(period, TODAY_ISO)))
  }, [])

  const shiftGlobalPeriod = useCallback((direction: 1 | -1) => {
    setGlobalDate(prev => {
      const range = shiftPeriod(prev.period, { from: prev.from, to: prev.periodEnd }, direction, TODAY_ISO)
      return range ? datesFor(prev.period, range) : prev
    })
  }, [])

  return { globalDate, setGlobalPeriod, shiftGlobalPeriod }
}
