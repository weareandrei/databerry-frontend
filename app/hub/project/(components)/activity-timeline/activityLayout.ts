/**
 * Pure layout for the activity timeline: one row per day, time of day
 * across. Turns the flat event list into per-day visit spans and point
 * markers, then groups whatever would overlap at the current zoom.
 *
 * Everything is in the viewer's local time: a row is a local calendar day
 * and x = time since that day's local midnight.
 */

import type { ActivityCategory, ActivityEvent } from '@/lib/api'

export const HOUR_MS = 60 * 60 * 1000
export const DAY_MS = 24 * HOUR_MS
/** A page view with no matching leave within this is a point-in-time visit. */
const MAX_VISIT_MS = 30 * 60 * 1000

export interface DayRow {
  /** `YYYY-MM-DD` (local). */
  key: string
  /** Local midnight, epoch ms. */
  start: number
  date: Date
}

/** A page visit: a page view, closed by its page leave when we have one. */
export interface VisitMark {
  id: string
  start: number
  /** null → no leave seen; drawn as a short tick. */
  end: number | null
  personId: string
  path: string | null
  event: ActivityEvent
}

/** Anything that isn't a page visit: payments, sign-ups, custom events… */
export interface PointMark {
  id: string
  t: number
  event: ActivityEvent
}

export interface DayMarks {
  visits: VisitMark[]
  points: PointMark[]
}

const pad = (n: number) => String(n).padStart(2, '0')
export const dayKeyOf = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`

function parseDay(key: string): Date {
  const [y, m, d] = key.split('-').map(Number)
  return new Date(y, m - 1, d)
}

/** Every local day from `dateFrom` to `dateTo` inclusive (`YYYY-MM-DD`). */
export function daysInRange(dateFrom: string, dateTo: string): DayRow[] {
  const out: DayRow[] = []
  const end = parseDay(dateTo).getTime()
  for (let d = parseDay(dateFrom); d.getTime() <= end; d.setDate(d.getDate() + 1)) {
    const date = new Date(d)
    out.push({ key: dayKeyOf(date), start: date.getTime(), date })
    if (out.length > 400) break
  }
  return out
}

/** The instants the API is asked for: local midnight → the midnight after `dateTo`. */
export function rangeInstants(dateFrom: string, dateTo: string): { from: string; to: string } {
  const from = parseDay(dateFrom)
  const to = parseDay(dateTo)
  to.setDate(to.getDate() + 1)
  return { from: from.toISOString(), to: to.toISOString() }
}

/**
 * Split events into per-day visits and points. A `$pageleave` closes the
 * same person's open page view on the same path (within 30 min); leaves
 * are never drawn on their own.
 */
export function buildDayMarks(events: ActivityEvent[]): Map<string, DayMarks> {
  const byDay = new Map<string, DayMarks>()
  const dayOf = (t: number) => {
    const key = dayKeyOf(new Date(t))
    let day = byDay.get(key)
    if (!day) {
      day = { visits: [], points: [] }
      byDay.set(key, day)
    }
    return day
  }
  const openVisit = new Map<string, VisitMark>()

  for (const event of events) {
    const t = Date.parse(event.at)
    if (!Number.isFinite(t)) continue

    if (event.category === 'visit') {
      const visit: VisitMark = {
        id: event.id,
        start: t,
        end: null,
        personId: event.personId,
        path: event.path ?? null,
        event,
      }
      dayOf(t).visits.push(visit)
      openVisit.set(event.personId, visit)
      continue
    }

    if (event.category === 'leave') {
      const open = openVisit.get(event.personId)
      if (
        open &&
        open.end == null &&
        t >= open.start &&
        t - open.start <= MAX_VISIT_MS &&
        (open.path == null || event.path == null || open.path === event.path)
      ) {
        // Don't run past the visit's own day.
        open.end = Math.min(t, startOfDay(open.start) + DAY_MS - 1)
      }
      openVisit.delete(event.personId)
      continue
    }

    dayOf(t).points.push({ id: event.id, t, event })
  }
  return byDay
}

function startOfDay(t: number): number {
  const d = new Date(t)
  d.setHours(0, 0, 0, 0)
  return d.getTime()
}

// ── Grouping at the current zoom ───────────────────────────────────────────

export interface PointCluster {
  key: string
  /** Centre, px from the row's left edge. */
  x: number
  items: PointMark[]
  from: number
  to: number
}

/**
 * Greedy left-to-right grouping: a marker closer than `minGapPx` to the
 * group's first marker joins it. Input must be time-sorted.
 */
export function clusterPoints(
  points: PointMark[],
  dayStart: number,
  pxPerMs: number,
  minGapPx = 16,
): PointCluster[] {
  const out: PointCluster[] = []
  let current: PointCluster | null = null
  let firstX = 0
  for (const p of points) {
    const x = (p.t - dayStart) * pxPerMs
    if (current && x - firstX < minGapPx) {
      current.items.push(p)
      current.to = p.t
      current.x = (firstX + x) / 2
      continue
    }
    firstX = x
    current = { key: p.id, x, items: [p], from: p.t, to: p.t }
    out.push(current)
  }
  return out
}

export interface VisitSpan {
  key: string
  x: number
  w: number
  items: VisitMark[]
  from: number
  to: number
}

/**
 * Visits counted per slice of the day (an hour when zoomed out, finer when
 * zoomed in), so a row reads as how busy each part of the day was rather
 * than a scatter of tiny bars. `minPx` keeps a slice wide enough to hover.
 */
export function bucketVisits(
  visits: VisitMark[],
  dayStart: number,
  pxPerMs: number,
  minPx = 12,
): VisitSpan[] {
  const steps = [5, 10, 15, 30, 60, 120, 180].map(m => m * 60 * 1000)
  const size = steps.find(s => s * pxPerMs >= minPx) ?? steps[steps.length - 1]
  const byBucket = new Map<number, VisitMark[]>()
  for (const v of visits) {
    const b = Math.floor((v.start - dayStart) / size)
    const list = byBucket.get(b)
    if (list) list.push(v)
    else byBucket.set(b, [v])
  }
  return [...byBucket.entries()]
    .sort(([a], [b]) => a - b)
    .map(([b, items]) => {
      const one = items.length === 1 ? items[0] : null
      return {
        key: `${dayStart}-${b}`,
        x: b * size * pxPerMs,
        w: size * pxPerMs,
        items,
        // One visit keeps its own times; a group shows the slice.
        from: one ? one.start : dayStart + b * size,
        to: one ? (one.end ?? one.start) : dayStart + (b + 1) * size,
      }
    })
}

/** Time between labelled ticks: the finest step that keeps labels ≥ `minPx` apart. */
export function tickStepMs(pxPerHour: number, minPx = 64): number {
  const steps = [1, 2, 5, 10, 15, 30, 60, 120, 180, 360].map(m => m * 60 * 1000)
  const pxPerMs = pxPerHour / HOUR_MS
  return steps.find(s => s * pxPerMs >= minPx) ?? steps[steps.length - 1]
}

export function countByCategory(events: ActivityEvent[]): Map<ActivityCategory, number> {
  const counts = new Map<ActivityCategory, number>()
  for (const e of events) counts.set(e.category, (counts.get(e.category) ?? 0) + 1)
  return counts
}
