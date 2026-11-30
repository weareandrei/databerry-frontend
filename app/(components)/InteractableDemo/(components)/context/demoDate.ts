/** Demo global date pill: the fixed "today", the initial range, and its state hook. */
import { useCallback, useState } from 'react'
import { shiftPeriod } from '@/utils/dateHelpers'
import { chooseGranularity } from './demoTimeSeries'
import type { DateMode, DemoGlobalDate } from './demoContextTypes'

// ─── Initial mock global date — last 7 days ending "today" ───────────────

export const TODAY_ISO = '2026-04-08'
export const WEEK_AGO_ISO = '2026-04-02'

export const INITIAL_DATE: DemoGlobalDate = {
  mode: 'daily',
  from: WEEK_AGO_ISO,
  to: TODAY_ISO,
}

export function useDemoGlobalDate() {
  const [globalDate, setGlobalDate] = useState<DemoGlobalDate>(INITIAL_DATE)

  // ─── Date ──────────────────────────────────────────────────────────────
  //
  // Mode and range are coupled both ways so picking either pill in
  // `<DemoTopBar>` produces a visible change:
  //   - Picking a MODE auto-selects a range whose auto-granularity
  //     matches: daily → last 7 d, weekly → last 30 d, monthly → last
  //     90 d. (Bare-mode toggle without a matching range was a no-op
  //     visually because `chartPoints`'s auto-bucketing reads off the
  //     range, not the mode label.)
  //   - Picking a RANGE auto-derives the mode from the same
  //     `chooseGranularity` logic, so the mode pill's label always
  //     mirrors what the chart is actually doing.
  // Real dashboard treats mode + range as independent dimensions
  // (mode = bucket granularity, range = period); for the demo we
  // collapse them so the two pills can't drift out of sync — gives a
  // simpler "picking either one makes things change" UX.
  const setGlobalDateMode = useCallback((mode: DateMode) => {
    setGlobalDate(() => {
      const to = TODAY_ISO
      // ISO-date math via Date arithmetic — safe for all reasonable
      // demo ranges (we never cross year boundaries by enough to
      // worry about leap-year DST etc.).
      const back = (n: number) => {
        const d = new Date(`${to}T00:00:00Z`)
        d.setUTCDate(d.getUTCDate() - n)
        return d.toISOString().slice(0, 10)
      }
      const from =
        mode === 'daily'
          ? back(6) // 7 days inclusive
          : mode === 'weekly'
            ? back(29) // 30 days inclusive
            : back(89) // 90 days inclusive (monthly)
      return { mode, from, to }
    })
  }, [])
  const setGlobalDateRange = useCallback((from: string, to: string) => {
    setGlobalDate(() => {
      // Derive the displayed mode from the picked range so the mode
      // pill's label stays honest. `chooseGranularity` returns
      // `'day' | 'week' | 'month'`; map onto the demo's three modes.
      const g = chooseGranularity(from, to)
      const mode: DateMode = g === 'day' ? 'daily' : g === 'week' ? 'weekly' : 'monthly'
      return { mode, from, to }
    })
  }, [])

  const shiftGlobalPeriod = useCallback((direction: 1 | -1) => {
    setGlobalDate(prev => {
      const { from, to } = shiftPeriod(prev.mode, prev.from, prev.to, direction)
      if (from > TODAY_ISO) return prev
      return {
        ...prev,
        from,
        to: to > TODAY_ISO ? TODAY_ISO : to,
      }
    })
  }, [])

  return { globalDate, setGlobalDateMode, setGlobalDateRange, shiftGlobalPeriod }
}
