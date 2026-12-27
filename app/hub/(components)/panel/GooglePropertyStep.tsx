'use client'

/**
 * Which Google Analytics property a connection reads. Opens after Google
 * signs in with more than one property, and from "Pick property" on Overview.
 * The first one is picked from the start; closing without saving keeps it.
 */

import { useEffect, useRef, useState } from 'react'
import { toast } from 'sonner'
import { useDashboard } from '@/contexts/DashboardContext'
import { ALGORITHM, type GAProperty } from '@/lib/api'
import { invalidateAllViewData } from '@/lib/queries/viewData'
import { cn } from '@/lib/utils'
import { PANEL_SCROLL, PanelButton, PanelFooter, PanelNote, PanelToggle } from './PanelParts'

export function GooglePropertyStep({
  connectionId,
  onDone,
}: {
  connectionId: string
  onDone: () => void
}) {
  const { connections } = useDashboard()
  const [properties, setProperties] = useState<GAProperty[] | null>(null)
  const [pickedId, setPickedId] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)
  const picked = properties?.find(p => p.id === pickedId) ?? null

  // Connections and the "Pick a Google Analytics property" notices refresh.
  const refresh = () => {
    void connections.loadConnections()
    void invalidateAllViewData()
  }

  // What closing would keep, read when the step goes away.
  const latest = useRef({ picked, refresh, settled: false })
  useEffect(() => {
    latest.current.picked = picked
    latest.current.refresh = refresh
  })

  useEffect(() => {
    let cancelled = false
    ALGORITHM.getGoogleAnalyticsProperties(connectionId)
      .then(res => {
        if (cancelled) return
        setProperties(res.properties)
        setPickedId(res.properties[0]?.id ?? null)
      })
      .catch(() => {
        if (cancelled) return
        toast.error(
          'Couldn’t load your Google Analytics properties. Try again, or connect Google Analytics again.',
        )
        latest.current.settled = true
        onDone()
      })
    return () => {
      cancelled = true
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [connectionId])

  // Closed without saving: keep the one that's picked, so the connection works.
  useEffect(() => {
    const state = latest.current
    return () => {
      const { picked: kept, refresh: refreshNow, settled } = state
      if (settled || !kept) return
      state.settled = true
      ALGORITHM.saveGoogleAnalyticsProperty(connectionId, kept.id).then(
        () => {
          toast.success(`Using “${kept.displayName}”. You can change it from the connection.`)
          refreshNow()
        },
        () => {
          // Picking it again from the connection fixes it.
        },
      )
    }
  }, [connectionId])

  const save = async () => {
    if (!picked) return
    setSaving(true)
    latest.current.settled = true
    try {
      await ALGORITHM.saveGoogleAnalyticsProperty(connectionId, picked.id)
      toast.success('Google Analytics connected.')
      refresh()
      onDone()
    } catch {
      latest.current.settled = false
      toast.error('Couldn’t save that. Try again.')
      setSaving(false)
    }
  }

  return (
    <>
      <div className={cn(PANEL_SCROLL, 'pt-2')}>
        {!properties ? (
          <div aria-hidden className="grid animate-pulse grid-cols-1 gap-3 sm:grid-cols-2">
            {[0, 1, 2, 3].map(i => (
              <div key={i} className="h-[52px] rounded-2xl bg-white/[0.06]" />
            ))}
          </div>
        ) : properties.length === 0 ? (
          <PanelNote>This Google account has no Google Analytics properties.</PanelNote>
        ) : (
          <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            {properties.map(p => (
              <li key={p.id} className="flex">
                <PanelToggle
                  label={p.displayName}
                  value={p.name.replace(/^properties\//, '')}
                  on={p.id === pickedId}
                  onToggle={() => setPickedId(p.id)}
                />
              </li>
            ))}
          </ul>
        )}
      </div>
      <PanelFooter note="You can change it later.">
        <PanelButton disabled={!picked || saving} onClick={() => void save()}>
          {saving ? 'Saving…' : 'Save'}
        </PanelButton>
      </PanelFooter>
    </>
  )
}
