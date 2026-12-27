'use client'

/** The menu behind the phone's top bar: the project, its pages, the account. */

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import {
  CardsThree,
  ChatsTeardrop,
  CreditCard,
  Gear,
  House,
  Plus,
  SignOut,
  SquaresFour,
} from '@phosphor-icons/react'
import { agentChatPath } from '@/app/hub/agent-chat/agentChatLinks'
import { PROJECT_NAV } from '@/app/hub/(components)/navigation/projectNav'
import { projectDisplayLabel } from '@/app/hub/project/(components)/projectViewUtils'
import { useAuth } from '@/contexts/AuthContext'
import { useDashboard } from '@/contexts/DashboardContext'
import { useHubPanel } from '@/hooks/useHubPanel'
import { projectPagePath, useHubRoute } from '@/hooks/useHubRoute'
import { usePlanLimits } from '@/hooks/usePlanLimits'
import { useProject } from '@/hooks/useProject'
import { openTierPicker } from '@/hooks/useTierPicker'
import { cn } from '@/lib/utils'
import { MenuCheck, MenuList, MenuProjectLogo, MenuRow } from './MenuParts'
import { PANEL_SCROLL, PanelNote, PanelRowCaret } from './PanelParts'
import type { HubPanelStep } from './hubPanelSteps'

export function MenuStep({ go, onClose }: { go: (step: HubPanelStep) => void; onClose: () => void }) {
  const router = useRouter()
  const { signOut } = useAuth()
  const panel = useHubPanel()
  const { page, projectId } = useHubRoute()
  const project = useProject(projectId)
  const [signingOut, setSigningOut] = useState(false)

  const to = (href: string) => {
    router.push(href)
    onClose()
  }

  const handleSignOut = async () => {
    if (signingOut) return
    setSigningOut(true)
    try {
      await signOut()
    } finally {
      setSigningOut(false)
      onClose()
    }
  }

  return (
    <div className={cn(PANEL_SCROLL, 'flex flex-col gap-4 pt-2')}>
      <MenuList label="Project">
        <MenuRow
          icon={
            project ? (
              <MenuProjectLogo websiteUrl={project.websiteUrl} />
            ) : (
              <SquaresFour size={18} aria-hidden />
            )
          }
          label={project ? projectDisplayLabel(project) : 'Pick a project'}
          onClick={() => go({ id: 'projects' })}
          trailing={<PanelRowCaret />}
        />
      </MenuList>

      <MenuList label="Pages">
        <MenuRow
          icon={<House size={18} weight={page === 'home' ? 'fill' : 'regular'} aria-hidden />}
          label={projectId ? 'All projects' : 'Home'}
          current={page === 'home'}
          onClick={() => to('/hub/home')}
        />
        {projectId ? (
          PROJECT_NAV.map(({ id, label, icon: Icon }) => (
            <MenuRow
              key={id}
              icon={<Icon size={18} weight={page === id ? 'fill' : 'regular'} aria-hidden />}
              label={label}
              current={page === id}
              onClick={() => to(projectPagePath(projectId, id))}
            />
          ))
        ) : (
          <MenuRow
            icon={<ChatsTeardrop size={18} weight={page === 'agent' ? 'fill' : 'regular'} aria-hidden />}
            label="Ask agent"
            current={page === 'agent'}
            onClick={() => to(agentChatPath(null))}
          />
        )}
        <MenuRow
          icon={<CardsThree size={18} weight={page === 'connections' ? 'fill' : 'regular'} aria-hidden />}
          label="Connections"
          current={page === 'connections'}
          onClick={() => panel.open({ kind: 'connections', projectId })}
        />
      </MenuList>

      <MenuList label="Account">
        <MenuRow
          icon={<Gear size={18} weight={page === 'settings' ? 'fill' : 'regular'} aria-hidden />}
          label="Settings"
          current={page === 'settings'}
          onClick={() => to('/hub/settings')}
        />
        <MenuRow
          icon={<CreditCard size={18} aria-hidden />}
          label="Subscription"
          onClick={() => {
            openTierPicker('mobile_menu')
            onClose()
          }}
        />
        <MenuRow
          icon={<SignOut size={18} aria-hidden />}
          label={signingOut ? 'Signing out…' : 'Sign out'}
          disabled={signingOut}
          onClick={() => void handleSignOut()}
        />
      </MenuList>
    </div>
  )
}

/** Every project, to switch to, and a new one. */
export function ProjectsStep({ onClose }: { onClose: () => void }) {
  const router = useRouter()
  const { projects: ctx } = useDashboard()
  const { enforceProjectLimit } = usePlanLimits()
  const { projectId } = useHubRoute()

  return (
    <div className={cn(PANEL_SCROLL, 'flex flex-col gap-4 pt-2')}>
      {ctx.projects.length === 0 ? (
        <PanelNote>No projects yet.</PanelNote>
      ) : (
        <MenuList label="Projects">
          {ctx.projects.map(p => (
            <MenuRow
              key={p.id}
              icon={<MenuProjectLogo websiteUrl={p.websiteUrl} />}
              label={projectDisplayLabel(p)}
              current={p.id === projectId}
              trailing={p.id === projectId && <MenuCheck />}
              onClick={() => {
                router.push(`/hub/project/${p.id}`)
                onClose()
              }}
            />
          ))}
        </MenuList>
      )}
      <MenuList>
        <MenuRow
          icon={<Plus size={18} weight="bold" aria-hidden />}
          label="New project"
          onClick={() => {
            if (!enforceProjectLimit()) return
            onClose()
            ctx.openModal()
          }}
        />
      </MenuList>
    </div>
  )
}
