'use client'

/**
 * Composite "project overview — sources / countries" tile. Two-tab
 * (Sources, Countries) panel that sits next to the overview chart on
 * desktop, or below it on mobile / inside the pinned-views card.
 *
 * Props-only data path — the component owns the active tab + the
 * pin/unpin/refresh menu, but the per-tab data + loading state come
 * from the caller. Real callers feed `useOverviewSourcesData()`
 * through this prop set; demo callers pass static mock data.
 *
 * Users tab was retired in favour of Countries (more scannable; works
 * without PostHog person-identification). Per-user depth lives in
 * the standalone `posthog_users` view type.
 */

import { useState } from 'react'
import {
  ArrowsClockwise,
  Cube,
  DotsThreeVertical,
  PushPin,
  PushPinSlash,
  Warning,
} from '@phosphor-icons/react'
import { SkeletonRows } from '../(components)/WidgetSkeleton'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { BaseWidget } from '../(components)/BaseWidget'
import { OverviewSourcesPanel } from './OverviewSourcesPanel'
import { OverviewCountriesPanel } from './OverviewCountriesPanel'
import { OverviewPagesPanel } from './OverviewPagesPanel'
import { TrafficConnectionPicker } from '../../modals/(components)/TrafficConnectionPicker'
import type {
  OverviewSource,
  OverviewCountry,
  OverviewPage,
  OverviewProviderHealth,
} from '@/lib/api'
import { overviewProviderIssue } from './OverviewProviderIssue'
import { GhostRows, NoAnalyticsNotice, ProviderIssueNotice } from './AnalyticsNotice'
import type { ProjectOverviewSourcesConfig, Widget } from '@/types/widget'

export type OverviewPanelTab = 'sources' | 'countries' | 'pages' | 'searches'
type Tab = OverviewPanelTab

/**
 * Default for the OPTIONAL pages tab state — demo callers (and any
 * older call sites) that don't pass `pages` render the tab with a
 * quiet empty state instead of crashing on a missing prop.
 */
const EMPTY_PAGES_STATE: {
  data: OverviewPage[] | null
  loading: boolean
  error: string | null
  provider?: 'google_analytics' | 'posthog' | null
  fetched: boolean
} = { data: [], loading: false, error: null, provider: 'posthog', fetched: true }

function readConfig(view: Widget): ProjectOverviewSourcesConfig {
  const cfg = view.config as Partial<ProjectOverviewSourcesConfig>
  return {
    sourcesLimit: cfg.sourcesLimit ?? 10,
  }
}

// Per-tab fetch state. Each tab's fetch is owned by the caller (real
// → `useOverviewSourcesData`, demo → static mock); this component
// just renders whatever it's given. Loading/error are tracked
// independently per tab so switching never flashes the sibling tab's
// spinner.
interface TabState<T> {
  data: T | null
  loading: boolean
  error: string | null
  /** Only meaningful for 'countries' — caller signals why the list is empty. */
  provider?: 'google_analytics' | 'posthog' | null
  /** True once a fetch has at least been attempted. */
  fetched: boolean
  /** Connected-but-failing provider state (see `OverviewProviderIssue`). */
  providerStatus?: OverviewProviderHealth['providerStatus']
  providerConnectionId?: string
}

/**
 * The non-data states every tab shares, in priority order: fetch error →
 * loading → connected-but-failing provider → nothing connected. `null` =
 * render the tab's data panel.
 */
function renderTabStatus<T extends unknown[]>(
  state: TabState<T>,
  onConnectClick: () => void,
  onRetry: () => void,
  /** Beside the overview chart, which already carries the fix: caption only. */
  composite: boolean,
): React.ReactElement | null {
  if (state.error) return <ErrorState message={state.error} />
  if (state.loading || !state.fetched) return <LoadingState />

  const issue = overviewProviderIssue(state, state.provider)
  const variant = composite ? 'caption' : 'overlay'
  if (issue) {
    return (
      <EmptyPanel>
        <ProviderIssueNotice issue={issue} onRetry={onRetry} variant={variant} />
      </EmptyPanel>
    )
  }

  // No provider connected at all → the connect CTA. When a provider IS
  // connected (a `providerConnectionId` also proves it) but returned no
  // rows (e.g. no traffic recorded for the day), fall through to the
  // panel, which renders its own "No … recorded for this range."
  // message — "No analytics tool connected yet." would be wrong for a
  // live connection with zero traffic.
  if (
    state.provider == null &&
    !state.providerConnectionId &&
    (!state.data || state.data.length === 0)
  ) {
    return (
      <EmptyPanel>
        <NoAnalyticsNotice onOpenPicker={onConnectClick} variant={variant} />
      </EmptyPanel>
    )
  }
  return null
}

