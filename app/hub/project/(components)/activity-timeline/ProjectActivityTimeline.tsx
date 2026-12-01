'use client'

/**
 * The project's activity timeline: everything that happened — page
 * visits, sign-ups, new customers, payments, custom events — from every
 * synced connection, laid out as days (rows) × time of day (columns).
 * Filter chips toggle categories; clicking someone's marker opens their
 * full history.
 */

import { useEffect, useMemo, useState } from 'react'
import { useSelector } from 'react-redux'
import { CalendarBlank, Warning } from '@phosphor-icons/react'
import type { PersonRow } from '@/lib/api'
import { useActivityTimeline, useSyncPeople } from '@/lib/queries/people'
import type { RootState } from '@/store'
import { cn } from '@/lib/utils'
import {
  AnalyticsNotice,
  useHasPeopleSource,
  usePeopleEmptyNotice,
} from '@/app/hub/(components)/widgets/overview/AnalyticsNotice'
import { PersonEventsSheet } from '../PersonEventsSheet'
import { ActivityGrid } from './ActivityGrid'
import {
  buildDayMarks,
  countByCategory,
  daysInRange,
  rangeInstants,
  type DayMarks,
} from './activityLayout'
import { CATEGORY_STYLE, DRAWN_CATEGORIES, type DrawnCategory } from './activityStyle'

export function ProjectActivityTimeline({ projectId }: { projectId: string }) {
  const dateFrom = useSelector((s: RootState) => s.ui.globalDateFrom)
  const dateTo = useSelector((s: RootState) => s.ui.globalDateTo)
  const { from, to } = useMemo(() => rangeInstants(dateFrom, dateTo), [dateFrom, dateTo])
  const days = useMemo(() => daysInRange(dateFrom, dateTo), [dateFrom, dateTo])

  const { data, isPending, error } = useActivityTimeline(projectId, from, to)
  const syncPeople = useSyncPeople(projectId)
  const hasSource = useHasPeopleSource(projectId)
  const noSourceNotice = usePeopleEmptyNotice(
    projectId,
    () => void syncPeople.mutate(),
    syncPeople.isPending,
  )

  const [hidden, setHidden] = useState<Set<DrawnCategory>>(new Set())
  const [selected, setSelected] = useState<PersonRow | null>(null)
  // Client-only (the server can't know), so read after mount.
  const [modKey, setModKey] = useState('Ctrl')
  useEffect(() => {
    if (/Mac|iPhone|iPad/.test(navigator.platform)) setModKey('⌘')
  }, [])

  const counts = useMemo(() => countByCategory(data?.events ?? []), [data])
  const peopleById = useMemo(
    () => new Map((data?.people ?? []).map(p => [p.id, p] as const)),
    [data],
  )
  const marksByDay = useMemo(() => {
    const all = buildDayMarks(data?.events ?? [])
    if (hidden.size === 0) return all
    const filtered = new Map<string, DayMarks>()
    for (const [key, marks] of all) {
      filtered.set(key, {
        visits: hidden.has('visit') ? [] : marks.visits,
        points: marks.points.filter(p => !hidden.has(p.event.category as DrawnCategory)),
      })
    }
    return filtered
  }, [data, hidden])

  const toggle = (category: DrawnCategory) =>
    setHidden(prev => {
      const next = new Set(prev)
      if (next.has(category)) next.delete(category)
      else next.add(category)
      return next
    })

  if (isPending) return <TimelineSkeleton rows={Math.min(days.length, 10)} />

  if (error) {
    return (
      <AnalyticsNotice
        variant="plain"
        content={{
          tone: 'problem',
          icon: Warning,
          title: 'Couldn’t load the timeline',
          detail: error instanceof Error ? error.message : 'Try again in a moment.',
          action: null,
        }}
      />
    )
  }

  const totalDrawn = (data?.events ?? []).filter(e => e.category !== 'leave').length
  if (totalDrawn === 0) {
    return (
      <AnalyticsNotice
        variant="plain"
        content={
          hasSource
            ? {
                tone: 'setup',
                icon: CalendarBlank,
                title: 'Nothing happened in this period',
                detail: 'Pick a wider date range, or sync to pull the latest activity.',
                action: {
                  label: syncPeople.isPending ? 'Syncing…' : 'Sync now',
                  busy: syncPeople.isPending,
                  run: () => syncPeople.mutate(),
                },
              }
            : noSourceNotice
        }
      />
    )
  }

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-3">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        <div className="flex flex-wrap items-center gap-1.5">
          {DRAWN_CATEGORIES.filter(c => (counts.get(c) ?? 0) > 0).map(category => {
            const off = hidden.has(category)
            return (
              <button
                key={category}
                type="button"
                aria-pressed={!off}
                onClick={() => toggle(category)}
                className={cn(
                  'inline-flex h-7 cursor-pointer items-center gap-1.5 rounded-full border px-2.5 text-xs font-medium transition-[background-color,color,border-color,scale] duration-150 ease-out active:scale-[0.97]',
                  off
                    ? 'border-dashed border-stroke bg-white text-subtle'
                    : 'border-stroke bg-white text-foreground hover:bg-surface',
                )}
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
              </button>
            )
          })}
        </div>
        <p className="ml-auto text-[11px] text-subtle">
          {modKey} + scroll to zoom · times in your timezone
        </p>
      </div>

      {data?.truncated && (
        <p className="text-xs text-amber-700">
          Showing the first {data.events.length.toLocaleString()} events — pick a shorter range to
          see everything.
        </p>
      )}

      <ActivityGrid
        days={days}
        marksByDay={marksByDay}
        peopleById={peopleById}
        onOpenPerson={setSelected}
      />

      <PersonEventsSheet person={selected} onClose={() => setSelected(null)} />
    </div>
  )
}

function TimelineSkeleton({ rows }: { rows: number }) {
  return (
    <div className="flex min-h-0 flex-1 flex-col gap-3" aria-hidden>
      <div className="flex gap-1.5">
        {[72, 88, 80].map(w => (
          <div key={w} className="h-7 animate-pulse rounded-full bg-black/[0.05]" style={{ width: w }} />
        ))}
      </div>
      <div className="overflow-hidden rounded-xl border border-stroke">
        <div className="h-8 border-b border-stroke" />
        {Array.from({ length: Math.max(rows, 3) }).map((_, i) => (
          <div key={i} className="flex h-12 items-center gap-4 border-b border-stroke/70 px-3 last:border-b-0">
            <div className="h-3 w-16 animate-pulse rounded bg-black/[0.05]" />
            <div className="h-2 flex-1 animate-pulse rounded-full bg-black/[0.03]" />
          </div>
        ))}
      </div>
    </div>
  )
}
