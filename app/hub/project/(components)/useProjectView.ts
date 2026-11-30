'use client'

/**
 * Project-level state hook — drives `<ProjectPageBody>` (project root
 * and folder pages) with the same fetch path.
 *
 * Owns:
 *   - the views query for the current container (project root or a
 *     folder) + range (`lib/queries/projectViews`), invalidated when a
 *     view is added to this project
 *   - folder navigation — route-driven on desktop, internal state on
 *     mobile (`openFolder` / `goBack`)
 *   - overview-composite derivation
 *   - date-range awareness (`isRange` — historical vs current period)
 *   - optimistic untrack / pin / connection-reassign handlers with
 *     stable identities (refs, see below)
 *   - drag-reorder persistence with snapshot rollback
 *   - the plan-gated create-view modal opener
 */

import { useState, useEffect, useCallback, useRef, useMemo } from 'react'
import { useRouter } from 'next/navigation'
import { hashKey, useQuery, useQueryClient } from '@tanstack/react-query'
import { useSelector } from 'react-redux'
import { toast } from 'sonner'
import { EVENT, trackEvent } from '@/lib/posthog'
import { useStripeSyncOnMount } from '@/lib/hooks/useStripeSyncOnMount'
import { useDashboard } from '@/contexts/DashboardContext'
import { usePlanLimits } from '@/hooks/usePlanLimits'
import { projectViewKeys, projectViewsQueryOptions } from '@/lib/queries/projectViews'
import { periodBoundariesInTz, todayInTz } from '@/utils/dateHelpers'
import type { RootState } from '@/store'
import type { Project } from '@/types/project'
import type { Folder } from '@/types/folder'
import type { Widget } from '@/types/widget'
import {
  deriveOverviewComposite,
  getProjectBackPath,
} from './projectViewUtils'

