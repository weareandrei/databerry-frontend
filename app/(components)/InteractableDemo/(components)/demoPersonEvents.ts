import type { PersonEvent } from '@/lib/api'
import type { DemoPerson } from './demoPeopleData'

// ── Synthetic activity ──────────────────────────────────────────────
//
// Each person gets a fixed, believable history shaped like what the real
// sheet receives: PostHog page views (with page leaves, so stays have a
// length) and custom events, plus Stripe "Became a customer" / "Payment"
// / "Failed payment". It ends at the person's "last seen", so the table
// and the sheet agree.
const MIN = 60_000
const DAY = 24 * 60

/** FNV-1a — stable per-id hash so each person's history is fixed. */
function hashSeed(id: string): number {
  let h = 2166136261
  for (let i = 0; i < id.length; i++) {
    h ^= id.charCodeAt(i)
    h = Math.imul(h, 16777619)
  }
  return h >>> 0
}

type Raw = Omit<PersonEvent, 'id' | 'sourceEventId' | 'connectionId' | 'occurredAt'> & {
  /** Minutes before the person's last-seen time. */
  ago: number
}

/** A visit starting `ago` minutes back: pages read in order, minutes on each. */
function visit(ago: number, pages: [string, number][]): Raw[] {
  const out: Raw[] = []
  let t = ago
  for (const [path, stay] of pages) {
    out.push({
      ago: t,
      source: 'posthog',
      eventKey: '$pageview',
      eventLabel: 'Page view',
      properties: { path },
    })
    t -= stay
    out.push({
      ago: t,
      source: 'posthog',
      eventKey: '$pageleave',
      eventLabel: 'Page leave',
      properties: { path },
    })
  }
  return out
}

const custom = (
  ago: number,
  eventKey: string,
  eventLabel: string,
  properties: Record<string, unknown> = {},
): Raw => ({
  ago,
  source: 'posthog',
  eventKey,
  eventLabel,
  properties,
})

const stripe = (
  ago: number,
  eventKey: string,
  eventLabel: string,
  properties: Record<string, unknown> = {},
): Raw => ({
  ago,
  source: 'stripe',
  eventKey,
  eventLabel,
  properties,
})

export function buildPersonEvents(person: DemoPerson): PersonEvent[] {
  const seed = hashSeed(person.id)
  // About 2 in 3 people paid; some of those had a card declined first.
  const paid = seed % 3 !== 0
  const declined = paid && seed % 2 === 0
  const amount = 2900 + (seed % 3) * 2000 // $29 / $49 / $69
  const method = ['Google', 'GitHub', 'email'][seed % 3]

  const raw: Raw[] = [
    // First visit, from a blog post.
    ...visit(6 * DAY + 40, [
      ['/blog/launch', 4],
      ['/', 2],
    ]),
    // Came back and signed up.
    ...visit(5 * DAY + 90, [
      ['/', 1],
      ['/pricing', 3],
      ['/signup', 2],
    ]),
    custom(5 * DAY + 85, 'signed_up', 'Signed up', { method }),
    ...visit(5 * DAY + 84, [['/onboarding', 5]]),
    custom(5 * DAY + 80, 'onboarding_completed', 'Onboarding completed'),
  ]
  if (paid) {
    raw.push(
      ...visit(2 * DAY + 70, [
        ['/dashboard', 8],
        ['/pricing', 2],
      ]),
      custom(2 * DAY + 60, 'checkout_started', 'Checkout started'),
    )
    if (declined) {
      raw.push(
        stripe(2 * DAY + 58, 'charge_failed', 'Failed payment', {
          amount,
          currency: 'usd',
          status: 'failed',
        }),
      )
    }
    raw.push(
      stripe(2 * DAY + 55, 'customer_created', 'Became a customer'),
      stripe(2 * DAY + 55, 'charge_succeeded', 'Payment', {
        amount,
        currency: 'usd',
        status: 'succeeded',
      }),
    )
  }
  // Latest visit, ending at "last seen".
  raw.push(
    ...visit(15, [
      ['/dashboard', 6],
      ['/reports', 9],
    ]),
  )
  raw.push(custom(3, 'report_exported', 'Report exported'))

  const end = Date.parse(person.lastSeen)
  return raw.map((r, i) => {
    const { ago, ...rest } = r
    return {
      ...rest,
      id: `${person.id}-evt-${i}`,
      sourceEventId: `${person.id}-${i}`,
      connectionId: null,
      occurredAt: new Date(end - ago * MIN).toISOString(),
    }
  })
}
