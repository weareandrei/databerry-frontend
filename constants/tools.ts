/** The tools a project reads from, as they're offered to people. */
import type { ConnectionType } from '@/types/connection'

export interface Tool {
  type: ConnectionType
  name: string
  /** What you get from it. */
  gives: string
}

export const TOOLS: readonly Tool[] = [
  { type: 'stripe_manual', name: 'Stripe', gives: 'Revenue, subscriptions and customers' },
  { type: 'google_analytics', name: 'Google services', gives: 'Website visitors, ad campaigns and searches' },
  { type: 'posthog', name: 'PostHog', gives: 'Sign-ups and everything people do in your app' },
  { type: 'calendly', name: 'Calendly', gives: 'Booked calls and meetings' },
  { type: 'sentry', name: 'Sentry', gives: 'Errors in your app' },
  { type: 'webhook', name: 'Webhook', gives: 'Numbers sent from anywhere else' },
]

export const toolOf = (type: string): Tool | undefined => TOOLS.find(t => t.type === type)