export function useProjectView(
  project: Project,
  controlledFolderId?: string | null,
) {
  const router = useRouter()
  const isControlled = controlledFolderId !== undefined
  const { folders: foldersCtx, widgets: widgetsCtx, pins: pinsCtx } = useDashboard()
  const { enforceViewLimit } = usePlanLimits()
  const globalDateMode = useSelector((s: RootState) => s.ui.globalDateMode)
  const globalDateFrom = useSelector((s: RootState) => s.ui.globalDateFrom)
  const globalDateTo = useSelector((s: RootState) => s.ui.globalDateTo)
  const tz = useSelector((s: RootState) => s.ui.globalTimeZone)

  // Folder navigation is CONTROLLED on desktop — the folder id comes
  // from the route (`/hub/project/[id]/folder/[folderId]`), so a
  // folder opened from the body grid OR the sidebar lands on the
  // exact same URL/view. It's UNCONTROLLED on mobile (internal state
  // driven by the in-place back/click handlers below).
  //   `controlledFolderId === undefined` → uncontrolled (mobile)
  //   `string | null`                    → controlled (desktop route)
  const [internalFolderId, setInternalFolderId] = useState<string | null>(null)
  const currentFolderId =
    controlledFolderId !== undefined ? controlledFolderId : internalFolderId

  // isRange = selected period is not the current period in the current mode.
  // Used for gating behaviours that only apply to historical data.
  //
  // Defer `today()` until after hydration. The redux store carries
  // server-computed dates across hydration; computing `today()` on the server
  // vs the client can flip `isRange` and cause a React 19 hydration mismatch
  // (and we'd kick off the wrong fetches on first render). Pre-mount we treat
  // the period as "current" (isRange=false), which matches the most common
  // case and never triggers historical-only branches inadvertently.
  //
  // tz-aware: "current period" uses the user's wall-clock day, not UTC.
  // While tz is null (settings still loading) we fall back to UTC so the
  // computation has *some* answer; once it lands, the boundaries re-compute.
  const [mounted, setMounted] = useState(false)
  useEffect(() => { setMounted(true) }, [])
  const effectiveTz = tz ?? 'UTC'
  const currentBoundaries = mounted
    ? periodBoundariesInTz(globalDateMode, todayInTz(effectiveTz), effectiveTz)
    : null
  const isRange = currentBoundaries
    ? globalDateFrom !== currentBoundaries.from || globalDateTo !== currentBoundaries.to
    : false

  const currentFolder = currentFolderId
    ? (foldersCtx.folders.find(f => f.id === currentFolderId) ?? null)
    : null

  const subFolders = currentFolderId
    ? foldersCtx.folders.filter(f => f.parentId === currentFolderId)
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
    folderId: currentFolderId,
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

  const openFolder = useCallback((folderId: string) => {
    const folder = foldersCtx.folders.find(f => f.id === folderId)
    if (!folder) return
    trackFolderOpened(folder)
    if (isControlled) {
      router.push(`/hub/project/${project.id}/folder/${folder.id}`)
      return
    }
    setInternalFolderId(folder.id)
  }, [foldersCtx.folders, isControlled, project.id, router, trackFolderOpened])

  const goBack = useCallback(() => {
    if (isControlled) {
      router.push(getProjectBackPath(project.id, currentFolder))
      return
    }
    setInternalFolderId(null)
  }, [currentFolder, isControlled, project.id, router])

  /**
   * Persist a new ordering for the views in the current container after
   * a drag. `newDispatchTilesIds` is the new sequence of the
   * SORTABLE-only subset (the composite project_overview pair is the
   * immovable anchor and isn't reorderable by DnD).
   *
   * The persisted order always lists the composite pair first (chart
   * then sources) when it exists, then the dragged subset — that's the
   * shape the dashboard reads back into the same anchored layout on
   * next load. Optimistic: local state swaps immediately; on persist
   * failure we restore the snapshot and surface a toast.
   */
  const handleReorder = async (newDispatchTilesIds: string[]) => {
    const snapshot = views
    const chartView = views.find(v => v.type === 'project_overview')
    const sourcesView = views.find(v => v.type === 'project_overview_sources')
    const anchorIds: string[] = []
    // Only the FULL composite pair anchors at the top — when one half
    // is missing the surviving half goes back into the sortable set
    // (it's no longer "the composite") and participates in dispatch.
    if (chartView && sourcesView) {
      anchorIds.push(chartView.id, sourcesView.id)
    }
    const fullOrderedIds = [...anchorIds, ...newDispatchTilesIds]
    const byId = new Map(views.map(v => [v.id, v] as const))
    const reorderedViews = fullOrderedIds
      .map(id => byId.get(id))
      .filter((v): v is Widget => v != null)
    const key = startEdit()
    setViewsAt(key, reorderedViews)
    try {
      await widgetsCtx.reorderWidgets(project.id, currentFolderId, fullOrderedIds)
      invalidateOtherContainers(key)
    } catch {
      setViewsAt(key, snapshot)
      toast.error('Failed to save new order')
    }
  }

  const openCreateViewModal = () => {
    // Gate the create flow behind the plan's per-project view limit.
    // We count from the live Redux store — accurate when the user
    // has just navigated the project. Edge case: a fresh page where
    // the user clicks "Create view" before any fetch lands shows
    // count=0 and lets the click through; the server should
    // separately enforce the cap.
    const projectViewCount = widgetsCtx.widgets.filter(
      v => v.projectId === project.id,
    ).length
    if (!enforceViewLimit(projectViewCount)) return
    widgetsCtx.openModal(currentFolderId, project.id)
  }

  const isEmpty = !loading && subFolders.length === 0 && views.length === 0

  const visibleViews = views
  const visibleFolders = subFolders
  const { chartView, sourcesView, hasComposite, tileCount } = useMemo(
    () => deriveOverviewComposite(visibleViews),
    [visibleViews],
  )
  const showOverviewBlock =
    controlledFolderId == null && (loading || hasComposite)

  return {
    views,
    loading,
    currentFolder,
    subFolders,
    isRange,
    dateFrom: globalDateFrom,
    dateTo: globalDateTo,
    mode: globalDateMode,
    // `tz` is exposed by the hook (rather than read inside the tile
    // renderers) so the rendering tree stays pure prop-drilling — no
    // `useSelector` below this point.
    tz,
    isEmpty,
    visibleViews,
    visibleFolders,
    chartView,
    sourcesView,
    hasComposite,
    tileCount,
    showOverviewBlock,
    handleUntrack,
    handlePin,
    handleConnectionAssigned,
    handleReorder,
    openFolder,
    goBack,
    openCreateViewModal,
    foldersCtx,
  }
}
