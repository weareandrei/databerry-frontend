'use client'

/**
 * The overview graph with its two metric buttons and ⋮ menu. It only draws:
 * the numbers, the picked metrics and the decisions come from the caller
 * (`OverviewChartWidgetConnected` in the app, sample data in the demo).
 */

import { useMemo } from 'react'
import { SkeletonBlock } from '../(components)/WidgetSkeleton'
import type { ProviderTarget } from '@/lib/providerLinks'
import { cn } from '@/lib/utils'
import { DragGrip } from '../(components)/dnd/DragGrip'
import { useDragHandleProps } from '../(components)/dnd/SortableTile'
import { BaseWidget } from '../(components)/BaseWidget'
import { TwoToneChart } from './TwoToneChart'
import { useOpenHubPanel } from '../../panel/useOpenHubPanel'
import { connectionDisplay } from './overviewChartMetrics'
import { OverviewMetricPicker } from './OverviewMetricPicker'
import { formatBarValue, formatLineValue } from './overviewChartFormat'
import { OverviewChartMenu } from './OverviewChartMenu'
import {
  GaProcessingHint,
  OverviewChartError,
  reachesRecentDays,
  SecondaryUnavailableHint,
} from './OverviewChartStates'
import { overviewProviderIssue } from './OverviewProviderIssue'
import { NoAnalyticsNotice, ProviderIssueNotice } from './AnalyticsNotice'
import type { OverviewChartWidgetProps } from './overviewChartWidgetProps'
import { decisionMarkers } from './decisions/decisionMarkers'

