'use client'

/**
 * OAuth callback handler — runs wherever the user lands back from
 * Stripe / Calendly / Google / Sentry's consent screen. The start call
 * carries a `returnTo` (the page the flow began on), so that can be any
 * /hub page or /onboarding; `<OAuthReturnHandler>` mounts this for every
 * provider in the hub layout and on the onboarding page.
 *
 * Wire shape (per provider, set by the backend OAuth controllers, added
 * to `returnTo`'s own query — default `/hub/connections`):
 *   ?<provider>=connected&connectionId=…                   → success
 *   ?<provider>=connected&connectionId=…&reconnected=1     → repaired in place
 *   ?<provider>=error&reason=<code>                        → failure (new)
 *   ?<provider>=error                                      → failure (legacy, unknown reason)
 *   ?<provider>=select-property|no-properties|select-products&connectionId=…
 *       → handed to the GA property / Stripe product pickers, which own
 *         the URL cleanup for those (only the reconnect toast fires here).
 *
 * Reason codes are uniform across providers (see
 * `backend/src/stripe/connection/oauth.ts#OAuthFailureReason`); the
 * per-provider `REASONS` map below translates each code into a
 * user-friendly toast tailored to that provider's terminology.
 *
 * Falls back to a per-provider generic line when the code is
 * missing or unrecognised — so legacy redirects (and any future
 * codes we haven't mapped yet) still produce a coherent message.
 */

import { useEffect } from 'react'
import { useSearchParams } from 'next/navigation'
import { toast } from 'sonner'
import { useDashboardOptional } from '@/contexts/DashboardContext'
import { stripOAuthCallbackParams } from '@/lib/connections/connectionFlows'
import { EVENT, trackEvent } from '@/lib/posthog'
import { connectionKeys } from '@/lib/queries/connections'
import { getQueryClient } from '@/lib/queries/queryClient'
import { invalidateAllViewData } from '@/lib/queries/viewData'

type Provider = 'stripe' | 'calendly' | 'google_analytics' | 'sentry'

// Per-provider message map. Missing keys fall back to `unknown` for
// the same provider — never a generic "something went wrong".
const REASONS: Record<Provider, Record<string, string>> = {
  stripe: {
    cancelled:
      'You declined to authorize Stripe. No connection was made — try again whenever you\'re ready.',
    state_invalid:
      'Your Stripe connection link expired. Start the connection again from the Connections page.',
    token_exchange:
      'Stripe rejected the connection. Try again — if it keeps failing, your Stripe account may have Connect restrictions enabled.',
    // Backend detects Stripe's "Authorization code provided does not
    // belong to you" — the canonical signature for STRIPE_CLIENT_ID and
    // STRIPE_SECRET_KEY pointing at different modes (test vs live).
    // Stripe Connect surfaces two client_ids per app in its dashboard
    // and it's easy to grab the wrong one.
    client_mode_mismatch:
      'Stripe rejected the code: your STRIPE_CLIENT_ID and STRIPE_SECRET_KEY are in different modes (test vs live). Check the Connect settings in Stripe — pick the client_id that matches the mode of your secret key.',
    account_resolve:
      "We connected to Stripe but couldn't read your account info. Try once more in a moment.",
    credentials_save:
      "Stripe authorized fine, but we couldn't save the connection on our end. Try again.",
    unknown:
      'Something went wrong connecting Stripe. Try again, or use the manual API-key option as a fallback.',
  },
  calendly: {
    cancelled:
      'You declined to share your Calendly account. No connection was made.',
    state_invalid:
      'Your Calendly connection link expired. Start the connection again from the Connections page.',
    token_exchange:
      "Calendly rejected the connection. Make sure you're logged in to the right Calendly account and try again.",
    account_resolve:
      "We connected to Calendly but couldn't read your account info. Try once more in a moment.",
    credentials_save:
      "Calendly authorized fine, but we couldn't save the connection on our end. Try again.",
    unknown:
      'Something went wrong connecting Calendly. Try again.',
  },
  google_analytics: {
    cancelled:
      'You declined to share your Google Analytics account. No connection was made.',
    state_invalid:
      'Your Google Analytics connection link expired. Start the connection again from the Connections page.',
    token_exchange:
      'Google rejected the connection. This usually means your Google account doesn\'t have access to a GA4 property — confirm in analytics.google.com first.',
    account_resolve:
      "We connected to Google but couldn't list your GA4 properties. Try once more in a moment.",
    credentials_save:
      "Google authorized fine, but we couldn't save the connection on our end. Try again.",
    unknown:
      'Something went wrong connecting Google Analytics. Try again.',
  },
  sentry: {
    cancelled:
      'You declined to install the Sentry integration. No connection was made.',
    state_invalid:
      'Your Sentry connection link expired. Start the connection again from the Connections page.',
    token_exchange:
      "Sentry rejected the connection. Make sure you're an admin of the org you tried to install into and try again.",
    account_resolve:
      "We installed into Sentry but couldn't read your org info. Try once more in a moment.",
    credentials_save:
      "Sentry authorized fine, but we couldn't save the connection on our end. Try again.",
    unknown:
      'Something went wrong connecting Sentry. Try again.',
  },
}

