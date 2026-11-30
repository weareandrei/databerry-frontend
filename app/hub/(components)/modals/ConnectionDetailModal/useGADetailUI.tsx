'use client'

/** Google Analytics connection detail: GA4 property picker. */
import { useEffect, useState } from 'react'
import { ArrowsClockwise } from '@phosphor-icons/react'
import { toast } from 'sonner'
import { ALGORITHM, type GAProperty } from '@/lib/api'
import { Button } from '@/components/ui/button'
import type { Connection } from '@/types/connection'
import type { DetailUIState } from './detailUI'

// ── Google Analytics ──────────────────────────────────────────────────────

export function useGADetailUI({
  connection,
  onClose,
}: {
  connection: Connection
  onClose: () => void
}): DetailUIState {
  const [properties, setProperties] = useState<GAProperty[] | null>(null)
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [selected, setSelected] = useState(connection.gaPropertyId ?? '')

  useEffect(() => {
    ALGORITHM.getGoogleAnalyticsProperties(connection.id)
      .then(res => setProperties(res.properties))
      .catch(() => toast.error('Failed to load GA4 properties'))
      .finally(() => setLoading(false))
  }, [connection.id])

  const dirty = !!selected && selected !== connection.gaPropertyId

  const save = async () => {
    const property = properties?.find(p => p.id === selected)
    if (!property) return
    setSaving(true)
    try {
      await ALGORITHM.saveGoogleAnalyticsProperty(connection.id, property.id)
      toast.success(`Connected to "${property.displayName}"`)
      onClose()
    } catch {
      toast.error('Failed to save property. Please try again.')
    } finally {
      setSaving(false)
    }
  }

  const cancel = () => setSelected(connection.gaPropertyId ?? '')

  const body = (
    <div className="space-y-3">
      <div>
        <p className="text-sm font-semibold text-foreground">GA4 property</p>
        <p className="mt-0.5 text-xs text-muted-foreground">
          Select which GA4 property to track for this connection.
        </p>
      </div>

      {loading ? (
        <div className="flex items-center gap-2 rounded-md border border-stroke bg-surface px-3 py-2.5">
          <ArrowsClockwise
            size={14}
            weight="bold"
            className="text-muted-foreground animate-spin shrink-0"
          />
          <p className="text-xs text-muted-foreground">Loading properties…</p>
        </div>
      ) : !properties?.length ? (
        <p className="text-sm text-muted-foreground">No GA4 properties found in this account.</p>
      ) : (
        <div className="space-y-2 max-h-72 overflow-y-auto pr-1">
          {properties.map(prop => (
            <Button
              key={prop.id}
              variant="outline"
              onClick={() => setSelected(prop.id)}
              className={`w-full justify-start h-auto px-3 py-2.5 ${
                selected === prop.id ? 'border-foreground bg-muted' : ''
              }`}
            >
              <div className="text-left flex-1">
                <p className="text-sm font-medium">{prop.displayName}</p>
                <p className="text-xs text-muted-foreground">{prop.name}</p>
              </div>
              {prop.id === connection.gaPropertyId && (
                <span className="text-[10px] text-subtle border border-stroke rounded-full px-2 py-0.5 shrink-0 ml-2">
                  Connected
                </span>
              )}
            </Button>
          ))}
        </div>
      )}
    </div>
  )

  return { dirty, saving, save, cancel, body }
}
