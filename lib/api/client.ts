/** Shared request pipeline: auth header, session refresh, typed API errors and `apiFetch`. */
import { createClient } from '@/lib/supabase/client'
import { reportServerReachable, reportServerUnreachable } from '@/lib/serverHealth'
import type { DataPausedReason } from './account'

const BASE = process.env.NEXT_PUBLIC_API_URL

async function getAuthHeader(): Promise<string> {
  const supabase = createClient()
  const {
    data: { session },
  } = await supabase.auth.getSession()
  if (!session?.access_token) throw new Error('Not authenticated')
  return `Bearer ${session.access_token}`
}

/**
 * Thrown when a `live-value` (or any other integration-backed) request
 * comes back with the structured `INTEGRATION_NEEDS_REAUTH` body.
 *
 * The backend returns this when the OAuth refresh token is dead — most
 * commonly because Google revoked it (Testing-mode 7-day rule, user
 * disconnected the app, scope changed) or Calendly responded 4xx to a
 * refresh attempt. The user MUST reconnect the integration; nothing the
 * frontend retries will fix it.
 *
 * Callers should let this propagate up to UI that can render a
 * "Reconnect <Integration>" prompt (see `IntegrationReauthBanner`).
 */
/**
 * Providers that can throw `INTEGRATION_NEEDS_REAUTH` — kept in sync
 * with `IntegrationReauthBody['integration']` AND with the OAuth
 * types `isOAuthConnectionType` / `getOAuthUrlFor` can (re)start.
 * Adding a new OAuth provider that can need reauth = touching all
 * three.
 */
export type IntegrationReauthProvider = 'google_analytics' | 'calendly' | 'sentry'

export class IntegrationReauthError extends Error {
  readonly integration: IntegrationReauthProvider
  readonly connectionId: string
  constructor(integration: IntegrationReauthProvider, connectionId: string, detail?: string) {
    super(detail ?? `Reauth required for ${integration}`)
    this.name = 'IntegrationReauthError'
    this.integration = integration
    this.connectionId = connectionId
  }
}

interface IntegrationReauthBody {
  error: 'INTEGRATION_NEEDS_REAUTH'
  integration: 'google_analytics' | 'calendly' | 'sentry'
  connectionId: string
  detail?: string
}

function isReauthBody(body: unknown): body is IntegrationReauthBody {
  if (!body || typeof body !== 'object') return false
  const b = body as Record<string, unknown>
  return (
    b.error === 'INTEGRATION_NEEDS_REAUTH' &&
    (b.integration === 'google_analytics' ||
      b.integration === 'calendly' ||
      b.integration === 'sentry') &&
    typeof b.connectionId === 'string'
  )
}

/**
 * Thrown when a request references a `connectionId` that no longer exists
 * for the current user — the underlying connection row has been deleted
 * (or ownership transferred) while the view tile was still alive.
 *
 * Distinct from `IntegrationReauthError` (the *credentials* are stale but
 * the connection row exists). Routed by `LiveValueWidget` to the centred
 * `ReassignConnectionDialog` instead of the OAuth-restart banner —
 * reconnecting the integration would be a wrong fix here, since the
 * connection itself is gone; the user needs to point this view at a
 * different connection of the same type.
 *
 * `integration` is a plain string (not the narrower `IntegrationKey`)
 * because this case can fire for stripe / stripe_manual / posthog too —
 * not just OAuth-refreshable providers.
 */
export class ConnectionMissingError extends Error {
  readonly integration: string
  readonly connectionId: string
  constructor(integration: string, connectionId: string, detail?: string) {
    super(detail ?? `Connection missing for ${integration}`)
    this.name = 'ConnectionMissingError'
    this.integration = integration
    this.connectionId = connectionId
  }
}

interface ConnectionMissingBody {
  error: 'CONNECTION_MISSING'
  integration: string
  connectionId: string
  detail?: string
}

function isConnectionMissingBody(body: unknown): body is ConnectionMissingBody {
  if (!body || typeof body !== 'object') return false
  const b = body as Record<string, unknown>
  return (
    b.error === 'CONNECTION_MISSING' &&
    typeof b.integration === 'string' &&
    typeof b.connectionId === 'string'
  )
}

/**
 * URL fragment for the per-request timezone. Returns `&tz=Europe/Bucharest`
 * (URL-encoded) when called with a non-empty value, empty string otherwise.
 *
 * Caller is expected to pass the user's tz (sourced from
 * `UserSettingsContext`/redux). When undefined we omit the param entirely so
 * the backend default (`'UTC'`) kicks in — bit-identical to the pre-tz
 * behaviour for users who haven't set one yet.
 */
