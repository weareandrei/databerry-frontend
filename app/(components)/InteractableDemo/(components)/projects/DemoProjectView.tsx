'use client'

/**
 * Overview of one project, top to bottom: the key numbers, the graph with
 * where visitors come from, the ready-made blocks (`DemoMainBlocks`), and
 * last the widgets people added themselves.
 */

import { HEADLINE_HINTS } from '@/app/hub/(components)/widgets/overview/metricHints'
import { useEffect, useMemo, useRef, useState } from 'react'
import { OverviewChartWidget } from '@/app/hub/(components)/widgets/overview/OverviewChartWidget'
import { buildOverviewChart, DEMO_POSTHOG_EVENTS, useDemoContext } from '../context/DemoContext'
import type { DemoProject, DemoView } from '../context/DemoContext'
import { DemoLiveValueWidget } from '../DemoLiveValueWidget'
import { DemoTrafficComparison } from './DemoComparisons'
import { DemoMainBlocks, useConnected } from './DemoMainBlocks'
import { PageBody, PageSheet } from '@/app/hub/(components)/layout/PageBody'
import { DecisionDetailDialog } from '@/app/hub/(components)/widgets/overview/decisions/DecisionDetailDialog'
import { DecisionFormDialog } from '@/app/hub/(components)/widgets/overview/decisions/DecisionFormDialog'
import type { Decision } from '@/lib/api'
import { Pressable } from '@/components/ui/Pressable'
import { TODAY_ISO } from '../context/demoDate'
import { demoTotal } from '../context/demoOverviewChart'
import { HeadlineNumbers, type HeadlineNumber } from '@/app/hub/(components)/widgets/overview/HeadlineNumbers'
import { KeyTilesRow } from '@/app/hub/(components)/widgets/overview/KeyTilesRow'
import { useDemoPickedTiles } from './useDemoKeyTiles'
import { comparisonRange, formatIsoDateRange } from '@/utils/dateHelpers'
import { demoAnalysis, seedDemoDecisions } from './demoDecisions'
import {
  // `MOCK_OVERVIEW_CHARTS` is the static (non-date-aware) snapshot
  // we fall back to during the brief window between mount and the
  // CSV time-series fetch resolving. After that, the chart comes
  // from `buildOverviewChart(...)` over `timeSeries` — which now
  // also takes the picked metrics so
  // the in-card picker actually changes what's plotted.
  MOCK_OVERVIEW_CHARTS,
} from '../demoMocks'
import type { OverviewChartMetrics, OverviewPrimaryMetric, Widget as RealWidget } from '@/types/widget'
import { WidgetBoard } from '@/app/hub/(components)/widgets/(components)/WidgetBoard'

interface DemoProjectViewProps {
  project: DemoProject
  onCreateView: () => void
}

/** Sample widgets that repeat what the main blocks already show. Still on the home page. */
const COVERED_BY_MAIN_BLOCKS: ReadonlySet<string> = new Set([
  'view-acme-funnel',
  'view-acme-mrr',
  'view-acme-gross',
  'view-acme-signups',
  'view-acme-payments',
  'view-acme-ga-active',
  'view-acme-ga-sessions',
  'view-side-customers',
  'view-side-pageviews',
  'view-side-gross',
])

// Build a `RealWidget` shell for the overview composite tiles. The
// shared `<OverviewChartWidget>` reads `view.id` / `view.projectId`
// + uses `view.config` for initial metric — we pass the metric
// explicitly via props so config can stay empty.
function toRealOverviewView(v: DemoView): RealWidget {
  return {
    id: v.id,
    name: v.name,
    projectId: v.projectId,
    folderId: v.folderId,
    connectionId: v.connectionId,
    connectionType: v.connectionType,
    type: v.kind === 'overview-chart' ? 'project_overview' : 'project_overview_sources',
    config: {},
    value: null,
    isPinned: v.pinned,
    userId: 'demo',
    createdAt: '',
  }
}

