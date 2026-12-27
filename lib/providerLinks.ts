/**
 * "Check in PostHog / Stripe / …": the same data in the provider's own
 * dashboard. Where the provider can open a ready-made report from a URL
 * (PostHog, Sentry) the link carries the widget's own events and dates;
 * elsewhere it opens the closest page of the right account.
 */

import type { Connection } from '@/types/connection'

/** What a widget (or one metric of a chart) shows from one connection. */
export interface ProviderTarget {
  connectionId: string
  /** Widget type, or `traffic` / `traffic_sources` for the overview cards. */
  type: string
  config?: Record<string, unknown>
}

export interface ProviderLink {
  label: string
  url: string
}

/** One link per connection; nothing for connections we can't link to. */
export function providerLinks(
  targets: ProviderTarget[],
  connections: Connection[],
  from: string,
  to: string,
): ProviderLink[] {
  const byConnection = new Map<string, ProviderTarget[]>()
  for (const target of targets) {
    byConnection.set(target.connectionId, [
      ...(byConnection.get(target.connectionId) ?? []),
      target,
    ])
  }
  return [...byConnection].flatMap(([id, group]) => {
    const connection = connections.find(c => c.id === id)
    return (connection && providerLink(connection, group, from, to)) ?? []
  })
}

function providerLink(
  connection: Connection,
  targets: ProviderTarget[],
  from: string,
  to: string,
): ProviderLink | null {
  switch (connection.type) {
    case 'posthog':
      return posthogLink(connection, targets, from, to)
    case 'stripe':
    case 'stripe_manual':
      return stripeLink(connection, targets[0])
    case 'google_analytics':
      return googleAnalyticsLink(connection, targets[0])
    case 'sentry':
      return sentryLink(connection, targets[0])
    case 'calendly':
      return {
        label: 'Check in Calendly',
        url: 'https://calendly.com/app/scheduled_events/user/me',
      }
    default:
      return null
  }
}

// ── PostHog ───────────────────────────────────────────────────────────────

function posthogLink(
  { posthogHost, posthogProjectId }: Connection,
  targets: ProviderTarget[],
  from: string,
  to: string,
): ProviderLink | null {
  if (!posthogProjectId) return null
  const host = (posthogHost || 'https://app.posthog.com').replace(/\/+$/, '')
  return {
    label: 'Check in PostHog',
    url: `${host}/project/${encodeURIComponent(posthogProjectId)}${posthogPath(targets, from, to)}`,
  }
}

function posthogPath(targets: ProviderTarget[], from: string, to: string): string {
  const { type, config = {} } = targets[0]
  const dateRange = { date_from: from, date_to: to }

  if (type === 'posthog_users') return '/persons'
  if (type === 'traffic_sources') return `/web?${new URLSearchParams(dateRange)}`
  if (type === 'posthog_funnel') {
    const steps = (config.steps as { eventName: string }[] | undefined) ?? []
    return insightPath({
      kind: 'FunnelsQuery',
      series: steps.map(step => eventNode(step.eventName)),
      funnelsFilter: {
        funnelVizType: 'steps',
        funnelOrderType: 'ordered',
        ...conversionWindow((config.conversionWindowSeconds as number | undefined) ?? 7 * DAY),
      },
      dateRange,
    })
  }
  if (type === 'posthog_retention') {
    const entity = (event: unknown) => {
      const id = (event as string | undefined) ?? '$pageview'
      return { id, name: id, type: 'events' }
    }
    return insightPath({
      kind: 'RetentionQuery',
      retentionFilter: {
        retentionType: 'retention_first_time',
        period: config.period === 'week' ? 'Week' : 'Day',
        totalIntervals: (config.retentionPeriods as number | undefined) ?? 7,
        targetEntity: entity(config.startEvent),
        returningEntity: entity(config.returnEvent),
      },
      dateRange,
    })
  }
  // Event counts and visitors, together when one chart shows both.
  return insightPath({
    kind: 'TrendsQuery',
    interval: from === to ? 'hour' : 'day',
    series: targets.map(target =>
      target.type === 'traffic'
        ? eventNode('$pageview', target.config?.metric === 'pageviews' ? 'total' : 'dau')
        : eventNode(String(target.config?.eventName ?? '$pageview'), 'total'),
    ),
    dateRange,
  })
}

function insightPath(source: object): string {
  const query = JSON.stringify({ kind: 'InsightVizNode', source })
  return `/insights/new#q=${encodeURIComponent(query)}`
}

function eventNode(event: string, math?: 'total' | 'dau') {
  return { kind: 'EventsNode', event, name: event, ...(math && { math }) }
}

const HOUR = 3600
const DAY = 24 * HOUR

function conversionWindow(seconds: number) {
  const [unit, size] =
    seconds % DAY === 0 ? ['day', DAY] : seconds % HOUR === 0 ? ['hour', HOUR] : ['second', 1]
  return { funnelWindowInterval: seconds / Number(size), funnelWindowIntervalUnit: unit }
}

// ── Stripe, Google Analytics, Sentry ──────────────────────────────────────

const STRIPE_PAGES: Record<string, string> = {
  stripe_gross: 'payments',
  stripe_mrr: 'billing',
  stripe_churn_rate: 'billing',
  stripe_active_subs: 'subscriptions',
  stripe_top_customers: 'customers',
}

function stripeLink(
  { stripeAccountId, stripeTestMode }: Connection,
  { type }: ProviderTarget,
): ProviderLink {
  const path = [stripeAccountId, stripeTestMode && 'test', STRIPE_PAGES[type] ?? 'dashboard']
  return {
    label: 'Check in Stripe',
    url: `https://dashboard.stripe.com/${path.filter(Boolean).join('/')}`,
  }
}

function googleAnalyticsLink(
  { gaPropertyId }: Connection,
  { type }: ProviderTarget,
): ProviderLink | null {
  // Stored as "properties/123" or "123".
  const property = gaPropertyId?.match(/\d+$/)?.[0]
  if (!property) return null
  const page = type === 'ga_active_users' ? 'realtime/overview' : 'reports/reportinghub'
  return {
    label: 'Check in Google Analytics',
    url: `https://analytics.google.com/analytics/web/#/p${property}/${page}`,
  }
}

function sentryLink(
  { sentryOrgSlug }: Connection,
  { config = {} }: ProviderTarget,
): ProviderLink | null {
  if (!sentryOrgSlug) return null
  const params = new URLSearchParams({
    query: 'is:unresolved',
    statsPeriod: (config.period as string | undefined) ?? '24h',
    sort: config.sort === 'frequent' ? 'freq' : 'new',
  })
  return {
    label: 'Check in Sentry',
    url: `https://${encodeURIComponent(sentryOrgSlug)}.sentry.io/issues/?${params}`,
  }
}
