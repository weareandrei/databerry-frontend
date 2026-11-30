/** Sentry OAuth and the issues-list view. */
import { apiFetch } from './client'
import { oauthStartQuery, type OAuthStartOptions } from './oauthStart'

/**
 * One row from the Sentry errors-list view. Matches the curated
 * shape the backend returns from `/sentry/views/issues-list` —
 * subset of Sentry's full issue payload, trimmed to the fields the
 * tile actually renders.
 */
export interface SentryIssue {
  id: string
  /** Human-readable error title, e.g. `TypeError: Cannot read properties…`. */
  title: string
  /** Event count inside the requested period. Stringified by Sentry. */
  count: string
  level: 'error' | 'warning' | 'info' | 'debug' | 'fatal' | string
  status: 'unresolved' | 'resolved' | 'ignored' | string
  firstSeen: string
  lastSeen: string
  /** Direct URL into Sentry — opens the issue in a new tab. */
  permalink: string
}

export const sentryApi = {
  // ── Sentry ─────────────────────────────────────────────────────────────
  //
  // Sentry's OAuth flow is a "Public Integration" install on Sentry's
  // side. Frontend just hits `oauth/start`, which returns a URL to
  // open in a popup / redirect to. After the user installs, Sentry
  // redirects back to our backend's `oauth/callback`, which finalises
  // the credentials + redirects the user to `/hub/connections?sentry=`.

  getSentryOAuthUrl: (opts?: OAuthStartOptions & { name?: string }) =>
    apiFetch<{ url: string }>(`/sentry/oauth/start${oauthStartQuery(opts, { name: opts?.name })}`),

  /**
   * Errors-list view for a Sentry connection. `period` accepts
   * `24h` / `7d` / `30d` / `90d`; `sort` accepts `recent` (= newly
   * occurring) or `frequent` (= highest event count). Defaults match
   * the backend's "what's broken in the last 24 h" zero-config read.
   */
  getSentryIssuesList: (
    connectionId: string,
    period: '24h' | '7d' | '30d' | '90d' = '24h',
    sort: 'recent' | 'frequent' = 'recent',
  ) =>
    apiFetch<{ issues: SentryIssue[] }>(
      `/sentry/views/issues-list?connectionId=${connectionId}&period=${period}&sort=${sort}`,
    ),
}
