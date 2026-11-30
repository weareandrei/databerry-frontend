'use client'

import { Suspense } from 'react'
import { useOAuthCallback } from '@/hooks/useOAuthCallback'
import { GoogleAnalyticsPropertyPicker } from '@/app/hub/connections/(components)/GoogleAnalyticsPropertyPicker'
import { StripeProductPicker } from '@/app/hub/connections/(components)/StripeProductPicker'

function OAuthCallbacks() {
  useOAuthCallback('stripe')
  useOAuthCallback('calendly')
  useOAuthCallback('google_analytics')
  useOAuthCallback('sentry')
  return null
}

/**
 * Everything an OAuth return can need, wherever it lands: the per-provider
 * success / error / reconnected toasts plus the GA property and Stripe
 * product pickers. OAuth starts carry `returnTo` = the page the flow began
 * on, so this is mounted in the hub layout (any /hub page) and on
 * /onboarding rather than only on /hub/connections. Works with or
 * without a `DashboardProvider`.
 */
export function OAuthReturnHandler() {
  return (
    <Suspense>
      <OAuthCallbacks />
      <GoogleAnalyticsPropertyPicker />
      <StripeProductPicker />
    </Suspense>
  )
}
