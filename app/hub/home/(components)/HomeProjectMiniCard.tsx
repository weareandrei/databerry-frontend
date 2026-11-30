'use client'

import { useRouter } from 'next/navigation'
import { useState } from 'react'
import { ArrowsClockwise, DotsThreeVertical, PlugsConnected } from '@phosphor-icons/react'
import { useSelector } from 'react-redux'
import { ProjectIcon } from '@/app/hub/(components)/icons/ProjectIcon'
import { WidgetHeader } from '@/app/hub/(components)/widgets/(components)/WidgetHeader'
import { useOverviewChartData } from '@/app/hub/(components)/widgets/data/useOverviewChartData'
import { projectDisplayLabel } from '@/app/hub/project/(components)/projectViewUtils'
import { MiniMixedChart } from '@/components/charts/MiniMixedChart'
import { TrafficConnectionPicker } from '@/app/hub/(components)/modals/(components)/TrafficConnectionPicker'
import {
  overviewProviderIssue,
  providerIssueCopy,
  useProviderIssueAction,
} from '@/app/hub/(components)/widgets/overview/OverviewProviderIssue'
import { useDashboard } from '@/contexts/DashboardContext'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { useProjectLastSynced } from '@/hooks/useProjectLastSynced'
import { formatRelativeAgo } from '@/lib/formatRelative'
import type { RootState } from '@/store'
import type { Project } from '@/types/project'
import { cn } from '@/lib/utils'

function formatVisitors(value: number): string {
  return value.toLocaleString()
}

function formatRevenue(value: number | null | undefined): string {
  if (value == null) return '$0'
  return `$${value.toLocaleString('en-US', { maximumFractionDigits: 0 })}`
}

function lastSyncedLabel(lastSyncedAt: string | null, isResyncing: boolean): string {
  if (isResyncing) return 'Syncing…'
  if (!lastSyncedAt) return 'Not synced yet'
  return `Last synced ${formatRelativeAgo(lastSyncedAt)}`
}

