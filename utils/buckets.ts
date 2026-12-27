/**
 * The columns of a chart: a day, a week or a month each. The same rules as the
 * backend's grid (`common/periods.ts`), for numbers that come
 * per day and are put together here.
 *
 * Weeks are counted back from the last day, so every one of them is a full
 * 7 days: a half week would look like a crash. Months are calendar months.
 */

import type { BucketSize, DateRange } from '@/types/dates'
import { addDays, daysBetween, startOfMonth } from './dateHelpers'

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']

export interface Bucket extends DateRange {
  label: string
}

const shortDate = (iso: string) => `${MONTHS[Number(iso.slice(5, 7)) - 1]} ${Number(iso.slice(8))}`

function bucketLabel(size: BucketSize, { from, to }: DateRange, days: number): string {
  if (size === 'month') return MONTHS[Number(from.slice(5, 7)) - 1]!
  if (size === 'week' && from !== to)
    return from.slice(0, 7) === to.slice(0, 7)
      ? `${shortDate(from)}–${Number(to.slice(8))}`
      : `${shortDate(from)}–${shortDate(to)}`
  // Weekdays repeat after a week.
  return size === 'day' && days <= 7
    ? WEEKDAYS[new Date(`${from}T00:00:00Z`).getUTCDay()]!
    : shortDate(from)
}

/** Every column in the range, first to last. Hours aren't days: they count as days here. */
export function bucketsIn(size: BucketSize, range: DateRange): Bucket[] {
  if (size === 'hour') size = 'day'
  const days = daysBetween(range.from, range.to) + 1
  const buckets: Bucket[] = []
  // From the end, so that a column cut short is the first one.
  let to = range.to
  while (to >= range.from) {
    const start = size === 'day' ? to : size === 'week' ? addDays(to, -6) : startOfMonth(to)
    const from = start < range.from ? range.from : start
    buckets.unshift({ from, to, label: bucketLabel(size, { from, to }, days) })
    to = addDays(from, -1)
  }
  return buckets
}

/** Puts numbers that come one per day, from the range's first day on, into columns. */
export function groupDays<T extends { value: number; label?: string }>(
  days: readonly T[],
  size: BucketSize,
  range: DateRange,
): { label: string; value: number }[] {
  // One day by the hour: the points already are the columns.
  if (size === 'hour') return days.map(d => ({ label: d.label ?? '', value: d.value }))
  return bucketsIn(size, range).map(({ from, to, label }) => ({
    label,
    value: days
      .slice(daysBetween(range.from, from), daysBetween(range.from, to) + 1)
      .reduce((sum, day) => sum + day.value, 0),
  }))
}