const PROVIDER_LABELS: Record<Provider, string> = {
  stripe: 'Stripe',
  calendly: 'Calendly',
  google_analytics: 'Google Analytics',
  sentry: 'Sentry',
}

function isProvider(p: string): p is Provider {
  return (
    p === 'stripe' ||
    p === 'calendly' ||
    p === 'google_analytics' ||
    p === 'sentry'
  )
}

/**
 * Fresh connection rows (status flips back to `ok`) and every tile /
 * overview panel that was showing a reconnect or error state. Outside the
 * hub (onboarding) there's no dashboard store to reload — the query cache
 * is all there is.
 */
function refreshAfterConnect(loadConnections: (() => unknown) | undefined) {
  loadConnections?.()
  void getQueryClient().invalidateQueries({ queryKey: connectionKeys.all })
  void invalidateAllViewData()
}

export function useOAuthCallback(
  provider: string,
  /** Skip the success toasts — for surfaces that announce the result
   *  themselves (onboarding's resume toasts "<Tool> connected."). Error
   *  toasts always show: they carry the provider-specific reason. */
  { quietSuccess = false }: { quietSuccess?: boolean } = {},
) {
  const dashboard = useDashboardOptional()
  const searchParams = useSearchParams()

  useEffect(() => {
    const status = searchParams.get(provider)
    if (!status) return
    const label = isProvider(provider) ? PROVIDER_LABELS[provider] : provider
    const connectionId = searchParams.get('connectionId') ?? null
    const loadConnections = dashboard?.connections.loadConnections

    if (status === 'error') {
      const reason = searchParams.get('reason') ?? 'unknown'
      const message = isProvider(provider)
        ? (REASONS[provider][reason] ?? REASONS[provider].unknown)
        : `Failed to connect ${provider}. Please try again.`
      // OAuth failures need attention — bumping duration to 15s so the
      // user actually sees the toast even if they had flicked away to
      // check backend logs (the default 4s was the original "I never
      // saw a toast" complaint). The reason code in the description
      // makes the toast self-documenting — a user can paste it
      // verbatim when asking for help instead of having to find it
      // in the URL bar before it gets cleared.
      toast.error(`${label} connection failed`, {
        description: message,
        duration: 15_000,
      })
      stripOAuthCallbackParams()
      return
    }

    if (searchParams.get('reconnected') === '1') {
      // Repaired in place — same connection id, nothing new created, so
      // no `connection_created`. The picker statuses (GA reconnect that
      // needs a property re-picked, Stripe products) still open their
      // pickers, which clean the URL themselves.
      trackEvent(EVENT.CONNECTION_RECONNECTED, { connectionType: provider, connectionId })
      if (!quietSuccess) toast.success(`Reconnected ${label}`)
      refreshAfterConnect(loadConnections)
      if (status === 'connected') stripOAuthCallbackParams()
      return
    }

    if (status === 'connected') {
      // Mirror the `connection_created` event the manual-create path
      // fires from `useConnections.createConnection`, so the two
      // sources of new connections (OAuth + form) are queryable as a
      // single funnel.
      trackEvent(EVENT.CONNECTION_CREATED, {
        connectionType: provider,
        connectionId,
        source: 'oauth',
      })
      if (!quietSuccess) toast.success(`${label} connected successfully!`)
      refreshAfterConnect(loadConnections)
      stripOAuthCallbackParams()
    }
  }, []) // eslint-disable-line react-hooks/exhaustive-deps
}
