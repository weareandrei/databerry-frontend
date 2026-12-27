'use client'

/**
 * The timeline's category chips (Visits, Sign-ups, Payments…, each with its
 * count) and the filtering they drive. Shared by the hub's timeline and the
 * landing's showcase of it.
 */

import { useMemo, useState } from 'react'
import { cn } from '@/lib/utils'
import { Button } from '@/components/ui/button'
import type { ActivityCategory, ActivityEvent } from '@/lib/api'
import { buildDayMarks, countByCategory, type DayMarks } from './activityLayout'
import { CATEGORY_STYLE, DRAWN_CATEGORIES, type DrawnCategory } from './activityStyle'

/** The events laid out by day, minus the categories switched off. */
export function useActivityFilter(events: ActivityEvent[]) {
  const [hidden, setHidden] = useState<Set<DrawnCategory>>(new Set())
  const counts = useMemo(() => countByCategory(events), [events])
  const marksByDay = useMemo(() => {
    const all = buildDayMarks(events)
    if (hidden.size === 0) return all
    const filtered = new Map<string, DayMarks>()
    for (const [key, marks] of all) {
      filtered.set(key, {
        visits: hidden.has('visit') ? [] : marks.visits,
        points: marks.points.filter(p => !hidden.has(p.event.category as DrawnCategory)),
      })
    }
    return filtered
  }, [events, hidden])

  const toggle = (category: DrawnCategory) =>
    setHidden(prev => {
      const next = new Set(prev)
      if (next.has(category)) next.delete(category)
      else next.add(category)
      return next
    })

  return { counts, hidden, toggle, marksByDay }
}

export function ActivityFilters({
  counts,
  hidden,
  onToggle,
}: {
  counts: Map<ActivityCategory, number>
  hidden: Set<DrawnCategory>
  onToggle: (category: DrawnCategory) => void
}) {
  return (
    <div className="flex flex-wrap items-center gap-1.5">
      {DRAWN_CATEGORIES.filter(c => (counts.get(c) ?? 0) > 0).map(category => {
        const off = hidden.has(category)
        return (
          <Button
            key={category}
            variant="outline"
            size="sm"
            pill
            aria-pressed={!off}
            onClick={() => onToggle(category)}
            className={cn('gap-1.5', off ? 'border-dashed text-subtle' : 'text-foreground')}
          >
            <span
              className={cn(
                'size-2 rounded-full transition-opacity',
                CATEGORY_STYLE[category].dot,
                off && 'opacity-30',
              )}
            />
            {CATEGORY_STYLE[category].label}
            <span className="tabular-nums text-subtle">
              {(counts.get(category) ?? 0).toLocaleString()}
            </span>
          </Button>
        )
      })}
    </div>
  )
}
