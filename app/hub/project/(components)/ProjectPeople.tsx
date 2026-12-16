'use client'

/**
 * Project "People" table — the unique end-users in this project's
 * cross-platform identity graph, newest-seen first. A v1,
 * datafast-style table: Name · Email · Source · Country · Last seen.
 *
 * Data is the merged `people` graph (PostHog persons + Stripe
 * customers, bridged by email). Source / country / last-seen are
 * filled from each platform's data where available; "—" otherwise.
 * Opening it refreshes the list in the background when it's older than a
 * few minutes; "Refresh" does it on demand.
 *
 * Clicking a row opens `<PersonEventsSheet>` — a bottom sheet with
 * that person's event timeline (Stripe charges, PostHog activity, …).
 */

import { useEffect, useMemo, useState } from 'react'
import {
  AnalyticsNotice,
  usePeopleEmptyNotice,
} from '@/app/hub/(components)/widgets/overview/AnalyticsNotice'
import { toast } from 'sonner'
import { PersonAvatar } from './PersonAvatar'
import { SourceIcon } from '@/app/hub/(components)/widgets/(components)/SourceIcon'
import {
  ArrowsClockwise,
  DotsThreeVertical,
} from '@phosphor-icons/react'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import type { PersonRow } from '@/lib/api'
import { useRelativeAgo } from '@/hooks/useRelativeAgo'
import { usePeopleList, useSyncPeople } from '@/lib/queries/people'
import { sourceStyle } from '@/constants/trafficSources'
import { cn } from '@/lib/utils'
import { CountryFlag } from '@/components/CountryFlag'
import { SearchBar } from '@/components/SearchBar'
import { PersonEventsSheet } from './PersonEventsSheet'
import { PersonLastSeen } from './PersonLastSeen'

const REGION_NAMES =
  typeof Intl !== 'undefined' && 'DisplayNames' in Intl
    ? new Intl.DisplayNames(['en'], { type: 'region' })
    : null

function countryName(code: string): string {
  try {
    return REGION_NAMES?.of(code.toUpperCase()) ?? code.toUpperCase()
  } catch {
    return code.toUpperCase()
  }
}

function sourceLabel(src: string): string {
  return src === 'direct' ? 'Direct' : src
}

/**
 * Most-recently-seen FIRST (descending by last-seen); the earliest
 * last-seen sinks to the bottom. Unresolved timestamps sort last.
 */
function sortByLastSeen(rows: PersonRow[]): PersonRow[] {
  return [...rows].sort((a, b) => {
    if (!a.lastSeenAt) return 1
    if (!b.lastSeenAt) return -1
    return b.lastSeenAt.localeCompare(a.lastSeenAt)
  })
}

/**
 * People for the project, from the shared per-project people query
 * (`lib/queries/people`) — the same cache the Users tile reads, with one
 * shared poll while the server resyncs.
 * Polls never flip `loading`: the table stays on screen (with its skeleton
 * top-rows) and just swaps in fresher people until `isResyncing` is false.
 */
function useProjectPeople(projectId: string) {
  const list = usePeopleList(projectId)
  const syncPeople = useSyncPeople(projectId)
  const rows = list.data?.people
  const people = useMemo(
    () => (rows ? sortByLastSeen(rows) : list.isError ? [] : null),
    [rows, list.isError],
  )

  const sync = async () => {
    try {
      const res = await syncPeople.mutateAsync()
      const failures = res.connections.filter(c => c.error)
      if (res.inProgress) {
        toast.success('Still syncing in the background — people will appear as they arrive.')
      } else if (res.connections.length === 0) {
        toast.error('No identity sources connected to this project. Connect PostHog or Stripe first.')
      } else if (failures.length > 0) {
        // Surface the real reason (e.g. a missing migration) instead
        // of a silent "no people".
        toast.error(`Sync failed: ${failures[0].error}`)
      } else {
        toast.success(`Synced ${res.processed} ${res.processed === 1 ? 'person' : 'people'}.`)
      }
    } catch (err) {
      toast.error(err instanceof Error ? `Sync failed: ${err.message}` : 'Sync failed.')
    }
  }

  return {
    people,
    loading: list.isPending,
    syncing: list.syncing,
    resyncing: list.isResyncing && !list.isError,
    /** When these people were last pulled from PostHog / Stripe. */
    lastSyncedAt: list.data?.lastSyncedAt ?? null,
    sync,
  }
}

/** People revealed per "Load more" press (accumulating, not paging). */
const PAGE_SIZE = 15

