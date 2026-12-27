'use client'

/**
 * "Connected but failing" states for the overview surfaces (chart,
 * sources / countries / pages panels, home mini card). Driven by the
 * overview responses' `providerStatus` + `providerConnectionId`:
 *
 *   - `needs_reauth` → "<Provider> needs reconnecting" + Reconnect (in
 *     place, via `reconnectConnectionId`)
 *   - `needs_setup`  → "Pick a Google Analytics property" + a button that
 *     asks which property, in the hub panel
 *   - `error`        → "Couldn't load data from <Provider>. Try again
 *     later." + Retry (refetch)
 *
 * Distinct from the "nothing connected" states (`provider === null`):
 * when `providerConnectionId` is present the user HAS a tool connected,
 * so telling them to "connect a tool" would be wrong.
 *
 * Rendered by `AnalyticsNotice` (`ProviderIssueNotice`).
 */
import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { reconnectConnection } from '@/app/hub/(components)/connections/reconnectConnection'
import { useHubPanel } from '@/hooks/useHubPanel'
import { isOAuthConnectionType } from '@/lib/connections/connectionFlows'
import type { OverviewProviderHealth } from '@/lib/api'
import type { ConnectionStatus } from '@/types/connection'

export type OverviewProviderIssueStatus = Exclude<ConnectionStatus, 'ok'>
type TrafficProvider = 'google_analytics' | 'posthog' | null | undefined

export interface OverviewProviderIssueInfo {
  status: OverviewProviderIssueStatus
  provider: TrafficProvider
  connectionId: string | null
}

/**
 * The failing-provider state of an overview response, or `null` when the
 * provider is healthy, wasn't queried (`providerStatus` absent = unknown /
 * ok) or isn't connected at all.
 */
export function overviewProviderIssue(
  res: OverviewProviderHealth | null | undefined,
  provider: TrafficProvider,
): OverviewProviderIssueInfo | null {
  const status = res?.providerStatus
  if (!status || status === 'ok') return null
  return { status, provider, connectionId: res?.providerConnectionId ?? null }
}

const PROVIDER_LABELS: Record<string, string> = {
  google_analytics: 'Google Analytics',
  posthog: 'PostHog',
}

/** Headline + one-line explanation for an issue. */
export function providerIssueCopy(issue: OverviewProviderIssueInfo): {
  title: string
  description: string
} {
  const label = (issue.provider && PROVIDER_LABELS[issue.provider]) || 'Your analytics tool'
  switch (issue.status) {
    case 'needs_reauth':
      return issue.provider === 'posthog'
        ? {
            // An API key, not a sign-in: it was deleted, or can't read what we need.
            title: 'PostHog rejected the key',
            description:
              'It was deleted or is missing a permission. Paste a new personal key (phx_) in Connections.',
          }
        : {
            title: `${label} needs reconnecting`,
            description: "Its sign-in expired, so we can't load this project's traffic.",
          }
    case 'needs_setup':
      if (issue.provider === 'google_analytics')
        return {
          title: 'Pick a Google Analytics property',
          description:
            "Choose which GA4 property this project's traffic comes from. The one picked before may be gone.",
        }
      if (issue.provider === 'posthog')
        return {
          title: "PostHog can't find this project",
          description:
            'It was deleted, or the key is for the other region (US or EU). Pick the project again in Connections.',
        }
      return {
        title: `Finish setting up ${label}`,
        description: "It's connected but not configured yet.",
      }
    case 'error':
      return {
        title: `Couldn't load data from ${label}`,
        description: 'It returned an error. Try again in a moment.',
      }
  }
}

/**
 * The fix button's label + handler: Reconnect (OAuth providers), Pick
 * property (GA setup), Retry (errors). Non-OAuth providers (PostHog API
 * keys) can't be repaired in place, so they get a way to the
 * Connections page instead.
 */
export function useProviderIssueAction(
  issue: OverviewProviderIssueInfo | null,
  onRetry: () => void,
): { label: string; icon: 'plug' | 'retry'; busy: boolean; run: () => void } | null {
  const router = useRouter()
  const panel = useHubPanel()
  const [busy, setBusy] = useState(false)
  if (!issue) return null

  const openConnections = () => router.push('/hub/connections')
  const { status, provider, connectionId } = issue

  if (status === 'error') {
    return { label: 'Retry', icon: 'retry', busy: false, run: onRetry }
  }
  if (status === 'needs_reauth') {
    if (connectionId && provider && isOAuthConnectionType(provider)) {
      return {
        label: 'Reconnect',
        icon: 'plug',
        busy,
        run: () => {
          if (busy) return
          setBusy(true)
          // Resolves only if starting failed (success navigates away).
          void reconnectConnection({ id: connectionId, type: provider }).then(() => setBusy(false))
        },
      }
    }
    return { label: 'Open connections', icon: 'plug', busy: false, run: openConnections }
  }
  // needs_setup
  if (connectionId && provider === 'google_analytics') {
    return {
      label: 'Pick property',
      icon: 'plug',
      busy: false,
      run: () => panel.open({ kind: 'google-property', connectionId }),
    }
  }
  return { label: 'Open connections', icon: 'plug', busy: false, run: openConnections }
}
