/** `/connections` CRUD plus per-connection sub-resources (event definitions, webhook keys). */
import type { Connection } from '@/types/connection'
import { apiFetch } from './client'
import type { PosthogEventDefinition } from './posthog'

export interface WebhookKey {
  id: string
  name: string
  keyPrefix: string
  revokedAt: string | null
  createdAt: string
}

/** One call the customer's product made to a webhook. */
export interface WebhookEvent {
  id: string
  event: string
  title: string | null
  value: number | null
  currency: string | null
  properties: Record<string, unknown>
  createdAt: string
}

export interface WebhookEventsResponse {
  /** False until the database has the events table — nothing is saved yet. */
  ready: boolean
  /** Newest first. */
  events: WebhookEvent[]
  /** Calls accepted today (UTC) against the daily limit. */
  usage: { today: number; limit: number }
  pushNotifications: boolean
}

export const connectionsApi = {
  // ── Connections ───────────────────────────────────────────────────────────

  /** All of the user's connections; with `projectId`, only that project's
   *  connections plus the Common (shared) ones. */
  getConnections: (projectId?: string) =>
    apiFetch<Connection[]>(
      `/connections${projectId ? `?projectId=${encodeURIComponent(projectId)}` : ''}`,
    ),

  getConnection: (connectionId: string) => apiFetch<Connection>(`/connections/${connectionId}`),

  createConnection: (body: {
    name: string
    type: string
    // projectId: null / undefined ⇒ "Common" (shared across all projects).
    projectId?: string | null
    config?: Record<string, unknown>
  }) => apiFetch<Connection>('/connections', { method: 'POST', body: JSON.stringify(body) }),

  updateConnection: (connectionId: string, body: { name?: string }) =>
    apiFetch<Connection>(`/connections/${connectionId}`, {
      method: 'PATCH',
      body: JSON.stringify(body),
    }),

  // Reassign a connection to a different project, or to "Common" (projectId=null).
  updateConnectionProject: (connectionId: string, projectId: string | null) =>
    apiFetch<Connection>(`/connections/${connectionId}/project`, {
      method: 'PATCH',
      body: JSON.stringify({ projectId }),
    }),

  deleteConnection: (connectionId: string) =>
    apiFetch<void>(`/connections/${connectionId}`, { method: 'DELETE' }),

  getPosthogEventDefinitions: (connectionId: string) =>
    apiFetch<PosthogEventDefinition[]>(`/connections/${connectionId}/posthog/event-definitions`),

  // ── Webhook Keys ──────────────────────────────────────────────────────────

  getWebhookKeys: (connectionId: string) =>
    apiFetch<WebhookKey[]>(`/connections/${connectionId}/webhook-keys`),

  createWebhookKey: (connectionId: string, name: string) =>
    apiFetch<WebhookKey & { key: string }>(`/connections/${connectionId}/webhook-keys`, {
      method: 'POST',
      body: JSON.stringify({ name }),
    }),

  revokeWebhookKey: (connectionId: string, keyId: string) =>
    apiFetch<void>(`/connections/${connectionId}/webhook-keys/${keyId}`, { method: 'DELETE' }),

  // ── Webhook events ────────────────────────────────────────────────────────

  getWebhookEvents: (connectionId: string, limit = 50) =>
    apiFetch<WebhookEventsResponse>(`/connections/${connectionId}/webhook-events?limit=${limit}`),

  updateWebhookSettings: (connectionId: string, body: { pushNotifications: boolean }) =>
    apiFetch<{ pushNotifications: boolean }>(`/connections/${connectionId}/webhook-settings`, {
      method: 'PATCH',
      body: JSON.stringify(body),
    }),
}
