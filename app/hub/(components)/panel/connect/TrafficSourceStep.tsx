'use client'

/**
 * Which Google Analytics or PostHog connection counts a project's visitors.
 * Picking one moves it to the project; without one, connect one here.
 */

import { useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { TOOLS } from '@/constants/tools'
import { useDashboard } from '@/contexts/DashboardContext'
import { usePlanLimits } from '@/hooks/usePlanLimits'
import { viewDataKeys } from '@/lib/queries/viewData'
import { cn } from '@/lib/utils'
import {
  ConnectToolRow,
  PanelRow,
  PANEL_SCROLL,
  PanelHeading,
  PanelLogo,
  PanelRowText,
} from '../PanelParts'
import type { HubPanelStep } from '../hubPanelSteps'

/** What the overview can count visitors with; the backend picks from these too. */
const TRAFFIC_TYPES: readonly string[] = ['google_analytics', 'posthog']

export function TrafficSourceStep({
  projectId,
  go,
  onDone,
}: {
  projectId: string
  go: (step: HubPanelStep) => void
  onDone: () => void
}) {
  const queryClient = useQueryClient()
  const { connections, projects } = useDashboard()
  const { enforceConnectionLimit } = usePlanLimits()
  const [linking, setLinking] = useState<string | null>(null)
  const eligible = connections.connections.filter(c => TRAFFIC_TYPES.includes(c.type))
  const projectName = (id: string) => projects.projects.find(p => p.id === id)?.name ?? 'Another project'

  const link = async (connectionId: string) => {
    if (linking) return
    setLinking(connectionId)
    try {
      await connections.reassignProject(connectionId, projectId)
      // Every number that counts visitors changes.
      void queryClient.invalidateQueries({ queryKey: viewDataKeys.all })
      toast.success(`Now counting visitors for ${projectName(projectId)}`)
      onDone()
    } catch {
      toast.error('Couldn’t move that connection. Try again.')
    } finally {
      setLinking(null)
    }
  }

  return (
    <div className={cn(PANEL_SCROLL, 'flex flex-col gap-8 pt-2')}>
      {eligible.length > 0 && (
        <section>
          <p className="pb-3.5 text-[13px] leading-snug text-pretty text-white/60">
            Pick the one that counts visitors for {projectName(projectId)}. It moves to this project.
          </p>
          <ul className="flex flex-col gap-3">
            {eligible.map(c => {
              const here = c.projectId === projectId
              return (
                <li key={c.id}>
                  <PanelRow
                    disabled={here || !!linking}
                    onClick={() => void link(c.id)}
                  >
                    <PanelLogo type={c.type} />
                    <PanelRowText
                      title={c.name}
                      note={
                        here
                          ? 'Already in this project'
                          : linking === c.id
                            ? 'Moving…'
                            : c.projectId
                              ? projectName(c.projectId)
                              : 'Shared by all projects'
                      }
                    />
                  </PanelRow>
                </li>
              )
            })}
          </ul>
        </section>
      )}
      <section>
        <PanelHeading>{eligible.length > 0 ? 'Or connect another' : 'Connect one to count visitors'}</PanelHeading>
        <ul className="flex flex-col gap-3">
          {TOOLS.filter(t => TRAFFIC_TYPES.includes(t.type)).map(tool => (
            <li key={tool.type}>
              <ConnectToolRow
                tool={tool}
                onClick={() => {
                  if (enforceConnectionLimit(tool.type)) go({ id: 'connect', tool })
                }}
              />
            </li>
          ))}
        </ul>
      </section>
    </div>
  )
}
