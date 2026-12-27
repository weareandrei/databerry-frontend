'use client'

import { useCallback } from 'react'
import { useDashboard } from '@/contexts/DashboardContext'
import type { HubPanel } from '@/types/hubPanel'
import { useHubPanel } from './useHubPanel'
import { usePlanLimits } from './usePlanLimits'

/** Opens "Add a view" for a project, unless its plan has no room for another. */
export function useCreateView(projectId: string | null, folderId: string | null = null) {
  const panel = useHubPanel()
  const { widgets } = useDashboard()
  const { enforceViewLimit } = usePlanLimits()

  return useCallback(() => {
    if (!projectId) return
    const count = widgets.widgets.filter(v => v.projectId === projectId).length
    if (!enforceViewLimit(count)) return
    const next: HubPanel = { kind: 'view', projectId, folderId }
    panel.open(next)
  }, [projectId, folderId, widgets.widgets, enforceViewLimit, panel])
}