export function OverviewChartWidget({
  view,
  dateFrom,
  dateTo,
  metrics,
  onMetricsChange,
  chart,
  loading,
  error,
  onRefresh,
  onOpenConversions,
  onOpenSettings,
  onUntrack,
  onPin,
  fillHeight = false,
  withChrome = false,
  flat = false,
  connectionsOverride,
  posthogEventsOverride,
  decisions,
  onAddDecision,
  onOpenDecisions,
}: OverviewChartWidgetProps) {
  const dragHandle = useDragHandleProps()
  const openPanel = useOpenHubPanel()
  const {
    primaryMetric,
    secondaryMetric,
    primaryConnectionMetric = null,
    secondaryConnectionMetric = null,
  } = metrics
  const picker = {
    metrics,
    onChange: onMetricsChange,
    projectId: view.projectId,
    connectionsOverride,
    posthogEventsOverride,
  }

  const markers = useMemo(
    () =>
      decisions?.length && chart
        ? decisionMarkers(decisions, chart.buckets, { from: dateFrom, to: dateTo })
        : undefined,
    [chart, dateFrom, dateTo, decisions],
  )

  // Visitors and pageviews come from the project's traffic provider; a metric
  // picked from a connection comes from that connection.
  const providerTargets: ProviderTarget[] = [primaryConnectionMetric, secondaryConnectionMetric]
    .filter(ref => ref != null)
    .map(ref => ({
      connectionId: ref.connectionId,
      type: ref.viewType,
      config: { eventName: ref.eventName },
    }))
  if (
    !primaryConnectionMetric &&
    chart?.providerConnectionId &&
    (primaryMetric === 'visitors' || primaryMetric === 'pageviews')
  ) {
    providerTargets.unshift({
      connectionId: chart.providerConnectionId,
      type: 'traffic',
      config: { metric: primaryMetric },
    })
  }

  const primaryUnavailable = chart?.primaryUnavailable ?? false
  // Traffic provider connected but failing (reauth / setup / error).
  // Only relevant while the primary axis plots the traffic provider — a
  // connection-metric override (Stripe, PostHog event…) doesn't read it.
  const providerIssue = primaryConnectionMetric
    ? null
    : overviewProviderIssue(chart, chart?.trafficProvider)
  // "Connect analytics" only when nothing is connected: a present
  // `providerConnectionId` means a tool IS connected (its data may just
  // be empty).
  const showNoAnalytics = primaryUnavailable && !chart?.providerConnectionId
  const secondaryUnavailable = chart?.secondaryUnavailable ?? false

  // Name and unit of a metric picked from a connection.
  const primaryDisplay = connectionDisplay(primaryConnectionMetric)
  const secondaryDisplay = connectionDisplay(secondaryConnectionMetric)
  const chartReady = chart !== null && !loading && !error && !providerIssue

  // The whole period's number beside each button. Visitors are counted once
  // across the period by the backend, not added up day by day.
  const hasPrimary = !!(primaryConnectionMetric || primaryMetric)
  const hasSecondary = !!(secondaryConnectionMetric || secondaryMetric)
  const primaryTotal =
    chartReady && hasPrimary && !primaryUnavailable
      ? formatBarValue(chart.totalPrimary, primaryMetric ?? 'visitors', primaryDisplay)
      : null
  const secondaryTotal =
    chartReady && hasSecondary && !secondaryUnavailable && chart.totalSecondary != null
      ? formatLineValue(chart.totalSecondary, secondaryMetric, secondaryDisplay)
      : null

  return (
    <>
      <BaseWidget
        variant={withChrome && !flat ? 'default' : 'borderless'}
        className={cn(fillHeight && 'flex h-full min-h-0 flex-1 flex-col', withChrome && 'p-4')}
      >
        <div
          {...dragHandle}
          className={cn('flex shrink-0 flex-wrap items-center gap-1.5 pb-3', dragHandle.className)}
        >
          <DragGrip />
          {/* Each button sits above its own scale and doubles as the colour key. */}
          <OverviewMetricPicker axis="primary" {...picker} />
          {primaryTotal && <PeriodTotal value={primaryTotal} />}
          <div className="ml-auto flex items-center gap-2.5">
            {secondaryTotal && <PeriodTotal value={secondaryTotal} />}
            <OverviewMetricPicker axis="secondary" {...picker} />
            {chartReady && secondaryUnavailable && (secondaryConnectionMetric || secondaryMetric) && (
              <SecondaryUnavailableHint
                metric={secondaryMetric}
                connectionMetric={secondaryConnectionMetric}
                hasGoogleAnalytics={chart.trafficProvider === 'google_analytics'}
              />
            )}
          </div>
          <div className="flex items-center gap-1.5">
            {chartReady &&
              chart.trafficProvider === 'google_analytics' &&
              !primaryConnectionMetric &&
              reachesRecentDays(dateTo) && <GaProcessingHint />}
            <OverviewChartMenu
              view={view}
              loading={loading}
              onRefresh={onRefresh}
              onOpenConversions={onOpenConversions}
              onOpenSettings={onOpenSettings}
              onUntrack={onUntrack}
              onPin={onPin}
              providerTargets={providerTargets}
              onAddDecision={onAddDecision ? () => onAddDecision() : undefined}
            />
          </div>
        </div>

        <div className={cn('relative', fillHeight ? 'min-h-0 flex-1' : 'h-[320px] md:h-[400px]')}>
          {loading ? (
            <SkeletonBlock className="absolute inset-0" />
          ) : error ? (
            <OverviewChartError error={error} />
          ) : chart ? (
            <>
              <div className="absolute inset-0">
                <TwoToneChart
                  data={chart}
                  primaryMetric={primaryMetric ?? 'visitors'}
                  secondaryMetric={secondaryMetric}
                  primaryDisplay={primaryDisplay}
                  secondaryDisplay={secondaryDisplay}
                  markers={markers}
                  onMarkerClick={key => onOpenDecisions?.(key.split(','))}
                  onAdd={onAddDecision}
                />
              </div>
              {/* Visitors can't be counted: the graph still draws, under a veil,
                  with the way to fix it on top. */}
              {providerIssue ? (
                <ProviderIssueNotice issue={providerIssue} onRetry={onRefresh} />
              ) : showNoAnalytics ? (
                <NoAnalyticsNotice
                  onOpenPicker={() => openPanel({ kind: 'traffic-source', projectId: view.projectId })}
                />
              ) : null}
            </>
          ) : null}
        </div>
      </BaseWidget>
    </>
  )
}

/** A metric's number for the whole period, beside its button. */
function PeriodTotal({ value }: { value: string }) {
  return (
    <span className="px-1.5 text-[17px] font-semibold tracking-[-0.01em] text-foreground tabular-nums">
      {value}
    </span>
  )
}
