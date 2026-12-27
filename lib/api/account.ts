/** `/accounts/me*` — the signed-in user's account row, onboarding and trial. */
import { apiFetch } from './client'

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
  /**
   * NULL until the first post-onboarding dashboard open — that's the
   * `<TrialKickoff>` cue to call `startTrial` + celebrate. Both set
   * together, never reset.
   */
  trialStartedAt: string | null
  trialEndsAt: string | null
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

  /**
   * Start the 7-day free trial (now / now + 7 days). Idempotent and
   * race-safe server-side; paid plans are exempt (no-op). Returns the
   * account row either way — callers decide whether to celebrate
   * based on their own prior read, not the response.
   */
  startTrial: () => apiFetch<MyAccount>('/accounts/me/start-trial', { method: 'POST' }),

  getFirstSteps: () => apiFetch<FirstStepsResponse>('/accounts/first-steps'),
}
