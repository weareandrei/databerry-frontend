/** Shared demo types and the `DemoContextValue` shape exposed by `<DemoProvider>`. */
import type { DemoConnection, DemoFolder, DemoProject } from '../demoMocks'
import type { DemoView } from './demoSeedViews'
import type { DemoTimeSeriesRow } from './demoTimeSeries'

// Distributive `Omit` for discriminated unions — applies `Omit<…, K>`
// to each constituent of the union before re-uniting. Without this,
// `Omit<DemoView, 'id'>` collapses to a single non-discriminated type
// that drops every kind-specific field (`mockValue`, `chartPoints`,
// `steps`, etc.) because they're not common to every variant.
export type DistributiveOmit<T, K extends keyof T> = T extends unknown ? Omit<T, K> : never

/**
 * Demo surfaces, mirroring the redesigned dashboard's nav:
 *   - `home`        → the global home (pinned row + projects)
 *   - `overview`    → a project's overview (the demo's START surface)
 *   - `agent`       → a project's Ask-agent chat
 *   - `connections` → connections list (global when `currentProjectId`
 *                     is null, the project's when it's set)
 *   - `overview` / `agent` (and project-scoped `connections`)
 *     use the unified demo sidebar + page headers.
 */
export type DemoPage = 'home' | 'overview' | 'timeline' | 'agent' | 'connections'

export interface DemoChatMessage {
  id: string
  role: 'user' | 'assistant'
  content: string
}

export type DateMode = 'daily' | 'weekly' | 'monthly'

export interface DemoGlobalDate {
  mode: DateMode
  /** ISO yyyy-mm-dd. */
  from: string
  /** ISO yyyy-mm-dd. */
  to: string
}

// ─── Context shape ────────────────────────────────────────────────────────

export interface DemoContextValue {
  /**
   * The demo's outer container element. Used as the portal target for
   * `<BottomDialog container={…} />` so the demo's bottom-sheets render
   * inside the demo surface instead of escaping to the actual viewport
   * bottom. Set via a callback ref from `<DemoContent>`'s root div;
   * null until that ref runs on first mount, then stable.
   */
  dialogContainer: HTMLElement | null
  setDialogContainer: (el: HTMLElement | null) => void

  // Navigation
  pageOpen: DemoPage
  currentProjectId: string | null
  goToPage: (page: DemoPage, projectId?: string | null) => void

  // Global date pill (mock)
  globalDate: DemoGlobalDate
  setGlobalDateMode: (mode: DateMode) => void
  setGlobalDateRange: (from: string, to: string) => void
  shiftGlobalPeriod: (direction: 1 | -1) => void

  // Entities
  projects: DemoProject[]
  folders: DemoFolder[]
  /**
   * Views with their numeric mock data REPLACED by values derived
   * from the CSV time series for the current `globalDate` range. The
   * date pill driving these derivations means the demo's tile
   * numbers change as the user picks a different range — sums for
   * additive metrics (signups / pageviews / etc.), latest-in-range
   * for instantaneous ones (MRR, GA realtime). Mutations operate
   * on raw view state internally and the derived array recomputes.
   */
  views: DemoView[]
  connections: DemoConnection[]
  pinnedViewIds: string[]
  /**
   * Raw demo time-series rows for the project, exposed so consumers
   * (currently `<DemoProjectView>`) can build the overview chart
   * inline with their own `primaryMetric` / `secondaryMetric` state.
   * Empty array until the CSV finishes loading; callers should
   * short-circuit on `timeSeries.length === 0` and fall back to a
   * static snapshot (`MOCK_OVERVIEW_CHARTS`) for the brief load gap.
   *
   * This used to be a pre-computed `overviewCharts: Record<projectId,
   * OverviewChartResponse>` here, built with fixed `'visitors' + null`
   * metrics. Trouble: the metric pickers in
   * `<OverviewChartWidget>` had nowhere to go — picking "Revenue"
   * still showed visitor counts, because the context never saw the
   * picker state. Moving the build to the consumer (via `useMemo`
   * depending on the local picker state) fixes it: each project view
   * computes the chart for its OWN picker selection.
   */
  timeSeries: DemoTimeSeriesRow[]

  // Mutations — projects
  createProject: (name: string) => string
  renameProject: (id: string, name: string) => void
  deleteProject: (id: string) => void

  // Mutations — folders
  createFolder: (name: string, projectId: string, parentId?: string | null) => string
  renameFolder: (id: string, name: string) => void
  deleteFolder: (id: string) => void

  // Mutations — views
  // `DistributiveOmit` distributes over the discriminated union so
  // each kind's specific payload (mockValue / chartTotal / steps /
  // etc.) survives the omit. Plain `Omit<DemoView, 'id'>` collapses
  // to a wide intersection that drops every kind-specific field.
  createView: (input: DistributiveOmit<DemoView, 'id'>) => string
  renameView: (id: string, name: string) => void
  deleteView: (id: string) => void
  togglePin: (viewId: string) => void

  // Mutations — connections
  createConnection: (type: string, name: string, projectId?: string | null) => string
  deleteConnection: (id: string) => void

  // Chat
  chat: DemoChatMessage[]
  sendChatMessage: (content: string) => void
  clearChat: () => void
  /**
   * Append a message to the chat WITHOUT the simulated reply round-
   * trip — used by `<DemoAgentBody>` to drop scripted-conversation
   * messages directly (typing animation handles the user side, the
   * scripted assistant reply lands here too). Distinct from
   * `sendChatMessage`, which always inserts the user message AND
   * fires a 600 ms-delayed assistant reply from `PRECONFIGURED_QA`.
   */
  pushChatMessage: (role: 'user' | 'assistant', content: string) => void

  // Notice
  notice: string | null
  showNotice: (message: string) => void
  dismissNotice: () => void
}