export function DemoProjectView({ project, onCreateView }: DemoProjectViewProps) {
  const {
    finishStep,
    views,
    connections,
    globalDate,
    timeSeries,
    panel,
    openPanel,
    deleteView,
    reorderViews,
    togglePin,
  } = useDemoContext()

  const connected = useConnected(project.id)
  const tiles = useDemoPickedTiles(project.id)
  const hasStripe = connected.has('stripe_manual')

  const projectViews = views.filter(v => v.projectId === project.id)
  const overviewChart = projectViews.find(v => v.kind === 'overview-chart')
  const ownWidgets = projectViews.filter(
    v =>
      v.kind !== 'overview-chart' &&
      v.kind !== 'overview-sources' &&
      !COVERED_BY_MAIN_BLOCKS.has(v.id),
  )

  // A new widget lands at the bottom of the page: go and show it.
  const ownWidgetsRef = useRef<HTMLDivElement>(null)
  const widgetCount = useRef(ownWidgets.length)
  useEffect(() => {
    if (ownWidgets.length > widgetCount.current) {
      const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches
      ownWidgetsRef.current?.scrollIntoView({ block: 'start', behavior: still ? 'auto' : 'smooth' })
    }
    widgetCount.current = ownWidgets.length
  }, [ownWidgets.length])

  // Local metric state for the overview chart — one set per project
  // view (the demo never has more than one overview chart per
  // project, so this is fine). Real mode persists; demo just keeps
  // the picked metrics in component state.
  // A metric of a connection can only be PostHog → Event count here.
  const [metrics, setMetrics] = useState<OverviewChartMetrics>({
    primaryMetric: 'visitors',
    // Revenue, like a new graph in the real dashboard.
    secondaryMetric: 'revenue',
  })

  // PostHog connections for THIS project — feed the chart dropdown's
  // connection cascade so "PostHog → Event count" surfaces in the demo
  // (the cascade is otherwise empty without a DashboardProvider). Only
  // PostHog is included: it's the one connection metric the demo has
  // fake series for.
  const posthogConnections = useMemo(
    () => connections.filter(c => c.type === 'posthog'),
    [connections],
  )

  // Overview chart — recomputed for THIS project whenever the
  // picker (primary / secondary metric), the date range, or the CSV
  // changes. The picker state lives locally above, so `useMemo`
  // here is what makes the picker actually move the chart: switch
  // primary from `visitors` → `revenue` and the bars + total
  // re-render against `acme_gross_cents` instead of visitor counts.
  //
  // While the CSV is still loading (`timeSeries.length === 0`) we
  // fall back to the static `MOCK_OVERVIEW_CHARTS` snapshot to
  // avoid a flash of empty/null on first paint.
  const mockChart = useMemo(() => {
    if (timeSeries.length === 0) return MOCK_OVERVIEW_CHARTS[project.id] ?? null
    return buildOverviewChart(
      project.id,
      globalDate,
      timeSeries,
      // The bars can be left empty; the sample chart needs something to draw.
      metrics.primaryMetric ?? 'visitors',
      metrics.secondaryMetric,
      metrics.primaryConnectionMetric?.eventName,
      metrics.secondaryConnectionMetric?.eventName,
    )
  }, [project.id, globalDate, timeSeries, metrics])
  // Decisions on the demo graph: one seeded, more can be added (kept in
  // memory only). Their before/after comes from the demo's own data.
  const [decisions, setDecisions] = useState<Decision[]>([])
  useEffect(() => {
    setDecisions(seedDemoDecisions(project.id, timeSeries))
  }, [project.id, timeSeries])
  const [decisionFormOpen, setDecisionFormOpen] = useState(false)
  const [decisionDay, setDecisionDay] = useState(TODAY_ISO)
  const [openDecisionIds, setOpenDecisionIds] = useState<string[]>([])

  // The composite chart tile, shared by both layouts (built once).
  const compositeChart =
    overviewChart && mockChart ? (
      <OverviewChartWidget
        view={toRealOverviewView(overviewChart)}
        dateFrom={globalDate.from}
        dateTo={globalDate.to}
        metrics={metrics}
        onMetricsChange={setMetrics}
        // Without Stripe there's no revenue to draw.
        chart={
          hasStripe || metrics.secondaryMetric !== 'revenue'
            ? mockChart
            : { ...mockChart, secondaryUnavailable: true }
        }
        loading={false}
        error={null}
        onRefresh={() => {/* no-op in demo */}}
        onPin={() => togglePin(overviewChart.id)}
        // Demo escape hatches: surface the "PostHog → Event count"
        // cascade + feed the event picker fake events (no backend).
        connectionsOverride={posthogConnections}
        posthogEventsOverride={DEMO_POSTHOG_EVENTS}
        decisions={decisions}
        onAddDecision={day => {
          setDecisionDay(day ?? TODAY_ISO)
          setDecisionFormOpen(true)
        }}
        onOpenDecisions={setOpenDecisionIds}
      />
    ) : null

  const decisionDialogs = (
    <>
      <DecisionFormDialog
        open={decisionFormOpen}
        onOpenChange={setDecisionFormOpen}
        defaultDate={decisionDay}
        onSubmit={async input => {
          const now = new Date().toISOString()
          const base = {
            id: `demo-decision-${Date.now()}`,
            projectId: project.id,
            happenedOn: input.happenedOn,
            title: input.title,
            note: input.note ?? null,
            createdAt: now,
            updatedAt: now,
          }
          const d: Decision = { ...base, analysis: demoAnalysis(base, project.id, timeSeries) }
          setDecisions(list => [...list, d].sort((a, b) => a.happenedOn.localeCompare(b.happenedOn)))
          setOpenDecisionIds([d.id])
          finishStep('decision')
        }}
      />
      <DecisionDetailDialog
        decisions={decisions.filter(d => openDecisionIds.includes(d.id))}
        onClose={() => setOpenDecisionIds([])}
        readOnly
      />
    </>
  )
  const before = comparisonRange(globalDate, globalDate.period)
  // Always there; the tiles after them are the user's pick.
  const total = (metric: OverviewPrimaryMetric) => ({
    loading: timeSeries.length === 0,
    value: demoTotal(project.id, globalDate, timeSeries, metric),
    previous: demoTotal(project.id, before, timeSeries, metric),
  })
  const keyNumbers: HeadlineNumber[] = [
    {
      id: 'revenue',
      label: 'Revenue',
      hint: HEADLINE_HINTS.revenue,
      format: 'money',
      ...total('revenue'),
      connect: hasStripe
        ? undefined
        : {
            name: 'Stripe',
            run: () => openPanel({ kind: 'connections', connect: 'stripe_manual' }),
          },
    },
    { id: 'visitors', label: 'Visitors', hint: HEADLINE_HINTS.visitors, format: 'count', ...total('visitors') },
  ]

  return (
    <PageBody title="Overview" split onCreateView={onCreateView}>
      <PageSheet className="@container md:py-5 lg:py-6">
        <KeyTilesRow
          editing={panel?.kind === 'numbers'}
          lead={
            <HeadlineNumbers
              numbers={keyNumbers}
              previousLabel={formatIsoDateRange(before.from, before.to)}
            />
          }
          tiles={tiles}
          onEdit={() => openPanel({ kind: 'numbers' })}
        />
      </PageSheet>

      {compositeChart && (
        <PageSheet className="@container">
          <div className="grid grid-cols-1 gap-6 @4xl:grid-cols-[minmax(0,1fr)_320px] @4xl:gap-8">
            {/* No card: the graph sits straight on the sheet, lined up with the numbers. */}
            <div className="min-w-0">{compositeChart}</div>
            {/* As tall as the graph, however many rows it has. */}
            <div className="relative h-[420px] min-w-0 @4xl:h-auto">
              <div className="absolute inset-0">
                <DemoTrafficComparison projectId={project.id} />
              </div>
            </div>
          </div>
        </PageSheet>
      )}

      <DemoMainBlocks projectId={project.id} />

      <div ref={ownWidgetsRef} className="mx-auto w-full max-w-[1200px] shrink-0 scroll-mt-4">
        <PageSheet className="flex flex-col gap-5">
          <h2 className="text-base font-semibold text-foreground">Your widgets</h2>
          {ownWidgets.length > 0 ? (
            <WidgetBoard
              sortable
              onReorder={reorderViews}
              items={ownWidgets.map(v => ({
                id: v.id,
                kind: v.kind === 'value' ? 'stat' : 'half',
                node: (
                  <DemoLiveValueWidget
                    view={v}
                    onUntrack={() => deleteView(v.id)}
                    onPin={() => togglePin(v.id)}
                  />
                ),
              }))}
            />
          ) : (
            <p className="text-sm text-muted-foreground">
              Anything else you want to keep an eye on goes here.{' '}
              <Pressable
                press="none"
                onClick={() => openPanel({ kind: 'view' })}
                className="font-semibold text-foreground underline decoration-foreground/25 underline-offset-[3px] hover:decoration-foreground"
              >
                Add a view
              </Pressable>
            </p>
          )}
        </PageSheet>
      </div>
      {decisionDialogs}
    </PageBody>
  )
}
