import { useCallback, useMemo } from 'react'
import { useDispatch, useSelector } from 'react-redux'
import { toast } from 'sonner'
import type { RootState, AppDispatch } from '@/store'
import { addWidgets, removeWidget, replaceWidget } from '@/store/slices/widgetsSlice'
import { openCreateViewModal, closeCreateViewModal } from '@/store/slices/uiSlice'
import { ALGORITHM } from '@/lib/api'
import { EVENT, trackEvent } from '@/lib/posthog'
import type { Widget } from '@/types/widget'

/**
 * Widget (view) store helpers + the create-view modal state. A container's
 * views for a range are fetched by `useProjectView` through the shared
 * query cache (`lib/queries/projectViews`); this hook keeps the Redux list
 * that created/removed views are recorded in, and the per-project refresh
 * key that tells those queries to re-read.
 */
export function useWidgets() {
  const dispatch = useDispatch<AppDispatch>()
  const widgets = useSelector((state: RootState) => state.widgets.items)
  const loading = useSelector((state: RootState) => state.widgets.loading)

  const refreshKeyByProject = useSelector((state: RootState) => state.widgets.refreshKeyByProject)
  const getRefreshKeyForProject = useCallback(
    (projectId: string) => refreshKeyByProject[projectId] ?? 0,
    [refreshKeyByProject],
  )
  const isModalOpen = useSelector((state: RootState) => state.ui.createViewModalOpen)
  const createViewFolderId = useSelector((state: RootState) => state.ui.createViewFolderId)
  const createViewProjectId = useSelector((state: RootState) => state.ui.createViewProjectId)

  const createWidgets = useCallback(
    async (items: Array<Omit<Widget, 'id' | 'userId' | 'createdAt' | 'isPinned'>>) => {
      try {
        const created = await Promise.all(items.map(w => ALGORITHM.createView(w)))
        dispatch(addWidgets(created))

        const noLiveUpdates = created.filter(
          w => w.connectionType === 'posthog' && !w.config?.hogFunctionId,
        )
        if (noLiveUpdates.length > 0) {
          toast.warning(
            `${
              noLiveUpdates.length === 1
                ? 'Widget created'
                : `${noLiveUpdates.length} widgets created`
            }, but won't update live. Add the “hog_function:write” scope to your PostHog API key to enable automatic updates.`,
          )
        }

        const firstItem = created[0]
        trackEvent(EVENT.VIEW_CREATED, {
          projectId: firstItem?.projectId,
          folderId: firstItem?.folderId,
          connectionType: firstItem?.connectionType,
          viewTypes: created.map(w => w.type),
          viewCount: created.length,
          viewIds: created.map(w => w.id),
        })
        return created
      } catch {
        toast.error('Failed to create widgets')
      }
    },
    [dispatch],
  )

  const replaceWidgetInState = useCallback(
    (updated: Widget) => {
      dispatch(replaceWidget(updated))
    },
    [dispatch],
  )

  /** Resolves `true` once deleted; `false` (after toasting) on failure,
   *  so callers can roll back their own optimistic removal. */
  const untrackWidget = useCallback(
    async (widgetId: string): Promise<boolean> => {
      const existing = widgets.find(w => w.id === widgetId)
      dispatch(removeWidget(widgetId))
      try {
        await ALGORITHM.deleteView(widgetId)
        toast.success('Widget removed', { id: 'widget-removed' })
        return true
      } catch {
        if (existing) dispatch(addWidgets([existing]))
        toast.error('Failed to untrack widget')
        return false
      }
    },
    [dispatch, widgets],
  )

  const reorderWidgets = useCallback(
    async (projectId: string, folderId: string | null, orderedWidgetIds: string[]) => {
      await ALGORITHM.reorderWidgets(projectId, folderId, orderedWidgetIds)
    },
    [],
  )

  const openModal = useCallback(
    (folderId: string | null, projectId: string) =>
      dispatch(openCreateViewModal({ folderId, projectId })),
    [dispatch],
  )
  const closeModal = useCallback(() => dispatch(closeCreateViewModal()), [dispatch])

  return useMemo(
    () => ({
      widgets,
      loading,
      getRefreshKeyForProject,
      isModalOpen,
      createViewFolderId,
      createViewProjectId,
      createWidgets,
      untrackWidget,
      reorderWidgets,
      replaceWidget: replaceWidgetInState,
      openModal,
      closeModal,
    }),
    [
      widgets,
      loading,
      getRefreshKeyForProject,
      isModalOpen,
      createViewFolderId,
      createViewProjectId,
      createWidgets,
      untrackWidget,
      reorderWidgets,
      replaceWidgetInState,
      openModal,
      closeModal,
    ],
  )
}
