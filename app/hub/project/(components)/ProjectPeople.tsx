'use client'

/**
 * The people behind a project, most recently seen first: who, where from
 * and when last seen. They're put together from PostHog and Stripe, and
 * refresh by themselves when they're a few minutes old. Clicking one opens
 * them in the bottom bar's dialog.
 */

import { useEffect, useMemo, useState } from 'react'
import {
  AnalyticsNotice,
  usePeopleEmptyNotice,
} from '@/app/hub/(components)/widgets/overview/AnalyticsNotice'
import { toast } from 'sonner'
import { PersonAvatar } from './PersonAvatar'
import { SourceIcon } from '@/app/hub/(components)/widgets/(components)/SourceIcon'
import { WidgetTileMenu } from '@/app/hub/(components)/widgets/(components)/WidgetTileMenu'
import type { PersonRow } from '@/lib/api'
import { useRelativeAgo } from '@/hooks/useRelativeAgo'
import { usePeopleList, useSyncPeople } from '@/lib/queries/people'
import { sourceStyle } from '@/constants/trafficSources'
import { cn } from '@/lib/utils'
import { countryName } from '@/utils/countryName'
import { CountryFlag } from '@/components/CountryFlag'
import { useHubPanel } from '@/hooks/useHubPanel'
import { PersonLastSeen } from './PersonLastSeen'
import { Button } from '@/components/ui/button'
import { Pressable } from '@/components/ui/Pressable'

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

const COL_HEAD =
  'border-b border-stroke px-3 py-2 text-left text-xs font-medium text-subtle whitespace-nowrap'
const CELL = 'px-3 py-2.5 align-middle whitespace-nowrap'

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

export function ProjectPeople({ projectId, search }: { projectId: string; search: string }) {
  const panel = useHubPanel()
  const { people, loading, syncing, resyncing, lastSyncedAt, sync } = useProjectPeople(projectId)
  const syncedAgo = useRelativeAgo(lastSyncedAt)
  // Empty → "Sync people" only when this project has a PostHog / Stripe
  // connection to sync from; otherwise a way to link one.
  const emptyNotice = usePeopleEmptyNotice(projectId, sync, syncing)
  const isEmpty = !loading && !syncing && !resyncing && (!people || people.length === 0)

  // By name or email, over the fetched list.
  const normalizedQuery = search.trim().toLowerCase()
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

  return (
    <div className="flex h-full flex-col">
      {!isEmpty && (
        <div className="mb-3 flex items-center justify-end gap-3">
          <p className="min-w-0 truncate text-xs text-subtle">
            {syncing || resyncing
              ? 'Updating user list…'
              : syncedAgo && `User list updated ${syncedAgo}`}
          </p>

          <WidgetTileMenu
            connectionType="people"
            viewId="project-people"
            onRefresh={() => void sync()}
            refreshing={syncing}
          />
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
          No people match &ldquo;{search.trim()}&rdquo;.
        </p>
      ) : (
        <div className="overflow-x-auto">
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
                  onClick={() => panel.open({ kind: 'person', person: p })}
                  className="cursor-pointer hover:bg-surface/60 transition-colors"
                >
                  <td className={CELL}>
                    <div className="flex items-center gap-2.5">
                      <PersonAvatar
                        seed={p.id}
                        name={p.displayName ?? p.primaryEmail}
                        size={36}
                      />
                      {/* Most people have no name: then the email is the only line. */}
                      {/* For the keyboard: its click reaches the row, which does the opening. */}
                      <Pressable
                        press="none"
                        aria-haspopup="dialog"
                        className="flex min-w-0 flex-col rounded-md text-left leading-tight focus-visible:ring-foreground/30 focus-visible:ring-offset-2"
                      >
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
                      </Pressable>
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

          {remaining > 0 && (
            <div className="flex justify-center py-3">
              <Button
                variant="outline"
                size="sm"
                pill
                onClick={() => setVisibleCount(c => c + PAGE_SIZE)}
              >
                Load more
                <span className="text-subtle">({remaining} left)</span>
              </Button>
            </div>
          )}
        </div>
      )}

    </div>
  )
}
