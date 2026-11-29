'use client'

/**
 * `usePlans` — reads the public plan catalog from Supabase's
 * `subscriptions` table.
 *
 * Three rows today (free / starter / pro), but the hook is shape-
 * agnostic: it returns whatever's in the table, sorted by
 * `display_order`. Adding a new plan is a Studio insert; no code
 * change here.
 *
 * Why a direct Supabase select instead of a backend route:
 *   - The catalog is public (RLS policy allows SELECT to every
 *     role), so there's no auth-derivation work the backend
 *     would do. Going direct skips a network hop.
 *   - The data is small (~3 rows) and changes maybe once a
 *     quarter. A heavy caching layer would be overkill.
 *
 * Falls back to an empty array when:
 *   - The query is still in flight (consumers should gate on
 *     `loading` for a spinner / skeleton instead of treating
 *     empty as a real result).
 *   - The query errored. We log the error to console but don't
 *     surface a toast — the picker handles its own empty/error
 *     UI inline, no need for an app-level alarm.
 *
 * Backed by the shared plans query (`lib/queries/plans`), so every
 * consumer reads one cached copy.
 *
 * Also exposes `plansById` for O(1) lookups (e.g. the sidebar
 * subheader maps `accounts.plan_id` → plan name for display).
 */

import { useMemo } from 'react'
import { usePlansQuery } from '@/lib/queries/plans'
import type { Plan, PlanId } from '@/constants/plans'

interface UsePlansResult {
  plans: Plan[]
  plansById: Record<PlanId, Plan | undefined>
  loading: boolean
  error: string | null
}

const NO_PLANS: Plan[] = []

export function usePlans(): UsePlansResult {
  const query = usePlansQuery()
  const plans = query.data ?? NO_PLANS

  // Memoised id → plan map for O(1) lookups in callers that need a
  // single plan (e.g. sidebar subheader resolving the user's plan
  // name from their stored plan_id).
  const plansById = useMemo(() => {
    const map: Record<string, Plan> = {}
    for (const p of plans) map[p.id] = p
    return map as Record<PlanId, Plan | undefined>
  }, [plans])

  return {
    plans,
    plansById,
    loading: query.isPending,
    error: query.error ? query.error.message : null,
  }
}
