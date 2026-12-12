'use client'

/**
 * Composite "project overview" chart tile. Visualises the primary
 * traffic metric (visitors / pageviews / conversions / revenue)
 * with an optional secondary overlay (conversion rate / bounce rate
 * / avg session / revenue), plus a "now" reference line that
 * advances every minute.
 *
 * Props-only data path. The component owns:
 *   - The metric-dropdown state (UI). Selecting a new metric calls
 *     back via `onConfigChange(next)`; the caller persists if it
 *     wants (real → `ALGORITHM.updateView`, demo → no-op).
 *   - The `nowTick` interval that re-derives `nowLabel` once a
 *     minute (purely visual, no fetch).
 *
 * Everything else — the actual chart payload, loading/error flags,
 * refresh trigger, conversions-dialog opener — comes from the
 * caller. Real callers compose `useOverviewChartData()` + render
 * this component. Demo callers pass static mock data.
 *
 * Why split? Real-mode is paired with a Supabase-backed
 * `PROJECT_OVERVIEW.getChart()` call inside a project page that has
 * full Redux + dashboard context. The demo (`<InteractableDemo>`
 * on the landing page) has neither — but the visual surface is the
 * same. Hoisting the data path above the component keeps a single
 * source of truth for the design.
 */

import { useEffect, useMemo, useState } from 'react'
import { ArrowsLeftRight, Cube } from '@phosphor-icons/react'
import { SkeletonBlock } from '../(components)/WidgetSkeleton'
import { DragGrip } from '../(components)/dnd/DragGrip'
import { BaseWidget } from '../(components)/BaseWidget'
import { OverviewChart } from './OverviewChart'
import { PosthogEventPickerDialog } from '../(components)/PosthogEventPickerDialog'
import { TrafficConnectionPicker } from '../../modals/(components)/TrafficConnectionPicker'
import { bucketLabelForNow } from '@/utils/overviewBucketLabel'
import type {
  ConnectionMetricRef,
  OverviewPrimaryMetric,
  OverviewSecondaryMetric,
  ProjectOverviewChartConfig,
  Widget,
} from '@/types/widget'
import { PRIMARY_OPTIONS, SECONDARY_OPTIONS, connectionDisplay } from './overviewChartMetrics'
import { MetricDropdown } from './MetricDropdown'
import { OverviewChartMenu } from './OverviewChartMenu'
import {
  GaProcessingNote,
  OverviewChartError,
  reachesRecentDays,
  SecondaryUnavailableNote,
} from './OverviewChartStates'
import { overviewProviderIssue } from './OverviewProviderIssue'
import { NoAnalyticsNotice, ProviderIssueNotice } from './AnalyticsNotice'
import type { OverviewChartWidgetProps } from './overviewChartWidgetProps'


function readConfig(view: Widget): ProjectOverviewChartConfig {
  const cfg = view.config as Partial<ProjectOverviewChartConfig>
  return {
    // undefined (legacy rows) -> 'visitors'; explicit null stays
    // null so the dropdown shows its "Select metric" placeholder.
    primaryMetric: cfg.primaryMetric === undefined ? 'visitors' : cfg.primaryMetric,
    secondaryMetric: cfg.secondaryMetric ?? null,
  }
}

