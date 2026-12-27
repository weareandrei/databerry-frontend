'use client'

/** Google Analytics: which GA4 property this connection reads. */

import { useEffect, useState } from 'react'
import { toast } from 'sonner'
import { SkeletonRows } from '@/app/hub/(components)/widgets/(components)/WidgetSkeleton'
import { ALGORITHM, type GAProperty } from '@/lib/api'
import type { Connection } from '@/types/connection'
import { CardChoiceRow } from '../PanelParts'
import type { ConnectionDetail } from './ConnectionStep'

export function useGADetail(connection: Connection): ConnectionDetail {
  const [properties, setProperties] = useState<GAProperty[] | null>(null)
  const [failed, setFailed] = useState(false)
  const [saving, setSaving] = useState(false)
  const [selected, setSelected] = useState(connection.gaPropertyId ?? '')

  useEffect(() => {
    ALGORITHM.getGoogleAnalyticsProperties(connection.id)
      .then(res => setProperties(res.properties))
      .catch(() => setFailed(true))
  }, [connection.id])

  const dirty = !!selected && selected !== connection.gaPropertyId

  const save = async () => {
    const property = properties?.find(p => p.id === selected)
    if (!property) return false
    setSaving(true)
    try {
      await ALGORITHM.saveGoogleAnalyticsProperty(connection.id, property.id)
      toast.success(`Now reading “${property.displayName}”`)
      return true
    } catch {
      toast.error('Couldn’t save the property. Try again.')
      return false
    } finally {
      setSaving(false)
    }
  }

  const body = (
    <div className="space-y-3">
      <div>
        <p className="text-sm font-semibold text-foreground">GA4 property</p>
        <p className="mt-0.5 text-xs text-muted-foreground">Which one to read your numbers from.</p>
      </div>

      {failed ? (
        <p className="text-sm text-muted-foreground">Couldn’t load your properties. Try again in a moment.</p>
      ) : !properties ? (
        <SkeletonRows count={3} rowClassName="h-14" />
      ) : properties.length === 0 ? (
        <p className="text-sm text-muted-foreground">This Google account has no GA4 properties.</p>
      ) : (
        <ul className="space-y-1.5">
          {properties.map(prop => {
            const on = selected === prop.id
            return (
              <li key={prop.id}>
                <CardChoiceRow
                  on={on}
                  onClick={() => setSelected(prop.id)}
                  title={prop.displayName}
                  note={prop.name}
                  trailing={
                    prop.id === connection.gaPropertyId && (
                      <span className="shrink-0 text-xs text-muted-foreground">In use</span>
                    )
                  }
                />
              </li>
            )
          })}
        </ul>
      )}
    </div>
  )

  return { dirty, saving, save, body }
}
