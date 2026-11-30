/** Props contract for `<OverviewChartWidget>` (real and demo callers). */
import type { ReactNode } from 'react'
import type { OverviewChartResponse, PosthogEventDefinition } from '@/lib/api'
import type {
  ConnectionMetricRef,
  OverviewPrimaryMetric,
  OverviewSecondaryMetric,
  ProjectOverviewChartConfig,
  Widget,
} from '@/types/widget'

export interface OverviewChartWidgetProps {
  view: Widget
  dateFrom: string
  dateTo: string
  mode: 'daily' | 'weekly' | 'monthly'
  /**
   * Currently-selected primary metric. Lifted into the caller (rather
   * than local state in this component) so the same value drives both
   * the dropdown UI *and* the data fetch — without that, the caller's
   * `useOverviewChartData()` and the component's dropdown can drift
   * (caller doesn't know which metric to refetch with).
   */
  primaryMetric: OverviewPrimaryMetric | null
  secondaryMetric: OverviewSecondaryMetric
  /**
   * When set, the corresponding dropdown displays this connection
   * metric's label and the chart's data layer treats it as the
   * source of truth (overriding the predefined `*Metric` above).
   * Optional — older view configs lack these fields and the chart
   * works fine with the predefined metrics alone.
   */
  primaryConnectionMetric?: ConnectionMetricRef | null
  secondaryConnectionMetric?: ConnectionMetricRef | null
  /**
   * Called when the user picks a new metric from either dropdown.
   * Caller is expected to update its own metric state + (real mode)
   * persist via `ALGORITHM.updateView`. Demo passes a state-only
   * setter, no persistence.
   */
  onMetricChange: (next: ProjectOverviewChartConfig) => void
  // Caller-supplied data — real mode threads `useOverviewChartData()`
  // through; demo mode passes static mock results.
  chart: OverviewChartResponse | null
  loading: boolean
  error: string | null
  /** Called when the user picks Refresh from the menu. */
  onRefresh: () => void
  /**
   * Optional opener for the project-conversions configuration dialog.
   * When provided, the menu's "Configure conversions" item fires
   * this callback. When omitted, the menu item is hidden — used by
   * the demo, which has no conversions dialog.
   */
  onOpenConversions?: () => void
  /**
   * Optional /hub/settings opener. When provided, the menu's
   * "Global settings" item fires this. When omitted, the item is
   * hidden — same demo escape hatch as `onOpenConversions`.
   */
  onOpenSettings?: () => void
  projectName?: string
  onUntrack?: (id: string) => void
  onPin?: (id: string) => void
  /**
   * When true, the wrapper renders without its own border + shadow
   * (mobile project body). The caller is responsible for placing
   * this tile inside something that already provides the chrome.
   */
  chromeless?: boolean
  /**
   * Compact size variant — shrinks the chart's internal height and
   * skips the `xl:` upsize so the tile fits inside narrow containers
   * (e.g. the landing-page demo card, where horizontal space is shared
   * with the sources/users panel on the right). Default `false` keeps
   * the real dashboard's existing dimensions unchanged. IGNORED when
   * `fillHeight` is true (the parent's height is the source of truth).
   *
   * Padding + bar widths are NOT changed by this prop — recharts'
   * `ResponsiveContainer` handles bar spacing automatically as the
   * chart shrinks, so a smaller height naturally produces smaller
   * bars without us touching `OverviewChart`'s configuration.
   */
  compact?: boolean
  /**
   * Fill the parent container's full height instead of using a fixed
   * inner chart height. Used by callers that place the chart in a
   * grid cell with explicit height (the project view's unified
   * grid) — without this, the chart's fixed `h-[340px]` plus header
   * plus padding pushes the rendered card to ~480 px regardless of
   * the cell size, overflowing smaller cells and overlapping
   * neighboring tiles.
   *
   * Implementation: when `true`, the chart container becomes
   * `flex-1 min-h-0` so it adapts to whatever vertical space the
   * parent gives it. The previous `min-h-[240px]` floor was
   * removed — it caused overflow in smaller cells
   * (`row-span-2` = 304 px after header + padding) and recharts'
   * `ResponsiveContainer` already prevents the SVG from collapsing
   * to 0. When `false` (default), the chart keeps its previous
   * fixed-height behavior for non-grid contexts (mobile project
   * body, demo, etc.).
   */
  fillHeight?: boolean
  /**
   * Cross-component highlight: when set, every stacked bar segment
   * matching this source key stays lit and everything else dims.
   * Driven by the sources panel sitting next to this chart in the
   * project_overview composite — the panel's row hover writes to
   * shared state, this prop reads from it. Passed straight through
   * to `<OverviewChart>`.
   */
  externalHoveredSourceKey?: string | null
  /** Panel source keys toggled off — passed through to `<OverviewChart>`. */
  hiddenSourceKeys?: ReadonlySet<string>
  /**
   * Wrap the tile in the standard view chrome (border + drop
   * shadow). Used by the standalone "Chart" view-type
   * (`custom_chart`) so it visually matches every other regular
   * tile in the grid (Pageviews, Users, Funnel, …).
   *
   * The `project_overview` composite intentionally leaves this
   * `false` — its chart half is paired with a sources panel in a
   * single bespoke layout that owns its own borders, and adding
   * the wrapper around just the chart half would break the visual
   * continuity of the composite block.
   */
  withChrome?: boolean
  /**
   * Composite mode — the sources panel to render beside the chart. When
   * supplied (the unified project_overview block), the chart body and
   * this slot share one grid UNDER the single header above, so the two
   * halves read as one view with one header + one menu. When omitted
   * (standalone `custom_chart`, lone overview), the grid wrappers
   * collapse to `display:contents` and the chart body fills the card
   * exactly as before.
   */
  sourcesSlot?: ReactNode
  /**
   * Demo escape hatch — forwarded to the metric dropdowns' connection
   * cascade. The landing-page demo has no `DashboardProvider`, so the
   * cascade is otherwise empty; passing the demo's connections here is
   * what surfaces "PostHog → Event count" (and any other connection
   * metric) in the demo chart. Real callers omit it.
   */
  connectionsOverride?: { id: string; type: string; projectId: string | null }[] | null
  /**
   * Demo escape hatch — event list for the PostHog event picker dialog.
   * When set, the picker lists these instead of fetching from the
   * backend (unreachable in the demo). Real callers omit it.
   */
  posthogEventsOverride?: PosthogEventDefinition[]
}
