/** Sample pages, Google searches and ad campaigns, scaled to the picked dates. */
import type { OverviewCampaignsResponse, TopSearchesResponse } from '@/lib/api'
import type { DemoGlobalDate } from './demoContextTypes'

const DAY_MS = 86_400_000

/** The numbers below are for 7 days. */
function scaleFor({ from, to }: DemoGlobalDate): number {
  return (Math.round((Date.parse(to) - Date.parse(from)) / DAY_MS) + 1) / 7
}

const WEEK_SEARCHES: [query: string, impressions: number, clicks: number, position: number][] = [
  ['acme', 1840, 412, 1.1],
  ['project tracking software', 1260, 38, 8.4],
  ['acme pricing', 720, 164, 1.3],
  ['best tool for small teams', 540, 12, 11.2],
  ['acme vs notion', 310, 47, 3.6],
]

export function demoSearches(date: DemoGlobalDate): TopSearchesResponse {
  const k = scaleFor(date)
  const rows = WEEK_SEARCHES.map(([query, impressions, clicks, position]) => {
    const shown = Math.round(impressions * k)
    const clicked = Math.round(clicks * k)
    return { query, impressions: shown, clicks: clicked, ctr: clicked / shown, position }
  })
  const sum = (pick: (r: (typeof rows)[number]) => number) => rows.reduce((n, r) => n + pick(r), 0)
  return {
    status: 'ok',
    connectionId: null,
    siteUrl: null,
    websiteHost: null,
    rows,
    queryCount: rows.length,
    totals: {
      impressions: sum(r => r.impressions),
      clicks: sum(r => r.clicks),
      position: null,
      incompleteFrom: null,
    },
    hidden: null,
  }
}

const WEEK_CAMPAIGNS: [
  name: string,
  spend: number,
  clicks: number,
  visitors: number,
  customers: number,
  revenue: number,
][] = [
  ['Brand search', 420, 610, 584, 21, 2940],
  ['Project tracking, US', 860, 720, 671, 14, 1610],
  ['Retargeting, pricing page', 240, 310, 288, 9, 980],
  ['Competitor names', 510, 290, 263, 3, 290],
]

export function demoCampaigns(date: DemoGlobalDate): OverviewCampaignsResponse {
  const k = scaleFor(date)
  const campaigns = WEEK_CAMPAIGNS.map(([name, spend, clicks, visitors, customers, revenue]) => ({
    key: name,
    name,
    spend: Math.round(spend * k),
    clicks: Math.round(clicks * k),
    visitors: Math.round(visitors * k),
    customers: Math.round(customers * k),
    revenue: Math.round(revenue * k),
  }))
  const spend = campaigns.reduce((n, c) => n + c.spend, 0)
  const revenue = campaigns.reduce((n, c) => n + c.revenue, 0)
  const ok = { connectionId: null, status: 'ok' as const }
  return {
    campaigns,
    totals: { spend, revenue, adRevenue: revenue },
    noCampaign: null,
    unlinked: null,
    spendCurrency: 'USD',
    revenueCurrency: 'USD',
    sources: { spend: ok, visitors: { ...ok, provider: 'posthog' }, revenue: ok },
  }
}

const PAGE_WEIGHTS: [path: string, weight: number][] = [
  ['/', 34],
  ['/pricing', 21],
  ['/blog/small-team-tracking', 14],
  ['/features', 11],
  ['/docs', 8],
  ['/login', 7],
  ['/changelog', 3],
  ['/about', 2],
]

/** Page views per page, adding up to the period's real total. */
export function demoPages(pageviews: number): { path: string; pageviews: number }[] {
  return PAGE_WEIGHTS.map(([path, weight]) => ({
    path,
    pageviews: Math.round((pageviews * weight) / 100),
  }))
}