// Sticky header — `top-0 bg-white` keeps the column labels pinned while
// the body scrolls inside the max-height container.
const COL_HEAD =
  'sticky top-0 z-10 bg-white border-b border-stroke px-3 py-2 text-left text-xs font-medium text-subtle whitespace-nowrap'
const CELL = 'px-3 py-2.5 align-middle whitespace-nowrap'

/** Longest list shown in full; anything longer scrolls (8 rows ≈ 460px). */
const MAX_UNSCROLLED_ROWS = 7

/** Skeleton placeholder rows shown at the top while a resync is incoming. */
const RESYNC_SKELETON_ROWS = 2

/**
 * A shimmering placeholder row matching the people table's columns. Shown
 * at the top of the list while the backend resyncs, signalling that fresher
 * people are on the way without hiding the data we already have.
 */
function PersonSkeletonRow() {
  return (
    <tr aria-hidden className="animate-pulse">
      <td className={CELL}>
        <div className="flex items-center gap-2.5">
          <div className="h-9 w-9 shrink-0 rounded-full bg-black/[0.06]" />
          <div className="flex flex-col gap-1.5">
            <div className="h-3 w-28 rounded bg-black/[0.06]" />
            <div className="h-2.5 w-40 rounded bg-black/[0.04]" />
          </div>
        </div>
      </td>
      <td className={CELL}>
        <div className="h-3 w-20 rounded bg-black/[0.06]" />
      </td>
      <td className={CELL}>
        <div className="h-3 w-16 rounded bg-black/[0.06]" />
      </td>
      <td className={CELL}>
        <div className="h-3 w-14 rounded bg-black/[0.06]" />
      </td>
    </tr>
  )
}