export function OverviewChartWidget({
  view,
  dateFrom,
  dateTo,
  mode,
  primaryMetric,
  secondaryMetric,
  primaryConnectionMetric = null,
  secondaryConnectionMetric = null,
  onMetricChange,
  chart,
  loading,
  error,
  onRefresh,
  onOpenConversions,
  onOpenSettings,
  projectName,
  onUntrack,
  onPin,
  chromeless = false,
  compact = false,
  fillHeight = false,
  externalHoveredSourceKey = null,
  hiddenSourceKeys,
  withChrome = false,
  sourcesSlot,
  connectionsOverride,
  posthogEventsOverride,
}: OverviewChartWidgetProps) {
  // `nowTick` bumps once per minute so the "now" reference line advances to
  // the next bucket when the wall clock crosses an hour/day boundary without
  // requiring a refetch. Purely visual — this is the only state the
  // component owns; data + selected metrics live above.
  const [nowTick, setNowTick] = useState(0)
  // Bar/line swap state. When true:
  //   - bars plot the SECONDARY metric (single non-stacked bar, brand orange)
  //   - the line + gradient plot the PRIMARY total
  //   - the dropdown icons swap (bar ↔ line) so the pills still match the
  //     visual encoding their metric currently has
  // The dropdown SELECTIONS (which primary metric, which secondary metric)
  // are unchanged — only their visual roles swap.
  const [swapped, setSwapped] = useState(false)
  // Opens the in-place picker for the "no analytics tool connected
  // yet" empty state below. Replaces the old `<Link to /hub/connections>`
  // navigation which dropped the user on a different page with no
  // context (and would auto-open a stale property picker if the URL
  // still had OAuth-callback params lingering).
  const [trafficPickerOpen, setTrafficPickerOpen] = useState(false)

  // PostHog event-picker dialog state. `axis` remembers which
  // dropdown asked for the event so we can commit the resulting ref
  // to the right side on confirm. `connectionId` is the resolved
  // PostHog connection (the cascade already picked it before
  // opening the picker), threaded so the dialog knows which project
  // to list events from. Null when the dialog is closed.
  const [posthogPicker, setPosthogPicker] = useState<
    | {
        axis: 'primary' | 'secondary'
        connectionId: string
        initialEventName: string | null
      }
    | null
  >(null)

  useEffect(() => {
    const id = setInterval(() => setNowTick(t => t + 1), 60_000)
    return () => clearInterval(id)
  }, [])

  const nowLabel = useMemo(
    () => bucketLabelForNow(mode, dateFrom, dateTo),
    // nowTick participates in the dependency array so we recompute every minute.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [mode, dateFrom, dateTo, nowTick],
  )

  // Predefined pick → clear the connection-metric override on the
  // same axis so the predefined value takes effect. Without this,
  // a user who picks "Stripe → Gross Volume" and then re-picks
  // "Revenue" from the top group would still see the Stripe
  // override winning.
  const onPrimaryChange = (next: OverviewPrimaryMetric | null) =>
    onMetricChange({
      primaryMetric: next,
      secondaryMetric,
      primaryConnectionMetric: undefined,
      secondaryConnectionMetric: secondaryConnectionMetric ?? undefined,
    })
  const onSecondaryChange = (next: OverviewSecondaryMetric) =>
    onMetricChange({
      primaryMetric,
      secondaryMetric: next,
      primaryConnectionMetric: primaryConnectionMetric ?? undefined,
      secondaryConnectionMetric: undefined,
    })
  // Cascade pick → set the connection ref. The predefined value
  // stays in storage (we keep it around so unsetting the connection
  // override falls back to it), it's just inert while a connection
  // override is set.
  const onPrimaryPickConnection = (ref: ConnectionMetricRef) =>
    onMetricChange({
      primaryMetric,
      secondaryMetric,
      primaryConnectionMetric: ref,
      secondaryConnectionMetric: secondaryConnectionMetric ?? undefined,
    })
  const onSecondaryPickConnection = (ref: ConnectionMetricRef) =>
    onMetricChange({
      primaryMetric,
      secondaryMetric,
      primaryConnectionMetric: primaryConnectionMetric ?? undefined,
      secondaryConnectionMetric: ref,
    })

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
  const totalPrimary = chart?.totalPrimary ?? 0

  // Connection-metric display overrides — drive the chart's labels +
  // axis/tooltip formatters when the user has picked a Stripe / GA /
  // PostHog metric for either axis. `null` when the predefined path
  // is active; `<OverviewChart>` falls back to its built-in
  // `primaryMetric` / `secondaryMetric` formatters in that case.
  const primaryDisplay = connectionDisplay(primaryConnectionMetric)
  const secondaryDisplay = connectionDisplay(secondaryConnectionMetric)
  // Format the header "Total: N" using the same rules as the
  // tooltip — dollars when the active metric is currency-typed,
  // count otherwise. Without this the header would print "Total: 20"
  // for a $20 Gross Volume total, which reads as a count.
  const formattedTotalPrimary = primaryDisplay
    ? (primaryDisplay.isCurrency
      ? `$${totalPrimary.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
      : totalPrimary.toLocaleString())
    : primaryMetric === 'revenue'
      ? `$${totalPrimary.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
      : totalPrimary.toLocaleString()

  // Primary + secondary metric dropdowns (+ swap on desktop). On
  // phones these sit BELOW the chart, stacked full-width, without
  // the swap control. From `md` up they stay inline in the header.
  // Rendered via a function so each call site gets its own element
  // tree (React won't remount the same element in two places).
  const renderMetricSelectors = ({ stacked = false }: { stacked?: boolean } = {}) => (
    <>
      <MetricDropdown
        iconSrc={swapped ? '/icons/line_chart.svg' : '/icons/bar_chart.svg'}
        iconAlt={swapped ? 'Line chart' : 'Bar chart'}
        value={primaryMetric}
        options={PRIMARY_OPTIONS}
        onChange={onPrimaryChange}
        connectionMetric={primaryConnectionMetric}
        onPickConnection={onPrimaryPickConnection}
        onRequestPosthogEvent={({ connectionId }) =>
          setPosthogPicker({
            axis: 'primary',
            connectionId,
            initialEventName:
              primaryConnectionMetric?.connectionType === 'posthog'
                ? primaryConnectionMetric.eventName ?? null
                : null,
          })
        }
        projectId={view.projectId}
        connectionsOverride={connectionsOverride}
        fullWidth={stacked}
      />
      {/* Swap button — desktop/tablet only. Toggles bar/line encoding. */}
      {!stacked && (
        <button
          type="button"
          onClick={() => setSwapped(s => !s)}
          aria-label="Swap bar and line charts"
          className="flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-lg text-subtle transition-colors hover:bg-black/[0.04] hover:text-muted-foreground active:bg-black/[0.08]"
        >
          <ArrowsLeftRight size={14} weight="bold" />
        </button>
      )}
      <MetricDropdown
        iconSrc={swapped ? '/icons/bar_chart.svg' : '/icons/line_chart.svg'}
        iconAlt={swapped ? 'Bar chart' : 'Line chart'}
        value={secondaryMetric}
        options={SECONDARY_OPTIONS}
        onChange={onSecondaryChange}
        connectionMetric={secondaryConnectionMetric}
        onPickConnection={onSecondaryPickConnection}
        onRequestPosthogEvent={({ connectionId }) =>
          setPosthogPicker({
            axis: 'secondary',
            connectionId,
            initialEventName:
              secondaryConnectionMetric?.connectionType === 'posthog'
                ? secondaryConnectionMetric.eventName ?? null
                : null,
          })
        }
        projectId={view.projectId}
        connectionsOverride={connectionsOverride}
        fullWidth={stacked}
      />
    </>
  )

  return (
    <>
    <BaseWidget
      variant={withChrome ? 'default' : 'borderless'}
      className={fillHeight ? 'flex min-h-0 flex-1 flex-col' : undefined}
    >
      {/* Metric selectors row — replaces the standard header for this composite view.
          When a projectName is passed (pinned views on Home), a small project pill
          sits after the metric dropdowns so the user can see which project the
          card came from. On a project page the pill is omitted (the project
          context is already obvious from the route).

          Note: the wrapper above always renders `borderless` regardless of
          `chromeless` — this composite tile has its own bespoke layout that
          doesn't use the standard view-card border + shadow chrome. The prop
          is accepted for API uniformity with the rest of the tile components.

          Phones (`<md`): metric dropdowns move below the chart (see
          footer row). Tablets + desktop keep them here in the header. */}
      <div className="flex shrink-0 flex-wrap items-center gap-2.5 px-4 pb-2 pt-4">
        {/* Drag grip — only renders when this tile is inside a
            `<SortableTile>`. The composite project_overview pair
            renders OUTSIDE `<SortableContext>` (it's the immovable
            top anchor) so the grip is a no-op for that case;
            `custom_chart` IS sortable, so the grip appears and
            becomes its drag handle. */}
        <DragGrip />
        <div className="hidden md:contents">{renderMetricSelectors()}</div>
        {projectName && (
          <span className="flex items-center gap-1 text-[10px] border border-stroke rounded-full px-2 py-0.5 text-subtle leading-tight shrink-0">
            <Cube size={9} weight="bold" />
            {projectName}
          </span>
        )}
        <div className="ml-auto flex items-center gap-1.5">
          {!loading && !error && !providerIssue && (
            <span className="text-xs text-subtle tabular-nums">
              Total:{' '}
              <span className="text-foreground font-semibold">
                {formattedTotalPrimary}
              </span>
            </span>
          )}
          <OverviewChartMenu
            view={view}
            loading={loading}
            onRefresh={onRefresh}
            onOpenConversions={onOpenConversions}
            onOpenSettings={onOpenSettings}
            onUntrack={onUntrack}
            onPin={onPin}
          />
        </div>
      </div>

      {/* Chart.
          Heights:
            - fillHeight=true → `flex-1 min-h-[240px]` — the outer
                                p-4 wrapper grows in the parent
                                flex-col, and the inner chart
                                container fills it (`h-full`). Used
                                in the project view's unified grid
                                where the cell height comes from
                                `row-span-N` so the chart adapts
                                cleanly to whichever footprint the
                                view sizing helper picked.
            - default        → `h-[280px] xl:h-[340px]` — fixed
                                heights for non-grid contexts
                                (mobile project body, demo).
            - compact=true   → `h-[200px]` flat, no xl upsize — for
                                narrow containers where the chart
                                shares horizontal room with a
                                sources/users panel on the right.
          Recharts' `ResponsiveContainer` handles bar widths as the
          height shrinks, so we don't need to touch `OverviewChart`'s
          internal `maxBarSize` / segment sizing. */}
      {/* Chart body — `px-4` matches the header row so dropdowns and
          Y-axis labels share the same left inset; `pb-4` gives the
          X-axis labels and footer note room above the card edge. */}
      {/* Composite layout: when a `sourcesSlot` is supplied (the unified
          project_overview block) the chart body + sources panel share
          this grid, sitting UNDER the single header above. The
          `contents`-class wrappers vanish from layout when there's no
          slot, so the standalone chart renders exactly as before. The
          @xl container-query split is driven by the composite's own
          `@container` ancestor (`OverviewComposite`). */}
      <div className={sourcesSlot ? 'grid grid-cols-1 @xl:grid-cols-[1fr_minmax(240px,320px)] gap-4 @xl:min-h-[420px]' : 'contents'}>
      <div className={sourcesSlot ? 'h-[320px] @xl:h-auto flex flex-col min-h-0' : 'contents'}>
      <div
        data-no-dnd="true"
        className={
          fillHeight
            ? 'relative flex min-h-0 flex-1 flex-col px-4 pt-2 pb-2'
            : 'relative px-4 pt-2 pb-2'
        }
      >
        {/* fillHeight: `flex-1 min-h-0` — the chart adapts to
            WHATEVER vertical space the parent gives it. The
            previous `min-h-[240px]` forced 240 px minimum, which
            overflowed the card whenever the parent cell was
            shorter than 240 + selector-row + padding (~360 px).
            That happened in two places:
              - standalone `custom_chart` (row-span-2 = 304 px) → bars and X-axis labels rendered BELOW the card edge.
              - any future smaller composite layouts.
            Recharts' `ResponsiveContainer` already has its own
            `minHeight={1} minWidth={1}` guards (see `OverviewChart`)
            so the chart never collapses to 0; we don't need a CSS
            floor on top of that, and the floor was actively
            harmful when the available space was smaller than its
            value. */}
        <div
          className={
            fillHeight
              ? 'relative flex-1 min-h-0'
              : compact
                ? 'relative h-[200px]'
                : 'relative h-[280px] xl:h-[340px]'
          }
        >
          {loading ? (
            <SkeletonBlock className="absolute inset-0" />
          ) : error ? (
            <OverviewChartError error={error} />
          ) : chart ? (
            <>
              {/*
                Horizontal-scroll wrapper for mobile. A 7-day daily chart
                squishes to ~40 px per bar on a 350-px-wide phone, which
                is unreadable. We give the chart `min-w-[560px]` (≈80 px
                per bar) and let the parent scroll it horizontally; the
                negative + positive horizontal padding bleeds the
                scroll container to the card's edges so the right-edge
                clip reads as a "scroll for more →" cue.

                Desktop (`md:`) reverts to the existing behaviour
                — `overflow-visible`, no min-width, no negative
                padding — so the responsive container fills the card
                cleanly with no stray scrollbar.
              */}
              <div className="absolute inset-0 overflow-x-auto md:overflow-x-visible">
                <div className="h-full min-w-[560px] md:min-w-0">
                  <OverviewChart
                    data={chart}
                    primaryMetric={primaryMetric ?? 'visitors'}
                    secondaryMetric={secondaryMetric}
                    nowLabel={nowLabel}
                    swapped={swapped}
                    externalHoveredSourceKey={externalHoveredSourceKey}
                    hiddenSourceKeys={hiddenSourceKeys}
                    primaryDisplay={primaryDisplay}
                    secondaryDisplay={secondaryDisplay}
                  />
                </div>
              </div>
              {/* Visitors can't be counted: the chart still draws (revenue
                  and the period are real) under a veil, with the fix centred
                  on top. */}
              {providerIssue ? (
                <ProviderIssueNotice
                  issue={providerIssue}
                  onRetry={onRefresh}
                />
              ) : showNoAnalytics ? (
                <NoAnalyticsNotice
                  onOpenPicker={() => setTrafficPickerOpen(true)}
                />
              ) : null}
            </>
          ) : null}
        </div>
        {secondaryUnavailable &&
          secondaryMetric &&
          chart &&
          !loading &&
          !error &&
          !providerIssue && <SecondaryUnavailableNote secondaryMetric={secondaryMetric} />}
        {chart?.trafficProvider === 'google_analytics' &&
          !primaryConnectionMetric &&
          !loading &&
          !error &&
          !providerIssue &&
          reachesRecentDays(dateTo) && <GaProcessingNote />}
      </div>
      </div>
      {/* Sources panel — the right grid cell in composite mode; null for
          the standalone chart (the grid wrappers above are then
          `display:contents`, so the body fills the card as before). */}
      {sourcesSlot}
      </div>

      {/* Phone-only: stacked full-width metric dropdowns below the
          chart (no swap control). Hidden from `md` up. */}
      <div className="flex shrink-0 flex-col gap-2 px-4 pb-4 pt-1 md:hidden">
        {renderMetricSelectors({ stacked: true })}
      </div>
    </BaseWidget>

    {/* Traffic-source picker — only mounted while open. The picker
        calls `useDashboard()`, which throws when no `DashboardProvider`
        is in the tree (the landing-page demo never wraps one). The
        demo never shows the empty-state CTA either, so gating mount on
        `trafficPickerOpen` means the demo never instantiates the
        picker at all. In the real dashboard the BottomDialog's
        open/close transition still plays — it just mounts on first
        open instead of staying mounted from the start.
        `onLinked` triggers a chart refresh so the user sees the newly-
        linked GA/PostHog data without a manual reload. */}
    {trafficPickerOpen && (
      <TrafficConnectionPicker
        projectId={view.projectId}
        open={trafficPickerOpen}
        onOpenChange={setTrafficPickerOpen}
        onLinked={onRefresh}
      />
    )}

    {/* PostHog event picker — only mounted while open (same
        rationale as the traffic picker above). Confirming an event
        commits the fully-populated `ConnectionMetricRef` to the
        right axis via the chart's existing pick-connection
        callbacks. The dialog itself doesn't know about axis —
        we capture that in component state when opening. */}
    {posthogPicker && (
      <PosthogEventPickerDialog
        open
        onOpenChange={open => {
          if (!open) setPosthogPicker(null)
        }}
        connectionId={posthogPicker.connectionId}
        initialEventName={posthogPicker.initialEventName}
        eventsOverride={posthogEventsOverride}
        onConfirm={eventName => {
          const ref: ConnectionMetricRef = {
            connectionId: posthogPicker.connectionId,
            connectionType: 'posthog',
            viewType: 'daily_counter',
            eventName,
          }
          if (posthogPicker.axis === 'primary') {
            onPrimaryPickConnection(ref)
          } else {
            onSecondaryPickConnection(ref)
          }
          setPosthogPicker(null)
        }}
      />
    )}
    </>
  )
}
