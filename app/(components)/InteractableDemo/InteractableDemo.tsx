'use client'

/**
 * Root of the interactable demo. Mounts the `DemoProvider` (single
 * source of truth for demo state) + the page-switch that picks the
 * right body for the current `pageOpen`.
 */

import { useEffect, useState } from 'react'
import { Gear, Warning, X } from '@phosphor-icons/react'
import { DemoProvider, useDemoContext } from './(components)/context/DemoContext'
import { DemoErrorBoundary } from './(components)/DemoErrorBoundary'
import { DemoBottomIsland } from './(components)/DemoBottomIsland'
import { DemoCampaignsPage } from './(components)/pages/DemoCampaignsPage'
import { PAGE_SHEET } from '@/app/hub/(components)/layout/PageBody'
import { DemoUsersPage } from './(components)/pages/DemoUsersPage'
import { cn } from '@/lib/utils'
import { Pressable } from '@/components/ui/Pressable'
import { MorphIsland } from '@/app/hub/(components)/navigation/islands/MorphIsland'
import { CircleIsland, LogoIsland, SideIsland } from '@/app/hub/(components)/navigation/islands/SideIsland'
import { PROJECT_NAV, PROJECT_NAV_FOOTER } from '@/app/hub/(components)/navigation/projectNav'
import type { DemoPage } from './(components)/context/DemoContext'
import { DemoMobileTopBar } from './(components)/DemoMobileTopBar'
import { DemoAgentBody } from './(components)/DemoAgentBody'
import { DemoProjectView } from './(components)/projects/DemoProjectView'
import { DemoHomePage } from './(components)/pages/DemoHomePage'
import { DemoIslandPanel, panelTitle } from './(components)/panel/DemoIslandPanel'
import { DemoSelectProjectHint } from './(components)/DemoSelectProjectHint'
import { demoProjectLabel } from './(components)/demoProjectUtils'

const DEMO_UNSUPPORTED_NOTICE = "This feature isn't available in the demo."
const NOTICE_DURATION_MS = 3500

/** Pages that make no sense without a project. */
const PROJECT_ONLY: ReadonlySet<DemoPage> = new Set<DemoPage>([
  'overview',
  'campaigns',
  'users',
])

const PAGE_NAME: Record<DemoPage, string> = {
  home: 'Home',
  overview: 'Overview',
  campaigns: 'Campaigns',
  users: 'Users',
  agent: 'Ask agent',
  connections: 'Connections',
}

/** The bottom island's main button, per page. */
const PAGE_ACTION: Partial<Record<DemoPage, string>> = {
  home: 'project',
  overview: 'view',
  agent: 'chat',
}
const PAGES_WITH_DATES: ReadonlySet<DemoPage> = new Set<DemoPage>(['home', 'overview', 'campaigns'])

const InteractableDemo = () => {
  return (
    <DemoProvider>
      <DemoContent />
    </DemoProvider>
  )
}

export default InteractableDemo

