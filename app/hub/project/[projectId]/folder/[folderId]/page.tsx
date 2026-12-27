'use client'

/** A folder that's gone, or belongs to another project, leads back to the project. */

import { useEffect } from 'react'
import { useParams, useRouter } from 'next/navigation'
import { FolderView } from '@/app/hub/project/(components)/FolderView'
import { useDashboard } from '@/contexts/DashboardContext'
import { useProject } from '@/hooks/useProject'

export default function ProjectFolderPage() {
  const { projectId, folderId } = useParams<{ projectId: string; folderId: string }>()
  const router = useRouter()
  const { folders: foldersCtx } = useDashboard()

  const project = useProject(projectId)
  const folder = foldersCtx.folders.find(f => f.id === folderId && f.projectId === projectId)
  const invalid = !foldersCtx.loading && !folder

  useEffect(() => {
    if (invalid) router.replace(`/hub/project/${projectId}`)
  }, [invalid, router, projectId])

  return project && folder ? <FolderView key={folder.id} project={project} folder={folder} /> : null
}
