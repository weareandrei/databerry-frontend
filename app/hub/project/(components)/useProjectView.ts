'use client'

/**
 * The saved widgets of a project, or of one of its folders, and everything
 * that can be done to them: remove, pin, reconnect, reorder. Changes show
 * right away and roll back if saving fails.
 */

import { useEffect, useCallback, useRef, useMemo } from 'react'
import { useRouter } from 'next/navigation'
import { hashKey, useQuery, useQueryClient } from '@tanstack/react-query'
import { useSelector } from 'react-redux'
import { toast } from 'sonner'
import { EVENT, trackEvent } from '@/lib/posthog'
import { useStripeSyncOnMount } from '@/lib/hooks/useStripeSyncOnMount'
import { useDashboard } from '@/contexts/DashboardContext'
import { projectViewKeys, projectViewsQueryOptions } from '@/lib/queries/projectViews'
import { currentPeriod, todayIn } from '@/utils/dateHelpers'
import { BUCKET_OF_PERIOD } from '@/types/dates'
import type { RootState } from '@/store'
import type { Project } from '@/types/project'
import type { Folder } from '@/types/folder'
import type { Widget } from '@/types/widget'
import { getProjectBackPath, isOverviewWidgetType } from './projectViewUtils'

export function useProjectView(project: Project, folderId: string | null) {
  const router = useRouter()
  const { folders: foldersCtx, widgets: widgetsCtx, pins: pinsCtx } = useDashboard()
  const period = useSelector((s: RootState) => s.ui.globalPeriod)
  const bucketSize = BUCKET_OF_PERIOD[period]
  const globalDateFrom = useSelector((s: RootState) => s.ui.globalDateFrom)
  const globalDateTo = useSelector((s: RootState) => s.ui.globalDateTo)
  const periodEnd = useSelector((s: RootState) => s.ui.globalPeriodEnd)
  const tz = useSelector((s: RootState) => s.ui.globalTimeZone)

  const current = currentPeriod(period, todayIn(tz))
  const isRange = globalDateFrom !== current.from || periodEnd !== current.to

  const currentFolder = folderId
    ? (foldersCtx.folders.find(f => f.id === folderId) ?? null)
    : null

  const subFolders = folderId
    ? foldersCtx.folders.filter(f => f.parentId === folderId)
    : foldersCtx.folders.filter(f => f.projectId === project.id && f.parentId === null)

  // Per-project refresh tick — bumps ONLY when this project's views
  // change (a view was added/created for THIS project). Adding a
  // view in a sibling project doesn't reach into this dep array.
  const projectRefreshKey = widgetsCtx.getRefreshKeyForProject(project.id)

  // While the create-project optimistic UI is in flight, the project
  // carries a placeholder id like `temp-${uuid}` (see
  // `useProjects.createProject`). Firing `/views?projectId=temp-…`
  // against that id 400s on the backend → "Failed to load views"
  // toast on every freshly-created project, even though there's
  // nothing wrong: the real id arrives a moment later, the caller is
  // keyed on `project.id` so this hook re-mounts with the real id and
  // fetches successfully (empty array — a brand-new project has no
  // views). Short-circuit: no fetch, no toast, no loading flicker.
  const isTempProject = project.id.startsWith('temp-')

  const queryClient = useQueryClient()
  const viewsQueryOptions = projectViewsQueryOptions({
    projectId: project.id,
    folderId: folderId,
    dateFrom: globalDateFrom,
    dateTo: globalDateTo,
  })
  const viewsKey = viewsQueryOptions.queryKey
  const viewsQuery = useQuery({ ...viewsQueryOptions, enabled: !isTempProject })
  const views = useMemo(() => viewsQuery.data ?? [], [viewsQuery.data])
  // A temp project has nothing to load — not "loading" either.
  const loading = !isTempProject && viewsQuery.isPending

  useEffect(() => {
    if (viewsQuery.isError) toast.error('Failed to load widgets', { id: 'views-load-failed' })
  }, [viewsQuery.isError, viewsQuery.errorUpdatedAt])

  // A view was added to THIS project (create-view modal) → re-read its
  // containers. Skips the first render (that's the query's own fetch).
  const lastRefreshKey = useRef(projectRefreshKey)
  useEffect(() => {
    if (lastRefreshKey.current === projectRefreshKey) return
    lastRefreshKey.current = projectRefreshKey
    void queryClient.invalidateQueries({ queryKey: projectViewKeys.project(project.id) })
  }, [projectRefreshKey, project.id, queryClient])

  // Optimistic edits write straight into this container's cache entry.
  // Entries for other ranges / folders of the project are refreshed after
  // each server write (`invalidateOtherContainers`).
  // Handlers capture the key when they START (`startEdit`), so a rollback
  // after an `await` lands in the entry it was taken from even if the
  // user switched range or folder meanwhile.
  const viewsKeyRef = useRef(viewsKey)
  viewsKeyRef.current = viewsKey
  type ViewsKey = typeof viewsKey
  const startEdit = useCallback((): ViewsKey => {
    const key = viewsKeyRef.current
    // Don't let an in-flight read of this entry overwrite the edit.
    void queryClient.cancelQueries({ queryKey: key, exact: true })
    return key
  }, [queryClient])
  const setViewsAt = useCallback(
    (key: ViewsKey, update: Widget[] | ((prev: Widget[]) => Widget[])) => {
      queryClient.setQueryData<Widget[]>(key, prev =>
        typeof update === 'function' ? update(prev ?? []) : update,
      )
    },
    [queryClient],
  )
  const invalidateOtherContainers = useCallback(
    (key: ViewsKey) => {
      const editedHash = hashKey(key)
      void queryClient.invalidateQueries({
        queryKey: projectViewKeys.project(project.id),
        predicate: q => q.queryHash !== editedHash,
      })
    },
    [queryClient, project.id],
  )

  // Live-on-mount: as soon as views land, fire a quick "did anything happen
  // since last sync" hit per Stripe connection so the tiles re-render
  // against fresh data within ~2s of opening the project. Backend throttle
  // (60s) + in-memory inflight Map mean repeat opens are cheap.
  useStripeSyncOnMount(views)

  // ── Stable handler refs ──────────────────────────────────────────────────
  //
  // The handlers below are passed down into every tile. Without
  // `useCallback` they're recreated on every render, which defeats
  // `<WidgetRenderer>`'s `React.memo` — every tile re-renders on
  // every drag tick. The closures need fresh `views` / contexts, but
  // putting those in the deps would also recreate the handlers each
  // render; instead they live in refs (updated every render) and the
  // stable handlers read `.current`.
  const viewsRef = useRef(views)
  viewsRef.current = views
  const widgetsCtxRef = useRef(widgetsCtx)
  widgetsCtxRef.current = widgetsCtx
  const pinsCtxRef = useRef(pinsCtx)
  pinsCtxRef.current = pinsCtx

  const handleUntrack = useCallback(async (viewId: string) => {
    const key = startEdit()
    const snapshot = viewsRef.current
    setViewsAt(key, prev => prev.filter(v => v.id !== viewId))
    const removed = await widgetsCtxRef.current.untrackWidget(viewId)
    // `untrackWidget` toasts its own failure; put the tile back.
    if (!removed) setViewsAt(key, snapshot)
    else invalidateOtherContainers(key)
  }, [startEdit, setViewsAt, invalidateOtherContainers])

  // Swap a view's `connectionId` in place after the user attaches a fresh
  // connection through the reassignment dialog. The data hooks depend on
  // `view.connectionId`, so this triggers a refetch automatically.
  const handleConnectionAssigned = useCallback((updated: Widget) => {
    const key = startEdit()
    setViewsAt(key, prev => prev.map(v => (v.id === updated.id ? updated : v)))
    invalidateOtherContainers(key)
  }, [startEdit, setViewsAt, invalidateOtherContainers])

  const handlePin = useCallback(async (viewId: string) => {
    const view = viewsRef.current.find(v => v.id === viewId)
    if (!view) return
    // Fire BEFORE the optimistic toggle so `action` reflects the
    // intent (the value flips immediately, and reading it from `view`
    // after the toggle would invert the label).
    trackEvent(EVENT.VIEW_PINNED, {
      viewId,
      viewType: view.type,
      action: view.isPinned ? 'unpin' : 'pin',
    })
    const key = startEdit()
    setViewsAt(key, prev =>
      prev.map(v => (v.id === viewId ? { ...v, isPinned: !view.isPinned } : v)),
    )
    const ok = view.isPinned
      ? await pinsCtxRef.current.unpinView(viewId)
      : await pinsCtxRef.current.pinView(viewId)
    if (!ok) {
      // The pin call failed (and toasted) — revert the optimistic flip.
      setViewsAt(key, prev =>
        prev.map(v => (v.id === viewId ? { ...v, isPinned: view.isPinned } : v)),
      )
      return
    }
    invalidateOtherContainers(key)
  }, [startEdit, setViewsAt, invalidateOtherContainers])

  const trackFolderOpened = useCallback((folder: Folder) => {
    trackEvent(EVENT.FOLDER_OPENED, {
      folderId: folder.id,
      projectId: folder.projectId,
      parentFolderId: folder.parentId,
    })
  }, [])

  const openFolder = useCallback((id: string) => {
    const folder = foldersCtx.folders.find(f => f.id === id)
    if (!folder) return
    trackFolderOpened(folder)
    router.push(`/hub/project/${project.id}/folder/${folder.id}`)
  }, [foldersCtx.folders, project.id, router, trackFolderOpened])

  // On Overview the graph and its sources have their own place above the board.
  const chartView = folderId === null ? views.find(v => v.type === 'project_overview') : undefined
  const boardViews = useMemo(
    () => (folderId === null ? views.filter(v => !isOverviewWidgetType(v.type)) : views),
    [folderId, views],
  )

  /** Saves the board's new order. The graph and its sources stay first. */
  const handleReorder = async (boardIds: string[]) => {
    const snapshot = views
    const onBoard = new Set(boardIds)
    const fullOrderedIds = [...views.filter(v => !onBoard.has(v.id)).map(v => v.id), ...boardIds]
    const byId = new Map(views.map(v => [v.id, v] as const))
    const reorderedViews = fullOrderedIds
      .map(id => byId.get(id))
      .filter((v): v is Widget => v != null)
    const key = startEdit()
    setViewsAt(key, reorderedViews)
    try {
      await widgetsCtx.reorderWidgets(project.id, folderId, fullOrderedIds)
      invalidateOtherContainers(key)
    } catch {
      setViewsAt(key, snapshot)
      toast.error('Failed to save new order')
    }
  }

  return {
    loading,
    currentFolder,
    parentPath: getProjectBackPath(project.id, currentFolder),
    subFolders,
    isRange,
    dateFrom: globalDateFrom,
    dateTo: globalDateTo,
    /** The period's last day, which can still be to come: the graph leaves room for it. */
    periodEnd,
    bucketSize,
    tz,
    chartView,
    boardViews,
    handleUntrack,
    handlePin,
    handleConnectionAssigned,
    handleReorder,
    openFolder,
    foldersCtx,
  }
}
