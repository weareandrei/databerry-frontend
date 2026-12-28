'use client'

/** The bottom bar with this account's projects, the shared dates and the page's action. */

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import {
  ArrowsClockwise,
  CardsThree,
  CreditCard,
  Gear,
  Lightbulb,
  PencilSimple,
  SignOut,
  Trash,
} from '@phosphor-icons/react'
import { SuggestFeatureDialog } from '@/app/hub/(components)/feedback/SuggestFeature'
import { DeleteProjectDialog } from '@/app/hub/project/(components)/DeleteProjectDialog'
import { EditProjectDialog } from '@/app/hub/project/(components)/EditProjectDialog'
import { projectDisplayLabel } from '@/app/hub/project/(components)/projectViewUtils'
import { useAuth } from '@/contexts/AuthContext'
import { useDashboard } from '@/contexts/DashboardContext'
import { useCreateView } from '@/hooks/useCreateView'
import { useGlobalDates } from '@/hooks/useGlobalDates'
import { useHubPanel } from '@/hooks/useHubPanel'
import { projectPagePath, useHubRoute, type HubPage } from '@/hooks/useHubRoute'
import { usePlanLimits } from '@/hooks/usePlanLimits'
import { broadcastNewChat } from '@/lib/newChatBus'
import { broadcastViewRefresh } from '@/lib/viewRefreshBus'
import type { Project } from '@/types/project'
import { BottomBar } from './islands/BottomBar'

const PAGES_WITH_DATES: ReadonlySet<HubPage> = new Set<HubPage>([
  'home',
  'overview',
  'folder',
  'campaigns',
  'timeline',
])

const PAGE_ACTION: Partial<Record<HubPage, string>> = {
  home: 'project',
  overview: 'view',
  folder: 'view',
  agent: 'chat',
}

export function HubBottomBar({ project }: { project: Project | null }) {
  const router = useRouter()
  const { page, folderId } = useHubRoute()
  const { projects: projectsCtx } = useDashboard()
  const { signOut } = useAuth()
  const { enforceProjectLimit } = usePlanLimits()
  const dates = useGlobalDates()
  const panel = useHubPanel()
  const createView = useCreateView(project?.id ?? null, folderId)
  const [dialog, setDialog] = useState<'edit' | 'delete' | 'suggest' | null>(null)
  const closeDialog = (open: boolean) => !open && setDialog(null)

  const createProject = () => {
    if (enforceProjectLimit()) projectsCtx.openModal()
  }
  const openConnections = () =>
    panel.open({ kind: 'connections', projectId: project?.id ?? null })

  return (
    <>
      <BottomBar
        projects={{
          projects: projectsCtx.projects.map(p => ({
            id: p.id,
            label: projectDisplayLabel(p),
            websiteUrl: p.websiteUrl ?? null,
          })),
          activeId: project?.id ?? null,
          // Switching project keeps you on the same page.
          onSelect: id => router.push(projectPagePath(id, page)),
          onAll: () => router.push('/hub/home'),
          onNew: createProject,
        }}
        dates={dates}
        showDates={PAGES_WITH_DATES.has(page)}
        actions={[
          { id: 'project', label: 'New project', run: createProject },
          { id: 'view', label: 'Create view', run: createView },
          { id: 'chat', label: 'New chat', run: broadcastNewChat },
        ]}
        activeActionId={PAGE_ACTION[page] ?? null}
        menu={[
          project
            ? [
                { label: 'Refresh all', icon: ArrowsClockwise, run: broadcastViewRefresh },
                { label: 'Edit project', icon: PencilSimple, run: () => setDialog('edit') },
              ]
            : [],
          [
            // Always here: the left menu that also has them only shows on wide screens.
            { label: 'Connections', icon: CardsThree, run: openConnections },
            { label: 'Settings', icon: Gear, run: () => router.push('/hub/settings') },
            {
              label: 'Subscription',
              icon: CreditCard,
              run: () => router.push('/hub/settings#subscription'),
            },
            { label: 'Suggest a feature', icon: Lightbulb, run: () => setDialog('suggest') },
            { label: 'Sign out', icon: SignOut, run: () => void signOut() },
          ],
          project
            ? [
                {
                  label: 'Delete project',
                  icon: Trash,
                  destructive: true,
                  run: () => setDialog('delete'),
                },
              ]
            : [],
        ]}
      />

      <SuggestFeatureDialog open={dialog === 'suggest'} onOpenChange={closeDialog} />
      {project && (
        <>
          <EditProjectDialog
            project={project}
            open={dialog === 'edit'}
            onOpenChange={closeDialog}
            onSave={patch => projectsCtx.editProject(project.id, patch)}
          />
          <DeleteProjectDialog
            project={project}
            open={dialog === 'delete'}
            onOpenChange={closeDialog}
            onDelete={async () => {
              await projectsCtx.deleteProject(project.id)
              router.replace('/hub/home')
            }}
          />
        </>
      )}
    </>
  )
}
