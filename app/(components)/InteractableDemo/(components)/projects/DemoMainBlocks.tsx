'use client'

/**
 * The ready-made blocks under the graph. Each one answers a question
 * every business has, and only needs its tool connected to fill in.
 */

import { useMemo } from 'react'
import Image from 'next/image'
import {
  ComparisonCard,
  type ComparisonItem,
} from '@/app/hub/(components)/widgets/(components)/ComparisonCard'
import { ConnectSource } from '@/app/hub/(components)/widgets/overview/ConnectSource'
import { CustomerJourney } from '@/app/hub/(components)/widgets/overview/CustomerJourney'
import { SubscriptionsSummary } from '@/app/hub/(components)/widgets/overview/SubscriptionsSummary'
import { useDemoContext } from '../context/DemoContext'
import { demoCampaigns } from '../context/demoMarketing'
import { demoJourney, demoMrr, demoSubscriptions } from '../context/demoOverviewChart'
import { MOCK_STRIPE_TOP_CUSTOMERS } from '../demoMocks'
import { demoTool } from '../panel/demoTools'
import { PageSheet } from '@/app/hub/(components)/layout/PageBody'
import { DemoSearchesComparison } from './DemoComparisons'
import { comparisonRange } from '@/utils/dateHelpers'

const STRIPE = { type: 'stripe_manual', name: 'Stripe' }
const POSTHOG = { type: 'posthog', name: 'PostHog' }

export function useConnected(projectId: string) {
  const { connections } = useDemoContext()
  return useMemo(
    () =>
      new Set(
        connections
          .filter(c => c.projectId === projectId || c.projectId === null)
          .map(c => c.type),
      ),
    [connections, projectId],
  )
}

export function DemoMainBlocks({ projectId }: { projectId: string }) {
  const { globalDate, timeSeries, openPanel } = useDemoContext()
  const connected = useConnected(projectId)

  const connect = (type: string, gives: string) => (
    <ConnectSource
      type={type}
      name={demoTool(type)!.name}
      gives={gives}
      onConnect={() => openPanel({ kind: 'connections', connect: type })}
    />
  )

  const journey = demoJourney(projectId, globalDate, timeSeries)
  const subscriptions = demoSubscriptions(projectId, globalDate, timeSeries)
  // The sample customers are Acme's size; the side project's pay less.
  const customerScale = projectId === 'proj-acme' ? 1 : 0.2

  return (
    <>
      <PageSheet className="@container">
        <div className="grid grid-cols-1 gap-10 @4xl:grid-cols-2">
          <div className="min-w-0">
            {!connected.has('posthog')
              ? connect('posthog', 'how many visitors sign up and pay')
              : !connected.has('stripe_manual')
                ? connect('stripe_manual', 'how many visitors become customers')
                : journey && <CustomerJourney journey={journey} sources={[POSTHOG, STRIPE]} />}
          </div>
          <div className="min-w-0 @4xl:border-l @4xl:border-stroke @4xl:pl-10">
            {!connected.has('stripe_manual')
              ? connect('stripe_manual', 'what comes in every month and who pays the most')
              : subscriptions && (
                  <SubscriptionsSummary
                    sources={[STRIPE]}
                    data={{
                      ...subscriptions,
                      previousMrr: demoMrr(
                        projectId,
                        comparisonRange(globalDate, globalDate.period),
                        timeSeries,
                      ),
                      topCustomers: MOCK_STRIPE_TOP_CUSTOMERS.slice(0, 4).map(c => ({
                        id: c.customerId,
                        name: c.name ?? c.email ?? 'Unknown',
                        paid: (c.amountCents / 100) * customerScale,
                      })),
                    }}
                  />
                )}
          </div>
        </div>
      </PageSheet>

      <PageSheet className="@container">
        <div className="grid grid-cols-1 gap-4 @4xl:grid-cols-2 @4xl:gap-6">
          <div className="h-[340px] min-w-0">
            {connected.has('google_analytics') ? (
              <DemoCampaignsComparison />
            ) : (
              connect('google_analytics', 'which ads earn more than they cost')
            )}
          </div>
          <div className="h-[340px] min-w-0">
            {connected.has('google_analytics') ? (
              <DemoSearchesComparison />
            ) : (
              connect('google_analytics', 'what people search before they find you')
            )}
          </div>
        </div>
      </PageSheet>
    </>
  )
}

const usd = (n: number) => `$${Math.round(n).toLocaleString('en-US')}`

function DemoCampaignsComparison() {
  const { globalDate } = useDemoContext()
  const { campaigns, totals } = useMemo(() => demoCampaigns(globalDate), [globalDate])

  const items = campaigns
    .map((c): ComparisonItem => {
      const spend = c.spend ?? 0
      const revenue = c.revenue ?? 0
      const back = spend > 0 ? revenue / spend : 0
      return {
        id: c.key,
        label: c.name,
        value: revenue,
        detail: `${usd(spend)} spent`,
        badge: {
          text: `${back.toFixed(1)}x`,
          tone: back >= 1 ? 'good' : 'bad',
          title: `Earned $${back.toFixed(2)} for every $1 spent`,
        },
      }
    })
    .sort((a, b) => b.value - a.value)

  return (
    <ComparisonCard
      items={items}
      total={totals.revenue ?? 0}
      currency="usd"
      header={
        <h2 className="flex items-center gap-2 text-sm font-medium text-foreground">
          <Image src="/logos/google.svg" alt="" width={16} height={16} className="shrink-0" />
          <span className="truncate">Ad campaigns</span>
        </h2>
      }
      aside={
        <>
          {usd(totals.spend ?? 0)} spent, {usd(totals.revenue ?? 0)} earned
        </>
      }
    />
  )
}
