'use client'

/**
 * `useAccount` — reads the signed-in user's account row via the
 * backend's `/accounts/me` endpoint. Currently the only field that
 * matters is `plan_id`, which drives the sidebar tier badge + the
 * tier picker.
 *
 * Why the backend (was: direct Supabase select):
 *   - `/accounts/me` is backed by `getOrCreateAccount` — an
 *     idempotent upsert keyed by `user_id`. That makes every read
 *     self-healing if the row is missing (`handle_new_user` trigger
 *     wiped by a Supabase platform upgrade, a manual delete,
 *     anything). The previous direct-Supabase read returned PGRST116
 *     and silently fell back to `'free'`, which masked the bug for
 *     months — a paid user with a missing row saw the free tier.
 *
 * Every instance reads the same TanStack Query cache entry
 * (`lib/queries/account`), so the sidebar, the gates and the plan
 * limits share one `/accounts/me` request instead of one each.
 *
 * Returns `'free'` as the safe fallback whenever:
 *   - The user isn't signed in (no `user.id` to query by).
 *   - The query is still in flight.
 *   - The first fetch errored (network, transient backend issue,
 *     whatever). A failed *re*fetch keeps the last good account.
 * — meaning consumers never have to deal with `null` plan IDs.
 * Worst case, a paid-tier user sees free chrome for a render or
 * two; better than crashing the sidebar or showing "undefined".
 */

import { useCallback } from 'react'
import { useAuth } from '@/contexts/AuthContext'
import { invalidateAccount, useAccountQuery } from '@/lib/queries/account'
import { asPlanId, type PlanId } from '@/constants/plans'
import type { DataAccess } from '@/lib/api'

/** Unknown (loading, errored, or a backend that predates the field) reads as active. */
const ACTIVE: DataAccess = { active: true, pausedReason: null, pausedSince: null }

interface UseAccountResult {
  /**
   * The EFFECTIVE plan — what the user should be treated as right
   * now. During an active trial this is 'starter' even though they
   * pay for nothing; that one substitution is what makes every
   * consumer (plan limits, sidebar badge, tier picker) honor the
   * trial without any of them knowing trials exist.
   */
  planId: PlanId
  /**
   * What the user actually pays for — 'free' until they subscribe.
   * The plan picker uses it to mark "your plan"; feature gating wants
   * `planId`.
   */
  rawPlanId: PlanId
  /**
   * Tri-state on purpose:
   *   `null`  — unknown (request in flight, errored, or signed out).
   *   `false` — account exists and onboarding was never finished.
   *   `true`  — finished or skipped.
   * The hub's `<OnboardingGate>` redirects ONLY on a hard `false` —
   * never on `null` — so a transient fetch error can't bounce a
   * long-time user into the welcome wizard.
   */
  onboardingComplete: boolean | null
  /** The Starter trial window, when there was one. `null` also while unknown. */
  trialStartedAt: string | null
  trialEndsAt: string | null
  /**
   * Whether Databerry pulls new data for this account. Unknown (loading,
   * errored, or a backend that predates the field) reads as active, so
   * the paused UI only ever shows on a definite answer.
   */
  dataAccess: DataAccess
  /** Can still start the 7-day Starter trial. Unknown reads as false. */
  trialEligible: boolean
  loading: boolean
  /** Hard-refresh — used after an upgrade flow completes. */
  refresh: () => void
}

/**
 * Re-fetch the account for every mounted `useAccount` consumer.
 *
 * Why: after a Stripe Checkout redirect lands on `/hub?upgraded=…`,
 * the `<BillingReturnHandler>` needs the sidebar's plan badge (also
 * using `useAccount`) to pick up the new plan without a page reload.
 * All consumers share one query, so this is just an invalidation of
 * that cache entry — active consumers refetch immediately.
 */
export function broadcastAccountRefresh(): void {
  void invalidateAccount()
}

export function useAccount(): UseAccountResult {
  const { user } = useAuth()
  const userId = user?.id ?? null
  const query = useAccountQuery(userId)
  const account = query.data

  const { refetch } = query
  const refresh = useCallback(() => {
    void refetch()
  }, [refetch])

  if (!account) {
    // Signed out, first fetch in flight, or first fetch errored: the safe
    // defaults. `null` reads as "unknown" for the onboarding / trial
    // fields — the gate must never bounce a user into onboarding because
    // of a network blip.
    return {
      planId: 'free',
      rawPlanId: 'free',
      onboardingComplete: null,
      trialStartedAt: null,
      trialEndsAt: null,
      dataAccess: ACTIVE,
      trialEligible: false,
      // Signed out → not loading, so public pages don't sit in a
      // perpetual loading state.
      loading: !!userId && query.isPending,
      refresh,
    }
  }

  return {
    // EFFECTIVE plan for all feature gating — `?? account.planId`
    // keeps a backend that predates the field working unchanged.
    planId: asPlanId(account.effectivePlanId ?? account.planId),
    rawPlanId: asPlanId(account.planId),
    // `=== true` guard: a backend that predates the field (or a
    // missing column) reads as `false`, not `undefined`, so the
    // gate's `=== false` check stays meaningful.
    onboardingComplete: account.onboardingComplete === true,
    trialStartedAt: account.trialStartedAt ?? null,
    trialEndsAt: account.trialEndsAt ?? null,
    dataAccess: account.dataAccess
      ? {
          active: account.dataAccess.active !== false,
          pausedReason: account.dataAccess.pausedReason ?? null,
          pausedSince: account.dataAccess.pausedSince ?? null,
        }
      : ACTIVE,
    trialEligible: account.trialEligible === true,
    loading: false,
    refresh,
  }
}
