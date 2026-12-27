'use client'

/**
 * One connection: how it's doing, which project it's in, and what can be set
 * for its tool (the Google Analytics property, the Stripe products…).
 */

import { useRef, useState } from 'react'
import { toast } from 'sonner'
import { SkeletonRows } from '@/app/hub/(components)/widgets/(components)/WidgetSkeleton'
import { useDashboard } from '@/contexts/DashboardContext'
import { ALGORITHM } from '@/lib/api'
import { cn } from '@/lib/utils'
import type { Connection } from '@/types/connection'
import { PANEL_SCROLL, PanelButton, PanelCard, PanelFooter, PanelNote } from '../PanelParts'
import { ProjectPicker } from '../connect/ProjectPicker'
import { useUnsaved } from '../useUnsaved'
import { ConnectionHealth } from './ConnectionHealth'
import { GenericDetails, VercelDetails } from './ReadonlyDetails'
import { WebhookDetails } from './WebhookDetails'
import { useGADetail } from './useGADetail'
import { useStripeDetail } from './useStripeDetail'

/** What a tool lets you change here. Saved with the project by the one Save. */
export interface ConnectionDetail {
  dirty: boolean
  saving: boolean
  /** `true` once it's saved. */
  save: () => Promise<boolean>
  body: React.ReactNode
}

interface DetailProps {
  connection: Connection
  onSaved: () => void
  onUnsavedChange: (unsaved: boolean) => void
}

const NOTHING_TO_SAVE = { dirty: false, saving: false, save: async () => true }

export function ConnectionStep({
  connectionId,
  ...props
}: { connectionId: string } & Omit<DetailProps, 'connection'>) {
  const { connections: ctx } = useDashboard()
  const connection = ctx.connections.find(c => c.id === connectionId)

  if (!connection) {
    return (
      <div className={cn(PANEL_SCROLL, 'pt-2')}>
        {ctx.loading ? (
          <PanelCard>
            <SkeletonRows count={4} rowClassName="h-10" />
          </PanelCard>
        ) : (
          <PanelNote>This connection isn’t here anymore.</PanelNote>
        )}
      </div>
    )
  }

  // Each tool's details keep their own state: another connection starts fresh.
  const detail = { connection, ...props }
  switch (connection.type) {
    case 'stripe':
    case 'stripe_manual':
      return <StripeDetails key={connection.id} {...detail} />
    case 'google_analytics':
      return <GADetails key={connection.id} {...detail} />
  }
  const body =
    connection.type === 'vercel' ? (
      <VercelDetails connection={connection} />
    ) : connection.type === 'webhook' ? (
      <WebhookDetails connection={connection} />
    ) : (
      <GenericDetails connection={connection} />
    )
  return <DetailFrame key={connection.id} {...detail} detail={{ ...NOTHING_TO_SAVE, body }} />
}

function StripeDetails(props: DetailProps) {
  return <DetailFrame {...props} detail={useStripeDetail(props.connection)} />
}

function GADetails(props: DetailProps) {
  return <DetailFrame {...props} detail={useGADetail(props.connection)} />
}

function DetailFrame({ connection, detail, onSaved, onUnsavedChange }: DetailProps & { detail: ConnectionDetail }) {
  const { connections: ctx, projects } = useDashboard()
  const [projectId, setProjectId] = useState<string | null>(connection.projectId ?? null)
  const [savingProject, setSavingProject] = useState(false)
  // A second click while the first save runs would send everything twice.
  const savingRef = useRef(false)
  const projectDirty = projectId !== (connection.projectId ?? null)
  const dirty = detail.dirty || projectDirty
  const saving = detail.saving || savingProject
  useUnsaved(dirty, onUnsavedChange)

  const save = async () => {
    if (savingRef.current) return
    savingRef.current = true
    try {
      if (projectDirty) {
        setSavingProject(true)
        try {
          await ALGORITHM.updateConnectionProject(connection.id, projectId)
        } catch {
          toast.error('Couldn’t move it to that project. Try again.')
          return
        } finally {
          setSavingProject(false)
        }
      }
      if (detail.dirty && !(await detail.save())) return
      void ctx.loadConnections()
      onSaved()
    } finally {
      savingRef.current = false
    }
  }

  const connected = new Date(connection.createdAt).toLocaleDateString(undefined, {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  })

  return (
    <>
      <div className={cn(PANEL_SCROLL, 'flex flex-col gap-3 pt-2')}>
        <PanelCard>
          <div className="flex flex-col gap-4">
            <ProjectPicker
              projects={projects.projects}
              value={projectId}
              onChange={setProjectId}
              disabled={saving}
            />
            <ConnectionHealth connection={connection} />
          </div>
        </PanelCard>
        <PanelCard>{detail.body}</PanelCard>
      </div>
      <PanelFooter note={`Connected ${connected}`}>
        <PanelButton disabled={!dirty || saving} onClick={() => void save()}>
          {saving ? 'Saving…' : 'Save'}
        </PanelButton>
      </PanelFooter>
    </>
  )
}
