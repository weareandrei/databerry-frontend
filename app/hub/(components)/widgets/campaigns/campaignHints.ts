import type { OverviewCampaignsResponse } from '@/lib/api'
import type { OverviewProviderIssueInfo } from '../overview/OverviewProviderIssue'

/** The tag that makes Google Ads say which campaign each click came from. */
export const GOOGLE_ADS_URL_SUFFIX =
  'utm_source=google&utm_medium=cpc&utm_campaign={campaignid}&utm_term={keyword}'

/** Backend key of the "ad click, campaign unknown" row. */
const UNTAGGED_ADS_KEY = 'google-ads-untagged'

export type CampaignHint =
  /** A connected tool is failing — carries its own fix (reconnect, retry…). */
  | { kind: 'issue'; issue: OverviewProviderIssueInfo }
  | { kind: 'connect' | 'text'; text: string }
  | { kind: 'suffix'; text: string }

function issueOf(
  source: { status: string; connectionId: string | null },
  provider: 'google_analytics' | 'posthog' | null,
): CampaignHint | null {
  const { status, connectionId } = source
  if (status !== 'needs_reauth' && status !== 'needs_setup' && status !== 'error') return null
  return { kind: 'issue', issue: { status, provider, connectionId } }
}

/**
 * The single most useful thing to say about what's missing from the table,
 * or null when it's complete. One at a time: broken tools first, then tools
 * that aren't connected, then setup inside Google.
 */
export function campaignHint(data: OverviewCampaignsResponse): CampaignHint | null {
  const { spend, visitors, revenue } = data.sources

  const visitorsIssue = issueOf(visitors, visitors.provider)
  if (visitorsIssue) return visitorsIssue
  if (spend.status === 'error') {
    return { kind: 'text', text: 'Google Analytics couldn’t return ad spend for this period.' }
  }
  const spendIssue = issueOf(spend, 'google_analytics')
  if (spendIssue) return spendIssue
  if (revenue.status === 'unmatched') {
    return {
      kind: 'text',
      text: 'We couldn’t match any customer to a visit. Call posthog.identify(email) when people sign up or pay.',
    }
  }
  if (revenue.status !== 'ok' && revenue.status !== 'not_connected') {
    return { kind: 'text', text: 'Couldn’t load payments. Try refreshing.' }
  }

  if (spend.status === 'not_connected') {
    return { kind: 'connect', text: 'Connect Google Analytics to see what each campaign cost.' }
  }
  if (revenue.status === 'not_connected') {
    return { kind: 'connect', text: 'Connect Stripe to see what each campaign brought in.' }
  }
  if (data.totals.revenue === null) {
    return { kind: 'connect', text: 'Connect PostHog to see which campaign each customer came from.' }
  }

  if (spend.status === 'restricted') {
    return {
      kind: 'text',
      text: 'Your Google account can’t see ad costs. Ask your Google Analytics admin for cost access.',
    }
  }
  if (spend.status === 'no_ads_link' || data.campaigns.every(c => c.spend === null)) {
    return {
      kind: 'text',
      text: 'Using Google Ads? To see costs, link it in Google Analytics: Admin → Google Ads links.',
    }
  }
  if (data.campaigns.some(c => c.key === UNTAGGED_ADS_KEY)) {
    return {
      kind: 'suffix',
      text: 'Some ad clicks don’t say which campaign. Add our tag as the “Final URL suffix” in Google Ads.',
    }
  }
  return null
}
