import type { OverviewBucket, OverviewChartResponse } from '@/lib/api'

const DAY_LABELS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']
const MONTH_LABELS = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec',
]

/**
 * The selected week or month stops at today, so early in a period the
 * chart only has a day or two — on a Monday, a single "Mon" bar. Extend
 * the buckets to the whole period, leaving the days still to come empty,
 * so the chart always shows the shape of the full week or month.
 *
 * Labels match the backend's grid (`chart/buckets.ts`): weekday names for
 * a week, "Nov 30" for a month. Daily mode (24 hours) is already complete.
 */
export function padChartToPeriod(
  chart: OverviewChartResponse,
  mode: 'daily' | 'weekly' | 'monthly',
  dateFrom: string,
): OverviewChartResponse {
  if (mode === 'daily' || chart.buckets.length === 0) return chart

  const start = new Date(`${dateFrom}T00:00:00Z`)
  if (Number.isNaN(start.getTime())) return chart

  const length =
    mode === 'weekly'
      ? 7
      : new Date(Date.UTC(start.getUTCFullYear(), start.getUTCMonth() + 1, 0)).getUTCDate() -
        start.getUTCDate() +
        1
  if (chart.buckets.length >= length) return chart

  const future: OverviewBucket[] = []
  for (let i = chart.buckets.length; i < length; i++) {
    const day = new Date(start)
    day.setUTCDate(start.getUTCDate() + i)
    future.push({
      label:
        mode === 'weekly'
          ? DAY_LABELS[day.getUTCDay()]
          : `${MONTH_LABELS[day.getUTCMonth()]} ${day.getUTCDate()}`,
      total: 0,
      bySource: [],
      secondary: null,
    })
  }
  return { ...chart, buckets: [...chart.buckets, ...future] }
}
