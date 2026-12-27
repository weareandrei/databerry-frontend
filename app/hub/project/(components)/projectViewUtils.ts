import type { Folder } from '@/types/folder'
import type { Project } from '@/types/project'
import type { Widget } from '@/types/widget'

/** A project goes by its website, or its name without one. */
export function projectDisplayLabel(project: Project): string {
  const url = project.websiteUrl?.trim()
  if (url) {
    const withScheme = /^https?:\/\//i.test(url) ? url : `https://${url}`
    try {
      const host = new URL(withScheme).host.replace(/^www\./i, '')
      if (host) return host
    } catch {
      // fall through to name
    }
  }
  return project.name
}

/** Overview's own graph and its sources: they have a fixed place on the page. */
export function isOverviewWidgetType(type: Widget['type']): boolean {
  return type === 'project_overview' || type === 'project_overview_sources'
}

/** Where a folder's back link goes: the folder around it, or the project. */
export function getProjectBackPath(projectId: string, folder: Folder | null): string {
  const base = `/hub/project/${projectId}`
  return folder?.parentId ? `${base}/folder/${folder.parentId}` : base
}
