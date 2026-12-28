/** Stripe Checkout for plan upgrades, and the user's own subscription. */
import { apiFetch } from './client'

export type SubscriptionStatus =
  | 'none'
  | 'trialing'
  | 'active'
  | 'past_due'
  | 'canceled'
  | 'unpaid'
  | 'incomplete'
  | 'paused'

/** `GET /billing/subscription` (and the cancel / resume answers). */
export interface MySubscription {
  planId: string
  planName: string | null
  status: SubscriptionStatus
  trialEndsAt: string | null
  currentPeriodEnd: string | null
  /** Cancelled, but runs until `currentPeriodEnd` (or the trial's end). */
  cancelAtPeriodEnd: boolean
  cancelAt: string | null
  priceCents: number | null
  currency: string | null
  interval: 'month' | 'year' | null
  /** A paid plan on the account with no subscription behind it: nothing to pay or cancel. */
  granted?: boolean
}

export const billingApi = {
  // ── Billing ──────────────────────────────────────────────────────────────
  // Creates a Polar checkout for the chosen plan and returns its URL.
  // The browser goes there; Polar sends it back to /hub?upgraded=<planId>
  // on success or /hub?upgrade_cancelled=1 on cancel. An account that
  // hasn't had a trial gets the 7-day one (card taken now, charged on
  // day 8), and the plan's first-month discount is applied.
  createCheckoutSession: (planId: string) =>
    apiFetch<{ url: string }>('/billing/checkout-session', {
      method: 'POST',
      body: JSON.stringify({ planId }),
    }),

  /** The signed-in user's subscription; `status: 'none'` when there isn't one. */
  getSubscription: () => apiFetch<MySubscription>('/billing/subscription'),

  /** Cancel at the end of the period (or the trial: no charge). */
  cancelSubscription: () =>
    apiFetch<MySubscription>('/billing/subscription/cancel', { method: 'POST' }),

  /** Undo a pending cancellation. */
  resumeSubscription: () =>
    apiFetch<MySubscription>('/billing/subscription/resume', { method: 'POST' }),

  // A one-hour link to Polar's customer portal: card, invoices, billing details.
  openBillingPortal: () => apiFetch<{ url: string }>('/billing/portal', { method: 'POST' }),
}
