/** Cross-platform people graph: list, sync and per-person events. */
import { apiFetch } from './client'

export const peopleApi = {
  // ── People (cross-platform identity graph) ───────────────────────────────
  /**
   * List a project's end-users (people), newest-first. Backs the
   * "General → Users" view. `limit` caps the page (backend clamps to
   * 500). `search` does a cheap email/name match.
   *
   * Returns `{ people, isResyncing, lastSyncedAt }`: the people we have RIGHT NOW plus
   * whether the backend kicked off a background resync because the data
   * was stale, and the latest connection sync timestamp for the project.
   * visible (with a loading hint) and polls again until it flips false —
   * see `ProjectPeople`. Pass `autoResync: false` to read without ever
   * triggering a resync (the flag then just reflects an already-running one).
   */
  getPeople: (
    projectId: string,
    opts?: { limit?: number; search?: string; autoResync?: boolean },
  ) => {
    const params = new URLSearchParams({ projectId })
    if (opts?.limit != null) params.set('limit', String(opts.limit))
    if (opts?.search) params.set('search', opts.search)
    if (opts?.autoResync === false) params.set('autoResync', 'false')
    return apiFetch<PeopleListResult>(`/people?${params.toString()}`)
  },

  /**
   * "Sync people" — populate the project's people index from all its
   * identity-bearing connections (Stripe, PostHog, …) in one call.
   * Returns the total processed + a per-connection breakdown. Backs
   * the Users view's empty-state button and 3-dots menu item.
   */
  syncPeople: (projectId: string) =>
    apiFetch<{
      processed: number
      connections: {
        connectionId: string
        source: string
        processed: number
        /** Set when this connection's sync failed wholesale. */
        error?: string
      }[]
      /** The sync outlived the request and is still running in the background. */
      inProgress?: boolean
    }>('/people/sync', {
      method: 'POST',
      body: JSON.stringify({ projectId }),
    }),

  /**
   * One person's event timeline, newest-first. Backs the bottom-sheet
   * that opens when you click a row in the Users table. `limit` caps
   * the page (backend clamps to 500, default 100).
   */
  getPersonEvents: (personId: string, opts?: { limit?: number }) => {
    const params = new URLSearchParams()
    if (opts?.limit != null) params.set('limit', String(opts.limit))
    const qs = params.toString()
    return apiFetch<PersonEvent[]>(`/people/${personId}/events${qs ? `?${qs}` : ''}`)
  },

  /**
   * Everything that happened in a project between two instants (ISO, at
   * most 93 days apart): visits, payments, sign-ups, custom events, plus
   * the people involved. Oldest first; `truncated` when the range holds
   * more than the backend's cap.
   */
  getActivityTimeline: (projectId: string, from: string, to: string) => {
    const params = new URLSearchParams({ projectId, from, to })
    return apiFetch<ActivityTimelineResult>(`/people/timeline?${params.toString()}`)
  },
}

export type ActivityCategory =
  | 'visit'
  | 'leave'
  | 'payment'
  | 'payment_failed'
  | 'customer'
  | 'signup'
  | 'event'

/** One moment on the activity timeline (backend `TimelineEvent`). */
export interface ActivityEvent {
  id: string
  at: string
  personId: string
  key: string
  label: string
  source: string
  category: ActivityCategory
  path?: string
  /** Minor units (Stripe cents). */
  amount?: number
  currency?: string
  detail?: string
}

export interface ActivityTimelineResult {
  events: ActivityEvent[]
  people: PersonRow[]
  truncated: boolean
}

/**
 * One end-user in the cross-platform people graph. Mirrors the
 * backend `PeopleService` camelCase shape. `displayName` /
 * `primaryEmail` are null until some connected platform supplies
 * them. `updatedAt` is "last time we observed activity/identity for
 * this person" — the sort key for the recent-first users list.
 */
/**
 * Response shape of `GET /people` (backend `PeopleController.list`).
 * `people` is the current page; `isResyncing` is true while the backend
 * is pulling fresher data in the background — the UI shows a loading hint
 * (skeleton top rows) and polls until it flips false.
 */
export interface PeopleListResult {
  people: PersonRow[]
  isResyncing: boolean
  /** Max `connection_sync_state.last_synced_at` for the project; null if never synced. */
  lastSyncedAt: string | null
}

export interface PersonRow {
  id: string
  projectId: string
  displayName: string | null
  primaryEmail: string | null
  /** ISO 3166-1 alpha-2 country code (PostHog geoip / Stripe address);
   *  null until a platform resolves it. The UI derives flag + name. */
  country: string | null
  /** First-touch traffic source ('direct', 'google.com', …); null for
   *  Stripe-only people (a card payment has no referrer). */
  initialSource: string | null
  /** Platform timestamp (ISO) — the "Last seen" value + sort key.
   *  Pre-event-ingestion this is effectively first-seen. */
  lastSeenAt: string | null
  createdAt: string
  updatedAt: string
}

/**
 * One event on a person's timeline. Mirrors the backend
 * `PeopleService.getPersonEvents` camelCase shape. `source` is the
 * detecting system ('stripe' | 'posthog' | …); `eventLabel` is the
 * human label (falling back to `eventKey`); `occurredAt` is when it
 * happened (the newest-first sort key).
 */
export interface PersonEvent {
  id: string
  occurredAt: string
  /** Structured payload — e.g. `{ amount, currency, status }` for a
   *  Stripe charge. Empty `{}` when the source carries none. */
  properties: Record<string, unknown>
  /** The platform's own id for this occurrence (idempotency key). */
  sourceEventId: string
  connectionId: string | null
  /**
   * Machine key for the type ('charge_succeeded', '$pageview', …). `$visit`
   * is a visit the backend already summarised: its pages are in
   * `properties.steps`, its end in `properties.endedAt`.
   */
  eventKey: string | null
  /** Human label ('Payment', 'Page view', …); null only if unlabelled. */
  eventLabel: string | null
  /** Detecting system: 'stripe' | 'posthog' | 'google_analytics' | … */
  source: string | null
}