export function tzParam(tz?: string | null): string {
  if (!tz) return ''
  return `&tz=${encodeURIComponent(tz)}`
}

/**
 * Error for any non-OK API response that isn't one of the typed
 * integration errors above. Carries the HTTP `status` so callers (and the
 * query client's retry policy) can tell a 4xx the server meant from a
 * transient failure. `message` stays the backend's `message` field, so
 * existing `err.message` readers are unchanged.
 */
export class ApiError extends Error {
  readonly status: number
  constructor(status: number, message: string) {
    super(message)
    this.name = 'ApiError'
    this.status = status
  }
}

/**
 * Thrown when a provider-data request is refused because the account has
 * no active subscription or running trial (HTTP 402, body
 * `{ error: 'DATA_PAUSED', reason, message }`). Not a failure: Databerry
 * simply isn't pulling new data for this account. The UI shows a calm
 * "Paused" state (see `useDataAccess`) and the query client never
 * retries it.
 */
export class DataPausedError extends ApiError {
  readonly reason: DataPausedReason | null
  constructor(reason: DataPausedReason | null, message?: string) {
    super(402, message ?? 'Data is paused')
    this.name = 'DataPausedError'
    this.reason = reason
  }
}

function isDataPausedBody(body: unknown): body is { reason?: unknown; message?: unknown } {
  return !!body && typeof body === 'object' && (body as { error?: unknown }).error === 'DATA_PAUSED'
}

const PAUSED_REASONS: ReadonlySet<string> = new Set([
  'never_subscribed',
  'trial_ended',
  'subscription_ended',
])

/**
 * Signal handed to the next `apiFetch` call made synchronously inside
 * `withSignal`. Lets TanStack Query pass its per-query `AbortSignal` down
 * to `ALGORITHM.*` helpers without every helper growing a `signal` param:
 *
 *   queryFn: ({ signal }) => withSignal(signal, () => ALGORITHM.getPeople(id))
 *
 * Works because `apiFetch` reads it before its first `await`, and every
 * helper calls `apiFetch` synchronously. A helper that awaited something
 * first would simply not be cancellable (never wrong, just not aborted).
 */
let pendingSignal: AbortSignal | undefined

export function withSignal<T>(signal: AbortSignal | undefined, call: () => Promise<T>): Promise<T> {
  const previous = pendingSignal
  pendingSignal = signal
  try {
    return call()
  } finally {
    pendingSignal = previous
  }
}

/**
 * Messages the backend's auth guard (`SupabaseAuthGuard`) returns when it
 * rejects the session itself. Other 401s are deliberate answers about
 * something else — a third-party key that Stripe / PostHog / Vercel
 * refused, say — and must NOT sign the user out or be retried.
 */
const SESSION_REJECTION_MESSAGES = new Set([
  'Missing bearer token',
  'Invalid or expired token',
  'Unauthorized',
])

function isSessionRejection(status: number, body: unknown): boolean {
  if (status !== 401) return false
  const message = (body as { message?: unknown } | null)?.message
  return typeof message === 'string' && SESSION_REJECTION_MESSAGES.has(message)
}

/**
 * One shared refresh for every request that hit a rejected session at the
 * same moment (a hub page fires a dozen in parallel). Resolves to the new
 * `Authorization` header, or `null` when the session can't be refreshed.
 */
let refreshInFlight: Promise<string | null> | null = null

function refreshAuthHeader(): Promise<string | null> {
  if (!refreshInFlight) {
    refreshInFlight = createClient()
      .auth.refreshSession()
      .then(({ data, error }) =>
        error || !data.session?.access_token ? null : `Bearer ${data.session.access_token}`,
      )
      .catch(() => null)
      .finally(() => {
        refreshInFlight = null
      })
  }
  return refreshInFlight
}

let signingOut = false

/**
 * The session is gone for good (revoked, expired refresh token): sign out
 * locally and send the user to /login. Once per page — concurrent failures
 * don't stack redirects.
 */
function signOutAndRedirect(): void {
  if (signingOut || typeof window === 'undefined') return
  signingOut = true
  void createClient()
    .auth.signOut()
    .catch(() => {})
    .finally(() => {
      if (window.location.pathname !== '/login') window.location.replace('/login')
    })
}

