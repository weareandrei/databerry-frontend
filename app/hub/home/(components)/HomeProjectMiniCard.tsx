'use client'

import { useRouter } from 'next/navigation'
import { useState } from 'react'
import { ArrowsClockwise, DotsThreeVertical } from '@phosphor-icons/react'
import { useSelector } from 'react-redux'
import { ProjectIcon } from '@/app/hub/(components)/icons/ProjectIcon'
import { WidgetHeader } from '@/app/hub/(components)/widgets/(components)/WidgetHeader'
import { useOverviewChartData } from '@/app/hub/(components)/widgets/data/useOverviewChartData'
import { projectDisplayLabel } from '@/app/hub/project/(components)/projectViewUtils'
import { MiniMixedChart } from '@/components/charts/MiniMixedChart'
import { TrafficConnectionPicker } from '@/app/hub/(components)/modals/(components)/TrafficConnectionPicker'
import { overviewProviderIssue } from '@/app/hub/(components)/widgets/overview/OverviewProviderIssue'
import {
  AnalyticsNotice,
  useIssueNotice,
  useNoAnalyticsNotice,
} from '@/app/hub/(components)/widgets/overview/AnalyticsNotice'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { useRelativeAgo } from '@/hooks/useRelativeAgo'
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

export function HomeProjectMiniCard({ project }: { project: Project }) {
  const router = useRouter()
  const globalDateFrom = useSelector((s: RootState) => s.ui.globalDateFrom)
  const globalDateTo = useSelector((s: RootState) => s.ui.globalDateTo)
  const globalDateMode = useSelector((s: RootState) => s.ui.globalDateMode)

  const {
    chart,
    loading,
    error,
    updatedAt,
    refresh: refreshChart,
  } = useOverviewChartData(project.id, {
    dateFrom: globalDateFrom,
    dateTo: globalDateTo,
    mode: globalDateMode,
    primaryMetric: 'visitors',
    secondaryMetric: 'revenue',
  })

  const [pickerOpen, setPickerOpen] = useState(false)
  // The chart reports which tool its visitors come from; `null` means the
  // project has none, so "0 visitors" would be a lie — say so instead.
  // (A `providerConnectionId` means one IS connected — never "connect".)
  const noTrafficSource =
    !loading && chart != null && chart.trafficProvider == null && !chart.providerConnectionId
  // Connected but failing (reauth / GA property / provider error): the
  // visitor count isn't real either, and the fix is specific.
  const providerIssue = loading ? null : overviewProviderIssue(chart, chart?.trafficProvider)
  // Same wording and buttons as the project overview (`AnalyticsNotice`).
  const noAnalyticsNotice = useNoAnalyticsNotice(() => setPickerOpen(true))
  const issueNotice = useIssueNotice(providerIssue, refreshChart)
  const visitorsNotice = noTrafficSource ? noAnalyticsNotice : issueNotice

  const visitorsTotal = chart?.totalPrimary ?? 0
  const revenueTotal = chart?.totalSecondary ?? 0

  // About the numbers on this card, nothing else.
  const updatedAgo = useRelativeAgo(updatedAt)
  const statusLabel = loading
    ? 'Updating…'
    : error
      ? updatedAgo
        ? `Couldn’t refresh. Updated ${updatedAgo}`
        : 'Couldn’t load'
      : updatedAgo
        ? `Updated ${updatedAgo}`
        : ''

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
        subHeader={statusLabel}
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
                onClick={refreshChart}
                disabled={loading}
                className="gap-2 text-sm"
              >
                <ArrowsClockwise
                  size={13}
                  weight="bold"
                  className={loading ? 'animate-spin' : ''}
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
                {!chart || noTrafficSource || providerIssue ? '—' : formatVisitors(visitorsTotal)}
              </span>{' '}
              <span className="text-subtle">visitors</span>
            </p>
            <p className="text-foreground">
              <span className="font-semibold">{chart ? formatRevenue(revenueTotal) : '—'}</span>{' '}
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

      {!loading && !chart ? (
        // Failed with nothing to show — "Retry" instead of an endless skeleton.
        <div className="relative h-[180px] w-full rounded-lg bg-black/[0.04]">
          <AnalyticsNotice
            compact
            content={{
              tone: 'problem',
              title: 'Couldn’t load this project',
              detail: 'Try again in a moment.',
              action: { label: 'Retry', busy: false, run: refreshChart },
            }}
          />
        </div>
      ) : loading || !chart ? (
        <div className="h-[180px] w-full animate-pulse rounded-lg bg-black/[0.04]" aria-hidden />
      ) : (
        <div className="relative">
          {/* Always the real chart — zeros are data too. */}
          <MiniMixedChart data={chart} />

          {/* Visitors can't be counted (nothing linked, or the link is
              broken): the chart is veiled and the one action that fixes it
              floats in the middle — same notice as the project page. */}
          {visitorsNotice && (
            <AnalyticsNotice
              content={visitorsNotice}
              compact
            />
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