export function HomeProjectMiniCard({ project }: { project: Project }) {
  const router = useRouter()
  const globalDateFrom = useSelector((s: RootState) => s.ui.globalDateFrom)
  const globalDateTo = useSelector((s: RootState) => s.ui.globalDateTo)
  const globalDateMode = useSelector((s: RootState) => s.ui.globalDateMode)
  const { lastSyncedAt, isResyncing, refresh: refreshSync } = useProjectLastSynced(project.id)

  const { chart, loading, refresh: refreshChart } = useOverviewChartData(project.id, {
    dateFrom: globalDateFrom,
    dateTo: globalDateTo,
    mode: globalDateMode,
    primaryMetric: 'visitors',
    secondaryMetric: 'revenue',
  })

  const [pickerOpen, setPickerOpen] = useState(false)
  const { connections } = useDashboard()
  // The chart reports which tool its visitors come from; `null` means the
  // project has none, so "0 visitors" would be a lie — say so instead.
  // (A `providerConnectionId` means one IS connected — never "connect".)
  const noTrafficSource =
    !loading && chart != null && chart.trafficProvider == null && !chart.providerConnectionId
  // Connected but failing (reauth / GA property / provider error): the
  // visitor count isn't real either, and the fix is specific.
  const providerIssue = loading ? null : overviewProviderIssue(chart, chart?.trafficProvider)
  const providerIssueAction = useProviderIssueAction(providerIssue, refreshChart)
  // An analytics connection the user already has but hasn't given to this
  // project (Common, or another project's) — the fix is linking, not
  // connecting something new.
  const hasUnlinkedAnalytics = connections.connections.some(
    c => (c.type === 'google_analytics' || c.type === 'posthog') && c.projectId !== project.id,
  )

  // The one action that makes visitors countable again, if any.
  const visitorsFix = noTrafficSource
    ? {
        title: 'Visitors not tracked',
        detail: hasUnlinkedAnalytics
          ? 'link your analytics to this project'
          : 'connect Google Analytics or PostHog',
        label: hasUnlinkedAnalytics ? 'Link' : 'Connect',
        busy: false,
        run: () => setPickerOpen(true),
      }
    : providerIssue && providerIssueAction
      ? {
          title: providerIssueCopy(providerIssue).title,
          detail: 'visitors may be out of date',
          label: providerIssueAction.label,
          busy: providerIssueAction.busy,
          run: providerIssueAction.run,
        }
      : null

  const visitorsTotal = chart?.totalPrimary ?? 0
  const revenueTotal = chart?.totalSecondary ?? 0
  const refreshingChart = loading && chart != null
  const refreshing = refreshingChart || isResyncing

  const handleRefresh = () => {
    refreshChart()
    void refreshSync()
  }

  return (
    <article
      className={cn(
        'flex min-w-0 flex-col rounded-xl border border-stroke bg-white p-4 shadow-card',
        'transition-colors hover:border-stroke/80',
      )}
    >
      <WidgetHeader
        showDragGrip={false}
        className="mb-3 px-0 pt-0"
        icon={<ProjectIcon websiteUrl={project.websiteUrl} size={36} pill={false} />}
        header={
          <button
            type="button"
            onClick={() => router.push(`/hub/project/${project.id}`)}
            className="block min-w-0 cursor-pointer truncate text-left text-sm font-semibold text-foreground"
          >
            {projectDisplayLabel(project)}
          </button>
        }
        subHeader={lastSyncedLabel(lastSyncedAt, isResyncing)}
        subHeaderClassName="truncate text-xs text-subtle"
        actions={
          <DropdownMenu>
            <DropdownMenuTrigger
              aria-label={`${project.name} options`}
              className="flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-lg text-subtle transition-colors hover:bg-hover-fill/70 hover:text-muted-foreground"
            >
              <DotsThreeVertical size={16} weight="bold" />
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-36">
              <DropdownMenuItem
                onClick={handleRefresh}
                disabled={refreshing}
                className="gap-2 text-sm"
              >
                <ArrowsClockwise
                  size={13}
                  weight="bold"
                  className={refreshing ? 'animate-spin' : ''}
                />
                Refresh
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        }
      />

      <div className="mb-3 flex flex-wrap items-baseline gap-x-4 gap-y-1 text-sm">
        {loading ? (
          <>
            <div className="h-4 w-28 animate-pulse rounded bg-black/[0.05]" />
            <div className="h-4 w-24 animate-pulse rounded bg-black/[0.05]" />
          </>
        ) : (
          <>
            <p className="text-foreground">
              <span className="font-semibold">
                {noTrafficSource || providerIssue ? '—' : formatVisitors(visitorsTotal)}
              </span>{' '}
              <span className="text-subtle">visitors</span>
            </p>
            <p className="text-foreground">
              <span className="font-semibold">{formatRevenue(revenueTotal)}</span>{' '}
              <span className="text-subtle">revenue</span>
            </p>
          </>
        )}
      </div>

      <TrafficConnectionPicker
        projectId={project.id}
        open={pickerOpen}
        onOpenChange={setPickerOpen}
        onLinked={refreshChart}
      />

      {loading || !chart ? (
        <div className="h-[180px] w-full animate-pulse rounded-lg bg-black/[0.04]" aria-hidden />
      ) : (
        <div className="relative">
          {/* Always the real chart — zeros are data too. */}
          <MiniMixedChart data={chart} />

          {/* Visitors can't be counted (nothing linked, or the link is
              broken): a small note docked to the bottom of the chart with
              the one action that fixes it. Revenue still charts above. */}
          {visitorsFix && (
            <div className="absolute inset-x-2 bottom-2 flex items-center gap-2.5 rounded-lg border border-stroke bg-white/90 py-1.5 pl-2 pr-1.5 shadow-control backdrop-blur-sm">
              <span className="flex size-6 shrink-0 items-center justify-center rounded-md bg-surface text-muted-foreground">
                <PlugsConnected size={13} weight="bold" />
              </span>
              <p className="min-w-0 flex-1 truncate text-xs text-muted-foreground">
                <span className="font-medium text-foreground">{visitorsFix.title}</span>
                <span className="hidden sm:inline"> · {visitorsFix.detail}</span>
              </p>
              <button
                type="button"
                onClick={visitorsFix.run}
                disabled={visitorsFix.busy}
                className="shrink-0 cursor-pointer rounded-md bg-foreground px-2.5 py-1 text-xs font-medium text-white transition-opacity hover:opacity-85 disabled:cursor-progress disabled:opacity-60"
              >
                {visitorsFix.label}
              </button>
            </div>
          )}
        </div>
      )}
    </article>
  )
}

export function HomeProjectMiniCardSkeleton() {
  return (
    <div
      className="flex min-w-0 flex-col rounded-xl border border-stroke bg-white p-4 shadow-card animate-pulse"
      aria-hidden
    >
      <div className="mb-3 flex items-start gap-3">
        <div className="size-9 rounded-lg bg-black/[0.05]" />
        <div className="flex-1 space-y-2 pt-0.5">
          <div className="h-4 w-32 rounded bg-black/[0.05]" />
          <div className="h-3 w-24 rounded bg-black/[0.05]" />
        </div>
        <div className="size-8 rounded-lg bg-black/[0.05]" />
      </div>
      <div className="mb-3 flex gap-4">
        <div className="h-4 w-28 rounded bg-black/[0.05]" />
        <div className="h-4 w-24 rounded bg-black/[0.05]" />
      </div>
      <div className="h-[180px] rounded-lg bg-black/[0.04]" />
    </div>
  )
}
