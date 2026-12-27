'use client'

/**
 * People queries — one cache per project, shared by every surface that
 * shows people:
 *
 *   - `usePeopleList(projectId)` — the people list (People page, Users
 *     tile). One request of up to `PEOPLE_LIST_LIMIT` rows; consumers
 *     that show fewer slice it. Carries `lastSyncedAt`: when these people
 *     were last pulled in. That date is about the people list ONLY —
 *     charts and totals are fetched live and have their own.
 *   - the status query — `isResyncing` from a 1-row, `autoResync=false`
 *     read, used to poll while a sync runs.
 *
 * Polling while the backend resyncs: the STATUS query is the only poller
 * (every 3s, only while `isResyncing`). Mounted list consumers follow it —
 * each status tick refetches the list once (deduped across consumers), so
 * fresher people swap in as before. (The list only polls itself if its
 * own read says "resyncing" while the status read doesn't.) This replaces
 * independent 3s pollers (People page, Users tile) per
 * project.
 */

import { useEffect, useRef } from 'react'
import {
  queryOptions,
  useIsMutating,
  useMutation,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query'
import { ALGORITHM, withSignal, type PeopleListResult } from '@/lib/api'
import { getQueryClient } from './queryClient'

/** Poll cadence while the backend reports `isResyncing`. */
const RESYNC_POLL_MS = 3000

/** Rows fetched for the shared list — the most any consumer shows. */
export const PEOPLE_LIST_LIMIT = 500

export const peopleKeys = {
  all: ['people'] as const,
  project: (projectId: string) => ['people', projectId] as const,
  list: (projectId: string) => ['people', projectId, 'list'] as const,
  status: (projectId: string) => ['people', projectId, 'status'] as const,
  sync: (projectId: string) => ['people', projectId, 'sync'] as const,
  events: (personId: string, limit: number) => ['people', 'events', personId, limit] as const,
  timeline: (projectId: string, from: string, to: string) =>
    ['people', projectId, 'timeline', from, to] as const,
}

export interface PeopleSyncStatus {
  lastSyncedAt: string | null
  isResyncing: boolean
}

export function peopleStatusQueryOptions(projectId: string) {
  return queryOptions({
    queryKey: peopleKeys.status(projectId),
    queryFn: async ({ signal }): Promise<PeopleSyncStatus> => {
      const result = await withSignal(signal, () =>
        ALGORITHM.getPeople(projectId, { limit: 1, autoResync: false }),
      )
      return { lastSyncedAt: result.lastSyncedAt, isResyncing: result.isResyncing }
    },
    refetchInterval: query => (query.state.data?.isResyncing ? RESYNC_POLL_MS : false),
  })
}

export function peopleListQueryOptions(projectId: string) {
  return queryOptions({
    queryKey: peopleKeys.list(projectId),
    queryFn: async ({ signal }): Promise<PeopleListResult> => {
      const result = await withSignal(signal, () =>
        ALGORITHM.getPeople(projectId, { limit: PEOPLE_LIST_LIMIT }),
      )
      // The list read may itself kick a background resync. If the status
      // query doesn't know yet, have it re-read so its poll starts.
      const client = getQueryClient()
      const status = client.getQueryData<PeopleSyncStatus>(peopleKeys.status(projectId))
      if (result.isResyncing && !status?.isResyncing) {
        void client.invalidateQueries(
          { queryKey: peopleKeys.status(projectId) },
          { cancelRefetch: false },
        )
      }
      return result
    },
    // Normally the status poller drives list refetches (see
    // `usePeopleList`). Fallback: if the list says a resync is running but
    // the status read disagrees, poll the list itself until it settles, so
    // the skeleton rows can't get stuck.
    refetchInterval: query => {
      if (!query.state.data?.isResyncing) return false
      const status = getQueryClient().getQueryData<PeopleSyncStatus>(peopleKeys.status(projectId))
      return status?.isResyncing ? false : RESYNC_POLL_MS
    },
  })
}

/** True while any component is running "Sync people" for this project. */
function useIsSyncingPeople(projectId: string | null): boolean {
  return (
    useIsMutating({ mutationKey: peopleKeys.sync(projectId ?? ''), exact: true }) > 0 && !!projectId
  )
}

export function usePeopleList(projectId: string) {
  const queryClient = useQueryClient()
  const list = useQuery(peopleListQueryOptions(projectId))
  const status = useQuery(peopleStatusQueryOptions(projectId))

  // Follow the status poller: refetch the list on every status read made
  // while (or right after) a resync is running.
  const wasResyncing = useRef(false)
  const statusUpdatedAt = status.dataUpdatedAt
  const statusResyncing = status.data?.isResyncing ?? false
  useEffect(() => {
    if (!statusUpdatedAt) return
    if (statusResyncing || wasResyncing.current) {
      // `cancelRefetch: false` — several mounted consumers run this same
      // effect per tick; they join one in-flight request instead of
      // cancelling each other's.
      void queryClient.invalidateQueries(
        { queryKey: peopleKeys.list(projectId), exact: true },
        { cancelRefetch: false },
      )
    }
    wasResyncing.current = statusResyncing
  }, [statusUpdatedAt, statusResyncing, projectId, queryClient])

  return {
    ...list,
    isResyncing: (list.data?.isResyncing ?? false) || statusResyncing,
    syncing: useIsSyncingPeople(projectId),
  }
}

/**
 * "Sync people" — pull people from every identity-bearing connection for
 * the project, then re-read the list and status. Callers own their toasts
 * (`mutateAsync` rejects on failure).
 */
export function useSyncPeople(projectId: string | null) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationKey: peopleKeys.sync(projectId ?? ''),
    mutationFn: () => {
      if (!projectId) throw new Error('No project selected')
      return ALGORITHM.syncPeople(projectId)
    },
    onSettled: () => {
      if (!projectId) return
      return queryClient.invalidateQueries({ queryKey: peopleKeys.project(projectId) })
    },
  })
}

/**
 * Everything that happened in the project in [from, to) — the activity
 * timeline. Lives under the project's key, so "Sync people" refreshes it.
 */
export function useActivityTimeline(projectId: string, from: string, to: string) {
  return useQuery({
    queryKey: peopleKeys.timeline(projectId, from, to),
    queryFn: ({ signal }) =>
      withSignal(signal, () => ALGORITHM.getActivityTimeline(projectId, from, to)),
    staleTime: 60_000,
  })
}

/** Most events asked for per source when opening a person. */
export const PERSON_EVENTS_LIMIT = 200

/**
 * One person's activity (stored Stripe events + PostHog events read live).
 * Kept a few minutes, so reopening the same person is instant and doesn't
 * re-ask PostHog.
 */
export function usePersonEvents(personId: string | null, enabled = true) {
  return useQuery({
    queryKey: peopleKeys.events(personId ?? '', PERSON_EVENTS_LIMIT),
    queryFn: ({ signal }) =>
      withSignal(signal, () => ALGORITHM.getPersonEvents(personId!, { limit: PERSON_EVENTS_LIMIT })),
    enabled: enabled && !!personId,
    staleTime: 3 * 60 * 1000,
    retry: 1,
  })
}
