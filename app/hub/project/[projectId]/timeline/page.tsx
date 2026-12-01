'use client'

/**
 * `/hub/project/[id]/timeline` — project-wide activity timeline: every
 * page visit, sign-up, payment and custom event in the selected date
 * range, as days (rows) × time of day (columns). See
 * `ProjectActivityTimeline`.
 */

import { useParams } from 'next/navigation'
import { ChartLineUp } from '@phosphor-icons/react'
import { useDashboard } from '@/contexts/DashboardContext'
import { ProjectPageShell } from '@/app/hub/project/(components)/ProjectPageShell'
import { ProjectActivityTimeline } from '@/app/hub/project/(components)/activity-timeline/ProjectActivityTimeline'

export default function ProjectTimelinePage() {
  const params = useParams()
  const projectId = params.projectId as string
  const { projects: projectsCtx } = useDashboard()
  const project = projectsCtx.projects.find(p => p.id === projectId)

  if (!project) return null

  return (
    <ProjectPageShell
      project={project}
      pageLabel="Timeline"
      pageIcon={ChartLineUp}
      showCreateViewButton={false}
      showDateSelect
    >
      <div className="flex flex-1 min-h-0 flex-col bg-white px-3 pb-4 pt-3 md:px-6">
        <ProjectActivityTimeline projectId={projectId} />
      </div>
    </ProjectPageShell>
  )
}