interface OverviewSourcesWidgetProps {
  view: Widget
  dateFrom: string
  dateTo: string
  /**
   * Currently-active tab. Lifted into the caller so the data hook
   * can fire only the correct fetch (lazy-on-activation pattern).
   * Demo passes whichever tab is most useful as the default and
   * keeps it stable.
   */
  tab: Tab
  onTabChange: (next: Tab) => void
  /**
   * Per-tab fetch state. Real mode threads `useOverviewSourcesData`
   * through; demo mode hands in static mock results with
   * `loading: false`, `fetched: true`.
   */
  sources: TabState<OverviewSource[]>
  countries: TabState<OverviewCountry[]>
  /** Optional so demo/static callers don't have to mock it. */
  pages?: TabState<OverviewPage[]>
  /** Refresh handlers — refresh acts on the active tab only. */
  onRefreshSources: () => void
  onRefreshCountries: () => void
  onRefreshPages?: () => void
  projectName?: string
  onUntrack?: (id: string) => void
  onPin?: (id: string) => void
  /**
   * When true, the wrapper renders without its own border + shadow.
   * Same `chromeless` knob `LiveValueWidget` etc. expose for nested layouts.
   */
  chromeless?: boolean
  /**
   * Cross-component hover bridge — fires when a source row enters or
   * leaves hover. The composite project_overview pair lifts a single
   * `hoveredSourceKey` into shared state and passes the matching key
   * down to `<OverviewChartWidget externalHoveredSourceKey>` so the
   * chart highlights the segments belonging to that source. `null`
   * on mouse leave clears the highlight.
   *
   * Only the Sources tab fires this — Countries has no chart-segment
   * counterpart on the left. Optional so non-composite callers
   * (mobile project body, pinned tile) don't have to plumb a no-op.
   */
  onSourceHover?: (sourceKey: string | null) => void
  hiddenSourceKeys?: ReadonlySet<string>
  onSourceToggle?: (sourceKey: string) => void
  /**
   * Composite mode — when true the panel drops its OWN 3-dots menu
   * (Pin / Refresh / Untrack). In the unified project_overview block
   * those live in the shared header's single menu and act on BOTH
   * halves at once, so a second menu here would be redundant. The tabs
   * (Sources / Countries / Pages) stay — they're this panel's own
   * sub-navigation, not view-level actions.
   */
  hideMenu?: boolean
  /**
   * The Searches tab's body (Google Search Console). It fetches for
   * itself; the tab only shows when a caller provides it (the landing
   * demo doesn't).
   */
  searchesPanel?: React.ReactNode
}

