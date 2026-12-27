'use client'

/**
 * Pick a plan and pay for it. Paying happens on Stripe's checkout page; it
 * sends you back to `/hub?upgraded=…` (or `?upgrade_cancelled=1`), which
 * `<BillingReturnHandler>` picks up.
 */

import { useState } from 'react'
import Link from 'next/link'
import { Check } from '@phosphor-icons/react'
import { toast } from 'sonner'
import { CONTACT_EMAIL, pickablePlans, planIntegrations } from '@/components/pricing/planDisplay'
import { formatPrice, type Plan, type PlanId } from '@/constants/plans'
import { useAccount } from '@/hooks/useAccount'
import { usePlans } from '@/hooks/usePlans'
import { ALGORITHM } from '@/lib/api'
import { EVENT, trackEvent } from '@/lib/posthog'
import { cn } from '@/lib/utils'
import { PANEL_SCROLL, PanelButton, PanelFooter, PanelNote, PanelRow, PanelRowText } from './PanelParts'

export function PlanStep() {
  // What they pay for: during the trial nothing, so every plan can be bought.
  const { rawPlanId: paidFor } = useAccount()
  const { plans, loading, error } = usePlans()
  const [pickedId, setPickedId] = useState<PlanId | null>(null)
  // Stripe takes a moment to make the checkout; a second click would make another.
  const [redirecting, setRedirecting] = useState(false)

  const pickable = pickablePlans(plans)
  const others = pickable.filter(p => p.id !== paidFor)
  const picked =
    pickable.find(p => p.id === pickedId) ?? others.find(p => p.id === 'pro') ?? others[0] ?? null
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

  return (
    <>
      <div className={cn(PANEL_SCROLL, 'pt-2')}>
        <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          {pickable.map(plan => (
            <li key={plan.id} className="flex">
              <PlanRow
                plan={plan}
                current={plan.id === paidFor}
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
      <PanelFooter note="Billed monthly. Change any time.">
        <PanelButton disabled={!picked || isCurrent || redirecting} onClick={() => picked && void checkout(picked)}>
          {redirecting
            ? 'Opening checkout…'
            : !picked || isCurrent
              ? 'Your plan'
              : `${isDowngrade ? 'Switch' : 'Upgrade'} to ${picked.name}`}
        </PanelButton>
      </PanelFooter>
    </>
  )
}

/** One plan: what it gives and what it costs. */
function PlanRow({
  plan,
  current,
  on,
  onPick,
}: {
  plan: Plan
  current: boolean
  on: boolean
  onPick: () => void
}) {
  const intro =
    plan.introPriceMonthlyCents != null && plan.introDurationMonths != null
      ? `First month ${formatPrice(plan.introPriceMonthlyCents)}. `
      : ''
  const gives = [
    `${plan.maxProjects} ${plan.maxProjects === 1 ? 'project' : 'projects'}`,
    `${plan.maxViewsPerProject} views each`,
    `${plan.maxConnectionsPerType} ${plan.maxConnectionsPerType === 1 ? 'connection' : 'connections'} per tool`,
    planIntegrations(plan),
    plan.support && `${plan.support} support`,
  ]
    .filter(Boolean)
    .join(' · ')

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
      <PanelRowText title={current ? `${plan.name} · your plan` : plan.name} note={intro + gives} />
      <span className="shrink-0 text-sm font-medium text-white tabular-nums">
        {formatPrice(plan.priceMonthlyCents)}
        <span className="text-[13px] font-normal text-white/60"> / month</span>
      </span>
    </PanelRow>
  )
}
