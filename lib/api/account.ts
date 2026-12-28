/** `/accounts/me*` — the signed-in user's account row, onboarding and data access. */
import { apiFetch } from './client'

/**
 * Why Databerry stopped pulling new data from the user's tools:
 *   - `never_subscribed`  — no subscription and no trial yet
 *   - `trial_ended`       — the Starter trial ran out without a subscription
 *   - `subscription_ended` — a paid subscription was cancelled or lapsed
 */
export type DataPausedReason = 'never_subscribed' | 'trial_ended' | 'subscription_ended'

/**
 * Whether Databerry is pulling new data from Stripe, PostHog, GA and the
 * rest for this account. Without an active subscription or a running
 * trial it isn't: the dashboard stays open, but provider-data requests
 * answer 402 `DATA_PAUSED`.
 */
export interface DataAccess {
  active: boolean
  pausedReason: DataPausedReason | null
  /** When the data stopped updating (trial / subscription end). */
  pausedSince: string | null
}

/**
 * The `/accounts/me*` response shape (backend `AccountsService.toCamel`).
 * Shared by the three account endpoints below so the contract lives in
 * exactly one place.
 */
export interface MyAccount {
  id: string
  userId: string
  /** What the user actually pays for ('free' until they subscribe). */
  planId: string
  /**
   * What the user should be TREATED as: paid plan → itself; 'free'
   * with an active trial → 'starter'; otherwise 'free'. UI gating
   * (limits, badges, pickers) reads this, never `planId`.
   */
  effectivePlanId: string
  /** False until the user finishes (or skips) /onboarding. */
  onboardingComplete: boolean
  /** The Starter trial window, when there was one. */
  trialStartedAt: string | null
  trialEndsAt: string | null
  /**
   * Optional until the backend ships it: a missing value means "active"
   * (never show the paused UI on an unknown). Read it via `useAccount`,
   * which applies that default.
   */
  dataAccess?: DataAccess
  /**
   * Whether this account can still start the 7-day Starter trial (once
   * per account). Missing = false.
   */
  trialEligible?: boolean
  createdAt: string
  updatedAt: string
}

/** The first steps that can't be told from what the app already has loaded. */
export interface FirstStepsResponse {
  createdView: boolean
  markedDecision: boolean
}

export const accountApi = {
  // ── Account ──────────────────────────────────────────────────────────────

  /**
   * Fetch the signed-in user's account row, upserting it if missing.
   * The backend's `getOrCreateAccount` is an idempotent upsert keyed by
   * `user_id`, so this route doubles as a self-healing safety net for
   * users who slipped past the `handle_new_user` DB trigger (which has
   * historically been wiped by Supabase platform upgrades — see the
   * note in `useAccount`). Cheap on the happy path: a single
   * `UPSERT … ON CONFLICT DO NOTHING` plus a SELECT.
   */
  getMyAccount: () => apiFetch<MyAccount>('/accounts/me'),

  /**
   * Mark onboarding complete (finish AND skip both call this — the
   * distinction is a PostHog event, not DB state). Idempotent.
   * Returns the updated account row.
   */
  completeOnboarding: () =>
    apiFetch<MyAccount>('/accounts/me/onboarding-complete', { method: 'POST' }),

  getFirstSteps: () => apiFetch<FirstStepsResponse>('/accounts/first-steps'),
}
