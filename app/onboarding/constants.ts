import { TOOLS as APP_TOOLS } from '@/constants/tools'
import { getViewOption } from '@/constants/viewOptions'

/**
 * Static configuration shared across the onboarding step components,
 * the persistence hook, and the orchestrator page. Pure data — no
 * React, no side effects — so it imports cleanly from anywhere in the
 * onboarding tree without risking a cycle.
 */

export type Step = 'welcome' | 'project' | 'tools' | 'connecting' | 'views'

export const STEPS: {
  id: 'welcome' | 'project' | 'tools' | 'views'
  label: string
}[] = [
  { id: 'welcome', label: 'Welcome' },
  { id: 'project', label: 'Project' },
  { id: 'tools', label: 'Tools' },
  { id: 'views', label: 'Views' },
]

/** Which top-bar dot is lit for each flow step. The connecting
 *  sequence is part of "Connect your tools". */
export function activeStepIndex(step: Step): number {
  if (step === 'welcome') return 0
  if (step === 'project') return 1
  if (step === 'views') return 3
  return 2
}

/**
 * The tools offered, as the app offers them (`constants/tools`), less the
 * webhook, which is set up from the app. Onboarding calls Stripe `stripe`.
 * `oauth` tools open their own sign-in instead of a form.
 */
/** A product a tool's one sign-in brings in. */
export interface ToolPart {
  label: string
  /** A connection's icon, or an image. */
  icon: { type: string } | { src: string }
}

/** Google's one sign-in reads two products (its scopes: analytics, webmasters). */
const PARTS: Record<string, ToolPart[]> = {
  google_analytics: [
    { label: 'Analytics', icon: { type: 'google_analytics' } },
    { label: 'Search Console', icon: { src: '/logos/google.svg' } },
  ],
}

export const TOOLS: { type: string; label: string; gives: string; oauth: boolean; parts?: ToolPart[] }[] =
  APP_TOOLS.filter(t => t.type !== 'webhook').map(t => ({
    type: t.type === 'stripe_manual' ? 'stripe' : t.type,
    label: t.name,
    gives: t.gives,
    oauth: t.type !== 'stripe_manual' && t.type !== 'posthog',
    parts: PARTS[t.type],
  }))

export const TOOL_LABELS: Record<string, string> = Object.fromEntries(
  TOOLS.map(t => [t.type, t.label]),
)

export type ViewSection = {
  section: string
  requiresTool: string | null
  options: { id: string; iconType: string; label: string; desc: string }[]
}

/** Starter views offered on the views step — each section only shows when
 *  its tool connected. Names and descriptions are the app's own.
 *
 *  NO "General" section on purpose: the backend's `createProject`
 *  already auto-creates the Project Overview pair (chart + sources)
 *  with every new project, so offering it here would create
 *  duplicates. Only connection-backed extras are offered. */
const option = (source: string, id: string) => {
  const o = getViewOption(source, id)
  return { id, iconType: source, label: o?.name ?? id, desc: o?.desc ?? '' }
}

export const VIEW_SECTIONS: ViewSection[] = [
  {
    section: 'PostHog',
    requiresTool: 'posthog',
    // No funnel: it needs steps picked, so there's no default that works.
    options: [option('posthog', 'daily_counter'), option('posthog', 'posthog_users')],
  },
  {
    section: 'Stripe',
    requiresTool: 'stripe',
    options: [option('stripe', 'stripe_gross'), option('stripe', 'stripe_mrr')],
  },
  {
    section: 'Google services',
    requiresTool: 'google_analytics',
    options: [option('google_analytics', 'ga_users_today'), option('google_analytics', 'ga_pageviews_today')],
  },
  {
    section: 'Calendly',
    requiresTool: 'calendly',
    options: [option('calendly', 'calendly_meetings_list')],
  },
  {
    section: 'Sentry',
    requiresTool: 'sentry',
    options: [option('sentry', 'sentry_issues_list')],
  },
]