const DemoContent = () => {
  const {
    pageOpen,
    currentProjectId,
    projects,
    showNotice,
    goToPage,
    panel,
    openPanel,
    closePanel,
    clearChat,
  } = useDemoContext()
  const project = currentProjectId
    ? projects.find(p => p.id === currentProjectId) ?? null
    : null
  const [hasInteracted, setHasInteracted] = useState(false)
  // What the panel has to fit in.
  const [frame, setFrame] = useState<HTMLElement | null>(null)

  useEffect(() => {
    if (PROJECT_ONLY.has(pageOpen) && !project) {
      goToPage('home')
    }
  }, [pageOpen, project, goToPage])

  return (
    <div
      ref={setFrame}
      className="relative overflow-hidden flex h-full text-left font-sans bg-surface"
      onPointerDownCapture={() => {
        if (!hasInteracted) setHasInteracted(true)
      }}
    >
      <DemoSelectProjectHint hasInteracted={hasInteracted} />
      <div inert={panel !== null} className="dashboard flex h-full w-full overflow-hidden">
        <DemoErrorBoundary onError={() => showNotice(DEMO_UNSUPPORTED_NOTICE)}>
          <div className="flex h-full min-w-0 flex-1 flex-col overflow-hidden bg-surface pt-[60px] lg:pt-0">
            {pageOpen === 'home' && <DemoHomePage />}

            {pageOpen !== 'home' &&
              (project ? (
                <DemoMobileTopBar
                  variant="project"
                  projectName={demoProjectLabel(project)}
                  projectWebsiteUrl={project.websiteUrl}
                  projectLogoSrc={project.logoSrc}
                />
              ) : (
                <DemoMobileTopBar variant="page" title={PAGE_NAME[pageOpen]} />
              ))}

            {pageOpen === 'overview' && project && (
              <>
                <DemoProjectView
                  key={project.id}
                  project={project}
                  onCreateView={() => openPanel({ kind: 'view' })}
                />
              </>
            )}

            {pageOpen === 'campaigns' && project && <DemoCampaignsPage />}
            {pageOpen === 'users' && project && <DemoUsersPage />}

            {pageOpen === 'agent' && (
              <div
                className="flex min-h-0 flex-1 flex-col p-2 md:p-3 lg:px-[88px] lg:py-4"
              >
                {/* The chat box sits at the bottom: keep it clear of what floats there. */}
                <div
                  className={cn(
                    PAGE_SHEET,
                    'flex min-h-0 flex-1 flex-col overflow-hidden pb-[60px] lg:pt-4 lg:pb-[76px]',
                  )}
                >
                  <DemoAgentBody />
                </div>
              </div>
            )}

          </div>
        </DemoErrorBoundary>
      </div>

      {/* The islands lie over the page and take no room of their own. */}
      <div className="absolute top-4 left-4 z-40 hidden lg:block">
        <LogoIsland onHome={pageOpen === 'home' ? undefined : () => goToPage('home')} />
      </div>
      {/* In a project, settings are in the menu. */}
      {!project && (
        <div className="absolute bottom-4 left-4 z-40 hidden lg:block">
          <CircleIsland label="Settings" onClick={() => showNotice(DEMO_UNSUPPORTED_NOTICE)}>
            <Gear size={20} aria-hidden />
          </CircleIsland>
        </div>
      )}
      {project && (
        <div className="absolute top-1/2 left-4 z-40 hidden -translate-y-1/2 lg:block">
          <SideIsland
            items={PROJECT_NAV}
            footerItems={PROJECT_NAV_FOOTER}
            activeId={panel?.kind === 'connections' ? 'connections' : pageOpen}
            onSelect={id =>
              id === 'settings'
                ? showNotice(DEMO_UNSUPPORTED_NOTICE)
                : goToPage(id as DemoPage, project.id)
            }
          />
        </div>
      )}
      <MorphIsland
        frame={frame}
        open={panel !== null}
        onClose={closePanel}
        label={panel ? panelTitle(panel) : ''}
        bar={
          <DemoBottomIsland
            showDates={PAGES_WITH_DATES.has(pageOpen)}
            activeActionId={PAGE_ACTION[pageOpen] ?? null}
            actions={[
              { id: 'project', label: 'New project', run: () => showNotice(DEMO_UNSUPPORTED_NOTICE) },
              { id: 'view', label: 'Create view', run: () => openPanel({ kind: 'view' }) },
              { id: 'chat', label: 'New chat', run: clearChat },
            ]}
          />
        }
      >
        {panel && <DemoIslandPanel key={JSON.stringify(panel)} panel={panel} pageName={PAGE_NAME[pageOpen]} />}
      </MorphIsland>

      <DemoNotice />
    </div>
  )
}

const DemoNotice = () => {
  const { notice, dismissNotice } = useDemoContext()

  useEffect(() => {
    if (!notice) return
    const timer = setTimeout(dismissNotice, NOTICE_DURATION_MS)
    return () => clearTimeout(timer)
  }, [notice, dismissNotice])

  if (!notice) return null

  return (
    <div
      role="status"
      aria-live="polite"
      className="absolute bottom-3 lg:bottom-[88px] left-1/2 -translate-x-1/2 z-50 max-w-sm w-[calc(100%-1.5rem)] pointer-events-auto"
    >
      <div className="flex items-center gap-2.5 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2.5 shadow-lg">
        <Warning size={14} weight="bold" className="shrink-0 text-amber-700" />
        <p className="flex-1 text-xs font-medium text-amber-900">{notice}</p>
        <Pressable
          onClick={dismissNotice}
          aria-label="Dismiss notice"
          className="shrink-0 -mr-1 flex items-center justify-center w-5 h-5 rounded text-amber-700 hover:text-amber-900 hover:bg-amber-100"
        >
          <X size={12} weight="bold" />
        </Pressable>
      </div>
    </div>
  )
}
