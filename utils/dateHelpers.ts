/**
 * Calendar days as `YYYY-MM-DD` strings, the way the API takes them. Which day
 * it is depends on the user's timezone (`todayIn`); from there on it's only
 * calendar maths, done in UTC so that no clock change gets in the way.
 */

import type { DatePeriod, DateRange } from '@/types/dates'

const DAY_MS = 86_400_000
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']

const parse = (iso: string) => Date.parse(`${iso}T00:00:00Z`)
const toIso = (ms: number) => new Date(ms).toISOString().slice(0, 10)

/** Today for someone in that timezone; UTC while it isn't known yet. */
export function todayIn(tz: string | null, now = new Date()): string {
  // This locale writes dates as YYYY-MM-DD.
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: tz ?? 'UTC',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(now)
}

export const addDays = (iso: string, days: number) => toIso(parse(iso) + days * DAY_MS)

export const daysBetween = (from: string, to: string) => Math.round((parse(to) - parse(from)) / DAY_MS)

export const startOfMonth = (iso: string) => `${iso.slice(0, 7)}-01`

/** The first day of the month that many months away. */
function shiftMonths(iso: string, months: number): string {
  const [year, month] = iso.split('-').map(Number)
  return toIso(Date.UTC(year!, month! - 1 + months, 1))
}

// ── The selected period ─────────────────────────────────────────────────

/** Monday of the week the day is in. */
export function startOfWeek(iso: string): string {
  const weekday = new Date(parse(iso)).getUTCDay() // 0 = Sunday
  return addDays(iso, -((weekday + 6) % 7))
}

/** The calendar period `day` is in: that day, its Monday–Sunday, its month or its year. */
export function periodContaining(period: DatePeriod, day: string): DateRange {
  switch (period) {
    case 'day':
      return { from: day, to: day }
    case 'week': {
      const from = startOfWeek(day)
      return { from, to: addDays(from, 6) }
    }
    case 'month': {
      const from = startOfMonth(day)
      return { from, to: addDays(shiftMonths(from, 1), -1) }
    }
    case 'year':
      return { from: `${day.slice(0, 4)}-01-01`, to: `${day.slice(0, 4)}-12-31` }
  }
}

/** The period today is in. Its end can still be to come. */
export function currentPeriod(period: DatePeriod, today: string): DateRange {
  return periodContaining(period, today)
}

/** One period earlier or later; `null` when that hasn't started yet. */
export function shiftPeriod(
  period: DatePeriod,
  { from }: DateRange,
  direction: 1 | -1,
  today: string,
): DateRange | null {
  const start =
    period === 'day'
      ? addDays(from, direction)
      : period === 'week'
        ? addDays(from, direction * 7)
        : shiftMonths(from, direction * (period === 'year' ? 12 : 1))
  if (start > today) return null
  return periodContaining(period, start)
}

/** The part of a range that has happened: it stops at today. */
export function upToToday({ from, to }: DateRange, today: string): DateRange {
  return { from, to: to > today ? (from > today ? from : today) : to }
}

/** What the numbers of a range are compared with: as many days, right before it. */
export function previousRange({ from, to }: DateRange): DateRange {
  const days = daysBetween(from, to) + 1
  return { from: addDays(from, -days), to: addDays(from, -1) }
}

/** The same day of the month that many months away, or that month's last day. */
function shiftMonthsKeepingDay(iso: string, months: number): string {
  const first = shiftMonths(iso, months)
  const day = Number(iso.slice(8))
  const lastDay = new Date(Date.UTC(Number(first.slice(0, 4)), Number(first.slice(5, 7)), 0)).getUTCDate()
  return `${first.slice(0, 8)}${String(Math.min(day, lastDay)).padStart(2, '0')}`
}

/**
 * What these days are compared with, as the backend does it (`comparisonPeriod`):
 * the same days of the period before (this week so far against the same days of
 * last week, Dec 1–23 against Nov 1–23), not the days right before, which would
 * set a Monday–Wednesday against a Friday–Sunday. When the period before is too
 * short to hold them (all of March against February), the days right before.
 */
export function comparisonRange(range: DateRange, period?: DatePeriod): DateRange {
  const before = previousRange(range)
  if (!period || period === 'day') return before
  const from =
    period === 'week'
      ? addDays(range.from, -7)
      : shiftMonthsKeepingDay(range.from, period === 'month' ? -1 : -12)
  const to = addDays(from, daysBetween(range.from, range.to))
  return to < range.from ? { from, to } : before
}

// ── In words ────────────────────────────────────────────────────────────

/** "Dec 14 – 20, 2026", or `null` when one of the dates is missing or wrong. */
export function formatIsoDateRange(
  from: string | null | undefined,
  to: string | null | undefined,
): string | null {
  if (!from || !to || Number.isNaN(parse(from)) || Number.isNaN(parse(to))) return null
  const [start, end] = [new Date(parse(from)), new Date(parse(to))]
  const day = (d: Date) => `${MONTHS[d.getUTCMonth()]} ${d.getUTCDate()}`
  const year = end.getUTCFullYear()
  if (from === to) return `${day(end)}, ${year}`
  if (start.getUTCFullYear() !== year) return `${day(start)}, ${start.getUTCFullYear()} – ${day(end)}, ${year}`
  if (start.getUTCMonth() === end.getUTCMonth()) return `${day(start)} – ${end.getUTCDate()}, ${year}`
  return `${day(start)} – ${day(end)}, ${year}`
}

const MONTH_NAMES = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
]

/** The selected period in words: "Dec 22, 2026", "Dec 21 – 27, 2026", "December 2026", "2026". */
export function formatPeriod(period: DatePeriod, { from, to }: DateRange): string {
  if (period === 'year') return from.slice(0, 4)
  if (period === 'month') return `${MONTH_NAMES[Number(from.slice(5, 7)) - 1]} ${from.slice(0, 4)}`
  return formatIsoDateRange(from, to) ?? ''
}
