'use client'

/** Which ads earn more than they cost. The full table is on the campaigns page. */

import Image from 'next/image'
import { MegaphoneSimple } from '@phosphor-icons/react'
import {
  ComparisonCard,
  type ComparisonItem,
} from '@/app/hub/(components)/widgets/(components)/ComparisonCard'
import { WidgetTileMenu } from '@/app/hub/(components)/widgets/(components)/WidgetTileMenu'
import { campaignHint } from '@/app/hub/(components)/widgets/campaigns/campaignHints'
import { useCampaignsData } from '@/app/hub/(components)/widgets/data/useCampaignsData'
import {
  AnalyticsNotice,
  useIssueNotice,
} from '@/app/hub/(components)/widgets/overview/AnalyticsNotice'
import { useAccount } from '@/hooks/useAccount'
import type { OverviewRange } from '@/lib/queries/overview'
import { PressableLink } from '@/components/ui/Pressable'

function usd(amount: number, currency: string | null) {
  return amount.toLocaleString('en-US', {
    style: 'currency',
    currency: currency ?? 'usd',
    maximumFractionDigits: 0,
  })
}

export function CampaignsComparison({ range }: { range: OverviewRange }) {
  const { projectId, dateFrom, dateTo } = range
  const query = useCampaignsData(projectId, dateFrom, dateTo)
  const { dataAccess } = useAccount()
  const { data } = query
  const refresh = () => void query.refetch()

  const hint = data && campaignHint(data)
  const issue = useIssueNotice(hint?.kind === 'issue' ? hint.issue : null, refresh)
  const spendCurrency = data?.spendCurrency ?? null
  const revenueCurrency = data?.revenueCurrency ?? spendCurrency
  // Dividing euros by dollars would be nonsense.
  const comparable = !spendCurrency || spendCurrency === revenueCurrency

  const items = (data?.campaigns ?? [])
    .map((c): ComparisonItem => {
      const back = comparable && c.spend && c.revenue !== null ? c.revenue / c.spend : null
      return {
        id: c.key,
        label: c.name,
        value: c.revenue ?? 0,
        detail: c.spend === null ? undefined : `${usd(c.spend, spendCurrency)} spent`,
        badge:
          back === null
            ? undefined
            : {
                text: `${back.toFixed(1)}x`,
                tone: back >= 1 ? 'good' : 'bad',
                title: `Earned ${back.toFixed(2)} for every 1 spent`,
              },
      }
    })
    .sort((a, b) => b.value - a.value)

  const { spend, revenue } = data?.totals ?? { spend: null, revenue: null }

  return (
    <ComparisonCard
      items={items}
      total={revenue ?? 0}
      currency={revenueCurrency ?? 'usd'}
      loading={query.isPending}
      notice={
        query.isError ? (
          <p className="text-sm text-muted-foreground">
            {dataAccess.active ? 'Couldn’t load campaigns.' : 'Data paused. New campaigns will load once you subscribe.'}
          </p>
        ) : items.length > 0 ? null : issue ? (
          <AnalyticsNotice variant="plain" className="py-4" content={issue} />
        ) : (
          data && (
            <AnalyticsNotice
              variant="plain"
              className="py-4"
              content={{
                tone: 'setup',
                icon: MegaphoneSimple,
                title: 'No ads in this period',
                detail: 'When you run ads, you’ll see what each one cost and brought in.',
                action: null,
              }}
            />
          )
        )
      }
      header={
        <h2 className="flex items-center gap-2 text-sm font-medium text-foreground">
          <Image src="/logos/google.svg" alt="" width={16} height={16} className="shrink-0" />
          <PressableLink
            press="none"
            href={`/hub/project/${projectId}/campaigns`}
            className="truncate rounded-sm underline-offset-4 hover:underline"
          >
            Ad campaigns
          </PressableLink>
        </h2>
      }
      aside={
        spend !== null &&
        revenue !== null && (
          <>
            {usd(spend, spendCurrency)} spent, {usd(revenue, revenueCurrency)} earned
          </>
        )
      }
      actions={
        <WidgetTileMenu
          connectionType="campaigns"
          viewId="campaigns-comparison"
          onRefresh={refresh}
          refreshing={query.isFetching}
        />
      }
    />
  )
}
