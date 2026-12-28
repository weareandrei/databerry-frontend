'use client'

/**
 * Settings → Subscription: the plan, whether a trial is running and when
 * it ends, what will be charged and when, and cancel / resume.
 *
 * Reads `/billing/subscription`. Cancelling asks first (what happens and
 * when), then cancels at the end of the period or trial — never right
 * away. With no subscription it says why the data isn't updating, in the
 * same words as the hub's paused notice, and opens the plan picker.
 */

import { useState } from 'react'
import { toast } from 'sonner'
import {
  formatPlanPrice,
  formatShortDate,
  pausedCopy,
} from '@/app/hub/(components)/billing/billingCopy'
import { SkeletonBlock } from '@/app/hub/(components)/widgets/(components)/WidgetSkeleton'
import { CONTACT_EMAIL } from '@/components/pricing/planDisplay'
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog'
import { Button } from '@/components/ui/button'
import { useAccount } from '@/hooks/useAccount'
import { usePlans } from '@/hooks/usePlans'
import { openTierPicker } from '@/hooks/useTierPicker'
import type { MySubscription } from '@/lib/api'
import { billingApi } from '@/lib/api/billing'
import { EVENT, trackEvent } from '@/lib/posthog'
import { useSubscriptionMutations, useSubscriptionQuery } from '@/lib/queries/subscription'
import { cn } from '@/lib/utils'
import { useScrollToAnchor } from './useScrollToAnchor'

export function SubscriptionSection() {
  const ref = useScrollToAnchor('subscription')
  return (
    <section id="subscription" ref={ref} className="scroll-mt-4">
      <h2 className="text-base font-semibold text-foreground">Subscription</h2>
      <p className="mt-1 mb-4 text-sm text-pretty text-muted-foreground">
        Your plan, your trial and what you’ll be charged.
      </p>
      <SubscriptionBody />
    </section>
  )
}

/** The grey panel inside the page's white sheet. */
function Panel({ className, ...props }: React.ComponentProps<'div'>) {
  return <div className={cn('rounded-2xl bg-surface p-4 md:p-5', className)} {...props} />
}

function SubscriptionBody() {
  const query = useSubscriptionQuery()

  if (query.isPending) {
    return (
      <Panel className="space-y-3" aria-hidden>
        <SkeletonBlock className="h-4 w-40" />
        <SkeletonBlock className="h-3.5 w-64 max-w-full" />
        <SkeletonBlock className="h-8 w-28 rounded-full" />
      </Panel>
    )
  }

  if (query.isError || !query.data) {
    return (
      <Panel className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-muted-foreground">Couldn’t load your subscription. Try again in a moment.</p>
        <Button variant="outline" pill onClick={() => void query.refetch()} disabled={query.isFetching}>
          Try again
        </Button>
      </Panel>
    )
  }

  const sub = query.data
  const hasPlan = sub.status === 'trialing' || sub.status === 'active' || sub.status === 'past_due' || sub.status === 'unpaid'
  return hasPlan ? <CurrentPlan sub={sub} /> : <NoPlan sub={sub} />
}

/** No subscription running: why the data isn't updating and how to start. */
function NoPlan({ sub }: { sub: MySubscription }) {
  const { dataAccess, trialEligible } = useAccount()
  const copy = pausedCopy(
    dataAccess.active ? 'never_subscribed' : dataAccess.pausedReason,
    dataAccess.pausedSince,
    trialEligible,
  )
  const title =
    sub.status === 'incomplete'
      ? 'Checkout didn’t finish'
      : sub.status === 'paused'
        ? 'Subscription paused'
        : 'No subscription'

  return (
    <Panel>
      <p className="text-sm font-medium text-foreground">{title}</p>
      <p className="mt-1 text-[13px] leading-snug text-muted-foreground text-pretty">{copy.body}</p>
      <Button
        size="lg"
        pill
        className="mt-4 px-4 font-semibold"
        onClick={() => openTierPicker('settings_subscription')}
      >
        {copy.cta}
      </Button>
    </Panel>
  )
}

