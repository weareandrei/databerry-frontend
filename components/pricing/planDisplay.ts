/** How plans are shown: on the landing's pricing and in the hub's plan picker. */

import { formatPrice, TRIAL_DAYS, type Plan } from '@/constants/plans'
import type { ConnectionType } from '@/types/connection'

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

/** MCP and the API (our custom webhook connection) are shown as features of their own. */
const FEATURE_TYPES: ReadonlySet<string> = new Set(['mcp', 'webhook'])

/** "All integrations", or the ones the plan allows, each named once (MCP / API aside). */
export function planIntegrations(plan: Plan): string {
  if (plan.allowedConnectionTypes == null) return 'All integrations'
  const allowed = new Set<string>(plan.allowedConnectionTypes)
  if (Object.keys(CONNECTION_LABELS).every(t => allowed.has(t))) return 'All integrations'
  const labels = new Set(
    plan.allowedConnectionTypes
      .filter(t => !FEATURE_TYPES.has(t))
      .map(t => CONNECTION_LABELS[t] ?? t),
  )
  return [...labels].join(', ')
}

/** Whether the plan includes a connection type. `null` list = every type. */
export function planAllowsType(plan: Plan, type: ConnectionType): boolean {
  return plan.allowedConnectionTypes == null || plan.allowedConnectionTypes.includes(type)
}

/** "MCP + API", "No MCP or API", or one without the other. */
export function planMcpApi(plan: Plan): string {
  const mcp = planAllowsType(plan, 'mcp')
  const api = planAllowsType(plan, 'webhook')
  if (mcp && api) return 'MCP + API'
  if (!mcp && !api) return 'No MCP or API'
  return mcp ? 'MCP, no API' : 'API, no MCP'
}

/** "Unlimited custom views", or "20 custom views per project". */
export function planViews(plan: Plan): string {
  return plan.maxViewsPerProject == null
    ? 'Unlimited custom views'
    : `${plan.maxViewsPerProject} custom views per project`
}

/** Whether the plan comes with the 7-day free trial (every paid plan does). */
export function planHasTrial(plan: Plan): boolean {
  return plan.id !== 'free' && !plan.isCustomPlan
}

/**
 * What you pay, in order, in one short line:
 *   trial + intro  "7-day free trial, then €5 for the first month, €9/month after."
 *   intro only     "€5 for the first month, €15/month after."
 *   trial only     "7-day free trial, then €9/month."
 *   neither        null
 */
export function planPriceLine(plan: Plan, withTrial: boolean): string | null {
  const regular = `${formatPrice(plan.priceMonthlyCents)}/month`
  const intro =
    plan.introPriceMonthlyCents != null && plan.introDurationMonths != null
      ? formatPrice(plan.introPriceMonthlyCents)
      : null
  const trial = withTrial && planHasTrial(plan) ? `${TRIAL_DAYS}-day free trial, then ` : ''
  if (intro) {
    const lead = `${intro} for the first month, ${regular} after.`
    return trial ? `${trial}${lead}` : lead.charAt(0).toUpperCase() + lead.slice(1)
  }
  return trial ? `${trial}${regular}.` : null
}

/** The card point, said once wherever the trial is offered. */
export const TRIAL_CARD_NOTE = `Card required. Cancel any time before day ${TRIAL_DAYS + 1} and you pay nothing.`
