import { isServer, QueryCache, QueryClient } from '@tanstack/react-query'
import {
  ApiError,
  ConnectionMissingError,
  DataPausedError,
  IntegrationReauthError,
  type MyAccount,
} from '@/lib/api'

/**
 * The app's one TanStack Query client — the cache for all server state
 * (account, plans, people, view data, overview charts …). Redux keeps UI
 * state only.
 *
 * Defaults:
 *   - `staleTime` 30s: remounts / sibling consumers inside that window
 *     reuse the cached result instead of refetching (this is what collapses
 *     the old ~10 duplicate `/accounts/me` calls per page into one).
 *   - `retry` once, never for errors a retry can't fix: 401/402/403/404
 *     and the typed reauth / connection-missing / data-paused errors.
 *   - a 402 `DATA_PAUSED` from any query re-reads the account if the
 *     cached copy still says data is active (the trial ended mid-session),
 *     so the hub's paused notice shows up without a reload.
 *   - `refetchOnWindowFocus` off — the hub has explicit refresh controls;
 *     a hook that wants focus refetching opts in.
 */

const NO_RETRY_STATUSES = new Set([401, 402, 403, 404])

function shouldRetry(failureCount: number, error: unknown): boolean {
  if (
    error instanceof IntegrationReauthError ||
    error instanceof ConnectionMissingError ||
    error instanceof DataPausedError
  ) {
    return false
  }
  if (error instanceof ApiError && NO_RETRY_STATUSES.has(error.status)) return false
  return failureCount < 1
}

/** A page fires a dozen data requests at once; re-read the account once for all of them. */
const PAUSED_REFRESH_GAP_MS = 15_000

/**
 * Same key as `accountKeys.all` (`./account`), written out here because
 * that module imports this one.
 */
const ACCOUNT_KEY = ['account'] as const

function refreshAccountOnPause(client: QueryClient, lastRefresh: { at: number }): void {
  const cached = client.getQueriesData<MyAccount>({ queryKey: ACCOUNT_KEY })
  // Already knows it's paused (or nothing cached yet): nothing to update.
  const thinksActive = cached.some(([, account]) => account && account.dataAccess?.active !== false)
  if (!thinksActive) return
  const now = Date.now()
  if (now - lastRefresh.at < PAUSED_REFRESH_GAP_MS) return
  lastRefresh.at = now
  void client.invalidateQueries({ queryKey: ACCOUNT_KEY })
}

export function makeQueryClient(): QueryClient {
  const lastRefresh = { at: 0 }
  const client: QueryClient = new QueryClient({
    queryCache: new QueryCache({
      onError: error => {
        if (error instanceof DataPausedError) refreshAccountOnPause(client, lastRefresh)
      },
    }),
    defaultOptions: {
      queries: {
        staleTime: 30_000,
        retry: shouldRetry,
        refetchOnWindowFocus: false,
      },
      mutations: {
        retry: false,
      },
    },
  })
  return client
}

let browserQueryClient: QueryClient | undefined

/**
 * Server: a fresh client per call (never share a cache across requests).
 * Browser: one client for the page's lifetime, so module-level helpers
 * (`broadcastAccountRefresh`, `broadcastViewRefresh`, the auth listener)
 * can reach the same cache the React tree reads.
 */
export function getQueryClient(): QueryClient {
  if (isServer) return makeQueryClient()
  if (!browserQueryClient) browserQueryClient = makeQueryClient()
  return browserQueryClient
}
