/** Props of `<OverviewChartWidget>`, for the real app and the demo alike. */
import type { Decision, OverviewChartResponse, PosthogEventDefinition } from '@/lib/api'
import type { OverviewChartMetrics, Widget } from '@/types/widget'

export interface OverviewChartWidgetProps {
  view: Widget
  dateFrom: string
  dateTo: string
  /** The picked metrics live with the caller, which loads `chart` for them. */
  metrics: OverviewChartMetrics
  onMetricsChange: (next: OverviewChartMetrics) => void
  chart: OverviewChartResponse | null
  loading: boolean
  error: string | null
  onRefresh: () => void
  /** Menu items that only show when they're given. */
  onOpenConversions?: () => void
  onOpenSettings?: () => void
  onUntrack?: (id: string) => void
  onPin?: (id: string) => void
  /** As tall as its place, instead of a height of its own. */
  fillHeight?: boolean
  /** A card around it, for a graph among other widgets. */
  withChrome?: boolean
  /** With `withChrome`: keep its padding but drop the border, to sit on the page. */
  flat?: boolean
  /** The demo has no account to read connections and events from. */
  connectionsOverride?: { id: string; type: string; projectId: string | null }[] | null
  posthogEventsOverride?: PosthogEventDefinition[]
  /** Decisions about this project, drawn as flags on the bars. */
  decisions?: Decision[]
  /** Offers to mark a decision; gets the first day of the column it was asked on. */
  onAddDecision?: (day?: string) => void
  /** A flag was clicked: the decisions behind it. */
  onOpenDecisions?: (ids: string[]) => void
}
