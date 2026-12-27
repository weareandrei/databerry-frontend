/**
 * What each number at the top of Home and Overview means, in plain words.
 * Shown behind an "i" beside its label.
 */

export const HEADLINE_HINTS = {
  revenue: 'Money from payments that went through in Stripe in these days, before fees and refunds.',
  visitors: 'Different people who came to your site. Someone who came on several days counts once.',
  customers: 'Different people who paid at least once in these days.',
  recurring:
    'What your active subscriptions bring in each month, as of today. Compared with what they brought in when these days began.',
  revenuePerVisitor: 'Revenue divided by visitors: what one visitor was worth on average.',
} as const

const KEY_TILE_HINTS: Record<string, string> = {
  pageviews:
    'Pages opened on your site. One person opening 3 pages counts 3, so this is usually higher than Visitors.',
  'top-source':
    'Where most of your visitors came from, and how many came from it. Use the arrow to see the next ones.',
  session: 'How long a visit lasted, on average.',
  'top-customer': 'Who paid you the most in these days. Use the arrow to see the next ones.',
  'best-day': 'The days you made the most money in these dates.',
  mrr: HEADLINE_HINTS.recurring,
  conversion:
    'Out of every 100 visits, how many ended in your sign-up event. Pick that event under Conversions in the graph’s ⋮ menu.',
  subscribers: 'People with an active subscription today.',
  cancelled: 'Subscriptions cancelled in these days.',
  'best-ad':
    'The campaign that brought back the most revenue for each $1 spent on it. “3x back” means $3 of revenue for every $1.',
  'ad-spend': 'What your Google Ads cost in these days, as Google Analytics reports it.',
  'next-call': 'Your next meetings booked through Calendly.',
  errors:
    'Different problems Sentry caught in the last 7, 30 or 90 days, whichever is closest to these dates. Shows 25+ past 25.',
}

/** The explanation for a tile; events picked from PostHog get one made from their name. */
function keyTileHint({ id, label }: { id: string; label: string }): string | undefined {
  if (id.startsWith('event:')) return `How many times “${label}” happened in these days, as PostHog counted it.`
  return KEY_TILE_HINTS[id]
}

/** Every tile with its explanation. */
export function withHints<G extends { tiles: { id: string; label: string; hint?: string }[] }>(
  groups: G[],
): G[] {
  return groups.map(g => ({ ...g, tiles: g.tiles.map(t => ({ ...t, hint: t.hint ?? keyTileHint(t) })) }))
}
