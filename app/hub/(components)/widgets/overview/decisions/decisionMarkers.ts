/** Which column of the overview graph each decision sits on, and how its date is written. */

import type { Decision, OverviewBucket } from '@/lib/api'
import type { ChartMarker } from '../TwoToneChart'

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']

/** Decisions in the same column share a flag. */
export function decisionMarkers(
  decisions: readonly Decision[],
  buckets: readonly OverviewBucket[],
  range: { from: string; to: string },
): ChartMarker[] {
  const byColumn = new Map<number, Decision[]>()
  for (const decision of decisions) {
    const day = decision.happenedOn
    if (day < range.from || day > range.to) continue
    const index = buckets.findLastIndex(b => b.start !== undefined && b.start <= day)
    if (index === -1) continue
    byColumn.set(index, [...(byColumn.get(index) ?? []), decision])
  }
  return [...byColumn]
    .sort(([a], [b]) => a - b)
    .map(([index, items]) => ({
      key: items.map(d => d.id).join(','),
      index,
      titles: items.map(d => d.title),
    }))
}

/** "Mon, 8 Dec" (+ year when not this year). */
export function formatDecisionDate(ymd: string, now = new Date()): string {
  const d = new Date(`${ymd}T00:00:00Z`)
  if (Number.isNaN(d.getTime())) return ymd
  const base = `${WEEKDAYS[d.getUTCDay()]}, ${d.getUTCDate()} ${MONTHS[d.getUTCMonth()]}`
  return d.getUTCFullYear() === now.getFullYear() ? base : `${base} ${d.getUTCFullYear()}`
}

/** "8 Dec" — for short ranges ("8 Dec – 4 Jan"). */
export function formatShortDate(ymd: string): string {
  const d = new Date(`${ymd}T00:00:00Z`)
  if (Number.isNaN(d.getTime())) return ymd
  return `${d.getUTCDate()} ${MONTHS[d.getUTCMonth()]}`
}

/** Today in the viewer's timezone, `YYYY-MM-DD`. */
export function localToday(now = new Date()): string {
  const y = now.getFullYear()
  const m = String(now.getMonth() + 1).padStart(2, '0')
  const d = String(now.getDate()).padStart(2, '0')
  return `${y}-${m}-${d}`
}
