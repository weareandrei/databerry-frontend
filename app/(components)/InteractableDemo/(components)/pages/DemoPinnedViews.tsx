'use client'

import { WidgetBoard } from '@/app/hub/(components)/widgets/(components)/WidgetBoard'
import { useDemoContext } from '../context/DemoContext'
import { DemoLiveValueWidget } from '../DemoLiveValueWidget'
import { DemoProjectLink } from './DemoHomeProjects'
import { PageSheet } from '@/app/hub/(components)/layout/PageBody'

/** Each project's name with its pinned views in a grey panel below, one project under the other. */
export function DemoPinnedViews() {
  const { views, projects, togglePin, reorderViews } = useDemoContext()
  const pinsOf = (projectId: string) =>
    views.filter(
      v =>
        v.projectId === projectId &&
        v.pinned &&
        v.kind !== 'overview-chart' &&
        v.kind !== 'overview-sources',
    )
  const withPins = projects.filter(p => pinsOf(p.id).length > 0)

  return (
    <PageSheet>
      <h2 className="sr-only">Pinned views</h2>
      {withPins.length > 0 ? (
        <ul className="flex flex-col gap-8">
          {withPins.map(project => (
            <li key={project.id} className="flex min-w-0 flex-col gap-5">
              <div>
                <DemoProjectLink project={project} />
              </div>
              <div className="-mx-4">
                <WidgetBoard
                  sortable
                  onReorder={reorderViews}
                  items={pinsOf(project.id).map(v => ({
                    id: v.id,
                    kind: v.kind === 'value' ? 'stat' : 'half',
                    node: <DemoLiveValueWidget view={v} onPin={() => togglePin(v.id)} chromeless />,
                  }))}
                />
              </div>
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-sm text-muted-foreground">
          Pin a view inside a project and it shows up here.
        </p>
      )}
    </PageSheet>
  )
}
