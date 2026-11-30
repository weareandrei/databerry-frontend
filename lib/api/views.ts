/** `/views` — listing, ordering, CRUD and pinning. */
import type { Widget } from '@/types/widget'
import { apiFetch } from './client'

export const viewsApi = {
  // ── Views ─────────────────────────────────────────────────────────────────

  getWidgetsByFolder: (folderId: string, dateFrom?: string, dateTo?: string) =>
    apiFetch<Widget[]>(
      `/views?folderId=${folderId}${dateFrom ? `&dateFrom=${dateFrom}&dateTo=${dateTo ?? dateFrom}` : ''}`,
    ),

  getViewsByProject: (projectId: string, dateFrom?: string, dateTo?: string) =>
    apiFetch<Widget[]>(
      `/views?projectId=${projectId}${dateFrom ? `&dateFrom=${dateFrom}&dateTo=${dateTo ?? dateFrom}` : ''}`,
    ),

  getPinnedViews: () => apiFetch<Widget[]>('/views/pinned'),

  /**
   * Total view count for the authenticated user, across all their
   * projects. Used by the sidebar plan card so it can show "X / Y
   * views" without eagerly loading every view (which would be
   * expensive and is also undesirable — most views aren't needed
   * until the user navigates into a folder).
   *
   * Cheap on the backend: HEAD `select` with `count: 'exact'` —
   * just the integer, no row payload.
   */
  getViewsCount: () => apiFetch<{ count: number }>('/views/count'),

  /**
   * Persist a new ordering for the views in one container (project
   * root when `folderId` is null, a folder otherwise). The full desired
   * sequence is sent — the backend rewrites every view's `position` to
   * match its index in the array. 204 No Content on success.
   */
  reorderWidgets: (projectId: string, folderId: string | null, orderedViewIds: string[]) =>
    apiFetch<void>('/views/reorder', {
      method: 'PATCH',
      body: JSON.stringify({ projectId, folderId, orderedViewIds }),
    }),

  createView: (body: Omit<Widget, 'id' | 'userId' | 'createdAt' | 'isPinned'>) =>
    apiFetch<Widget>('/views', { method: 'POST', body: JSON.stringify(body) }),

  updateView: (
    viewId: string,
    body: { config?: Record<string, unknown>; name?: string; connectionId?: string | null },
  ) =>
    apiFetch<Widget>(`/views/${viewId}`, {
      method: 'PATCH',
      body: JSON.stringify(body),
    }),

  pinView: (viewId: string) => apiFetch<void>(`/views/${viewId}/pin`, { method: 'POST' }),

  unpinView: (viewId: string) => apiFetch<void>(`/views/${viewId}/unpin`, { method: 'POST' }),

  deleteView: (viewId: string) => apiFetch<void>(`/views/${viewId}`, { method: 'DELETE' }),
}
