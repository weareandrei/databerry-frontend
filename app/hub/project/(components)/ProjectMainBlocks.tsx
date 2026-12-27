'use client'

/**
 * The ready-made blocks under the graph. Each one answers a question every
 * business has, and only needs its tool connected to fill in.
 */

import { useState } from 'react'
import { DropdownMenuItem } from '@/components/ui/dropdown-menu'
import { Target } from '@phosphor-icons/react'
import { PageSheet } from '@/app/hub/(components)/layout/PageBody'
import { ProjectConversionsDialog } from '@/app/hub/(components)/widgets/(components)/ProjectConversionsDialog'
import { SkeletonBlock } from '@/app/hub/(components)/widgets/(components)/WidgetSkeleton'
import { BlockMenu } from '@/app/hub/(components)/widgets/overview/BlockMenu'
import { AnalyticsNotice } from '@/app/hub/(components)/widgets/overview/AnalyticsNotice'
import { ConnectSource } from '@/app/hub/(components)/widgets/overview/ConnectSource'
import { CustomerJourney } from '@/app/hub/(components)/widgets/overview/CustomerJourney'
import { SubscriptionsSummary } from '@/app/hub/(components)/widgets/overview/SubscriptionsSummary'
import { toolOf } from '@/constants/tools'
import { useHubPanel } from '@/hooks/useHubPanel'
import { useProjectConnections } from '@/hooks/useProjectConnections'
import {
  useOverviewJourney,
  useOverviewSubscriptions,
  type OverviewRange,
} from '@/lib/queries/overview'
import type { ConnectionType } from '@/types/connection'
import { CampaignsComparison } from './CampaignsComparison'
import { SearchesComparison } from './SearchesComparison'

const STRIPE = { type: 'stripe_manual', name: 'Stripe' }

function Connect({
  projectId,
  type,
  gives,
}: {
  projectId: string
  type: ConnectionType
  gives: string
}) {
  const panel = useHubPanel()
  return (
    <ConnectSource
      type={type}
      name={toolOf(type)?.name ?? type}
      gives={gives}
      onConnect={() => panel.open({ kind: 'connections', projectId, connect: type })}
    />
  )
}

function Failed({ what, onRetry, busy }: { what: string; onRetry: () => void; busy: boolean }) {
  return (
    <AnalyticsNotice
      variant="plain"
      content={{
        tone: 'problem',
        title: `Couldn’t load ${what}`,
        detail: 'Try again in a moment.',
        action: { label: 'Retry', busy, run: onRetry },
      }}
    />
  )
}

export function ProjectMainBlocks({ range }: { range: OverviewRange }) {
  const { projectId } = range
  const { find, loading } = useProjectConnections(projectId)
  const hasGoogle = !!find('google_analytics')

  return (
    <>
      <PageSheet className="@container">
        <div className="grid grid-cols-1 gap-10 @4xl:grid-cols-2">
          <div className="min-w-0">
            <JourneyBlock range={range} />
          </div>
          <div className="min-w-0 @4xl:border-l @4xl:border-stroke @4xl:pl-10">
            <SubscriptionsBlock range={range} />
          </div>
        </div>
      </PageSheet>

      <PageSheet className="@container">
        <div className="grid grid-cols-1 gap-4 @4xl:grid-cols-2 @4xl:gap-6">
          <div className="h-[340px] min-w-0">
            {loading ? (
              <SkeletonBlock className="size-full rounded-[20px]" />
            ) : hasGoogle ? (
              <CampaignsComparison range={range} />
            ) : (
              <Connect
                projectId={projectId}
                type="google_analytics"
                gives="which ads earn more than they cost"
              />
            )}
          </div>
          <div className="h-[340px] min-w-0">
            {loading ? (
              <SkeletonBlock className="size-full rounded-[20px]" />
            ) : hasGoogle ? (
              <SearchesComparison range={range} />
            ) : (
              <Connect
                projectId={projectId}
                type="google_analytics"
                gives="what people search before they find you"
              />
            )}
          </div>
        </div>
      </PageSheet>
    </>
  )
}

function JourneyBlock({ range }: { range: OverviewRange }) {
  const { projectId } = range
  const { data, isPending, isError, isFetching, refetch } = useOverviewJourney(range)
  const { find } = useProjectConnections(projectId)
  const [pickingEvent, setPickingEvent] = useState(false)

  if (isPending) return <SkeletonBlock className="h-[320px] w-full rounded-[20px]" />
  if (isError || !data)
    return <Failed what="this" busy={isFetching} onRetry={() => void refetch()} />

  const { visitors, signups, customers, missing } = data
  if (missing.includes('signup_event') && !find('posthog'))
    return <Connect projectId={projectId} type="posthog" gives="how many visitors sign up and pay" />
  if (missing.includes('traffic'))
    return (
      <Connect
        projectId={projectId}
        type="google_analytics"
        gives="how many visitors become customers"
      />
    )
  // Just picked: the journey is being read with it.
  if (missing.includes('signup_event') && isFetching)
    return <SkeletonBlock className="h-[320px] w-full rounded-[20px]" />
  if (missing.includes('signup_event'))
    return (
      <>
        <AnalyticsNotice
          variant="plain"
          className="h-full min-h-[260px] rounded-[20px] bg-surface"
          content={{
            tone: 'setup',
            title: 'Which event is a sign-up?',
            detail: 'Pick it once to see how many visitors sign up and pay.',
            action: { label: 'Pick event', busy: false, run: () => setPickingEvent(true) },
          }}
        />
        {pickingEvent && (
          <ProjectConversionsDialog
            projectId={projectId}
            open
            onOpenChange={setPickingEvent}
          />
        )}
      </>
    )
  if (missing.includes('stripe'))
    return (
      <Connect
        projectId={projectId}
        type="stripe_manual"
        gives="how many visitors become customers"
      />
    )
  if (visitors === null || signups === null || customers === null)
    return <Failed what="this" busy={isFetching} onRetry={() => void refetch()} />

  return (
    <>
      <CustomerJourney
        journey={{ visitors, signups, customers }}
        sources={[{ type: 'posthog', name: 'PostHog' }, STRIPE]}
        menu={
          <BlockMenu label="Journey options" onRefresh={() => void refetch()}>
            <DropdownMenuItem onClick={() => setPickingEvent(true)} className="gap-2 text-sm">
              <Target size={13} weight="bold" />
              Change sign-up event
            </DropdownMenuItem>
          </BlockMenu>
        }
      />
      {pickingEvent && (
        <ProjectConversionsDialog projectId={projectId} open onOpenChange={setPickingEvent} />
      )}
    </>
  )
}

function SubscriptionsBlock({ range }: { range: OverviewRange }) {
  const { data, isPending, isError, isFetching, refetch } = useOverviewSubscriptions(range)

  if (isPending) return <SkeletonBlock className="h-[320px] w-full rounded-[20px]" />
  if (isError || !data)
    return <Failed what="subscriptions" busy={isFetching} onRetry={() => void refetch()} />
  if (!data.connected)
    return (
      <Connect
        projectId={range.projectId}
        type="stripe_manual"
        gives="what comes in every month and who pays the most"
      />
    )

  return (
    <SubscriptionsSummary
      sources={[STRIPE]}
      menu={<BlockMenu label="Subscriptions options" onRefresh={() => void refetch()} />}
      data={{
        ...data,
        currency: data.currency ?? 'usd',
        topCustomers: data.topCustomers.slice(0, 4),
      }}
    />
  )
}
