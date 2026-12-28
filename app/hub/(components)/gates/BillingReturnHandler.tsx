'use client'

/**
 * Renders nothing — handles the side-effects of returning from
 * Polar checkout. Mounted at the root of the hub shell so it sees
 * every navigation back into `/hub`.
 *
 * Two query params it reacts to:
 *
 *   `?upgraded=<planId>&checkout_id=…`  (success)
 *     - Shows a "Welcome to <Plan>!" toast.
 *     - Polls `broadcastAccountRefresh()` on a backoff so the
 *       sidebar's plan label (and the paused notice) update as soon as
 *       the Polar webhook lands in our DB. Polar’s
 *       `customer.subscription.created` webhook usually arrives within
 *       1–2 s of the success redirect; the poll covers up to ~10 s of
 *       webhook lag.
 *     - Each tick also reads `/billing/subscription`. When it shows a
 *       running trial (Starter's 7 days, card taken, charged on day 8),
 *       the toast turns into "Your 7-day free trial started" with its
 *       end date. Otherwise the generic welcome stays.
 *
 *   `?upgrade_cancelled=1`  (cancelled)
 *     - Shows a neutral "Upgrade cancelled" toast. No state mutation
 *       needed — the user didn't pay, nothing changed server-side.
 *
 * Either branch then clears the query params via `router.replace`
 * so a subsequent page reload doesn't re-toast.
 *
 * Why poll instead of a single refetch: the success URL is hit by
 * the browser as soon as Polar finishes checkout, which can be
 * BEFORE Polar sends the webhook to our backend. A single
 * refetch right after the redirect might read the still-free
 * plan_id and lie to the user. Polling shrinks that race window
 * to "as fast as the webhook actually lands".
 */

import { Suspense, useEffect, useRef } from 'react'
import { usePathname, useRouter, useSearchParams } from 'next/navigation'
import { toast } from 'sonner'
import { formatShortDate } from '@/app/hub/(components)/billing/billingCopy'
import { broadcastAccountRefresh } from '@/hooks/useAccount'
import { useAccount } from '@/hooks/useAccount'
import { ALGORITHM } from '@/lib/api'
import { EVENT, trackEvent } from '@/lib/posthog'
import { invalidateSubscription } from '@/lib/queries/subscription'

// Polling cadence — each tick fires a refetch. 7 ticks over ~10s.
// More frequent at first (webhook usually lands fast) then sparser.
const POLL_DELAYS_MS = [500, 1000, 1500, 2000, 2000, 2000, 1000]

/**
 * Self-wrapping Suspense — `useSearchParams` (used in the inner
 * `<BillingReturnHandlerInner>`) is a CSR-only hook in the App
 * Router and Next.js refuses to prerender any page where it's
 * called outside a Suspense boundary. Without this wrapper, every
 * `/hub/**` route fails the build (`pages/api/all-folders` first
 * to surface it). Keeping the boundary inside this file means
 * callers (currently just the hub layout) can `<BillingReturnHandler />`
 * directly without remembering the build-time gotcha.
 */
export function BillingReturnHandler() {
  return (
    <Suspense fallback={null}>
      <BillingReturnHandlerInner />
    </Suspense>
  )
}

function BillingReturnHandlerInner() {
  const router = useRouter()
  const pathname = usePathname()
  const searchParams = useSearchParams()
  const { planId } = useAccount()

  // Guard against re-running for the same query string when React
  // re-renders the component before we've cleared the URL.
  const handledRef = useRef<string | null>(null)

  useEffect(() => {
    const upgradedTo = searchParams.get('upgraded')
    const cancelled = searchParams.get('upgrade_cancelled')
    const key = `${upgradedTo ?? ''}|${cancelled ?? ''}`
    if (!upgradedTo && !cancelled) return
    if (handledRef.current === key) return
    handledRef.current = key

    // Clear the search params right away so a reload doesn't replay
    // the toast. `router.replace(pathname)` strips the query string
    // without scrolling the page.
    router.replace(pathname)

    if (cancelled) {
      toast.info('Checkout cancelled. Nothing changed and you weren’t charged.')
      return
    }

    if (!upgradedTo) return

    // Success path — toast immediately so the user has feedback,
    // then poll until the broadcast refresh actually changes the
    // plan in `useAccount`. The toast text uses the URL-supplied
    // plan id; case-fix it for display.
    const displayName =
      upgradedTo.charAt(0).toUpperCase() + upgradedTo.slice(1)
    const toastId = toast.success(`Welcome to ${displayName}! Updating your plan…`)

    const timers: ReturnType<typeof setTimeout>[] = []
    let cancelledPoll = false
    // Stop reading the subscription once it has answered for this checkout.
    let subscriptionSeen = false

    const checkSubscription = async () => {
      try {
        const sub = await ALGORITHM.getSubscription()
        if (cancelledPoll || subscriptionSeen) return
        if (sub.status === 'trialing') {
          subscriptionSeen = true
          const ends = formatShortDate(sub.trialEndsAt)
          toast.success(
            ends ? `Your 7-day free trial started. It ends ${ends}.` : 'Your 7-day free trial started.',
            {
              id: toastId,
              description: 'You won’t be charged until it ends. Cancel any time in Settings.',
            },
          )
          trackEvent(EVENT.TRIAL_STARTED, { planId: upgradedTo, trialEndsAt: sub.trialEndsAt })
        } else if (sub.status === 'active') {
          subscriptionSeen = true
          toast.success(`Welcome to ${sub.planName ?? displayName}!`, { id: toastId })
        }
      } catch {
        // Keep the generic toast; the next tick tries again.
      }
    }

    const scheduleTick = (idx: number) => {
      if (cancelledPoll || idx >= POLL_DELAYS_MS.length) return
      const delay = POLL_DELAYS_MS[idx]
      timers.push(
        setTimeout(() => {
          broadcastAccountRefresh()
          void invalidateSubscription()
          if (!subscriptionSeen) void checkSubscription()
          scheduleTick(idx + 1)
        }, delay),
      )
    }
    scheduleTick(0)

    return () => {
      cancelledPoll = true
      for (const t of timers) clearTimeout(t)
    }
    // We intentionally omit `planId` from deps — the poll runs
    // unconditionally; the `useAccount` reads will pick up the new
    // plan when the webhook has landed.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchParams, pathname, router])

  // Side-effect-only component.
  void planId
  return null
}
