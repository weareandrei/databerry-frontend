/** How plans are shown: on the landing's pricing and in the hub's plan picker. */

import type { Plan } from '@/constants/plans'

/** Founder support inbox. */
export const CONTACT_EMAIL = 'team@heavenmade.org'

/**
 * The plans you can pick, Starter before Pro. Left out: retired ones
 * (`disabled`, Free today), custom ones (that's "Contact us") and event-tier
 * variations (other prices of a base plan, not plans of their own).
 */
export function pickablePlans(plans: Plan[]): Plan[] {
  return plans
    .filter(p => !p.disabled && !p.isCustomPlan && !p.isVariation)
    .sort((a, b) => a.displayOrder - b.displayOrder)
}

const CONNECTION_LABELS: Record<string, string> = {
  google_analytics: 'GA',
  posthog: 'Posthog',
  stripe: 'Stripe',
  stripe_manual: 'Stripe',
  calendly: 'Calendly',
  sentry: 'Sentry',
  vercel: 'Vercel',
}

/** "All integrations", or the ones the plan allows, each named once. */
export function planIntegrations(plan: Plan): string {
  if (plan.allowedConnectionTypes == null) return 'All integrations'
  const labels = new Set(plan.allowedConnectionTypes.map(t => CONNECTION_LABELS[t] ?? t))
  return [...labels].join(', ')
}
