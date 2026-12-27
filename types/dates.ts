/** The Day / Week / Month / Year switch: which calendar period every page shows. */
export type DatePeriod = 'day' | 'week' | 'month' | 'year'

/** What one column of a chart covers. */
export type BucketSize = 'hour' | 'day' | 'week' | 'month'

/** The columns each period is drawn in: a day by the hour, a year by the month. */
export const BUCKET_OF_PERIOD: Record<DatePeriod, BucketSize> = {
  day: 'hour',
  week: 'day',
  month: 'day',
  year: 'month',
}

export const isDatePeriod = (v: unknown): v is DatePeriod =>
  v === 'day' || v === 'week' || v === 'month' || v === 'year'

/** Both ends included, `YYYY-MM-DD`. */
export interface DateRange {
  from: string
  to: string
}
