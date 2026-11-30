/** Stripe OAuth, view data, product filter and sync. */
import { apiFetch, tzParam } from './client'
import { oauthStartQuery, type OAuthStartOptions } from './oauthStart'

/** Top-customer row for the `stripe_top_customers` list tile. */
export interface StripeTopCustomer {
  customerId: string
  /** Stripe customer name; null when the customer was created without one. */
  name: string | null
  /** Email; null when missing. List view falls back to this when name is null. */
  email: string | null
  /** ISO 3166-1 alpha-2 (e.g. `'RO'`). Null when Stripe doesn't have an
   *  address on file for this customer. */
  addressCountry: string | null
  /** Free-form city string from Stripe's customer address. Null when missing. */
  addressCity: string | null
  /** Cents; matches the same convention as `stripe_charges.amount`. */
  amountCents: number
}

// ── Stripe products ──────────────────────────────────────────────────────────

export interface StripeProductOption {
  id: string
  name: string
  active: boolean
}

export interface StripeProductsForConnection {
  products: StripeProductOption[]
  selectedProductIds: string[]
  /**
   * Backfill of the underlying Stripe account is finished. While `false`, the
   * picker shows an "Importing…" banner and polls `getStripeAccountStatus`.
   */
  backfillComplete: boolean
  backfillStatus: 'pending' | 'in_progress' | 'complete' | 'error' | null
  /**
   * Last backfill error, populated when `backfillStatus === 'error'`. Surfaced
   * in the picker so users can act on real Stripe errors (scope mismatches,
   * key revocations) instead of staring at a generic "Importing…" banner.
   */
  backfillError: string | null
  stripeAccountId: string | null
}

export interface StripeAccountStatus {
  stripeAccountId: string
  backfillStatus: 'pending' | 'in_progress' | 'complete' | 'error' | null
  backfilledThrough: string | null
  lastSyncedAt: string | null
  backfillError: string | null
}

export const stripeApi = {
  // ── Stripe ────────────────────────────────────────────────────────────────

  /** Stripe Connect. `reconnectConnectionId` must be an oauth `stripe`
   *  connection — `stripe_manual` (API key) can't be reconnected via OAuth. */
  getStripeOAuthUrl: (opts?: OAuthStartOptions) =>
    apiFetch<{ url: string }>(`/stripe/oauth/start${oauthStartQuery(opts)}`),

  getStripeManualLiveValue: (
    connectionId: string,
    viewType: string,
    dateFrom?: string,
    dateTo?: string,
    tz?: string | null,
  ) =>
    apiFetch<{ value: string | null; unavailable?: boolean }>(
      `/stripe/views/live-value?connectionId=${connectionId}&viewType=${viewType}${dateFrom ? `&dateFrom=${dateFrom}&dateTo=${dateTo ?? dateFrom}` : ''}${tzParam(tz)}`,
    ),

  getStripeManualChartData: (
    connectionId: string,
    viewType: string,
    dateFrom?: string,
    dateTo?: string,
    mode?: 'daily' | 'weekly' | 'monthly',
    tz?: string | null,
  ) =>
    apiFetch<{ points: { label: string; value: number }[] }>(
      `/stripe/views/chart-data?connectionId=${connectionId}&viewType=${viewType}${dateFrom ? `&dateFrom=${dateFrom}&dateTo=${dateTo ?? dateFrom}` : ''}${mode ? `&mode=${mode}` : ''}${tzParam(tz)}`,
    ),

  /**
   * Top customers for a Stripe connection, ordered by gross revenue over
   * [dateFrom, dateTo]. Mirrors `getCalendlyMeetingsList` in shape — list
   * tile, separate route from `live-value`. `unavailable: true` means the
   * connection isn't a Stripe one (or hasn't been linked yet).
   */
  getStripeTopCustomers: (
    connectionId: string,
    dateFrom?: string,
    dateTo?: string,
    tz?: string | null,
  ) =>
    apiFetch<{ customers: StripeTopCustomer[]; unavailable?: boolean }>(
      `/stripe/views/top-customers?connectionId=${connectionId}${dateFrom ? `&dateFrom=${dateFrom}&dateTo=${dateTo ?? dateFrom}` : ''}${tzParam(tz)}`,
    ),

  /** List products available on a connection's Stripe account + current filter. */
  getStripeProducts: (connectionId: string) =>
    apiFetch<StripeProductsForConnection>(`/stripe/connections/${connectionId}/products`),

  /** Save the per-connection product filter. Pass [] for "All products". */
  saveStripeProducts: (connectionId: string, productIds: string[]) =>
    apiFetch<{ selectedProductIds: string[] }>(`/stripe/connections/${connectionId}/products`, {
      method: 'POST',
      body: JSON.stringify({ productIds }),
    }),

  /** Backfill status for a Stripe account (modal polls this every few seconds). */
  getStripeAccountStatus: (stripeAccountId: string) =>
    apiFetch<StripeAccountStatus>(`/stripe/accounts/${stripeAccountId}/status`),

  /**
   * Quick "did anything happen" sync triggered when the dashboard mounts.
   * Server-side throttle (60s) means rapid repeats are cheap. The server
   * also caps the work at 2s — past that the response indicates `timeout`
   * and the sync continues in the background.
   *
   * Charges-only on the server side (no products/customers/subs sweep).
   * Use `reloadStripeConnection` for a full refresh.
   */
  syncStripeConnectionNow: (connectionId: string) =>
    apiFetch<
      | { skipped: 'recent'; lastSyncedAt: string | null }
      | { skipped: 'inflight' }
      | { synced: true; chargeCount: number; lastSyncedAt: string }
      | { timeout: true }
    >(`/stripe/connections/${connectionId}/sync-now`, { method: 'POST' }),

  /**
   * User-initiated full reload of the last `days` (default 30) of Stripe
   * data. Pulls everything: charges, products, customers, subscriptions.
   * No throttle — the user clicked.
   */
  reloadStripeConnection: (connectionId: string, days: number = 30) =>
    apiFetch<{
      ok: true
      syncedFrom: string
      syncedTo: string
      chargeCount: number
      productCount?: number
      customerCount?: number
      subCount?: number
    }>(`/stripe/connections/${connectionId}/reload`, {
      method: 'POST',
      body: JSON.stringify({ days }),
    }),
}
