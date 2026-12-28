'use client'

/**
 * The landing page's plans, above the FAQ. In the hub, plans are picked
 * in the bottom bar's dialog (`app/hub/(components)/panel/PlanStep.tsx`);
 * both share `./planDisplay`.
 *
 * Layout:
 *   - One card per pickable plan (Starter + Pro today), stacked on
 *     phones, side by side from `md`. Free and Enterprise are left out
 *     (see `pickablePlans`).
 *   - Each card: name (+ "Popular" on Pro), tagline, price and what you
 *     pay when, a CTA to `/signup` ("Start 7-day free trial", with the
 *     card note under it),
 *     then what the plan includes (projects, custom views, MCP + API…).
 *   - Beneath the cards: a small "Need a custom solution? Contact us"
 *     line that scrolls to the landing's contact form.
 */

// import { useState } from 'react' — needed again with the slider
import Link from 'next/link'
import { CheckCircle, MinusCircle } from '@phosphor-icons/react'
import { SkeletonBlock } from '@/app/hub/(components)/widgets/(components)/WidgetSkeleton'
import { formatPrice, TRIAL_DAYS, type Plan } from '@/constants/plans'
import { usePlans } from '@/hooks/usePlans'
import { EVENT, trackEvent } from '@/lib/posthog'
import { CtaButton } from '@/components/ui/CtaButton'
import {
  CONTACT_EMAIL,
  pickablePlans,
  planAllowsType,
  planHasTrial,
  planIntegrations,
  planMcpApi,
  planPriceLine,
  TRIAL_CARD_NOTE,
} from './planDisplay'
import { RollingNumber } from './(components)/RollingNumber'
// The event-volume slider is hidden for now (see below).
// import { EventVolumeSlider } from './(components)/EventVolumeSlider'
import { EVENT_TIERS } from './(components)/EventVolumeSlider'

/**
 * Resolve the monthly price (in cents) for a base plan at a given
 * event tier. The base plan row covers its own default tier (50K);
 * higher tiers live as `is_variation` rows linked via
 * `variation_of === base.rawId` + `max_events_monthly === events`.
 * Falls back to the base price if a variation is missing (defensive
 * — e.g. a tier the user hasn't seeded yet).
 */
function priceCentsForTier(base: Plan, events: number, allPlans: Plan[]): number {
  if (base.maxEventsMonthly === events || base.maxEventsMonthly == null) {
    return base.priceMonthlyCents
  }
  const variation = allPlans.find(
    p =>
      p.isVariation &&
      p.variationOf === base.rawId &&
      p.maxEventsMonthly === events,
  )
  return variation?.priceMonthlyCents ?? base.priceMonthlyCents
}

