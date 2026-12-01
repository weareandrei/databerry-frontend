/**
 * The timeline as a phone-sized feed: newest first, one section per day.
 * A run of page views by the same person (gaps ≤ 30 min) becomes one
 * "browsed N pages" item; page leaves are dropped.
 */
import type { ActivityEvent } from '@/lib/api'
import { dayKeyOf } from '@/app/hub/project/(components)/activity-timeline/activityLayout'
import type { DrawnCategory } from '@/app/hub/project/(components)/activity-timeline/activityStyle'

const SESSION_GAP_MS = 30 * 60 * 1000

export type FeedItem =
  | { kind: 'event'; key: string; t: number; category: DrawnCategory; event: ActivityEvent }
  | {
      kind: 'visits'
      key: string
      t: number
      category: 'visit'
      personId: string
      from: number
      to: number
      paths: string[]
      count: number
      source: string
    }

export interface FeedSection {
  key: string
  title: string
  data: FeedItem[]
}

export function buildFeed(events: ActivityEvent[], hidden: Set<DrawnCategory>): FeedSection[] {
  const items: FeedItem[] = []
  const openSession = new Map<string, Extract<FeedItem, { kind: 'visits' }>>()

  const sorted = [...events].sort((a, b) => Date.parse(a.at) - Date.parse(b.at))
  for (const event of sorted) {
    const t = Date.parse(event.at)
    if (!Number.isFinite(t) || event.category === 'leave') continue
    const category = event.category as DrawnCategory
    if (hidden.has(category)) continue

    if (category === 'visit') {
      const open = openSession.get(event.personId)
      if (open && t - open.to <= SESSION_GAP_MS && dayKeyOf(new Date(open.from)) === dayKeyOf(new Date(t))) {
        open.to = t
        open.t = t
        open.count += 1
        if (event.path && !open.paths.includes(event.path)) open.paths.push(event.path)
        continue
      }
      const session: Extract<FeedItem, { kind: 'visits' }> = {
        kind: 'visits',
        key: event.id,
        t,
        category: 'visit',
        personId: event.personId,
        from: t,
        to: t,
        paths: event.path ? [event.path] : [],
        count: 1,
        source: event.source,
      }
      openSession.set(event.personId, session)
      items.push(session)
      continue
    }

    items.push({ kind: 'event', key: event.id, t, category, event })
  }

  items.sort((a, b) => b.t - a.t)

  const sections: FeedSection[] = []
  for (const item of items) {
    const key = dayKeyOf(new Date(item.t))
    let section = sections[sections.length - 1]
    if (!section || section.key !== key) {
      section = { key, title: dayTitle(item.t), data: [] }
      sections.push(section)
    }
    section.data.push(item)
  }
  return sections
}

const dayFmt = new Intl.DateTimeFormat(undefined, { weekday: 'long', month: 'short', day: 'numeric' })

function dayTitle(t: number): string {
  const key = dayKeyOf(new Date(t))
  const today = new Date()
  if (key === dayKeyOf(today)) return 'Today'
  today.setDate(today.getDate() - 1)
  if (key === dayKeyOf(today)) return 'Yesterday'
  return dayFmt.format(t)
}
