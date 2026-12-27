'use client'

/** The bottom bar with the demo's projects, dates and actions. */

import {
  ArrowsClockwise,
  CardsThree,
  CreditCard,
  Gear,
  PencilSimple,
  SignOut,
  Trash,
} from '@phosphor-icons/react'
import {
  BottomBar,
  type BottomBarAction,
} from '@/app/hub/(components)/navigation/islands/BottomBar'
import { TODAY_ISO } from './context/demoDate'
import { useDemoContext } from './context/DemoContext'
import { demoProjectLabel } from './demoProjectUtils'

const UNSUPPORTED = "This feature isn't available in the demo."

export function DemoBottomIsland({
  showDates,
  actions,
  activeActionId,
}: {
  showDates: boolean
  actions: readonly BottomBarAction[]
  activeActionId: string | null
}) {
  const demo = useDemoContext()
  const { projects, currentProjectId, pageOpen, goToPage, globalDate } = demo
  const project = projects.find(p => p.id === currentProjectId) ?? null
  const unsupported = () => demo.showNotice(UNSUPPORTED)

  return (
    <BottomBar
      projects={{
        projects: projects.map(p => ({
          id: p.id,
          label: demoProjectLabel(p),
          websiteUrl: p.websiteUrl ?? null,
          logoSrc: p.logoSrc ?? undefined,
        })),
        activeId: currentProjectId,
        // Switching project keeps you on the same page.
        onSelect: id => goToPage(pageOpen === 'home' ? 'overview' : pageOpen, id),
        onAll: () => goToPage('home'),
        onNew: unsupported,
      }}
      dates={{
        period: globalDate.period,
        from: globalDate.from,
        periodEnd: globalDate.periodEnd,
        atEnd: globalDate.periodEnd >= TODAY_ISO,
        onShift: demo.shiftGlobalPeriod,
        onPeriod: demo.setGlobalPeriod,
      }}
      showDates={showDates}
      actions={actions}
      activeActionId={activeActionId}
      menu={[
        project
          ? [
              { label: 'Refresh all', icon: ArrowsClockwise, run: unsupported },
              {
                label: 'Edit project',
                icon: PencilSimple,
                run: () => {
                  const next = window.prompt('Rename project', project.name)?.trim()
                  if (next) demo.renameProject(project.id, next)
                },
              },
            ]
          : [],
        [
          // With a project open these two are in the left menu.
          ...(project
            ? []
            : [
                { label: 'Connections', icon: CardsThree, run: () => goToPage('connections') },
                { label: 'Settings', icon: Gear, run: unsupported },
              ]),
          { label: 'Subscription', icon: CreditCard, run: unsupported },
          { label: 'Sign out', icon: SignOut, run: unsupported },
        ],
        project
          ? [
              {
                label: 'Delete project',
                icon: Trash,
                destructive: true,
                run: () => {
                  if (window.confirm(`Delete "${project.name}"? This removes its views.`))
                    demo.deleteProject(project.id)
                },
              },
            ]
          : [],
      ]}
    />
  )
}
