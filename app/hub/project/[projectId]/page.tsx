'use client'

import { useParams } from 'next/navigation'
import { ProjectView } from '@/app/hub/project/(components)/ProjectView'
import { useProject } from '@/hooks/useProject'

export default function ProjectOverviewPage() {
  const project = useProject(useParams<{ projectId: string }>().projectId)
  return project && <ProjectView key={project.id} project={project} />
}
