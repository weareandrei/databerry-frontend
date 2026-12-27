'use client'

import { useDashboard } from '@/contexts/DashboardContext'
import type { Project } from '@/types/project'

export function useProject(projectId: string | null | undefined): Project | null {
  const { projects } = useDashboard()
  return projects.projects.find(p => p.id === projectId) ?? null
}