export function OverviewSourcesWidget({
  view,
  tab,
  onTabChange,
  sources,
  countries,
  pages = EMPTY_PAGES_STATE,
  onRefreshSources,
  onRefreshCountries,
  onRefreshPages,
  projectName,
  onUntrack,
  onPin,
  chromeless = false,
  onSourceHover,
  hiddenSourceKeys,
  onSourceToggle,
  hideMenu = false,
  searchesPanel,
}: OverviewSourcesWidgetProps) {
  // Suppress unused-prop lint — `chromeless` is accepted for API
  // uniformity but the wrapper below is always borderless (this
  // composite tile is meant to nest inside a larger layout chunk
  // already, same as `OverviewChartWidget`).
  void chromeless

  const config = readConfig(view)
  const refresh = () => {
    if (tab === 'sources') onRefreshSources()
    else if (tab === 'countries') onRefreshCountries()
    else if (tab === 'pages') onRefreshPages?.()
  }

  const activeLoading =
    tab === 'sources'
      ? sources.loading
      : tab === 'countries'
        ? countries.loading
        : tab === 'pages'
          ? pages.loading
          : false

  // Opens the in-place picker for the "no analytics tool connected"
  // empty states inside the tabs (sources empty, countries empty,
  // and the GA-not-supported countries variant). On link, refresh
  // BOTH tabs since the new connection could power either.
  const [trafficPickerOpen, setTrafficPickerOpen] = useState(false)
  const handleConnectClick = () => setTrafficPickerOpen(true)
  const handleLinked = () => {
    onRefreshSources()
    onRefreshCountries()
    onRefreshPages?.()
  }

  return (
    <>
    <BaseWidget variant="borderless">
      {/* Bespoke inline header — replaces <WidgetTileHeader compact>. The tab
          buttons own the left side; the actions dropdown sits on the right.
          Mirrors OverviewChartWidget's custom header layout so both
          composite-overview cards feel consistent. */}
      <div className="flex shrink-0 items-center justify-between gap-2 px-4 pb-3 pt-4">
        <div className="flex items-center gap-4 min-w-0">
          <TabButton active={tab === 'sources'} onClick={() => onTabChange('sources')}>
            Sources
          </TabButton>
          <TabButton active={tab === 'countries'} onClick={() => onTabChange('countries')}>
            Countries
          </TabButton>
          <TabButton active={tab === 'pages'} onClick={() => onTabChange('pages')}>
            Pages
          </TabButton>
          {searchesPanel && (
            <TabButton active={tab === 'searches'} onClick={() => onTabChange('searches')}>
              Searches
            </TabButton>
          )}
          {/* Project pill — only when the card is rendered away from its own
              project page (e.g. pinned on Home). On the project page projectName
              is not passed, so this is silently skipped. */}
          {projectName && (
            <span className="flex items-center gap-1 text-[10px] border border-stroke rounded-full px-2 py-0.5 text-subtle leading-tight shrink-0">
              <Cube size={9} weight="bold" />
              {projectName}
            </span>
          )}
        </div>

        {!hideMenu && (
        <div className="flex items-center gap-0.5 shrink-0">
          <DropdownMenu>
            <DropdownMenuTrigger className="flex items-center justify-center w-6 h-6 rounded cursor-pointer text-subtle hover:text-muted-foreground hover:bg-black/[0.06] active:bg-black/[0.1] transition-colors -mr-1">
              <DotsThreeVertical size={18} weight="bold" />
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-36">
              {onPin && (
                <DropdownMenuItem
                  onClick={() => onPin(view.id)}
                  className="text-sm gap-2"
                >
                  {view.isPinned
                    ? <><PushPinSlash size={13} weight="bold" />Unpin</>
                    : <><PushPin size={13} weight="bold" />Pin</>
                  }
                </DropdownMenuItem>
              )}
              <DropdownMenuItem
                onClick={refresh}
                disabled={activeLoading}
                className="text-sm gap-2"
              >
                <ArrowsClockwise
                  size={13}
                  weight="bold"
                  className={activeLoading ? 'animate-spin' : ''}
                />
                Refresh
              </DropdownMenuItem>
              {onUntrack && (
                <DropdownMenuItem
                  onClick={() => onUntrack(view.id)}
                  className="text-sm text-destructive focus:text-destructive"
                >
                  Untrack
                </DropdownMenuItem>
              )}
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
        )}
      </div>

      <div data-no-dnd="true" className="min-w-0 px-4 pb-4 pt-1">
        {tab === 'sources' &&
          (renderTabStatus(sources, handleConnectClick, onRefreshSources, !!hideMenu) ?? (
            <OverviewSourcesPanel
              sources={sources.data ?? []}
              pageSize={config.sourcesLimit ?? 10}
              onSourceHover={onSourceHover}
              hiddenSourceKeys={hiddenSourceKeys}
              onSourceToggle={onSourceToggle}
            />
          ))}
        {tab === 'countries' &&
          (renderTabStatus(countries, handleConnectClick, onRefreshCountries, !!hideMenu) ?? (
            <OverviewCountriesPanel countries={countries.data ?? []} />
          ))}
        {tab === 'pages' &&
          (renderTabStatus(pages, handleConnectClick, onRefreshPages ?? (() => {}), !!hideMenu) ?? (
            <OverviewPagesPanel pages={pages.data ?? []} />
          ))}
        {tab === 'searches' && searchesPanel}
      </div>
    </BaseWidget>

    {/* Traffic-source picker — only mounted while open.
        See OverviewChartWidget for the rationale: the picker
        calls `useDashboard()` which throws outside a
        DashboardProvider (the demo doesn't wrap one), and the demo
        never shows the empty-state CTAs that open this picker. */}
    {trafficPickerOpen && (
      <TrafficConnectionPicker
        projectId={view.projectId}
        open={trafficPickerOpen}
        onOpenChange={setTrafficPickerOpen}
        onLinked={handleLinked}
      />
    )}
    </>
  )
}

/** Placeholder rows under the notice's veil — the shape of what will list here. */
function EmptyPanel({ children }: { children: React.ReactNode }) {
  return (
    <div className="relative pt-1">
      <GhostRows />
      {children}
    </div>
  )
}

// ── Sub-components for the loading and error states ───────────────────────────

function LoadingState() {
  return <SkeletonRows count={5} rowClassName="h-9" />
}

function ErrorState({ message }: { message: string }) {
  return (
    <div className="flex flex-col items-center justify-center gap-1.5 text-center py-6">
      <Warning size={18} weight="bold" className="text-amber-500" />
      <p className="text-xs text-subtle">{message}</p>
    </div>
  )
}

// ── Inline tab button — two-button segmented control matching the app's
//    design language (no shadcn tabs primitive in this repo). The underline
//    sits inside the padding so the active tab's baseline stays flush with
//    its siblings. -mb-px absorbs the (implicit) content-area top border.
function TabButton({
  active,
  onClick,
  children,
}: {
  active: boolean
  onClick: () => void
  children: React.ReactNode
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`relative text-sm leading-tight pb-2 transition-colors cursor-pointer -mb-px ${
        active
          ? 'text-foreground font-semibold border-b-2 border-foreground'
          : 'text-subtle hover:text-muted-foreground border-b-2 border-transparent'
      }`}
    >
      {children}
    </button>
  )
}
