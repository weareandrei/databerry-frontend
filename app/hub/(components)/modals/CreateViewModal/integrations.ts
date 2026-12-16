/** Per-integration lookups for the Create View picker: icon key, section order, view options. */
import {
  STRIPE_VIEW_OPTIONS,
  CALENDLY_VIEW_OPTIONS,
  GA_VIEW_OPTIONS,
  WEBHOOK_VIEW_OPTIONS,
  COMPOSITE_VIEW_OPTIONS,
  POSTHOG_VIEW_OPTIONS,
  SENTRY_VIEW_OPTIONS,
  type ViewOption,
} from '@/constants/viewOptions'

// ── Per-integration helpers ─────────────────────────────────────────────────

/**
 * Resolve the brand-icon key for a given integration. Stripe Connect and
 * Stripe Manual share the same icon. Webhook + Calendly + GA + PostHog
 * each map to their own logo.
 */
export function iconTypeForIntegration(integration: string): string {
  switch (integration) {
    case 'stripe':
    case 'stripe_manual':
      return 'stripe'
    case 'google_analytics':
      return 'google_analytics'
    case 'calendly':
      return 'calendly'
    case 'posthog':
      return 'posthog'
    case 'webhook':
      return 'webhook'
    case 'sentry':
      return 'sentry'
    case 'composite':
      return 'composite'
    default:
      return integration
  }
}

export const INTEGRATION_DISPLAY_ORDER = [
  'composite',
  'stripe_manual',
  'stripe',
  'google_analytics',
  'posthog',
  'calendly',
  'sentry',
  'webhook',
]

export function viewOptionsForIntegration(integration: string): ViewOption[] {
  switch (integration) {
    case 'stripe_manual':
      return STRIPE_VIEW_OPTIONS
    case 'stripe':
      // Stripe Connect has only one auto-named view; expose it here as
      // a synthetic single-mode option so the bar shows up alongside
      // the rest. (Not in viewOptions.ts because the type 'daily_revenue'
      // is unique to the Stripe Connect path.)
      return [
        {
          type: 'daily_revenue',
          name: 'Daily Revenue',
          desc: 'Stripe Connect — auto-synced daily totals',
          kind: 'chart',
          modes: ['chart'],
        },
      ]
    case 'google_analytics':
      return GA_VIEW_OPTIONS
    case 'calendly':
      return CALENDLY_VIEW_OPTIONS
    case 'posthog':
      return POSTHOG_VIEW_OPTIONS
    case 'webhook':
      return WEBHOOK_VIEW_OPTIONS
    case 'sentry':
      return SENTRY_VIEW_OPTIONS
    case 'composite':
      // "General" picker — connection-less views.
      //   [0] project_overview      → composite chart+sources (paired)
      //   [1] project_overview_sources → never exposed standalone (always
      //       paired with the composite chart, see `handlePickViewOption`'s
      //       composite branch)
      //   [2] custom_chart          → standalone chart, no sources
      //   [3] project_users         → cross-platform users list
      //   [4] project_campaigns     → spend, visitors and revenue per campaign
      // We expose everything but [1].
      return COMPOSITE_VIEW_OPTIONS.filter(o => o.type !== 'project_overview_sources')
    default:
      return []
  }
}
