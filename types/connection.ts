export type ConnectionType =
  | 'posthog'
  | 'stripe'
  | 'stripe_manual'
  | 'calendly'
  | 'google_analytics'
  | 'vercel'
  | 'x'
  | 'reddit'
  | 'gmail'
  | 'sentry'
  | 'github'
  | 'webhook'
  | 'custom'
  // Model Context Protocol — generic remote MCP server. Server URL +
  // auth (none / bearer / custom header) live in `connections_mcp`.
  // Used by Ask AI to call tools the user's MCP servers expose.
  | 'mcp'

/**
 * Connection health, as last recorded by the backend:
 *   - `ok`           — the last provider call worked
 *   - `needs_reauth` — OAuth credentials are dead; the user must reconnect
 *   - `needs_setup`  — connected but not configured (e.g. no GA property picked)
 *   - `error`        — the provider failed for another reason (see `lastError`)
 *   - `null`         — never checked yet
 */
export type ConnectionStatus = 'ok' | 'needs_reauth' | 'needs_setup' | 'error'

export interface Connection {
  id: string
  name: string
  type: ConnectionType
  userId: string
  projectId?: string | null
  createdAt: string
  webhookId?: string | null
  gaPropertyId?: string | null
  gaPropertyName?: string | null
  vercelProjectName?: string | null
  /** Where the connection lives at the provider — for "Check in …" links. */
  posthogHost?: string | null
  posthogProjectId?: string | null
  stripeAccountId?: string | null
  stripeTestMode?: boolean
  sentryOrgSlug?: string | null
  /** Set when `type === 'mcp'` — the MCP server endpoint. Shown on
   *  the row in the MCP connections section so the user can identify
   *  which server it points at. Credentials are NOT round-tripped. */
  mcpServerUrl?: string | null
  /** Set when `type === 'mcp'` — `'none' | 'bearer' | 'custom_header'`. */
  mcpAuthType?: string | null
  /** Health — see `ConnectionStatus`. Optional so mock/demo rows can omit it. */
  status?: ConnectionStatus | null
  /** Short, sanitised message from the last failure. Persists after the
   *  connection recovers, so only show it alongside a failing `status`. */
  lastError?: string | null
  /** ISO timestamp of the last successful provider call. */
  lastOkAt?: string | null
  /** ISO timestamp of the last failed provider call. */
  lastErrorAt?: string | null
}
