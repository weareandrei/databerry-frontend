'use client'

/** Changing the steps of a funnel that's already on a page. */

import { useRef, useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { useDashboard } from '@/contexts/DashboardContext'
import { ALGORITHM } from '@/lib/api'
import { projectViewKeys } from '@/lib/queries/projectViews'
import { viewDataKeys } from '@/lib/queries/viewData'
import type { Widget } from '@/types/widget'
import { PanelNote } from '../PanelParts'
import { DEFAULT_FUNNEL_WINDOW, FunnelForm, MIN_FUNNEL_STEPS, type FunnelConfig } from './FunnelForm'

function readFunnel(view: Widget): FunnelConfig {
  const config = view.config as Partial<FunnelConfig> | null
  const steps = Array.isArray(config?.steps) ? config.steps : []
  return {
    // A broken config starts over from two empty steps.
    steps:
      steps.length >= MIN_FUNNEL_STEPS
        ? steps.map(s => ({ eventName: s?.eventName ?? '' }))
        : [{ eventName: '' }, { eventName: '' }],
    conversionWindowSeconds:
      typeof config?.conversionWindowSeconds === 'number'
        ? config.conversionWindowSeconds
        : DEFAULT_FUNNEL_WINDOW,
  }
}

export function EditFunnelStep({
  view,
  onDone,
  onUnsavedChange,
}: {
  view: Widget
  onDone: () => void
  onUnsavedChange: (unsaved: boolean) => void
}) {
  const queryClient = useQueryClient()
  const { pins, widgets } = useDashboard()
  const [saving, setSaving] = useState(false)
  // A second click can land before the button shows it's busy.
  const busy = useRef(false)

  if (!view.connectionId) return <PanelNote>This funnel has no PostHog connection.</PanelNote>
  const connectionId = view.connectionId

  const save = async (funnel: FunnelConfig) => {
    if (busy.current) return
    busy.current = true
    setSaving(true)
    try {
      // The config is saved as a whole: keep how it's shown.
      const updated = await ALGORITHM.updateView(view.id, {
        config: { ...view.config, ...funnel },
      })
      // Every loaded copy of the view gets the new steps…
      queryClient.setQueriesData<Widget[]>(
        { queryKey: projectViewKeys.project(updated.projectId) },
        views => (Array.isArray(views) ? views.map(v => (v.id === updated.id ? updated : v)) : views),
      )
      pins.replacePin(updated)
      widgets.replaceWidget(updated)
      // …and its numbers are counted again: they're keyed by the view, not its steps.
      void queryClient.invalidateQueries({
        queryKey: viewDataKeys.resource('posthog-funnel', [connectionId, view.id]),
      })
      toast.success('Funnel saved')
      onUnsavedChange(false)
      onDone()
    } catch {
      toast.error('Couldn’t save the funnel. Try again.')
    } finally {
      busy.current = false
      setSaving(false)
    }
  }

  return (
    <FunnelForm
      connectionId={connectionId}
      initial={readFunnel(view)}
      saving={saving}
      onSave={config => void save(config)}
      onUnsavedChange={onUnsavedChange}
    />
  )
}
