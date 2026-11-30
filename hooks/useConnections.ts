import { useCallback, useMemo } from 'react'
import { useDispatch, useSelector } from 'react-redux'
import { toast } from 'sonner'
import type { RootState, AppDispatch } from '@/store'
import {
  setConnections,
  addConnection,
  removeConnection,
  updateConnection as updateConnectionAction,
  setLoading,
} from '@/store/slices/connectionsSlice'
import { openCreateConnectionModal, closeCreateConnectionModal } from '@/store/slices/uiSlice'
import { ALGORITHM } from '@/lib/api'
import { createConnectionRecord } from '@/lib/connections/connectionFlows'
import { invalidateAllViewData } from '@/lib/queries/viewData'
import type { Connection } from '@/types/connection'

// TODO(tanstack-query): connections still live in Redux (read via
// `useSelector`/`useDashboard` in many places). Move the list to a query
// when those readers are migrated.
export function useConnections() {
  const dispatch = useDispatch<AppDispatch>()
  const connections = useSelector((state: RootState) => state.connections.items)
  const loading = useSelector((state: RootState) => state.connections.loading)
  const isModalOpen = useSelector((state: RootState) => state.ui.createConnectionModalOpen)
  const createConnectionFolderId = useSelector(
    (state: RootState) => state.ui.createConnectionFolderId,
  )
  const createConnectionProjectId = useSelector(
    (state: RootState) => state.ui.createConnectionProjectId,
  )

  const loadConnections = useCallback(async () => {
    dispatch(setLoading(true))
    try {
      const data = await ALGORITHM.getConnections()
      dispatch(setConnections(data))
    } catch {
      toast.error('Failed to load connections')
    } finally {
      dispatch(setLoading(false))
    }
  }, [dispatch])

  const getConnectionsByType = useCallback(
    (type: string) => connections.filter(c => c.type === type),
    [connections],
  )

  /**
   * Create a connection and add it to the store. REJECTS on failure (with
   * the server's message, e.g. "MCP server didn't respond within 10s" /
   * "Stripe didn't accept this key") so the caller can keep its form open
   * and show the error inline — it used to toast and resolve `undefined`,
   * which let callers close the modal as if it had worked.
   */
  const createConnection = useCallback(
    async (
      body: Omit<Connection, 'id' | 'createdAt' | 'userId'> & { config?: Record<string, unknown> },
    ): Promise<Connection> => {
      // The create + PostHog instrumentation (CONNECTION_CREATED /
      // CONNECTION_CREATE_FAILED + exception capture) live in the
      // shared flow lib, so non-dashboard surfaces (onboarding) get
      // identical analytics without this Redux-aware hook. This hook
      // adds the dashboard-only part: the store update. OAuth-flow
      // connections (Stripe Connect, GA, Calendly, Sentry) are created
      // in the backend callback — those fire from `useOAuthCallback` on
      // the `?<provider>=connected` redirect.
      const created = await createConnectionRecord(body, 'manual')
      dispatch(addConnection(created))
      // A new connection can change what tiles show — the overview's
      // "connect an analytics tool" state in particular.
      void invalidateAllViewData()
      return created
    },
    [dispatch],
  )

  // Reassign a connection to a different project, or to "Common" (projectId=null).
  // Optimistic: patch the Redux item immediately; on error, revert and
  // REJECT so the caller doesn't report "Linked" (the caller owns the
  // error toast).
  const reassignProject = useCallback(
    async (connectionId: string, projectId: string | null): Promise<Connection> => {
      const existing = connections.find(c => c.id === connectionId)
      if (!existing) throw new Error('Connection not found')
      dispatch(updateConnectionAction({ ...existing, projectId }))
      try {
        const updated = await ALGORITHM.updateConnectionProject(connectionId, projectId)
        dispatch(updateConnectionAction(updated))
        return updated
      } catch (err) {
        dispatch(updateConnectionAction(existing))
        throw err
      }
    },
    [dispatch, connections],
  )

  const deleteConnection = useCallback(async (connectionId: string) => {
    const existing = connections.find(c => c.id === connectionId)
    dispatch(removeConnection(connectionId))
    try {
      await ALGORITHM.deleteConnection(connectionId)
      toast.success('Connection deleted')
    } catch {
      if (existing) dispatch(addConnection(existing))
      toast.error('Failed to delete connection')
    }
  }, [dispatch, connections])

  /**
   * User-initiated full reload of a Stripe connection's last 30 days of data.
   * Triggered from the kebab menu next to the delete icon. Long-running
   * (1-15 seconds depending on account size) — uses `toast.promise` to give
   * persistent feedback while the request is in flight.
   *
   * Uses an event-driven approach for completion: we don't refresh the
   * connections list itself (the list shape doesn't change), but components
   * showing Stripe view values can listen for `stripe-data-refreshed` to
   * re-fetch.
   */
  const reloadStripe = useCallback((connectionId: string) => {
    const promise = ALGORITHM.reloadStripeConnection(connectionId, 30)
    toast.promise(promise, {
      loading: 'Refreshing data from Stripe…',
      success: result => {
        // Tell any mounted Stripe view tiles to re-fetch from the DB now
        // that fresh data has landed. Lighter than a full route refresh.
        if (typeof window !== 'undefined') {
          window.dispatchEvent(
            new CustomEvent('stripe-data-refreshed', { detail: { connectionId } }),
          )
        }
        const parts = [
          `${result.chargeCount} charge${result.chargeCount === 1 ? '' : 's'}`,
        ]
        if (result.customerCount !== undefined && result.customerCount > 0) {
          parts.push(`${result.customerCount} customer${result.customerCount === 1 ? '' : 's'}`)
        }
        if (result.subCount !== undefined && result.subCount > 0) {
          parts.push(`${result.subCount} subscription${result.subCount === 1 ? '' : 's'}`)
        }
        return `Refreshed (${parts.join(', ')})`
      },
      error: "Couldn't refresh — try again later",
    })
    return promise
  }, [])

  const openModal = useCallback(
    (folderId: string | null = null, projectId: string | null = null) =>
      dispatch(openCreateConnectionModal({ folderId, projectId })),
    [dispatch],
  )
  const closeModal = useCallback(() => dispatch(closeCreateConnectionModal()), [dispatch])

  return useMemo(
    () => ({
      connections,
      loading,
      isModalOpen,
      createConnectionFolderId,
      createConnectionProjectId,
      loadConnections,
      getConnectionsByType,
      createConnection,
      reassignProject,
      deleteConnection,
      reloadStripe,
      openModal,
      closeModal,
    }),
    [
      connections,
      loading,
      isModalOpen,
      createConnectionFolderId,
      createConnectionProjectId,
      loadConnections,
      getConnectionsByType,
      createConnection,
      reassignProject,
      deleteConnection,
      reloadStripe,
      openModal,
      closeModal,
    ],
  )
}
