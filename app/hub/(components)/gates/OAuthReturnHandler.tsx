'use client'

import { Suspense, useEffect } from 'react'
import { useSearchParams } from 'next/navigation'
import { toast } from 'sonner'
import { useHubPanel } from '@/hooks/useHubPanel'
import { useOAuthCallback } from '@/hooks/useOAuthCallback'
import { stripOAuthCallbackParams } from '@/lib/connections/connectionFlows'

function OAuthCallbacks({ quietSuccess }: { quietSuccess: boolean }) {
  useOAuthCallback('calendly', { quietSuccess })
  useOAuthCallback('google_analytics', { quietSuccess })
  useOAuthCallback('sentry', { quietSuccess })
  return null
}

/**
 * The questions a return can leave open: which Google Analytics property
 * (`?google_analytics=select-property&connectionId=…`) and which Stripe
 * products (`?stripe=select-products&connectionId=…`). In the hub they open
 * in the hub panel; with `inPage` the page asks them itself (onboarding reads
 * the URL on its first render), so here they're only cleared from the URL.
 */
function FollowUps({ inPage }: { inPage: boolean }) {
  const searchParams = useSearchParams()
  const google = searchParams.get('google_analytics')
  const stripe = searchParams.get('stripe')
  const connectionId = searchParams.get('connectionId')
  const pickProperty = google === 'select-property' && !!connectionId
  const pickProducts = stripe === 'select-products' && !!connectionId

  useEffect(() => {
    if (google === 'no-properties') {
      // Connected, but there's nothing to read yet: say what to do next.
      toast.error(
        'Google Analytics is connected, but this Google account has no properties yet. Make one at analytics.google.com, then connect again.',
      )
      stripOAuthCallbackParams()
    } else if (inPage && (pickProperty || pickProducts)) {
      stripOAuthCallbackParams()
    }
  }, [google, inPage, pickProperty, pickProducts])

  if (inPage || !connectionId) return null
  if (pickProperty) return <OpenInPanel kind="google-property" connectionId={connectionId} />
  if (pickProducts) return <OpenInPanel kind="stripe-products" connectionId={connectionId} />
  return null
}

/** Mounted only in the hub, where the panel is: `useHubPanel` needs its store. */
function OpenInPanel({
  kind,
  connectionId,
}: {
  kind: 'google-property' | 'stripe-products'
  connectionId: string
}) {
  const { open } = useHubPanel()
  useEffect(() => {
    open({ kind, connectionId })
    stripOAuthCallbackParams()
  }, [open, kind, connectionId])
  return null
}

/**
 * Everything an OAuth return can need, wherever it lands: the per-provider
 * success / error / reconnected toasts, plus the follow-up questions (which
 * Google Analytics property, which Stripe products). OAuth starts carry
 * `returnTo` = the page the flow began on, so this is mounted in the hub
 * layout (any /hub page) and on /onboarding. Works with or without a
 * `DashboardProvider`.
 *
 * `quietSuccess` drops the success toasts where the page announces the
 * result itself. `inPage`: the page asks the follow-up questions itself;
 * there's no hub panel (onboarding).
 */
export function OAuthReturnHandler({
  quietSuccess = false,
  inPage = false,
}: {
  quietSuccess?: boolean
  inPage?: boolean
}) {
  return (
    <Suspense>
      <OAuthCallbacks quietSuccess={quietSuccess} />
      <FollowUps inPage={inPage} />
    </Suspense>
  )
}