export function PricingTable() {
  const { plans, loading, error } = usePlans()
  // Selected event-volume tier (index into `EVENT_TIERS`). Fixed at 0 (the
  // base price) while the slider is hidden: event volume no longer drives our
  // cost — PostHog events are read live, not stored — so plans don't scale
  // with it. To bring the slider back: restore the state and the JSX below.
  // const [tierIndex, setTierIndex] = useState(0)
  const tierIndex = 0

  if (loading) {
    return (
      <div aria-hidden className="flex flex-col md:flex-row items-center md:items-stretch justify-center gap-6">
        {[0, 1].map(i => (
          <div key={i} className="w-full md:w-[400px] 2xl:w-[430px] rounded-[32px] bg-muted p-2.5 md:p-3">
            <SkeletonBlock className="h-[260px] w-full rounded-[32px]" />
          </div>
        ))}
      </div>
    )
  }

  if (error || plans.length === 0) {
    return (
      <div className="mx-auto max-w-md rounded-xl border border-dashed border-stroke bg-white p-6 text-center">
        <p className="text-sm text-foreground mb-1">
          Couldn&apos;t load plans.
        </p>
        <p className="text-xs text-subtle">
          Try again in a moment, or email{' '}
          <span className="font-medium">{CONTACT_EMAIL}</span> for help.
        </p>
      </div>
    )
  }

  const visiblePlans = pickablePlans(plans)

  if (visiblePlans.length === 0) {
    // Defensive: every plan was filtered out (someone wiped paid
    // plans from the DB by mistake). Render the same "couldn't load"
    // card so the page doesn't surface an empty grid with no
    // explanation.
    return (
      <div className="mx-auto max-w-md rounded-xl border border-dashed border-stroke bg-white p-6 text-center">
        <p className="text-sm text-foreground mb-1">
          No paid plans configured.
        </p>
        <p className="text-xs text-subtle">
          Email <span className="font-medium">{CONTACT_EMAIL}</span> and we&apos;ll
          sort this out.
        </p>
      </div>
    )
  }

  const selectedEvents = EVENT_TIERS[tierIndex].events

  return (
    <div className="flex flex-col items-center justify-center">
      {/* Event-volume slider — sits above the cards. Dragging it
          changes `tierIndex`, which re-resolves each card's price
          from its matching variation row (with a rolling-number
          animation on the price). */}
      {/* Hidden for now — see `tierIndex` above.
      <div className="mb-10 w-full">
        <EventVolumeSlider index={tierIndex} onChange={setTierIndex} />
      </div>
      */}

      {/* Card layout. Stacks VERTICALLY on mobile (`flex-col`) so the
          two `w-full` cards each get the full column width instead of
          being squished side by side; switches to a side-by-side row
          at `md`. `items-stretch` keeps both cards the same height on
          desktop; the `flex-1` between feature list and CTA inside
          each card consumes the slack so CTAs line up across columns. */}
      <div className="flex flex-col md:flex-row items-center md:items-stretch gap-6">
        {visiblePlans.map(plan => (
          <PlanCard
            key={plan.id}
            plan={plan}
            priceCents={priceCentsForTier(plan, selectedEvents, plans)}
          />
        ))}
      </div>

      {/* Custom-solution callout. Sits below the grid as a
          deliberately small line of copy — not a third card —
          because the message is "the path through here is OK, but
          if you need something different we'll talk." Treating it
          as equal weight to the cards would muddy the default
          choice for the 95% of users who DON'T need custom.

          `/#contact` smooth-scrolls to the form (the section uses
          `id="contact"`). */}
      <div className="mt-8 md:mt-10 text-center text-sm text-muted-foreground">
        Need a custom solution?{' '}
        <Link
          href="/#contact"
          onClick={() =>
            trackEvent(EVENT.LANDING_TIER_CTA_CLICKED, {
              tier: 'custom',
              destination: 'contact',
              location: 'landing_pricing',
            })
          }
          className="text-secondary font-medium hover:underline cursor-pointer"
        >
          Contact us
        </Link>
      </div>
    </div>
  )
}

// ─── Plan card ─────────────────────────────────────────────────────────────

