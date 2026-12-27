'use client'

/**
 * What surrounds every dashboard page: the logo, a project's menu, the
 * bottom bar and the dialog it grows into. They lie over the page and take
 * no room of their own. On a phone there's a bar at the top instead.
 */

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { useSelector } from 'react-redux'
import { Gear } from '@phosphor-icons/react'
import { MobileTopBar } from '@/app/hub/(components)/mobile/MobileTopBar/MobileTopBar'
import { HubPanelContent, hubPanelTitle } from '@/app/hub/(components)/panel/HubPanelContent'
import { useHubPanel } from '@/hooks/useHubPanel'
import { projectPagePath, useHubRoute, type HubPage } from '@/hooks/useHubRoute'
import { useProject } from '@/hooks/useProject'
import type { RootState } from '@/store'
import { HubBottomBar } from './HubBottomBar'
import { MorphIsland } from './islands/MorphIsland'
import { CircleIsland, LogoIsland, SideIsland } from './islands/SideIsland'
import { PROJECT_NAV, PROJECT_NAV_FOOTER } from './projectNav'

export function HubShell({ children }: { children: React.ReactNode }) {
  const router = useRouter()
  const { page, projectId } = useHubRoute()
  const project = useProject(projectId)
  const panel = useSelector((s: RootState) => s.ui.panel)
  const { open: openPanel, close: closePanel } = useHubPanel()
  const [frame, setFrame] = useState<HTMLElement | null>(null)
  // Something typed that a stray click shouldn't throw away.
  const [unsaved, setUnsaved] = useState(false)

  return (
    <div
      ref={setFrame}
      className="relative flex h-dvh overflow-hidden bg-surface text-left font-sans"
    >
      <div inert={panel !== null} className="dashboard flex h-full w-full overflow-hidden">
        <div className="flex h-full min-w-0 flex-1 flex-col overflow-hidden bg-surface pt-[60px] lg:pt-0">
          <MobileTopBar />
          {children}
        </div>
      </div>

      <div className="absolute top-4 left-4 z-40 hidden lg:block">
        <LogoIsland onHome={page === 'home' ? undefined : () => router.push('/hub/home')} />
      </div>
      {project ? (
        <div className="absolute top-1/2 left-4 z-40 hidden -translate-y-1/2 lg:block">
          <SideIsland
            items={PROJECT_NAV}
            footerItems={PROJECT_NAV_FOOTER}
            activeId={
              panel?.kind === 'connections' ? 'connections' : page === 'folder' ? 'overview' : page
            }
            onSelect={id => {
              if (id === 'connections') openPanel({ kind: 'connections', projectId: project.id })
              else if (id === 'settings') router.push('/hub/settings')
              else router.push(projectPagePath(project.id, id as HubPage))
            }}
          />
        </div>
      ) : (
        // In a project, settings are in the menu.
        <div className="absolute bottom-4 left-4 z-40 hidden lg:block">
          <CircleIsland label="Settings" onClick={() => router.push('/hub/settings')}>
            <Gear size={20} weight={page === 'settings' ? 'fill' : 'regular'} aria-hidden />
          </CircleIsland>
        </div>
      )}

      <MorphIsland
        frame={frame}
        open={panel !== null}
        onClose={closePanel}
        keepOpen={unsaved}
        label={panel ? hubPanelTitle(panel) : ''}
        bar={<HubBottomBar project={project} />}
      >
        {panel && (
          <HubPanelContent
            key={JSON.stringify(panel)}
            panel={panel}
            page={page}
            onUnsavedChange={setUnsaved}
          />
        )}
      </MorphIsland>
    </div>
  )
}
