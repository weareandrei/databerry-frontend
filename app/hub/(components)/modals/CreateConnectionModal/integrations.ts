/** Integration cards, screen ids and shared shapes for the Create Connection modal. */
import type { IntegrationCard } from '@/components/ui/IntegrationGrid'
import type { Connection } from '@/types/connection'

export const INTEGRATIONS: IntegrationCard[] = [
  { id: 'posthog', name: 'PostHog', description: 'Product analytics & event tracking' },
  { id: 'stripe', name: 'Stripe', description: 'Payments, revenue & subscriptions' },
  { id: 'calendly', name: 'Calendly', description: 'Scheduled meetings & booking links' },
  {
    id: 'google_analytics',
    name: 'Google Analytics',
    description: 'Website traffic & user behavior',
  },
  { id: 'sentry', name: 'Sentry', description: 'Error monitoring & issues' },
  { id: 'webhook', name: 'Custom Webhook', description: 'Accept POST requests from any source' },
  {
    id: 'vercel',
    name: 'Vercel',
    description: 'Page views & traffic sources via Web Analytics',
    disabled: true,
    badge: 'In development',
  },
  {
    id: 'github',
    name: 'GitHub',
    description: 'Repositories, PRs & issues',
    disabled: true,
    badge: 'In development',
  },
  {
    id: 'x',
    name: 'X (Twitter)',
    description: 'Followers, posts & engagement',
    disabled: true,
    badge: 'In development',
  },
  {
    id: 'reddit',
    name: 'Reddit',
    description: 'Subreddit stats & mentions',
    disabled: true,
    badge: 'In development',
  },
  {
    id: 'gmail',
    name: 'Gmail',
    description: 'Emails & threads',
    disabled: true,
    badge: 'In development',
  },
]

export type ConnectionModalScreen =
  | 'list'
  | 'posthog-form'
  | 'posthog-project-select'
  | 'webhook-form'
  | 'webhook-created'
  | 'stripe-choose'
  | 'stripe-manual-form'
  | 'calendly-connecting'
  | 'google-analytics-connecting'
  | 'sentry-connecting'
  | 'vercel-token'
  | 'vercel-project-select'
  | 'vercel-created'

export type WebhookCreatedInfo = {
  connection: Connection
  webhookUrl: string
  apiKey: string
}
