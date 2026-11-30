/** `/projects` CRUD. */
import type { Project } from '@/types/project'
import { apiFetch } from './client'

export const projectsApi = {
  // ── Projects ─────────────────────────────────────────────────────────────

  getProjects: () => apiFetch<Project[]>('/projects'),

  createProject: (body: { name: string; websiteUrl?: string | null }) =>
    apiFetch<Project>('/projects', { method: 'POST', body: JSON.stringify(body) }),

  // PATCH accepts a partial slice — `name`, `color`, and `websiteUrl`
  // can each be sent independently. Sending `websiteUrl: null`
  // explicitly clears the favicon back to the generic Cube; omitting
  // the key leaves the existing value untouched.
  updateProject: (
    projectId: string,
    body: Partial<Pick<Project, 'name' | 'color' | 'websiteUrl'>>,
  ) =>
    apiFetch<Project>(`/projects/${projectId}`, {
      method: 'PATCH',
      body: JSON.stringify(body),
    }),

  deleteProject: (projectId: string) =>
    apiFetch<void>(`/projects/${projectId}`, { method: 'DELETE' }),
}
