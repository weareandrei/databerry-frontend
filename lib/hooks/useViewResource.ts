'use client'

/**
 * `useViewResource` — the one canonical fetch-with-refresh hook every
 * view-card data-source uses.
 *
 * Before: each per-view fetch (Stripe live-value, Calendly meetings,
 * PostHog funnel, etc.) re-implemented the same `useState/useEffect/
 * setLoading/setError/refreshTick` recipe inline, copy-pasted across
 * the project view, the old folder page and the old pinned-views strip.
 *
 * After: each call site is ~5 lines — pass a `name`, a `fetcher` and a
 * `deps` array, get back `{ data, loading, error, refresh }`. The
 * call site only declares *what* to fetch.
 *
 * ## Backed by TanStack Query
 *
 * `[name, ...deps]` is the query key (under `viewDataKeys.all`), so:
 *   - tiles showing the same view + range (project page and pinned
 *     strip, say) share one request and one cache entry;
 *   - a new range reads a new entry — the old range's numbers are never
 *     shown under the new key while it loads;
 *   - superseded requests are aborted (the query's signal is handed to
 *     `apiFetch` via `withSignal`);
 *   - the dashboard's "Refresh all" (`broadcastViewRefresh`) is one
 *     invalidation of every view-data entry.
 * `deps` must therefore list everything the response depends on, and be
 * JSON-serialisable. `name` namespaces the hook so two hooks with the same
 * deps never share an entry.
 *
 * ## Why typed errors stay typed
 *
 * The catch path preserves `IntegrationReauthError` and
 * `ConnectionMissingError` *as instances*, not as strings. View cards
 * (`ChartWidget`, `CustomerListWidget`, etc.) do `instanceof`
 * checks against these to render the OAuth-reconnect banner or the
 * click-to-reattach badge respectively — collapsing them to strings
 * would lose that routing. Plain `Error`s are normalised to a
 * user-safe string via `viewErrorMessage()` so backend error text
 * never leaks to the UI.
 *
 * ## Why `null` fetcher means "skip"
 *
 * Some views are gated by view-type (e.g. only run the funnel fetch
 * when `view.type === 'posthog_funnel'`). Returning `null` from the
 * fetcher lambda would still cost a Promise; instead, callers pass
 * `null` *as the fetcher itself* to declare "this hook is inactive
 * for this view". The hook keeps its slot in the render order
 * (rules of hooks) and returns the idle resource shape.
 */

import { useCallback } from 'react'
import { useQuery } from '@tanstack/react-query'
import {
  ConnectionMissingError,
  IntegrationReauthError,
  withSignal,
} from '@/lib/api'
import { viewErrorMessage } from '@/lib/errorMessages'
import { viewDataKeys } from '@/lib/queries/viewData'

export type ViewResourceError =
  | string
  | IntegrationReauthError
  | ConnectionMissingError

export interface ViewResource<T> {
  data: T | null
  loading: boolean
  error: ViewResourceError | null
  /** Re-fetch now. `undefined` when the hook is inactive, matching the
   *  convention used by `LiveValueWidget*` props (`onRefresh?: () => void`). */
  refresh: (() => void) | undefined
}

/** Preserve typed errors so call sites can route them into the reconnect
 *  banner / reattach dialog. Anything else gets the user-safe fallback —
 *  backend strings stay out of the UI. */
function toViewResourceError(err: unknown): ViewResourceError {
  if (err instanceof IntegrationReauthError) return err
  if (err instanceof ConnectionMissingError) return err
  return viewErrorMessage(err)
}

export function useViewResource<T>(
  name: string,
  fetcher: (() => Promise<T>) | null,
  deps: ReadonlyArray<unknown>,
): ViewResource<T> {
  const query = useQuery({
    queryKey: viewDataKeys.resource(name, deps),
    // The latest render's `fetcher` is used for each fetch, so a fresh
    // closure every render is fine.
    queryFn: ({ signal }) => withSignal(signal, () => fetcher!()),
    enabled: !!fetcher,
  })

  const { refetch } = query
  const refresh = useCallback(() => {
    void refetch()
  }, [refetch])

  if (!fetcher) return { data: null, loading: false, error: null, refresh: undefined }

  return {
    data: query.data ?? null,
    loading: query.isFetching,
    // Cleared while a (re)fetch runs, as before — the tile shows its
    // loading state rather than a stale error badge.
    error: query.error && !query.isFetching ? toViewResourceError(query.error) : null,
    refresh,
  }
}
