'use client'

/**
 * Plan catalog query — the public `subscriptions` table, read straight from
 * Supabase (RLS allows SELECT to every role, so there's no backend hop).
 * One cache entry shared by every `usePlans()` consumer (pricing table,
 * plan limits, tier picker) instead of one Supabase request per instance.
 */

import { queryOptions, useQuery } from '@tanstack/react-query'
import { createClient } from '@/lib/supabase/client'
import { asPlanId, type Plan } from '@/constants/plans'
import type { ConnectionType } from '@/types/connection'

export const planKeys = {
  all: ['plans'] as const,
}

/**
 * snake_case → camelCase + light validation. The DB returns JSONB
 * columns as untyped objects, so we coerce to the application's TS
 * shape here, dropping any fields that look wrong rather than
 * crashing the chrome on a malformed row.
 */
interface SubscriptionRow {
  id: string
  name: string
  tagline: string | null
  price_monthly_cents: number
  intro_price_monthly_cents: number | null
  intro_duration_months: number | null
  features: unknown
  max_projects: number
  /** NULL = unlimited custom views per project (Pro). */
  max_views_per_project: number | null
  max_connections_per_type: number
  allowed_connection_types: unknown
  display_order: number
  stripe_price_id: string | null
  stripe_intro_coupon_id: string | null
  support: string | null
  is_custom_plan: boolean
  /**
   * `subscriptions.disabled` (nullable BOOLEAN). When `true`, the
   * row exists in the DB but is suppressed from the picker. Null /
   * missing → treated as `false`. See `Plan.disabled` docblock.
   */
  disabled: boolean | null
  /** `subscriptions.max_events_monthly` — tracked-event cap. */
  max_events_monthly: number | null
  /** `subscriptions.is_variation` — alternate event-tier price row. */
  is_variation: boolean | null
  /** `subscriptions.variation_of` — base plan id this varies. */
  variation_of: string | null
}

function rowToPlan(row: SubscriptionRow): Plan {
  return {
    id: asPlanId(row.id),
    // Preserve the real id — `asPlanId` collapses variation ids
    // ('starter_250k') to 'free', which would break the slider's
    // variation lookup.
    rawId: row.id,
    name: row.name,
    tagline: row.tagline,
    priceMonthlyCents: row.price_monthly_cents,
    introPriceMonthlyCents: row.intro_price_monthly_cents,
    introDurationMonths: row.intro_duration_months,
    features: Array.isArray(row.features)
      ? row.features.filter((s): s is string => typeof s === 'string')
      : [],
    maxProjects: row.max_projects,
    maxViewsPerProject: row.max_views_per_project ?? null,
    maxConnectionsPerType: row.max_connections_per_type,
    allowedConnectionTypes: Array.isArray(row.allowed_connection_types)
      ? (row.allowed_connection_types.filter(
          (s): s is ConnectionType => typeof s === 'string',
        ) as ConnectionType[])
      : null,
    displayOrder: row.display_order,
    stripePriceId: row.stripe_price_id,
    stripeIntroCouponId: row.stripe_intro_coupon_id,
    support: row.support,
    isCustomPlan: row.is_custom_plan,
    // Default to `false` when null (DB column hasn't been
    // backfilled yet) so the absence of a flag is treated as "show
    // this plan", not "hide it".
    disabled: row.disabled === true,
    maxEventsMonthly: row.max_events_monthly ?? null,
    isVariation: row.is_variation === true,
    variationOf: row.variation_of ?? null,
  }
}

export const plansQueryOptions = queryOptions({
  queryKey: planKeys.all,
  // The catalog changes maybe once a quarter — no need to refetch it on
  // every mount within a session.
  staleTime: 10 * 60_000,
  queryFn: async ({ signal }): Promise<Plan[]> => {
    const supabase = createClient()
    const { data, error } = await supabase
      .from('subscriptions')
      .select(
        'id, name, tagline, price_monthly_cents, intro_price_monthly_cents, intro_duration_months, features, max_projects, max_views_per_project, max_connections_per_type, allowed_connection_types, display_order, stripe_price_id, stripe_intro_coupon_id, support, is_custom_plan, disabled, max_events_monthly, is_variation, variation_of',
      )
      .order('display_order', { ascending: true })
      .abortSignal(signal)
    // Cancelled because the page moved on before it finished — not a failure.
    signal.throwIfAborted()
    if (error) {
      // Don't toast — the picker renders its own inline error state. Log
      // so a Supabase outage / RLS misconfig still shows up in console.
      console.warn('usePlans: failed to load plans', error)
      throw new Error(error.message)
    }
    return (data ?? []).map(row => rowToPlan(row as SubscriptionRow))
  },
})

export function usePlansQuery() {
  return useQuery(plansQueryOptions)
}
