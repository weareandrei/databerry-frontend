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
import { Check, Minus } from '@phosphor-icons/react'
import { toast } from 'sonner'
import {
  CONTACT_EMAIL,
  pickablePlans,
  planAllowsType,
  planHasTrial,
  planIntegrations,
  planMcpApi,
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

/** One plan: what it costs, then what it gives, one point per line. */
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
  const intro =
    plan.introPriceMonthlyCents != null && plan.introDurationMonths != null
      ? formatPrice(plan.introPriceMonthlyCents)
      : null
  const deal = trial
    ? intro
      ? `Free for ${TRIAL_DAYS} days, then ${intro} the first month`
      : `Free for ${TRIAL_DAYS} days`
    : intro
      ? `${intro} the first month`
      : null
  const mcpApi = planAllowsType(plan, 'mcp') || planAllowsType(plan, 'webhook')
  const gives: { text: string; has: boolean }[] = [
    { text: `${plan.maxProjects} ${plan.maxProjects === 1 ? 'project' : 'projects'}`, has: true },
    { text: planViews(plan), has: true },
    {
      text: `${plan.maxConnectionsPerType} ${plan.maxConnectionsPerType === 1 ? 'connection' : 'connections'} per tool`,
      has: true,
    },
    { text: planIntegrations(plan), has: true },
    { text: planMcpApi(plan), has: mcpApi },
    ...(plan.support ? [{ text: `${plan.support} support`, has: true }] : []),
  ]

  return (
    <PanelRow on={on} onClick={onPick} className="flex-col items-stretch gap-4 p-5">
      <span className="flex items-center gap-2.5">
        <span
          className={cn(
            'flex size-5 shrink-0 items-center justify-center rounded-full transition-colors duration-150 ease-out',
            on ? 'bg-primary text-white' : 'bg-white/10',
          )}
        >
          {on && <Check size={11} weight="bold" aria-hidden />}
        </span>
        <span className="text-base font-semibold text-white">{plan.name}</span>
        {current ? (
          <span className="ml-auto rounded-full bg-white/15 px-2 py-0.5 text-[11px] font-medium text-white">
            Your plan
          </span>
        ) : trial ? (
          <span className="ml-auto rounded-full bg-primary/20 px-2 py-0.5 text-[11px] font-medium text-[#FF8A75]">
            {TRIAL_DAYS}-day free trial
          </span>
        ) : null}
      </span>

      <span className="block">
        <span className="block tabular-nums">
          <span className="text-3xl font-semibold tracking-tight text-white">{formatPrice(plan.priceMonthlyCents)}</span>
          <span className="text-sm text-white/60"> / month</span>
        </span>
        {deal && <span className="mt-1 block text-[13px] text-white/60">{deal}</span>}
      </span>

      <ul className="space-y-2 border-t border-white/10 pt-4">
        {gives.map(g => (
          <li key={g.text} className={cn('flex items-start gap-2 text-[13px]', g.has ? 'text-white/85' : 'text-white/45')}>
            {g.has ? (
              <Check size={14} weight="bold" className="mt-0.5 shrink-0 text-primary" aria-hidden />
            ) : (
              <Minus size={14} weight="bold" className="mt-0.5 shrink-0 text-white/40" aria-hidden />
            )}
            {g.text}
          </li>
        ))}
      </ul>
    </PanelRow>
  )
}
