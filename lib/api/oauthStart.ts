/** Shared query-string options for every provider's `GET /<provider>/oauth/start`. */

export interface OAuthStartOptions {
  /** Create the new connection scoped to this project (omit / null = Common). */
  projectId?: string | null
  /** Repair this existing connection in place instead of creating a new one. */
  reconnectConnectionId?: string | null
  /**
   * Where the callback lands afterwards. Must start with `/hub` or
   * `/onboarding` (the backend 400s anything else) — build it with
   * `currentReturnTo()` from `lib/connections/connectionFlows`.
   */
  returnTo?: string | null
}

/**
 * `?projectId=…&reconnectConnectionId=…&returnTo=…` (only the set ones),
 * or `''`. `extra` carries provider-specific params (Sentry's `name`).
 */
export function oauthStartQuery(
  opts: OAuthStartOptions = {},
  extra: Record<string, string | null | undefined> = {},
): string {
  const params = new URLSearchParams()
  const all: Record<string, string | null | undefined> = {
    ...extra,
    projectId: opts.projectId,
    reconnectConnectionId: opts.reconnectConnectionId,
    returnTo: opts.returnTo,
  }
  for (const [key, value] of Object.entries(all)) {
    if (value) params.set(key, value)
  }
  const qs = params.toString()
  return qs ? `?${qs}` : ''
}
