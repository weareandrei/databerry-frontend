'use client'

/**
 * Overview of one project, top to bottom: the key numbers, the graph with
 * where visitors come from, the ready-made blocks (`ProjectMainBlocks`), and
 * last the widgets people added themselves.
 */

import { useEffect, useRef, useState } from 'react'
import { FoldersView } from '@/app/hub/(components)/views/FoldersView'
import { PageBody, PageSheet } from '@/app/hub/(components)/layout/PageBody'
import { WidgetBoard } from '@/app/hub/(components)/widgets/(components)/WidgetBoard'
import { WidgetTileBoundary } from '@/app/hub/(components)/widgets/(components)/WidgetTileBoundary'
import { SkeletonBlock } from '@/app/hub/(components)/widgets/(components)/WidgetSkeleton'
import {
  defaultChartMetrics,
  newOverviewChart,
} from '@/app/hub/(components)/widgets/overview/defaultChartMetrics'
import { OverviewChartWidgetConnected } from '@/app/hub/(components)/widgets/overview/OverviewChartWidgetConnected'
import { TrafficComparison } from '@/app/hub/(components)/widgets/overview/TrafficComparison'
import { boardItem } from '@/app/hub/(components)/widgets/renderers/WidgetTile'
import { useDashboard } from '@/contexts/DashboardContext'
import { useCreateView } from '@/hooks/useCreateView'
import type { Project } from '@/types/project'
import { ProjectKeyNumbers } from './ProjectKeyNumbers'
import { ProjectMainBlocks } from './ProjectMainBlocks'
import { useProjectView } from './useProjectView'
import { Button } from '@/components/ui/button'
import { Pressable } from '@/components/ui/Pressable'

export function ProjectView({ project }: { project: Project }) {
  const {
    loading,
    subFolders,
    isRange,
    dateFrom,
    dateTo,
    periodEnd,
    bucketSize,
    tz,
    chartView,
    boardViews,
    handleUntrack,
    handlePin,
    handleConnectionAssigned,
    handleReorder,
    openFolder,
    foldersCtx,
  } = useProjectView(project, null)
  const createView = useCreateView(project.id)
  const range = { projectId: project.id, dateFrom, dateTo }

  // A new widget lands at the bottom of the page: go and show it.
  const ownWidgetsRef = useRef<HTMLDivElement>(null)
  const widgetCount = useRef<number | null>(null)
  useEffect(() => {
    if (loading) return
    if (widgetCount.current !== null && boardViews.length > widgetCount.current) {
      const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches
      ownWidgetsRef.current?.scrollIntoView({ block: 'start', behavior: still ? 'auto' : 'smooth' })
    }
    widgetCount.current = boardViews.length
  }, [loading, boardViews.length])

  return (
    <PageBody title="Overview" split onCreateView={createView}>
      <PageSheet className="@container md:py-5 lg:py-6">
        <ProjectKeyNumbers range={{ ...range, bucketSize }} />
      </PageSheet>

      <PageSheet className="@container">
        <div className="grid grid-cols-1 gap-6 @4xl:grid-cols-[minmax(0,1fr)_320px] @4xl:gap-8">
          <div className="min-w-0">
            {loading ? (
              <SkeletonBlock className="h-[460px] w-full rounded-[20px]" />
            ) : chartView ? (
              <WidgetTileBoundary resetKeys={[chartView.id, dateFrom, periodEnd]}>
                <OverviewChartWidgetConnected
                  view={chartView}
                  dateFrom={dateFrom}
                  // The whole period: days still to come are empty columns.
                  dateTo={periodEnd}
                  bucketSize={bucketSize}
                />
              </WidgetTileBoundary>
            ) : (
              <MissingChart projectId={project.id} />
            )}
          </div>
          {/* As tall as the graph, however many rows it has. */}
          <div className="relative h-[420px] min-w-0 @4xl:h-auto">
            <div className="absolute inset-0">
              <TrafficComparison range={range} />
            </div>
          </div>
        </div>
      </PageSheet>

      <ProjectMainBlocks range={range} />

      <div ref={ownWidgetsRef} className="mx-auto w-full max-w-[1200px] shrink-0 scroll-mt-4">
        <PageSheet className="flex flex-col gap-5">
          <h2 className="text-base font-semibold text-foreground">Your widgets</h2>
          {/* Folders are on their way out: only projects that have some still see them. */}
          {subFolders.length > 0 && (
            <FoldersView
              folders={subFolders}
              onDeleteFolder={foldersCtx.deleteFolder}
              onRenameFolder={foldersCtx.renameFolder}
              onCreateSubfolder={foldersCtx.openModal}
              onFolderClick={openFolder}
            />
          )}
          {loading ? (
            <SkeletonBlock className="h-[140px] w-full rounded-[20px]" />
          ) : boardViews.length > 0 ? (
            <WidgetBoard
              sortable
              onReorder={handleReorder}
              items={boardViews.map(widget =>
                boardItem({
                  widget,
                  dateFrom,
                  dateTo,
                  bucketSize,
                  tz,
                  isRange,
                  onUntrack: handleUntrack,
                  onPin: handlePin,
                  onConnectionAssigned: handleConnectionAssigned,
                }),
              )}
            />
          ) : (
            <p className="text-sm text-muted-foreground">
              Anything else you want to keep an eye on goes here.{' '}
              <Pressable
                press="none"
                onClick={createView}
                className="rounded-sm font-semibold text-foreground underline decoration-foreground/25 underline-offset-[3px] transition-colors hover:decoration-foreground"
              >
                Add a view
              </Pressable>
            </p>
          )}
        </PageSheet>
      </div>
    </PageBody>
  )
}

/** The graph could be removed before this page had a fixed place for it. */
function MissingChart({ projectId }: { projectId: string }) {
  const { widgets, connections } = useDashboard()
  const [adding, setAdding] = useState(false)

  const add = async () => {
    setAdding(true)
    await widgets.createWidgets([
      newOverviewChart(projectId, defaultChartMetrics(connections.connections, projectId)),
    ])
    setAdding(false)
  }

  return (
    <div className="flex h-full min-h-[320px] flex-col items-center justify-center gap-4 rounded-[20px] bg-surface p-6 text-center">
      <p className="text-sm text-muted-foreground">The graph was removed from this project.</p>
      <Button size="xl" pill onClick={() => void add()} disabled={adding} className="font-semibold">
        {adding ? 'Adding…' : 'Bring it back'}
      </Button>
    </div>
  )
}