function CurrentPlan({ sub }: { sub: MySubscription }) {
  const { plansById } = usePlans()
  const { cancel, resume } = useSubscriptionMutations()
  const [confirming, setConfirming] = useState(false)
  const [openingPortal, setOpeningPortal] = useState(false)

  const plan = plansById[sub.planId as keyof typeof plansById]
  const name = sub.planName ?? plan?.name ?? 'Your plan'
  const price = formatPlanPrice(sub.priceCents, sub.currency, sub.interval)
  const trialing = sub.status === 'trialing'
  const trialEnd = formatShortDate(sub.trialEndsAt)
  const periodEnd = formatShortDate(sub.cancelAt ?? sub.currentPeriodEnd)
  const failed = sub.status === 'past_due' || sub.status === 'unpaid'

  // What the first charge after the trial is: the plan's first-month price
  // when it has one, otherwise the regular price.
  const firstCharge =
    plan?.introPriceMonthlyCents != null
      ? formatPlanPrice(plan.introPriceMonthlyCents, sub.currency, null)
      : price && sub.priceCents != null
        ? formatPlanPrice(sub.priceCents, sub.currency, null)
        : null
  const afterIntro = plan?.introPriceMonthlyCents != null && price ? `, then ${price}` : ''

  if (sub.granted) {
    return (
      <Panel>
        <p className="text-sm font-medium text-foreground">{name}</p>
        <p className="mt-1 text-sm font-medium text-foreground">Given to your account</p>
        <p className="mt-1 text-[13px] leading-snug text-muted-foreground text-pretty">
          There’s nothing to pay or cancel. Email {CONTACT_EMAIL} if that’s not what you expected.
        </p>
      </Panel>
    )
  }

  let status: string
  let detail: string | null = null
  if (failed) {
    status = 'Payment failed — update your card'
    detail = `We couldn’t charge your card, so your data may stop updating. Update it in your payment details, or email ${CONTACT_EMAIL} if you need a hand.`
  } else if (trialing && sub.cancelAtPeriodEnd) {
    status = `Trial cancelled · ends ${trialEnd ?? 'soon'}, you won’t be charged`
    detail = 'Your data stops updating when the trial ends.'
  } else if (trialing) {
    status = `Free trial · ends ${trialEnd ?? 'soon'}`
    detail =
      firstCharge && trialEnd
        ? `You’ll be charged ${firstCharge} on ${trialEnd}${afterIntro} unless you cancel.`
        : 'You’ll be charged when the trial ends unless you cancel.'
  } else if (sub.cancelAtPeriodEnd) {
    status = `Cancelled · access until ${periodEnd ?? 'the end of this period'}`
    detail = 'You won’t be charged again. Your data stops updating after that.'
  } else {
    status = periodEnd ? `Renews ${periodEnd}` : 'Active'
  }

  const runCancel = async () => {
    try {
      const next = await cancel.mutateAsync()
      trackEvent(EVENT.SUBSCRIPTION_CANCELLED, { status: next.status })
      setConfirming(false)
      toast.success(trialing ? 'Trial cancelled. You won’t be charged.' : 'Subscription cancelled.')
    } catch {
      toast.error('Couldn’t cancel. Try again in a moment.')
    }
  }

  const openPortal = async () => {
    setOpeningPortal(true)
    try {
      const { url } = await billingApi.openBillingPortal()
      window.location.href = url
    } catch {
      setOpeningPortal(false)
      toast.error('Couldn’t open your payment details. Try again in a moment.')
    }
  }

  const runResume = async () => {
    try {
      const next = await resume.mutateAsync()
      trackEvent(EVENT.SUBSCRIPTION_RESUMED, { status: next.status })
      toast.success(trialing ? 'Your trial is back on.' : 'Your subscription is back on.')
    } catch {
      toast.error('Couldn’t resume. Try again in a moment.')
    }
  }

  return (
    <Panel>
      <p className="text-sm font-medium text-foreground">
        {name}
        {price && <span className="text-muted-foreground"> · {price}</span>}
      </p>
      <p
        className={cn(
          'mt-1 text-sm font-medium',
          failed ? 'text-destructive' : trialing && !sub.cancelAtPeriodEnd ? 'text-primary' : 'text-foreground',
        )}
      >
        {status}
      </p>
      {detail && <p className="mt-1 text-[13px] leading-snug text-muted-foreground text-pretty">{detail}</p>}

      <div className="mt-4 flex flex-wrap gap-2">
        {failed && (
          <Button size="lg" pill className="px-4 font-semibold" disabled={openingPortal} onClick={() => void openPortal()}>
            {openingPortal ? 'Opening…' : 'Update card'}
          </Button>
        )}
        {sub.cancelAtPeriodEnd ? (
          <Button size="lg" pill className="px-4 font-semibold" disabled={resume.isPending} onClick={() => void runResume()}>
            {resume.isPending ? 'Resuming…' : trialing ? 'Resume trial' : 'Resume subscription'}
          </Button>
        ) : (
          <>
            <Button variant="outline" size="lg" pill className="px-4" onClick={() => openTierPicker('settings_subscription')}>
              Change plan
            </Button>
            {!failed && (
              <Button variant="outline" size="lg" pill className="px-4" disabled={openingPortal} onClick={() => void openPortal()}>
                {openingPortal ? 'Opening…' : 'Payment details'}
              </Button>
            )}
            <Button variant="ghost" size="lg" pill className="px-4 text-muted-foreground" onClick={() => setConfirming(true)}>
              {trialing ? 'Cancel trial' : 'Cancel subscription'}
            </Button>
          </>
        )}
      </div>

      <CancelDialog
        open={confirming}
        onOpenChange={open => !cancel.isPending && setConfirming(open)}
        trialing={trialing}
        name={name}
        until={trialing ? trialEnd : periodEnd}
        busy={cancel.isPending}
        onConfirm={() => void runCancel()}
      />
    </Panel>
  )
}

/** Says what cancelling does and when, before it happens. */
function CancelDialog({
  open,
  onOpenChange,
  trialing,
  name,
  until,
  busy,
  onConfirm,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  trialing: boolean
  name: string
  until: string | null
  busy: boolean
  onConfirm: () => void
}) {
  const when = until ? `until ${until}` : 'until the end of this period'
  return (
    <AlertDialog open={open} onOpenChange={onOpenChange}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{trialing ? 'Cancel your free trial?' : 'Cancel your subscription?'}</AlertDialogTitle>
          <AlertDialogDescription>
            {trialing
              ? `Your trial keeps running ${when} and you won’t be charged. After that, your data stops updating.`
              : `You keep ${name} ${when} and won’t be charged again. After that, your data stops updating.`}{' '}
            You can resume any time before then.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel disabled={busy}>{trialing ? 'Keep trial' : 'Keep plan'}</AlertDialogCancel>
          <AlertDialogAction variant="destructive" disabled={busy} onClick={onConfirm}>
            {busy ? 'Cancelling…' : trialing ? 'Cancel trial' : 'Cancel subscription'}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  )
}
