import type { ChartPoint } from '@/components/charts/types'

const DAY_LABELS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']
const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/

/**
 * Per-view chart tiles get one point per day up to today, so early in a
 * week the chart is a single fat "Mon" bar. Extend the points to the whole
 * week or month, leaving days still to come at zero, so the tile always
 * shows the full period.
 *
 * The providers label their points differently, so the padding continues
 * whatever style the data already uses: weekday names (GA, PostHog,
 * Stripe by day) or ISO dates (PostHog event counts). Anything else —
 * Stripe's monthly week ranges ("Nov 1 – Nov 7"), hourly daily-mode
 * points — is already complete and left alone.
 */
export function padPointsToPeriod(
  points: ChartPoint[],
  mode: 'daily' | 'weekly' | 'monthly',
  dateFrom: string,
): ChartPoint[] {
  if (mode === 'daily' || points.length === 0) return points

  const first = points[0].label
  const kind = DAY_LABELS.includes(first) ? 'weekday' : ISO_DATE.test(first) ? 'iso' : null
  if (!kind) return points

  const start = new Date(`${dateFrom}T00:00:00Z`)
  if (Number.isNaN(start.getTime())) return points

  const length =
    mode === 'weekly'
      ? 7
      : new Date(Date.UTC(start.getUTCFullYear(), start.getUTCMonth() + 1, 0)).getUTCDate() -
        start.getUTCDate() +
        1
  if (points.length >= length) return points

  const padded = [...points]
  for (let i = points.length; i < length; i++) {
    const day = new Date(start)
    day.setUTCDate(start.getUTCDate() + i)
    padded.push({
      label: kind === 'weekday' ? DAY_LABELS[day.getUTCDay()] : day.toISOString().slice(0, 10),
      value: 0,
    })
  }
  return padded
}
