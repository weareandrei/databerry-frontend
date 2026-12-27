import type { ActivityCategory, ActivityEvent, PersonRow } from '@/lib/api'

/** Drawn categories, in legend order (`leave` only measures visits). */
export const DRAWN_CATEGORIES = [
  'visit',
  'signup',
  'customer',
  'payment',
  'payment_failed',
  'event',
] as const satisfies readonly ActivityCategory[]

export type DrawnCategory = (typeof DRAWN_CATEGORIES)[number]

export const CATEGORY_STYLE: Record<
  DrawnCategory,
  { label: string; dot: string; text: string }
> = {
  visit: { label: 'Visits', dot: 'bg-sky-500', text: 'text-sky-700' },
  signup: { label: 'Sign-ups', dot: 'bg-violet-500', text: 'text-violet-700' },
  // Not the brand colour: it sits too close to the red of a failed payment.
  customer: { label: 'New customers', dot: 'bg-amber-500', text: 'text-amber-700' },
  payment: { label: 'Payments', dot: 'bg-emerald-500', text: 'text-emerald-700' },
  payment_failed: { label: 'Failed payments', dot: 'bg-red-500', text: 'text-red-700' },
  event: { label: 'Other events', dot: 'bg-zinc-400', text: 'text-zinc-600' },
}

export const isDrawn = (c: ActivityCategory): c is DrawnCategory => c !== 'leave'

export function formatAmount(event: ActivityEvent): string | null {
  if (event.amount == null) return null
  const currency = (event.currency ?? 'usd').toUpperCase()
  try {
    return new Intl.NumberFormat(undefined, { style: 'currency', currency }).format(
      event.amount / 100,
    )
  } catch {
    return `${(event.amount / 100).toFixed(2)} ${currency}`
  }
}

export function personLabel(person: PersonRow | undefined): string {
  return person?.displayName || person?.primaryEmail || 'Anonymous visitor'
}

const timeFmt = new Intl.DateTimeFormat(undefined, { hour: '2-digit', minute: '2-digit' })
const timeSecFmt = new Intl.DateTimeFormat(undefined, {
  hour: '2-digit',
  minute: '2-digit',
  second: '2-digit',
})

export const formatTime = (t: number, seconds = false) =>
  (seconds ? timeSecFmt : timeFmt).format(t)

export function formatSpan(from: number, to: number): string {
  return to - from < 60_000 ? formatTime(from) : `${formatTime(from)}–${formatTime(to)}`
}