export function ProjectPeople({ projectId }: { projectId: string }) {
  const { people, loading, syncing, resyncing, lastSyncedAt, sync } = useProjectPeople(projectId)
  const syncedAgo = useRelativeAgo(lastSyncedAt)
  // Empty → "Sync people" only when this project has a PostHog / Stripe
  // connection to sync from; otherwise a way to link one.
  const emptyNotice = usePeopleEmptyNotice(projectId, sync, syncing)
  const isEmpty = !loading && !syncing && !resyncing && (!people || people.length === 0)

  // Row click → open the event-timeline bottom sheet for that person.
  const [selected, setSelected] = useState<PersonRow | null>(null)

  // Client-side filter by name OR email over the fetched list.
  const [query, setQuery] = useState('')
  const normalizedQuery = query.trim().toLowerCase()
  const filtered =
    people && normalizedQuery
      ? people.filter(
          p =>
            (p.displayName ?? '').toLowerCase().includes(normalizedQuery) ||
            (p.primaryEmail ?? '').toLowerCase().includes(normalizedQuery),
        )
      : (people ?? [])

  // Accumulating reveal: start at PAGE_SIZE, "Load more" adds another
  // PAGE_SIZE while KEEPING what's shown. Reset to the first page on a
  // fresh load / re-sync OR a new search.
  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE)
  useEffect(() => setVisibleCount(PAGE_SIZE), [people, normalizedQuery])

  const visible = filtered.slice(0, visibleCount)
  const remaining = filtered.length - visible.length
  const scrolls = visible.length + (resyncing ? RESYNC_SKELETON_ROWS : 0) > MAX_UNSCROLLED_ROWS

  return (
    <div className="flex h-full flex-col">
      {/* Search + menu only once there's something to search or refresh. */}
      {!isEmpty && (
        <div className="flex items-center justify-between gap-3 mb-4">
          <SearchBar
            value={query}
            onChange={setQuery}
            placeholder="Search by name or email…"
          />

          <p className="ml-auto min-w-0 truncate text-xs text-subtle">
            {syncing || resyncing
              ? 'Updating user list…'
              : syncedAgo && `User list updated ${syncedAgo}`}
          </p>

          {/* 3-dots menu — the reload/sync action lives here now. */}
          <DropdownMenu>
            <DropdownMenuTrigger
              aria-label="People options"
              className="flex items-center justify-center w-8 h-8 rounded-full border border-stroke bg-white text-muted-foreground shadow-sm hover:bg-black/[0.04] active:bg-black/[0.08] transition-colors cursor-pointer shrink-0"
            >
              <DotsThreeVertical size={16} weight="bold" />
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-36">
              <DropdownMenuItem
                onClick={sync}
                disabled={syncing}
                className="text-sm gap-2"
              >
                <ArrowsClockwise
                  size={13}
                  weight="bold"
                  className={syncing ? 'animate-spin' : ''}
                />
                Refresh
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      )}

      {/* Full skeleton while loading OR while a refresh/sync is in flight.
          `sync()` flips `syncing` immediately (the people re-fetch only
          runs after it finishes), so without `|| syncing` the stale rows
          would just sit there for the whole refresh. We also show it when a
          background resync is running and we have nothing to show yet —
          better than flashing the "No people yet" empty state while data is
          actively being pulled in. */}
      {loading || syncing || (resyncing && (!people || people.length === 0)) ? (
        <div className="space-y-2 animate-pulse">
          {Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="h-11 rounded-lg bg-black/[0.04]" />
          ))}
        </div>
      ) : !people || people.length === 0 ? (
        <AnalyticsNotice variant="plain" content={emptyNotice} />
      ) : filtered.length === 0 ? (
        <p className="text-xs text-subtle py-8 text-center">
          No people match &ldquo;{query.trim()}&rdquo;.
        </p>
      ) : (
        // A long list scrolls inside the card: 460px tall, or more when the
        // card beside it is taller, so it never stops short of the bottom.
        // "Load more" is at the end of the scroll.
        <div className={cn('overflow-auto', scrolls && 'min-h-0 flex-[1_0_460px]')}>
          <table className="w-full text-sm">
            <thead>
              <tr>
                <th className={COL_HEAD}>Person</th>
                <th className={COL_HEAD}>Source</th>
                <th className={COL_HEAD}>Country</th>
                <th className={COL_HEAD}>Last seen</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-stroke">
              {/* Resync in flight → top rows are skeletons (not data), so
                  users see that fresher people are landing. The people we
                  already have stay visible right below. */}
              {resyncing &&
                Array.from({ length: RESYNC_SKELETON_ROWS }).map((_, i) => (
                  <PersonSkeletonRow key={`resync-skeleton-${i}`} />
                ))}
              {visible.map(p => (
                <tr
                  key={p.id}
                  onClick={() => setSelected(p)}
                  className="cursor-pointer hover:bg-surface/60 transition-colors"
                >
                  <td className={CELL}>
                    <div className="flex items-center gap-2.5">
                      <PersonAvatar
                        seed={p.id}
                        name={p.displayName ?? p.primaryEmail}
                        size={36}
                      />
                      {/* Name + email stacked. Most people have no name, so the
                          email is the stable identifier — it always renders.
                          When a name exists it sits bold on top with the email
                          de-emphasised beneath (two-line row); otherwise the
                          email is the single line. Rows differing in height is
                          expected and fine. */}
                      <div className="flex min-w-0 flex-col leading-tight">
                        {p.displayName && (
                          <span className="font-medium text-foreground">
                            {p.displayName}
                          </span>
                        )}
                        {p.primaryEmail ? (
                          <span
                            className={
                              p.displayName ? 'text-xs text-subtle' : 'text-muted-foreground'
                            }
                          >
                            {p.primaryEmail}
                          </span>
                        ) : (
                          !p.displayName && <span className="text-subtle">—</span>
                        )}
                      </div>
                    </div>
                  </td>
                  <td className={`${CELL} text-muted-foreground`}>
                    {p.initialSource ? (
                      <span className="inline-flex items-center gap-1.5">
                        <SourceIcon
                          sourceKey={p.initialSource}
                          label={p.initialSource}
                          logo={sourceStyle(p.initialSource).logo}
                          size={18}
                        />
                        {sourceLabel(p.initialSource)}
                      </span>
                    ) : (
                      '—'
                    )}
                  </td>
                  <td className={`${CELL} text-muted-foreground`}>
                    {p.country ? (
                      <span className="inline-flex items-center gap-1.5">
                        <CountryFlag code={p.country} name={countryName(p.country)} />
                        {countryName(p.country)}
                      </span>
                    ) : (
                      '—'
                    )}
                  </td>
                  <td className={CELL}>
                    {p.lastSeenAt ? <PersonLastSeen iso={p.lastSeenAt} /> : '—'}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>

          {/* Load more — inside the scroll area, so you scroll down to
              reach it. Reveals another PAGE_SIZE, keeping the rest. */}
          {remaining > 0 && (
            <div className="flex justify-center py-3">
              <button
                type="button"
                onClick={() => setVisibleCount(c => c + PAGE_SIZE)}
                className="inline-flex items-center gap-1.5 rounded-full border border-stroke bg-white px-4 py-2 text-xs font-medium text-foreground shadow-sm hover:bg-hover-fill transition-colors cursor-pointer"
              >
                Load more
                <span className="text-subtle">({remaining} left)</span>
              </button>
            </div>
          )}
        </div>
      )}

      <PersonEventsSheet person={selected} onClose={() => setSelected(null)} />
    </div>
  )
}