/**
 * The authenticated request pipeline every API call shares: bearer token,
 * server-reachability reporting, one session refresh + retry on a rejected
 * session (then sign-out → /login), and typed errors for non-OK responses.
 * Resolves with the OK `Response` unread, so callers can parse it however
 * they need (`apiFetch` parses JSON).
 */
export async function apiRequest(path: string, options: RequestInit = {}): Promise<Response> {
  // Must stay above the first `await` — see `withSignal`.
  const signal = options.signal ?? pendingSignal
  let auth = await getAuthHeader()

  for (let attempt = 0; ; attempt++) {
    let res: Response
    try {
      res = await fetch(`${BASE}${path}`, {
        ...options,
        signal,
        headers: {
          'Content-Type': 'application/json',
          Authorization: auth,
          ...options.headers,
        },
      })
    } catch (err) {
      // Cancelled on purpose (a superseded query) — not a server problem.
      if (signal?.aborted) throw err
      // The fetch itself rejected — connection refused / DNS / timeout /
      // CORS-on-down. The server is unreachable; flip the global flag so
      // `<ServerStatusGate>` can surface the "server is down" screen, then
      // rethrow so the caller's own error handling still runs.
      reportServerUnreachable()
      throw err
    }

    // A gateway 5xx means the proxy is up but our backend is down/unavailable
    // — treat it as unreachable too. Any other status (including a 4xx the
    // server deliberately returned, e.g. 401/404/410) proves the server
    // answered, so we're reachable. Exception: our backend itself answers
    // 502 when an UPSTREAM provider is unreachable (e.g. creating a PostHog /
    // Vercel connection does a live check) — that JSON error body proves
    // the backend is up, and the caller shows its message inline.
    if (
      (res.status === 502 || res.status === 503 || res.status === 504) &&
      !(await isBackendErrorBody(res))
    ) {
      reportServerUnreachable()
    } else {
      reportServerReachable()
    }

    if (res.ok) return res

    const body = await res.json().catch(() => ({}))
    // Structured reauth signal from backend `IntegrationReauthRequiredException`.
    // Surfaced as a typed error so view tiles can render the inline reconnect
    // prompt instead of a generic error badge.
    if (res.status === 401 && isReauthBody(body)) {
      throw new IntegrationReauthError(body.integration, body.connectionId, body.detail)
    }
    // The backend rejected our session (revoked / expired access token).
    // Refresh it once and retry; if it can't be refreshed, or the fresh
    // token is rejected too, the session is dead — sign out → /login.
    if (isSessionRejection(res.status, body)) {
      const refreshed = attempt === 0 ? await refreshAuthHeader() : null
      if (refreshed) {
        auth = refreshed
        continue
      }
      signOutAndRedirect()
    }
    // Structured "your connection FK is dangling" signal from backend
    // `ConnectionMissingException`. Routed by `LiveValueWidget` to the
    // reassign-connection dialog so the user can pick a fresh connection
    // for this view without nuking + recreating it.
    if (res.status === 410 && isConnectionMissingBody(body)) {
      throw new ConnectionMissingError(body.integration, body.connectionId, body.detail)
    }
    // The account has no subscription or running trial, so provider data
    // is paused. Typed so the UI can show "Paused" rather than an error.
    if (res.status === 402 && isDataPausedBody(body)) {
      const reason =
        typeof body.reason === 'string' && PAUSED_REASONS.has(body.reason)
          ? (body.reason as DataPausedReason)
          : null
      throw new DataPausedError(reason, typeof body.message === 'string' ? body.message : undefined)
    }
    const { message, error } = body as { message?: string; error?: string }
    throw new ApiError(res.status, message ?? error ?? `API error ${res.status}`)
  }
}

/**
 * True when an error response carries our backend's own JSON error shape
 * (`{ statusCode, message }`) rather than a proxy / load-balancer page.
 * Reads a clone so the caller can still consume the body.
 */
async function isBackendErrorBody(res: Response): Promise<boolean> {
  if (!res.headers.get('content-type')?.includes('application/json')) return false
  const body = await res
    .clone()
    .json()
    .catch(() => null)
  return (
    !!body &&
    typeof body === 'object' &&
    typeof (body as { statusCode?: unknown }).statusCode === 'number' &&
    'message' in body
  )
}

export async function apiFetch<T>(path: string, options: RequestInit = {}): Promise<T> {
  const res = await apiRequest(path, options)
  const text = await res.text()
  if (!text) return undefined as T
  try {
    return JSON.parse(text) as T
  } catch {
    throw new ApiError(res.status, `Server returned a non-JSON response (HTTP ${res.status}).`)
  }
}
