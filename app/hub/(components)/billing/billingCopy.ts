/**
 * Words for data access and the subscription, shared by the hub's paused
 * notice, the paused widget states and Settings → Subscription, so they
 * never disagree.
 */

import type { DataAccess, DataPausedReason } from '@/lib/api'

/** "Jan 4" — with the year only when it isn't this year ("Jan 4, 2025"). */
export function formatShortDate(iso: string | null | undefined): string | null {
  if (!iso) return null
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return null
  const sameYear = d.getFullYear() === new Date().getFullYear()
  return d.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    ...(sameYear ? {} : { year: 'numeric' }),
  })
}

/** "$9/month", "$90/year", or "$9" with no interval. */
export function formatPlanPrice(
  cents: number | null,
  currency: string | null,
  interval: 'month' | 'year' | null,
): string | null {
  if (cents == null) return null
  const amount = cents / 100
  let price: string
  try {
    price = new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: (currency ?? 'usd').toUpperCase(),
      minimumFractionDigits: Number.isInteger(amount) ? 0 : 2,
    }).format(amount)
  } catch {
    price = `$${Number.isInteger(amount) ? amount : amount.toFixed(2)}`
  }
  return interval ? `${price}/${interval}` : price
}

export interface PausedCopy {
  title: string
  body: string
  /** Opens the plan picker either way; only the words change. */
  cta: string
}

/** What the paused notice (and Settings with no subscription) says. */
export function pausedCopy(
  reason: DataPausedReason | null,
  since: string | null,
  trialEligible: boolean,
): PausedCopy {
  const date = formatShortDate(since)
  switch (reason) {
    case 'trial_ended':
      return {
        title: 'Your data stopped updating',
        body: `Your free trial ended${date ? ` on ${date}` : ''}. Subscribe to turn it back on.`,
        cta: 'See plans',
      }
    case 'subscription_ended':
      return {
        title: 'Your data stopped updating',
        body: `Your subscription ended${date ? ` on ${date}` : ''}. Subscribe to turn it back on.`,
        cta: 'See plans',
      }
    default:
      return trialEligible
        ? {
            title: 'Your data isn’t updating yet',
            body: 'Start your 7-day free trial to pull in Stripe, PostHog and the rest. You won’t be charged until the trial ends, and you can cancel any time.',
            cta: 'Start free trial',
          }
        : {
            title: 'Your data isn’t updating yet',
            body: 'Subscribe to pull in Stripe, PostHog and the rest.',
            cta: 'See plans',
          }
  }
}

/** The few words a paused widget shows after "Paused". */
export function pausedShort(reason: DataPausedReason | null): string {
  switch (reason) {
    case 'trial_ended':
      return 'trial ended'
    case 'subscription_ended':
      return 'subscription ended'
    default:
      return 'no subscription'
  }
}

/** One line for a paused widget's tooltip or caption. */
export function pausedLine(access: DataAccess): string {
  switch (access.pausedReason) {
    case 'trial_ended':
      return 'Your free trial ended, so new data isn’t loading.'
    case 'subscription_ended':
      return 'Your subscription ended, so new data isn’t loading.'
    default:
      return 'Start your free trial to load new data.'
  }
}
