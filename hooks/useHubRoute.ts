'use client'

import { useMemo } from 'react'
import { usePathname } from 'next/navigation'

export type HubPage =
  | 'home'
  | 'overview'
  | 'folder'
  | 'agent'
  | 'campaigns'
  | 'users'
  | 'timeline'
  | 'connections'
  | 'settings'

export const HUB_PAGE_NAMES: Record<HubPage, string> = {
  home: 'Home',
  overview: 'Overview',
  folder: 'Folder',
  agent: 'Ask agent',
  campaigns: 'Campaigns',
  users: 'Users',
  timeline: 'Timeline',
  connections: 'Connections',
  settings: 'Settings',
}

/** A project's pages by the last part of their address. */
const PROJECT_PAGES: Record<string, HubPage> = {
  folder: 'folder',
  'agent-chat': 'agent',
  campaigns: 'campaigns',
  users: 'users',
  timeline: 'timeline',
  connections: 'connections',
}
const WORKSPACE_PAGES: Record<string, HubPage> = {
  'agent-chat': 'agent',
  connections: 'connections',
  settings: 'settings',
}

export interface HubRoute {
  page: HubPage
  projectId: string | null
  folderId: string | null
}

export function hubRoute(pathname: string): HubRoute {
  const [, , section = '', projectId, sub = '', folderId] = pathname.split('/')
  if (section !== 'project' || !projectId)
    return { page: WORKSPACE_PAGES[section] ?? 'home', projectId: null, folderId: null }
  const page = PROJECT_PAGES[sub] ?? 'overview'
  return { page, projectId, folderId: page === 'folder' ? folderId ?? null : null }
}

/** Where a project's page lives; pages it doesn't have lead to its overview. */
export function projectPagePath(projectId: string, page: HubPage): string {
  const base = `/hub/project/${projectId}`
  if (page === 'folder') return base
  const sub = Object.keys(PROJECT_PAGES).find(key => PROJECT_PAGES[key] === page)
  return sub ? `${base}/${sub}` : base
}

/** Which dashboard page is open, and of which project. */
export function useHubRoute(): HubRoute {
  const pathname = usePathname()
  return useMemo(() => hubRoute(pathname), [pathname])
}
