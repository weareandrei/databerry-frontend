'use client'

import { useCallback, useRef, useState } from 'react'
import { useDashboard } from '@/contexts/DashboardContext'
import type { Connection } from '@/types/connection'
import type { Widget } from '@/types/widget'

export interface NewView {
  type: string
  name: string
  config: Record<string, unknown>
  /** Left out for views that don't belong to one tool. */
  connection?: Connection
}

/** Saves new views; `onDone` only runs once they're there. */
export function useAddViews(projectId: string, folderId: string | null, onDone: () => void) {
  const { widgets } = useDashboard()
  const { createWidgets } = widgets
  const [saving, setSaving] = useState(false)
  // A second click can land before the button shows it's busy.
  const busy = useRef(false)

  const add = useCallback(
    async (views: readonly NewView[]) => {
      if (busy.current || views.length === 0) return
      busy.current = true
      setSaving(true)
      const created = await createWidgets(
        views.map(({ connection, type, name, config }) => ({
          projectId,
          folderId,
          connectionId: connection?.id ?? null,
          connectionType: connection?.type ?? 'composite',
          type: type as Widget['type'],
          name,
          config,
          value: null,
        })),
      )
      busy.current = false
      setSaving(false)
      if (created) onDone()
    },
    [createWidgets, projectId, folderId, onDone],
  )

  return { add, saving }
}
