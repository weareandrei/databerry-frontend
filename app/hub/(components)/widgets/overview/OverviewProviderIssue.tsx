'use client'

/**
 * "Connected but failing" states for the overview surfaces (chart,
 * sources / countries / pages panels, home mini card). Driven by the
 * overview responses' `providerStatus` + `providerConnectionId`:
 *
 *   - `needs_reauth` → "<Provider> needs reconnecting" + Reconnect (in
 *     place, via `reconnectConnectionId`)
 *   - `needs_setup`  → "Pick a Google Analytics property" + a button that
 *     opens the GA property picker for that connection
 *   - `error`        → "Couldn't load data from <Provider>. Try again
 *     later." + Retry (refetch)
 *
 * Distinct from the "nothing connected" states (`provider === null`):
 * when `providerConnectionId` is present the user HAS a tool connected,
 * so telling them to "connect a tool" would be wrong.
 */
import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { ArrowClockwise, ArrowsClockwise, Plug, Warning } from '@phosphor-icons/react'
import { reconnectConnection } from '@/app/hub/(components)/connections/reconnectConnection'
import { openGooglePropertyPicker } from '@/app/hub/connections/(components)/GoogleAnalyticsPropertyPicker'
import { isOAuthConnectionType } from '@/lib/connections/connectionFlows'
import type { OverviewProviderHealth } from '@/lib/api'
import type { ConnectionStatus } from '@/types/connection'
import { cn } from '@/lib/utils'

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
      return {
        title: `${label} needs reconnecting`,
        description: "Its sign-in expired, so we can't load this project's traffic.",
      }
    case 'needs_setup':
      return issue.provider === 'google_analytics'
        ? {
            title: 'Pick a Google Analytics property',
            description: "Choose which GA4 property this project's traffic comes from.",
          }
        : {
            title: `Finish setting up ${label}`,
            description: "It's connected but not configured yet.",
          }
    case 'error':
      return {
        title: `Couldn't load data from ${label}. Try again later.`,
        description: 'The provider returned an error.',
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
      run: () => openGooglePropertyPicker(connectionId),
    }
  }
  return { label: 'Open connections', icon: 'plug', busy: false, run: openConnections }
}

/** Small bordered button, same look as the "Connect analytics" CTAs. */
export function ProviderIssueButton({
  action,
  className,
}: {
  action: NonNullable<ReturnType<typeof useProviderIssueAction>>
  className?: string
}) {
  return (
    <button
      type="button"
      onClick={action.run}
      disabled={action.busy}
      className={cn(
        'inline-flex items-center gap-1.5 rounded-md border border-stroke bg-white px-2.5 py-1 text-xs font-medium text-foreground hover:bg-surface transition-colors cursor-pointer disabled:opacity-60 disabled:cursor-progress',
        className,
      )}
    >
      {action.busy ? (
        <ArrowsClockwise size={12} weight="bold" className="animate-spin" />
      ) : action.icon === 'retry' ? (
        <ArrowClockwise size={12} weight="bold" />
      ) : (
        <Plug size={12} weight="bold" />
      )}
      {action.label}
    </button>
  )
}

/**
 * Centered issue state. `overlay` fills the chart body (absolute, like
 * `OverviewChartNoAnalytics`); `block` sits in a panel's content area
 * (like the panels' `NoConnectionState`).
 */
export function OverviewProviderIssue({
  issue,
  onRetry,
  layout = 'block',
}: {
  issue: OverviewProviderIssueInfo
  onRetry: () => void
  layout?: 'overlay' | 'block'
}) {
  const action = useProviderIssueAction(issue, onRetry)
  const copy = providerIssueCopy(issue)
  return (
    <div
      className={cn(
        'flex flex-col items-center justify-center gap-2 text-center px-6',
        layout === 'overlay' ? 'absolute inset-0' : 'py-6',
      )}
    >
      <Warning size={18} weight="bold" className="text-amber-500" />
      <p className="text-sm text-muted-foreground">{copy.title}</p>
      {issue.status !== 'error' && (
        <p className="text-xs text-subtle max-w-[320px]">{copy.description}</p>
      )}
      {action && <ProviderIssueButton action={action} className="mt-1" />}
    </div>
  )
}
