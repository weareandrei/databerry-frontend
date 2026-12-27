'use client'

/** Home: the pinned widgets, each project's under its name, straight on the page like the graphs above. */

import { useMemo } from 'react'
import { useSelector } from 'react-redux'
import { PageSheet } from '@/app/hub/(components)/layout/PageBody'
import { WidgetBoard } from '@/app/hub/(components)/widgets/(components)/WidgetBoard'
import { boardItem } from '@/app/hub/(components)/widgets/renderers/WidgetTile'
import { ProjectLink } from '@/app/hub/home/(components)/ProjectLink'
import { useStripeSyncOnMount } from '@/lib/hooks/useStripeSyncOnMount'
import type { RootState } from '@/store'
import type { Project } from '@/types/project'
import type { Widget } from '@/types/widget'
import { currentPeriod, todayIn } from '@/utils/dateHelpers'
import { BUCKET_OF_PERIOD } from '@/types/dates'

export function PinnedWidgetsView({
  pins,
  projects,
  onUnpin,
  onConnectionAssigned,
}: {
  pins: Widget[]
  projects: Project[]
  onUnpin: (id: string) => void
  onConnectionAssigned?: (updated: Widget) => void
}) {
  const { globalDateFrom, globalDateTo, globalPeriodEnd, globalPeriod, globalTimeZone } = useSelector(
    (s: RootState) => s.ui,
  )
  const globalBucketSize = BUCKET_OF_PERIOD[globalPeriod]
  // Pinned Stripe widgets get fresh numbers as soon as Home opens.
  useStripeSyncOnMount(pins)

  const sections = useMemo(
    () =>
      projects
        .map(project => ({ project, pins: pins.filter(p => p.projectId === project.id) }))
        .filter(s => s.pins.length > 0),
    [pins, projects],
  )
  const current = currentPeriod(globalPeriod, todayIn(globalTimeZone))
  const isRange = globalDateFrom !== current.from || globalPeriodEnd !== current.to

  return (
    <PageSheet>
      <h2 className="sr-only">Pinned widgets</h2>
      <ul className="flex flex-col gap-8">
        {sections.map(({ project, pins: projectPins }) => (
          <li key={project.id} className="flex min-w-0 flex-col gap-5">
            <ProjectLink project={project} />
            {/* Widgets keep their own 16px inside: pulled out by as much, their content lines up with the name. */}
            <div className="-mx-4">
              <WidgetBoard
                items={projectPins.map(pin =>
                  boardItem({
                    // A pin always is one, also while its own record catches up.
                    widget: pin.isPinned ? pin : { ...pin, isPinned: true },
                    dateFrom: globalDateFrom,
                    dateTo: globalDateTo,
                    bucketSize: globalBucketSize,
                    tz: globalTimeZone,
                    isRange,
                    onPin: onUnpin,
                    onConnectionAssigned,
                    chromeless: true,
                  }),
                )}
              />
            </div>
          </li>
        ))}
      </ul>
    </PageSheet>
  )
}