function PlanCard({
  plan,
  priceCents,
}: {
  plan: Plan
  /** Resolved price for the currently-selected event tier (cents). */
  priceCents: number
}) {
  // Pro is still flagged as the recommended path, but the cue is
  // now the "Popular" badge ALONE — no brand-coloured wash on the
  // outer wrapper any more. Both cards share the same chrome so
  // the choice reads as "two valid plans, here's our pick" rather
  // than "one is special, the other is consolation". The shared
  // grey is a touch darker than the previous `gray-50` so the
  // layered look (grey tray, white inner card) is still legible
  // without leaning on colour.
  const highlight = plan.id === 'pro'
  // Plans with intro pricing get a small tilted "First month €X"
  // badge anchored to the top-right corner — calls attention to
  // the discount without taking up real estate inside the white
  // card. The intro AMOUNT still flows from the existing
  // `introPriceMonthlyCents` column; the badge is purely visual.
  const hasIntro =
    plan.introPriceMonthlyCents != null && plan.introDurationMonths != null

  return (
    // Outer wrapper — the "tray" the white inner card sits on. The
    // small inner padding (`p-2.5 md:p-3`) creates a visible band
    // of grey around all four sides of the white card, which is
    // what makes the layered look read. Without it the white card
    // would consume the wrapper and the design would collapse to a
    // single-surface card again.
    //
    // `bg-gray-100` (was `gray-50`) is one notch darker — still
    // very pale, but enough contrast against the white inner card
    // that the layering is obvious even on bright monitors. Same
    // colour on both cards now.
    <div className="relative rounded-[32px] w-full md:w-[400px] 2xl:w-[430px] p-2.5 md:p-3 flex flex-col bg-muted">
      {/* Intro-pricing badge — tilted pill that pokes out of the
          top-right corner of the card. Anchored to the OUTER
          wrapper (not the white inner card) so it sits above the
          card's rounded corner cleanly. `-rotate-6` gives the
          playful slant; `z-10` keeps it above the white card's
          drop shadow so the badge doesn't get partially masked.
          Renders only when the plan has intro pricing — Starter and Pro today,
          potentially others later. */}
      {hasIntro && (
        <span
          aria-label={`First month ${formatPrice(plan.introPriceMonthlyCents!)}`}
          className="absolute -top-3 right-4 md:-top-4 md:right-6 z-10 inline-flex items-center rounded-xl border border-secondary/50 bg-secondary/[0.08] px-3 py-1.5 md:px-4 md:py-2 text-xs md:text-sm font-bold text-secondary -rotate-6 shadow-sm whitespace-nowrap"
        >
          First month {formatPrice(plan.introPriceMonthlyCents!)}
        </span>
      )}

      {/* WHITE inner card — main info + CTA all live here so the
          "primary surface" of the plan is visually concentrated.
          The arbitrary-value shadow gives it a softer, more
          diffuse drop than `shadow-md` (which is sharper and too
          near to the card's edges) — reads as a proper "lifted
          card" against the grey tray rather than a hard outline. */}
      <div className="bg-white rounded-[32px] border border-stroke shadow-[0_8px_24px_-8px_rgba(0,0,0,0.12)] p-3 md:p-6">
        {/* Plan name + badge */}
        <div className="flex items-center gap-2 mt-2">
          {/* "Plan" suffix appended in the view rather than baked
              into the DB `name` column. The bare name is still useful
              elsewhere (sidebar plan badge, upgrade-direction CTA
              labels like "Upgrade to Pro" — adding "Plan" to those
              would read awkwardly). Card headers are the only place
              where the longer "Pro Plan" / "Starter Plan" framing
              fits, so the suffix lives here. */}
          <h3 className="text-2xl md:text-3xl font-semibold text-foreground leading-none">
            {plan.name} Plan
          </h3>
          {highlight && (
            <span className="rounded-full bg-secondary/10 px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-secondary">
              Popular
            </span>
          )}
        </div>

        {/* Tagline. Moved ABOVE the price (was below the price in
            the table layout) — in the card-on-card design the
            tagline reads as a one-line subtitle for the plan name,
            so it sits with the name cluster. */}
        {plan.tagline && (
          <p className="text-sm text-subtle leading-relaxed mt-1 mb-4 md:mb-5">
            {plan.tagline}
          </p>
        )}

        {/* Price: the regular monthly price, big; the line under it says
            what you pay when (trial, first month, then this). */}
        <div className="mb-5 md:mb-6 flex items-end gap-1.5">
          {/* `$` + rolling digits share the big price type. The whole
              row is `items-end` so the `$`, the odometer digits, and
              the "/ month" all sit on one baseline as the digits
              roll. `priceCents` is the tier-resolved price from the
              slider — changing tiers animates the figures. */}
          <p className="text-3xl md:text-4xl font-bold text-foreground leading-none tabular-nums flex items-end">
            <span>€</span>
            <RollingNumber value={priceCents / 100} />
          </p>
          <p className="text-sm md:text-base text-subtle font-medium">
            / month
          </p>
        </div>
        {/* What you pay, in order: the trial, the first month,
            then the regular price. Visitors are new, so the trial always
            shows here. */}
        {planPriceLine(plan, true) && (
          <p className="-mt-3 mb-5 md:-mt-4 md:mb-6 text-sm text-subtle text-pretty">
            {planPriceLine(plan, true)}
          </p>
        )}

        {/* CTA lives INSIDE the white card — part of the "main info"
            surface, not in the grey area below. */}
        <PlanCta plan={plan} />
      </div>

      {/* Feature list — lives in the grey area below the white card.
          The eyebrow + bulleted list reads as "and here's what
          you're actually getting", subordinate to the white card's
          "what does it cost / how do I start". */}
      <div className="px-3 md:px-4 pt-4 md:pt-5 pb-1 md:pb-2 flex-1">
        {/* Eyebrow framed as an action ("Get started with") instead
            of a noun ("What's included") — reads as "here's what
            you can DO" rather than a feature checklist, which fits
            the trial-first framing better. */}
        <p className="text-[10px] md:text-[11px] uppercase tracking-wider text-subtle font-semibold mb-3 md:mb-4">
          Get started with
        </p>
        <ul className="space-y-2.5">
          <FeatureItem>
            <strong className="font-semibold">{plan.maxProjects}</strong>{' '}
            {plan.maxProjects === 1 ? 'project' : 'projects'}
          </FeatureItem>
          <FeatureItem>
            {plan.maxViewsPerProject == null ? (
              <>
                <strong className="font-semibold">Unlimited</strong> custom views
              </>
            ) : (
              <>
                <strong className="font-semibold">{plan.maxViewsPerProject}</strong>{' '}
                custom views per project
              </>
            )}
          </FeatureItem>
          <FeatureItem>
            <strong className="font-semibold">
              {plan.maxConnectionsPerType}
            </strong>{' '}
            connection{plan.maxConnectionsPerType === 1 ? '' : 's'} per
            integration
          </FeatureItem>
          <FeatureItem>{planIntegrations(plan)}</FeatureItem>
          {/* MCP + the API (custom webhooks), read from the plan's allowed
              connection types — a plan without them says so. */}
          <FeatureItem off={!planAllowsType(plan, 'mcp') && !planAllowsType(plan, 'webhook')}>
            {planMcpApi(plan)}
          </FeatureItem>
          {plan.support && <FeatureItem>{plan.support} support</FeatureItem>}
        </ul>
      </div>
    </div>
  )
}

