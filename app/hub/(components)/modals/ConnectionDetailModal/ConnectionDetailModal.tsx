'use client'

import { useEffect, useRef, useState } from 'react'
import { useDashboard } from '@/contexts/DashboardContext'
import { ALGORITHM } from '@/lib/api'
import { toast } from 'sonner'
import { BottomDialog, type BottomDialogPageSlotContext } from '@/components/ui/Dialog'
import { HeaderSaveCancel, HeaderCloseButton } from '../(components)/HeaderSaveCancel'
import type { Connection } from '@/types/connection'
import { ConnectionHeaderLeft, HeaderProjectPicker } from './ConnectionDetailHeader'
import { useReadonlyDetailUI, type DetailUIState } from './detailUI'
import { useStripeDetailUI } from './useStripeDetailUI'
import { useGADetailUI } from './useGADetailUI'
import { VercelBody } from './VercelBody'
import { WebhookBody } from './WebhookBody'
import { GenericBody } from './GenericBody'
import { ConnectionHealthPanel } from './ConnectionHealthPanel'

// `HeaderSaveCancel` and `HeaderCloseButton` moved to a shared file
// (`./HeaderSaveCancel`) so the create-connection and create-view modals
// can render the same top-right cluster. Imported above.
// ───────────────────────────────────────────────────────────────────────────
// Modal
// ───────────────────────────────────────────────────────────────────────────

interface ConnectionDetailModalProps {
  connection: Connection | null
  onClose: () => void
}

export function ConnectionDetailModal({ connection, onClose }: ConnectionDetailModalProps) {
  if (!connection) return null
  // `key={connection.id}` re-mounts the inner component when the user
  // opens a different connection, which lets us call type-specific hooks
  // (Stripe vs GA vs read-only) inside without violating the rules of
  // hooks — within a single mount, `connection.type` is fixed.
  return (
    <ConnectionDetailModalInner key={connection.id} connection={connection} onClose={onClose} />
  )
}

/**
 * Inner component split out so the per-type hooks (which all return
 * `DetailUIState`) can be called unconditionally — `useStripeDetailUI`
 * etc. need to mount when the connection exists, and the early-return
 * in the wrapper above gates that for us.
 */
function ConnectionDetailModalInner({
  connection,
  onClose,
}: {
  connection: Connection
  onClose: () => void
}) {
  const dashboard = useDashboard()
  const projects = dashboard.projects.projects

  // Project picker state — local until save. Initialise from the
  // connection's persisted project. Reset whenever the connection rotates
  // (rare, but happens if the parent reuses the modal for a different row).
  const [projectId, setProjectId] = useState<string | null>(connection.projectId ?? null)
  useEffect(() => {
    setProjectId(connection.projectId ?? null)
  }, [connection.id, connection.projectId])

  // Per-type detail UI. Only one of these is "real" for a given
  // connection; the others are no-op placeholders. We branch by type at
  // call site so `useState`/`useEffect` order stays stable per type.
  const isStripe = connection.type === 'stripe' || connection.type === 'stripe_manual'
  const isGA = connection.type === 'google_analytics'
  const isVercel = connection.type === 'vercel'
  const isWebhook = connection.type === 'webhook'

  // Each branch calls its hook at a fixed position in the render. Since
  // `connection.type` doesn't change for the lifetime of a mount (the
  // outer wrapper re-mounts when `connection` rotates), this is safe.
  let detail: DetailUIState
  if (isStripe) {
    // eslint-disable-next-line react-hooks/rules-of-hooks
    detail = useStripeDetailUI({ connection, onClose })
  } else if (isGA) {
    // eslint-disable-next-line react-hooks/rules-of-hooks
    detail = useGADetailUI({ connection, onClose })
  } else if (isVercel) {
    // eslint-disable-next-line react-hooks/rules-of-hooks
    detail = useReadonlyDetailUI({ body: <VercelBody connection={connection} /> })
  } else if (isWebhook) {
    // eslint-disable-next-line react-hooks/rules-of-hooks
    detail = useReadonlyDetailUI({ body: <WebhookBody connection={connection} /> })
  } else {
    // eslint-disable-next-line react-hooks/rules-of-hooks
    detail = useReadonlyDetailUI({ body: <GenericBody connection={connection} /> })
  }

  // Project picker dirtiness composes with detail dirtiness.
  const projectDirty = projectId !== (connection.projectId ?? null)
  const dirty = detail.dirty || projectDirty
  const [savingProject, setSavingProject] = useState(false)
  // Synchronous re-entry gate for `handleSave`. Save composes a project
  // update (`updateConnectionProject`) plus optionally a detail-level
  // save (Stripe products, GA property). Without this ref, a double-
  // click can land two parallel project-update requests AND two
  // detail-saves — at best wasteful, at worst racy when the second
  // one's response overwrites the first.
  const savingRef = useRef(false)

  const handleSave = async () => {
    if (savingRef.current) return
    savingRef.current = true
    try {
      if (projectDirty) {
        setSavingProject(true)
        try {
          await ALGORITHM.updateConnectionProject(connection.id, projectId)
          // Refresh the connections context so the row badge updates
          // alongside the modal close.
          await dashboard.connections.loadConnections()
        } catch {
          toast.error('Failed to update project. Please try again.')
          setSavingProject(false)
          return
        } finally {
          setSavingProject(false)
        }
      }
      if (detail.dirty) {
        await detail.save()
      } else if (projectDirty) {
        // No detail-level change, just project — close ourselves since the
        // detail hook didn't.
        onClose()
      }
    } finally {
      savingRef.current = false
    }
  }

  const handleCancel = () => {
    setProjectId(connection.projectId ?? null)
    detail.cancel()
  }

  const saving = detail.saving || savingProject

  // Every connection-detail surface uses the white card now. The earlier
  // "card for editable, plain for read-only" split read as a bug across
  // connection types — Stripe / GA showed a card, PostHog / Calendly /
  // Webhook / Vercel sat directly on bg-surface. Forcing `'card'` here gives
  // every detail dialog the same chrome.
  const bodyVariant: 'card' | 'plain' = 'card'
  // 42rem (~672px) keeps the body readable on ultrawide screens without
  // shrinking it on a 13" laptop.
  const bodyMaxWidth = '42rem'
  // Quiet down used-but-orphaned-locals. `isStripe` / `isGA` are still
  // referenced inside the per-type detail hooks chosen above; keep them
  // for clarity, but the bodyVariant decision no longer needs them.
  void isStripe
  void isGA

  return (
    <BottomDialog open onOpenChange={open => !open && onClose()} dirty={dirty}>
      <BottomDialog.Page
        bodyVariant={bodyVariant}
        bodyMaxWidth={bodyMaxWidth}
        headerLeft={<ConnectionHeaderLeft connection={connection} />}
        headerRight={(ctx: BottomDialogPageSlotContext) => (
          <>
            <HeaderProjectPicker
              projects={projects}
              value={projectId}
              onChange={setProjectId}
              disabled={saving}
            />
            {dirty ? (
              <HeaderSaveCancel
                onSave={handleSave}
                onCancel={handleCancel}
                saving={saving}
                bounce={ctx.bounce}
              />
            ) : (
              <HeaderCloseButton onClose={onClose} />
            )}
          </>
        )}
      >
        <ConnectionHealthPanel connection={connection} />
        {detail.body}
      </BottomDialog.Page>
    </BottomDialog>
  )
}
