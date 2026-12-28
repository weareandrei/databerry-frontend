'use client'

/**
 * Pick a plan and pay for it. Paying happens on Polar's checkout page; it
 * sends you back to `/hub?upgraded=…` (or `?upgrade_cancelled=1`), which
 * `<BillingReturnHandler>` picks up.
 *
 * Every plan comes with a 7-day free trial for accounts that haven't had one
 * (`trialEligible`): the card is taken at checkout and charged on day 8.
 * Then Starter is picked first and its button says "Start 7-day free trial".
 */

import { useState } from 'react'
import Link from 'next/link'
import { Check } from '@phosphor-icons/react'
import { toast } from 'sonner'
import {
  CONTACT_EMAIL,
  pickablePlans,
  planHasTrial,
  planIntegrations,
  planMcpApi,
  planPriceLine,
  planViews,
  TRIAL_CARD_NOTE,
} from '@/components/pricing/planDisplay'
import { formatPrice, TRIAL_DAYS, TRIAL_PLAN_ID, type Plan, type PlanId } from '@/constants/plans'
import { useAccount } from '@/hooks/useAccount'
import { usePlans } from '@/hooks/usePlans'
import { ALGORITHM } from '@/lib/api'
import { EVENT, trackEvent } from '@/lib/posthog'
import { cn } from '@/lib/utils'
import { PANEL_SCROLL, PanelButton, PanelFooter, PanelNote, PanelRow, PanelRowText } from './PanelParts'

export function PlanStep() {
  // What they pay for ('free' = nothing yet).
  const { rawPlanId: paidFor, trialEligible } = useAccount()
  const { plans, loading, error } = usePlans()
  const [pickedId, setPickedId] = useState<PlanId | null>(null)
  // Polar takes a moment to make the checkout; a second click would make another.
  const [redirecting, setRedirecting] = useState(false)

  const pickable = pickablePlans(plans)
  const others = pickable.filter(p => p.id !== paidFor)
  const picked =
    pickable.find(p => p.id === pickedId) ??
    // Offer the trial first to whoever can still take it.
    (trialEligible ? others.find(p => p.id === TRIAL_PLAN_ID) : undefined) ??
    others.find(p => p.id === 'pro') ??
    others[0] ??
    null
  const paidOrder = plans.find(p => p.id === paidFor)?.displayOrder ?? null

  const checkout = async (plan: Plan) => {
    if (plan.id === paidFor || redirecting) return
    if (plan.id === 'free') {
      // Cancelling yourself isn't built yet.
      toast.info(`To switch to Free, email ${CONTACT_EMAIL}.`)
      return
    }
    setRedirecting(true)
    try {
      const { url } = await ALGORITHM.createCheckoutSession(plan.id)
      window.location.assign(url)
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Couldn’t open the checkout. Try again.')
      setRedirecting(false)
    }
  }

  if (loading) {
    return (
      <div aria-hidden className={cn(PANEL_SCROLL, 'grid animate-pulse grid-cols-1 gap-3 pt-2 sm:grid-cols-2')}>
        {[0, 1].map(i => (
          <div key={i} className="h-24 rounded-2xl bg-white/[0.06]" />
        ))}
      </div>
    )
  }

  if (error || pickable.length === 0) {
    return (
      <div className={PANEL_SCROLL}>
        <PanelNote>Couldn’t load the plans. Try again in a moment, or email {CONTACT_EMAIL}.</PanelNote>
      </div>
    )
  }

  const isCurrent = picked?.id === paidFor
  const isDowngrade = picked != null && paidOrder != null && picked.displayOrder < paidOrder
  const startsTrial = picked != null && !isCurrent && trialEligible && planHasTrial(picked)
  const verb = paidFor === 'free' ? 'Get' : isDowngrade ? 'Switch to' : 'Upgrade to'

  return (
    <>
      <div className={cn(PANEL_SCROLL, 'pt-2')}>
        <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          {pickable.map(plan => (
            <li key={plan.id} className="flex">
              <PlanRow
                plan={plan}
                current={plan.id === paidFor}
                trial={trialEligible && planHasTrial(plan)}
                on={plan.id === picked?.id}
                onPick={() => setPickedId(plan.id)}
              />
            </li>
          ))}
        </ul>
        <p className="mt-4 text-[13px] text-white/60">
          Need something custom?{' '}
          <Link
            href="/#contact"
            onClick={() =>
              trackEvent(EVENT.LANDING_TIER_CTA_CLICKED, {
                tier: 'custom',
                destination: 'contact',
                location: 'dashboard_picker',
              })
            }
            className="rounded-full font-medium text-white underline-offset-2 outline-none hover:underline focus-visible:ring-2 focus-visible:ring-white/70"
          >
            Contact us
          </Link>
        </p>
      </div>
      <PanelFooter note={startsTrial ? TRIAL_CARD_NOTE : 'Billed monthly. Change any time.'}>
        <PanelButton disabled={!picked || isCurrent || redirecting} onClick={() => picked && void checkout(picked)}>
          {redirecting
            ? 'Opening checkout…'
            : !picked || isCurrent
              ? 'Your plan'
              : startsTrial
                ? `Start ${TRIAL_DAYS}-day free trial`
                : `${verb} ${picked.name}`}
        </PanelButton>
      </PanelFooter>
    </>
  )
}

/** One plan: what it gives and what it costs. */
function PlanRow({
  plan,
  current,
  trial,
  on,
  onPick,
}: {
  plan: Plan
  current: boolean
  /** This account can still start this plan's free trial. */
  trial: boolean
  on: boolean
  onPick: () => void
}) {
  const price = planPriceLine(plan, trial)
  const gives = [
    `${plan.maxProjects} ${plan.maxProjects === 1 ? 'project' : 'projects'}`,
    planViews(plan),
    `${plan.maxConnectionsPerType} ${plan.maxConnectionsPerType === 1 ? 'connection' : 'connections'} per tool`,
    planIntegrations(plan),
    planMcpApi(plan),
    plan.support && `${plan.support} support`,
  ]
    .filter(Boolean)
    .join(' · ')
  const title = current
    ? `${plan.name} · your plan`
    : trial
      ? `${plan.name} · ${TRIAL_DAYS}-day free trial`
      : plan.name

  return (
    <PanelRow on={on} onClick={onPick} className="items-start">
      <span
        className={cn(
          'mt-0.5 flex size-5 shrink-0 items-center justify-center rounded-full transition-colors duration-150 ease-out',
          on ? 'bg-primary text-white' : 'bg-white/10',
        )}
      >
        {on && <Check size={11} weight="bold" aria-hidden />}
      </span>
      <PanelRowText title={title} note={price ? `${price} ${gives}` : gives} />
      <span className="shrink-0 text-sm font-medium text-white tabular-nums">
        {formatPrice(plan.priceMonthlyCents)}
        <span className="text-[13px] font-normal text-white/60"> / month</span>
      </span>
    </PanelRow>
  )
}