function FeatureItem({ children, off = false }: { children: React.ReactNode; off?: boolean }) {
  // `CheckCircle weight="fill"` matches the design-inspiration's
  // filled-circle-with-check icon, but in the brand colour instead
  // of the inspiration's black. Larger than the previous bare
  // `Check` icon because it doubles as a visual bullet on the
  // grey surface — has to be readable against a softer background.
  // `off`: something the plan doesn't include ("No MCP or API") —
  // a muted minus, so it doesn't read as a perk.
  const Icon = off ? MinusCircle : CheckCircle
  return (
    <li className={`flex items-start gap-2.5 text-sm leading-snug ${off ? 'text-subtle' : 'text-foreground'}`}>
      <Icon
        size={18}
        weight="fill"
        className={`shrink-0 mt-0.5 ${off ? 'text-subtle/60' : 'text-secondary'}`}
      />
      <span>{children}</span>
    </li>
  )
}

// ─── Plan CTA ──────────────────────────────────────────────────────────────

/**
 * The plan's CTA to /signup: "Start 7-day free trial" with the card note
 * under it (the trial needs a card; nothing is charged before day 8).
 */
function PlanCta({ plan }: { plan: Plan }) {
  const trial = planHasTrial(plan)
  return (
    // Button + its one-line caption grouped as one action block. The
    // caption sits under the button so the promise is read before the
    // click without competing with the CTA.
    <div>
      <CtaButton
        href="/signup"
        onClick={() =>
          trackEvent(EVENT.LANDING_TIER_CTA_CLICKED, {
            tier: plan.id,
            destination: 'signup',
            location: 'landing_pricing',
          })
        }
        tone="brand"
        fullWidth
      >
        {trial ? `Start ${TRIAL_DAYS}-day free trial` : `Get ${plan.name}`}
      </CtaButton>
      <p className="text-[11px] md:text-xs text-subtle text-center text-pretty mt-2">
        {trial ? TRIAL_CARD_NOTE : 'Cancel any time.'}
      </p>
    </div>
  )
}
